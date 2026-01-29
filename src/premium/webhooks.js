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
    retryDelay: options.retryDelay || 5000 // 5 seconds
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

  const promises = webhooks.map(webhook =>
    sendWebhookWithRetry(webhook, {
      event: eventName,
      guildId,
      timestamp: new Date().toISOString(),
      data: payload
    })
  );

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
async function sendWebhookWithRetry(webhook, payload, attempt = 1) {
  try {
    const response = await fetch(webhook.url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...webhook.customHeaders
      },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    // Success
    webhook.lastTriggered = new Date().toISOString();
    webhook.successCount += 1;
    webhook.failureCount = 0; // Reset failure count on success

    return { success: true };
  } catch (error) {
    webhook.failureCount += 1;

    if (attempt < webhook.retryCount) {
      // Retry
      await new Promise(resolve =>
        setTimeout(resolve, webhook.retryDelay)
      );
      return sendWebhookWithRetry(webhook, payload, attempt + 1);
    }

    // Failed after all retries
    console.error(`Webhook ${webhook.id} failed: ${error.message}`);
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

  return sendWebhookWithRetry(webhook, testPayload);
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
