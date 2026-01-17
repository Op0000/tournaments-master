import express from 'express';
import axios from 'axios';
import path from 'path';
import crypto from 'crypto';
import session from 'express-session';
import { fileURLToPath } from 'url';
import fs from 'fs';

// Storage Imports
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
  addUserPoints,
  loadGuild,
  saveGuild
} from '../storage/guildStore.js';
import { getTokenData, validateAndConsumeToken } from '../storage/verificationTokens.js';
import { markUserVerified, isUserVerified } from '../storage/verifiedUsers.js';

// Auth & Utils Imports
import {
  getAuthUrl,
  exchangeCode,
  getUserInfo,
  getUserGuilds,
  revokeToken,
  requireAuth,
  requireGuildAccess
} from './auth.js';
import {
  createTournamentChannel,
  grantPlayerAccess,
  revokePlayerAccess,
  updateTournamentInfo,
  DEFAULT_RULES
} from '../utils/tournamentChannel.js';

const app = express();

// Fix __dirname in ESM
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Constants
const CLIENT_ID = process.env.CLIENT_ID || process.env.DISCORD_CLIENT_ID;
const CLIENT_SECRET = process.env.CLIENT_SECRET || process.env.DISCORD_CLIENT_SECRET;
const VERIFICATION_URL = process.env.VERIFICATION_URL || 'http://usa2.kerit.cloud:9016';
const REDIRECT_URI = `${VERIFICATION_URL}/api/auth/callback`;
const VERIFY_REDIRECT_URI = `${VERIFICATION_URL}/verify/callback`;

// Session middleware
app.use(
  session({
    secret: process.env.SESSION_SECRET || "tournaments-master-secret-key",
    resave: false,
    saveUninitialized: false,
    cookie: { 
      httpOnly: true,
      maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
    }
  })
);

app.use(express.json());
app.use(express.static(path.join(__dirname, 'views')));

// Temporary in-memory state store for Verification OAuth
const stateMap = new Map();

// --------------------
// PUBLIC ROUTES
// --------------------

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'views', 'index.html'));
});

app.get('/api/status', (req, res) => {
  // The client object will be passed when starting
  const client = app.get('discordClient');
  res.json({
    online: client?.readyAt ? true : false,
    bot: client?.user?.tag ?? "Starting...",
    uptime: Math.floor(process.uptime()),
    guilds: client?.guilds.cache.size || 0,
    ping: client?.ws.ping || 0,
    memory: Math.round(process.memoryUsage().rss / 1024 / 1024)
  });
});

// --------------------
// DASHBOARD AUTH ROUTES
// --------------------

app.get('/api/auth/login', (req, res) => {
  const url = getAuthUrl();
  res.json({ url });
});

app.get('/api/auth/callback', async (req, res) => {
  const { code } = req.query;
  if (!code) return res.status(400).send("Missing code");

  try {
    const result = await exchangeCode(code);
    if (!result.success) throw new Error(result.error);

    const userResult = await getUserInfo(result.data.access_token);
    const guildsResult = await getUserGuilds(result.data.access_token);

    if (!userResult.success || !guildsResult.success) throw new Error("Failed to fetch user data");

    req.session.user = userResult.data;
    req.session.accessToken = result.data.access_token;
    req.session.guilds = guildsResult.data;

    res.redirect("/dashboard.html");
  } catch (err) {
    console.error("Dashboard auth error:", err);
    res.status(500).send(`Auth failed: ${err.message}`);
  }
});

app.get('/api/auth/logout', async (req, res) => {
  if (req.session.accessToken) {
    await revokeToken(req.session.accessToken);
  }
  req.session.destroy(() => {
    res.json({ success: true });
  });
});

app.get('/api/auth/me', requireAuth, (req, res) => {
  res.json({
    user: req.session.user,
    guilds: req.session.guilds
  });
});

// --------------------
// TOURNAMENT ENDPOINTS
// --------------------

app.get("/api/tournaments", requireGuildAccess, (req, res) => {
  const { guild } = req.query;
  res.json(getTournaments(guild));
});

app.get("/api/tournaments/:id", requireGuildAccess, (req, res) => {
  const { guild } = req.query;
  const tournament = getTournament(guild, req.params.id);
  if (!tournament) return res.status(404).json({ error: "Not found" });
  res.json(tournament);
});

app.post("/api/tournaments", requireGuildAccess, async (req, res) => {
  const { guild: guildId } = req.query;
  const client = app.get('discordClient');
  const tournamentData = req.body;

  try {
    const created = createTournament(guildId, tournamentData);
    if (!created) return res.status(400).json({ error: "Already exists" });

    // Discord Channel Creation
    const guild = client.guilds.cache.get(guildId);
    if (guild && req.session.user?.id) {
      try {
        await guild.members.fetch(req.session.user.id).catch(() => null);
        const channelInfo = await createTournamentChannel(guild, created, req.session.user.id);
        updateTournament(guildId, created.id, {
          channelId: channelInfo.channelId,
          infoMessageId: channelInfo.messageId,
          rulesMessageId: channelInfo.rulesMessageId
        });
      } catch (err) {
        console.error("Channel creation error:", err);
      }
    }

    res.status(201).json(getTournament(guildId, created.id));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.patch("/api/tournaments/:id", requireGuildAccess, async (req, res) => {
  const { guild: guildId } = req.query;
  const client = app.get('discordClient');
  
  const updated = updateTournament(guildId, req.params.id, req.body);
  if (!updated) return res.status(404).json({ error: "Not found" });

  // Update Discord Channel Info
  const guild = client.guilds.cache.get(guildId);
  if (guild && updated.channelId && updated.infoMessageId) {
    try {
      await updateTournamentInfo(guild, updated.channelId, updated.infoMessageId, updated);
    } catch (err) {
      console.error("Channel update error:", err);
    }
  }

  res.json(updated);
});

app.delete("/api/tournaments/:id", requireGuildAccess, (req, res) => {
  const { guild } = req.query;
  const success = deleteTournament(guild, req.params.id);
  res.json({ success });
});

// --------------------
// PLAYER MANAGEMENT
// --------------------

app.post("/api/tournaments/:id/players", requireGuildAccess, async (req, res) => {
  const { guild: guildId } = req.query;
  const { userId } = req.body;
  const client = app.get('discordClient');

  const success = addPlayerToTournament(guildId, req.params.id, userId);
  if (!success) return res.status(400).json({ error: "Failed to add player" });

  const updated = getTournament(guildId, req.params.id);
  const guild = client.guilds.cache.get(guildId);
  
  if (guild && updated.channelId) {
    try {
      await grantPlayerAccess(guild, updated.channelId, userId);
      if (updated.infoMessageId) {
        await updateTournamentInfo(guild, updated.channelId, updated.infoMessageId, updated);
      }
    } catch (err) {
      console.error("Player access error:", err);
    }
  }

  res.json(updated);
});

app.delete("/api/tournaments/:id/players/:userId", requireGuildAccess, async (req, res) => {
  const { guild: guildId } = req.query;
  const userId = req.params.userId;
  const client = app.get('discordClient');

  const success = removePlayerFromTournament(guildId, req.params.id, userId);
  if (!success) return res.status(404).json({ error: "Player not found" });

  const updated = getTournament(guildId, req.params.id);
  const guild = client.guilds.cache.get(guildId);

  if (guild && updated.channelId) {
    try {
      await revokePlayerAccess(guild, updated.channelId, userId);
      if (updated.infoMessageId) {
        await updateTournamentInfo(guild, updated.channelId, updated.infoMessageId, updated);
      }
    } catch (err) {
      console.error("Player revoke error:", err);
    }
  }

  res.json(updated);
});

// --------------------
// LEADERBOARD & GUILD
// --------------------

app.get("/api/leaderboard", requireGuildAccess, (req, res) => {
  const { guild } = req.query;
  const points = getPointsLeaderboard(guild);
  const leaderboard = Object.entries(points)
    .map(([userId, pts]) => ({ userId, points: pts }))
    .sort((a, b) => b.points - a.points)
    .slice(0, 100);
  res.json(leaderboard);
});

app.patch("/api/points/:userId", requireGuildAccess, (req, res) => {
  const { guild } = req.query;
  const { points } = req.body;
  setUserPoints(guild, req.params.userId, points);
  res.json({ success: true, points });
});

app.get("/api/guild", requireGuildAccess, (req, res) => {
  const { guild: guildId } = req.query;
  const client = app.get('discordClient');
  const data = loadGuild(guildId);
  const guild = client.guilds.cache.get(guildId);

  res.json({
    guildId,
    guildName: guild?.name || "Unknown Guild",
    tournamentsCount: Object.keys(data.tournaments || {}).length,
    playersCount: Object.values(data.tournaments || {}).reduce((sum, t) => sum + t.players.length, 0)
  });
});

// --------------------
// VERIFICATION ROUTES
// --------------------

app.get('/verify', (req, res) => {
  const { token, userId } = req.query;
  if (!token || !userId) return res.status(400).send("Missing data");

  const tokenData = getTokenData(token);
  if (!tokenData || tokenData.userId !== userId) return res.status(400).send("Invalid token");

  const state = crypto.randomUUID();
  stateMap.set(state, { token, userId, createdAt: Date.now() });

  const discordAuthUrl = `https://discord.com/api/oauth2/authorize?client_id=${CLIENT_ID}&redirect_uri=${encodeURIComponent(VERIFY_REDIRECT_URI)}&response_type=code&scope=identify&state=${state}`;
  res.redirect(discordAuthUrl);
});

app.get('/verify/callback', async (req, res) => {
  const { code, state } = req.query;
  const stored = stateMap.get(state);
  if (!stored) return res.status(400).send("Session expired");
  stateMap.delete(state);

  try {
    const tokenRes = await axios.post('https://discord.com/api/v10/oauth2/token', new URLSearchParams({
      client_id: CLIENT_ID,
      client_secret: CLIENT_SECRET,
      grant_type: 'authorization_code',
      code,
      redirect_uri: VERIFY_REDIRECT_URI
    }), { headers: { 'Content-Type': 'application/x-www-form-urlencoded' } });

    const userRes = await axios.get('https://discord.com/api/v10/users/@me', {
      headers: { Authorization: `Bearer ${tokenRes.data.access_token}` }
    });

    if (userRes.data.id !== stored.userId) return res.status(403).send("User mismatch");

    validateAndConsumeToken(stored.token, userRes.data.id);
    const username = userRes.data.discriminator === '0' ? userRes.data.username : `${userRes.data.username}#${userRes.data.discriminator}`;
    markUserVerified(userRes.data.id, username);

    res.send("<h1>✅ Verification Successful!</h1><p>You can now return to Discord.</p>");
  } catch (err) {
    res.status(500).send("Verification failed");
  }
});

// --------------------
// START DASHBOARD
// --------------------
export function startDashboard(client, port = 9016) {
  app.set('discordClient', client);
  app.listen(port, () => {
    console.log(`✅ Dashboard running on port ${port}`);
  });
}
