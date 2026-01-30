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
    currency: "INR",
    color: 0x9b9b9b, // Gray
    
    limits: {
      maxActiveTournaments: 3,
      maxPlayersPerTournament: 50,
      maxVerificationRoles: 1,
      analyticsHistoryDays: 7, // Basic short-term history for Free tier
      maxCustomRoles: 0,
      storageGB: 0.5
    },


    features: {
      // Core features
      basicTournaments: true,
      pointsTracking: true,
      basicLeaderboard: true,
      roleAssignment: true,
      channelCreation: true,
      verificationSystem: true,
      
      // Branding
      defaultBranding: true,
      customEmbedColor: false,
      customBranding: false, // No custom footer/banner
      
      // Automation
      autoRegistrationClose: false,
      autoStartTournaments: false,
      autoEndTournaments: false,
      fullAutomation: false,
      advancedVerification: false, // Only 1 verification role
      
      // Analytics & Data
      basicAnalytics: true,
      detailedAnalytics: false,
      csvExport: false,
      dashboardAccess: true, // Basic dashboard only
      
      // Support
      prioritySupport: false
    },

    automation: {
      manual: true, // Manual tournament lifecycle only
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
    description: "Great for growing communities - ₹29/week or ₹100/month",
    monthlyPrice: 100,
    weeklyPrice: 29,
    currency: "INR",
    color: 0x57f287, // Green
    
    limits: {
      maxActiveTournaments: 6,
      maxPlayersPerTournament: 100,
      maxVerificationRoles: 1,
      analyticsHistoryDays: 30,
      maxCustomRoles: 5,
      storageGB: 2
    },

    features: {
      // Core features
      basicTournaments: true,
      pointsTracking: true,
      basicLeaderboard: true,
      roleAssignment: true,
      channelCreation: true,
      verificationSystem: true,
      
      // Branding
      defaultBranding: true,
      customEmbedColor: true, // Can customize embed color
      customBranding: false,
      
      // Automation
      autoRegistrationClose: true,
      autoStartTournaments: false,
      autoEndTournaments: false,
      fullAutomation: false,
      advancedVerification: false,
      
      // Analytics & Data
      basicAnalytics: true,
      detailedAnalytics: false,
      csvExport: false,
      dashboardAccess: true,
      
      // Support
      prioritySupport: true // Standard priority support
    },

    automation: {
      manual: false,
      autoRegistrationClose: true, // Enable auto registration close
      autoStartTournaments: false,
      autoEndTournaments: false,
      autoAnnouncements: true, // Basic automation
      autoRoleManagement: false,
      customNotifications: true
    },

    support: {
      community: true,
      documentation: true,
      email: true,
      priority: true,
      responseTime: 24 // hours
    }
  },

  pro: {
    name: "Pro",
    displayName: "🚀 Pro Plan",
    description: "For serious organizers - ₹59/week or ₹199/month",
    monthlyPrice: 199,
    weeklyPrice: 59,
    currency: "INR",
    color: 0x5865f2, // Blurple (Discord blue)
    
    limits: {
      maxActiveTournaments: 15,
      maxPlayersPerTournament: 250,
      maxVerificationRoles: 5, // Multiple roles
      analyticsHistoryDays: 90,
      maxCustomRoles: 20,
      storageGB: 10
    },

    features: {
      // Core features
      basicTournaments: true,
      pointsTracking: true,
      basicLeaderboard: true,
      roleAssignment: true,
      channelCreation: true,
      verificationSystem: true,
      
      // Branding
      defaultBranding: true,
      customEmbedColor: true,
      customBranding: true, // Custom footer text and banner
      
      // Automation
      autoRegistrationClose: true,
      autoStartTournaments: true, // Full automation
      autoEndTournaments: true,
      fullAutomation: true,
      advancedVerification: true, // Multiple verification roles
      
      // Analytics & Data
      basicAnalytics: true,
      detailedAnalytics: true, // Detailed analytics
      csvExport: true, // Dashboard exports (CSV)
      dashboardAccess: true,
      
      // Support
      prioritySupport: true // Faster priority support
    },

    automation: {
      manual: false,
      autoRegistrationClose: true,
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
    description: "Unlimited power - ₹99/week or ₹299/month",
    monthlyPrice: 299,
    weeklyPrice: 99,
    currency: "INR",
    color: 0xfaa61a, // Gold
    
    limits: {
      maxActiveTournaments: null, // Unlimited
      maxPlayersPerTournament: null, // Unlimited
      maxVerificationRoles: null, // Unlimited
      analyticsHistoryDays: null, // Unlimited
      maxCustomRoles: null, // Unlimited
      storageGB: 100
    },

    features: {
      // Core features
      basicTournaments: true,
      pointsTracking: true,
      basicLeaderboard: true,
      roleAssignment: true,
      channelCreation: true,
      verificationSystem: true,
      
      // Branding
      defaultBranding: true,
      customEmbedColor: true,
      customBranding: true,
      
      // Automation
      autoRegistrationClose: true,
      autoStartTournaments: true,
      autoEndTournaments: true,
      fullAutomation: true,
      advancedVerification: true,
      
      // Analytics & Data
      basicAnalytics: true,
      detailedAnalytics: true,
      csvExport: true,
      dashboardAccess: true,
      advancedDashboard: true, // Advanced dashboard controls
      publicListings: true, // Public tournament listings (future-ready)
      
      // Support
      prioritySupport: true // Top-priority support
    },

    automation: {
      manual: false,
      autoRegistrationClose: true,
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
      responseTime: 2, // hours - Top priority
      earlyAccess: true // Early access to new features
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
