/**
 * Premium Feature Enforcement for Dashboard
 * Three-layer protection: UI visibility, API validation, and data integrity
 */

import { getPremiumStatus, hasFeature } from '../premium/premiumUtils.js';
import { PLANS } from '../premium/plans.js';

/**
 * Feature to plan mapping - defines minimum plan required for each feature
 */
export const FEATURE_REQUIREMENTS = {
  // Export features
  csvExport: [PLANS.PRO, PLANS.ELITE],
  jsonExport: [PLANS.ELITE],
  
  // Listing features
  publicListings: [PLANS.PRO, PLANS.ELITE],

  // Scrim features
  scrimManagement: [PLANS.FREE, PLANS.STARTER, PLANS.PRO, PLANS.ELITE],
  scrimFixtures: [PLANS.FREE, PLANS.STARTER, PLANS.PRO, PLANS.ELITE],
  scrimResults: [PLANS.FREE, PLANS.STARTER, PLANS.PRO, PLANS.ELITE],
  scrimAutomation: [PLANS.STARTER, PLANS.PRO, PLANS.ELITE],
  scrimExport: [PLANS.PRO, PLANS.ELITE],
  
  // Activity and logging
  activityLog: [PLANS.STARTER, PLANS.PRO, PLANS.ELITE],
  tournamentHistory: [PLANS.STARTER, PLANS.PRO, PLANS.ELITE],
  
  // Customization features
  customEmbedColor: [PLANS.STARTER, PLANS.PRO, PLANS.ELITE],
  customBranding: [PLANS.PRO, PLANS.ELITE],
  customBanners: [PLANS.PRO, PLANS.ELITE],
  customThumbnails: [PLANS.PRO, PLANS.ELITE],
  customEmojis: [PLANS.ELITE],
  
  // Automation features
  autoStartTournaments: [PLANS.PRO, PLANS.ELITE],
  autoEndTournaments: [PLANS.PRO, PLANS.ELITE],
  scheduledTournaments: [PLANS.STARTER, PLANS.PRO, PLANS.ELITE],
  fullAutomation: [PLANS.PRO, PLANS.ELITE],
  startWhenFull: [PLANS.PRO, PLANS.ELITE],
  startWithMinPlayers: [PLANS.PRO, PLANS.ELITE],
  
  // Analytics features
  basicAnalytics: [PLANS.STARTER, PLANS.PRO, PLANS.ELITE],
  detailedAnalytics: [PLANS.PRO, PLANS.ELITE],
  advancedReports: [PLANS.PRO, PLANS.ELITE],
  unlimitedHistory: [PLANS.ELITE],
  
  // Webhooks
  webhookIntegrations: [PLANS.PRO, PLANS.ELITE]
};

/**
 * Check if a guild has access to a specific feature
 * @param {string} guildId - Guild ID
 * @param {string} featureName - Feature identifier
 * @returns {object} { allowed: boolean, currentPlan: string, requiredPlans: string[], message?: string }
 */
export function checkFeatureAccess(guildId, featureName) {
  const status = getPremiumStatus(guildId);
  const currentPlan = status.isActive ? (status.plan || PLANS.FREE) : PLANS.FREE;
  const requiredPlans = FEATURE_REQUIREMENTS[featureName] || [];
  
  // Check if feature is available for this plan
  const allowed = requiredPlans.includes(currentPlan);
  
  if (!allowed) {
    const planList = requiredPlans.map(p => p.charAt(0).toUpperCase() + p.slice(1)).join(' or ');
    return {
      allowed: false,
      currentPlan,
      requiredPlans,
      message: `This feature requires ${planList} plan. Your current plan: ${currentPlan.charAt(0).toUpperCase() + currentPlan.slice(1)}`
    };
  }
  
  return {
    allowed: true,
    currentPlan,
    requiredPlans
  };
}

/**
 * Express middleware to enforce feature access on specific routes
 * @param {string} featureName - Feature identifier to check
 * @returns {Function} Express middleware
 */
export function requireFeature(featureName) {
  return (req, res, next) => {
    const guildId = req.query.guild || req.params.guildId;
    
    if (!guildId) {
      return res.status(400).json({ error: 'Guild ID required' });
    }
    
    const accessCheck = checkFeatureAccess(guildId, featureName);
    
    if (!accessCheck.allowed) {
      return res.status(403).json({
        error: accessCheck.message,
        featureRequired: featureName,
        currentPlan: accessCheck.currentPlan,
        requiredPlans: accessCheck.requiredPlans
      });
    }
    
    // Attach plan info to request for downstream use
    req.premiumStatus = getPremiumStatus(guildId);
    next();
  };
}

/**
 * Validate tournament data against premium restrictions
 * Ensures premium-only fields are not saved for lower-tier plans
 * @param {string} guildId - Guild ID
 * @param {object} tournamentData - Tournament data to validate
 * @returns {object} { valid: boolean, sanitizedData: object, errors: string[] }
 */
export function validateTournamentData(guildId, tournamentData) {
  const errors = [];
  // Deep-clone to avoid mutating caller objects (prevents cross-call pollution)
  const sanitizedData = JSON.parse(JSON.stringify(tournamentData || {}));
  const status = getPremiumStatus(guildId);
  const plan = status.plan || PLANS.FREE;
  
  // Check public listing (Pro+ only)
  if (sanitizedData.publicListing === true) {
    const access = checkFeatureAccess(guildId, 'publicListings');
    if (!access.allowed) {
      errors.push('Public listings require Pro or Elite plan');
      sanitizedData.publicListing = false;
    }
  }
  
  // Check banner URL (Pro+ only for custom branding)
  if (sanitizedData.bannerUrl) {
    const access = checkFeatureAccess(guildId, 'customBranding');
    if (!access.allowed) {
      errors.push('Custom banners require Pro or Elite plan');
      delete sanitizedData.bannerUrl;
    }
  }
  
  // Check automation settings
  if (sanitizedData.automation) {
    const automation = sanitizedData.automation;
    
    // Auto-start (Pro+ only)
    if (automation.enabled && automation.startCondition !== 'manual') {
      const access = checkFeatureAccess(guildId, 'autoStartTournaments');
      if (!access.allowed) {
        errors.push('Auto-start tournaments require Pro or Elite plan');
        automation.enabled = false;
        automation.startCondition = 'manual';
      }
    }
    
    // Scheduled start (Starter+ only)
    if (automation.startAt) {
      const access = checkFeatureAccess(guildId, 'scheduledTournaments');
      if (!access.allowed) {
        errors.push('Scheduled tournaments require Starter or higher plan');
        delete automation.startAt;
      }
    }
    
    // Start when full / start with min players (Pro+ only)
    if (automation.startWhenFull || automation.startWithMinPlayers) {
      const access = checkFeatureAccess(guildId, 'startWhenFull');
      if (!access.allowed) {
        errors.push('Advanced automation triggers require Pro or Elite plan');
        delete automation.startWhenFull;
        delete automation.startWithMinPlayers;
      }
    }
  }
  
  return {
    valid: errors.length === 0,
    sanitizedData,
    errors,
    plan
  };
}

/**
 * Validate scrim data against premium restrictions
 * @param {string} guildId - Guild ID
 * @param {object} scrimData - Scrim data to validate
 * @returns {object} { valid: boolean, sanitizedData: object, errors: string[] }
 */
export function validateScrimData(guildId, scrimData) {
  const errors = [];
  const sanitizedData = JSON.parse(JSON.stringify(scrimData || {}));
  const status = getPremiumStatus(guildId);
  const plan = status.plan || PLANS.FREE;

  if (sanitizedData.publicListing === true) {
    const access = checkFeatureAccess(guildId, 'publicListings');
    if (!access.allowed) {
      errors.push('Public listings require Pro or Elite plan');
      sanitizedData.publicListing = false;
    }
  }

  if (sanitizedData.bannerUrl) {
    const access = checkFeatureAccess(guildId, 'customBranding');
    if (!access.allowed) {
      errors.push('Custom banners require Pro or Elite plan');
      delete sanitizedData.bannerUrl;
    }
  }

  if (sanitizedData.automation) {
    const access = checkFeatureAccess(guildId, 'scrimAutomation');
    if (!access.allowed) {
      errors.push('Scrim automation requires Starter or higher plan');
      sanitizedData.automation = {
        enabled: false,
        startAt: null,
        endAt: null,
        startWhenTeams: null,
        startWhenFull: false,
        endAfterMinutes: null
      };
    }
  }

  return {
    valid: errors.length === 0,
    sanitizedData,
    errors,
    plan
  };
}

/**
 * Validate customization data against premium restrictions
 * @param {string} guildId - Guild ID
 * @param {object} customizationData - Customization data to validate
 * @returns {object} { valid: boolean, sanitizedData: object, errors: string[] }
 */
export function validateCustomizationData(guildId, customizationData) {
  const errors = [];
  // Deep-clone to avoid mutating caller objects
  const sanitizedData = JSON.parse(JSON.stringify(customizationData || {}));
  
  // Check embed color (Starter+ only)
  if (sanitizedData.embedColor !== undefined) {
    const access = checkFeatureAccess(guildId, 'customEmbedColor');
    if (!access.allowed) {
      errors.push('Custom embed color requires Starter or higher plan');
      delete sanitizedData.embedColor;
    }
  }
  
  // Check custom branding fields (Pro+ only)
  if (
    sanitizedData.footerText !== undefined ||
    sanitizedData.bannerUrl !== undefined ||
    sanitizedData.logoUrl !== undefined ||
    sanitizedData.avatarUrl !== undefined ||
    sanitizedData.customName !== undefined ||
    sanitizedData.customBio !== undefined
  ) {
    const access = checkFeatureAccess(guildId, 'customBranding');
    if (!access.allowed) {
      errors.push('Custom branding requires Pro or Elite plan');
      delete sanitizedData.footerText;
      delete sanitizedData.bannerUrl;
      delete sanitizedData.logoUrl;
      delete sanitizedData.avatarUrl;
      delete sanitizedData.customName;
      delete sanitizedData.customBio;
    }
  }
  
  // Check custom emojis (Elite only)
  if (sanitizedData.customEmoji !== undefined || sanitizedData.emojiUrl !== undefined) {
    const access = checkFeatureAccess(guildId, 'customEmojis');
    if (!access.allowed) {
      errors.push('Custom emojis require Elite plan');
      delete sanitizedData.customEmoji;
      delete sanitizedData.emojiUrl;
    }
  }
  
  // Check thumbnails (Pro+ only)
  if (sanitizedData.thumbnailUrl !== undefined) {
    const access = checkFeatureAccess(guildId, 'customThumbnails');
    if (!access.allowed) {
      errors.push('Custom thumbnails require Pro or Elite plan');
      delete sanitizedData.thumbnailUrl;
    }
  }
  
  return {
    valid: errors.length === 0,
    sanitizedData,
    errors
  };
}

/**
 * Get feature availability info for UI rendering
 * Returns object indicating which features are available for the current plan
 * @param {string} guildId - Guild ID
 * @returns {object} Feature availability map
 */
export function getFeatureAvailability(guildId) {
  const status = getPremiumStatus(guildId);
  const availability = {};
  
  // Check each feature
  for (const [featureName, requiredPlans] of Object.entries(FEATURE_REQUIREMENTS)) {
    const access = checkFeatureAccess(guildId, featureName);
    availability[featureName] = {
      available: access.allowed,
      currentPlan: access.currentPlan,
      requiredPlans: access.requiredPlans
    };
  }
  
  // Add plan info
  availability._planInfo = {
    plan: status.plan,
    isPremium: status.isPremium,
    isActive: status.isActive,
    expiresAt: status.expiresAt,
    daysRemaining: status.daysRemaining
  };
  
  return availability;
}

/**
 * Audit middleware - logs all premium feature access attempts
 * @param {string} featureName - Feature being accessed
 * @returns {Function} Express middleware
 */
export function auditFeatureAccess(featureName) {
  return (req, res, next) => {
    const guildId = req.query.guild || req.params.guildId;
    const userId = req.session?.user?.id;
    const username = req.session?.user?.username;
    
    if (guildId) {
      const status = getPremiumStatus(guildId);
      const access = checkFeatureAccess(guildId, featureName);
      
      console.log(`[Premium Audit] Feature: ${featureName} | Guild: ${guildId} | Plan: ${status.plan} | User: ${username || 'unknown'} (${userId || 'unknown'}) | Access: ${access.allowed ? 'GRANTED' : 'DENIED'}`);
      
      if (!access.allowed) {
        console.warn(`[Premium Violation] Unauthorized access attempt to ${featureName} by guild ${guildId} (plan: ${status.plan})`);
      }
    }
    
    next();
  };
}

/**
 * Sanitize automation config to remove premium-only settings
 * @param {string} guildId - Guild ID
 * @param {object} automation - Automation config
 * @returns {object} Sanitized automation config
 */
export function sanitizeAutomationConfig(guildId, automation) {
  if (!automation) return automation;
  
  const sanitized = { ...automation };
  const status = getPremiumStatus(guildId);
  const plan = status.plan || PLANS.FREE;
  
  // Only Pro+ can use auto-start/auto-end
  if (![PLANS.PRO, PLANS.ELITE].includes(plan)) {
    sanitized.enabled = false;
    delete sanitized.startWhenFull;
    delete sanitized.startWithMinPlayers;
    delete sanitized.autoEnd;
  }
  
  // Only Starter+ can use scheduled start
  if (![PLANS.STARTER, PLANS.PRO, PLANS.ELITE].includes(plan)) {
    delete sanitized.startAt;
    delete sanitized.endAt;
  }
  
  return sanitized;
}

export default {
  checkFeatureAccess,
  requireFeature,
  validateTournamentData,
  validateScrimData,
  validateCustomizationData,
  getFeatureAvailability,
  auditFeatureAccess,
  sanitizeAutomationConfig,
  FEATURE_REQUIREMENTS
};
