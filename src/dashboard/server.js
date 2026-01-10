import express from "express";
import path from "path";
import session from "express-session";
import { fileURLToPath } from "url";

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
  loadGuild
} from "../storage/guildStore.js";

import {
  getAuthUrl,
  exchangeCode,
  getUserInfo,
  getUserGuilds,
  revokeToken,
  requireAuth,
  requireGuildAccess
} from "./auth.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function startDashboard(client) {
  const app = express();
  const PORT = process.env.DASHBOARD_PORT || 9016;
  const REDIRECT_URI =
    process.env.DASHBOARD_REDIRECT_URI ||
    `http://localhost:${PORT}/api/auth/callback`;

  /* =========================
     SESSION
  ========================= */
  app.use(
    session({
      name: "vg-dashboard",
      secret: process.env.SESSION_SECRET,
      resave: false,
      saveUninitialized: false,
      cookie: {
        httpOnly: true,
        sameSite: "lax",
        maxAge: 7 * 24 * 60 * 60 * 1000
      }
    })
  );

  /* =========================
     NO CACHE (IMPORTANT FIX)
  ========================= */
  app.use((req, res, next) => {
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
    res.setHeader("Pragma", "no-cache");
    res.setHeader("Expires", "0");
    next();
  });

  app.use(express.json());
  app.get("/dashboard.html", (req, res) => {
  if (!req.session.user) {
    return res.redirect("/");
  }
  res.sendFile(path.join(viewsPath, "dashboard.html"));
});

  /* =========================
     STATIC FILES
  ========================= */
  const viewsPath = path.join(__dirname, "views");
  app.use(express.static(viewsPath, { etag: false, lastModified: false }));

  /* =========================
     PUBLIC
  ========================= */
  app.get("/", (_, res) => {
    res.sendFile(path.join(viewsPath, "index.html"));
  });

  app.get("/api/status", (_, res) => {
    res.json({
      online: client.isReady(),
      bot: client.user?.tag ?? "Starting",
      guilds: client.guilds.cache.size,
      ping: client.ws.ping,
      uptime: Math.floor(process.uptime())
    });
  });

  /* =========================
     AUTH
  ========================= */
  app.get("/api/auth/login", async (_, res) => {
    const url = await getAuthUrl(process.env.CLIENT_ID, REDIRECT_URI);
    res.json({ url });
  });

  app.get("/api/auth/callback", async (req, res) => {
    try {
      const token = await exchangeCode(
        req.query.code,
        process.env.CLIENT_ID,
        process.env.CLIENT_SECRET,
        REDIRECT_URI
      );

      const user = await getUserInfo(token.access_token);
      const guilds = await getUserGuilds(token.access_token);

      req.session.user = user;
      req.session.guilds = guilds;
      req.session.accessToken = token.access_token;

      res.redirect("/dashboard.html");
    } catch (err) {
      console.error(err);
      res.status(500).send("Auth failed");
    }
  });

  app.get("/api/auth/logout", (req, res) => {
    req.session.destroy(() => res.json({ success: true }));
  });

  app.get("/api/auth/me", requireAuth, (req, res) => {
    res.json({ user: req.session.user });
  });

  /* =========================
     GUILDS (MAIN FIX)
  ========================= */

  // Bot already in + user has perms
  app.get("/api/guilds/managed", requireAuth, (req, res) => {
    const managed = req.session.guilds
      .filter(g => (g.permissions & 0x20) === 0x20)
      .filter(g => client.guilds.cache.has(g.id))
      .map(g => ({
        id: g.id,
        name: g.name,
        icon: g.icon
      }));

    res.json(managed);
  });

  // Bot NOT in guild OR no perms
  app.get("/api/guilds/invite", requireAuth, (req, res) => {
    const invite = req.session.guilds
      .filter(g => (g.permissions & 0x20) === 0x20)
      .filter(g => !client.guilds.cache.has(g.id))
      .map(g => ({
        id: g.id,
        name: g.name,
        icon: g.icon,
        inviteUrl:
          `https://discord.com/oauth2/authorize?client_id=${process.env.CLIENT_ID}` +
          `&scope=bot%20applications.commands&permissions=8&guild_id=${g.id}`
      }));

    res.json(invite);
  });

  // Select active guild
  app.post("/api/guild/select", requireAuth, (req, res) => {
    req.session.activeGuild = req.body.guildId;
    res.json({ success: true });
  });

  /* =========================
     GUILD OVERVIEW
  ========================= */
  app.get("/api/guild", requireGuildAccess, (req, res) => {
    const data = loadGuild(req.guildId);
    const guild = client.guilds.cache.get(req.guildId);

    res.json({
      id: guild.id,
      name: guild.name,
      icon: guild.iconURL(),
      tournaments: Object.keys(data.tournaments || {}).length,
      leaderboard: Object.entries(data.points || {})
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
    });
  });

  /* =========================
     START
  ========================= */
  app.listen(PORT, () => {
    console.log(`🌐 Dashboard running on port ${PORT}`);
  });
}
