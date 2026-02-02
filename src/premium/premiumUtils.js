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
        customEmoji: existingCustomization.customEmoji || {}
      },
      limits: {},
      usageTracking: {
        activeUsageData: {
          tournamentsCreated: 0,
          tournamentsActive: 0,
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
  const isActive = premium.plan !== PLANS.FREE && (!expiresAt || expiresAt > now);

  return {
    plan: premium.plan,
    isPremium: premium.plan !== PLANS.FREE,
    isActive,
    since: premium.since,
    expiresAt: premium.expiresAt,
    daysRemaining: expiresAt ? Math.ceil((expiresAt - now) / (1000 * 60 * 60 * 24)) : null,
    billingCycle: premium.billingCycle,
    config: planConfig
  };
}

/**
 * Set guild premium plan
 * @param {string} guildId - Discord guild ID
 * @param {string} planType - Plan type (free, starter, pro, elite)
 * @param {object} options - Optional billing info
 * @returns {object} Updated premium data
 */
import branding from "./branding.js";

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
  
  // If premium plan is expired, use free plan features
  if (!status.isActive && status.plan !== PLANS.FREE) {
    const freeConfig = getPlanConfig(PLANS.FREE);
    return (freeConfig.features || {})[featureName] === true;
  }
  
  const features = status.config.features || {};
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
  
  // If premium plan is expired, use free plan limits
  let config = status.config;
  if (!status.isActive && status.plan !== PLANS.FREE) {
    config = getPlanConfig(PLANS.FREE);
  }
  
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
 * Get actual usage for a limit
 * @param {string} guildId - Discord guild ID
 * @param {string} limitName - Limit name
 * @returns {number} Current usage
 */
export function getActualUsage(guildId, limitName) {
  const guild = loadGuild(guildId);
  const tournaments = Object.values(guild.tournaments || {});
  
  if (limitName === "maxActiveTournaments") {
    return tournaments.filter(t => t?.lifecycle === "open" || t?.lifecycle === "started").length;
  }

  const premium = guild.premium || initializePremium(guildId);
  const usage = premium.usageTracking?.activeUsageData || {};

  // Map limit names to usage tracking keys
  const usageMap = {
    maxTournaments: "tournamentsCreated",
    maxPlayersPerTournament: null, 
    maxTournamentGroups: null, 
    maxTournamentRules: null, 
    maxScheduledTournaments: "scheduledCount",
    maxCustomRoles: "customRolesCount",
    maxVerificationChannels: "verificationChannels"
  };

  const key = usageMap[limitName];
  if (!key) return 0;

  return usage[key] || 0;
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
  if (!hasFeature(guildId, "bannersAndLogos")) {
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

  if (custom?.embedColor && status.isPremium) {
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
      iconURL: custom.bannerUrl || custom.logoUrl || undefined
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
  
  // If premium plan is expired, use free plan support tier
  if (!status.isActive && status.plan !== PLANS.FREE) {
    const freeConfig = getPlanConfig(PLANS.FREE);
    return freeConfig.support || { community: true };
  }
  
  return status.config.support || { community: true };
}

/**
 * Check if guild can use an automation feature
 * @param {string} guildId - Discord guild ID
 * @param {string} automationName - Automation name
 * @returns {boolean} Whether automation is available
 */
export function canUseAutomation(guildId, automationName) {
  const status = getPremiumStatus(guildId);
  
  // If premium plan is expired, use free plan automations
  if (!status.isActive && status.plan !== PLANS.FREE) {
    const freeConfig = getPlanConfig(PLANS.FREE);
    return (freeConfig.automation || {})[automationName] === true;
  }
  
  const automations = status.config.automation || {};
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
