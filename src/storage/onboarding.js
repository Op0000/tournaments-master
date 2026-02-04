import { loadGuild, saveGuild } from './guildStore.js';

/**
 * Onboarding System
 * Tracks onboarding progress for new guilds/admins
 * Helps guide users through initial setup
 */

/**
 * Get onboarding status for a guild
 * @param {string} guildId - Discord guild ID
 * @returns {object} Onboarding status
 */
export function getOnboardingStatus(guildId) {
  const guild = loadGuild(guildId);
  
  if (!guild.onboarding) {
    // Initialize default onboarding state
    guild.onboarding = {
      dismissed: false,
      completedSteps: [],
      lastVisit: new Date().toISOString(),
      firstVisit: new Date().toISOString()
    };
    saveGuild(guildId, guild);
  }

  return guild.onboarding;
}

/**
 * Mark an onboarding step as completed
 * @param {string} guildId - Discord guild ID
 * @param {string} step - Step identifier (e.g., 'bot_invited', 'verification_setup', 'first_tournament')
 */
export function completeOnboardingStep(guildId, step) {
  const guild = loadGuild(guildId);
  
  if (!guild.onboarding) {
    guild.onboarding = {
      dismissed: false,
      completedSteps: [],
      lastVisit: new Date().toISOString(),
      firstVisit: new Date().toISOString()
    };
  }

  if (!guild.onboarding.completedSteps.includes(step)) {
    guild.onboarding.completedSteps.push(step);
  }

  guild.onboarding.lastVisit = new Date().toISOString();
  saveGuild(guildId, guild);
}

/**
 * Dismiss onboarding for a guild
 * @param {string} guildId - Discord guild ID
 */
export function dismissOnboarding(guildId) {
  const guild = loadGuild(guildId);
  
  if (!guild.onboarding) {
    guild.onboarding = {
      dismissed: true,
      completedSteps: [],
      lastVisit: new Date().toISOString(),
      firstVisit: new Date().toISOString()
    };
  } else {
    guild.onboarding.dismissed = true;
    guild.onboarding.lastVisit = new Date().toISOString();
  }

  saveGuild(guildId, guild);
}

/**
 * Check if onboarding should be shown
 * @param {string} guildId - Discord guild ID
 * @returns {boolean} Whether to show onboarding
 */
export function shouldShowOnboarding(guildId) {
  const status = getOnboardingStatus(guildId);
  
  // Don't show if dismissed
  if (status.dismissed) return false;
  
  // Show if less than 3 steps completed
  return status.completedSteps.length < 3;
}
