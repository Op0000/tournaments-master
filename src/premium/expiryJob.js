import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { loadGuild, saveGuild } from "../storage/guildStore.js";
import { clearGuildBrandingOnDowngrade } from "./branding.js";
import { PLANS } from "./plans.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, "../../data");
const PREMIUM_EXPIRY_INTERVAL_MS = 24 * 60 * 60 * 1000;

let _expiryInterval = null;

function _isGuildDataFile(fileName) {
  return /^\d+\.json$/.test(fileName || "");
}

function _isExpiredPremium(premium) {
  if (!premium || !premium.plan || premium.plan === PLANS.FREE) return false;
  if (!premium.expiresAt) return false;

  const expiryDate = new Date(premium.expiresAt);
  if (Number.isNaN(expiryDate.getTime())) return false;
  return expiryDate <= new Date();
}

function _extractTournamentPremiumConfig(tournament) {
  if (!tournament || typeof tournament !== "object") return null;

  const automation = tournament.automation || {};
  const extracted = {
    publicListing: tournament.publicListing === true,
    bannerUrl: tournament.bannerUrl || null,
    automation: {
      enabled: automation.enabled === true,
      startAt: automation.startAt || null,
      startWhenPlayers: automation.startWhenPlayers || null,
      startWhenFull: automation.startWhenFull === true,
      endAt: automation.endAt || null,
      endAfterMinutes: automation.endAfterMinutes || null,
      closeAt: automation.closeAt || null,
      autoEnd: automation.autoEnd === true
    }
  };

  const hasPremiumData =
    extracted.publicListing ||
    !!extracted.bannerUrl ||
    extracted.automation.enabled ||
    !!extracted.automation.startAt ||
    !!extracted.automation.startWhenPlayers ||
    extracted.automation.startWhenFull ||
    !!extracted.automation.endAt ||
    !!extracted.automation.endAfterMinutes ||
    !!extracted.automation.closeAt ||
    extracted.automation.autoEnd;

  return hasPremiumData ? extracted : null;
}

function _scrubTournamentPremiumConfig(tournament) {
  if (!tournament || typeof tournament !== "object") return false;

  let changed = false;

  if (tournament.publicListing) {
    tournament.publicListing = false;
    changed = true;
  }

  if (tournament.bannerUrl) {
    tournament.bannerUrl = null;
    changed = true;
  }

  if (tournament.automation && typeof tournament.automation === "object") {
    const a = tournament.automation;
    if (a.enabled) changed = true;
    if (a.startAt) changed = true;
    if (a.startWhenPlayers) changed = true;
    if (a.startWhenFull) changed = true;
    if (a.endAt) changed = true;
    if (a.endAfterMinutes) changed = true;
    if (a.closeAt) changed = true;
    if (a.autoEnd) changed = true;

    a.enabled = false;
    a.startAt = null;
    a.startWhenPlayers = null;
    a.startWhenFull = false;
    a.endAt = null;
    a.endAfterMinutes = null;
    a.closeAt = null;
    a.autoEnd = false;
  }

  return changed;
}

function _archiveAndDowngradeGuild(guildId, guild, nowIso) {
  const previousPremium = JSON.parse(JSON.stringify(guild.premium || {}));
  const tournaments = guild.tournaments || {};
  const archivedTournamentPremium = {};

  for (const [tournamentId, tournament] of Object.entries(tournaments)) {
    const snapshot = _extractTournamentPremiumConfig(tournament);
    if (snapshot) {
      archivedTournamentPremium[tournamentId] = snapshot;
    }
    _scrubTournamentPremiumConfig(tournament);
  }

  guild.premiumExpiryHistory = Array.isArray(guild.premiumExpiryHistory)
    ? guild.premiumExpiryHistory
    : [];

  guild.premiumExpiryHistory.push({
    expiredAt: nowIso,
    reason: "auto_expiry",
    previousPlan: previousPremium.plan || PLANS.FREE,
    previousPremium,
    archivedTournamentPremium,
    note: "Premium access expired. Data retained in archive; features are now inaccessible."
  });

  if (guild.premiumExpiryHistory.length > 20) {
    guild.premiumExpiryHistory = guild.premiumExpiryHistory.slice(-20);
  }

  guild.premium = guild.premium || {};
  guild.premium.plan = PLANS.FREE;
  guild.premium.since = null;
  guild.premium.expiresAt = null;
  guild.premium.billingCycle = "monthly";
  guild.premium.autoRenew = false;
  guild.premium.lastExpiredAt = nowIso;
  guild.premium.lastExpiredFromPlan = previousPremium.plan || PLANS.FREE;

  guild.premium.customization = {
    embedColor: null,
    footerText: null,
    bannerUrl: null,
    logoUrl: null,
    avatarUrl: null,
    customName: null,
    customBio: null,
    customEmoji: {},
    layout: {}
  };

  guild.premium.analytics = {
    enabled: false,
    trackingId: null,
    dataRetention: 7
  };

  saveGuild(guildId, guild);

  // Extra safety pass for branding cleanup based on new free plan state
  clearGuildBrandingOnDowngrade(guildId);
}

export function runPremiumExpirySweep() {
  const summary = {
    scannedGuilds: 0,
    expiredGuilds: 0,
    errors: []
  };

  if (!fs.existsSync(DATA_DIR)) {
    return summary;
  }

  const nowIso = new Date().toISOString();
  const guildFiles = fs.readdirSync(DATA_DIR).filter(_isGuildDataFile);

  for (const fileName of guildFiles) {
    const guildId = fileName.replace(/\.json$/i, "");
    summary.scannedGuilds += 1;

    try {
      const guild = loadGuild(guildId);
      if (!_isExpiredPremium(guild.premium)) continue;

      _archiveAndDowngradeGuild(guildId, guild, nowIso);
      summary.expiredGuilds += 1;
    } catch (err) {
      summary.errors.push({ guildId, message: err?.message || String(err) });
      console.error(`[Premium Expiry] Failed for guild ${guildId}:`, err);
    }
  }

  console.log(
    `[Premium Expiry] Sweep complete: scanned=${summary.scannedGuilds}, expired=${summary.expiredGuilds}, errors=${summary.errors.length}`
  );

  return summary;
}

export function startPremiumExpiryJob() {
  if (_expiryInterval) return;

  try {
    runPremiumExpirySweep();
  } catch (err) {
    console.error("[Premium Expiry] Initial sweep failed:", err);
  }

  _expiryInterval = setInterval(() => {
    try {
      runPremiumExpirySweep();
    } catch (err) {
      console.error("[Premium Expiry] Scheduled sweep failed:", err);
    }
  }, PREMIUM_EXPIRY_INTERVAL_MS);

  console.log("✅ Premium expiry job started (startup + every 24 hours)");
}

export function stopPremiumExpiryJob() {
  if (!_expiryInterval) return;
  clearInterval(_expiryInterval);
  _expiryInterval = null;
  console.log("⛔ Premium expiry job stopped");
}

export default {
  runPremiumExpirySweep,
  startPremiumExpiryJob,
  stopPremiumExpiryJob
};
