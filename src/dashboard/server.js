import express from 'express';
import axios from 'axios';
import path from 'path';
import crypto from 'crypto';
import session from 'express-session';
import { fileURLToPath } from 'url';

// Storage
import {
  getTournaments,
  getTournament,
  createTournament,
  updateTournament,
  deleteTournament,
  addPlayerToTournament,
  removePlayerFromTournament,
  getPointsLeaderboard,
  setUserPoints,
  loadGuild
} from '../storage/guildStore.js';

import { getTokenData, validateAndConsumeToken } from '../storage/verificationTokens.js';
import { markUserVerified } from '../storage/verifiedUsers.js';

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
  updateTournamentInfo
} from '../utils/tournamentChannel.js';

const app = express();

/* -------------------- */
/* ESM dirname fix     */
/* -------------------- */
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/* -------------------- */
/* ENV NORMALIZATION   */
/* -------------------- */
const CLIENT_ID = process.env.DISCORD_CLIENT_ID;
const CLIENT_SECRET = process.env.DISCORD_CLIENT_SECRET;

if (!CLIENT_ID || !CLIENT_SECRET) {
  throw new Error("❌ DISCORD_CLIENT_ID or DISCORD_CLIENT_SECRET missing");
}

const BASE_URL = process.env.VERIFICATION_URL || 'http://usa2.kerit.cloud:9016';
const REDIRECT_URI = `${BASE_URL}/api/auth/callback`;
const VERIFY_REDIRECT_URI = `${BASE_URL}/verify/callback`;

/* -------------------- */
/* SESSION             */
/* -------------------- */
app.set('trust proxy', 1);

app.use(
  session({
    name: "tm_session",
    secret: process.env.SESSION_SECRET || "tournaments-master-secret",
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      secure: false, // set true if HTTPS
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000
    }
  })
);

app.use(express.json());
app.use(express.static(path.join(__dirname, 'views')));

/* -------------------- */
/* STATE STORE (SAFE)  */
/* -------------------- */
const stateMap = new Map();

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

app.get('/api/status', (_, res) => {
  const client = app.get('discordClient');
  res.json({
    online: Boolean(client?.readyAt),
    bot: client?.user?.tag ?? "Starting...",
    uptime: Math.floor(process.uptime()),
    guilds: client?.guilds.cache.size || 0,
    ping: client?.ws.ping || 0,
    memory: Math.round(process.memoryUsage().rss / 1024 / 1024)
  });
});

/* -------------------- */
/* DASHBOARD AUTH      */
/* -------------------- */
app.get('/api/auth/login', (_, res) => {
  res.json({ url: getAuthUrl() });
});

app.get('/api/auth/callback', async (req, res) => {
  const { code } = req.query;
  if (!code) return res.status(400).send("Missing code");

  try {
    const token = await exchangeCode(code);
    const user = await getUserInfo(token.data.access_token);
    const guilds = await getUserGuilds(token.data.access_token);

    req.session.user = user.data;
    req.session.accessToken = token.data.access_token;
    req.session.guilds = guilds.data;

    res.redirect('/dashboard.html');
  } catch (err) {
    console.error("Auth error:", err);
    res.status(500).send("Authentication failed");
  }
});

app.get('/api/auth/logout', async (req, res) => {
  if (req.session.accessToken) await revokeToken(req.session.accessToken);
  req.session.destroy(() => res.json({ success: true }));
});

app.get('/api/auth/me', requireAuth, (req, res) => {
  res.json({ user: req.session.user, guilds: req.session.guilds });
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

    validateAndConsumeToken(stored.token, userRes.data.id);
    markUserVerified(userRes.data.id, userRes.data.username);

    res.send("<h2>✅ Verification successful. You may close this window.</h2>");
  } catch (err) {
    console.error("Verify error:", err.response?.data || err.message);
    res.status(500).send("Verification failed");
  }
});

/* -------------------- */
/* START DASHBOARD     */
/* -------------------- */
export function startDashboard(client, port = 9016) {
  app.set('discordClient', client);
  app.listen(port, () => {
    console.log(`✅ Dashboard running on port ${port}`);
  });
    }
