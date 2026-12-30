/**
 * Premium Analytics Tracking
 * Tracks usage and generates reports for premium features
 */

import { loadGuild, saveGuild } from "../storage/guildStore.js";
import { hasFeature, getPremiumStatus } from "./premiumUtils.js";
import analyticsUtil from "../utils/analytics.js";
import { getTournamentRegisteredPlayerCount } from "../utils/tournamentRoster.js";

/**
 * Log an analytics event
 * @param {string} guildId - Guild ID
 * @param {string} eventType - Event type
 * @param {object} data - Event data
 */
export function logAnalyticsEvent(guildId, eventType, data = {}) {
  if (!hasFeature(guildId, "basicAnalytics")) {
    return; // Analytics not enabled for this guild
  }

  // Map direct events to aggregated time-series analytics
  const mapping = new Set(["tournament_created", "player_joined", "player_left", "tournament_started", "tournament_ended", "verification"]);
  try {
    if (mapping.has(eventType)) {
      // best-effort, non-blocking
      analyticsUtil.recordEvent(guildId, eventType, { userId: data.userId });
    }
  } catch (e) {
    console.error("Failed to record time-series analytics event:", e);
  }

  // Backward-compatible event log (premium event timeline) stored in guild file
  const guild = loadGuild(guildId);
  const premium = guild.premium || {};

  if (!premium.analytics) {
    premium.analytics = {
      enabled: false,
      trackingId: null,
      dataRetention: 7
    };
  }

  if (!premium.analytics.enabled) {
    // do not store event timeline if analytics isn't enabled
    guild.premium = premium;
    return;
  }

  if (!premium.analyticsEvents) {
    premium.analyticsEvents = [];
  }

  const event = {
    id: `evt_${guildId}_${Date.now()}`,
    type: eventType,
    timestamp: new Date().toISOString(),
    data
  };

  premium.analyticsEvents.push(event);

  // Keep only recent events based on retention policy
  const retentionDays = premium.analytics.dataRetention || 7;
  const cutoffDate = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000);
  premium.analyticsEvents = premium.analyticsEvents.filter(e => new Date(e.timestamp) > cutoffDate);

  guild.premium = premium;
  saveGuild(guildId, guild);
}

/**
 * Get analytics report
 * @param {string} guildId - Guild ID
 * @param {string} period - "24h", "7d", "30d", "all"
 * @returns {object} Analytics report
 */
export function getAnalyticsReport(guildId, period = "7d") {
  if (!hasFeature(guildId, "basicAnalytics")) {
    return { error: "Analytics not available on your plan" };
  }
  const selectedPeriod = normalizePeriod(period);

  // Prefer the optimized time-series store (utils/analytics.js)
  try {
    const summary = analyticsUtil.getSummary(guildId);
    const periodDays = getPeriodDays(selectedPeriod);
    let startDate = null;
    if (periodDays !== null) {
      startDate = new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`);
      startDate.setUTCDate(startDate.getUTCDate() - periodDays + 1);
    }
    const startKey = startDate?.toISOString().slice(0, 10);
    const series = (summary.series || []).filter(s => !startKey || s.date >= startKey);

    const totals = {
      tournamentsCreated: series.reduce((s, x) => s + (x.tournamentsCreated || 0), 0),
      playersJoined: series.reduce((s, x) => s + (x.playersJoined || 0), 0),
      playersLeft: series.reduce((s, x) => s + (x.playersLeft || 0), 0),
      tournamentStarts: series.reduce((s, x) => s + (x.tournamentStarts || 0), 0),
      tournamentEnds: series.reduce((s, x) => s + (x.tournamentEnds || 0), 0),
      tournamentExports: series.reduce((s, x) => s + (x.tournamentExports || 0), 0),
      scrimsCreated: series.reduce((s, x) => s + (x.scrimsCreated || 0), 0),
      scrimStarts: series.reduce((s, x) => s + (x.scrimStarts || 0), 0),
      scrimEnds: series.reduce((s, x) => s + (x.scrimEnds || 0), 0),
      scrimTeamsJoined: series.reduce((s, x) => s + (x.scrimTeamsJoined || 0), 0),
      scrimTeamsRemoved: series.reduce((s, x) => s + (x.scrimTeamsRemoved || 0), 0),
      verifications: series.reduce((s, x) => s + (x.verifications || 0), 0),
      activeUsers: series.reduce((s, x) => s + (x.uniqueUsers || 0), 0)
    };

    return {
      period: selectedPeriod,
      startDate: series.length ? series[0].date : new Date().toISOString(),
      endDate: series.length ? series[series.length - 1].date : new Date().toISOString(),
      totals,
      series,
      metadata: {
        generatedAt: new Date().toISOString(),
        plan: summary.plan,
        retentionDays: summary.retentionDays
      }
    };
  } catch (e) {
    console.error("Failed to generate analytics report using time-series store:", e);
    // Fallback to historical premium events if available
    const guild = loadGuild(guildId);
    const events = guild.premium?.analyticsEvents || [];

    const periodMs = getPeriodMs(selectedPeriod);
    const cutoffDate = selectedPeriod === "all" ? new Date(0) : new Date(Date.now() - periodMs);
    const filteredEvents = events.filter(e => new Date(e.timestamp) >= cutoffDate);

    const report = {
      period: selectedPeriod,
      startDate: cutoffDate.toISOString(),
      endDate: new Date().toISOString(),
      totalEvents: filteredEvents.length,
      eventsByType: aggregateEventsByType(filteredEvents),
      eventTimeline: createTimeline(filteredEvents, period),
      summary: generateSummary(filteredEvents),
      metadata: {
        generatedAt: new Date().toISOString(),
        plan: getPremiumStatus(guildId).plan
      }
    };

    return report;
  }
}

/**
 * Get tournament statistics
 * @param {string} guildId - Guild ID
 * @returns {object} Tournament stats
 */
export function getTournamentStats(guildId) {
  const guild = loadGuild(guildId);
  const tournaments = guild.tournaments || {};

  const stats = {
    total: Object.keys(tournaments).length,
    byLifecycle: {
      open: 0,
      started: 0,
      ended: 0
    },
    totalPlayers: 0,
    avgPlayersPerTournament: 0,
    recentTournaments: [],
    topTournament: null
  };

  let maxPlayers = 0;
  let maxTournament = null;

  for (const [id, tournament] of Object.entries(tournaments)) {
    const lifecycle = tournament.lifecycle || "open";
    stats.byLifecycle[lifecycle] = (stats.byLifecycle[lifecycle] || 0) + 1;

    const playerCount = getTournamentRegisteredPlayerCount(tournament);
    stats.totalPlayers += playerCount;
    stats.recentTournaments.push({
      id,
      name: tournament.name,
      players: playerCount,
      createdAt: tournament.createdAt,
      lifecycle
    });

    if (playerCount > maxPlayers) {
      maxPlayers = playerCount;
      maxTournament = { id, name: tournament.name, playerCount };
    }
  }

  stats.recentTournaments = stats.recentTournaments
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 5);

  if (stats.total > 0) {
    stats.avgPlayersPerTournament = Math.round(stats.totalPlayers / stats.total);
  }

  stats.topTournament = maxTournament;

  return stats;
}

/**
 * Get leaderboard statistics
 * @param {string} guildId - Guild ID
 * @returns {object} Leaderboard stats
 */
export function getLeaderboardStats(guildId) {
  const guild = loadGuild(guildId);
  const points = guild.points || {};

  const stats = {
    totalPlayers: Object.keys(points).length,
    totalPoints: 0,
    topPlayers: [],
    avgPoints: 0,
    distribution: {
      inactive: 0, // 0 points
      active: 0, // 1-100 points
      engaged: 0, // 101-1000 points
      elite: 0 // 1000+ points
    }
  };

  const allScores = [];

  for (const [userId, playerPoints] of Object.entries(points)) {
    stats.totalPoints += playerPoints;
    allScores.push({ userId, points: playerPoints });

    if (playerPoints === 0) stats.distribution.inactive++;
    else if (playerPoints <= 100) stats.distribution.active++;
    else if (playerPoints <= 1000) stats.distribution.engaged++;
    else stats.distribution.elite++;
  }

  stats.topPlayers = allScores
    .sort((a, b) => b.points - a.points)
    .slice(0, 10)
    .map((p, i) => ({
      rank: i + 1,
      userId: p.userId,
      points: p.points
    }));

  if (stats.totalPlayers > 0) {
    stats.avgPoints = Math.round(stats.totalPoints / stats.totalPlayers);
  }

  return stats;
}

/**
 * Get usage analytics (calculated from real data)
 * @param {string} guildId - Guild ID
 * @returns {object} Usage analytics
 */
import { calculateRealTimeUsage } from './premiumUtils.js';

export function getUsageAnalytics(guildId) {
  const usage = calculateRealTimeUsage(guildId);

  return {
    tournaments: {
      created: usage.tournamentsCreated || 0,
      active: usage.tournamentsActive || 0,
      completed: usage.tournamentsCompleted || 0
    },
    players: {
      total: usage.totalPlayers || 0,
      totalSlots: usage.totalPlayerSlots || 0
    },
    points: {
      total: usage.totalPoints || 0
    },
    scheduling: {
      scheduled: usage.scheduledCount || 0
    },
    customization: {
      rolesCreated: usage.customRolesCount || 0,
      verificationChannels: usage.verificationChannels || 0
    }
  };
}

/**
 * Generate advanced report for Pro/Elite plans
 * @param {string} guildId - Guild ID
 * @returns {object} Advanced report
 */
export function getAdvancedReport(guildId) {
  const status = getPremiumStatus(guildId);

  if (!hasFeature(guildId, "detailedAnalytics")) {
    return { error: "Advanced reports require Pro plan or higher" };
  }

  return {
    tournament: getTournamentStats(guildId),
    leaderboard: getLeaderboardStats(guildId),
    usage: getUsageAnalytics(guildId),
    events: getAnalyticsReport(guildId, "7d"),
    generatedAt: new Date().toISOString(),
    plan: status.plan
  };
}

/**
 * Export analytics data as JSON
 * @param {string} guildId - Guild ID
 * @returns {string} JSON data
 */
export function exportAnalyticsJSON(guildId) {
  const status = getPremiumStatus(guildId);

  if (!status.config.features.jsonExport) {
    throw new Error("JSON export requires Elite plan");
  }

  const data = {
    guildId,
    exportedAt: new Date().toISOString(),
    period: "all",
    data: {
      tournaments: getTournamentStats(guildId),
      leaderboard: getLeaderboardStats(guildId),
      usage: getUsageAnalytics(guildId)
    }
  };

  return JSON.stringify(data, null, 2);
}

/**
 * Export analytics data as CSV
 * @param {string} guildId - Guild ID
 * @param {string} reportType - "tournaments", "players", "leaderboard", "usage", "full"
 * @returns {string} CSV data
 */
export function exportAnalyticsCSV(guildId, reportType = "tournaments") {
  const status = getPremiumStatus(guildId);

  if (!status.config.features.csvExport) {
    throw new Error("CSV export requires Pro or Elite plan");
  }

  let csv = "";
  const guild = loadGuild(guildId);

  if (reportType === "tournaments" || reportType === "full") {
    const tournaments = Object.values(guild.tournaments || {});
    csv += "Tournament ID,Name,Status,Players,Max Slots,Groups,Prize,Created At,Started At,Ended At,Public Listing,Banner URL\n";
    for (const t of tournaments) {
      const playerCount = getTournamentRegisteredPlayerCount(t);
      const maxSlots = t.maxSlots === 0 ? "Unlimited" : t.maxSlots;
      const prize = (t.prize || "").replace(/"/g, '""');
      const name = (t.name || t.id).replace(/"/g, '""');
      const bannerUrl = t.bannerUrl || "";
      
      csv += `${t.id},"${name}",${t.lifecycle},${playerCount},${maxSlots},${t.groups || 0},"${prize}",${t.createdAt || ""},${t.startedAt || ""},${t.endedAt || ""},${t.publicListing || false},${bannerUrl}\n`;
    }
    
    if (reportType === "full") csv += "\n";
  }

  if (reportType === "players" || reportType === "full") {
    if (reportType === "full") csv += "Players by Tournament\n";
    csv += "Tournament ID,Tournament Name,Player User ID,Joined At\n";
    
    const tournaments = Object.values(guild.tournaments || {});
    for (const t of tournaments) {
      for (const player of t.players || []) {
        const userId = typeof player === 'string' ? player : player?.userId;
        const joinedAt = typeof player === 'object' ? player.joinedAt : t.createdAt;
        const name = (t.name || t.id).replace(/"/g, '""');
        
        if (userId) {
          csv += `${t.id},"${name}",${userId},${joinedAt || ""}\n`;
        }
      }
    }
    
    if (reportType === "full") csv += "\n";
  }

  if (reportType === "leaderboard" || reportType === "full") {
    if (reportType === "full") csv += "Points Leaderboard\n";
    
    const points = guild.points || {};
    const sortedPoints = Object.entries(points)
      .map(([userId, pts]) => ({ userId, points: pts }))
      .sort((a, b) => b.points - a.points);
    
    csv += "Rank,User ID,Points\n";
    sortedPoints.forEach((p, idx) => {
      csv += `${idx + 1},${p.userId},${p.points}\n`;
    });
    
    if (reportType === "full") csv += "\n";
  }

  if (reportType === "usage" || reportType === "full") {
    if (reportType === "full") csv += "Usage Statistics\n";
    
    const usage = calculateRealTimeUsage(guildId);
    
    csv += "Metric,Value\n";
    csv += `Total Tournaments,${usage.tournamentsCreated}\n`;
    csv += `Active Tournaments,${usage.tournamentsActive}\n`;
    csv += `Completed Tournaments,${usage.tournamentsCompleted}\n`;
    csv += `Total Unique Players,${usage.totalPlayers}\n`;
    csv += `Total Player Slots Used,${usage.totalPlayerSlots}\n`;
    csv += `Total Points Awarded,${usage.totalPoints}\n`;
    csv += `Scheduled Tournaments,${usage.scheduledCount}\n`;
    csv += `Custom Roles,${usage.customRolesCount}\n`;
    csv += `Verification Channels,${usage.verificationChannels}\n`;
  }

  return csv;
}

/**
 * Get API usage stats for Elite plan
 * @param {string} guildId - Guild ID
 * @returns {object} API usage stats
 */
export function getAPIUsageStats(guildId) {
  const guild = loadGuild(guildId);
  const premium = guild.premium || {};

  if (!hasFeature(guildId, "apiAccess")) {
    return { error: "API access requires Pro plan or higher" };
  }

  const apiLogs = premium.apiLogs || [];

  return {
    totalRequests: apiLogs.length,
    requestsByEndpoint: aggregateByEndpoint(apiLogs),
    requestsByDay: aggregateByDay(apiLogs),
    avgResponseTime: calculateAvgResponseTime(apiLogs),
    errors: apiLogs.filter(l => l.status >= 400).length,
    quota: {
      daily: 1000,
      monthly: 30000,
      used: apiLogs.filter(l => isToday(new Date(l.timestamp))).length
    }
  };
}

// === Helper Functions ===

function getPeriodMs(period) {
  const periods = {
    "24h": 24 * 60 * 60 * 1000,
    "1d": 24 * 60 * 60 * 1000,
    "7d": 7 * 24 * 60 * 60 * 1000,
    "30d": 30 * 24 * 60 * 60 * 1000,
    "all": Infinity
  };
  return periods[period] || periods["7d"];
}

function getPeriodDays(period) {
  if (period === "all") return null;
  if (period === "24h" || period === "1d") return 1;
  return Number.parseInt(period, 10) || 7;
}

function normalizePeriod(period) {
  const supported = new Set(["24h", "1d", "7d", "30d", "90d", "all"]);
  return supported.has(period) ? period : "7d";
}

function aggregateEventsByType(events) {
  const byType = {};
  for (const event of events) {
    byType[event.type] = (byType[event.type] || 0) + 1;
  }
  return byType;
}

function createTimeline(events, period) {
  const timeline = {};
  const periodMs = getPeriodMs(period);
  const bucketSize = periodMs / 10; // 10 buckets

  for (const event of events) {
    const timestamp = new Date(event.timestamp);
    const bucket = Math.floor(timestamp.getTime() / bucketSize);
    timeline[bucket] = (timeline[bucket] || 0) + 1;
  }

  return timeline;
}

function generateSummary(events) {
  const summary = {
    totalEvents: events.length,
    uniqueEventTypes: new Set(events.map(e => e.type)).size,
    lastEvent: events.length > 0 ? events[events.length - 1].timestamp : null,
    firstEvent: events.length > 0 ? events[0].timestamp : null
  };
  return summary;
}

function aggregateByEndpoint(logs) {
  const byEndpoint = {};
  for (const log of logs) {
    const endpoint = log.endpoint || "unknown";
    byEndpoint[endpoint] = (byEndpoint[endpoint] || 0) + 1;
  }
  return byEndpoint;
}

function aggregateByDay(logs) {
  const byDay = {};
  for (const log of logs) {
    const date = new Date(log.timestamp).toISOString().split("T")[0];
    byDay[date] = (byDay[date] || 0) + 1;
  }
  return byDay;
}

function calculateAvgResponseTime(logs) {
  if (logs.length === 0) return 0;
  const sum = logs.reduce((acc, log) => acc + (log.responseTime || 0), 0);
  return Math.round(sum / logs.length);
}

function isToday(date) {
  const today = new Date();
  return (
    date.getFullYear() === today.getFullYear() &&
    date.getMonth() === today.getMonth() &&
    date.getDate() === today.getDate()
  );
}

export default {
  logAnalyticsEvent,
  getAnalyticsReport,
  getTournamentStats,
  getLeaderboardStats,
  getUsageAnalytics,
  getAdvancedReport,
  exportAnalyticsJSON,
  exportAnalyticsCSV,
  getAPIUsageStats
};
