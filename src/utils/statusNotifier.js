import { EmbedBuilder, ActivityType } from "discord.js";
import fs from "fs";
import path from "path";
import branding from "../premium/branding.js";
import { getEmbedColor } from "../premium/premiumUtils.js";

/* =========================
   RESTART FLAG
========================= */
const FLAG_FILE = path.resolve("src/utils/.restart");

export function markRestart() {
  try {
    fs.writeFileSync(FLAG_FILE, "1");
  } catch {}
}

function consumeRestartFlag() {
  try {
    if (fs.existsSync(FLAG_FILE)) {
      fs.unlinkSync(FLAG_FILE);
      return true;
    }
  } catch {}
  return false;
}

/* =========================
   START STATUS SYSTEM
========================= */
export async function startStatusSystem(client) {
  const guildId = process.env.STATUS_GUILD_ID;
  const channelId = process.env.STATUS_CHANNEL_ID;
  if (!guildId || !channelId) return;

  const guild = await client.guilds.fetch(guildId).catch(() => null);
  if (!guild) return;

  const channel = guild.channels.cache.get(channelId);
  if (!channel) return;
  const guildColor = getEmbedColor(guildId) || 0x5865f2;

  const wasRestart = consumeRestartFlag();

  /* ---------- RESTARTED ---------- */

  if (wasRestart) {
    const emoji = branding.getEmoji(guildId, "bot_restart") || process.env.EMOJI_RESTART || "🔁";
    await channel.send({
      embeds: [
        new EmbedBuilder()
          .setColor(guildColor)
          .setTitle(`${emoji} Bot Restarted`)
          .setDescription("Tournaments Master has **restarted** successfully.")
          .setAuthor({ name: 'Status Logging'})
          .setTimestamp()
      ]
    });

    // Delay ONLINE after restart
    setTimeout(async () => {
      const emojiOnline = branding.getEmoji(guildId, "bot_online") || process.env.EMOJI_ONLINE || "🟢";
      await channel.send({
        embeds: [
          new EmbedBuilder()
            .setColor(guildColor)
            .setTitle(`${emojiOnline} Bot Online`)
            .setDescription("Tournaments Master is now online.")
            .setAuthor({ name: 'Status Logging'})
            .setTimestamp()
        ]
      });
    }, 6000);
  } else {
    /* ---------- COLD START ---------- */
    const emojiOnline = branding.getEmoji(guildId, "bot_online") || process.env.EMOJI_ONLINE || "🟢";
    await channel.send({
      embeds: [
        new EmbedBuilder()
          .setColor(guildColor)
          .setTitle(`${emojiOnline} Bot Online`)
          .setDescription("Tournaments Master is now online.")
          .setAuthor({ name: 'Status Logging'})    
          .setTimestamp()
      ]
    });
  }

  /* ---------- ROTATING STATUS ---------- */
  const activities = [
    { name: "/help | Tournaments Master", type: ActivityType.Listening },
    { name: "Managing Tournaments", type: ActivityType.Playing },
    { name: "BETA VERSION | v0.5", type: ActivityType.Watching }
  ];

  let i = 0;
  setInterval(() => {
    const a = activities[i % activities.length];
    client.user.setPresence({
      activities: [a],
      status: "dnd"
    });
    i++;
  }, 30_000);
}

/* =========================
   SHUTDOWN / RESTART NOTICE
========================= */
export async function sendShutdownNotice(
  client,
  reason = "Offline",
  isRestart = false
) {
  const guildId = process.env.STATUS_GUILD_ID;
  const channelId = process.env.STATUS_CHANNEL_ID;
  if (!guildId || !channelId) return;

  try {
    const guild = await client.guilds.fetch(guildId);
    const channel = guild.channels.cache.get(channelId);
    if (!channel) return;
    const guildColor = getEmbedColor(guildId) || 0x5865f2;

    // 🟡 Restarting (NOT offline)
    if (isRestart) {
      const emoji = branding.getEmoji(guildId, "bot_restart") || process.env.EMOJI_RESTART || "🔁";
      await channel.send({
        embeds: [
          new EmbedBuilder()
            .setColor(guildColor)
            .setTitle(`${emoji} Bot Restarting`)
            .setDescription("Tournaments Master is restarting…")
            .setAuthor({ name: 'Status Logging'})
            .setTimestamp()
        ]
      });
      return;
    }

    // 🔴 True Offline (crash / shutdown)
    const emojiOff = branding.getEmoji(guildId, "bot_offline") || process.env.EMOJI_OFFLINE || "🔴";
    await channel.send({
      embeds: [
        new EmbedBuilder()
          .setColor(guildColor)
          .setTitle(`${emojiOff} Bot Offline`)
          .setDescription(`Bot is offline.\nReason: **${reason}** \nOur team has been already notified about this and will try to get the bot online as soon as possible.`)
          .setAuthor({ name: 'Status Logging'})
          .setTimestamp()
      ]
    });
  } catch {}
}
