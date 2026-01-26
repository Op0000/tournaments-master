/**
 * Premium Plans Configuration
 * Defines all available plans, their features, limits, and pricing
 */

export const PLANS = {
  FREE: "free",
  STARTER: "starter",
  PRO: "pro",
  ELITE: "elite"
};

export const PLAN_CONFIG = {
  free: {
    name: "Free",
    displayName: "🎮 Free Tier",
    description: "Perfect for small communities",
    monthlyPrice: 0,
    weeklyPrice: 0,
    color: 0x9b9b9b, // Gray
    
    limits: {
      maxTournaments: 3,
      maxPlayersPerTournament: 50,
      maxTournamentGroups: 4,
      maxTournamentRules: 10,
      maxCustomBranding: 0, // No custom branding
      analyticsHistoryDays: 7, // 1 week history
      maxScheduledTournaments: 1,
      maxCustomRoles: 0,
      maxVerificationChannels: 1,
      storageGB: 0.1
    },

    features: {
      basicTournaments: true,
      pointsTracking: true,
      leaderboards: true,
      basicEmbed: true, // Default Discord colors only
      roleAssignment: true,
      channelCreation: true,
      basicAnalytics: false,
      tournamantHistory: false,
      advancedReports: false,
      webhookIntegrations: false,
      prioritySupport: false,
      customEmoji: false,
      bannersAndLogos: false,
      scheduledTournaments: false,
      autoRoleAssignment: false,
      advancedFilters: false,
      exportData: false,
      apiAccess: false
    },

    automation: {
      autoStartTournaments: false,
      autoEndTournaments: false,
      autoAnnouncements: false,
      autoRoleManagement: false,
      customNotifications: false
    },

    support: {
      community: true,
      documentation: true,
      email: false,
      priority: false,
      responseTime: null
    }
  },

  starter: {
    name: "Starter",
    displayName: "⭐ Starter Plan",
    description: "Great for growing communities",
    monthlyPrice: 4.99,
    weeklyPrice: 1.49,
    color: 0x57f287, // Green
    
    limits: {
      maxTournaments: 15,
      maxPlayersPerTournament: 200,
      maxTournamentGroups: 8,
      maxTournamentRules: 25,
      maxCustomBranding: 1, // Basic branding
      analyticsHistoryDays: 90, // ~3 months
      maxScheduledTournaments: 5,
      maxCustomRoles: 5,
      maxVerificationChannels: 3,
      storageGB: 1
    },

    features: {
      basicTournaments: true,
      pointsTracking: true,
      leaderboards: true,
      basicEmbed: true,
      roleAssignment: true,
      channelCreation: true,
      basicAnalytics: true, // Basic analytics
      tournamantHistory: true, // 90 days
      advancedReports: false,
      webhookIntegrations: false,
      prioritySupport: false,
      customEmoji: true, // Can use custom emojis
      bannersAndLogos: false,
      scheduledTournaments: true,
      autoRoleAssignment: false,
      advancedFilters: true,
      exportData: true, // Export to CSV
      apiAccess: false
    },

    automation: {
      autoStartTournaments: true,
      autoEndTournaments: true,
      autoAnnouncements: true, // Scheduled announcements
      autoRoleManagement: false,
      customNotifications: true
    },

    support: {
      community: true,
      documentation: true,
      email: true,
      priority: false,
      responseTime: 24 // hours
    }
  },

  pro: {
    name: "Pro",
    displayName: "🚀 Pro Plan",
    description: "For serious tournament organizers",
    monthlyPrice: 9.99,
    weeklyPrice: 2.99,
    color: 0x5865f2, // Blurple (Discord blue)
    
    limits: {
      maxTournaments: 50,
      maxPlayersPerTournament: 500,
      maxTournamentGroups: 16,
      maxTournamentRules: 50,
      maxCustomBranding: 5, // Multiple branding options
      analyticsHistoryDays: 365, // 1 year
      maxScheduledTournaments: 20,
      maxCustomRoles: 25,
      maxVerificationChannels: 10,
      storageGB: 5
    },

    features: {
      basicTournaments: true,
      pointsTracking: true,
      leaderboards: true,
      basicEmbed: true,
      roleAssignment: true,
      channelCreation: true,
      basicAnalytics: true,
      tournamantHistory: true,
      advancedReports: true, // Detailed reports
      webhookIntegrations: true, // Webhook support
      prioritySupport: false,
      customEmoji: true,
      bannersAndLogos: true, // Custom banners
      scheduledTournaments: true,
      autoRoleAssignment: true,
      advancedFilters: true,
      exportData: true,
      apiAccess: true // Limited API access
    },

    automation: {
      autoStartTournaments: true,
      autoEndTournaments: true,
      autoAnnouncements: true,
      autoRoleManagement: true,
      customNotifications: true
    },

    support: {
      community: true,
      documentation: true,
      email: true,
      priority: true,
      responseTime: 12 // hours
    }
  },

  elite: {
    name: "Elite",
    displayName: "👑 Elite Plan",
    description: "Unlimited power for tournament professionals",
    monthlyPrice: 24.99,
    weeklyPrice: 7.49,
    color: 0xfaa61a, // Gold
    
    limits: {
      maxTournaments: 999,
      maxPlayersPerTournament: 10000,
      maxTournamentGroups: 64,
      maxTournamentRules: 999,
      maxCustomBranding: 999,
      analyticsHistoryDays: null, // Unlimited
      maxScheduledTournaments: 999,
      maxCustomRoles: 999,
      maxVerificationChannels: 999,
      storageGB: 50
    },

    features: {
      basicTournaments: true,
      pointsTracking: true,
      leaderboards: true,
      basicEmbed: true,
      roleAssignment: true,
      channelCreation: true,
      basicAnalytics: true,
      tournamantHistory: true,
      advancedReports: true,
      webhookIntegrations: true,
      prioritySupport: true,
      customEmoji: true,
      bannersAndLogos: true,
      scheduledTournaments: true,
      autoRoleAssignment: true,
      advancedFilters: true,
      exportData: true,
      apiAccess: true // Full API access
    },

    automation: {
      autoStartTournaments: true,
      autoEndTournaments: true,
      autoAnnouncements: true,
      autoRoleManagement: true,
      customNotifications: true
    },

    support: {
      community: true,
      documentation: true,
      email: true,
      priority: true,
      responseTime: 2 // hours
    }
  }
};

/**
 * Get plan config by plan type
 */
export function getPlanConfig(planType) {
  return PLAN_CONFIG[planType] || PLAN_CONFIG.free;
}

/**
 * Get all plan types
 */
export function getAllPlans() {
  return Object.keys(PLAN_CONFIG);
}

/**
 * Check if a plan type is valid
 */
export function isValidPlan(planType) {
  return planType in PLAN_CONFIG;
}

/**
 * Compare two plans (returns -1 if plan1 < plan2, 0 if equal, 1 if plan1 > plan2)
 */
export function comparePlans(plan1, plan2) {
  const order = [PLANS.FREE, PLANS.STARTER, PLANS.PRO, PLANS.ELITE];
  const idx1 = order.indexOf(plan1);
  const idx2 = order.indexOf(plan2);
  return Math.sign(idx1 - idx2);
}
