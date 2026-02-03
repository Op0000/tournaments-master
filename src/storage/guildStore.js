import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import analyticsUtil from "../utils/analytics.js";
import { logActivity } from "./activityLog.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, "../../data");

// Ensure data directory exists
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

/**
 * Load guild data from JSON file
 * @param {string} guildId - Discord guild ID
 * @returns {object} Guild data with tournaments and points
 */
export function loadGuild(guildId) {
  const filePath = path.join(DATA_DIR, `${guildId}.json`);

  try {
    if (fs.existsSync(filePath)) {
      const data = fs.readFileSync(filePath, "utf-8");
      return JSON.parse(data);
    }
  } catch (err) {
    console.error(`Error loading guild ${guildId}:`, err);
  }

  // Return default structure if file doesn't exist
  return {
    guildId,
    tournaments: {},
    points: {},
    createdAt: new Date().toISOString(),
    premium: {
      plan: "free",
      since: null,
      expiresAt: null,
      billingCycle: "monthly",
      autoRenew: true,
      customization: {
        embedColor: null,
        footerText: null,
        bannerUrl: null,
        customEmoji: {}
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
    }
  };
}

/**
 * Save guild data to JSON file
 * @param {string} guildId - Discord guild ID
 * @param {object} data - Guild data to save
 */
export function saveGuild(guildId, data) {
  const filePath = path.join(DATA_DIR, `${guildId}.json`);

  try {
    // Ensure directory exists
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }

    fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
  } catch (err) {
    console.error(`Error saving guild ${guildId}:`, err);
  }
}

/**
 * Get all tournaments for a guild
 * @param {string} guildId - Discord guild ID
 * @returns {array} Array of tournaments
 */
export function getTournaments(guildId) {
  const data = loadGuild(guildId);
  return Object.values(data.tournaments || {});
}

/**
 * Get a specific tournament
 * @param {string} guildId - Discord guild ID
 * @param {string} tournamentId - Tournament ID
 * @returns {object|null} Tournament data or null
 */
export function getTournament(guildId, tournamentId) {
  const data = loadGuild(guildId);
  return data.tournaments?.[tournamentId] || null;
}

/**
 * Create a new tournament
 * @param {string} guildId - Discord guild ID
 * @param {object} tournamentData - Tournament details
 * @returns {object|null} Created tournament or null if error
 */
export function createTournament(guildId, tournamentData) {
  const data = loadGuild(guildId);
  data.tournaments ??= {};

  const tournamentId = tournamentData.id;

  if (data.tournaments[tournamentId]) {
    return null; // Tournament already exists
  }

  data.tournaments[tournamentId] = {
    id: tournamentId,
    name: tournamentData.name || tournamentId,
    description: tournamentData.description || "",
    lifecycle: "open",
    maxSlots: tournamentData.maxSlots || 0,
    groups: tournamentData.groups || 0,
    players: [],
    rules: tournamentData.rules || [],
    createdAt: new Date().toISOString(),
    startedAt: null,
    endedAt: null,
    prize: tournamentData.prize || "",
    organizerId: tournamentData.organizerId || null,
    // Entry settings
    isPaid: tournamentData.isPaid || false,
    pass: tournamentData.pass || null,
    // Channel references
    channelId: tournamentData.channelId || null,
    infoMessageId: tournamentData.infoMessageId || null,
    rulesMessageId: tournamentData.rulesMessageId || null,
    // Premium features
    publicListing: tournamentData.publicListing || false,
    bannerUrl: tournamentData.bannerUrl || null,
    archived: false,
    // automation defaults
    automation: {
      enabled: tournamentData.automation?.enabled || false,
      startAt: tournamentData.automation?.startAt || null,
      startWhenPlayers: tournamentData.automation?.startWhenPlayers || null,
      startWhenFull: tournamentData.automation?.startWhenFull || false,
      endAt: tournamentData.automation?.endAt || null,
      endAfterMinutes: tournamentData.automation?.endAfterMinutes || null
    }
  };

  saveGuild(guildId, data);

  // Best-effort analytics: non-blocking and read-only to tournaments state
  try {
    analyticsUtil.recordEvent(guildId, "tournament_created", { userId: data.tournaments[tournamentId].organizerId });
    logActivity(guildId, 'tournament_created', {
      tournamentId,
      tournamentName: data.tournaments[tournamentId].name,
      organizerId: data.tournaments[tournamentId].organizerId
    });
  } catch (e) {
    console.error("analytics.recordEvent failed (createTournament):", e);
  }

  return data.tournaments[tournamentId];
}

/**
 * Update a tournament
 * @param {string} guildId - Discord guild ID
 * @param {string} tournamentId - Tournament ID
 * @param {object} updates - Fields to update
 * @returns {object|null} Updated tournament or null
 */
export function updateTournament(guildId, tournamentId, updates) {
  const data = loadGuild(guildId);
  const tournament = data.tournaments?.[tournamentId];

  if (!tournament) return null;

  const prevLifecycle = tournament.lifecycle;
  Object.assign(tournament, updates);

  if (updates.lifecycle === "started" && !tournament.startedAt) {
    tournament.startedAt = new Date().toISOString();
  }
  if (updates.lifecycle === "ended" && !tournament.endedAt) {
    tournament.endedAt = new Date().toISOString();
  }

  saveGuild(guildId, data);
{
        analyticsUtil.recordEvent(guildId, "tournament_started", {});
        logActivity(guildId, 'tournament_started', {
          tournamentId,
          tournamentName: tournament.name
        });
      }
      if (updates.lifecycle === "ended") {
        analyticsUtil.recordEvent(guildId, "tournament_ended", {});
        logActivity(guildId, 'tournament_ended', {
          tournamentId,
          tournamentName: tournament.name
        });
      }
  try {
    if (prevLifecycle !== updates.lifecycle) {
      if (updates.lifecycle === "started") analyticsUtil.recordEvent(guildId, "tournament_started", {});
      if (updates.lifecycle === "ended") analyticsUtil.recordEvent(guildId, "tournament_ended", {});
    }
  } catch (e) {
    console.error("analytics.recordEvent failed (updateTournament):", e);
  }

  return tournament;
}

/**
 * Delete a tournament
 * @param {string} guildId - Discord guild ID
 * @param {string} tournamentId - Tournament ID
 * @returns {boolean} Success status
 */
export function deleteTournament(guildId, tournamentId) {
  const data = loadGuild(guildId);

  const tournament = data.tournaments?.[tournamentId];
  if (!tournament) return false;

  // If it had a scheduled start, decrement scheduled usage tracking safely
  try {
    if (tournament.automation?.startAt) {
      import("../premium/premiumUtils.js").then(m => m.incrementUsage(guildId, "scheduledCount", -1)).catch(e => {
        console.error("Failed to decrement scheduledCount on delete:", e);
      });
    }
  } catch (e) {
    // Best-effort; don't fail delete on tracking error
    console.error("Failed to update scheduledCount on delete:", e);
  }

  delete data.tournaments[tournamentId];
  saveGuild(guildId, data);
  return true;
}

/**
 * Add a player to a tournament
 * @param {string} guildId - Discord guild ID
 * @param {string} tournamentId - Tournament ID
 * @param {string} userId - Discord user ID
 * @returns {boolean} Success status
 */
export function addPlayerToTournament(guildId, tournamentId, userId) {
  const data = loadGuild(guildId);
  const tournament = data.tournaments?.[tournamentId];

  if (!tournament) return false;
  // Support legacy string entries and new object entries
  if (tournament.players.some(p => (typeof p === 'string' ? p === userId : p && p.userId === userId))) return false;
  logActivity(guildId, 'player_joined', {
      tournamentId,
      tournamentName: tournament.name,
      userId
    });
  
  if (tournament.maxSlots && tournament.players.length >= tournament.maxSlots) {
    return false; // Tournament full
  }

  // Preserve legacy behaviour for this helper by adding a string ID if called
  tournament.players.push(userId);
  saveGuild(guildId, data);

  // Record analytics (best-effort)
  try {
    analyticsUtil.recordEvent(guildId, "player_joined", { userId });
  } catch (e) {
    console.error("analytics.recordEvent failed (addPlayerToTournament):", e);
  }

  return true;
}

/**
 * Remove a player from a tournament
 * @param {string} guildId - Discord guild ID
 * @param {string} tournamentId - Tournament ID
 * @param {string} userId - Discord user ID
 * @returns {boolean} Success status
 */
export function removePlayerFromTournament(guildId, tournamentId, userId) {
  const data = loadGuild(guildId);
  const tournament = data.tournaments?.[tournamentId];

  if (!tournament) return false;

  const initialLength = tournament.players.length;
  tournament.players = tournament.players.filter(p => {
    if (typeof p === 'string') return p !== userId;
    if (p && typeof p === 'object' && p.userId) return p.userId !== userId;
    return true;
  });

  if (tournament.players.length < initialLength) {
    saveGuild(guildId, data);

    // Record analytics (best-effort)
    try {
      analyticsUtil.recordEvent(guildId, "player_left", { userId });
      logActivity(guildId, 'player_left', {
        tournamentId,
        tournamentName: tournament.name,
        userId
      });
    } catch (e) {
      console.error("analytics.recordEvent failed (removePlayerFromTournament):", e);
    }

    return true;
  }

  return false;
}

/**
 * Archive a tournament (preserve data, mark archived)
 * @param {string} guildId
 * @param {string} tournamentId
 * @returns {boolean}
 */
export function archiveTournament(guildId, tournamentId) {
  const data = loadGuild(guildId);
  const t = data.tournaments?.[tournamentId];
  if (!t) return false;

  t.archived = true;
  if (!data.archivedTournaments) data.archivedTournaments = {};
  data.archivedTournaments[tournamentId] = { ...t, archivedAt: new Date().toISOString() };

  // keep original in tournaments for backward compatibility but mark archived
  saveGuild(guildId, data);
  return true;
}

/**
 * Get archived tournaments for guild
 * @param {string} guildId
 * @returns {array}
 */
export function getArchivedTournaments(guildId) {
  const data = loadGuild(guildId);
  return Object.values(data.archivedTournaments || {});
}

/**
 * Get all points for a guild
 * @param {string} guildId - Discord guild ID
 * @returns {object} Points data
 */
export function getPointsLeaderboard(guildId) {
  const data = loadGuild(guildId);
  return data.points || {};
}

/**
 * Update a user's points
 * @param {string} guildId - Discord guild ID
 * @param {string} userId - Discord user ID
 * @param {number} points - Points to set
 */
export function setUserPoints(guildId, userId, points) {
  const data = loadGuild(guildId);
  data.points ??= {};
  data.points[userId] = Math.max(0, points);
  saveGuild(guildId, data);
}

/**
 * Add points to a user
 * @param {string} guildId - Discord guild ID
 * @param {string} userId - Discord user ID
 * @param {number} points - Points to add
 */
export function addUserPoints(guildId, userId, points) {
  const data = loadGuild(guildId);
  data.points ??= {};
  data.points[userId] ??= 0;
  data.points[userId] += points;
  saveGuild(guildId, data);
}

// ================================
// Verification Role (Per Guild)
// ================================

export function setVerifiedRole(guildId, roleId) {
  const guild = loadGuild(guildId);
  guild.verifiedRoleId = roleId;
  // Also add to verifiedRoles array for multi-role support
  if (!guild.verifiedRoles) guild.verifiedRoles = [];
  if (!guild.verifiedRoles.includes(roleId)) {
    guild.verifiedRoles.push(roleId);
  }
  saveGuild(guildId, guild);
}

export function getVerifiedRole(guildId) {
  const guild = loadGuild(guildId);
  return guild.verifiedRoleId || null;
}

/**
 * Add an additional verification role (Pro+ feature)
 * @param {string} guildId - Guild ID
 * @param {string} roleId - Role ID to add
 * @returns {boolean} Success
 */
export function addVerificationRole(guildId, roleId) {
  const guild = loadGuild(guildId);
  if (!guild.verifiedRoles) guild.verifiedRoles = [];
  
  if (guild.verifiedRoles.includes(roleId)) {
    return false; // Already exists
  }

  // For now, don't enforce limit check here - defer to caller
  // (to avoid circular import, implement check in command)

  guild.verifiedRoles.push(roleId);
  saveGuild(guildId, guild);
  return true;
}

/**
 * Get all verification roles for a guild
 * @param {string} guildId - Guild ID
 * @returns {array} Array of role IDs
 */
export function getVerificationRoles(guildId) {
  const guild = loadGuild(guildId);
  return guild.verifiedRoles || [guild.verifiedRoleId].filter(Boolean);
}

/**
 * Remove a verification role
 * @param {string} guildId - Guild ID
 * @param {string} roleId - Role ID to remove
 * @returns {boolean} Success
 */
export function removeVerificationRole(guildId, roleId) {
  const guild = loadGuild(guildId);
  if (!guild.verifiedRoles) guild.verifiedRoles = [];
  
  const idx = guild.verifiedRoles.indexOf(roleId);
  if (idx === -1) return false;

  guild.verifiedRoles.splice(idx, 1);
  
  // If removing the primary role, set a new primary
  if (guild.verifiedRoleId === roleId) {
    guild.verifiedRoleId = guild.verifiedRoles[0] || null;
  }

  saveGuild(guildId, guild);
  return true;}