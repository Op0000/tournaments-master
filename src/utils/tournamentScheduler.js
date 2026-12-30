import { loadGuild, saveGuild } from "../storage/guildStore.js";
import { getPremiumStatus, logPremiumEvent, canUseAutomation } from "../premium/premiumUtils.js";
import analyticsUtil from "./analytics.js";
import { publishTournamentSlotTables } from "../interactions/tournamentSlots.js";
import {
  getTournamentRegisteredPlayerCount,
  isTournamentFull,
} from "./tournamentRoster.js";

// util functions for interacting with Discord
import { updateTournamentInfo, sendTournamentAnnouncement } from "./tournamentChannel.js";

let _interval = null;
const processing = new Set(); // in-memory locks to avoid duplicate transitions

function _key(guildId, tournamentId) {
  return `${guildId}::${tournamentId}`;
}

function _scrimKey(guildId, scrimId) {
  return `scrim::${guildId}::${scrimId}`;
}

async function _tryStart(guildId, t, client, reason = "automation", triggererId = null) {
  const key = _key(guildId, t.id);
  if (processing.has(key)) return false;
  try {
    processing.add(key);

    // Reload tournament to ensure latest state
    const fresh = loadGuild(guildId).tournaments?.[t.id];
    if (!fresh) return false;
    if (fresh.lifecycle !== "open") return false; // already transitioned

    // Transition
    fresh.lifecycle = "started";
    fresh.startedAt = new Date().toISOString();
    fresh.lastTriggeredBy = {
      type: triggererId ? "player" : "automation",
      id: triggererId || null,
      reason,
      at: fresh.startedAt
    };

    const guild = loadGuild(guildId);
    guild.tournaments = guild.tournaments || {};
    guild.tournaments[t.id] = fresh;
    saveGuild(guildId, guild); // persist transition

    // Analytics & Premium log
    try { analyticsUtil.recordEvent(guildId, "tournament_started", { tournamentId: t.id, reason }); } catch (e) { console.error(e); }
    try { logPremiumEvent(guildId, "tournament_started", { id: t.id, reason, triggererId }); } catch (e) { console.error(e); }

    // Try to update Discord channel and announce
    try {
      const guild = client.guilds.cache.get(guildId);
      if (guild && fresh.channelId) {
        if (fresh.infoMessageId) {
          await updateTournamentInfo(guild, fresh.channelId, fresh.infoMessageId, fresh);
        }
        await sendTournamentAnnouncement(guild, fresh.channelId, `🎮 **The tournament has officially started!**\n\nGood luck to all ${getTournamentRegisteredPlayerCount(fresh)} participants!`, "success");
        try {
          await publishTournamentSlotTables(guild, fresh);
        } catch (slotTableError) {
          console.error("Failed to publish tournament slot table after automatic start:", slotTableError);
        }
      }
    } catch (e) {
      console.error("Failed to announce/start tournament in Discord:", e);
    }

    return true;
  } finally {
    processing.delete(key);
  }
}

async function _tryEnd(guildId, t, client, reason = "automation", triggererId = null) {
  const key = _key(guildId, t.id);
  if (processing.has(key)) return false;
  try {
    processing.add(key);

    const fresh = loadGuild(guildId).tournaments?.[t.id];
    if (!fresh) return false;
    if (fresh.lifecycle !== "started") return false;

    fresh.lifecycle = "ended";
    fresh.endedAt = new Date().toISOString();
    fresh.lastTriggeredBy = {
      type: triggererId ? "admin" : "automation",
      id: triggererId || null,
      reason,
      at: fresh.endedAt
    };

    const guild = loadGuild(guildId);
    guild.tournaments = guild.tournaments || {};
    guild.tournaments[t.id] = fresh;
    saveGuild(guildId, guild);

    try { analyticsUtil.recordEvent(guildId, "tournament_ended", { tournamentId: t.id, reason }); } catch (e) { console.error(e); }
    try { logPremiumEvent(guildId, "tournament_ended", { id: t.id, reason, triggererId }); } catch (e) { console.error(e); }

    try {
      const guild = client.guilds.cache.get(guildId);
      if (guild && fresh.channelId && fresh.infoMessageId) {
        await updateTournamentInfo(guild, fresh.channelId, fresh.infoMessageId, fresh);
        await sendTournamentAnnouncement(guild, fresh.channelId, `🏁 **The tournament has ended!**\n\nThank you to all ${getTournamentRegisteredPlayerCount(fresh)} participants!`, "info");
      }
    } catch (e) {
      console.error("Failed to announce/end tournament in Discord:", e);
    }

    return true;
  } finally {
    processing.delete(key);
  }
}

async function _tryStartScrim(guildId, scrim, client, reason = "automation", triggererId = null) {
  const key = _scrimKey(guildId, scrim.id);
  if (processing.has(key)) return false;

  try {
    processing.add(key);

    const fresh = loadGuild(guildId).scrims?.[scrim.id];
    if (!fresh) return false;
    if (fresh.lifecycle !== "open") return false;

    fresh.lifecycle = "started";
    fresh.startedAt = new Date().toISOString();
    fresh.lastTriggeredBy = {
      type: triggererId ? "admin" : "automation",
      id: triggererId || null,
      reason,
      at: fresh.startedAt
    };

    const guildData = loadGuild(guildId);
    guildData.scrims = guildData.scrims || {};
    guildData.scrims[scrim.id] = fresh;
    saveGuild(guildId, guildData);

    try { analyticsUtil.recordEvent(guildId, "scrim_started", { scrimId: scrim.id, reason }); } catch (e) { console.error(e); }
    try { logPremiumEvent(guildId, "scrim_started", { id: scrim.id, reason, triggererId }); } catch (e) { console.error(e); }

    try {
      const guild = client.guilds.cache.get(guildId);
      if (guild && fresh.channelId) {
        await sendTournamentAnnouncement(
          guild,
          fresh.channelId,
          `🎯 **The scrim has started!**\n\nGood luck to all ${(fresh.teams || []).length} teams!`,
          "success"
        );
      }
    } catch (e) {
      console.error("Failed to announce/start scrim in Discord:", e);
    }

    return true;
  } finally {
    processing.delete(key);
  }
}

async function _tryEndScrim(guildId, scrim, client, reason = "automation", triggererId = null) {
  const key = _scrimKey(guildId, scrim.id);
  if (processing.has(key)) return false;

  try {
    processing.add(key);

    const fresh = loadGuild(guildId).scrims?.[scrim.id];
    if (!fresh) return false;
    if (fresh.lifecycle !== "started") return false;

    fresh.lifecycle = "ended";
    fresh.endedAt = new Date().toISOString();
    fresh.lastTriggeredBy = {
      type: triggererId ? "admin" : "automation",
      id: triggererId || null,
      reason,
      at: fresh.endedAt
    };

    const guildData = loadGuild(guildId);
    guildData.scrims = guildData.scrims || {};
    guildData.scrims[scrim.id] = fresh;
    saveGuild(guildId, guildData);

    try { analyticsUtil.recordEvent(guildId, "scrim_ended", { scrimId: scrim.id, reason }); } catch (e) { console.error(e); }
    try { logPremiumEvent(guildId, "scrim_ended", { id: scrim.id, reason, triggererId }); } catch (e) { console.error(e); }

    try {
      const guild = client.guilds.cache.get(guildId);
      if (guild && fresh.channelId) {
        await sendTournamentAnnouncement(
          guild,
          fresh.channelId,
          `🏁 **The scrim has ended!**\n\nThanks to all ${(fresh.teams || []).length} teams for participating.`,
          "info"
        );
      }
    } catch (e) {
      console.error("Failed to announce/end scrim in Discord:", e);
    }

    return true;
  } finally {
    processing.delete(key);
  }
}

function _parseDateMaybe(v) {
  if (!v) return null;
  const d = new Date(v);
  if (isNaN(d.getTime())) return null;
  return d;
}

export async function runOnce(client) {
  // Iterate all guild files by reading data folder registry via client guilds
  for (const [guildId] of client.guilds.cache) {
    try {
      const guildData = loadGuild(guildId);
      const tournaments = Object.values(guildData.tournaments || {}).filter(
        t => t?.lifecycle === "open" || t?.lifecycle === "started"
      );
      const now = new Date();

      for (const t of tournaments) {
        try {
          if (!t.automation || !t.automation.enabled) continue;

          // Start conditions (only if open)
          if (t.lifecycle === "open") {
            // Scheduled start
            const startAt = _parseDateMaybe(t.automation.startAt);
            if (startAt && now >= startAt) {
              // Check automation gate
              if (!canUseAutomation(guildId, "autoStartTournaments")) continue;
              await _tryStart(guildId, t, client, "scheduled");
              continue; // no further checks for this tournament this tick
            }

            // Start when player-count threshold reached
            if (t.automation.startWhenPlayers) {
              const threshold = Number(t.automation.startWhenPlayers) || 0;
              const players = getTournamentRegisteredPlayerCount(t);
              if (players >= threshold && threshold > 0) {
                if (!canUseAutomation(guildId, "autoStartTournaments")) continue;
                await _tryStart(guildId, t, client, "player_threshold");
                continue;
              }
            }

            // Start when full
            if (t.automation.startWhenFull && isTournamentFull(t)) {
              if (!canUseAutomation(guildId, "autoStartTournaments")) continue;
              await _tryStart(guildId, t, client, "full");
              continue;
            }

            // Auto close before start (end) at a time
            const closeAt = _parseDateMaybe(t.automation.closeAt);
            if (closeAt && now >= closeAt) {
              // Closing means mark ended
              if (!canUseAutomation(guildId, "autoEndTournaments")) continue;
              await _tryEnd(guildId, t, client, "auto_close");
              continue;
            }
          }

          // End conditions (only if started)
          if (t.lifecycle === "started") {
            const endAt = _parseDateMaybe(t.automation.endAt);
            if (endAt && now >= endAt) {
              if (!canUseAutomation(guildId, "autoEndTournaments")) continue;
              await _tryEnd(guildId, t, client, "scheduled_end");
              continue;
            }

            if (t.automation.endAfterMinutes && t.startedAt) {
              const minutes = Number(t.automation.endAfterMinutes) || 0;
              if (minutes > 0) {
                const started = new Date(t.startedAt);
                if (now - started >= minutes * 60 * 1000) {
                  if (!canUseAutomation(guildId, "autoEndTournaments")) continue;
                  await _tryEnd(guildId, t, client, "duration");
                  continue;
                }
              }
            }
          }
        } catch (e) {
          console.error("Error processing tournament automation:", e);
        }
      }

      const scrims = Object.values(guildData.scrims || {}).filter(
        s => s?.lifecycle === "open" || s?.lifecycle === "started"
      );

      for (const scrim of scrims) {
        try {
          if (!scrim.automation || !scrim.automation.enabled) continue;

          if (scrim.lifecycle === "open") {
            const startAt = _parseDateMaybe(scrim.automation.startAt);
            if (startAt && now >= startAt) {
              if (!canUseAutomation(guildId, "autoStartScrims")) continue;
              await _tryStartScrim(guildId, scrim, client, "scheduled");
              continue;
            }

            if (scrim.automation.startWhenTeams) {
              const threshold = Number(scrim.automation.startWhenTeams) || 0;
              const teams = scrim.teams?.length || 0;
              if (threshold > 0 && teams >= threshold) {
                if (!canUseAutomation(guildId, "autoStartScrims")) continue;
                await _tryStartScrim(guildId, scrim, client, "team_threshold");
                continue;
              }
            }

            if (scrim.automation.startWhenFull && scrim.maxTeams && scrim.maxTeams > 0) {
              const teams = scrim.teams?.length || 0;
              if (teams >= scrim.maxTeams) {
                if (!canUseAutomation(guildId, "autoStartScrims")) continue;
                await _tryStartScrim(guildId, scrim, client, "full");
                continue;
              }
            }
          }

          if (scrim.lifecycle === "started") {
            const endAt = _parseDateMaybe(scrim.automation.endAt);
            if (endAt && now >= endAt) {
              if (!canUseAutomation(guildId, "autoEndScrims")) continue;
              await _tryEndScrim(guildId, scrim, client, "scheduled_end");
              continue;
            }

            if (scrim.automation.endAfterMinutes && scrim.startedAt) {
              const minutes = Number(scrim.automation.endAfterMinutes) || 0;
              if (minutes > 0) {
                const started = new Date(scrim.startedAt);
                if (now - started >= minutes * 60 * 1000) {
                  if (!canUseAutomation(guildId, "autoEndScrims")) continue;
                  await _tryEndScrim(guildId, scrim, client, "duration");
                  continue;
                }
              }
            }
          }
        } catch (e) {
          console.error("Error processing scrim automation:", e);
        }
      }
    } catch (e) {
      console.error("Error running automation tick for guild:", guildId, e);
    }
  }
}

export function startScheduler(client, intervalMs = 30 * 1000) {
  if (_interval) return;

  // Run immediate pass then schedule interval
  runOnce(client).catch(e => console.error("Initial automation run failed", e));

  _interval = setInterval(() => {
    runOnce(client).catch(e => console.error("Automation tick failed:", e));
  }, intervalMs);

  console.log("✅ Tournament automation scheduler started");
}

export function stopScheduler() {
  if (!_interval) return;
  clearInterval(_interval);
  _interval = null;
  console.log("⛔ Tournament automation scheduler stopped");
}

export default {
  startScheduler,
  stopScheduler,
  runOnce,
  _tryStart,
  _tryEnd,
  _tryStartScrim,
  _tryEndScrim
};
