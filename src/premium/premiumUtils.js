/**
 * Premium Utilities
 * Centralized premium feature gates and premium status checking
 */

import { loadGuild, saveGuild } from "../storage/guildStore.js";
import { PLANS, getPlanConfig } from "./plans.js";

/**
 * Initialize premium data for a guild
 * @param {string} guildId - Discord guild ID
 * @returns {object} Premium data
 */
export function initializePremium(guildId) {
  const guild = loadGuild(guildId);

  // Initialize if premium doesn't exist OR if it's missing the required plan field
  if (!guild.premium || guild.premium.plan === undefined || guild.premium.plan === null) {
    // Preserve any existing customization data
    const existingCustomization = guild.premium?.customization || {};
    
    guild.premium = {
      plan: PLANS.FREE,
      since: null,
      expiresAt: null,
      billingCycle: "monthly", // monthly or weekly
      autoRenew: true,
      customization: {
        embedColor: existingCustomization.embedColor || null,
        footerText: existingCustomization.footerText || null,
        bannerUrl: existingCustomization.bannerUrl || null,
        logoUrl: existingCustomization.logoUrl || existingCustomization.avatarUrl || null,
        avatarUrl: existingCustomization.avatarUrl || existingCustomization.logoUrl || null,
        customName: existingCustomization.customName || null,
        customBio: existingCustomization.customBio || null,
        customEmoji: existingCustomization.customEmoji || {}
      },
      limits: {},
      usageTracking: {
        activeUsageData: {
          tournamentsCreated: 0,
          tournamentsActive: 0,
          scrimsCreated: 0,
          scrimsActive: 0,
          totalScrimTeams: 0,
          scheduledScrimsCount: 0,
          totalPlayers: 0,
          totalPoints: 0,
          scheduledCount: 0,
          customRolesCount: 0,
          verificationChannels: 0
        },
        lastReset: new Date().toISOString()
      },
      analytics: {
        enabled: false,
        trackingId: null,
        dataRetention: 7
      }
    };
    saveGuild(guildId, guild);
  }

  return guild.premium;
}

/**
 * Get premium status for a guild
 * @param {string} guildId - Discord guild ID
 * @returns {object} Premium status object
 */
export function getPremiumStatus(guildId) {
  const guild = loadGuild(guildId);
  
  // Ensure premium data exists and has required fields
  // If premium doesn't exist or is missing the plan field, initialize it
  let premium = guild.premium;
  if (!premium || premium.plan === undefined || premium.plan === null) {
    premium = initializePremium(guildId);
  }
  
  const planConfig = getPlanConfig(premium.plan);

  const now = new Date();
  const expiresAt = premium.expiresAt ? new Date(premium.expiresAt) : null;
  
  // isActive: Plan is active if:
  // 1. Plan is not FREE, AND
  // 2. Either no expiration date is set (lifetime/unlimited), OR expiration is in the future
  const isPremiumPlan = premium.plan && premium.plan !== PLANS.FREE;
  const isExpired = expiresAt && expiresAt <= now;
  const isActive = isPremiumPlan && !isExpired;

  return {
    plan: premium.plan || PLANS.FREE,
    isPremium: isPremiumPlan,
    isActive,
    since: premium.since,
    expiresAt: premium.expiresAt,
    daysRemaining: expiresAt ? Math.ceil((expiresAt - now) / (1000 * 60 * 60 * 24)) : null,
    billingCycle: premium.billingCycle,
    config: planConfig
  };
}

/**
 * Get the effective plan config, considering expiration status
 * If the plan is expired, returns free plan config
 * @param {object} status - Premium status object from getPremiumStatus
 * @returns {object} Effective plan config
 */
export function getEffectiveConfig(status) {
  // If premium plan is expired, use free plan config
  if (!status.isActive && status.plan !== PLANS.FREE) {
    return getPlanConfig(PLANS.FREE);
  }
  return status.config;
}

/**
 * Set guild premium plan
 * @param {string} guildId - Discord guild ID
 * @param {string} planType - Plan type (free, starter, pro, elite)
 * @param {object} options - Optional billing info
 * @returns {object} Updated premium data
 */
import branding from "./branding.js";
import { getTournamentRegisteredPlayerCount } from "../utils/tournamentRoster.js";

export function setPremiumPlan(guildId, planType, options = {}) {
  const guild = loadGuild(guildId);
  const premium = guild.premium || initializePremium(guildId);

  // track old plan to detect downgrades
  const oldPlan = premium.plan;

  premium.plan = planType;
  premium.since = options.since || new Date().toISOString();
  premium.expiresAt = options.expiresAt || null;
  premium.billingCycle = options.billingCycle || "monthly";
  premium.autoRenew = options.autoRenew !== undefined ? options.autoRenew : true;

  guild.premium = premium;
  saveGuild(guildId, guild);

  // If downgraded, remove forbidden branding fields
  const order = ["free", "starter", "pro", "elite"];
  const oldIdx = order.indexOf(oldPlan);
  const newIdx = order.indexOf(planType);
  if (newIdx < oldIdx) {
    try {
      branding.clearGuildBrandingOnDowngrade(guildId);
    } catch (e) {
      console.error("Failed to clear branding on downgrade:", e?.message || e);
    }
  }

  return premium;
}

/**
 * Check if guild has a premium feature
 * @param {string} guildId - Discord guild ID
 * @param {string} featureName - Feature name
 * @returns {boolean} Whether feature is available
 */
export function hasFeature(guildId, featureName) {
  const status = getPremiumStatus(guildId);
  const config = getEffectiveConfig(status);
  const features = config.features || {};
  return features[featureName] === true;
}

/**
 * Check limit usage for a guild
 * @param {string} guildId - Discord guild ID
 * @param {string} limitName - Limit name (maxTournaments, maxPlayersPerTournament, etc.)
 * @param {number} currentUsage - Current usage count
 * @returns {object} Limit check result
 */
export function checkLimit(guildId, limitName, currentUsage = null) {
  const status = getPremiumStatus(guildId);
  const config = getEffectiveConfig(status);
  
  const limit = config.limits[limitName];

  if (limit === null || limit === undefined) {
    return { allowed: true, limit: null, usage: currentUsage || 0, message: "No limit" };
  }

  const usage = currentUsage !== null ? currentUsage : getActualUsage(guildId, limitName);

  return {
    allowed: limit === 0 ? false : usage < limit,
    limit,
    usage,
    remaining: Math.max(0, limit - usage),
    message: `${usage}/${limit}`,
    isWarning: limit > 0 && usage >= limit * 0.8,
    isSoftLimit: false
  };
}

/**
 * Get actual usage for a limit (calculated from real data)
 * @param {string} guildId - Discord guild ID
 * @param {string} limitName - Limit name
 * @returns {number} Current usage
 */
export function getActualUsage(guildId, limitName) {
  const guild = loadGuild(guildId);
  const tournaments = Object.values(guild.tournaments || {});
  const scrims = Object.values(guild.scrims || {});
  
  // Always calculate from actual data, not cached counters
  if (limitName === "maxActiveTournaments") {
    return tournaments.filter(t => t?.lifecycle === "open" || t?.lifecycle === "started").length;
  }
  
  if (limitName === "maxTournaments") {
    return tournaments.length;
  }
  
  if (limitName === "maxScheduledTournaments") {
    return tournaments.filter(t => t?.automation?.startAt).length;
  }

  if (limitName === "maxActiveScrims") {
    return scrims.filter(s => s?.lifecycle === "open" || s?.lifecycle === "started").length;
  }

  if (limitName === "maxScheduledScrims") {
    return scrims.filter(s => s?.automation?.startAt).length;
  }
  
  // For per-tournament limits, return 0 (checked differently)
  if (
    limitName === "maxPlayersPerTournament" ||
    limitName === "maxTournamentGroups" ||
    limitName === "maxTournamentRules" ||
    limitName === "maxTeamsPerScrim"
  ) {
    return 0;
  }
  
  // For custom roles and verification channels, use stored values
  const premium = guild.premium || initializePremium(guildId);
  const usage = premium.usageTracking?.activeUsageData || {};
  
  const usageMap = {
    maxCustomRoles: "customRolesCount",
    maxVerificationChannels: "verificationChannels"
  };
  
  const key = usageMap[limitName];
  if (!key) return 0;
  
  return usage[key] || 0;
}

/**
 * Calculate real-time usage snapshot from actual tournament data
 * This is the source of truth for dashboard display
 * @param {string} guildId - Discord guild ID
 * @returns {object} Real-time usage data
 */
export function calculateRealTimeUsage(guildId) {
  const guild = loadGuild(guildId);
  const tournaments = Object.values(guild.tournaments || {});
  const scrims = Object.values(guild.scrims || {});
  
  // Calculate from actual data
  const tournamentsActive = tournaments.filter(t => t?.lifecycle === "open" || t?.lifecycle === "started").length;
  const tournamentsCompleted = tournaments.filter(t => t?.lifecycle === "ended").length;
  const scheduledCount = tournaments.filter(t => t?.automation?.startAt).length;
  const scrimsActive = scrims.filter(s => s?.lifecycle === "open" || s?.lifecycle === "started").length;
  const scrimsCompleted = scrims.filter(s => s?.lifecycle === "ended").length;
  const scheduledScrimsCount = scrims.filter(s => s?.automation?.startAt).length;
  
  // Count unique players across all tournaments
  const allPlayers = new Set();
  let totalPlayerSlots = 0;
  tournaments.forEach(t => {
    (t.players || []).forEach(p => {
      if (typeof p === "string") {
        allPlayers.add(`user:${p}`);
        return;
      }
      const userId = p?.userId;
      if (userId) allPlayers.add(`user:${userId}`);
      for (const name of Array.isArray(p?.teammates) ? p.teammates : []) {
        allPlayers.add(`name:${String(name).trim().toLocaleLowerCase()}`);
      }
    });
    totalPlayerSlots += getTournamentRegisteredPlayerCount(t);
  });

  const totalScrimTeams = scrims.reduce((sum, scrim) => sum + ((scrim?.teams || []).length), 0);
  
  // Get points total
  const pointsData = guild.points || {};
  const totalPoints = Object.values(pointsData).reduce((sum, pts) => sum + pts, 0);
  
  // Get custom roles/verification from stored premium data
  const premium = guild.premium || {};
  const storedUsage = premium.usageTracking?.activeUsageData || {};
  
  return {
    tournamentsCreated: tournaments.length,
    tournamentsActive,
    tournamentsCompleted,
    scrimsCreated: scrims.length,
    scrimsActive,
    scrimsCompleted,
    totalScrimTeams,
    totalPlayers: allPlayers.size,
    totalPlayerSlots,
    totalPoints,
    scheduledCount,
    scheduledScrimsCount,
    customRolesCount: storedUsage.customRolesCount || 0,
    verificationChannels: storedUsage.verificationChannels || 0
  };
}

/**
 * Update usage tracking for a guild
 * @param {string} guildId - Discord guild ID
 * @param {string} key - Usage key
 * @param {number} value - Value to set
 */
export function updateUsageTracking(guildId, key, value) {
  const guild = loadGuild(guildId);
  const premium = guild.premium || initializePremium(guildId);

  if (!premium.usageTracking) {
    premium.usageTracking = { activeUsageData: {}, lastReset: new Date().toISOString() };
  }

  premium.usageTracking.activeUsageData[key] = value;
  guild.premium = premium;
  saveGuild(guildId, guild);
}

/**
 * Increment usage counter
 * @param {string} guildId - Discord guild ID
 * @param {string} key - Usage key
 * @param {number} amount - Amount to increment
 */
export function incrementUsage(guildId, key, amount = 1) {
  const guild = loadGuild(guildId);
  const premium = guild.premium || initializePremium(guildId);

  if (!premium.usageTracking) {
    premium.usageTracking = { activeUsageData: {}, lastReset: new Date().toISOString() };
  }

  premium.usageTracking.activeUsageData[key] = (premium.usageTracking.activeUsageData[key] || 0) + amount;
  guild.premium = premium;
  saveGuild(guildId, guild);
}

/**
 * Get remaining quota for a limit
 * @param {string} guildId - Discord guild ID
 * @param {string} limitName - Limit name
 * @returns {number} Remaining quota
 */
export function getRemainingQuota(guildId, limitName) {
  const limitCheck = checkLimit(guildId, limitName);
  return limitCheck.remaining || 0;
}

/**
 * Set custom branding
 * @param {string} guildId - Discord guild ID
 * @param {object} branding - Branding config
 */
export function setCustomBranding(guildId, branding) {
  if (!hasFeature(guildId, "customBranding")) {
    throw new Error("This feature requires a premium plan");
  }

  const guild = loadGuild(guildId);
  const premium = guild.premium || initializePremium(guildId);

  premium.customization = {
    ...premium.customization,
    ...branding
  };

  guild.premium = premium;
  saveGuild(guildId, guild);
  return premium.customization;
}

/**
 * Get embed color for guild (brand or plan default)
 * @param {string} guildId - Discord guild ID
 * @returns {number} Embed color
 */

export function getEmbedColor(guildId) {
  const status = getPremiumStatus(guildId);
  const custom = branding.getCustomization(guildId);

  if (custom?.embedColor && status.config?.features?.customEmbedColor) {
    return parseInt(custom.embedColor.replace("#", "0x"));
  }

  return status.config.color;
}

/**
 * Get embed footer for guild
 * @param {string} guildId - Discord guild ID
 * @returns {object} Footer config
 */
export function getEmbedFooter(guildId) {
  const status = getPremiumStatus(guildId);
  const custom = branding.getCustomization(guildId);

  if (custom?.footerText && status.isPremium) {
    return {
      text: custom.footerText,
      iconURL: custom.avatarUrl || custom.logoUrl || custom.bannerUrl || undefined
    };
  }

  return {
    text: `Tournaments Master ${status.isActive ? `• ${status.config.name}` : ""}`
  };
}

/**
 * Enable analytics for guild
 * @param {string} guildId - Discord guild ID
 * @returns {string} Tracking ID
 */
export function enableAnalytics(guildId) {
  if (!hasFeature(guildId, "basicAnalytics")) {
    throw new Error("This feature requires a premium plan");
  }

  const guild = loadGuild(guildId);
  const premium = guild.premium || initializePremium(guildId);

  const trackingId = `${guildId}-${Date.now()}`;
  premium.analytics = {
    enabled: true,
    trackingId,
    dataRetention: getPremiumStatus(guildId).config.limits.analyticsHistoryDays
  };

  guild.premium = premium;
  saveGuild(guildId, guild);
  return trackingId;
}

/**
 * Get support tier for guild
 * @param {string} guildId - Discord guild ID
 * @returns {object} Support tier info
 */
export function getSupportTier(guildId) {
  const status = getPremiumStatus(guildId);
  const config = getEffectiveConfig(status);
  return config.support || { community: true };
}

/**
 * Check if guild can use an automation feature
 * @param {string} guildId - Discord guild ID
 * @param {string} automationName - Automation name
 * @returns {boolean} Whether automation is available
 */
export function canUseAutomation(guildId, automationName) {
  const status = getPremiumStatus(guildId);
  const config = getEffectiveConfig(status);
  const automations = config.automation || {};
  return automations[automationName] === true;
}

/**
 * Create a premium event log entry
 * @param {string} guildId - Discord guild ID
 * @param {string} eventType - Event type
 * @param {object} data - Event data
 */
export function logPremiumEvent(guildId, eventType, data = {}) {
  const guild = loadGuild(guildId);
  const premium = guild.premium || initializePremium(guildId);

  if (!premium.eventLog) {
    premium.eventLog = [];
  }

  premium.eventLog.push({
    type: eventType,
    timestamp: new Date().toISOString(),
    data
  });

  // Keep only last 100 events
  if (premium.eventLog.length > 100) {
    premium.eventLog = premium.eventLog.slice(-100);
  }

  guild.premium = premium;
  saveGuild(guildId, guild);
}

export default {
  initializePremium,
  getPremiumStatus,
  getEffectiveConfig,
  setPremiumPlan,
  hasFeature,
  checkLimit,
  getActualUsage,
  updateUsageTracking,
  incrementUsage,
  getRemainingQuota,
  setCustomBranding,
  getEmbedColor,
  getEmbedFooter,
  enableAnalytics,
  getSupportTier,
  canUseAutomation,
  logPremiumEvent
};
