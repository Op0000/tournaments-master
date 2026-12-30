import { createHash } from "node:crypto";
import { loadAnalytics, saveAnalytics } from "../storage/analyticsStore.js";
import { getEffectiveConfig, getPremiumStatus, hasFeature } from "../premium/premiumUtils.js";

const EVENT_COUNTERS = {
  tournament_created: "tournamentsCreated",
  player_joined: "playersJoined",
  player_left: "playersLeft",
  tournament_started: "tournamentStarts",
  tournament_ended: "tournamentEnds",
  tournament_exported: "tournamentExports",
  verification: "verifications",
  scrim_created: "scrimsCreated",
  scrim_started: "scrimStarts",
  scrim_ended: "scrimEnds",
  scrim_team_joined: "scrimTeamsJoined",
  scrim_team_removed: "scrimTeamsRemoved",
};

const COUNTER_FIELDS = [...new Set(Object.values(EVENT_COUNTERS))];
const MAX_UNLIMITED_SERIES_DAYS = 36_500;

function dayKey(ts = Date.now()) {
  const d = new Date(ts);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${dd}`;
}

export function recordEvent(guildId, eventType, opts = {}) {
  try {
    const status = getPremiumStatus(guildId);
    const config = getEffectiveConfig(status);
    const counter = Object.hasOwn(EVENT_COUNTERS, eventType) ? EVENT_COUNTERS[eventType] : null;
    if (config?.features?.basicAnalytics !== true || !counter) return false;
    const canTrackDetailedUsers = config?.features?.detailedAnalytics === true;

    const data = loadAnalytics(guildId);
    data.totals ??= {
      ...Object.fromEntries(COUNTER_FIELDS.map(field => [field, 0]))
    };
    data.daily ??= {};

    const today = dayKey();
    data.daily[today] ??= {
      ...Object.fromEntries(COUNTER_FIELDS.map(field => [field, 0])),
      uniqueUserCount: 0,
      uniqueUserKeys: []
    };

    data.totals[counter] = (data.totals[counter] || 0) + 1;
    data.daily[today][counter] = (data.daily[today][counter] || 0) + 1;

    if (opts.userId) {
      const daily = data.daily[today];
      if (!Array.isArray(daily.uniqueUserKeys)) {
        daily.uniqueUserKeys = [...new Set(
          Array.isArray(daily.uniqueUsers)
            ? daily.uniqueUsers.map(userId => hashUserId(guildId, userId))
            : []
        )];
      }
      const userKey = hashUserId(guildId, opts.userId);
      if (!daily.uniqueUserKeys.includes(userKey)) {
        daily.uniqueUserKeys.push(userKey);
      }
      daily.uniqueUserCount = daily.uniqueUserKeys.length;

      if (canTrackDetailedUsers) {
        if (!Array.isArray(daily.uniqueUsers)) daily.uniqueUsers = [];
        if (!daily.uniqueUsers.includes(opts.userId)) daily.uniqueUsers.push(opts.userId);
      }
    }

    saveAnalytics(guildId, data);
    return true;
  } catch (e) {
    console.error("analytics.recordEvent failed", e);
    return false;
  }
}

function hashUserId(guildId, userId) {
  return createHash("sha256").update(`${guildId}:${userId}`).digest("hex");
}

function getDailyUniqueUserCount(record) {
  if (Array.isArray(record.uniqueUserKeys)) return record.uniqueUserKeys.length;
  if (Array.isArray(record.uniqueUsers)) return record.uniqueUsers.length;
  return 0;
}

// Helper: returns an array of date keys between two dates inclusive
function iterateDays(fromDate, toDate) {
  const days = [];
  const c = new Date(fromDate);
  c.setUTCHours(0, 0, 0, 0);
  const end = new Date(toDate);
  end.setUTCHours(0, 0, 0, 0);
  while (c <= end) {
    days.push(dayKey(c.getTime()));
    c.setUTCDate(c.getUTCDate() + 1);
  }
  return days;
}

/**
 * Get basic analytics summary for a guild
 */
export function getSummary(guildId) {
  const status = getPremiumStatus(guildId);
  const config = getEffectiveConfig(status);
  const retentionDays = config?.limits?.analyticsHistoryDays ?? null;
  const entry = loadAnalytics(guildId);
  const now = new Date();
  const today = dayKey(now.getTime());
  let days;
  if (Number.isInteger(retentionDays) && retentionDays > 0) {
    const from = new Date(`${today}T00:00:00.000Z`);
    from.setUTCDate(from.getUTCDate() - retentionDays + 1);
    days = iterateDays(from, now);
  } else {
    const storedDays = Object.keys(entry.daily || {})
      .filter(date => /^\d{4}-\d{2}-\d{2}$/.test(date) && date <= today)
      .sort();
    const earliestDay = storedDays[0] || today;
    const from = new Date(`${earliestDay}T00:00:00.000Z`);
    days = now.getTime() - from.getTime() <= MAX_UNLIMITED_SERIES_DAYS * 24 * 60 * 60 * 1000
      ? iterateDays(from, now)
      : [...new Set([...storedDays, today])].sort();
  }

  const series = days.map(d => {
    const rec = entry.daily?.[d] || {};
    return {
      date: d,
      tournamentsCreated: rec.tournamentsCreated || 0,
      playersJoined: rec.playersJoined || 0,
      playersLeft: rec.playersLeft || 0,
      tournamentStarts: rec.tournamentStarts || 0,
      tournamentEnds: rec.tournamentEnds || 0,
      tournamentExports: rec.tournamentExports || 0,
      scrimsCreated: rec.scrimsCreated || 0,
      scrimStarts: rec.scrimStarts || 0,
      scrimEnds: rec.scrimEnds || 0,
      scrimTeamsJoined: rec.scrimTeamsJoined || 0,
      scrimTeamsRemoved: rec.scrimTeamsRemoved || 0,
      verifications: rec.verifications || 0,
      uniqueUsers: getDailyUniqueUserCount(rec)
    };
  });

  const totals = Object.fromEntries(
    [...COUNTER_FIELDS, "activeUsers"].map(field => [
      field,
      field === "activeUsers"
        ? series.reduce((sum, day) => sum + day.uniqueUsers, 0)
        : series.reduce((sum, day) => sum + (day[field] || 0), 0)
    ])
  );

  return {
    guildId,
    plan: status.isActive ? status.plan : "free",
    retentionDays,
    totals,
    series
  };
}

/**
 * Get detailed analytics for a guild - requires detailedAnalytics feature
 */
export function getDetailed(guildId, opts = {}) {
  const status = getPremiumStatus(guildId);
  if (!hasFeature(guildId, "detailedAnalytics")) {
    throw new Error("Detailed analytics require Pro tier or higher");
  }

  const entry = loadAnalytics(guildId);

  const to = opts.to ? new Date(opts.to) : new Date();
  const from = opts.from ? new Date(opts.from) : new Date(to.getTime() - 7 * 24 * 60 * 60 * 1000);
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) {
    throw new Error("Invalid analytics date range");
  }
  const allowedDates = new Set(getSummary(guildId).series.map(day => day.date));
  const fromKey = dayKey(from.getTime());
  const toKey = dayKey(to.getTime());
  const days = [...allowedDates].filter(day => day >= fromKey && day <= toKey).sort();

  const data = days.map(d => {
    const rec = entry.daily?.[d] || {};
    return {
      date: d,
      tournamentsCreated: rec.tournamentsCreated || 0,
      playersJoined: rec.playersJoined || 0,
      playersLeft: rec.playersLeft || 0,
      tournamentStarts: rec.tournamentStarts || 0,
      tournamentEnds: rec.tournamentEnds || 0,
      tournamentExports: rec.tournamentExports || 0,
      scrimsCreated: rec.scrimsCreated || 0,
      scrimStarts: rec.scrimStarts || 0,
      scrimEnds: rec.scrimEnds || 0,
      scrimTeamsJoined: rec.scrimTeamsJoined || 0,
      scrimTeamsRemoved: rec.scrimTeamsRemoved || 0,
      verifications: rec.verifications || 0,
      uniqueUsers: getDailyUniqueUserCount(rec),
      uniqueUserIds: Array.isArray(rec.uniqueUsers) ? rec.uniqueUsers : []
    };
  });

  const totalNow = data.reduce((s, x) => s + x.playersJoined, 0);
  const prevFrom = new Date(from.getTime() - (to.getTime() - from.getTime()) - 1);
  const prevTo = new Date(from.getTime() - 1);
  const prevDays = iterateDays(prevFrom, prevTo);
  const prevDataAgg = prevDays.reduce((s, d) => {
    const rec = entry.daily?.[d] || {};
    s.playersJoined += rec.playersJoined || 0;
    s.tournamentsCreated += rec.tournamentsCreated || 0;
    s.verifications += rec.verifications || 0;
    return s;
  }, { playersJoined: 0, tournamentsCreated: 0, verifications: 0 });

  const pctChange = (a, b) => {
    if (b === 0) return a === 0 ? 0 : 100;
    return ((a - b) / Math.max(1, b)) * 100;
  };

  return {
    guildId,
    plan: status.isActive ? status.plan : "free",
    range: { from: from.toISOString(), to: to.toISOString() },
    totals: {
      playersJoined: totalNow,
      tournamentsCreated: data.reduce((s, x) => s + x.tournamentsCreated, 0),
      verifications: data.reduce((s, x) => s + x.verifications, 0)
    },
    trends: {
      playersJoinedPct: pctChange(totalNow, prevDataAgg.playersJoined),
      tournamentsCreatedPct: pctChange(data.reduce((s, x) => s + x.tournamentsCreated, 0), prevDataAgg.tournamentsCreated),
      verificationsPct: pctChange(data.reduce((s, x) => s + x.verifications, 0), prevDataAgg.verifications)
    },
    series: data
  };
}

export default {
  recordEvent,
  getSummary,
  getDetailed
};
