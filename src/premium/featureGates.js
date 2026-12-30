/**
 * Feature Gates
 * Centralized gates for premium features across the bot
 * Use these in commands to check if a feature is available
 */

import {
  hasFeature,
  checkLimit,
  canUseAutomation,
  getPremiumStatus,
  getRemainingQuota
} from "./premiumUtils.js";
import { EmbedBuilder } from "discord.js";

/**
 * Check if a guild can use a feature
 * If not available, returns error response
 * @param {string} guildId - Guild ID
 * @param {string} featureName - Feature name
 * @returns {object} { allowed: boolean, message?: string }
 */
export function checkFeatureGate(guildId, featureName) {
  const allowed = hasFeature(guildId, featureName);
  const status = getPremiumStatus(guildId);

  if (!allowed) {
    return {
      allowed: false,
      message: `❌ **${featureName}** is only available on ${getAvailableOn(featureName)} plans.`,
      config: status.config
    };
  }

  return { allowed: true };
}

/**
 * Check if a guild has exceeded a limit
 * @param {string} guildId - Guild ID
 * @param {string} limitName - Limit name
 * @param {number} currentUsage - Current usage
 * @returns {object} { allowed: boolean, message?: string, remaining?: number }
 */
export function checkLimitGate(guildId, limitName, currentUsage = null) {
  // Always recalculate usage if not provided to ensure accuracy
  const check = checkLimit(guildId, limitName, currentUsage);
  const status = getPremiumStatus(guildId);

  if (!check.allowed) {
    return {
      allowed: false,
      message: `❌ You've reached the limit for ${limitName} (${check.limit}).\nUpgrade your plan with \`/premium upgrade\` to increase this limit.`,
      config: status.config
    };
  }

  if (check.isWarning) {
    return {
      allowed: true,
      warning: `⚠️ You're at ${Math.round((check.usage / check.limit) * 100)}% of your limit for ${limitName}. Upgrade soon!`,
      remaining: check.remaining
    };
  }

  return {
    allowed: true,
    remaining: check.remaining
  };
}

/**
 * Check if guild can use an automation feature
 * @param {string} guildId - Guild ID
 * @param {string} automationName - Automation name
 * @returns {object} { allowed: boolean, message?: string }
 */
export function checkAutomationGate(guildId, automationName) {
  const allowed = canUseAutomation(guildId, automationName);
  const status = getPremiumStatus(guildId);

  if (!allowed) {
    return {
      allowed: false,
      message: `❌ **${automationName}** automation requires a premium plan.\nUpgrade with \`/premium upgrade\` to enable this feature.`,
      config: status.config
    };
  }

  return { allowed: true };
}

/**
 * Create a feature unavailable embed
 * @param {string} featureName - Feature name
 * @param {object} planConfig - Plan config object
 * @returns {EmbedBuilder} Embed
 */
export function createFeatureUnavailableEmbed(featureName, planConfig) {
  return new EmbedBuilder()
    .setColor(0xfaa61a) // Gold/Warning
    .setTitle("🔐 Premium Feature")
    .setDescription(`**${featureName}** requires a premium plan`)
    .addFields({
      name: "Available Plans",
      value: getAvailableOn(featureName),
      inline: false
    })
    .addFields({
      name: "Upgrade Your Server",
      value: "Run `/premium upgrade` to unlock premium features!",
      inline: false
    });
}

/**
 * Create a limit exceeded embed
 * @param {string} limitName - Limit name
 * @param {number} limit - Limit value
 * @param {object} planConfig - Plan config object
 * @returns {EmbedBuilder} Embed
 */
export function createLimitExceededEmbed(limitName, limit, planConfig) {
  const displayName = limitName
    .replace(/^max/, "")
    .replace(/([A-Z])/g, " $1")
    .trim();

  return new EmbedBuilder()
    .setColor(0xed4245) // Red
    .setTitle(`❌ Limit Reached: ${displayName}`)
    .setDescription(`You've reached the maximum of **${limit}** for ${displayName}`)
    .addFields({
      name: "How to Increase Limit",
      value: "Upgrade your server plan with `/premium upgrade` to get higher limits!",
      inline: false
    })
    .setFooter({ text: "Current plan: " + (planConfig?.name || "Free") });
}

/**
 * Soft limit warning - command succeeds but warns user
 * @param {string} limitName - Limit name
 * @param {number} used - Used amount
 * @param {number} limit - Limit value
 * @returns {string} Warning message
 */
export function getSoftLimitWarning(limitName, used, limit) {
  const percentage = Math.round((used / limit) * 100);
  const displayName = limitName
    .replace(/^max/, "")
    .replace(/([A-Z])/g, " $1")
    .trim();

  return `⚠️ You're at ${percentage}% of your ${displayName} limit (${used}/${limit}). Consider upgrading with \`/premium upgrade\` to increase this.`;
}

/**
 * Get which plan tiers have a feature
 * @param {string} featureName - Feature name
 * @returns {string} Plan names that have feature
 */
export function getAvailableOn(featureName) {
  const plans = [];

  if (featureName === "basicTournaments") return "All plans";
  if (featureName === "scrimManagement") return "All plans";
  if (featureName === "scrimFixtures") return "All plans";
  if (featureName === "scrimResults") return "All plans";
  if (featureName === "pointsTracking") return "All plans";
  if (featureName === "leaderboards") return "All plans";

  // This is simplified - in production you'd check PLAN_CONFIG
  const premiumFeatures = [
    "basicAnalytics",
    "webhookIntegrations",
    "customBranding",
    "scrimAutomation",
    "scrimExport",
    "apiAccess",
    "prioritySupport"
  ];

  if (premiumFeatures.includes(featureName)) {
    return "Starter, Pro, Elite";
  }

  return "Unknown";
}

/**
 * Log a feature use attempt (for analytics)
 * @param {string} guildId - Guild ID
 * @param {string} featureName - Feature name
 * @param {string} result - "allowed" or "blocked"
 * @param {object} context - Optional context
 */
export function logFeatureUse(guildId, featureName, result, context = {}) {
  console.log(
    `[FEATURE_GATE] Guild: ${guildId} | Feature: ${featureName} | Result: ${result}`,
    context
  );
  // TODO: Send to analytics service
}

/**
 * Apply soft limits (allows action but warns)
 * Some limits should be soft (warn but allow) vs hard (block)
 * @param {string} limitName - Limit name
 * @returns {boolean} Whether this is a soft limit
 */
export function isSoftLimit(limitName) {
  const softLimits = [
    "maxPlayersPerTournament",
    "maxTournamentGroups",
    "maxTournamentRules"
  ];
  return softLimits.includes(limitName);
}

/**
 * Check if an action should be allowed with soft or hard limit
 * @param {string} guildId - Guild ID
 * @param {string} limitName - Limit name
 * @param {number} currentUsage - Current usage
 * @returns {object} { allowed: true/false, warning?: string }
 */
export function checkLimitWithSoftFail(guildId, limitName, currentUsage) {
  const check = checkLimit(guildId, limitName, currentUsage);

  if (isSoftLimit(limitName)) {
    // Soft limit: always allow but warn
    return {
      allowed: true,
      warning: check.isWarning ? getSoftLimitWarning(limitName, check.usage, check.limit) : null
    };
  }

  // Hard limit: block if exceeded
  return {
    allowed: check.allowed,
    message: !check.allowed ? `Limit exceeded: ${limitName}` : null
  };
}

export default {
  checkFeatureGate,
  checkLimitGate,
  checkAutomationGate,
  createFeatureUnavailableEmbed,
  createLimitExceededEmbed,
  getSoftLimitWarning,
  getAvailableOn,
  logFeatureUse,
  isSoftLimit,
  checkLimitWithSoftFail
};
