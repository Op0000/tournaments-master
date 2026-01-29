/**
 * Billing & Subscription Management
 * Handles billing cycles, renewals, and subscription tracking
 * (Ready for integration with Stripe, PayPal, etc.)
 */

import { loadGuild, saveGuild } from "../storage/guildStore.js";
import { getPremiumStatus } from "./premiumUtils.js";
import { PLAN_CONFIG } from "./plans.js";

/**
 * Create a subscription intent
 * This would be sent to billing service (Stripe, etc.)
 * @param {string} guildId - Guild ID
 * @param {string} planType - Plan type
 * @param {string} billingCycle - "monthly" or "weekly"
 * @returns {object} Subscription intent
 */
export function createSubscriptionIntent(guildId, planType, billingCycle = "monthly") {
  const config = PLAN_CONFIG[planType];
  const price = billingCycle === "monthly" ? config.monthlyPrice : config.weeklyPrice;

  const intent = {
    id: `sub_${guildId}_${Date.now()}`,
    guildId,
    planType,
    billingCycle,
    price,
    currency: "usd",
    status: "pending",
    createdAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 15 * 60 * 1000).toISOString(), // 15-minute expiry
    metadata: {
      guildId,
      planType,
      billingCycle
    }
  };

  return intent;
}

/**
 * Process a successful subscription
 * @param {string} guildId - Guild ID
 * @param {string} planType - Plan type
 * @param {string} billingCycle - Billing cycle
 * @param {object} paymentInfo - Payment info from provider
 * @returns {object} Subscription record
 */
export function processSubscription(guildId, planType, billingCycle, paymentInfo = {}) {
  const guild = loadGuild(guildId);
  const config = PLAN_CONFIG[planType];

  const now = new Date();
  const expiresAt = new Date(now);

  if (billingCycle === "monthly") {
    expiresAt.setMonth(expiresAt.getMonth() + 1);
  } else if (billingCycle === "weekly") {
    expiresAt.setDate(expiresAt.getDate() + 7);
  }

  const subscription = {
    planType,
    billingCycle,
    since: now.toISOString(),
    expiresAt: expiresAt.toISOString(),
    autoRenew: true,
    price: billingCycle === "monthly" ? config.monthlyPrice : config.weeklyPrice,
    paymentMethod: paymentInfo.method || null,
    paymentId: paymentInfo.paymentId || null,
    autoRenewAttempts: 0,
    lastRenewal: null,
    renewalFailures: 0,
    notes: []
  };

  if (!guild.premium) {
    guild.premium = {};
  }

  Object.assign(guild.premium, subscription);

  // Initialize billing history if not exists
  if (!guild.premium.billingHistory) {
    guild.premium.billingHistory = [];
  }

  guild.premium.billingHistory.push({
    type: "subscription_created",
    timestamp: now.toISOString(),
    plan: planType,
    billingCycle,
    price: subscription.price
  });

  saveGuild(guildId, guild);

  return subscription;
}

/**
 * Renew an expiring subscription
 * @param {string} guildId - Guild ID
 * @returns {object|null} Updated subscription or null if renewal failed
 */
export function renewSubscription(guildId) {
  const guild = loadGuild(guildId);
  const premium = guild.premium;

  if (!premium || !premium.planType || premium.planType === "free") {
    return null;
  }

  const now = new Date();
  const expiresAt = new Date(now);

  const billingCycle = premium.billingCycle || "monthly";
  if (billingCycle === "monthly") {
    expiresAt.setMonth(expiresAt.getMonth() + 1);
  } else if (billingCycle === "weekly") {
    expiresAt.setDate(expiresAt.getDate() + 7);
  }

  premium.expiresAt = expiresAt.toISOString();
  premium.lastRenewal = now.toISOString();
  premium.autoRenewAttempts += 1;

  if (!premium.billingHistory) {
    premium.billingHistory = [];
  }

  premium.billingHistory.push({
    type: "subscription_renewed",
    timestamp: now.toISOString(),
    plan: premium.planType,
    billingCycle,
    price: premium.price
  });

  guild.premium = premium;
  saveGuild(guildId, guild);

  return premium;
}

/**
 * Mark a renewal as failed
 * @param {string} guildId - Guild ID
 * @param {string} reason - Failure reason
 */
export function markRenewalFailed(guildId, reason) {
  const guild = loadGuild(guildId);
  const premium = guild.premium;

  if (!premium) return;

  premium.renewalFailures = (premium.renewalFailures || 0) + 1;

  if (!premium.billingHistory) {
    premium.billingHistory = [];
  }

  premium.billingHistory.push({
    type: "renewal_failed",
    timestamp: new Date().toISOString(),
    reason,
    attemptNumber: premium.autoRenewAttempts
  });

  guild.premium = premium;
  saveGuild(guildId, guild);

  // If too many failures, disable auto-renew
  if (premium.renewalFailures >= 3) {
    premium.autoRenew = false;
    saveGuild(guildId, guild);
  }
}

/**
 * Cancel a subscription
 * @param {string} guildId - Guild ID
 * @param {string} reason - Cancellation reason
 * @returns {boolean} Success
 */
export function cancelSubscription(guildId, reason = "user_requested") {
  const guild = loadGuild(guildId);
  const premium = guild.premium;

  if (!premium) return false;

  if (!premium.billingHistory) {
    premium.billingHistory = [];
  }

  premium.billingHistory.push({
    type: "subscription_cancelled",
    timestamp: new Date().toISOString(),
    reason,
    plan: premium.planType
  });

  premium.autoRenew = false;
  premium.cancelledAt = new Date().toISOString();

  guild.premium = premium;
  saveGuild(guildId, guild);

  return true;
}

/**
 * Get billing history for a guild
 * @param {string} guildId - Guild ID
 * @returns {array} Billing history
 */
export function getBillingHistory(guildId) {
  const guild = loadGuild(guildId);
  return guild.premium?.billingHistory || [];
}

/**
 * Get upcoming renewal date
 * @param {string} guildId - Guild ID
 * @returns {string|null} ISO date string or null
 */
export function getUpcomingRenewalDate(guildId) {
  const status = getPremiumStatus(guildId);
  return status.expiresAt;
}

/**
 * Get days until expiration
 * @param {string} guildId - Guild ID
 * @returns {number|null} Days remaining or null
 */
export function getDaysUntilExpiration(guildId) {
  const status = getPremiumStatus(guildId);
  return status.daysRemaining;
}

/**
 * Check if subscription is expiring soon (within 7 days)
 * @param {string} guildId - Guild ID
 * @returns {boolean} True if expiring soon
 */
export function isExpiringsoon(guildId) {
  const daysRemaining = getDaysUntilExpiration(guildId);
  return daysRemaining !== null && daysRemaining <= 7 && daysRemaining > 0;
}

/**
 * Get subscription invoice
 * @param {string} guildId - Guild ID
 * @param {string} invoiceId - Invoice ID
 * @returns {object|null} Invoice or null
 */
export function getSubscriptionInvoice(guildId, invoiceId) {
  const guild = loadGuild(guildId);
  const premium = guild.premium;

  if (!premium?.billingHistory) return null;

  const invoice = premium.billingHistory.find(h => h.id === invoiceId);
  return invoice || null;
}

/**
 * Create invoice from subscription event
 * @param {string} guildId - Guild ID
 * @param {string} type - Transaction type
 * @param {number} amount - Amount in cents
 * @returns {object} Invoice object
 */
export function createInvoice(guildId, type, amount) {
  const guild = loadGuild(guildId);
  const premium = guild.premium;

  const invoice = {
    id: `inv_${guildId}_${Date.now()}`,
    guildId,
    type,
    amount,
    currency: "usd",
    createdAt: new Date().toISOString(),
    status: "paid",
    plan: premium?.planType,
    period: {
      from: new Date().toISOString(),
      to: premium?.expiresAt
    }
  };

  if (!premium.billingHistory) {
    premium.billingHistory = [];
  }

  premium.billingHistory.push({
    ...invoice,
    type: "invoice"
  });

  guild.premium = premium;
  saveGuild(guildId, guild);

  return invoice;
}

/**
 * Get all subscriptions expiring within N days (for admin/cron job)
 * @param {number} days - Days to check
 * @returns {array} Array of guild IDs
 */
export function getExpiringSubscriptions(days = 7) {
  // This would need to scan all guild files
  // For now, returning a template for batch processing
  return {
    instruction: `Scan all guild files for premium.expiresAt within ${days} days from now`,
    query: "expiresAt within range"
  };
}

/**
 * Get subscription statistics (for dashboard)
 * @returns {object} Stats object
 */
export function getSubscriptionStats() {
  // This would aggregate data from all guilds
  return {
    totalSubscriptions: 0,
    activeSubscriptions: 0,
    expiringSoon: 0,
    revenueMonthly: 0,
    revenueWeekly: 0,
    planDistribution: {
      free: 0,
      starter: 0,
      pro: 0,
      elite: 0
    }
  };
}

/**
 * Apply a promotional/discount code
 * @param {string} guildId - Guild ID
 * @param {string} code - Promo code
 * @returns {object|null} Discount info or null if invalid
 */
export function applyPromoCode(guildId, code) {
  // This would validate against a promotion database
  const promos = {
    WELCOME10: { discount: 10, type: "percent", validPlans: ["starter", "pro", "elite"] },
    UPGRADE20: { discount: 20, type: "percent", validPlans: ["pro", "elite"] },
    ANNUAL30: { discount: 30, type: "percent", validPlans: ["starter", "pro", "elite"] }
  };

  const promo = promos[code.toUpperCase()];
  if (!promo) return null;

  const guild = loadGuild(guildId);
  const premium = guild.premium;

  if (promo.validPlans && !promo.validPlans.includes(premium.planType)) {
    return null;
  }

  if (!premium.discounts) {
    premium.discounts = [];
  }

  const discount = {
    code,
    type: promo.type,
    amount: promo.discount,
    appliedAt: new Date().toISOString(),
    expiresAt: null // Or calculate expiry
  };

  premium.discounts.push(discount);
  guild.premium = premium;
  saveGuild(guildId, guild);

  return discount;
}

export default {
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
};
