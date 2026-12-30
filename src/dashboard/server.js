import express from 'express';
import axios from 'axios';
import path from 'path';
import crypto from 'crypto';
import session from 'express-session';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';
import { ActionRowBuilder, ButtonBuilder, ButtonStyle } from 'discord.js';

// Multer (CommonJS) - use createRequire to load safely in ESM
let multer;
try {
  const require = createRequire(import.meta.url);
  multer = require('multer');
} catch (e) {
  console.error('Failed to load multer via createRequire. Ensure Node supports ESM interop or install multer:', e?.message || e);
  // Leave multer undefined; upload endpoints will return 501 if used
}


// Storage
import {
  getTournaments,
  getTournament,
  createTournament,
  updateTournament,
  deleteTournament,
  addPlayerToTournament,
  removePlayerFromTournament,
  getScrims,
  getScrim,
  createScrim,
  updateScrim,
  deleteScrim,
  addTeamToScrim,
  removeTeamFromScrim,
  replaceScrimMatches,
  createManualScrimMatch,
  submitScrimMatchResult,
  reviewScrimMatchResult,
  getPointsLeaderboard,
  setUserPoints,
  loadGuild,
  saveGuild
} from '../storage/guildStore.js';
import { createCryptoPaymentSubmission, getLatestCryptoSubmissionByReceipt, hasCryptoTxHash } from '../storage/cryptoPayments.js';
import { getPaymentIntentByReceipt, updatePaymentIntentByReceipt } from '../storage/paymentIntents.js';
import { autoVerifyCryptoPayment } from '../utils/cryptoAutoVerify.js';

import { getTokenData, validateAndConsumeToken } from '../storage/verificationTokens.js';
import { getTournamentMode, getTournamentRegisteredPlayerCount } from '../utils/tournamentRoster.js';
import { publishTournamentSlotTables } from '../interactions/tournamentSlots.js';
import fs from 'fs';
import mime from 'mime-types';
import { markUserVerified } from '../storage/verifiedUsers.js';
import { readEncryptedJson } from '../utils/encryptedStorage.js';

// Auth
import {
  getAuthUrl,
  exchangeCode,
  getUserInfo,
  getUserGuilds,
  revokeToken,
  requireAuth,
  requireGuildAccess
} from './auth.js';

// Discord utils
import {
  createTournamentChannel,
  grantPlayerAccess,
  revokePlayerAccess,
  updateTournamentInfo,
  sendTournamentAnnouncement
} from '../utils/tournamentChannel.js';
import { getPremiumStatus, hasFeature, getEffectiveConfig } from '../premium/premiumUtils.js';
import { getPlanConfig, PLANS } from '../premium/plans.js';
import { getAnalyticsReport, exportAnalyticsCSV, exportAnalyticsJSON, getAdvancedReport } from '../premium/analytics.js';
import branding from '../premium/branding.js';
import { 
  getOnboardingStatus, 
  completeOnboardingStep, 
  dismissOnboarding, 
  shouldShowOnboarding 
} from '../storage/onboarding.js';
import { logActivity, getActivityLog, clearActivityLog } from '../storage/activityLog.js';
import { getVerifiedUsersCount } from '../storage/verifiedUsers.js';
import { 
  requireFeature, 
  checkFeatureAccess, 
  validateTournamentData, 
  validateScrimData,
  validateCustomizationData,
  getFeatureAvailability,
  auditFeatureAccess,
  sanitizeAutomationConfig
} from './premiumEnforcement.js';
import analyticsUtil from '../utils/analytics.js';
import { logPremiumEvent } from '../premium/premiumUtils.js';
import { archiveTournament, getArchivedTournaments } from '../storage/guildStore.js';
import {
  addWebhook,
  updateWebhook,
  removeWebhook,
  getWebhooks,
  testWebhook,
  getWebhookLogs,
  clearWebhookLogs,
  getWebhookStats
} from '../premium/webhooks.js';
import {
  generateTournamentCSV,
  generateTournamentExcel,
  generateExportFilename,
  validateExportRequest,
  getExportStats
} from '../utils/tournamentExport.js';
import { generateScrimFixtures } from '../utils/scrimFixtures.js';
import { COMMAND_CATEGORIES } from '../commands/help.js';
import { getPublicBaseUrl } from '../utils/publicUrl.js';

const app = express();

function normalizeTopggAuth(headerValue) {
  if (!headerValue) return '';
  const value = String(headerValue).trim();
  if (value.toLowerCase().startsWith('bearer ')) {
    return value.slice(7).trim();
  }
  return value;
}

function getTopggAuthFromHeaders(headers = {}) {
  return normalizeTopggAuth(
    headers.authorization ||
    headers.Authorization ||
    headers['x-webhook-authorization'] ||
    headers['x-topgg-authorization']
  );
}

function getTopggPayload(req) {
  const body = req.body;

  if (body && typeof body === 'object' && !Array.isArray(body)) {
    return body;
  }

  if (typeof body === 'string' && body.trim()) {
    try {
      return JSON.parse(body);
    } catch {
      const parsed = Object.fromEntries(new URLSearchParams(body));
      return parsed;
    }
  }

  return {};
}

function generateScrimCSV(scrim, guildId) {
  const headers = [
    'Guild ID',
    'Scrim ID',
    'Scrim Name',
    'Mode',
    'Lifecycle',
    'Fixture Format',
    'Team ID',
    'Team Name',
    'Leader ID',
    'Members',
    'Match ID',
    'Match Team A',
    'Match Team B',
    'Match Status',
    'Winner Team ID'
  ];

  const rows = [];
  const teams = scrim?.teams || [];
  const matches = scrim?.matches || [];

  if (!teams.length && !matches.length) {
    rows.push([
      guildId,
      scrim?.id || '',
      scrim?.name || '',
      scrim?.mode || '',
      scrim?.lifecycle || '',
      scrim?.fixtureFormat || '',
      '', '', '', '', '', '', '', '', ''
    ]);
  }

  for (const team of teams) {
    rows.push([
      guildId,
      scrim.id,
      scrim.name,
      scrim.mode,
      scrim.lifecycle,
      scrim.fixtureFormat,
      team.id,
      team.name,
      team.leaderId,
      (team.members || []).join(';'),
      '', '', '', '', ''
    ]);
  }

  for (const match of matches) {
    rows.push([
      guildId,
      scrim.id,
      scrim.name,
      scrim.mode,
      scrim.lifecycle,
      scrim.fixtureFormat,
      '', '', '', '',
      match.id,
      match.teamAId,
      match.teamBId,
      match.status,
      match.result?.winnerTeamId || ''
    ]);
  }

  const escape = (value) => {
    const text = String(value ?? '');
    if (/[",\n]/.test(text)) {
      return `"${text.replace(/"/g, '""')}"`;
    }
    return text;
  };

  return [headers, ...rows].map(row => row.map(escape).join(',')).join('\n');
}

async function sendTopggVoteThankYouDM(client, userId) {
  const user = await client.users.fetch(userId);
  if (!user) return;

  const supportRow = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setLabel('Join Support Server')
      .setStyle(ButtonStyle.Link)
      .setURL('https://discord.gg/84pdgrhcsu')
  );

  const dmMessage =
    `Hey ${user.username}, thank you for voting for Tournaments Master on Top.gg! ` +
    `It really helps us keep doing great work. ` +
    `As a reward, you are eligible for special voters-only discounts on premium plans. ` +
    `Create a ticket in support server to claim!`;

  await user.send({
    content: dmMessage,
    components: [supportRow]
  });
}

/* -------------------- */
/* ESM dirname fix     */
/* -------------------- */
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/* -------------------- */
/* ENV NORMALIZATION   */
/* -------------------- */
const CLIENT_ID = process.env.CLIENT_ID;
const CLIENT_SECRET = process.env.CLIENT_SECRET;

if (!CLIENT_ID || !CLIENT_SECRET) {
  throw new Error("❌ DISCORD_CLIENT_ID or DISCORD_CLIENT_SECRET missing");
}

const BASE_URL = getPublicBaseUrl();
const REDIRECT_URI = `${BASE_URL}/api/auth/callback`;
const VERIFY_REDIRECT_URI = `${BASE_URL}/verify/callback`;

console.log('[Dashboard] OAuth redirect URIs:', {
  dashboard: REDIRECT_URI,
  verify: VERIFY_REDIRECT_URI
});

/* -------------------- */
/* SESSION             */
/* -------------------- */
app.set('trust proxy', 1);

const sessionSecret = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
if (!process.env.SESSION_SECRET) {
  console.warn('[Dashboard] SESSION_SECRET is unset; generated a temporary process-local secret.');
}

app.use(
  session({
    name: "tm_session",
    secret: sessionSecret,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000,
      path: '/'
    },
    rolling: true // Refresh session on each request
  })
);

// Session diagnostic middleware
app.use((req, res, next) => {
  if (req.path.startsWith('/api/auth')) {
    console.log(`[Session] ${req.method} ${req.path} - SessionID: ${req.sessionID}, HasSession: ${!!req.session}, HasUser: ${!!req.session?.user}`);
  }
  next();
});

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use('/dashboard.html', (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

app.use('/dashboard', (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

app.use(express.static(path.join(__dirname, 'views')));

/* -------------------- */
/* STATE STORE (SAFE)  */
/* -------------------- */
const stateMap = new Map();

/* -------------------- */
/* API RAM CACHE       */
/* -------------------- */
const API_RAM_CACHE_TTL_MS = Number(process.env.API_RAM_CACHE_MS) || 5000;
const apiResponseCache = new Map(); // key -> { value, status, expiresAt }

function getApiCacheKey(req) {
  const sessionUserId = req.session?.user?.id || "anon";
  const sessionId = req.sessionID || "no-session";
  return `${req.method}:${req.originalUrl}:u:${sessionUserId}:s:${sessionId}`;
}

function clearApiCache() {
  apiResponseCache.clear();
}

setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of apiResponseCache.entries()) {
    if (!entry || now > entry.expiresAt) {
      apiResponseCache.delete(key);
    }
  }
}, Math.max(1000, Math.floor(API_RAM_CACHE_TTL_MS / 2)));

app.use('/api', (req, res, next) => {
  const method = (req.method || '').toUpperCase();

  // Any write invalidates RAM response cache so reads stay fresh from disk-backed state.
  if (["POST", "PUT", "PATCH", "DELETE"].includes(method)) {
    clearApiCache();
    return next();
  }

  // Cache only GET JSON API responses; skip auth/session-sensitive handshake paths.
  if (method !== "GET" || req.path.startsWith('/auth')) {
    return next();
  }

  const key = getApiCacheKey(req);
  const cached = apiResponseCache.get(key);
  if (cached && Date.now() <= cached.expiresAt) {
    res.set('X-API-Cache', 'HIT');
    return res.status(cached.status).json(cached.value);
  }

  const originalJson = res.json.bind(res);
  res.json = (payload) => {
    try {
      if (res.statusCode >= 200 && res.statusCode < 300) {
        apiResponseCache.set(key, {
          value: payload,
          status: res.statusCode,
          expiresAt: Date.now() + API_RAM_CACHE_TTL_MS
        });
        res.set('X-API-Cache', 'MISS');
      }
    } catch (e) {
      console.error('API RAM cache store failed:', e);
    }
    return originalJson(payload);
  };

  return next();
});

function getManageableGuilds(guildList = []) {
  const ADMINISTRATOR = 0x8n;
  const MANAGE_GUILD = 0x20n;

  return (Array.isArray(guildList) ? guildList : []).filter(g => {
    if (g.owner === true || g.owner === 'true' || g.owner === 1 || g.owner === '1') return true;
    try {
      const rawPerms = g.permissions_new ?? g.permissions ?? '0';
      const perms = BigInt(rawPerms);
      return (perms & ADMINISTRATOR) === ADMINISTRATOR || (perms & MANAGE_GUILD) === MANAGE_GUILD;
    } catch (e) {
      return false;
    }
  }).map(g => {
    const rawPerms = g.permissions_new ?? g.permissions ?? '0';
    let normalizedPerms = '0';
    try {
      normalizedPerms = BigInt(rawPerms).toString();
    } catch {
      normalizedPerms = '0';
    }

    return {
      ...g,
      permissions: normalizedPerms,
      permissions_new: normalizedPerms
    };
  });
}

// Auto cleanup every 10 min
setInterval(() => {
  const now = Date.now();
  for (const [state, data] of stateMap.entries()) {
    if (now - data.createdAt > 10 * 60 * 1000) {
      stateMap.delete(state);
    }
  }
}, 10 * 60 * 1000);

/* -------------------- */
/* PUBLIC              */
/* -------------------- */
app.get('/', (_, res) => {
  res.sendFile(path.join(__dirname, 'views', 'index.html'));
});

app.get('/invite', (_, res) => {
  const clientId = process.env.CLIENT_ID;
  if (!clientId) {
    return res.status(503).send('Bot invite is unavailable until CLIENT_ID is configured.');
  }

  const params = new URLSearchParams({
    client_id: clientId,
    permissions: '7320532127579639',
    integration_type: '0',
    scope: 'bot applications.commands'
  });
  return res.redirect(`https://discord.com/oauth2/authorize?${params}`);
});

app.get('/dashboard', (req, res) => {
  res.sendFile(path.join(__dirname, 'views', 'overview', 'overview.html'));
});

app.get('/dashboard/:section', (req, res) => {
  const section = req.params.section;
  const validSections = ['overview', 'tournaments', 'scrims', 'automations', 'leaderboard', 'analytics', 'activity', 'bot-status', 'premium', 'webhooks'];
  if (validSections.includes(section)) {
    res.set('Cache-Control', 'no-store');
    res.sendFile(path.join(__dirname, 'views', section, `${section}.html`));
  } else {
    res.sendFile(path.join(__dirname, 'views', 'overview', 'overview.html'));
  }
});

app.get('/dashboard.html', (_, res) => {
  res.sendFile(path.join(__dirname, 'views', 'overview', 'overview.html'));
});

app.get('/guide', (_, res) => {
  res.sendFile(path.join(__dirname, 'views', 'guide', 'guide.html'));
});

app.get('/listings', (_, res) => {
  res.sendFile(path.join(__dirname, 'views', 'listings', 'listings.html'));
});

app.get('/api/guide/commands', (_, res) => {
  res.json({
    ok: true,
    categories: COMMAND_CATEGORIES,
    generatedAt: new Date().toISOString()
  });
});

app.get('/api/status', (_, res) => {
  const client = app.get('discordClient');
  const guildCount = client?.guilds?.cache?.size || 0;
  const ping = client?.ws?.ping || 0;
  res.json({
    online: Boolean(client?.readyAt),
    bot: client?.user?.tag ?? "Starting...",
    uptime: Math.floor(process.uptime()),
    guilds: guildCount,
    guildCount,
    ping,
    latency: ping,
    memory: Math.round(process.memoryUsage().rss / 1024 / 1024)
  });
});

async function resolveGuildInviteUrl(guild) {
  if (!guild) return null;

  try {
    if (guild.vanityURLCode) {
      return `https://discord.gg/${guild.vanityURLCode}`;
    }
  } catch {
    // ignore vanity errors
  }

  try {
    const invites = await guild.invites.fetch();
    const reusableInvite = invites.find(invite => {
      const hasNoExpiry = !invite.expiresTimestamp;
      const isUnlimited = invite.maxUses === 0 || invite.maxUses === null;
      return hasNoExpiry && isUnlimited && !invite.temporary;
    });
    if (reusableInvite?.url) return reusableInvite.url;
  } catch {
    // continue with create invite fallback
  }

  try {
    const candidateChannel = guild.systemChannel || guild.channels.cache.find(channel => (
      typeof channel?.createInvite === 'function' && channel?.viewable
    ));

    if (!candidateChannel || typeof candidateChannel.createInvite !== 'function') return null;

    const invite = await candidateChannel.createInvite({
      maxAge: 0,
      maxUses: 0,
      unique: false,
      temporary: false,
      reason: 'Public tournament listings link'
    });

    return invite?.url || null;
  } catch {
    return null;
  }
}

app.get('/api/public/listings/latest', async (_, res) => {
  try {
    const now = Date.now();
    const endedListingTtlMs = 2 * 60 * 60 * 1000; // 2 hours
    const client = app.get('discordClient');
    const dataDir = path.join(__dirname, '../../data');
    const files = fs.readdirSync(dataDir).filter(file => file.endsWith('.json'));
    const listings = [];

    for (const fileName of files) {
      const guildId = path.basename(fileName, '.json');
      if (!/^\d{8,32}$/.test(guildId)) continue;

      const access = checkFeatureAccess(guildId, 'publicListings');
      if (!access.allowed) continue;

      try {
        const guild = client?.guilds?.cache?.get(guildId) || null;
        const inviteUrl = await resolveGuildInviteUrl(guild);
        const guildData = readEncryptedJson(path.join(dataDir, fileName)) || {};
        const tournaments = Object.values(guildData?.tournaments || {});

        for (const tournament of tournaments) {
          if (!tournament || tournament.publicListing !== true || tournament.archived) continue;

          if (tournament.lifecycle === 'ended') {
            const endedAtMs = tournament.endedAt ? new Date(tournament.endedAt).getTime() : NaN;
            if (Number.isFinite(endedAtMs) && now - endedAtMs >= endedListingTtlMs) {
              continue;
            }
          }

          listings.push({
            id: tournament.id,
            name: tournament.name,
            description: tournament.description || '',
            prize: tournament.prize || '',
            lifecycle: tournament.lifecycle || 'open',
            maxSlots: tournament.maxSlots || 0,
            groups: tournament.groups || 0,
            playersCount: getTournamentRegisteredPlayerCount(tournament),
            createdAt: tournament.createdAt || null,
            startedAt: tournament.startedAt || null,
            endedAt: tournament.endedAt || null,
            bannerUrl: tournament.bannerUrl || null,
            guildId,
            guildName: guild?.name || `Guild ${guildId}`,
            inviteUrl: inviteUrl || null
          });
        }
      } catch (innerErr) {
        console.warn('Failed to read guild data for public listings:', guildId, innerErr?.message || innerErr);
      }
    }

    listings.sort((a, b) => {
      const aTime = new Date(a.createdAt || 0).getTime();
      const bTime = new Date(b.createdAt || 0).getTime();
      return bTime - aTime;
    });

    res.json({ ok: true, listings: listings.slice(0, 50) });
  } catch (err) {
    console.error('Failed to fetch latest public listings:', err);
    res.status(500).json({ ok: false, error: 'Failed to fetch latest public listings' });
  }
});

app.post('/api/payments/crypto/submit', async (req, res) => {
  try {
    const {
      receipt,
      txHash,
      mode,
      amount,
      buyer,
      time,
      wallet,
      network
    } = req.body || {};

    const normalized = {
      receipt: String(receipt || '').trim(),
      txHash: String(txHash || '').trim(),
      mode: String(mode || '').trim().toUpperCase(),
      amount: String(amount || '').trim(),
      buyer: String(buyer || '').trim(),
      time: String(time || '').trim(),
      wallet: String(wallet || '').trim(),
      network: String(network || '').trim()
    };

    if (!normalized.receipt || !normalized.txHash || !normalized.mode || !normalized.amount || !normalized.buyer || !normalized.wallet) {
      return res.status(400).json({ ok: false, error: 'Missing required payment fields.' });
    }

    const supportedModes = new Set(['LTC', 'SOL', 'USDT_SPL']);
    if (!supportedModes.has(normalized.mode)) {
      return res.status(400).json({ ok: false, error: 'Unsupported payment mode for crypto submission.' });
    }

    const txHashValidators = {
      LTC: /^[a-fA-F0-9]{64}$/,
      SOL: /^[1-9A-HJ-NP-Za-km-z]{64,128}$/,
      USDT_SPL: /^[1-9A-HJ-NP-Za-km-z]{64,128}$/
    };

    if (!txHashValidators[normalized.mode].test(normalized.txHash)) {
      return res.status(400).json({ ok: false, error: 'Transaction hash format looks invalid for selected mode.' });
    }

    if (hasCryptoTxHash(normalized.txHash)) {
      return res.status(409).json({ ok: false, error: 'This transaction hash is already submitted.' });
    }

    const intent = getPaymentIntentByReceipt(normalized.receipt);
    if (!intent) {
      return res.status(404).json({ ok: false, error: 'Payment receipt not found or not initialized.' });
    }

    const expiresAtMs = Date.parse(intent.expiresAt || '');
    if (Number.isFinite(expiresAtMs) && Date.now() > expiresAtMs) {
      updatePaymentIntentByReceipt(normalized.receipt, { status: 'expired' });
      return res.status(410).json({ ok: false, error: 'Payment has expired. Please generate a new payment link.' });
    }

    if (intent.mode && intent.mode !== normalized.mode) {
      return res.status(400).json({ ok: false, error: 'Payment mode does not match this receipt.' });
    }

    const verification = await autoVerifyCryptoPayment({
      mode: normalized.mode,
      txHash: normalized.txHash,
      wallet: normalized.wallet,
      expectedCoinAmount: Number(intent.expectedCoinAmount),
      tolerancePct: Number(intent.tolerancePct || 2),
      confirmationsRequired: Number(intent.confirmationsRequired || (normalized.mode === 'LTC' ? 2 : 1))
    });

    const resolvedStatus = verification.verified
      ? 'paid'
      : (verification.status === 'failed' ? 'failed' : 'pending_review');

    const submission = createCryptoPaymentSubmission({
      receipt: normalized.receipt,
      txHash: normalized.txHash,
      mode: normalized.mode,
      amount: normalized.amount,
      buyer: normalized.buyer,
      time: normalized.time || new Date().toISOString(),
      wallet: normalized.wallet,
      network: normalized.network || normalized.mode,
      status: resolvedStatus,
      verificationReason: verification.reason || null,
      receivedAmountCoin: verification.receivedAmount ?? null,
      confirmations: verification.confirmations ?? null
    });

    updatePaymentIntentByReceipt(normalized.receipt, {
      status: resolvedStatus,
      txHash: normalized.txHash,
      submittedAt: new Date().toISOString(),
      verificationReason: verification.reason || null,
      receivedAmountCoin: verification.receivedAmount ?? null,
      confirmations: verification.confirmations ?? null
    });

    const client = app.get('discordClient');
    const paymentLogChannelId = process.env.PAYMENT_LOG_CHANNEL_ID;

    if (client && paymentLogChannelId) {
      try {
        const channel = client.channels.cache.get(paymentLogChannelId) || await client.channels.fetch(paymentLogChannelId);
        if (channel?.isTextBased()) {
          await channel.send({
            content: [
              '📥 **New Crypto Payment Submission**',
              `Receipt: ${submission.receipt}`,
              `Mode: ${submission.mode}`,
              `Amount (INR): ${submission.amount}`,
              `Who is buying?: ${submission.buyer}`,
              `Network: ${submission.network}`,
              `Wallet: ${submission.wallet}`,
              `Time: ${submission.time}`,
              `Tx Hash: ${submission.txHash}`,
              `Status: ${submission.status}`,
              `Reason: ${submission.verificationReason || 'N/A'}`,
              `Received (coin): ${submission.receivedAmountCoin ?? 'N/A'}`,
              `Confirmations: ${submission.confirmations ?? 'N/A'}`
            ].join('\n')
          });
        }
      } catch (notifyErr) {
        console.error('Failed to send crypto payment log to Discord:', notifyErr);
      }
    }

    return res.json({
      ok: true,
      status: submission.status,
      id: submission.id,
      reason: submission.verificationReason || null,
      receivedAmountCoin: submission.receivedAmountCoin ?? null,
      confirmations: submission.confirmations ?? null
    });
  } catch (err) {
    console.error('Crypto payment submission error:', err);
    return res.status(500).json({ ok: false, error: 'Failed to submit transaction hash.' });
  }
});

app.get('/api/payments/crypto/status', (req, res) => {
  try {
    const receipt = String(req.query.receipt || '').trim();
    if (!receipt) {
      return res.status(400).json({ ok: false, error: 'Receipt is required.' });
    }

    const intent = getPaymentIntentByReceipt(receipt);
    if (!intent) {
      return res.status(404).json({ ok: false, error: 'Payment receipt not found.' });
    }

    const now = Date.now();
    const expiresAtMs = Date.parse(intent.expiresAt || '');
    let status = intent.status || 'awaiting_payment';

    if (status === 'awaiting_payment' && Number.isFinite(expiresAtMs) && now > expiresAtMs) {
      status = 'expired';
      updatePaymentIntentByReceipt(receipt, { status: 'expired' });
    }

    const submission = getLatestCryptoSubmissionByReceipt(receipt);

    return res.json({
      ok: true,
      receipt,
      status,
      expiresAt: intent.expiresAt || null,
      submittedAt: submission?.createdAt || intent.submittedAt || null,
      txHash: submission?.txHash || intent.txHash || null,
      reason: submission?.verificationReason || intent.verificationReason || null,
      confirmations: submission?.confirmations ?? intent.confirmations ?? null,
      receivedAmountCoin: submission?.receivedAmountCoin ?? intent.receivedAmountCoin ?? null
    });
  } catch (err) {
    console.error('Crypto payment status error:', err);
    return res.status(500).json({ ok: false, error: 'Failed to fetch payment status.' });
  }
});

app.get('/privacy-policy', (_, res) => {
  res.sendFile(path.join(__dirname, 'views', 'privacy-policy.html'));
});

app.get('/terms-conditions', (_, res) => {
  res.sendFile(path.join(__dirname, 'views', 'terms-conditions.html'));
});

app.get('/changelog', (_, res) => {
  res.sendFile(path.join(__dirname, 'views', 'changelog.html'));
});

app.get('/pricing', (_, res) => {
  res.sendFile(path.join(__dirname, 'views', 'pricing.html'));
});

app.get('/pay', (_, res) => {
  res.sendFile(path.join(__dirname, 'views', 'pay.html'));
});

app.get('/api/changelog', async (_, res) => {
  try {
    const GITHUB_REPO = "vgteam416/tournaments-bot"; 
    const headers = { 
      'User-Agent': 'Tournaments-Master-Bot',
      'Accept': 'application/vnd.github.v3+json'
    };
    
    if (process.env.GITHUB_TOKEN) {
      // Use the GitHub token only on the server side.
      // This value is never returned to the client.
      headers['Authorization'] = `Bearer ${process.env.GITHUB_TOKEN}`;
    }

    const response = await axios.get(`https://api.github.com/repos/${GITHUB_REPO}/releases`, {
      headers,
      timeout: 5000
    });

    // If GitHub returns no data, fall back to package.json version to keep UI useful
    const releases = (response.data && response.data.length) ? response.data : [];
    if (releases.length === 0) {
      try {
        const pkgPath = path.join(process.cwd(), 'package.json');
        if (fs.existsSync(pkgPath)) {
          const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf-8'));
          const fallback = [{
            tag_name: `v${pkg.version || '0.0.0'}`,
            name: pkg.version || '0.0.0',
            published_at: new Date().toISOString(),
            body: 'No releases found on GitHub. This may be due to API rate limits. This is a local fallback entry.'
          }];
          return res.json(fallback);
        }
      } catch (e) {
        console.error('Failed to read package.json for fallback changelog:', e?.message || e);
      }
    }

    return res.json(releases);
  } catch (err) {
    // Handle specific GitHub auth failure (Bad credentials) with a clear log and useful fallback
    const apiMessage = err.response?.data?.message || err.message;
    if (err.response?.status === 401 || apiMessage === 'Bad credentials') {
      console.error('GitHub API auth error: Bad credentials. Please verify or remove GITHUB_TOKEN environment variable.');

      try {
        const pkgPath = path.join(process.cwd(), 'package.json');
        if (fs.existsSync(pkgPath)) {
          const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf-8'));
          const fallback = [{
            tag_name: `v${pkg.version || '0.0.0'}`,
            name: pkg.version || '0.0.0',
            published_at: new Date().toISOString(),
            body: '⚠️ GitHub API authentication failed (Bad credentials). Using local fallback based on package.json. Please verify GITHUB_TOKEN or remove it from environment variables if it is invalid.'
          }];
          return res.json(fallback);
        }
      } catch (e) {
        console.error('Failed to read package.json for fallback changelog after auth failure:', e?.message || e);
      }

      return res.json([]);
    }

    console.error("GitHub API error:", err.response?.data || err.message);
    // Try to return a sensible fallback using package.json
    try {
      const pkgPath = path.join(process.cwd(), 'package.json');
      if (fs.existsSync(pkgPath)) {
        const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf-8'));
        const fallback = [{
          tag_name: `v${pkg.version || '0.0.0'}`,
          name: pkg.version || '0.0.0',
          published_at: new Date().toISOString(),
          body: 'No releases found on GitHub. This may be due to API rate limits. This is a local fallback entry.'
        }];
        return res.json(fallback);
      }
    } catch (e) {
      console.error('Failed to read package.json for fallback changelog:', e?.message || e);
    }

    // Final fallback: empty array
    res.json([]);
  }
});

/* -------------------- */
/* DASHBOARD AUTH      */
/* -------------------- */

// Session diagnostic endpoint (no auth required) - helpful for debugging mobile issues
app.get('/api/debug/session', (req, res) => {
  res.json({
    sessionID: req.sessionID,
    hasSession: !!req.session,
    hasUser: !!req.session?.user,
    userId: req.session?.user?.id,
    username: req.session?.user?.username,
    guildsCount: req.session?.guilds?.length || 0,
    hasAccessToken: !!req.session?.accessToken,
    cookie: {
      path: req.session?.cookie?.path,
      httpOnly: req.session?.cookie?.httpOnly,
      maxAge: req.session?.cookie?.maxAge
    }
  });
});

app.get('/api/auth/login', (_, res) => {
  res.json({ url: getAuthUrl() });
});

app.get('/api/auth/callback', async (req, res) => {
  // Normalize incoming query keys to tolerate malformed clients/proxies that may inject
  // invisible/whitespace characters into the `code` query key (observed as `co de`).
  // Preserve original req.query for diagnostics but make `code` available reliably.
  const originalQuery = req.query || {};
  let code = originalQuery.code;

  if (!code) {
    // Find any key that becomes 'code' when non-word chars are removed
    for (const k of Object.keys(originalQuery)) {
      const normalized = String(k).replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
      if (normalized === 'code') {
        code = originalQuery[k];
        console.warn('[Auth.Callback] normalized query key from', JSON.stringify(k));
        break;
      }
    }
  }

  function renderAuthError(userMessage = 'Authentication failed', details = null) {
    // Log detailed info for diagnostics (don't leak secrets to client)
    console.error('[Auth.Callback] Failure:', { message: userMessage, details: details && (typeof details === 'string' ? details : JSON.stringify(details)) });

    // Friendly HTML response to help users recover
    const safeDetails = process.env.NODE_ENV === 'production' ? '' : `<pre style="color:#eee;background:#111;padding:12px;border-radius:8px;">${String(details || '')}</pre>`;

    return res.status(400).send(`<!doctype html><html><head><meta charset="utf-8"><title>Authentication Error</title></head><body style="font-family:system-ui,Segoe UI,Arial;background:#0b0f1a;color:#e5e7eb;display:flex;align-items:center;justify-content:center;height:100vh;"><div style="max-width:680px;padding:28px;border-radius:12px;background:#111827;border:1px solid #1f2937;text-align:center;"><h1 style="color:#f87171">Authentication Error</h1><p style="color:#9ca3af">${userMessage}</p>${safeDetails}<p style="margin-top:14px;"><a href="/" style="color:#60a5fa;text-decoration:none;font-weight:700">Return to login</a> • <a href="/api/auth/login" style="color:#60a5fa;text-decoration:none;font-weight:700">Try OAuth Login</a></p></div></body></html>`);
  }

  if (!code) return renderAuthError('Missing code (OAuth callback received no code)');

  try {
    console.log('[Auth.Callback] query:', req.query, 'url:', req.originalUrl, 'keys:', Object.keys(req.query || {}));
    console.log('[Auth.Callback] Step 1: Exchanging code for token...');

    const token = await exchangeCode(code);
    console.log('[Auth.Callback] Token exchange result:', { success: token?.success, hasAccessToken: !!token?.data?.access_token });
    if (!token?.success || !token?.data?.access_token) {
      return renderAuthError('Token exchange failed', token?.error || token);
    }

    console.log('[Auth.Callback] Step 2: Fetching user info...');
    const user = await getUserInfo(token.data.access_token);
    console.log('[Auth.Callback] User fetch result:', { success: user?.success, userId: user?.data?.id, username: user?.data?.username });
    if (!user?.success || !user?.data?.id) {
      return renderAuthError('Failed to fetch user info from Discord', user?.error || user);
    }

    console.log('[Auth.Callback] Step 3: Fetching user guilds...');
    const guilds = await getUserGuilds(token.data.access_token);
    console.log('[Auth.Callback] Guilds fetch result:', { success: guilds?.success, guildCount: guilds?.data?.length || 0 });
    if (!guilds?.success) {
      // don't fully fail the flow — allow login but warn and continue
      console.warn('[Auth.Callback] Guilds fetch warning:', guilds?.error || guilds);
    }

    console.log('[Auth.Callback] Step 4: Setting session data...');
    req.session.user = user.data;
    req.session.accessToken = token.data.access_token;

    // Filter guilds to only show those where user has Manage Server or Administrator permissions
    console.log('[Auth.Callback] Step 5: Filtering guilds by permissions...');
    try {
      if (guilds?.success && Array.isArray(guilds.data)) {
        console.log('[Auth.Callback] Filtering', guilds.data.length, 'guilds...');
        req.session.guilds = getManageableGuilds(guilds.data || []);
        console.log('[Auth.Callback] Filtered down to', req.session.guilds.length, 'manageable guilds');
      } else {
        console.warn('[Auth.Callback] No guilds data to filter, setting empty array');
        req.session.guilds = [];
      }
    } catch (e) {
      console.error('[Auth.Callback] Error processing guilds:', e);
      req.session.guilds = [];
    }

    // Explicitly save session before redirecting to ensure session persistence under load
    console.log('[Auth.Callback] Step 6: Saving session and redirecting...');
    console.log('[Auth.Callback] SessionID:', req.sessionID);
    console.log('[Auth.Callback] Session data being saved:', {
      userId: req.session.user?.id,
      username: req.session.user?.username,
      guildsCount: req.session.guilds?.length,
      hasAccessToken: !!req.session.accessToken
    });
    
    req.session.save(err => {
      if (err) {
        console.error('[Auth.Callback] Session save failed:', err);
        return renderAuthError('Session save failed after authentication', err.message || err);
      }
      console.log('[Auth.Callback] ✅ Session saved! SessionID:', req.sessionID);
      console.log('[Auth.Callback] ✅ Auth complete! Redirecting to /dashboard');
      
      // Use relative redirect to preserve session cookie across different access origins
      res.redirect('/dashboard');
    });
  } catch (err) {
    console.error('[Auth.Callback] Unexpected error:', err);
    return renderAuthError('Unexpected authentication error', err.message || err);
  }
});

app.get('/api/auth/logout', (req, res) => {
  if (req.session.accessToken) revokeToken(req.session.accessToken).catch(() => {});
  req.session.destroy(() => {
    res.clearCookie('tm_session');
    res.json({ success: true });
  });
});

app.get('/api/auth/me', (req, res) => {
  // Direct session check without middleware to diagnose issue
  console.log('[Auth.Me] Request received, checking session...');
  console.log('[Auth.Me] SessionID:', req.sessionID);
  console.log('[Auth.Me] Has session:', !!req.session);
  console.log('[Auth.Me] Has accessToken:', !!req.session?.accessToken);
  
  // Manual auth check with detailed logging
  if (!req.session?.accessToken) {
    console.error('[Auth.Me] ❌ No access token in session');
    return res.status(401).json({ error: 'Not authenticated', debug: { hasSession: !!req.session, sessionID: req.sessionID } });
  }
  
  try {
    const finalizeResponse = (guilds) => {
      console.log('[Auth.Me] ✅ Session valid, preparing response');
      console.log('[Auth.Me] Session data:', {
        hasSession: !!req.session,
        hasUser: !!req.session?.user,
        userId: req.session?.user?.id || null,
        username: req.session?.user?.username || null,
        hasAccessToken: !!req.session?.accessToken,
        guildsCount: guilds.length,
        guildNames: guilds.slice(0, 3).map(g => g.name).join(', ') + (guilds.length > 3 ? '...' : '')
      });

      const response = { user: req.session.user, guilds };
      console.log('[Auth.Me] ✅ Sending response with', guilds.length, 'guilds');
      res.json(response);
    };

    let guilds = getManageableGuilds(req.session.guilds || []);

    // Recovery path: some sessions may keep accessToken/user but lose guilds array
    if (guilds.length === 0 && req.session?.accessToken) {
      console.log('[Auth.Me] Guilds missing in session, attempting refresh from Discord API...');

      getUserGuilds(req.session.accessToken)
        .then((guildsRes) => {
          if (guildsRes?.success && Array.isArray(guildsRes.data)) {
            guilds = getManageableGuilds(guildsRes.data);
            req.session.guilds = guilds;

            req.session.save((saveErr) => {
              if (saveErr) {
                console.error('[Auth.Me] Failed to persist refreshed guilds:', saveErr);
              }
              finalizeResponse(guilds);
            });
            return;
          }

          console.warn('[Auth.Me] Guild refresh failed; returning current session guilds');
          finalizeResponse(guilds);
        })
        .catch((refreshErr) => {
          console.error('[Auth.Me] Guild refresh error:', refreshErr);
          finalizeResponse(guilds);
        });
      return;
    }

    finalizeResponse(guilds);
  } catch (e) {
    console.error('[Auth.Me] ❌ Failed to process request:', e);
    res.status(500).json({ error: 'Internal server error fetching user data', details: e.message });
  }
});

// Debug endpoint for premium status (helpful for troubleshooting)
app.get('/api/debug/premium', requireAuth, requireGuildAccess, (req, res) => {
  const { guild: guildId } = req.query;
  try {
    const guild = loadGuild(guildId);
    const status = getPremiumStatus(guildId);
    
    // Merge plan into usage data for UI ease of use
    const usage = calculateRealTimeUsage(guildId);
    
    res.json({
      guildId,
      premium: {
        ...status,
        plan: status.plan,
        isActive: status.isActive
      },
      metrics: usage,
      analytics: {
        avgPlayersPerTournament: usage.tournamentsCreated > 0 ? Math.round(usage.totalPlayerSlots / usage.tournamentsCreated) : 0,
        lifecycleBreakdown: {
          open: usage.tournamentsActive, // Simplified for overview
          started: 0, 
          ended: usage.tournamentsCompleted
        }
      }
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});



/* -------------------- */
/* FEATURE AVAILABILITY */
/* -------------------- */
// Get feature availability for UI layer control
app.get('/api/features/availability', requireAuth, requireGuildAccess, (req, res) => {
  const { guild: guildId } = req.query;
  try {
    const availability = getFeatureAvailability(guildId);
    res.json(availability);
  } catch (err) {
    res.status(500).json({ error: 'Failed to get feature availability' });
  }
});

/* -------------------- */
/* GUILD DATA          */
/* -------------------- */
app.get('/api/guild', requireAuth, requireGuildAccess, (req, res) => {
  const { guild: guildId } = req.query;
  try {
    const client = app.get('discordClient');
    const guild = client?.guilds?.cache?.get(guildId);
    
    const guildData = loadGuild(guildId);
    const tournaments = Object.values(guildData.tournaments || {});
    
    let totalPlayers = new Set();
    tournaments.forEach(t => {
      (Array.isArray(t.players) ? t.players : []).forEach(p => totalPlayers.add(p));
    });

    res.json({
      guildName: guild?.name || "Unknown Guild",
      tournamentsCount: tournaments.length,
      playersCount: totalPlayers.size
    });
  } catch (err) {
    console.error('[API] /api/guild error:', err);
    res.status(500).json({ error: 'Failed to load guild data', details: err.message });
  }
});

app.get('/api/dashboard/overview', requireAuth, requireGuildAccess, (req, res) => {
  const { guild: guildId } = req.query;
  try {
    const status = getPremiumStatus(guildId);
    const usage = calculateRealTimeUsage(guildId);
    const recentActivity = getActivityLog(guildId, 10);
    const totalTournaments = Number(usage.tournamentsCreated || 0);
    const activeTournaments = Number(usage.tournamentsActive || 0);
    const completedTournaments = Number(usage.tournamentsCompleted || 0);
    const totalPlayers = Number(usage.totalPlayers || 0);
    const verifiedUsers = Number(usage.verifiedUsers || 0);
    const totalPlayerSlots = Number(usage.totalPlayerSlots || 0);
    
    res.json({
      premium: status,
      metrics: {
        // Legacy keys used by older overview scripts
        ...usage,
        // Compatibility keys used by section/dashboard scripts
        totalTournaments,
        activeTournaments,
        completedTournaments,
        totalPlayers,
        verifiedUsers
      },
      analytics: {
        avgPlayersPerTournament: totalTournaments > 0 ? Math.round(totalPlayerSlots / totalTournaments) : 0,
        lifecycleBreakdown: {
          open: activeTournaments,
          started: 0,
          ended: completedTournaments
        }
      },
      recentActivity
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Compatibility endpoints for dashboard loaders expecting /api/dashboard/* namespaces
app.get('/api/dashboard/tournaments', requireAuth, requireGuildAccess, (req, res) => {
  const { guild: guildId } = req.query;
  try {
    const tournaments = getTournaments(guildId).filter(tournament => {
      if (!tournament) return false;
      if (tournament.archived) return false;

      if (!tournament.hideFromListingsAt) return true;
      const hideAt = new Date(tournament.hideFromListingsAt).getTime();
      if (Number.isNaN(hideAt)) return true;

      return Date.now() < hideAt;
    });

    res.json({ tournaments });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch tournaments' });
  }
});

app.get('/api/dashboard/scrims', requireAuth, requireGuildAccess, (req, res) => {
  const { guild: guildId } = req.query;
  try {
    const scrims = getScrims(guildId).filter(scrim => scrim && !scrim.archived);
    res.json({ scrims });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch scrims' });
  }
});

app.get('/api/dashboard/analytics', requireAuth, requireGuildAccess, (req, res) => {
  const { guild: guildId, period = '7d' } = req.query;
  try {
    const report = getAnalyticsReport(guildId, period);
    res.json({ report });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load analytics' });
  }
});

app.get('/api/dashboard/leaderboard', requireAuth, requireGuildAccess, (req, res) => {
  const { guild: guildId } = req.query;
  try {
    const points = getPointsLeaderboard(guildId);
    const leaderboard = Object.entries(points)
      .map(([userId, points]) => ({
        userId,
        tag: userId,
        points: Number(points) || 0
      }))
      .sort((a, b) => b.points - a.points);

    res.json({ leaderboard });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load leaderboard' });
  }
});

app.get('/api/dashboard/activity', requireAuth, requireGuildAccess, (req, res) => {
  const { guild: guildId } = req.query;
  const limit = Math.min(parseInt(req.query.limit || '50'), 100);

  try {
    const premiumStatus = getPremiumStatus(guildId);
    const config = getEffectiveConfig(premiumStatus);
    const maxLimit = config.limits?.activityLogHistory || 10;
    const effectiveLimit = Math.min(limit, maxLimit);
    const log = getActivityLog(guildId, effectiveLimit);

    const logs = (Array.isArray(log) ? log : []).map(entry => ({
      ...entry,
      details: entry?.details || entry?.description || '',
      action: entry?.action || entry?.type || 'activity',
      userTag: entry?.userTag || entry?.userId || 'System'
    }));

    res.json({ logs, total: logs.length, limit: effectiveLimit });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load activity logs' });
  }
});

app.post('/api/dashboard/sync', requireAuth, requireGuildAccess, (req, res) => {
  const { guild: guildId } = req.query;
  try {
    // Disk-backed read to ensure requested guild data is available.
    loadGuild(guildId);
    res.json({ ok: true, guildId, syncedAt: new Date().toISOString() });
  } catch (err) {
    res.status(500).json({ ok: false, error: 'Sync failed' });
  }
});

// Verification stats endpoint
app.get('/api/verification/stats', requireAuth, requireGuildAccess, (req, res) => {
  const { guild: guildId } = req.query;
  
  try {
    // Count verified users for this guild
    // Since verification is global, we'll return a simple count
    // In a production system, you'd filter by guild members
    const verifiedUsersPath = path.join(process.cwd(), 'data', 'verifiedUsers.json');
    let count = 0;
    
    if (fs.existsSync(verifiedUsersPath)) {
      const data = readEncryptedJson(verifiedUsersPath) || {};
      count = Object.keys(data).length;
    }
    
    res.json({ count, guildId });
  } catch (err) {
    console.error('Verification stats error:', err);
    res.json({ count: 0, guildId });
  }
});

app.get('/api/tournaments', requireAuth, requireGuildAccess, (req, res) => {
  const { guild: guildId } = req.query;
  const tournaments = getTournaments(guildId).filter(tournament => {
    if (!tournament) return false;
    if (tournament.archived) return false;

    if (!tournament.hideFromListingsAt) return true;
    const hideAt = new Date(tournament.hideFromListingsAt).getTime();
    if (Number.isNaN(hideAt)) return true;

    return Date.now() < hideAt;
  });

  res.json(tournaments);
});

app.get('/api/scrims', requireAuth, requireGuildAccess, (req, res) => {
  const { guild: guildId } = req.query;

  try {
    const scrims = getScrims(guildId).filter(scrim => {
      if (!scrim) return false;
      if (scrim.archived) return false;
      return true;
    });

    res.json(scrims);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch scrims' });
  }
});

app.get('/api/scrims/:id', requireAuth, requireGuildAccess, (req, res) => {
  const { guild: guildId } = req.query;
  const { id } = req.params;

  const scrim = getScrim(guildId, id);
  if (!scrim) return res.status(404).json({ error: 'Scrim not found' });

  res.json(scrim);
});

app.post('/api/scrims', requireAuth, requireGuildAccess, (req, res) => {
  const { guild: guildId } = req.query;

  try {
    const limitCheck = checkLimitGate(guildId, 'maxActiveScrims');
    if (!limitCheck.allowed) {
      return res.status(400).json({ error: limitCheck.message });
    }

    const validation = validateScrimData(guildId, req.body);
    if (!validation.valid) {
      return res.status(403).json({
        error: 'Scrim configuration not allowed on current plan',
        details: validation.errors,
        currentPlan: validation.plan
      });
    }

    const scrim = createScrim(guildId, {
      ...validation.sanitizedData,
      organizerId: req.session?.user?.id || validation.sanitizedData.organizerId
    });

    if (!scrim) {
      return res.status(400).json({ error: 'Scrim already exists or invalid data' });
    }

    logActivity(guildId, 'scrim_created', {
      scrimId: scrim.id,
      scrimName: scrim.name,
      createdBy: req.session.user.id,
      createdByUsername: req.session.user.username,
      source: 'dashboard'
    });

    res.json(scrim);
  } catch (err) {
    res.status(500).json({ error: 'Failed to create scrim', details: err.message });
  }
});

app.patch('/api/scrims/:id', requireAuth, requireGuildAccess, (req, res) => {
  const { guild: guildId } = req.query;
  const { id } = req.params;

  const existing = getScrim(guildId, id);
  if (!existing) return res.status(404).json({ error: 'Scrim not found' });

  const validation = validateScrimData(guildId, req.body);
  if (!validation.valid) {
    return res.status(403).json({
      error: 'Scrim configuration not allowed on current plan',
      details: validation.errors,
      currentPlan: validation.plan
    });
  }

  const updated = updateScrim(guildId, id, validation.sanitizedData);
  if (!updated) return res.status(404).json({ error: 'Scrim not found' });

  logActivity(guildId, 'scrim_edited', {
    scrimId: updated.id,
    scrimName: updated.name,
    editedBy: req.session.user.id,
    editedByUsername: req.session.user.username,
    source: 'dashboard'
  });

  res.json(updated);
});

app.delete('/api/scrims/:id', requireAuth, requireGuildAccess, (req, res) => {
  const { guild: guildId } = req.query;
  const { id } = req.params;

  const existing = getScrim(guildId, id);
  const success = deleteScrim(guildId, id);

  if (success && existing) {
    logActivity(guildId, 'scrim_deleted', {
      scrimId: existing.id,
      scrimName: existing.name,
      deletedBy: req.session.user.id,
      deletedByUsername: req.session.user.username,
      source: 'dashboard'
    });
  }

  res.json({ success });
});

app.post('/api/scrims/:id/teams', requireAuth, requireGuildAccess, (req, res) => {
  const { guild: guildId } = req.query;
  const { id } = req.params;
  const { teamId, name, leaderId, members } = req.body || {};

  const scrim = getScrim(guildId, id);
  if (!scrim) return res.status(404).json({ error: 'Scrim not found' });

  const limitCheck = checkLimitGate(guildId, 'maxTeamsPerScrim', (scrim.teams || []).length);
  if (!limitCheck.allowed) {
    return res.status(403).json({ error: limitCheck.message || 'Team limit reached for this scrim' });
  }

  const result = addTeamToScrim(guildId, id, {
    teamId,
    name,
    leaderId,
    members
  });

  if (!result.ok) return res.status(400).json({ error: result.error });

  res.json(result.scrim);
});

app.delete('/api/scrims/:id/teams/:teamId', requireAuth, requireGuildAccess, (req, res) => {
  const { guild: guildId } = req.query;
  const { id, teamId } = req.params;

  const success = removeTeamFromScrim(guildId, id, teamId);
  if (!success) return res.status(400).json({ error: 'Failed to remove team' });

  const scrim = getScrim(guildId, id);
  res.json(scrim);
});

app.get('/api/scrims/:id/fixtures', requireAuth, requireGuildAccess, (req, res) => {
  const { guild: guildId } = req.query;
  const { id } = req.params;

  const scrim = getScrim(guildId, id);
  if (!scrim) return res.status(404).json({ error: 'Scrim not found' });

  res.json({
    fixtureFormat: scrim.fixtureFormat,
    matches: scrim.matches || []
  });
});

app.post('/api/scrims/:id/fixtures/generate', requireAuth, requireGuildAccess, (req, res) => {
  const { guild: guildId } = req.query;
  const { id } = req.params;

  const scrim = getScrim(guildId, id);
  if (!scrim) return res.status(404).json({ error: 'Scrim not found' });

  const teamIds = (scrim.teams || []).map(team => team.id);
  if (teamIds.length < 2) {
    return res.status(400).json({ error: 'At least 2 teams are required to generate fixtures' });
  }

  const generated = generateScrimFixtures(scrim.fixtureFormat, teamIds);
  if (!generated.length) {
    return res.status(400).json({ error: 'Current fixture format requires manual match creation' });
  }

  const updated = replaceScrimMatches(guildId, id, generated);
  res.json({
    fixtureFormat: updated.fixtureFormat,
    matches: updated.matches || []
  });
});

app.post('/api/scrims/:id/fixtures/manual', requireAuth, requireGuildAccess, (req, res) => {
  const { guild: guildId } = req.query;
  const { id } = req.params;
  const { teamAId, teamBId, round } = req.body || {};

  const result = createManualScrimMatch(guildId, id, {
    teamAId,
    teamBId,
    round
  });

  if (!result.ok) return res.status(400).json({ error: result.error });

  res.json({
    scrimId: id,
    match: result.match,
    totalMatches: (result.scrim.matches || []).length
  });
});

app.post('/api/scrims/:id/matches/:matchId/report', requireAuth, requireGuildAccess, (req, res) => {
  const { guild: guildId } = req.query;
  const { id, matchId } = req.params;
  const { winnerTeamId, notes } = req.body || {};

  const result = submitScrimMatchResult(guildId, id, matchId, {
    winnerTeamId,
    notes,
    reportedBy: req.session.user.id
  });

  if (!result.ok) return res.status(400).json({ error: result.error });

  res.json({
    scrimId: id,
    match: result.match
  });
});

app.post('/api/scrims/:id/matches/:matchId/review', requireAuth, requireGuildAccess, (req, res) => {
  const { guild: guildId } = req.query;
  const { id, matchId } = req.params;
  const { approved, reason } = req.body || {};

  const result = reviewScrimMatchResult(guildId, id, matchId, {
    approved,
    reason,
    reviewedBy: req.session.user.id
  });

  if (!result.ok) return res.status(400).json({ error: result.error });

  res.json({
    scrimId: id,
    match: result.match
  });
});

app.get('/api/scrims/:id/export', requireAuth, requireGuildAccess, (req, res) => {
  const { guild: guildId } = req.query;
  const { id } = req.params;

  const access = checkFeatureAccess(guildId, 'scrimExport');
  if (!access.allowed) {
    return res.status(403).json({
      error: access.message,
      currentPlan: access.currentPlan,
      requiredPlans: access.requiredPlans
    });
  }

  const scrim = getScrim(guildId, id);
  if (!scrim) return res.status(404).json({ error: 'Scrim not found' });

  const csv = generateScrimCSV(scrim, guildId);
  const filename = `scrim_${scrim.id}_${Date.now()}.csv`;

  logActivity(guildId, 'scrim_exported', {
    scrimId: scrim.id,
    scrimName: scrim.name,
    exportedBy: req.session.user.id,
    exportedByUsername: req.session.user.username,
    source: 'dashboard'
  });

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.send(csv);
});

app.use('/uploads', express.static(path.join(__dirname, '../../data/uploads')));

// Premium: Get guild premium status
app.get('/api/premium/status', requireAuth, requireGuildAccess, (req, res) => {
  const { guild: guildId } = req.query;
  try {
    const status = getPremiumStatus(guildId);
    const effectiveConfig = getEffectiveConfig(status);
    
    // Return status with effective config (respects expiration)
    res.json({ 
      status: {
        ...status,
        config: effectiveConfig,
        // Also include original plan info for reference
        originalPlan: status.plan,
        effectivePlan: status.isActive ? status.plan : PLANS.FREE
      }
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to get premium status' });
  }
});

// Premium: Get current plan info with features
app.get('/api/premium/plan', requireAuth, requireGuildAccess, (req, res) => {
  const { guild: guildId } = req.query;
  try {
    const status = getPremiumStatus(guildId);
    const planConfig = getEffectiveConfig(status);
    const effectivePlan = status.isActive ? status.plan : PLANS.FREE;
    
    res.json({
      plan: effectivePlan,
      originalPlan: status.plan,
      displayName: planConfig.displayName,
      color: planConfig.color,
      isActive: status.isActive,
      expiresAt: status.expiresAt,
      features: planConfig.features || {},
      limits: planConfig.limits || {}
    });
  } catch (err) {
    console.error('Premium plan fetch error:', err);
    res.status(500).json({ error: 'Failed to get plan info' });
  }
});


const upload = multer({ limits: { fileSize: 2 * 1024 * 1024 } }); // 2MB general limit

// Get current customization
app.get('/api/customization', requireAuth, requireGuildAccess, (req, res) => {
  const { guild: guildId } = req.query;
  try {
    const customization = branding.getCustomization(guildId);
    res.json({ customization });
  } catch (err) {
    res.status(500).json({ error: 'Failed to get customization', details: err.message });
  }
});

// Set customization (json fields)
app.post('/api/customization', requireAuth, requireGuildAccess, auditFeatureAccess('customBranding'), (req, res) => {
  const { guild: guildId } = req.query;
  try {
    // Layer 2 & 3: Validate and sanitize customization data based on plan
    const validation = validateCustomizationData(guildId, req.body || {});
    
    if (!validation.valid) {
      return res.status(403).json({ 
        error: 'Customization not allowed on current plan',
        details: validation.errors,
        currentPlan: getPremiumStatus(guildId).plan
      });
    }
    
    // Use sanitized data to ensure premium-only fields are not saved
    const updated = branding.validateAndSetCustomization(guildId, validation.sanitizedData);
    logPremiumEvent(guildId, 'customization_updated', { by: req.session.user.id });
    res.json({ success: true, customization: updated });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Upload image (banner or logo)
app.post('/api/customization/upload', requireAuth, requireGuildAccess, auditFeatureAccess('customBranding'), upload.single('file'), async (req, res) => {
  const { guild: guildId, type } = req.query; // type=banner|logo|emoji
  if (!type || !['banner', 'logo', 'avatar', 'emoji'].includes(type)) return res.status(400).json({ error: 'Invalid type' });
  
  try {
    // Layer 2: API Validation - Check feature access based on upload type
    if (type === 'banner' || type === 'logo' || type === 'avatar') {
      const access = checkFeatureAccess(guildId, 'customBranding');
      if (!access.allowed) {
        return res.status(403).json({ 
          error: access.message,
          currentPlan: access.currentPlan,
          requiredPlans: access.requiredPlans
        });
      }
    }
    
    if (type === 'emoji') {
      const access = checkFeatureAccess(guildId, 'customEmojis');
      if (!access.allowed) {
        return res.status(403).json({ 
          error: access.message,
          currentPlan: access.currentPlan,
          requiredPlans: access.requiredPlans
        });
      }
    }
    if (!req.file) return res.status(400).json({ error: 'Missing file' });
    const mimetype = req.file.mimetype;
    if (!/^(image\/(png|jpeg|webp|gif))$/.test(mimetype)) return res.status(400).json({ error: 'Unsupported file type' });

    // size limits per type
    const max = type === 'emoji' ? 256 * 1024 : (type === 'logo' || type === 'avatar') ? 512 * 1024 : 1024 * 1024;
    if (req.file.size > max) return res.status(400).json({ error: 'File too large for this type' });

    // Save file
    const ext = mime.extension(mimetype) || 'png';
    const dir = path.join(process.cwd(), 'data', 'uploads', guildId);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    const fileName = `${type}.${ext}`;
    const filePath = path.join(dir, fileName);
    fs.writeFileSync(filePath, req.file.buffer);

    // update guild
    const guild = loadGuild(guildId);
    guild.premium = guild.premium || {};
    guild.premium.customization = guild.premium.customization || {};

    const publicPath = `/uploads/${guildId}/${fileName}`;
    if (type === 'banner') guild.premium.customization.bannerUrl = publicPath;
    if (type === 'logo' || type === 'avatar') {
      guild.premium.customization.logoUrl = publicPath;
      guild.premium.customization.avatarUrl = publicPath;
    }
    if (type === 'emoji') {
      guild.premium.customization.emojiUrl = publicPath;
      // store fallback default emoji slot too
      guild.premium.customization.customEmoji = guild.premium.customization.customEmoji || {};
      guild.premium.customization.customEmoji.uploaded = publicPath;
    }

    saveGuild(guildId, guild);
    logPremiumEvent(guildId, 'upload_customization', { type, by: req.session.user.id });
    res.json({ success: true, url: publicPath });
  } catch (err) {
    console.error('Upload error:', err);
    res.status(500).json({ error: 'Upload failed', details: err.message });
  }
});

// Premium: Export analytics (csv or excel)
app.get('/api/premium/export', requireAuth, requireGuildAccess, auditFeatureAccess('csvExport'), (req, res) => {
  const { guild: guildId, type = 'csv', report = 'tournaments' } = req.query;
  try {
    // Get premium status to check features
    const status = getPremiumStatus(guildId);
    const plan = status?.plan || 'free';
    
    console.log(`[Analytics Export] Guild ${guildId} - Plan: ${plan}, Type: ${type}, Report: ${report}`);
    
    // Layer 2: API Validation - Check feature availability based on plan
    if (type === 'csv' || type === 'excel') {
      const access = checkFeatureAccess(guildId, 'csvExport');
      if (!access.allowed) {
        return res.status(403).json({ 
          error: access.message,
          currentPlan: access.currentPlan,
          requiredPlans: access.requiredPlans
        });
      }
    }
    
    // Layer 2: JSON Export requires Elite only
    if (type === 'json') {
      const access = checkFeatureAccess(guildId, 'jsonExport');
      if (!access.allowed) {
        return res.status(403).json({ 
          error: access.message,
          currentPlan: access.currentPlan,
          requiredPlans: access.requiredPlans
        });
      }
    }

    // Generate export data based on type
    if (type === 'csv') {
      const csv = exportAnalyticsCSV(guildId, report);
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename="analytics-${report}-${guildId}-${Date.now()}.csv"`);
      
      // Log export activity
      logActivity(guildId, 'analytics_exported', {
        format: 'csv',
        report,
        exportedBy: req.session.user.id,
        exportedByUsername: req.session.user.username,
        source: 'dashboard'
      });
      
      return res.send(csv);
    }
    
    if (type === 'excel') {
      // Generate Excel-compatible CSV (same format, different extension)
      const csv = exportAnalyticsCSV(guildId, report);
      res.setHeader('Content-Type', 'application/vnd.ms-excel');
      res.setHeader('Content-Disposition', `attachment; filename="analytics-${report}-${guildId}-${Date.now()}.xls"`);
      
      // Log export activity
      logActivity(guildId, 'analytics_exported', {
        format: 'excel',
        report,
        exportedBy: req.session.user.id,
        exportedByUsername: req.session.user.username,
        source: 'dashboard'
      });
      
      return res.send(csv);
    }

    if (type === 'json') {
      const json = exportAnalyticsJSON(guildId);
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Content-Disposition', `attachment; filename="analytics-${guildId}-${Date.now()}.json"`);
      
      // Log export activity
      logActivity(guildId, 'analytics_exported', {
        format: 'json',
        report: 'full',
        exportedBy: req.session.user.id,
        exportedByUsername: req.session.user.username,
        source: 'dashboard'
      });
      
      return res.send(json);
    }
    
    return res.status(400).json({ error: 'Invalid export type. Use csv, excel, or json.' });
  } catch (err) {
    console.error('Export error:', err);
    res.status(500).json({ error: 'Export failed', details: err.message });
  }
});

// Premium: Get analytics report
app.get('/api/analytics/report', requireAuth, requireGuildAccess, (req, res) => {
  const { guild: guildId, period = '7d' } = req.query;
  try {
    const report = getAnalyticsReport(guildId, period);
    res.json(report);
  } catch (err) {
    console.error('Analytics report error:', err);
    res.status(500).json({ error: 'Failed to generate analytics report' });
  }
});

// Premium: Advanced report (Pro/Elite)
app.get('/api/analytics/advanced', requireAuth, requireGuildAccess, (req, res) => {
  const { guild: guildId } = req.query;
  try {
    const report = getAdvancedReport(guildId);
    res.json(report);
  } catch (err) {
    console.error('Advanced report error:', err);
    res.status(500).json({ error: 'Failed to generate advanced report' });
  }
});

// Archives: list and archive a tournament
app.get('/api/archives', requireAuth, requireGuildAccess, auditFeatureAccess('tournamentHistory'), (req, res) => {
  const { guild: guildId } = req.query;
  try {
    // Layer 2: API Validation - Tournament history is a Starter+ feature
    const access = checkFeatureAccess(guildId, 'tournamentHistory');
    if (!access.allowed) {
      return res.status(403).json({ 
        error: access.message,
        currentPlan: access.currentPlan,
        requiredPlans: access.requiredPlans
      });
    }

    const archives = getArchivedTournaments(guildId);
    res.json(archives);
  } catch (err) {
    res.status(500).json({ error: 'Failed to get archives' });
  }
});

app.post('/api/tournaments/:id/archive', requireAuth, requireGuildAccess, (req, res) => {
  const { guild: guildId } = req.query;
  const { id } = req.params;
  try {
    // Tournament history is a Starter+ feature
    if (!hasFeature(guildId, 'tournamentHistory')) {
      return res.status(403).json({ error: 'Tournament archiving requires Starter or higher plan' });
    }

    const success = archiveTournament(guildId, id);
    if (success) {
      logPremiumEvent(guildId, 'tournament_archived', { id });
    }
    res.json({ success });
  } catch (err) {
    res.status(500).json({ error: 'Archive failed' });
  }
});

app.get('/api/tournaments/:id', requireAuth, requireGuildAccess, async (req, res) => {
  const { guild: guildId } = req.query;
  const { id } = req.params;
  const t = getTournament(guildId, id);
  if (!t) return res.status(404).json({ error: "Tournament not found" });

  // Enrich trigger info with display name when possible
  try {
    const client = app.get('discordClient');
    const last = t.lastTriggeredBy;
    if (last && last.id && client) {
      const guild = client.guilds.cache.get(guildId);
      if (guild) {
        try {
          const member = await guild.members.fetch(last.id).catch(() => null);
          if (member) {
            t.lastTriggeredBy.displayName = member.user.username || `${member.user.tag}`;
          }
        } catch (e) {
          // ignore failures
        }
      }
    }
  } catch (err) {
    console.error('Failed to enrich trigger info:', err);
  }

  res.json(t);
});

// Export tournament registrations (CSV or Excel)
app.get('/api/tournaments/:id/export', requireAuth, requireGuildAccess, async (req, res) => {
  const { guild: guildId } = req.query;
  const { id } = req.params;
  const format = req.query.format || 'csv'; // 'csv' or 'excel'

  try {
    const t = getTournament(guildId, id);
    if (!t) {
      return res.status(404).json({ error: "Tournament not found" });
    }

    // Validate export request (security check)
    const validation = validateExportRequest(t, guildId);
    if (!validation.valid) {
      return res.status(403).json({ error: validation.error });
    }

    // Generate export content
    let exportContent;
    let contentType;
    let filename;

    if (format === 'excel') {
      exportContent = generateTournamentExcel(t, guildId);
      contentType = 'text/csv; charset=utf-8';
      filename = generateExportFilename(t, 'excel');
    } else {
      exportContent = generateTournamentCSV(t, guildId);
      contentType = 'text/csv; charset=utf-8';
      filename = generateExportFilename(t, 'csv');
    }

    // Log export activity
    try {
      const stats = getExportStats(t);
      analyticsUtil.recordEvent(guildId, "tournament_exported", { 
        tournamentId: t.id, 
        format,
        playerCount: stats.playerCount,
        source: 'dashboard'
      });
    } catch (err) {
      console.error("Failed to log export activity:", err);
    }

    // Set headers for file download
    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Cache-Control', 'no-cache');
    
    // Send the file
    res.send(exportContent);

  } catch (err) {
    console.error("Export failed:", err);
    res.status(500).json({ error: "Export failed", message: err.message });
  }
});

app.post('/api/tournaments', requireAuth, requireGuildAccess, async (req, res) => {
  const { guild: guildId } = req.query;

  // Check tournament creation limit
  try {
    const { checkLimitGate } = await import('../premium/featureGates.js');
    const limitCheck = checkLimitGate(guildId, 'maxActiveTournaments');
    if (!limitCheck.allowed) {
      return res.status(400).json({ error: limitCheck.message });
    }
  } catch (err) {
    console.error('Limit check error:', err);
  }

  // Layer 2 & 3: Validate and sanitize tournament data
  const validation = validateTournamentData(guildId, req.body);
  if (!validation.valid) {
    return res.status(403).json({ 
      error: 'Tournament configuration not allowed on current plan',
      details: validation.errors,
      currentPlan: validation.plan
    });
  }
  
  // Use sanitized data to create tournament
  const t = createTournament(guildId, validation.sanitizedData);
  if (!t) return res.status(400).json({ error: "Tournament already exists or invalid data" });
  
  // Log activity
  logActivity(guildId, 'tournament_created', {
    tournamentId: t.id,
    tournamentName: t.name,
    createdBy: req.session.user.id,
    createdByUsername: req.session.user.username,
    source: 'dashboard'
  });
  
  res.json(t);
});

app.patch('/api/tournaments/:id', requireAuth, requireGuildAccess, async (req, res) => {
  const { guild: guildId } = req.query;
  const { id } = req.params;
  const existing = getTournament(guildId, id);
  
  if (!existing) {
    return res.status(404).json({ error: "Tournament not found" });
  }

  // Layer 2 & 3: Validate and sanitize tournament update data
  const validation = validateTournamentData(guildId, req.body);
  if (!validation.valid) {
    return res.status(403).json({ 
      error: 'Tournament configuration not allowed on current plan',
      details: validation.errors,
      currentPlan: validation.plan
    });
  }

  // Handle automation scheduling quota and premium gates
  try {
    const sanitizedData = validation.sanitizedData;
    if (sanitizedData?.automation) {
      const { automation } = sanitizedData;

      // If attempting to set a startAt where none existed, check scheduled limits
      if (automation.startAt && !(existing?.automation?.startAt)) {
        const { checkLimitGate } = await import('../premium/featureGates.js');
        const limitCheck = checkLimitGate(guildId, 'maxScheduledTournaments');
        if (!limitCheck.allowed) {
          return res.status(400).json({ error: limitCheck.message });
        }
      }
    }
  } catch (err) {
    console.error('Validation error:', err);
  }

  // Track changed fields for activity log
  const changedFields = [];
  const sanitizedBody = validation.sanitizedData;
  if (sanitizedBody.name && sanitizedBody.name !== existing.name) changedFields.push('name');
  if (sanitizedBody.description !== undefined && sanitizedBody.description !== existing.description) changedFields.push('description');
  if (sanitizedBody.maxSlots !== undefined && sanitizedBody.maxSlots !== existing.maxSlots) changedFields.push('maxSlots');
  if (sanitizedBody.prize !== undefined && sanitizedBody.prize !== existing.prize) changedFields.push('prize');
  if (sanitizedBody.bannerUrl !== undefined && sanitizedBody.bannerUrl !== existing.bannerUrl) changedFields.push('bannerUrl');
  if (sanitizedBody.rules !== undefined) changedFields.push('rules');
  if (sanitizedBody.groups !== undefined && sanitizedBody.groups !== existing.groups) changedFields.push('groups');
  if (sanitizedBody.publicListing !== undefined && sanitizedBody.publicListing !== existing.publicListing) changedFields.push('publicListing');
  if (sanitizedBody.automation) changedFields.push('automation');
  if (sanitizedBody.lifecycle && sanitizedBody.lifecycle !== existing.lifecycle) changedFields.push('lifecycle');

  const t = updateTournament(guildId, id, sanitizedBody);
  if (!t) return res.status(404).json({ error: "Tournament not found" });

  // Adjust scheduled usage tracking when startAt is added/removed by dashboard
  try {
    const prev = existing?.automation?.startAt;
    const nowVal = t?.automation?.startAt;
    if (!prev && nowVal) {
      // Don't use incrementUsage - it's incorrect. scheduledCount is calculated from real data now
    }
    if (prev && !nowVal) {
      // Don't use incrementUsage - it's incorrect. scheduledCount is calculated from real data now
    }
  } catch (err) {
    console.error('Failed to update scheduledCount usage:', err);
  }

  // Log activity for significant changes
  if (changedFields.length > 0) {
    logActivity(guildId, 'tournament_edited', {
      tournamentId: t.id,
      tournamentName: t.name,
      fields: changedFields.join(', '),
      editedBy: req.session.user.id,
      editedByUsername: req.session.user.username,
      source: 'dashboard'
    });
  }

  if (existing.lifecycle !== "started" && t.lifecycle === "started" && t.channelId) {
    try {
      const client = app.get('discordClient');
      const guild = client?.guilds.cache.get(guildId) || await client?.guilds.fetch(guildId);
      if (!guild) throw new Error("Discord guild is unavailable.");
      if (t.infoMessageId) {
        await updateTournamentInfo(guild, t.channelId, t.infoMessageId, t);
      }
      await sendTournamentAnnouncement(
        guild,
        t.channelId,
        `🎮 **The tournament has officially started!**\n\nGood luck to all ${getTournamentRegisteredPlayerCount(t)} participants!`,
        "success",
        "none",
      );
      await publishTournamentSlotTables(guild, t);
    } catch (startAnnouncementError) {
      console.error("Failed to publish tournament start slot table from dashboard:", startAnnouncementError);
    }
  }

  res.json(t);
});

app.delete('/api/tournaments/:id', requireAuth, requireGuildAccess, (req, res) => {
  const { guild: guildId } = req.query;
  const { id } = req.params;
  
  // Get tournament info before deleting for activity log
  const tournament = getTournament(guildId, id);
  
  const success = deleteTournament(guildId, id);
  
  if (success && tournament) {
    // Log deletion activity
    logActivity(guildId, 'tournament_deleted', {
      tournamentId: id,
      tournamentName: tournament.name,
      lifecycle: tournament.lifecycle,
      playerCount: getTournamentRegisteredPlayerCount(tournament),
      deletedBy: req.session.user.id,
      deletedByUsername: req.session.user.username,
      source: 'dashboard'
    });
  }
  
  res.json({ success });
});

/**
 * Automations API (Premium/Admin only)
 */
app.get('/api/automations', requireAuth, requireGuildAccess, (req, res) => {
  const { guild: guildId } = req.query;
  try {
    const guild = loadGuild(guildId);
    const automations = guild.automations || [];
    // Also include tournament automations
    const tournaments = getTournaments(guildId).filter(t => t?.automation && (t.automation.enabled || t.automation.startAt));
    const tournamentAutomations = tournaments.map(t => ({
      id: `tournament_${t.id}`,
      name: `Tournament: ${t.name}`,
      trigger: t.automation.startAt ? 'scheduled' : 'manual',
      action: 'start_tournament',
      tournamentId: t.id,
      active: t.automation.enabled,
      config: t.automation
    }));
    res.json([...automations, ...tournamentAutomations]);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch automations' });
  }
});

// Create new automation
app.post('/api/automations', requireAuth, requireGuildAccess, async (req, res) => {
  const { guild: guildId } = req.query;
  const { name, trigger, action, config } = req.body;
  
  try {
    // Check premium access
    const status = getPremiumStatus(guildId);
    const plan = status?.plan || 'free';
    
    console.log(`[Automation Create] Guild ${guildId} - Plan: ${plan}`);
    
    if (!plan || plan === 'free') {
      return res.status(403).json({ error: 'Automations require a Premium plan', currentPlan: plan });
    }
    
    const guild = loadGuild(guildId);
    if (!guild.automations) guild.automations = [];
    
    const newAutomation = {
      id: `auto_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      name: name || 'New Automation',
      trigger: trigger || 'manual',
      action: action || 'notify',
      config: config || {},
      active: true,
      createdAt: Date.now(),
      createdBy: req.session.user.id
    };
    
    guild.automations.push(newAutomation);
    saveGuild(guildId, guild);
    
    res.json({ success: true, automation: newAutomation });
  } catch (err) {
    console.error('Create automation error:', err);
    res.status(500).json({ error: 'Failed to create automation' });
  }
});

app.post('/api/automations/:id/cancel', requireAuth, requireGuildAccess, async (req, res) => {
  const { guild: guildId } = req.query;
  const { id } = req.params;
  try {
    const t = getTournament(guildId, id);
    if (!t) return res.status(404).json({ error: 'Tournament not found' });

    // Premium gate
    const { checkAutomationGate } = await import('../premium/featureGates.js');
    const gate = checkAutomationGate(guildId, 'autoStartTournaments');
    if (!gate.allowed) return res.status(403).json({ error: gate.message });

    // Clear schedule and disable automation
    const hadStart = !!t.automation?.startAt;
    t.automation.startAt = null;
    t.automation.enabled = false;

    const updated = updateTournament(guildId, id, { automation: t.automation });

    // decrement scheduledCount if applicable
    if (hadStart) {
      try { const { incrementUsage } = await import('../premium/premiumUtils.js'); incrementUsage(guildId, 'scheduledCount', -1); } catch (e) { console.error('Failed to decrement scheduledCount', e); }
    }

    // Log
    try { logPremiumEvent(guildId, 'automation_cancelled', { id, by: req.session.user.id }); } catch (e) {}

    res.json(updated);
  } catch (err) {
    console.error('Cancel automation error:', err);
    res.status(500).json({ error: 'Cancel failed' });
  }
});

app.post('/api/automations/:id/trigger', requireAuth, requireGuildAccess, async (req, res) => {
  const { guild: guildId } = req.query;
  const { id } = req.params;
  const { action } = req.body; // 'start' | 'end'

  try {
    const t = getTournament(guildId, id);
    if (!t) return res.status(404).json({ error: 'Tournament not found' });

    // Premium gate
    const { checkAutomationGate } = await import('../premium/featureGates.js');
    const gate = checkAutomationGate(guildId, 'autoStartTournaments');
    if (!gate.allowed) return res.status(403).json({ error: gate.message });

    // use scheduler to trigger safely
    const sched = await import('../utils/tournamentScheduler.js');
    const client = app.get('discordClient');

    let ok = false;
    if (action === 'start') {
      ok = await sched.default._tryStart(guildId, t, client, 'manual_admin', req.session.user.id);
    } else if (action === 'end') {
      ok = await sched.default._tryEnd(guildId, t, client, 'manual_admin', req.session.user.id);
    } else {
      return res.status(400).json({ error: 'Invalid action' });
    }

    if (!ok) return res.status(400).json({ error: 'Action did not complete (state may not allow transition)' });

    // Log
    try { logPremiumEvent(guildId, 'automation_triggered', { id, action, by: req.session.user.id }); } catch (e) {}

    // Return fresh tournament
    const updated = getTournament(guildId, id);
    res.json(updated);
  } catch (err) {
    console.error('Trigger automation error:', err);
    res.status(500).json({ error: 'Trigger failed' });
  }
});

app.get('/api/leaderboard', requireAuth, requireGuildAccess, (req, res) => {
  const { guild: guildId } = req.query;
  const points = getPointsLeaderboard(guildId);
  const leaderboard = Object.entries(points)
    .map(([userId, points]) => ({ userId, points }))
    .sort((a, b) => b.points - a.points);
  res.json(leaderboard);
});

app.patch('/api/points/:userId', requireAuth, requireGuildAccess, (req, res) => {
  const { guild: guildId } = req.query;
  const { userId } = req.params;
  const { points } = req.body;
  setUserPoints(guildId, userId, points);
  res.json({ success: true });
});

app.post('/api/tournaments/:id/players', requireAuth, requireGuildAccess, async (req, res) => {
  const { guild: guildId } = req.query;
  const { id } = req.params;
  const { userId } = req.body;
  
  const tournament = getTournament(guildId, id);
  if (!tournament) {
    return res.status(404).json({ error: "Tournament not found" });
  }

  if (getTournamentMode(tournament) !== "solo") {
    return res.status(400).json({ error: "Duo and Squad registrations must use the tournament join form so teammate slots can be reserved." });
  }

  try {
    const { checkLimitGate } = await import('../premium/featureGates.js');
    const playerLimitCheck = checkLimitGate(guildId, 'maxPlayersPerTournament', getTournamentRegisteredPlayerCount(tournament));
    if (!playerLimitCheck.allowed) {
      return res.status(403).json({ error: playerLimitCheck.message || 'Player limit reached for this tournament' });
    }
  } catch (err) {
    console.error('Player limit check error:', err);
  }
  
  const success = addPlayerToTournament(guildId, id, userId);
  if (!success) return res.status(400).json({ error: "Failed to add player (full or already exists)" });
  
  res.json(getTournament(guildId, id));
});

// Public listings (Pro/Elite only) - returns tournaments with publicListing=true for a guild
app.get('/api/public/listings', auditFeatureAccess('publicListings'), (req, res) => {
  const { guild: guildId } = req.query;
  try {
    // Layer 2: API Validation - Require Pro+ for public listings
    const access = checkFeatureAccess(guildId, 'publicListings');
    if (!access.allowed) {
      return res.status(403).json({ 
        error: access.message,
        currentPlan: access.currentPlan,
        requiredPlans: access.requiredPlans
      });
    }

    const tournaments = getTournaments(guildId).filter(t => t.publicListing === true && !t.archived);
    res.json(tournaments);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch public listings' });
  }
});

app.delete('/api/tournaments/:id/players/:userId', requireAuth, requireGuildAccess, (req, res) => {
  const { guild: guildId } = req.query;
  const { id, userId } = req.params;
  
  const tournament = getTournament(guildId, id);
  if (!tournament) {
    return res.status(404).json({ error: "Tournament not found" });
  }
  
  const success = removePlayerFromTournament(guildId, id, userId);
  if (!success) return res.status(400).json({ error: "Failed to remove player" });
  
  res.json(getTournament(guildId, id));
});

// Share tournament password with channel and players (admin action)
app.post('/api/tournaments/:id/share-pass', requireAuth, requireGuildAccess, async (req, res) => {
  const { guild: guildId } = req.query;
  const { id } = req.params;
  const t = getTournament(guildId, id);
  if (!t) return res.status(404).json({ error: 'Tournament not found' });

  if (!t.pass) return res.status(400).json({ error: 'No password set for this tournament' });

  try {
    const client = app.get('discordClient');
    // Announce in tournament channel if available
    if (t.channelId) {
      await sendTournamentAnnouncement(client.guilds.cache.get(guildId), t.channelId, `🔐 **Tournament Password for ${t.name}:**\n\n**Password:** \`${t.pass}\``, 'info');
    }

    // Attempt DMs
    if (t.players && t.players.length) {
      for (const p of t.players) {
        try {
          const userId = typeof p === 'string' ? p : (p && p.userId) ? p.userId : null;
          if (!userId) continue;
          const user = await client.users.fetch(userId);
          if (user) {
            await user.send({ content: `🔐 **Password for ${t.name}:** \`${t.pass}\`\nJoin the tournament channel: ${t.channelId ? `<#${t.channelId}>` : 'N/A'}` });
          }
        } catch (err) {
          // ignore errors (no DM permission etc.)
        }
      }
    }

    res.json({ success: true });
  } catch (err) {
    console.error('Share password error:', err);
    res.status(500).json({ error: 'Failed to share password' });
  }
});

/* -------------------- */
/* WEBHOOKS            */
/* -------------------- */

// Get all webhooks for guild
app.get('/api/webhooks', requireAuth, requireGuildAccess, auditFeatureAccess('webhookIntegrations'), (req, res) => {
  const { guild: guildId } = req.query;

  // Layer 2: API Validation - Check feature access
  const access = checkFeatureAccess(guildId, 'webhookIntegrations');
  if (!access.allowed) {
    return res.json({ webhooks: [], stats: {}, hasFeature: false, error: access.message });
  }

  try {
    const webhooks = getWebhooks(guildId);
    const stats = getWebhookStats(guildId);

    res.json({ webhooks, stats, hasFeature: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch webhooks' });
  }
});

// Create a new webhook
app.post('/api/webhooks', requireAuth, requireGuildAccess, auditFeatureAccess('webhookIntegrations'), (req, res) => {
  const { guild: guildId } = req.query;
  const { url, events } = req.body;

  // Layer 2: API Validation - Check feature access
  const access = checkFeatureAccess(guildId, 'webhookIntegrations');
  if (!access.allowed) {
    return res.status(403).json({ 
      error: access.message,
      currentPlan: access.currentPlan,
      requiredPlans: access.requiredPlans
    });
  }

  if (!url || !events) {
    return res.status(400).json({ error: 'URL and events are required' });
  }

  // Validate HTTPS
  try {
    const urlObj = new URL(url);
    if (!url.startsWith('https://')) {
      return res.status(400).json({ error: 'Webhook URL must use HTTPS' });
    }
  } catch {
    return res.status(400).json({ error: 'Invalid webhook URL format' });
  }

  // Parse events
  const eventList = Array.isArray(events) ? events : events.split(',').map(e => e.trim()).filter(e => e);
  if (eventList.length === 0) {
    return res.status(400).json({ error: 'At least one event is required' });
  }

  try {
    const webhook = addWebhook(guildId, url, eventList);
    logPremiumEvent(guildId, 'webhook_created', { webhookId: webhook.id });
    res.status(201).json(webhook);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get specific webhook
app.get('/api/webhooks/:webhookId', requireAuth, requireGuildAccess, (req, res) => {
  const { guild: guildId } = req.query;
  const { webhookId } = req.params;

  if (!hasFeature(guildId, 'webhookIntegrations')) {
    return res.status(403).json({ error: 'Webhooks require Pro or Elite plan' });
  }

  try {
    const webhooks = getWebhooks(guildId);
    const webhook = webhooks.find(w => w.id === webhookId);

    if (!webhook) {
      return res.status(404).json({ error: 'Webhook not found' });
    }

    res.json(webhook);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch webhook' });
  }
});

// Update a webhook
app.patch('/api/webhooks/:webhookId', requireAuth, requireGuildAccess, (req, res) => {
  const { guild: guildId } = req.query;
  const { webhookId } = req.params;
  const { url, events, enabled } = req.body;

  if (!hasFeature(guildId, 'webhookIntegrations')) {
    return res.status(403).json({ error: 'Webhooks require Pro or Elite plan' });
  }

  const updates = {};

  if (url !== undefined) {
    try {
      new URL(url);
      if (!url.startsWith('https://')) {
        return res.status(400).json({ error: 'Webhook URL must use HTTPS' });
      }
      updates.url = url;
    } catch {
      return res.status(400).json({ error: 'Invalid webhook URL format' });
    }
  }

  if (events !== undefined) {
    const eventList = Array.isArray(events) ? events : events.split(',').map(e => e.trim()).filter(e => e);
    if (eventList.length === 0) {
      return res.status(400).json({ error: 'At least one event is required' });
    }
    updates.events = eventList;
  }

  if (enabled !== undefined) {
    updates.enabled = Boolean(enabled);
  }

  if (Object.keys(updates).length === 0) {
    return res.status(400).json({ error: 'No fields to update' });
  }

  try {
    const webhook = updateWebhook(guildId, webhookId, updates);
    logPremiumEvent(guildId, 'webhook_updated', { webhookId });
    res.json(webhook);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Delete a webhook
app.delete('/api/webhooks/:webhookId', requireAuth, requireGuildAccess, (req, res) => {
  const { guild: guildId } = req.query;
  const { webhookId } = req.params;

  if (!hasFeature(guildId, 'webhookIntegrations')) {
    return res.status(403).json({ error: 'Webhooks require Pro or Elite plan' });
  }

  try {
    const removed = removeWebhook(guildId, webhookId);

    if (!removed) {
      return res.status(404).json({ error: 'Webhook not found' });
    }

    logPremiumEvent(guildId, 'webhook_deleted', { webhookId });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Test a webhook
app.post('/api/webhooks/:webhookId/test', requireAuth, requireGuildAccess, async (req, res) => {
  const { guild: guildId } = req.query;
  const { webhookId } = req.params;

  if (!hasFeature(guildId, 'webhookIntegrations')) {
    return res.status(403).json({ error: 'Webhooks require Pro or Elite plan' });
  }

  try {
    const result = await testWebhook(guildId, webhookId);
    logPremiumEvent(guildId, 'webhook_tested', { webhookId, success: result.success });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get webhook logs
app.get('/api/webhooks/:webhookId/logs', requireAuth, requireGuildAccess, (req, res) => {
  const { guild: guildId } = req.query;
  const { webhookId } = req.params;
  const limit = Math.min(parseInt(req.query.limit || '20'), 100);

  if (!hasFeature(guildId, 'webhookIntegrations')) {
    return res.status(403).json({ error: 'Webhooks require Pro or Elite plan' });
  }

  try {
    const logs = getWebhookLogs(guildId, webhookId, limit);
    res.json({ logs, total: logs.length });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch logs' });
  }
});

// Clear webhook logs
app.post('/api/webhooks/:webhookId/logs/clear', requireAuth, requireGuildAccess, (req, res) => {
  const { guild: guildId } = req.query;
  const { webhookId } = req.params;

  if (!hasFeature(guildId, 'webhookIntegrations')) {
    return res.status(403).json({ error: 'Webhooks require Pro or Elite plan' });
  }

  try {
    const cleared = clearWebhookLogs(guildId, webhookId);
    logPremiumEvent(guildId, 'webhook_logs_cleared', { webhookId, count: cleared });
    res.json({ success: true, cleared });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/* -------------------- */
/* ONBOARDING          */
/* -------------------- */
app.get('/api/onboarding', requireAuth, requireGuildAccess, (req, res) => {
  const { guild: guildId } = req.query;
  try {
    const status = getOnboardingStatus(guildId);
    const shouldShow = shouldShowOnboarding(guildId);
    res.json({ status, shouldShow });
  } catch (err) {
    res.status(500).json({ error: 'Failed to get onboarding status' });
  }
});

app.post('/api/onboarding/step', requireAuth, requireGuildAccess, (req, res) => {
  const { guild: guildId } = req.query;
  const { step } = req.body;
  
  if (!step) {
    return res.status(400).json({ error: 'Step is required' });
  }

  try {
    completeOnboardingStep(guildId, step);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to complete step' });
  }
});

app.post('/api/onboarding/dismiss', requireAuth, requireGuildAccess, (req, res) => {
  const { guild: guildId } = req.query;
  
  try {
    dismissOnboarding(guildId);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to dismiss onboarding' });
  }
});

/* -------------------- */
/* ACTIVITY LOG        */
/* -------------------- */
app.get('/api/activity', requireAuth, requireGuildAccess, (req, res) => {
  const { guild: guildId } = req.query;
  const limit = Math.min(parseInt(req.query.limit || '50'), 100);
  
  try {
    // Activity log is available for all users (basic feature)
    // Premium users get longer history retention
    const premiumStatus = getPremiumStatus(guildId);
    const config = getEffectiveConfig(premiumStatus);
    
    // Free users get last 10 activities, premium users get more
    const maxLimit = config.limits?.activityLogHistory || 10;
    const effectiveLimit = Math.min(limit, maxLimit);
    
    const log = getActivityLog(guildId, effectiveLimit);
    res.json({ 
      log, 
      total: log.length,
      limit: effectiveLimit,
      isPremium: premiumStatus.isPremium
    });
  } catch (err) {
    console.error('Activity log error:', err);
    // Return empty log instead of error to avoid breaking UI
    res.json({ log: [], total: 0 });
  }
});

app.delete('/api/activity', requireAuth, requireGuildAccess, (req, res) => {
  const { guild: guildId } = req.query;
  
  try {
    // Allow all users to clear their activity log
    
    clearActivityLog(guildId);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to clear activity log' });
  }
});

/* -------------------- */
/* UNIFIED ANALYTICS   */
/* -------------------- */
app.get('/api/dashboard/overview', requireAuth, requireGuildAccess, async (req, res) => {
  const { guild: guildId } = req.query;
  
  try {
    const guildData = loadGuild(guildId);
    const tournaments = Object.values(guildData.tournaments || {});
    
    // Calculate metrics
    const totalTournaments = tournaments.length;
    const activeTournaments = tournaments.filter(t => t.lifecycle === 'open' || t.lifecycle === 'started').length;
    const completedTournaments = tournaments.filter(t => t.lifecycle === 'ended').length;
    
    // Get unique players across all tournaments
    const allPlayers = new Set();
    tournaments.forEach(t => {
      (t.players || []).forEach(p => {
        const userId = typeof p === 'string' ? p : p?.userId;
        if (userId) allPlayers.add(userId);
      });
    });
    
    const totalPlayers = allPlayers.size;
    
    // Get verified users count (best effort)
    let verifiedUsersCount = 0;
    try {
      verifiedUsersCount = getVerifiedUsersCount();
    } catch (e) {
      console.error('Failed to get verified users count:', e);
    }
    
    // Get recent activity
    const recentActivity = getActivityLog(guildId, 10);
    
    // Get premium status and usage
    const premiumStatus = getPremiumStatus(guildId);
    const effectiveConfig = getEffectiveConfig(premiumStatus);
    
    // Determine the actual plan to display
    const displayPlan = premiumStatus.plan || 'free';
    
    // Import and calculate real-time usage from actual tournament data
    const { calculateRealTimeUsage } = await import('../premium/premiumUtils.js');
    const realTimeUsage = calculateRealTimeUsage(guildId);
    
    res.json({
      metrics: {
        totalTournaments,
        activeTournaments,
        completedTournaments,
        totalPlayers,
        verifiedUsers: verifiedUsersCount
      },
      recentActivity,
      premium: {
        plan: displayPlan,
        isActive: premiumStatus.isActive,
        isPremium: premiumStatus.isPremium,
        expiresAt: premiumStatus.expiresAt,
        limits: effectiveConfig.limits || {},
        usage: realTimeUsage
      },
      analytics: {
        totalTournaments,
        activeTournaments,
        completedTournaments,
        totalPlayers: allPlayers.size,
        avgPlayersPerTournament: totalTournaments > 0 ? Math.round(allPlayers.size / totalTournaments) : 0,
        lifecycleBreakdown: {
          open: tournaments.filter(t => t.lifecycle === 'open').length,
          started: tournaments.filter(t => t.lifecycle === 'started').length,
          ended: tournaments.filter(t => t.lifecycle === 'ended').length
        }
      }
    });
  } catch (err) {
    console.error('Dashboard overview error:', err);
    res.status(500).json({ error: 'Failed to get dashboard overview' });
  }
});

/* -------------------- */
/* TOURNAMENT CONTROL  */
/* -------------------- */
app.get('/api/tournaments/:id/players', requireAuth, requireGuildAccess, async (req, res) => {
  const { guild: guildId } = req.query;
  const { id } = req.params;
  const client = app.get('discordClient');
  
  try {
    const tournament = getTournament(guildId, id);
    if (!tournament) {
      return res.status(404).json({ error: 'Tournament not found' });
    }
    
    const guild = client?.guilds.cache.get(guildId);
    const enrichedPlayers = [];
    
    for (const player of tournament.players || []) {
      const userId = typeof player === 'string' ? player : player?.userId;
      if (!userId) continue;
      
      let username = userId;
      let avatar = null;
      let joinedAt = typeof player === 'object' ? player.joinedAt : null;
      
      // Try to fetch user info
      if (guild) {
        try {
          const member = await guild.members.fetch(userId).catch(() => null);
          if (member) {
            username = member.user.username || member.user.tag;
            avatar = member.user.displayAvatarURL({ size: 64 });
          }
        } catch (e) {
          // Ignore
        }
      }
      
      enrichedPlayers.push({
        userId,
        username,
        avatar,
        joinedAt: joinedAt || tournament.createdAt
      });
    }
    
    res.json({ players: enrichedPlayers, total: enrichedPlayers.length });
  } catch (err) {
    console.error('Failed to get tournament players:', err);
    res.status(500).json({ error: 'Failed to get players' });
  }
});

app.delete('/api/tournaments/:id/players/:playerId', requireAuth, requireGuildAccess, (req, res) => {
  const { guild: guildId } = req.query;
  const { id, playerId } = req.params;
  
  try {
    const success = removePlayerFromTournament(guildId, id, playerId);
    
    if (success) {
      // Log activity
      const tournament = getTournament(guildId, id);
      logActivity(guildId, 'player_removed', {
        tournamentId: id,
        tournamentName: tournament?.name || id,
        userId: playerId,
        removedBy: req.session.user.id
      });
    }
    
    res.json({ success });
  } catch (err) {
    res.status(500).json({ error: 'Failed to remove player' });
  }
});

/* -------------------- */
/* VERIFICATION        */
/* -------------------- */
app.get('/verify', (req, res) => {
  const { token, userId } = req.query;
  const data = getTokenData(token);

  if (!data || data.userId !== userId) {
    return res.status(400).send("Invalid token");
  }

  const state = crypto.randomUUID();
  stateMap.set(state, { token, userId, createdAt: Date.now() });

  const url =
    `https://discord.com/api/oauth2/authorize` +
    `?client_id=${CLIENT_ID}` +
    `&redirect_uri=${encodeURIComponent(VERIFY_REDIRECT_URI)}` +
    `&response_type=code` +
    `&scope=identify` +
    `&state=${state}`;

  res.redirect(url);
});

app.get('/verify/callback', async (req, res) => {
  const { code, state } = req.query;
  const stored = stateMap.get(state);

  if (!stored) return res.status(400).send("Session expired");
  stateMap.delete(state);

  try {
    const tokenRes = await axios.post(
      'https://discord.com/api/v10/oauth2/token',
      new URLSearchParams({
        client_id: CLIENT_ID,
        client_secret: CLIENT_SECRET,
        grant_type: 'authorization_code',
        code,
        redirect_uri: VERIFY_REDIRECT_URI
      }),
      { headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }
    );

    const userRes = await axios.get(
      'https://discord.com/api/v10/users/@me',
      { headers: { Authorization: `Bearer ${tokenRes.data.access_token}` } }
    );

    if (userRes.data.id !== stored.userId) {
      return res.status(403).send("User mismatch");
    }

    // capture token data (contains optional guildId) before consuming
    const tokenData = getTokenData(stored.token);
    validateAndConsumeToken(stored.token, userRes.data.id);
    markUserVerified(userRes.data.id, userRes.data.username);

    // Log verification event to guild premium logs when guildId available
    try {
      if (tokenData?.guildId) {
        logPremiumEvent(tokenData.guildId, 'verification', {
          userId: userRes.data.id,
          username: userRes.data.username
        });

        // Also update analytics time-series store (non-blocking)
        try {
          analyticsUtil.recordEvent(tokenData.guildId, 'verification', { userId: userRes.data.id });
        } catch (err) {
          console.error('Failed to record verification analytics:', err);
        }
      }
    } catch (e) {
      console.error('Failed to log verification event:', e);
    }
    res.send(`
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Verification Successful</title>

  <style>
    :root {
      --bg: #0b0f1a;
      --card: #111827;
      --accent: #22c55e;
      --text: #e5e7eb;
      --muted: #9ca3af;
    }

    * {
      box-sizing: border-box;
      font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    }

    body {
      margin: 0;
      min-height: 100vh;
      background: radial-gradient(circle at top, #1f2937, var(--bg));
      display: flex;
      align-items: center;
      justify-content: center;
      color: var(--text);
    }

    .card {
      width: 100%;
      max-width: 420px;
      background: var(--card);
      border-radius: 16px;
      padding: 28px;
      text-align: center;
      box-shadow: 0 25px 50px rgba(0, 0, 0, 0.6);
      animation: fadeIn 0.6s ease-out;
    }

    .icon {
      font-size: 56px;
      margin-bottom: 12px;
    }

    h1 {
      margin: 0;
      font-size: 1.6rem;
      color: var(--accent);
    }

    p {
      margin: 12px 0 0;
      color: var(--muted);
      font-size: 0.95rem;
      line-height: 1.5;
    }

    .note {
      margin-top: 18px;
      font-size: 0.85rem;
      opacity: 0.7;
    }

    .beta {
      display: inline-block;
      margin-top: 14px;
      padding: 6px 12px;
      border-radius: 999px;
      background: rgba(245, 158, 11, 0.15);
      color: #fbbf24;
      font-size: 0.8rem;
      font-weight: 600;
    }

    @keyframes fadeIn {
      from {
        opacity: 0;
        transform: translateY(10px);
      }
      to {
        opacity: 1;
        transform: translateY(0);
      }
    }
  </style>
</head>

<body>
  <div class="card">
    <div class="icon">✅</div>

    <h1>Verification Successful</h1>

    <p>
      Your Discord account has been successfully verified.
      You may now return to Discord and continue using the bot.
    </p>

    <div class="beta">🧪 Beta • Features may change</div>

    <div class="note">
      You can safely close this window.
    </div>
  </div>
</body>
</html>
`);
  } catch (err) {
    console.error("Verify error:", err.response?.data || err.message);
    res.status(500).send("Verification failed");
  }
});

/* -------------------- */
/* TOP.GG WEBHOOK      */
/* -------------------- */
const handleTopggVoteWebhook = async (req, res) => {
  const webhookSecret = process.env.TOPGG_WEBHOOK_AUTH;
  const providedAuth = getTopggAuthFromHeaders(req.headers);

  // If a webhook secret is configured, enforce it. If not configured, accept requests.
  if (webhookSecret && (!providedAuth || providedAuth !== webhookSecret)) {
    return res.status(401).json({ error: 'Unauthorized webhook request' });
  }

  const payload = getTopggPayload(req);
  const eventType = typeof payload.type === 'string' ? payload.type.toLowerCase() : '';
  const eventName = typeof payload.event === 'string' ? payload.event.toLowerCase() : '';
  const voterId = payload.user;

  // Top.gg test sends can omit user id and only include event/type.
  if (!voterId || typeof voterId !== 'string') {
    if (eventType === 'vote' || eventName === 'vote') {
      return res.status(200).json({ success: true, info: 'Vote event received (no user id in payload)' });
    }
    return res.status(200).json({ success: true, info: 'Webhook received (no actionable user id)' });
  }

  const client = app.get('discordClient');
  if (!client) {
    return res.status(500).json({ error: 'Discord client unavailable' });
  }

  try {
    await sendTopggVoteThankYouDM(client, voterId);
    return res.status(200).json({ success: true });
  } catch (err) {
    // DM failures should not crash webhook processing.
    console.error(`[Top.gg] Failed to send vote thank-you DM to ${voterId}:`, err?.message || err);
    return res.status(200).json({ success: true, warning: 'Vote received, but DM could not be delivered' });
  }
};

app.post('/webhook/topgg', handleTopggVoteWebhook);
app.post('/webhook/topgg/vote', handleTopggVoteWebhook);

// Global error handler middleware for Express
app.use((err, req, res, next) => {
  console.error("Dashboard error:", err);
  
  if (res.headersSent) {
    return next(err);
  }
  
  res.status(500).json({ 
    error: "Internal server error",
    message: process.env.NODE_ENV === 'development' ? err.message : undefined
  });
});

// Ready Notif
export function startDashboard(client, port = 9016) {
  app.set('discordClient', client);
  app.listen(port, "0.0.0.0", () => {
    console.log(`✅ Dashboard running on 0.0.0.0:${port}`);
  });
}
