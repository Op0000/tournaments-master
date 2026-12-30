
import "dotenv/config";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { Client, Collection, GatewayIntentBits, EmbedBuilder } from "discord.js";
import { handleButtons } from "./interactions/buttons.js";
import { handleModals } from "./interactions/modals.js";
import { startStatusSystem, sendShutdownNotice } from "./utils/statusNotifier.js";
import { applyGuildEmbedColorToPayload, enforceInteractionEmbedColor } from "./utils/embedColorEnforcer.js";
import { getEmbedColor } from "./premium/premiumUtils.js";
import { REST, Routes } from "discord.js";

import { markRestart } from "./utils/statusNotifier.js";
import { startDashboard } from "./dashboard/server.js";
import { cleanupExpiredTokens } from "./storage/verificationTokens.js";
import { isUserVerified } from './storage/verifiedUsers.js';
import { getVerifiedRole } from './storage/guildStore.js';
import { handlePrefixSync } from './commands/prefix/sync.js';
import { getPublicBaseUrl } from './utils/publicUrl.js';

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

async function registerCommands() {
    const commands = client.commands.map(command =>
        command.data.toJSON()
    );

    const rest = new REST({ version: "10" })
        .setToken(process.env.DISCORD_TOKEN);

    await rest.put(
        Routes.applicationCommands(process.env.CLIENT_ID),
        { body: commands }
    );

    console.log(`✅ Registered ${commands.length} slash commands.`);
}

client.on("interactionCreate", async (i) => {
  enforceInteractionEmbedColor(i);
  try {
    if (i.isAutocomplete()) {
      const c = client.commands.get(i.commandName);
      if (c?.autocomplete) await c.autocomplete(i);
    } else if (i.isChatInputCommand()) {
      const c = client.commands.get(i.commandName);
      if (c) await c.execute(i);
    } else if (i.isButton() || i.isStringSelectMenu() || i.isUserSelectMenu()) {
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
    try {
      await i.reply({ content: "❌ An error occurred.", flags: 1 << 6 });
    } catch (replyErr) {
      console.error("Failed to reply to interaction:", replyErr);
    }
  }
});
await loadCommands(path.join(__dirname, "commands"));
await registerCommands();

//Ready Notif
client.once("ready", async () => {
  console.log(`🤖 Logged in as ${client.user.tag}`);
  await startStatusSystem(client);
  const port = Number(process.env.PORT || process.env.DASHBOARD_PORT || 9016);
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
  }

  // Start premium expiry enforcement job (run on startup + every 24h)
  try {
    const { startPremiumExpiryJob } = await import("./premium/expiryJob.js");
    startPremiumExpiryJob();
  } catch (e) {
    console.error("Failed to start premium expiry job:", e);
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
          { name: "🖥️ Dashboard", value: `Manage everything visually at [our Dashboard](${getPublicBaseUrl()})` }
        );
      await owner.send(applyGuildEmbedColorToPayload({ embeds: [welcomeEmbed] }, guild.id));
    }
  } catch (err) {
    console.error("Failed to send welcome DM to owner:", err);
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
  }
});
client.on('messageCreate', async message => {
  await handlePrefixSync(message, client);
});

process.on("SIGTERM", async () => {
  console.log("SIGTERM (host restart)");
  try {
    const { stopScheduler } = await import("./utils/tournamentScheduler.js");
    stopScheduler();
  } catch (e) { }
  try {
    const { stopPremiumExpiryJob } = await import("./premium/expiryJob.js");
    stopPremiumExpiryJob();
  } catch (e) { }
  markRestart();
  await sendShutdownNotice(client, "Restarting", true);
  process.exit(0);
});

process.on("SIGINT", async () => {
  console.log("SIGINT (manual restart)");
  try {
    const { stopScheduler } = await import("./utils/tournamentScheduler.js");
    stopScheduler();
  } catch (e) { }
  try {
    const { stopPremiumExpiryJob } = await import("./premium/expiryJob.js");
    stopPremiumExpiryJob();
  } catch (e) { }
  markRestart();
  await sendShutdownNotice(client, "Restarting", true);
  process.exit(0);
});

process.on("uncaughtException", async (err) => {
  console.error("Crash:", err);
  await sendShutdownNotice(client, "Crash", false);
  process.exit(1);
});
