/**
 * Advanced Verification System
 * Premium verification features: multiple roles, auto-assign, logs, statistics
 */

import { loadGuild, saveGuild } from "../storage/guildStore.js";
import { getPremiumStatus, logPremiumEvent } from "./premiumUtils.js";
import { checkFeatureGate } from "./featureGates.js";

/**
 * Add a verification role to a guild
 * @param {string} guildId - Guild ID
 * @param {string} roleId - Role ID
 * @param {string} roleName - Role name (for display)
 * @returns {object} { success: boolean, message: string }
 */
export function addVerificationRole(guildId, roleId, roleName) {
  const featureCheck = checkFeatureGate(guildId, "advancedVerification");
  if (!featureCheck.allowed) {
    return { success: false, message: "Advanced verification not available on your plan" };
  }

  const guildData = loadGuild(guildId);
  
  if (!guildData.premium) {
    guildData.premium = {};
  }

  if (!guildData.premium.verificationRoles) {
    guildData.premium.verificationRoles = [];
  }

  // Check if role already exists
  if (guildData.premium.verificationRoles.some(r => r.id === roleId)) {
    return { success: false, message: "This role is already configured for verification" };
  }

  // Check plan limit
  const premiumStatus = getPremiumStatus(guildId);
  const maxRoles = premiumStatus.config?.limits?.maxVerificationRoles || 1;
  
  if (guildData.premium.verificationRoles.length >= maxRoles) {
    return { 
      success: false, 
      message: `Your plan allows ${maxRoles} verification role(s). Upgrade to add more.` 
    };
  }

  guildData.premium.verificationRoles.push({
    id: roleId,
    name: roleName,
    autoAssign: false,
    addedAt: new Date().toISOString(),
    verificationCount: 0
  });

  saveGuild(guildId, guildData);

  logPremiumEvent(guildId, "verification_role_added", {
    roleId,
    roleName
  });

  return { success: true, message: `Verification role **${roleName}** added successfully` };
}

/**
 * Remove a verification role
 * @param {string} guildId - Guild ID
 * @param {string} roleId - Role ID
 * @returns {object} { success: boolean, message: string }
 */
export function removeVerificationRole(guildId, roleId) {
  const guildData = loadGuild(guildId);
  
  if (!guildData.premium?.verificationRoles) {
    return { success: false, message: "No verification roles configured" };
  }

  const index = guildData.premium.verificationRoles.findIndex(r => r.id === roleId);
  
  if (index === -1) {
    return { success: false, message: "Verification role not found" };
  }

  const removed = guildData.premium.verificationRoles.splice(index, 1)[0];
  saveGuild(guildId, guildData);

  logPremiumEvent(guildId, "verification_role_removed", {
    roleId,
    roleName: removed.name
  });

  return { success: true, message: `Verification role removed` };
}

/**
 * Get all verification roles for a guild
 * @param {string} guildId - Guild ID
 * @returns {array} Array of verification roles
 */
export function getVerificationRoles(guildId) {
  const guildData = loadGuild(guildId);
  return guildData.premium?.verificationRoles || [];
}

/**
 * Enable auto-assign for a verification role
 * @param {string} guildId - Guild ID
 * @param {string} roleId - Role ID
 * @returns {object} { success: boolean, message: string }
 */
export function enableAutoAssignVerification(guildId, roleId) {
  const guildData = loadGuild(guildId);
  
  if (!guildData.premium?.verificationRoles) {
    return { success: false, message: "No verification roles found" };
  }

  const role = guildData.premium.verificationRoles.find(r => r.id === roleId);
  
  if (!role) {
    return { success: false, message: "Verification role not found" };
  }

  role.autoAssign = true;
  saveGuild(guildId, guildData);

  logPremiumEvent(guildId, "auto_assign_verification_enabled", {
    roleId,
    roleName: role.name
  });

  return { success: true, message: "Auto-assign enabled for this verification role" };
}

/**
 * Disable auto-assign for a verification role
 * @param {string} guildId - Guild ID
 * @param {string} roleId - Role ID
 * @returns {object} { success: boolean, message: string }
 */
export function disableAutoAssignVerification(guildId, roleId) {
  const guildData = loadGuild(guildId);
  
  const role = guildData.premium?.verificationRoles?.find(r => r.id === roleId);
  
  if (!role) {
    return { success: false, message: "Verification role not found" };
  }

  role.autoAssign = false;
  saveGuild(guildId, guildData);

  logPremiumEvent(guildId, "auto_assign_verification_disabled", {
    roleId,
    roleName: role.name
  });

  return { success: true, message: "Auto-assign disabled for this verification role" };
}

/**
 * Log a verification action
 * @param {string} guildId - Guild ID
 * @param {string} userId - User ID
 * @param {string} action - Action type (verified, failed, etc)
 * @param {object} data - Additional data
 */
export function logVerificationAction(guildId, userId, action, data = {}) {
  const guildData = loadGuild(guildId);

  if (!guildData.premium) {
    guildData.premium = {};
  }

  if (!guildData.premium.verificationLogs) {
    guildData.premium.verificationLogs = [];
  }

  const log = {
    userId,
    action,
    timestamp: new Date().toISOString(),
    ...data
  };

  guildData.premium.verificationLogs.push(log);

  // Keep only last 500 logs
  if (guildData.premium.verificationLogs.length > 500) {
    guildData.premium.verificationLogs = guildData.premium.verificationLogs.slice(-500);
  }

  saveGuild(guildId, guildData);

  // Update role verification count if applicable
  if (data.roleId && guildData.premium.verificationRoles) {
    const role = guildData.premium.verificationRoles.find(r => r.id === data.roleId);
    if (role && action === "verified") {
      role.verificationCount = (role.verificationCount || 0) + 1;
      saveGuild(guildId, guildData);
    }
  }
}

/**
 * Get verification statistics
 * @param {string} guildId - Guild ID
 * @returns {object} Verification stats
 */
export function getVerificationStats(guildId) {
  const guildData = loadGuild(guildId);
  const logs = guildData.premium?.verificationLogs || [];
  const roles = guildData.premium?.verificationRoles || [];

  const stats = {
    totalVerifications: logs.filter(l => l.action === "verified").length,
    totalFailures: logs.filter(l => l.action === "failed").length,
    uniqueUsers: new Set(logs.map(l => l.userId)).size,
    roleStats: {}
  };

  roles.forEach(role => {
    stats.roleStats[role.id] = {
      name: role.name,
      verifications: role.verificationCount || 0,
      autoAssign: role.autoAssign
    };
  });

  return stats;
}

/**
 * Get verification logs for a user
 * @param {string} guildId - Guild ID
 * @param {string} userId - User ID
 * @param {number} limit - Max logs to return
 * @returns {array} User's verification logs
 */
export function getUserVerificationLogs(guildId, userId, limit = 50) {
  const guildData = loadGuild(guildId);
  const logs = guildData.premium?.verificationLogs || [];

  return logs
    .filter(l => l.userId === userId)
    .slice(-limit)
    .reverse();
}

/**
 * Get recent verification activity
 * @param {string} guildId - Guild ID
 * @param {number} limit - Max logs to return
 * @returns {array} Recent verification logs
 */
export function getRecentVerificationActivity(guildId, limit = 50) {
  const guildData = loadGuild(guildId);
  const logs = guildData.premium?.verificationLogs || [];

  return logs.slice(-limit).reverse();
}

export default {
  addVerificationRole,
  removeVerificationRole,
  getVerificationRoles,
  enableAutoAssignVerification,
  disableAutoAssignVerification,
  logVerificationAction,
  getVerificationStats,
  getUserVerificationLogs,
  getRecentVerificationActivity
};
