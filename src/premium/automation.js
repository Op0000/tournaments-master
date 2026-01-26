/**
 * Premium Automation System
 * Handles tournament automation features (auto start/end, scheduled tournaments, lifecycle)
 */

import { loadGuild, saveGuild } from "../storage/guildStore.js";
import { getPremiumStatus, canUseAutomation, logPremiumEvent } from "./premiumUtils.js";
import { checkAutomationGate } from "./featureGates.js";

/**
 * Get scheduled tournaments for a guild
 * @param {string} guildId - Guild ID
 * @returns {array} Array of scheduled tournaments
 */
export function getScheduledTournaments(guildId) {
  const guildData = loadGuild(guildId);
  return guildData.premium?.scheduledTournaments || [];
}

/**
 * Schedule a tournament to start at a specific time
 * @param {string} guildId - Guild ID
 * @param {string} tournamentId - Tournament ID
 * @param {Date} startTime - When tournament should start
 * @returns {object} { success: boolean, message: string, scheduled?: boolean }
 */
export function scheduleTournamentStart(guildId, tournamentId, startTime) {
  const autoCheck = checkAutomationGate(guildId, "scheduledTournaments");
  if (!autoCheck.allowed) {
    return { success: false, message: autoCheck.message };
  }

  const guildData = loadGuild(guildId);
  
  if (!guildData.premium) {
    return { success: false, message: "Premium not initialized" };
  }

  if (!guildData.premium.scheduledTournaments) {
    guildData.premium.scheduledTournaments = [];
  }

  const scheduled = {
    id: `scheduled_${Date.now()}`,
    tournamentId,
    scheduledTime: startTime.toISOString(),
    createdAt: new Date().toISOString(),
    executed: false,
    error: null
  };

  guildData.premium.scheduledTournaments.push(scheduled);
  saveGuild(guildId, guildData);

  logPremiumEvent(guildId, "tournament_scheduled", {
    tournamentId,
    scheduledTime: startTime.toISOString()
  });

  return { success: true, scheduled: true, message: "Tournament scheduled successfully" };
}

/**
 * Cancel a scheduled tournament
 * @param {string} guildId - Guild ID
 * @param {string} scheduleId - Schedule ID
 * @returns {object} { success: boolean, message: string }
 */
export function cancelScheduledTournament(guildId, scheduleId) {
  const guildData = loadGuild(guildId);
  
  if (!guildData.premium?.scheduledTournaments) {
    return { success: false, message: "No scheduled tournaments found" };
  }

  const index = guildData.premium.scheduledTournaments.findIndex(s => s.id === scheduleId);
  
  if (index === -1) {
    return { success: false, message: "Scheduled tournament not found" };
  }

  const removed = guildData.premium.scheduledTournaments.splice(index, 1)[0];
  saveGuild(guildId, guildData);

  logPremiumEvent(guildId, "tournament_schedule_cancelled", {
    scheduleId,
    tournamentId: removed.tournamentId
  });

  return { success: true, message: "Schedule cancelled" };
}

/**
 * Set auto-close registration time for a tournament
 * @param {string} guildId - Guild ID
 * @param {string} tournamentId - Tournament ID
 * @param {number} minutesBefore - Minutes before tournament start to close registration
 * @returns {object} { success: boolean, message: string }
 */
export function setAutoRegistrationClose(guildId, tournamentId, minutesBefore = 30) {
  const autoCheck = checkAutomationGate(guildId, "autoRegistrationClose");
  if (!autoCheck.allowed) {
    return { success: false, message: autoCheck.message };
  }

  const guildData = loadGuild(guildId);
  const tournament = guildData.tournaments?.[tournamentId];

  if (!tournament) {
    return { success: false, message: "Tournament not found" };
  }

  if (!guildData.premium) {
    guildData.premium = {};
  }

  if (!guildData.premium.automationSettings) {
    guildData.premium.automationSettings = {};
  }

  guildData.premium.automationSettings[tournamentId] = {
    autoCloseRegistration: true,
    closeBeforeStart: minutesBefore,
    lastUpdated: new Date().toISOString()
  };

  saveGuild(guildId, guildData);

  logPremiumEvent(guildId, "auto_registration_close_set", {
    tournamentId,
    minutesBefore
  });

  return { success: true, message: `Registration will auto-close ${minutesBefore} minutes before start` };
}

/**
 * Enable auto-start for a tournament
 * @param {string} guildId - Guild ID
 * @param {string} tournamentId - Tournament ID
 * @param {Date} startTime - When to auto-start
 * @returns {object} { success: boolean, message: string }
 */
export function enableAutoStartTournament(guildId, tournamentId, startTime) {
  const autoCheck = checkAutomationGate(guildId, "autoStartTournaments");
  if (!autoCheck.allowed) {
    return { success: false, message: autoCheck.message };
  }

  const guildData = loadGuild(guildId);
  const tournament = guildData.tournaments?.[tournamentId];

  if (!tournament) {
    return { success: false, message: "Tournament not found" };
  }

  if (!guildData.premium?.automationSettings) {
    guildData.premium.automationSettings = {};
  }

  guildData.premium.automationSettings[tournamentId] = {
    ...guildData.premium.automationSettings[tournamentId],
    autoStart: true,
    autoStartTime: startTime.toISOString(),
    lastUpdated: new Date().toISOString()
  };

  saveGuild(guildId, guildData);

  logPremiumEvent(guildId, "auto_start_enabled", {
    tournamentId,
    startTime: startTime.toISOString()
  });

  return { success: true, message: "Tournament will automatically start at the scheduled time" };
}

/**
 * Enable auto-end for a tournament
 * @param {string} guildId - Guild ID
 * @param {string} tournamentId - Tournament ID
 * @param {Date} endTime - When to auto-end
 * @returns {object} { success: boolean, message: string }
 */
export function enableAutoEndTournament(guildId, tournamentId, endTime) {
  const autoCheck = checkAutomationGate(guildId, "autoEndTournaments");
  if (!autoCheck.allowed) {
    return { success: false, message: autoCheck.message };
  }

  const guildData = loadGuild(guildId);
  const tournament = guildData.tournaments?.[tournamentId];

  if (!tournament) {
    return { success: false, message: "Tournament not found" };
  }

  if (!guildData.premium?.automationSettings) {
    guildData.premium.automationSettings = {};
  }

  guildData.premium.automationSettings[tournamentId] = {
    ...guildData.premium.automationSettings[tournamentId],
    autoEnd: true,
    autoEndTime: endTime.toISOString(),
    lastUpdated: new Date().toISOString()
  };

  saveGuild(guildId, guildData);

  logPremiumEvent(guildId, "auto_end_enabled", {
    tournamentId,
    endTime: endTime.toISOString()
  });

  return { success: true, message: "Tournament will automatically end at the scheduled time" };
}

/**
 * Get automation settings for a tournament
 * @param {string} guildId - Guild ID
 * @param {string} tournamentId - Tournament ID
 * @returns {object} Automation settings
 */
export function getAutomationSettings(guildId, tournamentId) {
  const guildData = loadGuild(guildId);
  return guildData.premium?.automationSettings?.[tournamentId] || {
    autoCloseRegistration: false,
    autoStart: false,
    autoEnd: false
  };
}

/**
 * Get all pending automation tasks for a guild
 * @param {string} guildId - Guild ID
 * @returns {array} Array of pending tasks
 */
export function getPendingAutomationTasks(guildId) {
  const guildData = loadGuild(guildId);
  const tasks = [];
  const now = new Date();

  // Check for scheduled tournaments
  guildData.premium?.scheduledTournaments?.forEach(schedule => {
    if (!schedule.executed && new Date(schedule.scheduledTime) > now) {
      tasks.push({
        type: "tournament_start",
        scheduledTime: schedule.scheduledTime,
        tournamentId: schedule.tournamentId,
        scheduleId: schedule.id
      });
    }
  });

  // Check for auto-start/end
  guildData.premium?.automationSettings && Object.entries(guildData.premium.automationSettings).forEach(([tourneyId, settings]) => {
    if (settings.autoStart && new Date(settings.autoStartTime) > now) {
      tasks.push({
        type: "auto_start",
        scheduledTime: settings.autoStartTime,
        tournamentId: tourneyId
      });
    }
    if (settings.autoEnd && new Date(settings.autoEndTime) > now) {
      tasks.push({
        type: "auto_end",
        scheduledTime: settings.autoEndTime,
        tournamentId: tourneyId
      });
    }
  });

  return tasks.sort((a, b) => new Date(a.scheduledTime) - new Date(b.scheduledTime));
}

/**
 * Check if a tournament has auto-announcements enabled
 * @param {string} guildId - Guild ID
 * @param {string} tournamentId - Tournament ID
 * @returns {boolean} Whether auto-announcements are enabled
 */
export function hasAutoAnnouncements(guildId, tournamentId) {
  const settings = getAutomationSettings(guildId, tournamentId);
  return settings.autoAnnouncements === true;
}

export default {
  getScheduledTournaments,
  scheduleTournamentStart,
  cancelScheduledTournament,
  setAutoRegistrationClose,
  enableAutoStartTournament,
  enableAutoEndTournament,
  getAutomationSettings,
  getPendingAutomationTasks,
  hasAutoAnnouncements
};
