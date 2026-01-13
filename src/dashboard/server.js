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
import {
  validateAndConsumeToken,
  getTokenData
} from "../storage/verificationTokens.js";
import {
  markUserVerified,
  isUserVerified
} from "../storage/verifiedUsers.js";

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
  // VERIFICATION ROUTES
  // =========================

  app.get("/verify", async (req, res) => {
    const { token } = req.query;

    if (!token) {
      return res.send(`
        <!DOCTYPE html>
        <html>
        <head>
          <title>Verification Error</title>
          <style>
            body { font-family: Arial, sans-serif; display: flex; justify-content: center; align-items: center; min-height: 100vh; margin: 0; background: #2c2f33; color: #fff; }
            .container { text-align: center; padding: 2rem; background: #36393f; border-radius: 8px; max-width: 500px; }
            .error { color: #ed4245; font-size: 48px; margin-bottom: 1rem; }
            h1 { color: #ed4245; margin-bottom: 0.5rem; }
            p { color: #b9bbbe; margin-bottom: 1.5rem; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="error">❌</div>
            <h1>Invalid Verification Link</h1>
            <p>This verification link is missing the required token.</p>
          </div>
        </body>
        </html>
      `);
    }

    // Check if token is valid (without consuming yet)
    const tokenData = getTokenData(token);
    if (!tokenData) {
      return res.send(`
        <!DOCTYPE html>
        <html>
        <head>
          <title>Verification Error</title>
          <style>
            body { font-family: Arial, sans-serif; display: flex; justify-content: center; align-items: center; min-height: 100vh; margin: 0; background: #2c2f33; color: #fff; }
            .container { text-align: center; padding: 2rem; background: #36393f; border-radius: 8px; max-width: 500px; }
            .error { color: #ed4245; font-size: 48px; margin-bottom: 1rem; }
            h1 { color: #ed4245; margin-bottom: 0.5rem; }
            p { color: #b9bbbe; margin-bottom: 1.5rem; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="error">⏱️</div>
            <h1>Link Expired or Invalid</h1>
            <p>This verification link has expired or has already been used. Please request a new one using <code>/verify link</code> in Discord.</p>
          </div>
        </body>
        </html>
      `);
    }

    // Redirect to Discord OAuth with state parameter containing the token
    const VERIFICATION_REDIRECT_URI = `${process.env.VERIFICATION_URL || `http://localhost:${PORT}`}/verify/callback`;
    const authUrl = await getAuthUrl(process.env.CLIENT_ID, VERIFICATION_REDIRECT_URI);
    
    // Store token in session temporarily
    req.session.verificationToken = token;
    
    res.redirect(authUrl);
  });

  app.get("/verify/callback", async (req, res) => {
    const { code } = req.query;
    const token = req.session.verificationToken;

    if (!code) {
      return res.send(`
        <!DOCTYPE html>
        <html>
        <head>
          <title>Verification Error</title>
          <style>
            body { font-family: Arial, sans-serif; display: flex; justify-content: center; align-items: center; min-height: 100vh; margin: 0; background: #2c2f33; color: #fff; }
            .container { text-align: center; padding: 2rem; background: #36393f; border-radius: 8px; max-width: 500px; }
            .error { color: #ed4245; font-size: 48px; margin-bottom: 1rem; }
            h1 { color: #ed4245; margin-bottom: 0.5rem; }
            p { color: #b9bbbe; margin-bottom: 1.5rem; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="error">❌</div>
            <h1>Authorization Failed</h1>
            <p>Discord authorization was not completed.</p>
          </div>
        </body>
        </html>
      `);
    }

    if (!token) {
      return res.send(`
        <!DOCTYPE html>
        <html>
        <head>
          <title>Verification Error</title>
          <style>
            body { font-family: Arial, sans-serif; display: flex; justify-content: center; align-items: center; min-height: 100vh; margin: 0; background: #2c2f33; color: #fff; }
            .container { text-align: center; padding: 2rem; background: #36393f; border-radius: 8px; max-width: 500px; }
            .error { color: #ed4245; font-size: 48px; margin-bottom: 1rem; }
            h1 { color: #ed4245; margin-bottom: 0.5rem; }
            p { color: #b9bbbe; margin-bottom: 1.5rem; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="error">❌</div>
            <h1>Session Expired</h1>
            <p>Your verification session has expired. Please start over by clicking the verification link again.</p>
          </div>
        </body>
        </html>
      `);
    }

    try {
      const VERIFICATION_REDIRECT_URI = `${process.env.VERIFICATION_URL || `http://localhost:${PORT}`}/verify/callback`;
      
      const tokenData = await exchangeCode(
        code,
        process.env.CLIENT_ID,
        process.env.CLIENT_SECRET,
        VERIFICATION_REDIRECT_URI
      );

      const user = await getUserInfo(tokenData.access_token);

      // Validate and consume token
      const isValid = validateAndConsumeToken(token, user.id);

      // Clear session token
      delete req.session.verificationToken;

      if (!isValid) {
        return res.send(`
          <!DOCTYPE html>
          <html>
          <head>
            <title>Verification Failed</title>
            <style>
              body { font-family: Arial, sans-serif; display: flex; justify-content: center; align-items: center; min-height: 100vh; margin: 0; background: #2c2f33; color: #fff; }
              .container { text-align: center; padding: 2rem; background: #36393f; border-radius: 8px; max-width: 500px; }
              .error { color: #ed4245; font-size: 48px; margin-bottom: 1rem; }
              h1 { color: #ed4245; margin-bottom: 0.5rem; }
              p { color: #b9bbbe; margin-bottom: 1.5rem; }
            </style>
          </head>
          <body>
            <div class="container">
              <div class="error">❌</div>
              <h1>Verification Failed</h1>
              <p>The verification token is invalid, expired, or does not match your Discord account.</p>
            </div>
          </body>
          </html>
        `);
      }

      // Mark user as verified globally
      const newlyVerified = markUserVerified(user.id, `${user.username}#${user.discriminator || '0000'}`);

      // Assign verified role in ALL guilds where user is a member
      let rolesAssigned = 0;
      let guildsChecked = 0;

      if (client && client.guilds) {
        for (const [guildId, guild] of client.guilds.cache) {
          guildsChecked++;
          try {
            // Check if user is a member of this guild
            const member = await guild.members.fetch(user.id).catch(() => null);
            if (!member) continue;

            // Load guild configuration to check for verified role
            const guildData = loadGuild(guildId);
            if (guildData.verification?.enabled && guildData.verification.role) {
              const roleId = guildData.verification.role;
              const role = guild.roles.cache.get(roleId);
              
              if (role && !member.roles.cache.has(roleId)) {
                await member.roles.add(role);
                rolesAssigned++;
                console.log(`✅ Assigned verified role to ${user.username} in ${guild.name}`);
              }
            }
          } catch (err) {
            console.error(`Failed to assign verified role in guild ${guild.name}:`, err.message);
          }
        }
      }

      console.log(`🌐 Global verification complete for ${user.username}: checked ${guildsChecked} guilds, assigned ${rolesAssigned} roles`);

      res.send(`
        <!DOCTYPE html>
        <html>
        <head>
          <title>Verification Successful</title>
          <style>
            body { font-family: Arial, sans-serif; display: flex; justify-content: center; align-items: center; min-height: 100vh; margin: 0; background: #2c2f33; color: #fff; }
            .container { text-align: center; padding: 2rem; background: #36393f; border-radius: 8px; max-width: 500px; }
            .success { color: #57f287; font-size: 48px; margin-bottom: 1rem; }
            h1 { color: #57f287; margin-bottom: 0.5rem; }
            p { color: #b9bbbe; margin-bottom: 1.5rem; }
            .username { color: #5865f2; font-weight: bold; }
            .info { background: #2c2f33; padding: 1rem; border-radius: 4px; margin-top: 1rem; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="success">✅</div>
            <h1>Verification Successful!</h1>
            <p>Welcome, <span class="username">${user.username}</span>!</p>
            <p>Your Discord account has been <strong>globally verified</strong>.</p>
            ${newlyVerified ? 
              `<div class="info">
                <p style="color: #57f287; margin: 0;">✅ Newly verified!</p>
                <p style="color: #b9bbbe; font-size: 0.9em; margin: 0.5rem 0 0 0;">Roles assigned in ${rolesAssigned} server(s)</p>
              </div>` : 
              '<p style="color: #faa61a;">You were already verified!</p>'
            }
            <p style="margin-top: 1.5rem; font-size: 0.9em;">You can now close this window and return to Discord.</p>
          </div>
        </body>
        </html>
      `);

      // Revoke OAuth token after verification (we don't need to store it)
      await revokeToken(tokenData.access_token, process.env.CLIENT_ID, process.env.CLIENT_SECRET);

    } catch (err) {
      console.error("Verification callback error:", err);
      res.send(`
        <!DOCTYPE html>
        <html>
        <head>
          <title>Verification Error</title>
          <style>
            body { font-family: Arial, sans-serif; display: flex; justify-content: center; align-items: center; min-height: 100vh; margin: 0; background: #2c2f33; color: #fff; }
            .container { text-align: center; padding: 2rem; background: #36393f; border-radius: 8px; max-width: 500px; }
            .error { color: #ed4245; font-size: 48px; margin-bottom: 1rem; }
            h1 { color: #ed4245; margin-bottom: 0.5rem; }
            p { color: #b9bbbe; margin-bottom: 1.5rem; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="error">❌</div>
            <h1>Verification Error</h1>
            <p>An error occurred during verification: ${err.message}</p>
          </div>
        </body>
        </html>
      `);
    }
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