/**
 * Premium System Exports
 * Central export point for all premium utilities
 */

// Plans and configuration
export * from "./plans.js";

// Premium utilities
export {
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
} from "./premiumUtils.js";

// Feature gates
export {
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
} from "./featureGates.js";

// Billing
export {
  createSubscriptionIntent,
  processSubscription,
  renewSubscription,
  markRenewalFailed,
  cancelSubscription,
  getBillingHistory,
  getUpcomingRenewalDate,
  getDaysUntilExpiration,
  isExpiringsin,
  getSubscriptionInvoice,
  createInvoice,
  getExpiringSubscriptions,
  getSubscriptionStats,
  applyPromoCode
} from "./billing.js";

// Branding (customization)
export {
  saveImageFromUrl,
  validateAndSetCustomization,
  getCustomization,
  getEmoji,
  clearGuildBrandingOnDowngrade
} from "./branding.js";

// Analytics
export {
  logAnalyticsEvent,
  getAnalyticsReport,
  getTournamentStats,
  getLeaderboardStats,
  getUsageAnalytics,
  getAdvancedReport,
  exportAnalyticsJSON,
  exportAnalyticsCSV,
  getAPIUsageStats
} from "./analytics.js";
