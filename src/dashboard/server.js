import express from "express";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function startDashboard(client) {
  const app = express();
  const PORT = process.env.DASHBOARD_PORT || 9016;

  // Serve static dashboard files
  app.use(express.static(path.join(__dirname, "views")));

  // Home page
  app.get("/", (req, res) => {
    res.sendFile(path.join(__dirname, "views", "index.html"));
  });

  // API: Bot status (NO AUTH)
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
  app.get("/api/tournaments", (req, res) => {
  const guildId = process.env.DASHBOARD_GUILD_ID;
  if (!guildId) return res.json([]);

  const tournaments = getGuildTournaments(guildId);
  res.json(tournaments);
  });

  app.listen(PORT, () => {
    console.log(`🌐 Dashboard running on port ${PORT}`);
  });
}