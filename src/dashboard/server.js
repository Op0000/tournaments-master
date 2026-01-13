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
  loadGuild,
  saveGuild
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
import {
  createTournamentChannel,
  grantPlayerAccess,
  revokePlayerAccess,
  updateTournamentInfo,
  DEFAULT_RULES
} from "../utils/tournamentChannel.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function startDashboard(client) {
  const app = express();
  const PORT = process.env.DASHBOARD_PORT || 5000;
  const REDIRECT_URI = process.env.DASHBOARD_REDIRECT_URI || `http://localhost:${PORT}/api/auth/callback`;

  // Session middleware
  app.use(
    session({
      secret: process.env.SESSION_SECRET || "your-secret-key-change-in-production",
      resave: false,
      saveUninitialized: false,
      cookie: { 
        httpOnly: true,
        maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
      }
    })
  );

  // Middleware
  app.use(express.static(path.join(__dirname, "views")));
  app.use(express.json());

  // =========================
  // PUBLIC ROUTES (NO AUTH)
  // =========================

  app.get("/", (req, res) => {
    res.sendFile(path.join(__dirname, "views", "index.html"));
  });

  app.get("/api/status", (req, res) => {
    res.json({
      online: client.isReady(),
      bot: client.user?.tag ?? "Starting...",
      uptime: Math.floor(process.uptime()),
      guilds: client.guilds.cache.size,
      ping: client.ws.ping,
      memory: Math.round(process.memoryUsage().rss / 1024 / 1024)
    });
  });

  // =========================
  // AUTH ROUTES
  // =========================

  app.get("/api/auth/login", async (req, res) => {
    try {
      const authUrl = await getAuthUrl(process.env.CLIENT_ID, REDIRECT_URI);
      res.json({ url: authUrl });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.get("/api/auth/callback", async (req, res) => {
    const { code } = req.query;

    if (!code) {
      return res.status(400).send("Missing authorization code");
    }

    try {
      const tokenData = await exchangeCode(
        code,
        process.env.CLIENT_ID,
        process.env.CLIENT_SECRET,
        REDIRECT_URI
      );

      const user = await getUserInfo(tokenData.access_token);
      const guilds = await getUserGuilds(tokenData.access_token);

      req.session.user = {
        id: user.id,
        username: user.username,
        avatar: user.avatar
      };
      req.session.accessToken = tokenData.access_token;
      req.session.refreshToken = tokenData.refresh_token;
      req.session.guilds = guilds;

      res.redirect("/dashboard.html");
    } catch (err) {
      console.error("Auth callback error:", err);
      res.status(500).send(`Authentication failed: ${err.message}`);
    }
  });

  app.get("/api/auth/logout", (req, res) => {
    const accessToken = req.session?.accessToken;

    if (accessToken) {
      revokeToken(accessToken, process.env.CLIENT_ID, process.env.CLIENT_SECRET);
    }

    req.session.destroy((err) => {
      if (err) {
        return res.status(500).json({ error: "Logout failed" });
      }
      res.json({ success: true });
    });
  });

  app.get("/api/auth/me", requireAuth, (req, res) => {
    res.json({
      user: req.session.user,
      guilds: req.session.guilds
    });
  });

  // =========================
  // TOURNAMENT ENDPOINTS
  // =========================

  // List all tournaments for a guild
  app.get("/api/tournaments", requireGuildAccess, (req, res) => {
    try {
      const tournaments = getTournaments(req.guildId);
      res.json(tournaments);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // Get single tournament
  app.get("/api/tournaments/:id", requireGuildAccess, (req, res) => {
    try {
      const tournament = getTournament(req.guildId, req.params.id);
      if (!tournament) {
        return res.status(404).json({ error: "Tournament not found" });
      }
      res.json(tournament);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // Create tournament
  app.post("/api/tournaments", requireGuildAccess, async (req, res) => {
    try {
      const { id, name, description, maxSlots, groups, prize, rules } = req.body;

      if (!id) {
        return res.status(400).json({ error: "Tournament ID required" });
      }

      // Check if tournament already exists
      const existing = getTournament(req.guildId, id);
      if (existing) {
        return res.status(400).json({ error: "Tournament already exists" });
      }

      // Create tournament data
      const tournamentData = {
        id,
        name: name || id,
        description: description || "",
        lifecycle: "open",
        maxSlots: maxSlots || 0,
        groups: groups || 0,
        prize: prize || "",
        players: [],
        rules: rules && rules.length > 0 ? rules : [...DEFAULT_RULES],
        createdAt: new Date().toISOString(),
        channelId: null,
        infoMessageId: null,
        rulesMessageId: null,
        organizerId: req.session.user?.id || null
      };

      // Try to create Discord channel
      const guild = client.guilds.cache.get(req.guildId);
      if (guild && req.session.user?.id) {
        try {
          // Fetch organizer member if not cached
          await guild.members.fetch(req.session.user.id).catch(() => null);
          
          const channelInfo = await createTournamentChannel(
            guild,
            tournamentData,
            req.session.user.id
          );

          tournamentData.channelId = channelInfo.channelId;
          tournamentData.infoMessageId = channelInfo.messageId;
          tournamentData.rulesMessageId = channelInfo.rulesMessageId;
        } catch (channelError) {
          console.error("Failed to create tournament channel from dashboard:", channelError);
          // Continue without channel - tournament still gets created
        }
      }

      // Save tournament
      const guildData = loadGuild(req.guildId);
      guildData.tournaments = guildData.tournaments || {};
      guildData.tournaments[id] = tournamentData;
      saveGuild(req.guildId, guildData);

      res.status(201).json(tournamentData);
    } catch (err) {
      console.error("Create tournament error:", err);
      res.status(500).json({ error: err.message });
    }
  });

  // Update tournament
  app.patch("/api/tournaments/:id", requireGuildAccess, async (req, res) => {
    try {
      const updated = updateTournament(req.guildId, req.params.id, req.body);
      if (!updated) {
        return res.status(404).json({ error: "Tournament not found" });
      }

      // Update channel info if exists
      const guild = client.guilds.cache.get(req.guildId);
      if (guild && updated.channelId && updated.infoMessageId) {
        try {
          await updateTournamentInfo(guild, updated.channelId, updated.infoMessageId, updated);
        } catch (err) {
          console.error("Failed to update tournament channel info:", err);
        }
      }

      res.json(updated);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // Delete tournament
  app.delete("/api/tournaments/:id", requireGuildAccess, (req, res) => {
    try {
      const success = deleteTournament(req.guildId, req.params.id);
      if (!success) {
        return res.status(404).json({ error: "Tournament not found" });
      }
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // =========================
  // PLAYER MANAGEMENT
  // =========================

  // Add player to tournament
  app.post("/api/tournaments/:id/players", requireGuildAccess, async (req, res) => {
    try {
      const { userId } = req.body;
      if (!userId) {
        return res.status(400).json({ error: "User ID required" });
      }

      const success = addPlayerToTournament(req.guildId, req.params.id, userId);
      if (!success) {
        const tournament = getTournament(req.guildId, req.params.id);
        if (!tournament) {
          return res.status(404).json({ error: "Tournament not found" });
        }
        return res.status(400).json({ error: "Cannot add player (full or already joined)" });
      }

      const updated = getTournament(req.guildId, req.params.id);

      // Grant channel access
      const guild = client.guilds.cache.get(req.guildId);
      if (guild && updated.channelId) {
        try {
          await grantPlayerAccess(guild, updated.channelId, userId);
          
          // Update pinned info
          if (updated.infoMessageId) {
            await updateTournamentInfo(guild, updated.channelId, updated.infoMessageId, updated);
          }
        } catch (err) {
          console.error("Failed to grant player channel access:", err);
        }
      }

      res.json(updated);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // Remove player from tournament
  app.delete("/api/tournaments/:id/players/:userId", requireGuildAccess, async (req, res) => {
    try {
      const tournament = getTournament(req.guildId, req.params.id);
      
      const success = removePlayerFromTournament(
        req.guildId,
        req.params.id,
        req.params.userId
      );

      if (!success) {
        return res.status(404).json({ error: "Player not found in tournament" });
      }

      const updated = getTournament(req.guildId, req.params.id);

      // Revoke channel access
      const guild = client.guilds.cache.get(req.guildId);
      if (guild && tournament?.channelId) {
        try {
          await revokePlayerAccess(guild, tournament.channelId, req.params.userId);
          
          // Update pinned info
          if (tournament.infoMessageId) {
            await updateTournamentInfo(guild, tournament.channelId, tournament.infoMessageId, updated);
          }
        } catch (err) {
          console.error("Failed to revoke player channel access:", err);
        }
      }

      res.json(updated);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // =========================
  // TOURNAMENT RULES
  // =========================

  // Get tournament rules
  app.get("/api/tournaments/:id/rules", requireGuildAccess, (req, res) => {
    try {
      const tournament = getTournament(req.guildId, req.params.id);
      if (!tournament) {
        return res.status(404).json({ error: "Tournament not found" });
      }

      res.json({
        tournamentId: tournament.id,
        rules: tournament.rules || DEFAULT_RULES,
        isDefault: !tournament.rules || tournament.rules.length === 0
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // Update tournament rules
  app.put("/api/tournaments/:id/rules", requireGuildAccess, async (req, res) => {
    try {
      const { rules } = req.body;
      
      if (!Array.isArray(rules)) {
        return res.status(400).json({ error: "Rules must be an array of strings" });
      }

      const tournament = getTournament(req.guildId, req.params.id);
      if (!tournament) {
        return res.status(404).json({ error: "Tournament not found" });
      }

      const updated = updateTournament(req.guildId, req.params.id, { rules });

      res.json({
        tournamentId: updated.id,
        rules: updated.rules,
        message: "Rules updated successfully"
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // Reset tournament rules to default
  app.post("/api/tournaments/:id/rules/reset", requireGuildAccess, async (req, res) => {
    try {
      const tournament = getTournament(req.guildId, req.params.id);
      if (!tournament) {
        return res.status(404).json({ error: "Tournament not found" });
      }

      const updated = updateTournament(req.guildId, req.params.id, { rules: [...DEFAULT_RULES] });

      res.json({
        tournamentId: updated.id,
        rules: updated.rules,
        message: "Rules reset to default"
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // =========================
  // POINTS ENDPOINTS
  // =========================

  // Get leaderboard
  app.get("/api/leaderboard", requireGuildAccess, (req, res) => {
    try {
      const points = getPointsLeaderboard(req.guildId);
      const leaderboard = Object.entries(points)
        .map(([userId, pts]) => ({ userId, points: pts }))
        .sort((a, b) => b.points - a.points)
        .slice(0, 100);

      res.json(leaderboard);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // Update user points
  app.patch("/api/points/:userId", requireGuildAccess, (req, res) => {
    try {
      const { points } = req.body;
      if (typeof points !== "number") {
        return res.status(400).json({ error: "Points must be a number" });
      }

      setUserPoints(req.guildId, req.params.userId, points);
      const updated = loadGuild(req.guildId);

      res.json({
        userId: req.params.userId,
        points: updated.points[req.params.userId] || 0
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // Add points to user
  app.post("/api/points/:userId", requireGuildAccess, (req, res) => {
    try {
      const { amount } = req.body;
      if (typeof amount !== "number") {
        return res.status(400).json({ error: "Amount must be a number" });
      }

      addUserPoints(req.guildId, req.params.userId, amount);
      const updated = loadGuild(req.guildId);

      res.json({
        userId: req.params.userId,
        points: updated.points[req.params.userId] || 0
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // =========================
  // GUILD SETTINGS
  // =========================

  // Get all guild data (overview)
  app.get("/api/guild", requireGuildAccess, (req, res) => {
    try {
      const data = loadGuild(req.guildId);
      const guild = client.guilds.cache.get(req.guildId);

      res.json({
        guildId: req.guildId,
        guildName: guild?.name || "Unknown Guild",
        guildIcon: guild?.iconURL() || null,
        tournamentsCount: Object.keys(data.tournaments || {}).length,
        playersCount: Object.values(data.tournaments || {}).reduce((sum, t) => sum + t.players.length, 0),
        topPlayers: Object.entries(data.points || {})
          .sort((a, b) => b[1] - a[1])
          .slice(0, 5)
          .map(([userId, points]) => ({ userId, points }))
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`🌐 Dashboard running on port ${PORT}`);
  });
}