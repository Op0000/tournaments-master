import { EmbedBuilder, ActivityType } from "discord.js";
import fs from "fs";
import path from "path";
import branding from "../premium/branding.js";
import { getEmbedColor } from "../premium/premiumUtils.js";

/* =========================
   RESTART FLAG
========================= */
const FLAG_FILE = path.resolve("src/utils/.restart");

async function fetchStatusChannel(client) {
  const channelId = process.env.STATUS_CHANNEL_ID;
  if (!channelId) {
    console.warn("Status notifications disabled: STATUS_CHANNEL_ID is not configured.");
    return null;
  }

  try {
    const channel = await client.channels.fetch(channelId);
    if (!channel?.guildId || !channel.isTextBased() || typeof channel.send !== "function") {
      console.warn(`Status notifications unavailable: channel ${channelId} is not a sendable guild text channel.`);
      return null;
    }
    return channel;
  } catch (error) {
    console.error(`Failed to fetch status notification channel ${channelId}:`, error);
    return null;
  }
}

export function markRestart() {
  try {
    fs.writeFileSync(FLAG_FILE, "1");
  } catch {}
}

function hasRestartFlag() {
  try {
    return fs.existsSync(FLAG_FILE);
  } catch {}
  return false;
}

function consumeRestartFlag() {
  try {
    fs.unlinkSync(FLAG_FILE);
  } catch {}
}

/* =========================
   START STATUS SYSTEM
========================= */
export async function startStatusSystem(client) {
  const channel = await fetchStatusChannel(client);
  if (!channel) return;
  const guildId = process.env.STATUS_GUILD_ID || channel.guildId;
  const guildColor = getEmbedColor(guildId) || 0x5865f2;

  const wasRestart = hasRestartFlag();

  try {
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
      consumeRestartFlag();

      setTimeout(async () => {
        const emojiOnline = branding.getEmoji(guildId, "bot_online") || process.env.EMOJI_ONLINE || "🟢";
        try {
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
        } catch (error) {
          console.error(`Failed to send online status to channel ${channel.id}:`, error);
        }
      }, 6000);
    } else {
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
  } catch (error) {
    console.error(`Failed to send startup status to channel ${channel.id}:`, error);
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
  const channel = await fetchStatusChannel(client);
  if (!channel) return;

  const guildId = process.env.STATUS_GUILD_ID || channel.guildId;
  const guildColor = getEmbedColor(guildId) || 0x5865f2;
  try {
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
  } catch (error) {
    console.error(`Failed to send shutdown status to channel ${channel.id}:`, error);
  }
}
