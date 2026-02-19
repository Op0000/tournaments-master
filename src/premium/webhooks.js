/**
 * Webhook Integration Manager
 * Manage custom webhooks for tournament events (Pro/Elite feature)
 */

import { loadGuild, saveGuild } from "../storage/guildStore.js";
import { hasFeature } from "./premiumUtils.js";

/**
 * Add a webhook for tournament events
 * @param {string} guildId - Guild ID
 * @param {string} webhookUrl - Discord webhook URL
 * @param {array} events - Events to trigger on (e.g., ["tournament_start", "player_join"])
 * @param {object} options - Additional options
 * @returns {object} Webhook config
 */
import crypto from "crypto";

// Runtime rate-limit state per webhook (non-persistent)
const rateLimitStates = new Map();

function generateSecret() {
  return crypto.randomBytes(20).toString("hex");
}

function buildEventPayload(event, guildId, data) {
  return {
    version: "1.0",
    event,
    eventId: `evt_${Date.now()}_${Math.floor(Math.random() * 100000)}`,
    guildId,
    timestamp: new Date().toISOString(),
    data
  };
}

function checkRateLimit(webhook) {
  const state = rateLimitStates.get(webhook.id) || { windowStart: Date.now(), count: 0 };
  const limit = webhook.rateLimit || { max: 60, windowMs: 60000 };
  const now = Date.now();

  if (now - state.windowStart > limit.windowMs) {
    state.windowStart = now;
    state.count = 0;
  }

  if (state.count >= limit.max) {
    rateLimitStates.set(webhook.id, state);
    return false;
  }

  state.count += 1;
  rateLimitStates.set(webhook.id, state);
  return true;
}

export function addWebhook(guildId, webhookUrl, events = [], options = {}) {
  if (!hasFeature(guildId, "webhookIntegrations")) {
    throw new Error("Webhooks require a Pro or Elite plan");
  }

  const guild = loadGuild(guildId);
  const premium = guild.premium || {};

  if (!premium.webhooks) {
    premium.webhooks = [];
  }

  const webhook = {
    id: `wh_${guildId}_${Date.now()}`,
    url: webhookUrl,
    events,
    enabled: true,
    createdAt: new Date().toISOString(),
    lastTriggered: null,
    failureCount: 0,
    successCount: 0,
    customHeaders: options.customHeaders || {},
    retryCount: options.retryCount || 3,
    retryDelay: options.retryDelay || 5000, // 5 seconds
    secret: options.secret || generateSecret(),
    rateLimit: options.rateLimit || { max: 60, windowMs: 60000 }
  };

  premium.webhooks.push(webhook);
  guild.premium = premium;
  saveGuild(guildId, guild);

  return webhook;
}

/**
 * Update a webhook
 * @param {string} guildId - Guild ID
 * @param {string} webhookId - Webhook ID
 * @param {object} updates - Fields to update
 * @returns {object} Updated webhook
 */
export function updateWebhook(guildId, webhookId, updates) {
  const guild = loadGuild(guildId);
  const premium = guild.premium || {};

  if (!premium.webhooks) {
    throw new Error("No webhooks found");
  }

  const webhook = premium.webhooks.find(w => w.id === webhookId);
  if (!webhook) {
    throw new Error("Webhook not found");
  }

  Object.assign(webhook, updates);

  guild.premium = premium;
  saveGuild(guildId, guild);

  return webhook;
}

/**
 * Remove a webhook
 * @param {string} guildId - Guild ID
 * @param {string} webhookId - Webhook ID
 * @returns {boolean} Success
 */
export function removeWebhook(guildId, webhookId) {
  const guild = loadGuild(guildId);
  const premium = guild.premium || {};

  if (!premium.webhooks) {
    return false;
  }

  const initialLength = premium.webhooks.length;
  premium.webhooks = premium.webhooks.filter(w => w.id !== webhookId);

  if (premium.webhooks.length < initialLength) {
    guild.premium = premium;
    saveGuild(guildId, guild);
    return true;
  }

  return false;
}

/**
 * Get all webhooks for a guild
 * @param {string} guildId - Guild ID
 * @returns {array} Webhooks
 */
export function getWebhooks(guildId) {
  const guild = loadGuild(guildId);
  return guild.premium?.webhooks || [];
}

/**
 * Get webhooks listening for a specific event
 * @param {string} guildId - Guild ID
 * @param {string} eventName - Event name
 * @returns {array} Webhooks for event
 */
export function getWebhooksForEvent(guildId, eventName) {
  const webhooks = getWebhooks(guildId);
  return webhooks.filter(
    w =>
      w.enabled &&
      (w.events.includes(eventName) || w.events.includes("*"))
  );
}

/**
 * Trigger webhooks for an event
 * @param {string} guildId - Guild ID
 * @param {string} eventName - Event name
 * @param {object} payload - Event payload
 * @returns {Promise} Resolution of webhook calls
 */
export async function triggerWebhooks(guildId, eventName, payload) {
  const webhooks = getWebhooksForEvent(guildId, eventName);

  const eventPayload = buildEventPayload(eventName, guildId, payload);

  // Fire all webhooks but do not let failures block the caller
  const promises = webhooks.map(async (webhook) => {
    return sendWebhookWithRetry(guildId, webhook, eventPayload);
  });

  const results = await Promise.allSettled(promises);

  // Update webhook statistics
  updateWebhookStats(guildId, results);

  return results;
}

/**
 * Send webhook with retry logic
 * @param {object} webhook - Webhook config
 * @param {object} payload - Payload to send
 * @returns {Promise}
 */
async function sendWebhookWithRetry(guildId, webhook, payload, attempt = 1) {
  // Check if this is a Discord webhook and use proper formatting if so
  const isDiscord = webhook.url.includes("discord.com/api/webhooks");
  
  // Enforce rate-limiting per webhook (best-effort)
  if (!checkRateLimit(webhook)) {
    const msg = `Rate limit exceeded for webhook ${webhook.id}`;
    console.warn(msg);
    logWebhookEvent(guildId, webhook.id, "failed", { reason: "rate_limited", attempt, payloadPreview: payload && payload.event });
    return { success: false, error: "rate_limited" };
  }

  try {
    let body;
    const timestamp = new Date().toISOString();

    if (isDiscord) {
      // Discord-specific formatting
      const eventName = payload.event || "event";
      const statusEmoji = payload.event === "test" ? "🧪" : "🔔";
      
      body = JSON.stringify({
        embeds: [{
          title: `${statusEmoji} Webhook Event: ${eventName}`,
          color: payload.event === "test" ? 0x5865f2 : 0x3b82f6,
          fields: [
            { name: "Event Type", value: `\`${eventName}\``, inline: true },
            { name: "Guild ID", value: `\`${guildId}\``, inline: true },
            { name: "Timestamp", value: timestamp, inline: false }
          ],
          description: payload.data?.message || "Tournament system update.",
          footer: { text: "Tournaments Master Webhook System" }
        }]
      });
    } else {
      body = JSON.stringify(payload);
    }

    const signature = crypto.createHmac("sha256", webhook.secret || "").update(timestamp + "." + body).digest("hex");

    const headers = {
      "Content-Type": "application/json",
      "X-TM-Signature": `sha256=${signature}`,
      "X-TM-Timestamp": timestamp,
      "X-TM-Payload-Version": payload.version || "1.0",
      "User-Agent": "TournamentsMasterWebhook/1.0",
      ...webhook.customHeaders
    };

    const response = await fetch(webhook.url, {
      method: "POST",
      headers,
      body,
      redirect: 'follow'
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    // Success: persist success counts safely
    webhook.lastTriggered = new Date().toISOString();
    webhook.successCount = (webhook.successCount || 0) + 1;
    webhook.failureCount = 0;

    try { updateWebhook(guildId, webhook.id, { lastTriggered: webhook.lastTriggered, successCount: webhook.successCount, failureCount: webhook.failureCount }); } catch (e) {}
    logWebhookEvent(guildId, webhook.id, "success", { status: response.status });

    return { success: true };
  } catch (error) {
    webhook.failureCount = (webhook.failureCount || 0) + 1;

    try { updateWebhook(guildId, webhook.id, { failureCount: webhook.failureCount }); } catch (e) {}

    if (attempt < (webhook.retryCount || 3)) {
      // Exponential backoff with base retryDelay
      const delay = (webhook.retryDelay || 5000) * Math.pow(2, attempt - 1);
      await new Promise(resolve => setTimeout(resolve, delay));
      return sendWebhookWithRetry(guildId, webhook, payload, attempt + 1);
    }

    // Failed after all retries
    console.error(`Webhook ${webhook.id} failed after ${attempt} attempts: ${error.message}`);
    logWebhookEvent(guildId, webhook.id, "failed", { error: error.message, attempts: attempt });

    return { success: false, error: error.message };
  }
}

/**
 * Update webhook statistics
 * @param {string} guildId - Guild ID
 * @param {array} results - Results from triggerWebhooks
 */
function updateWebhookStats(guildId, results) {
  const guild = loadGuild(guildId);
  const premium = guild.premium || {};

  if (!premium.webhooks) return;

  // Update based on results
  // This is simplified - in production track per webhook
  const totalAttempts = results.length;
  const totalSuccesses = results.filter(r => r.status === "fulfilled").length;

  premium.webhookStats = {
    totalAttempts: (premium.webhookStats?.totalAttempts || 0) + totalAttempts,
    totalSuccesses: (premium.webhookStats?.totalSuccesses || 0) + totalSuccesses,
    lastUpdated: new Date().toISOString()
  };

  guild.premium = premium;
  saveGuild(guildId, guild);
}

/**
 * Get webhook statistics
 * @param {string} guildId - Guild ID
 * @returns {object} Stats
 */
export function getWebhookStats(guildId) {
  const guild = loadGuild(guildId);
  const stats = guild.premium?.webhookStats || {
    totalAttempts: 0,
    totalSuccesses: 0,
    lastUpdated: null
  };

  const webhooks = getWebhooks(guildId);

  return {
    ...stats,
    totalWebhooks: webhooks.length,
    activeWebhooks: webhooks.filter(w => w.enabled).length,
    failedWebhooks: webhooks.filter(w => w.failureCount > 0).length,
    webhookList: webhooks.map(w => ({
      id: w.id,
      enabled: w.enabled,
      events: w.events.join(", "),
      successCount: w.successCount,
      failureCount: w.failureCount,
      lastTriggered: w.lastTriggered
    }))
  };
}

/**
 * Test a webhook
 * @param {string} guildId - Guild ID
 * @param {string} webhookId - Webhook ID
 * @returns {Promise}
 */
export async function testWebhook(guildId, webhookId) {
  const webhooks = getWebhooks(guildId);
  const webhook = webhooks.find(w => w.id === webhookId);

  if (!webhook) {
    throw new Error("Webhook not found");
  }

  const testPayload = {
    event: "test",
    guildId,
    timestamp: new Date().toISOString(),
    data: {
      message: "This is a test webhook from Tournaments Master"
    }
  };

  return sendWebhookWithRetry(guildId, webhook, testPayload);
}

/**
 * Get webhook logs
 * @param {string} guildId - Guild ID
 * @param {string} webhookId - Webhook ID
 * @param {number} limit - Log limit
 * @returns {array} Logs
 */
export function getWebhookLogs(guildId, webhookId, limit = 20) {
  const guild = loadGuild(guildId);
  const premium = guild.premium || {};

  if (!premium.webhookLogs) {
    return [];
  }

  return premium.webhookLogs
    .filter(l => l.webhookId === webhookId)
    .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
    .slice(0, limit);
}

/**
 * Log webhook event
 * @param {string} guildId - Guild ID
 * @param {string} webhookId - Webhook ID
 * @param {string} status - "success" or "failed"
 * @param {object} details - Additional details
 */
export function logWebhookEvent(guildId, webhookId, status, details = {}) {
  const guild = loadGuild(guildId);
  const premium = guild.premium || {};

  if (!premium.webhookLogs) {
    premium.webhookLogs = [];
  }

  premium.webhookLogs.push({
    id: `wlog_${Date.now()}`,
    webhookId,
    status,
    timestamp: new Date().toISOString(),
    details
  });

  // Keep only last 1000 logs
  if (premium.webhookLogs.length > 1000) {
    premium.webhookLogs = premium.webhookLogs.slice(-1000);
  }

  guild.premium = premium;
  saveGuild(guildId, guild);
}

/**
 * Clear webhook logs
 * @param {string} guildId - Guild ID
 * @param {string} webhookId - Webhook ID (optional, clears all if not provided)
 * @returns {number} Logs cleared
 */
export function clearWebhookLogs(guildId, webhookId = null) {
  const guild = loadGuild(guildId);
  const premium = guild.premium || {};

  if (!premium.webhookLogs) {
    return 0;
  }

  const initialLength = premium.webhookLogs.length;

  if (webhookId) {
    premium.webhookLogs = premium.webhookLogs.filter(
      l => l.webhookId !== webhookId
    );
  } else {
    premium.webhookLogs = [];
  }

  guild.premium = premium;
  saveGuild(guildId, guild);

  return initialLength - premium.webhookLogs.length;
}

export default {
  addWebhook,
  updateWebhook,
  removeWebhook,
  getWebhooks,
  getWebhooksForEvent,
  triggerWebhooks,
  testWebhook,
  getWebhookStats,
  getWebhookLogs,
  logWebhookEvent,
  clearWebhookLogs
};
