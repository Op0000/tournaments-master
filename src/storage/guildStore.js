import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { readEncryptedJson, writeEncryptedJson } from "../utils/encryptedStorage.js";
import analyticsUtil from "../utils/analytics.js";
import { logActivity } from "./activityLog.js";
import {
  getNextTournamentSlotStart,
  getTournamentMode,
  getTournamentRegisteredPlayerCount,
  getTournamentTeamSize,
} from "../utils/tournamentRoster.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, "../../data");
const SCRIM_TEAM_SIZE_BY_MODE = {
  solo: 1,
  duo: 2,
  squad: 4
};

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
    const data = readEncryptedJson(filePath);
    if (data) return data;
  } catch (err) {
    console.error(`Error loading guild ${guildId}:`, err);
  }

  // Return default structure if file doesn't exist
  return {
    guildId,
    tournaments: {},
    scrims: {},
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
          scrimsCreated: 0,
          scrimsActive: 0,
          totalScrimTeams: 0,
          scheduledScrimsCount: 0,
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

    writeEncryptedJson(filePath, data);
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

  try {
    if (prevLifecycle !== updates.lifecycle) {
      if (updates.lifecycle === "started") {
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
  tournament.players ??= [];
  if (getTournamentMode(tournament) !== "solo") return false;
  if (tournament.players.some(p => (typeof p === "string" ? p === userId : p && p.userId === userId))) return false;
  const slotCount = getTournamentTeamSize(tournament);
  const playerCount = getTournamentRegisteredPlayerCount(tournament);
  if (Number(tournament.maxSlots) > 0 && playerCount + slotCount > Number(tournament.maxSlots)) return false;
  const slotStart = getNextTournamentSlotStart(tournament, slotCount);
  if (!slotStart) return false;

  tournament.players.push({
    userId,
    slotStart,
    slotCount,
    mode: "solo",
    joinedAt: Date.now(),
  });
  saveGuild(guildId, data);
  logActivity(guildId, "player_joined", {
    tournamentId,
    tournamentName: tournament.name,
    userId,
  });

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

  tournament.players ??= [];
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

function normalizeScrimMode(mode) {
  const normalized = String(mode || "solo").trim().toLowerCase();
  return SCRIM_TEAM_SIZE_BY_MODE[normalized] ? normalized : "solo";
}

function normalizeFixtureFormat(format) {
  const normalized = String(format || "manual").trim().toLowerCase();
  if (["round_robin", "single_elimination", "manual"].includes(normalized)) {
    return normalized;
  }
  return "manual";
}

function normalizeId(input) {
  return String(input || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^-|-$/g, "");
}

function uniqueTeamId(scrim, preferredId, fallbackName = "team") {
  const baseFromId = normalizeId(preferredId);
  const baseFromName = normalizeId(fallbackName);
  const seed = baseFromId || baseFromName || "team";
  const existing = new Set((scrim.teams || []).map(team => team.id));

  if (!existing.has(seed)) return seed;

  let counter = 2;
  while (existing.has(`${seed}-${counter}`)) {
    counter += 1;
  }
  return `${seed}-${counter}`;
}

function uniqueMatchId(scrim) {
  const existing = new Set((scrim.matches || []).map(match => match.id));
  const seed = `match-${Date.now().toString(36)}`;

  if (!existing.has(seed)) return seed;

  let counter = 2;
  while (existing.has(`${seed}-${counter}`)) {
    counter += 1;
  }
  return `${seed}-${counter}`;
}

export function getScrimTeamSize(mode) {
  const normalizedMode = normalizeScrimMode(mode);
  return SCRIM_TEAM_SIZE_BY_MODE[normalizedMode];
}

function normalizeTeamMembers(leaderId, teammates = []) {
  const compact = [leaderId, ...(Array.isArray(teammates) ? teammates : [])]
    .map(member => String(member || "").trim())
    .filter(Boolean);

  const deduped = [];
  const seen = new Set();
  for (const member of compact) {
    if (seen.has(member)) continue;
    seen.add(member);
    deduped.push(member);
  }

  return deduped;
}

/**
 * Get all scrims for a guild
 * @param {string} guildId - Discord guild ID
 * @returns {array} Array of scrims
 */
export function getScrims(guildId) {
  const data = loadGuild(guildId);
  return Object.values(data.scrims || {});
}

/**
 * Get a specific scrim
 * @param {string} guildId - Discord guild ID
 * @param {string} scrimId - Scrim ID
 * @returns {object|null} Scrim data or null
 */
export function getScrim(guildId, scrimId) {
  const data = loadGuild(guildId);
  return data.scrims?.[scrimId] || null;
}

/**
 * Create a new scrim
 * @param {string} guildId - Discord guild ID
 * @param {object} scrimData - Scrim details
 * @returns {object|null} Created scrim or null if error
 */
export function createScrim(guildId, scrimData) {
  const data = loadGuild(guildId);
  data.scrims ??= {};

  const scrimId = String(scrimData?.id || "").trim();
  if (!scrimId) return null;
  if (data.scrims[scrimId]) return null;

  const mode = normalizeScrimMode(scrimData.mode);

  data.scrims[scrimId] = {
    id: scrimId,
    type: "scrim",
    name: scrimData.name || scrimId,
    description: scrimData.description || "",
    lifecycle: "open",
    mode,
    teamSize: getScrimTeamSize(mode),
    fixtureFormat: normalizeFixtureFormat(scrimData.fixtureFormat),
    maxTeams: Number(scrimData.maxTeams) > 0 ? Number(scrimData.maxTeams) : 0,
    teams: [],
    matches: [],
    createdAt: new Date().toISOString(),
    startedAt: null,
    endedAt: null,
    organizerId: scrimData.organizerId || null,
    channelId: scrimData.channelId || null,
    infoMessageId: scrimData.infoMessageId || null,
    publicListing: scrimData.publicListing || false,
    bannerUrl: scrimData.bannerUrl || null,
    automation: {
      enabled: scrimData.automation?.enabled || false,
      startAt: scrimData.automation?.startAt || null,
      startWhenTeams: Number(scrimData.automation?.startWhenTeams) > 0
        ? Number(scrimData.automation.startWhenTeams)
        : null,
      startWhenFull: scrimData.automation?.startWhenFull || false,
      endAt: scrimData.automation?.endAt || null,
      endAfterMinutes: Number(scrimData.automation?.endAfterMinutes) > 0
        ? Number(scrimData.automation.endAfterMinutes)
        : null
    },
    lastTriggeredBy: null,
    archived: false
  };

  saveGuild(guildId, data);

  try {
    analyticsUtil.recordEvent(guildId, "scrim_created", { userId: data.scrims[scrimId].organizerId });
    logActivity(guildId, "scrim_created", {
      scrimId,
      scrimName: data.scrims[scrimId].name,
      organizerId: data.scrims[scrimId].organizerId
    });
  } catch (e) {
    console.error("analytics.recordEvent failed (createScrim):", e);
  }

  return data.scrims[scrimId];
}

/**
 * Update a scrim
 * @param {string} guildId - Discord guild ID
 * @param {string} scrimId - Scrim ID
 * @param {object} updates - Fields to update
 * @returns {object|null} Updated scrim or null
 */
export function updateScrim(guildId, scrimId, updates) {
  const data = loadGuild(guildId);
  const scrim = data.scrims?.[scrimId];
  if (!scrim) return null;

  const prevLifecycle = scrim.lifecycle;
  const mergedUpdates = { ...updates };

  if (mergedUpdates.mode) {
    const normalizedMode = normalizeScrimMode(mergedUpdates.mode);
    mergedUpdates.mode = normalizedMode;
    mergedUpdates.teamSize = getScrimTeamSize(normalizedMode);
  }

  if (mergedUpdates.fixtureFormat) {
    mergedUpdates.fixtureFormat = normalizeFixtureFormat(mergedUpdates.fixtureFormat);
  }

  if (mergedUpdates.maxTeams !== undefined) {
    const maxTeams = Number(mergedUpdates.maxTeams);
    mergedUpdates.maxTeams = maxTeams > 0 ? maxTeams : 0;
  }

  Object.assign(scrim, mergedUpdates);

  if (mergedUpdates.lifecycle === "started" && !scrim.startedAt) {
    scrim.startedAt = new Date().toISOString();
  }
  if (mergedUpdates.lifecycle === "ended" && !scrim.endedAt) {
    scrim.endedAt = new Date().toISOString();
  }

  saveGuild(guildId, data);

  try {
    if (prevLifecycle !== mergedUpdates.lifecycle) {
      if (mergedUpdates.lifecycle === "started") {
        analyticsUtil.recordEvent(guildId, "scrim_started", { scrimId });
        logActivity(guildId, "scrim_started", { scrimId, scrimName: scrim.name });
      }
      if (mergedUpdates.lifecycle === "ended") {
        analyticsUtil.recordEvent(guildId, "scrim_ended", { scrimId });
        logActivity(guildId, "scrim_ended", { scrimId, scrimName: scrim.name });
      }
    }
  } catch (e) {
    console.error("analytics.recordEvent failed (updateScrim):", e);
  }

  return scrim;
}

/**
 * Delete a scrim
 * @param {string} guildId - Discord guild ID
 * @param {string} scrimId - Scrim ID
 * @returns {boolean} Success status
 */
export function deleteScrim(guildId, scrimId) {
  const data = loadGuild(guildId);
  if (!data.scrims?.[scrimId]) return false;

  delete data.scrims[scrimId];
  saveGuild(guildId, data);
  return true;
}

/**
 * Add team to scrim
 * @param {string} guildId
 * @param {string} scrimId
 * @param {object} teamData
 * @returns {object} { ok, error, scrim, team }
 */
export function addTeamToScrim(guildId, scrimId, teamData) {
  const data = loadGuild(guildId);
  const scrim = data.scrims?.[scrimId];
  if (!scrim) return { ok: false, error: "Scrim not found" };
  if (scrim.lifecycle !== "open") return { ok: false, error: "Scrim is not open for team registration" };

  scrim.teams ??= [];

  if (scrim.maxTeams > 0 && scrim.teams.length >= scrim.maxTeams) {
    return { ok: false, error: "Scrim is full" };
  }

  const leaderId = String(teamData?.leaderId || "").trim();
  if (!leaderId) return { ok: false, error: "Team leader is required" };

  const members = normalizeTeamMembers(leaderId, teamData.members || []);
  const requiredTeamSize = getScrimTeamSize(scrim.mode);
  if (members.length !== requiredTeamSize) {
    return {
      ok: false,
      error: `Team must have exactly ${requiredTeamSize} member(s) for ${scrim.mode.toUpperCase()} mode`
    };
  }

  const existingMembers = new Set();
  for (const team of scrim.teams) {
    (team.members || []).forEach(member => existingMembers.add(member));
  }
  if (members.some(member => existingMembers.has(member))) {
    return { ok: false, error: "One or more members are already in another team" };
  }

  const teamId = uniqueTeamId(scrim, teamData.teamId, teamData.name || "team");
  const team = {
    id: teamId,
    name: String(teamData?.name || teamId).trim(),
    leaderId,
    members,
    status: "accepted",
    joinedAt: new Date().toISOString()
  };

  scrim.teams.push(team);
  saveGuild(guildId, data);

  try {
    analyticsUtil.recordEvent(guildId, "scrim_team_joined", { scrimId, teamId });
    logActivity(guildId, "scrim_team_joined", {
      scrimId,
      scrimName: scrim.name,
      teamId,
      teamName: team.name,
      leaderId
    });
  } catch (e) {
    console.error("analytics.recordEvent failed (addTeamToScrim):", e);
  }

  return { ok: true, scrim, team };
}

/**
 * Remove a team from scrim
 * @param {string} guildId
 * @param {string} scrimId
 * @param {string} teamId
 * @returns {boolean}
 */
export function removeTeamFromScrim(guildId, scrimId, teamId) {
  const data = loadGuild(guildId);
  const scrim = data.scrims?.[scrimId];
  if (!scrim) return false;

  const before = (scrim.teams || []).length;
  scrim.teams = (scrim.teams || []).filter(team => team.id !== teamId);

  if (scrim.teams.length === before) return false;

  // Remove or reset matches impacted by this team
  scrim.matches = (scrim.matches || []).filter(match => match.teamAId !== teamId && match.teamBId !== teamId);

  saveGuild(guildId, data);

  try {
    analyticsUtil.recordEvent(guildId, "scrim_team_removed", { scrimId, teamId });
    logActivity(guildId, "scrim_team_removed", {
      scrimId,
      scrimName: scrim.name,
      teamId
    });
  } catch (e) {
    console.error("analytics.recordEvent failed (removeTeamFromScrim):", e);
  }

  return true;
}

/**
 * Replace all scrim fixtures
 * @param {string} guildId
 * @param {string} scrimId
 * @param {array} matches
 * @returns {object|null}
 */
export function replaceScrimMatches(guildId, scrimId, matches = []) {
  const data = loadGuild(guildId);
  const scrim = data.scrims?.[scrimId];
  if (!scrim) return null;

  const nextMatches = (Array.isArray(matches) ? matches : []).map((match, index) => ({
    id: String(match.id || `match-${index + 1}`),
    round: Number(match.round) > 0 ? Number(match.round) : 1,
    teamAId: String(match.teamAId || "").trim(),
    teamBId: String(match.teamBId || "").trim(),
    status: "pending",
    result: null,
    submittedAt: null,
    reportedBy: null,
    confirmedAt: null,
    confirmedBy: null,
    rejectionReason: null,
    createdAt: new Date().toISOString()
  }));

  scrim.matches = nextMatches;
  saveGuild(guildId, data);

  try {
    logActivity(guildId, "scrim_fixtures_generated", {
      scrimId,
      scrimName: scrim.name,
      fixtureFormat: scrim.fixtureFormat,
      matchCount: nextMatches.length
    });
  } catch (e) {
    console.error("activity log failed (replaceScrimMatches):", e);
  }

  return scrim;
}

/**
 * Create a manual scrim match
 * @param {string} guildId
 * @param {string} scrimId
 * @param {object} data
 * @returns {object} { ok, error, scrim, match }
 */
export function createManualScrimMatch(guildId, scrimId, data) {
  const guildData = loadGuild(guildId);
  const scrim = guildData.scrims?.[scrimId];
  if (!scrim) return { ok: false, error: "Scrim not found" };

  const teamAId = String(data?.teamAId || "").trim();
  const teamBId = String(data?.teamBId || "").trim();
  if (!teamAId || !teamBId) return { ok: false, error: "Both teams are required" };
  if (teamAId === teamBId) return { ok: false, error: "A match must contain two different teams" };

  const teamMap = new Set((scrim.teams || []).map(team => team.id));
  if (!teamMap.has(teamAId) || !teamMap.has(teamBId)) {
    return { ok: false, error: "One or both teams do not exist in this scrim" };
  }

  scrim.matches ??= [];
  const match = {
    id: uniqueMatchId(scrim),
    round: Number(data?.round) > 0 ? Number(data.round) : 1,
    teamAId,
    teamBId,
    status: "pending",
    result: null,
    submittedAt: null,
    reportedBy: null,
    confirmedAt: null,
    confirmedBy: null,
    rejectionReason: null,
    createdAt: new Date().toISOString()
  };

  scrim.matches.push(match);
  saveGuild(guildId, guildData);

  return { ok: true, scrim, match };
}

/**
 * Submit scrim match result
 * @param {string} guildId
 * @param {string} scrimId
 * @param {string} matchId
 * @param {object} data
 * @returns {object} { ok, error, scrim, match }
 */
export function submitScrimMatchResult(guildId, scrimId, matchId, data) {
  const guildData = loadGuild(guildId);
  const scrim = guildData.scrims?.[scrimId];
  if (!scrim) return { ok: false, error: "Scrim not found" };

  const match = (scrim.matches || []).find(entry => entry.id === matchId);
  if (!match) return { ok: false, error: "Match not found" };
  if (!["pending", "rejected"].includes(match.status)) {
    return { ok: false, error: "Match result cannot be updated in the current state" };
  }

  const winnerTeamId = String(data?.winnerTeamId || "").trim();
  if (!winnerTeamId) return { ok: false, error: "Winner team is required" };
  if (winnerTeamId !== match.teamAId && winnerTeamId !== match.teamBId) {
    return { ok: false, error: "Winner team must be one of the teams in this match" };
  }

  match.result = {
    winnerTeamId,
    notes: String(data?.notes || "").trim() || null
  };
  match.status = "submitted";
  match.reportedBy = String(data?.reportedBy || "").trim() || null;
  match.submittedAt = new Date().toISOString();
  match.rejectionReason = null;

  saveGuild(guildId, guildData);

  try {
    logActivity(guildId, "scrim_result_submitted", {
      scrimId,
      scrimName: scrim.name,
      matchId,
      winnerTeamId,
      reportedBy: match.reportedBy
    });
  } catch (e) {
    console.error("activity log failed (submitScrimMatchResult):", e);
  }

  return { ok: true, scrim, match };
}

/**
 * Confirm or reject a scrim match result
 * @param {string} guildId
 * @param {string} scrimId
 * @param {string} matchId
 * @param {object} data
 * @returns {object} { ok, error, scrim, match }
 */
export function reviewScrimMatchResult(guildId, scrimId, matchId, data) {
  const guildData = loadGuild(guildId);
  const scrim = guildData.scrims?.[scrimId];
  if (!scrim) return { ok: false, error: "Scrim not found" };

  const match = (scrim.matches || []).find(entry => entry.id === matchId);
  if (!match) return { ok: false, error: "Match not found" };
  if (match.status !== "submitted") {
    return { ok: false, error: "Only submitted results can be reviewed" };
  }

  const approved = Boolean(data?.approved);
  const reviewerId = String(data?.reviewedBy || "").trim() || null;

  if (approved) {
    if (!match.result?.winnerTeamId) {
      return { ok: false, error: "Submitted match result is missing winner data" };
    }

    match.status = "confirmed";
    match.confirmedAt = new Date().toISOString();
    match.confirmedBy = reviewerId;
    match.rejectionReason = null;

    try {
      logActivity(guildId, "scrim_result_confirmed", {
        scrimId,
        scrimName: scrim.name,
        matchId,
        winnerTeamId: match.result.winnerTeamId,
        reviewedBy: reviewerId
      });
    } catch (e) {
      console.error("activity log failed (reviewScrimMatchResult confirm):", e);
    }
  } else {
    match.status = "rejected";
    match.confirmedAt = null;
    match.confirmedBy = reviewerId;
    match.rejectionReason = String(data?.reason || "").trim() || "Rejected by reviewer";

    try {
      logActivity(guildId, "scrim_result_rejected", {
        scrimId,
        scrimName: scrim.name,
        matchId,
        reviewedBy: reviewerId,
        reason: match.rejectionReason
      });
    } catch (e) {
      console.error("activity log failed (reviewScrimMatchResult reject):", e);
    }
  }

  saveGuild(guildId, guildData);
  return { ok: true, scrim, match };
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