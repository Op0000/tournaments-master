import { loadAnalytics, saveAnalytics } from "../storage/analyticsStore.js";
import { getPremiumStatus } from "../premium/premiumUtils.js";

// In-memory cache for analytics to avoid frequent disk writes
const cache = new Map(); // guildId => { data, dirty, _uniqueSets }
const FLUSH_INTERVAL = Number(process.env.ANALYTICS_FLUSH_MS) || 5000;
let flushTimer = null;

function dayKey(ts = Date.now()) {
  const d = new Date(ts);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${dd}`;
}

function ensureGuild(guildId) {
  if (!cache.has(guildId)) {
    const stored = loadAnalytics(guildId);
    cache.set(guildId, {
      data: stored,
      dirty: false,
      _uniqueSets: {} // in-memory only: { date: Set }
    });
  }
  return cache.get(guildId);
}

// Periodically flush dirty guild analytics to disk
async function flushAll() {
  for (const [guildId, entry] of cache.entries()) {
    if (!entry.dirty) continue;

    try {
      await saveAnalytics(guildId, entry.data);
      entry.dirty = false;
    } catch (e) {
      console.error("Failed to flush analytics for", guildId, e);
    }
  }
}

function startFlushLoop() {
  if (flushTimer) return;
  flushTimer = setInterval(() => {
    flushAll().catch(e => console.error("analytics flush failed", e));
  }, FLUSH_INTERVAL);
  // flush on exit
  process.on("exit", () => flushAll());
  process.on("SIGINT", () => flushAll());
  process.on("SIGTERM", () => flushAll());
}

startFlushLoop();

export function recordEvent(guildId, eventType, opts = {}) {
  try {
    const entry = ensureGuild(guildId);
    const data = entry.data;
    data.totals ??= {
      tournamentsCreated: 0,
      playersJoined: 0,
      playersLeft: 0,
      tournamentStarts: 0,
      tournamentEnds: 0,
      verifications: 0
    };
    data.daily ??= {};

    const today = dayKey();
    data.daily[today] ??= {
      tournamentsCreated: 0,
      playersJoined: 0,
      playersLeft: 0,
      tournamentStarts: 0,
      tournamentEnds: 0,
      verifications: 0,
      uniqueUserCount: 0,
      uniqueUsers: undefined
    };

    // Update totals and daily counters
    switch (eventType) {
      case "tournament_created":
        data.totals.tournamentsCreated = (data.totals.tournamentsCreated || 0) + 1;
        data.daily[today].tournamentsCreated++;
        break;
      case "player_joined":
        data.totals.playersJoined = (data.totals.playersJoined || 0) + 1;
        data.daily[today].playersJoined++;
        break;
      case "player_left":
        data.totals.playersLeft = (data.totals.playersLeft || 0) + 1;
        data.daily[today].playersLeft++;
        break;
      case "tournament_started":
        data.totals.tournamentStarts = (data.totals.tournamentStarts || 0) + 1;
        data.daily[today].tournamentStarts++;
        break;
      case "tournament_ended":
        data.totals.tournamentEnds = (data.totals.tournamentEnds || 0) + 1;
        data.daily[today].tournamentEnds++;
        break;
      case "verification":
        data.totals.verifications = (data.totals.verifications || 0) + 1;
        data.daily[today].verifications++;
        break;
      default:
        // unknown event - ignore
        break;
    }

    // track unique active users per day
    if (opts.userId) {
      entry._uniqueSets[today] ??= new Set();
      entry._uniqueSets[today].add(opts.userId);
      data.daily[today].uniqueUserCount = entry._uniqueSets[today].size;

      const status = getPremiumStatus(guildId);
      const canDetailed = status?.isPremium && status?.config?.features?.detailedAnalytics;
      if (canDetailed) {
        data.daily[today].uniqueUsers ??= [];
        const arr = data.daily[today].uniqueUsers;
        if (!arr.includes(opts.userId)) {
          arr.push(opts.userId);
          if (arr.length > 1000) arr.shift();
        }
      }
    }

    entry.data = data;
    entry.dirty = true;
  } catch (e) {
    console.error("analytics.recordEvent failed", e);
  }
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
  const retentionDays = status?.config?.limits?.analyticsHistoryDays ?? 7;

  const entry = ensureGuild(guildId).data;
  const now = new Date();
  const from = new Date(now.getTime() - (retentionDays - 1) * 24 * 60 * 60 * 1000);
  const days = iterateDays(from, now);

  const series = days.map(d => {
    const rec = entry.daily?.[d] || {};
    return {
      date: d,
      tournamentsCreated: rec.tournamentsCreated || 0,
      playersJoined: rec.playersJoined || 0,
      playersLeft: rec.playersLeft || 0,
      tournamentStarts: rec.tournamentStarts || 0,
      tournamentEnds: rec.tournamentEnds || 0,
      verifications: rec.verifications || 0,
      uniqueUsers: rec.uniqueUserCount ?? 0
    };
  });

  const totals = {
    tournamentsCreated: entry.totals?.tournamentsCreated || 0,
    playersJoined: entry.totals?.playersJoined || 0,
    playersLeft: entry.totals?.playersLeft || 0,
    verifications: entry.totals?.verifications || 0,
    activeUsers: series.reduce((s, x) => s + (x.uniqueUsers || 0), 0)
  };

  return {
    guildId,
    plan: status.plan,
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
  if (!status?.isPremium || !status?.config?.features?.detailedAnalytics) {
    throw new Error("Detailed analytics require Pro tier or higher");
  }

  const entry = ensureGuild(guildId).data;

  const to = opts.to ? new Date(opts.to) : new Date();
  const from = opts.from ? new Date(opts.from) : new Date(to.getTime() - 7 * 24 * 60 * 60 * 1000);
  const days = iterateDays(from, to);

  const data = days.map(d => {
    const rec = entry.daily?.[d] || {};
    return {
      date: d,
      tournamentsCreated: rec.tournamentsCreated || 0,
      playersJoined: rec.playersJoined || 0,
      playersLeft: rec.playersLeft || 0,
      tournamentStarts: rec.tournamentStarts || 0,
      tournamentEnds: rec.tournamentEnds || 0,
      verifications: rec.verifications || 0,
      uniqueUsers: rec.uniqueUserCount || 0,
      uniqueUserIds: rec.uniqueUsers || []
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
    plan: status.plan,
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
  getDetailed,
  _flushAll: flushAll // for testing or maintenance
};
