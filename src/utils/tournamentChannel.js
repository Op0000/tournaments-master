import {
  ChannelType,
  PermissionFlagsBits,
  EmbedBuilder
} from "discord.js";

// Default tournament rules
const DEFAULT_RULES = [
  "🎮 Be respectful to all participants",
  "⏰ Be on time for your scheduled matches",
  "🚫 No cheating, hacking, or exploiting",
  "📱 Report match results promptly",
  "🤝 Follow fair play guidelines",
  "📞 Contact admins for disputes",
  "❌ No toxic behavior or harassment",
  "✅ Follow all game-specific rules"
];

/**
 * Creates a private tournament channel with info embed
 * @param {Guild} guild - Discord guild
 * @param {Object} tournament - Tournament data
 * @param {string} organizerId - User ID of the organizer
 * @returns {Promise<{channelId: string, messageId: string}>}
 */
import branding from "../premium/branding.js";
import { getEmbedColor, getEmbedFooter } from "../premium/premiumUtils.js";
import { getTournamentRegisteredPlayerCount } from "./tournamentRoster.js";

function getSafeImageUrl(value) {
  if (!value || typeof value !== "string") return null;
  try {
    const parsed = new URL(value.trim());
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export async function createTournamentChannel(guild, tournament, organizerId) {
  const botMember = guild.members.me;

  if (!botMember) {
    throw new Error("Bot is not a member of this guild");
  }

  // Check bot permissions
  if (!botMember.permissions.has(PermissionFlagsBits.ManageChannels)) {
    throw new Error("Bot lacks ManageChannels permission");
  }

  // Create private channel
  const channel = await guild.channels.create({
    name: `🏆-${tournament.name.toLowerCase().replace(/\s+/g, "-").substring(0, 90)}`,
    type: ChannelType.GuildText,
    topic: `Tournament: ${tournament.name} | ID: ${tournament.id} | Status: ${tournament.lifecycle}`,
    permissionOverwrites: [
      {
        id: guild.roles.everyone.id,
        deny: [PermissionFlagsBits.ViewChannel]
      },
      {
        id: botMember.id,
        allow: [
          PermissionFlagsBits.ViewChannel,
          PermissionFlagsBits.SendMessages,
          PermissionFlagsBits.SendMessagesInThreads,
          PermissionFlagsBits.CreatePrivateThreads,
          PermissionFlagsBits.ManageThreads,
          PermissionFlagsBits.EmbedLinks,
          PermissionFlagsBits.ManageMessages,
          PermissionFlagsBits.ManageChannels
        ]
      },
      {
        id: organizerId,
        allow: [
          PermissionFlagsBits.ViewChannel,
          PermissionFlagsBits.SendMessages,
          PermissionFlagsBits.SendMessagesInThreads,
          PermissionFlagsBits.CreatePrivateThreads,
          PermissionFlagsBits.ManageThreads,
          PermissionFlagsBits.ReadMessageHistory,
          PermissionFlagsBits.ManageMessages
        ]
      }
    ]
  });

  // Create tournament info embed
  const infoEmbed = buildTournamentEmbed(tournament, guild.id);

  // Send and pin the info message
  const message = await channel.send({ embeds: [infoEmbed] });
  await message.pin();

  // Send rules embed
  const rulesEmbed = buildRulesEmbed(tournament, guild.id);
  const rulesMessage = await channel.send({ embeds: [rulesEmbed] });
  await rulesMessage.pin();

  // Welcome message
  const welcomeEmoji = branding.getEmoji(guild.id, "announce_info") || "🎉";
  await channel.send({
    content: `${welcomeEmoji} **Welcome to the ${tournament.name} tournament channel!**\n\nThis is your hub for all tournament information and updates. Registered players will automatically gain access here.\n\n<@${organizerId}> is the tournament organizer.`
  });

  const groupThreads = await ensureTournamentGroupThreads(guild, channel.id, tournament.groups || 0, organizerId);

  return {
    channelId: channel.id,
    messageId: message.id,
    rulesMessageId: rulesMessage.id,
    groupThreads
  };
}

function getGroupLetter(index) {
  let value = Number(index) + 1;
  let label = "";

  while (value > 0) {
    const remainder = (value - 1) % 26;
    label = String.fromCharCode(65 + remainder) + label;
    value = Math.floor((value - 1) / 26);
  }

  return label;
}

function getGroupThreadName(index) {
  return `Group ${getGroupLetter(index)}`;
}

export function normalizeGroupInput(value) {
  if (!value || typeof value !== "string") return null;

  const cleaned = value.trim().toUpperCase();
  if (!cleaned) return null;

  if (/^\d+$/.test(cleaned)) {
    const number = Number(cleaned);
    if (number <= 0) return null;
    return getGroupLetter(number - 1);
  }

  const letterMatch = cleaned.match(/[A-Z]+/);
  return letterMatch ? letterMatch[0] : null;
}

/**
 * Ensure group threads exist for a tournament text channel.
 * Returns a map: { A: threadId, B: threadId, ... }
 */
export async function ensureTournamentGroupThreads(guild, channelId, groupsCount, organizerId = null) {
  try {
    const parsedGroups = Number(groupsCount) || 0;
    if (parsedGroups <= 0) return {};

    const channel = await guild.channels.fetch(channelId);
    if (!channel || !channel.threads || !channel.threads.create) return {};

    const activeThreads = await channel.threads.fetchActive();
    const threadMap = {};

    for (let index = 0; index < parsedGroups; index++) {
      const groupLetter = getGroupLetter(index);
      const expectedName = getGroupThreadName(index);

      let thread = activeThreads.threads.find(t => t.name === expectedName);

      if (!thread) {
        try {
          thread = await channel.threads.create({
            name: expectedName,
            type: ChannelType.PrivateThread,
            invitable: false,
            reason: `Auto-created for tournament grouping (${expectedName})`
          });
        } catch (threadError) {
          console.error(`Failed to create thread ${expectedName}:`, threadError);
          continue;
        }
      }

      if (thread?.id && organizerId) {
        try {
          await thread.members.add(organizerId);
        } catch (memberError) {
          console.error(`Failed to add organizer to ${expectedName}:`, memberError);
        }
      }

      if (thread?.id) {
        threadMap[groupLetter] = thread.id;
      }
    }

    return threadMap;
  } catch (error) {
    console.error("Failed to ensure tournament group threads:", error);
    return {};
  }
}

export function getGroupChoices(count) {
  const parsedCount = Number(count) || 0;
  if (parsedCount <= 0) return [];

  const choices = [];
  for (let index = 0; index < parsedCount; index++) {
    const letter = getGroupLetter(index);
    choices.push({
      name: `Group ${letter} (${index + 1})`,
      value: letter
    });
  }
  return choices;
}

/**
 * Build tournament info embed
 * @param {Object} tournament - Tournament data
 * @returns {EmbedBuilder}
 */
export function buildTournamentEmbed(tournament, guildId) {
  // lifecycle emoji comes from branding (per guild) with fallbacks
  const statusName = tournament.lifecycle === "open" ? "status_open" : tournament.lifecycle === "started" ? "status_started" : "status_ended";
  const statusEmoji = branding.getEmoji(guildId, statusName) || (tournament.lifecycle === "open" ? "🟢" : tournament.lifecycle === "started" ? "🟡" : "🔴");

  // color and footer from premium branding (with plan fallbacks)
  const color = getEmbedColor(guildId) || (tournament.lifecycle === "open" ? 0x57f287 : tournament.lifecycle === "started" ? 0xfee75c : 0xed4245);
  const footer = getEmbedFooter(guildId) || { text: "Tournament info auto-updated • Use /tournament join to participate" };
  const custom = branding.getCustomization(guildId) || {};
  const customAvatar = custom.avatarUrl || custom.logoUrl || null;

  const embed = new EmbedBuilder()
    .setTitle(`🏆 ${tournament.name}`)
    .setColor(color)
    .setDescription(tournament.description || "No description provided.")
    .addFields(
      { name: "📋 Tournament ID", value: `\`${tournament.id}\``, inline: true },
      { name: "📊 Status", value: `${statusEmoji} ${tournament.lifecycle.toUpperCase()}`, inline: true },
      { name: "👥 Players", value: `${getTournamentRegisteredPlayerCount(tournament)}/${tournament.maxSlots === 0 ? "∞" : tournament.maxSlots}`, inline: true },
      { name: "🎯 Groups", value: `${tournament.groups || "N/A"}`, inline: true },
      { name: "🏅 Prize", value: tournament.prize || "TBA", inline: true },
      { name: "� Paid Entry", value: tournament.isPaid ? "Yes" : "No", inline: true },
      { name: "🔒 Password Protected", value: tournament.pass ? "Yes" : "No", inline: true },
      { name: "�📅 Created", value: tournament.createdAt ? `<t:${Math.floor(new Date(tournament.createdAt).getTime() / 1000)}:R>` : "Unknown", inline: true }
    )
    .setFooter(footer)
    .setTimestamp();

  if (custom.customName || customAvatar) {
    embed.setAuthor({
      name: custom.customName || "Tournament Hub",
      iconURL: customAvatar || undefined
    });
  }

  if (custom.customBio) {
    embed.addFields({ name: "🏷️ Guild Bio", value: custom.customBio, inline: false });
  }

  // Add player list if there are players
  if (tournament.players && tournament.players.length > 0) {
    const playerList = tournament.players
      .slice(0, 15)
      .map((p, i) => {
        if (!p) return `${i + 1}. Unknown`;
        if (typeof p === 'string') return `${i + 1}. <@${p}>`;
        const teammatesText = p.teammates && p.teammates.length ? ` • ${p.teammates.join(', ')}` : '';
        const slotText = p.slot ? `Slot ${p.slot}` : `Slot ${i + 1}`;
        return `${i + 1}. <@${p.userId}> — ${slotText} • \`${p.ingameId || '—'}\` • ${p.rank || '—'} • ${p.mode ? p.mode.toUpperCase() : '—'}${teammatesText}`;
      })
      .join("\n");
    
    embed.addFields({
      name: `📋 Registered Players (${getTournamentRegisteredPlayerCount(tournament)})`,
      value: playerList + (tournament.players.length > 15 ? `\n... and ${tournament.players.length - 15} more` : "")
    });
  }

  // Show last triggerer information if available
  if (tournament.lastTriggeredBy) {
    const t = tournament.lastTriggeredBy;
    let label = "Trigger";
    let value = "Unknown";

    if (t.type === "admin") {
      value = `${t.id ? `<@${t.id}>` : 'Admin'} • ${t.reason || 'manual'}`;
    } else if (t.type === "player") {
      value = `${t.id ? `<@${t.id}>` : 'Player'} • ${t.reason || 'player action'}`;
    } else {
      value = `Automation • ${t.reason || 'scheduled'}`;
    }

    if (t.at) {
      const ts = Math.floor(new Date(t.at).getTime() / 1000);
      value += ` • <t:${ts}:R>`;
    }

    embed.addFields({ name: `🔔 Last Trigger`, value, inline: false });
  }

  // images: tournament.bannerUrl (per tournament) falls back to guild banner/logo
  const imageUrl = getSafeImageUrl(tournament.bannerUrl) || getSafeImageUrl(custom.bannerUrl) || getSafeImageUrl(custom.logoUrl) || null;
  if (imageUrl) embed.setImage(imageUrl);

  return embed;
}

/**
 * Build rules embed
 * @param {Object} tournament - Tournament data
 * @returns {EmbedBuilder}
 */
export function buildRulesEmbed(tournament, guildId) {
  const rules = tournament.rules && tournament.rules.length > 0 
    ? tournament.rules 
    : DEFAULT_RULES;

  const footer = getEmbedFooter(guildId) || { text: "Please read and follow all rules • Violations may result in disqualification" };
  const color = getEmbedColor(guildId) || 0x5865f2;

  const embed = new EmbedBuilder()
    .setTitle("📜 Tournament Rules")
    .setColor(color)
    .setDescription(rules.map((rule, i) => `**${i + 1}.** ${rule}`).join("\n\n"))
    .setFooter(footer)
    .setTimestamp();

  return embed;
}

/**
 * Grant a player access to the tournament channel
 * @param {Guild} guild - Discord guild
 * @param {string} channelId - Channel ID
 * @param {string} userId - User ID to grant access
 * @returns {Promise<boolean>}
 */
export async function grantPlayerAccess(guild, channelId, userId) {
  try {
    const channel = await guild.channels.fetch(channelId);
    if (!channel) return false;

    await channel.permissionOverwrites.edit(userId, {
      ViewChannel: true,
      SendMessages: true,
      ReadMessageHistory: true
    });

    // Send welcome message for new player
    await channel.send({
      content: `🎮 <@${userId}> has joined the tournament! Welcome aboard! 🎉`
    });

    return true;
  } catch (err) {
    console.error("Error granting player access:", err);
    return false;
  }
}

/**
 * Revoke a player's access to the tournament channel
 * @param {Guild} guild - Discord guild
 * @param {string} channelId - Channel ID
 * @param {string} userId - User ID to revoke access
 * @returns {Promise<boolean>}
 */
export async function revokePlayerAccess(guild, channelId, userId) {
  try {
    const channel = await guild.channels.fetch(channelId);
    if (!channel) return false;

    await channel.permissionOverwrites.delete(userId);

    await channel.send({
      content: `👋 <@${userId}> has left the tournament.`
    });

    return true;
  } catch (err) {
    console.error("Error revoking player access:", err);
    return false;
  }
}

/**
 * Update the pinned tournament info message
 * @param {Guild} guild - Discord guild
 * @param {string} channelId - Channel ID
 * @param {string} messageId - Message ID to update
 * @param {Object} tournament - Updated tournament data
 * @returns {Promise<boolean>}
 */
export async function updateTournamentInfo(guild, channelId, messageId, tournament) {
  try {
    const channel = await guild.channels.fetch(channelId);
    if (!channel) return false;

    const message = await channel.messages.fetch(messageId);
    if (!message) return false;

    const embed = buildTournamentEmbed(tournament, guild.id);
    await message.edit({ embeds: [embed] });

    // Update channel topic
    await channel.setTopic(`Tournament: ${tournament.name} | ID: ${tournament.id} | Status: ${tournament.lifecycle}`);

    return true;
  } catch (err) {
    console.error("Error updating tournament info:", err);
    return false;
  }
}

/**
 * Send announcement to tournament channel
 * @param {Guild} guild - Discord guild
 * @param {string} channelId - Channel ID
 * @param {string} message - Announcement message
 * @param {string} type - Type of announcement (info, warning, success, error)
 * @param {'none'|'here'|'everyone'} mention - Mention strategy
 * @returns {Promise<boolean>}
 */
export async function sendTournamentAnnouncement(guild, channelId, message, type = "info", mention = "here") {
  try {
    const channel = await guild.channels.fetch(channelId);
    if (!channel) return false;

      const colors = {
      info: getEmbedColor(guild.id) || 0x5865f2,
      warning: getEmbedColor(guild.id) || 0xfee75c,
      success: getEmbedColor(guild.id) || 0x57f287,
      error: getEmbedColor(guild.id) || 0xed4245
    };

    const emojis = {
      info: branding.getEmoji(guild.id, "announce_info") || "ℹ️",
      warning: branding.getEmoji(guild.id, "announce_warning") || "⚠️",
      success: branding.getEmoji(guild.id, "announce_success") || "✅",
      error: branding.getEmoji(guild.id, "announce_error") || "❌"
    };

    const embed = new EmbedBuilder()
      .setTitle(`${emojis[type]} Tournament Announcement`)
      .setColor(colors[type])
      .setDescription(message)
      .setTimestamp();

    const mentionContent = mention === "everyone"
      ? "@everyone"
      : mention === "here"
        ? "@here"
        : null;

    if (mentionContent) {
      await channel.send({ content: mentionContent, embeds: [embed] });
    } else {
      await channel.send({ embeds: [embed] });
    }

    return true;
  } catch (err) {
    console.error("Error sending announcement:", err);
    return false;
  }
}

/**
 * Delete tournament channel
 * @param {Guild} guild - Discord guild
 * @param {string} channelId - Channel ID
 * @returns {Promise<boolean>}
 */
export async function deleteTournamentChannel(guild, channelId) {
  try {
    const channel = await guild.channels.fetch(channelId);
    if (!channel) return false;

    await channel.delete("Tournament ended/deleted");
    return true;
  } catch (err) {
    console.error("Error deleting tournament channel:", err);
    return false;
  }
}

export { DEFAULT_RULES };
