
import "dotenv/config";
import * as Sentry from "@sentry/node";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { Client, Collection, GatewayIntentBits, EmbedBuilder } from "discord.js";
import { handleButtons } from "./interactions/buttons.js";
import { handleModals } from "./interactions/modals.js";
import { startStatusSystem, sendShutdownNotice } from "./utils/statusNotifier.js";
import { applyGuildEmbedColorToPayload, enforceInteractionEmbedColor } from "./utils/embedColorEnforcer.js";
import { getEmbedColor } from "./premium/premiumUtils.js";

// Initialize Sentry for Better Stack error tracking
Sentry.init({
  dsn: "https://3Hrk6tensCHYpfxfjsStkukN@s1733551.eu-fsn-3.betterstackdata.com/1733551",
  environment: process.env.NODE_ENV || "production",
  tracesSampleRate: 1.0,
});
import { markRestart } from "./utils/statusNotifier.js";
import { startDashboard } from "./dashboard/server.js";
import { cleanupExpiredTokens } from "./storage/verificationTokens.js";
import { isUserVerified } from './storage/verifiedUsers.js';
import { getVerifiedRole } from './storage/guildStore.js';
import { handlePrefixSync } from './commands/prefix/sync.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const client = new Client({ intents: [GatewayIntentBits.Guilds] });
client.commands = new Collection();

async function loadCommands(dir) {
  for (const file of fs.readdirSync(dir)) {
    if (!file.endsWith(".js")) continue;
    const mod = await import(`file://${path.join(dir, file)}`);
    if (mod.data && mod.execute) client.commands.set(mod.data.name, mod);
  }
}

await loadCommands(path.join(__dirname, "commands"));

client.on("interactionCreate", async (i) => {
  enforceInteractionEmbedColor(i);
  try {
    if (i.isChatInputCommand()) {
      const c = client.commands.get(i.commandName);
      if (c) await c.execute(i);
    } else if (i.isButton() || i.isStringSelectMenu()) {
      await handleButtons(i);
    } else if (i.isModalSubmit()) {
      await handleModals(i);
    }
  } catch (e) {
    // If interaction was already replied/deferred, we can't reply again normally
    if (i.replied || i.deferred) {
      console.error("Interaction error (already acknowledged):", e);
      return;
    }
    console.error("Interaction error:", e);
    Sentry.captureException(e);
    try {
      await i.reply({ content: "❌ An error occurred.", flags: 1 << 6 });
    } catch (replyErr) {
      console.error("Failed to reply to interaction:", replyErr);
    }
  }
});
//Ready Notif
client.once("ready", async () => {
  console.log(`🤖 Logged in as ${client.user.tag}`);
  await startStatusSystem(client);
  const port = process.env.PORT || 9016;
  startDashboard(client, port);
  
  // Custom status
  client.user.setPresence({
    activities: [{ name: "/help | Tournaments Master", type: 2 }],
    status: "dnd"
  });

  // Cleanup expired verification tokens every 5 minutes
  setInterval(() => {
    cleanupExpiredTokens();
  }, 5 * 60 * 1000);

  // Start tournament automation scheduler (non-blocking background job)
  try {
    const { startScheduler } = await import("./utils/tournamentScheduler.js");
    startScheduler(client);
  } catch (e) {
    console.error("Failed to start tournament scheduler:", e);
    Sentry.captureException(e);
  }
});

client.on("guildCreate", async (guild) => {
  try {
    const owner = await guild.fetchOwner();
    if (owner) {
      const welcomeEmbed = new EmbedBuilder()
        .setTitle("🚀 Welcome to Tournaments Master!")
        .setColor(getEmbedColor(guild.id) || 0x5865f2)
        .setDescription(`Thanks for adding me to **${guild.name}**! I'm here to help you run amazing tournaments.`)
        .addFields(
          { name: "🏁 Getting Started", value: "Run `/setup` in your server to see the guided onboarding." },
          { name: "🖥️ Dashboard", value: "Manage everything visually at [our Dashboard](http://bot.vgtournaments.games:9016)" }
        );
      await owner.send(applyGuildEmbedColorToPayload({ embeds: [welcomeEmbed] }, guild.id));
    }
  } catch (err) {
    console.error("Failed to send welcome DM to owner:", err);
    Sentry.captureException(err);
  }
});

client.login(process.env.DISCORD_TOKEN);

client.on('guildMemberAdd', async member => {
  if (!isUserVerified(member.id)) return;

  const roleId = getVerifiedRole(member.guild.id);
  if (!roleId) return;

  const role = member.guild.roles.cache.get(roleId);
  if (!role) return;

  try {
    await member.roles.add(role);
  } catch (err) {
    console.error('Failed to auto-assign verified role:', err);
    Sentry.captureException(err);
  }
});
client.on('messageCreate', async message => {
  await handlePrefixSync(message, client);
});

process.on("SIGTERM", async () => {
  console.log("SIGTERM (host restart)");
  try { const { stopScheduler } = await import("./utils/tournamentScheduler.js"); stopScheduler(); } catch (e) { }
  markRestart();
  await sendShutdownNotice(client, "Restarting", true);
  await Sentry.close(2000);
  process.exit(0);
});

process.on("SIGINT", async () => {
  console.log("SIGINT (manual restart)");
  try { const { stopScheduler } = await import("./utils/tournamentScheduler.js"); stopScheduler(); } catch (e) { }
  markRestart();
  await sendShutdownNotice(client, "Restarting", true);
  await Sentry.close(2000);
  process.exit(0);
});

process.on("uncaughtException", async (err) => {
  console.error("Crash:", err);
  Sentry.captureException(err);
  await sendShutdownNotice(client, "Crash", false);
  await Sentry.close(2000);
  process.exit(1);
});
