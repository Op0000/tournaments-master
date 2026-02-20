/**
 * Manage Premium Keys Command
 * Owner command to view and manage premium keys
 */

import { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, StringSelectMenuBuilder, ButtonBuilder, ButtonStyle } from "discord.js";
import { getKeysByOwner, getKeysByUser, deleteKey } from "../storage/premiumKeys.js";

export const ownerOnly = true;
const OWNER_ID = process.env.OWNER_ID;

export const data = new SlashCommandBuilder()
  .setName("managekeys")
  .setDescription("🔐 Manage premium keys (Owner only)")
  .addSubcommand(sub =>
    sub
      .setName("list")
      .setDescription("List all keys you've generated")
  )
  .addSubcommand(sub =>
    sub
      .setName("userkeys")
      .setDescription("View all keys for a user")
      .addUserOption(opt =>
        opt
          .setName("user")
          .setDescription("The user to check keys for")
          .setRequired(true)
      )
  )
  .addSubcommand(sub =>
    sub
      .setName("delete")
      .setDescription("Delete a specific key")
      .addStringOption(opt =>
        opt
          .setName("keycode")
          .setDescription("The key code to delete")
          .setRequired(true)
      )
  );

export async function execute(interaction) {
  try {
    // Check if user is owner
    if (interaction.user.id !== OWNER_ID) {
      return interaction.reply({
        content: "❌ Only the bot owner can manage premium keys.",
        flags: 1 << 6
      });
    }

    const subcommand = interaction.options.getSubcommand();

    switch (subcommand) {
      case "list":
        return handleList(interaction);
      case "userkeys":
        return handleUserKeys(interaction);
      case "delete":
        return handleDelete(interaction);
      default:
        return interaction.reply({ content: "Unknown subcommand.", flags: 1 << 6 });
    }
  } catch (error) {
    console.error("Error in managekeys command:", error);
    return interaction.reply({
      content: "❌ An error occurred while managing keys.",
      ephemeral: true
    });
  }
}

async function handleList(interaction) {
  const keys = getKeysByOwner(interaction.user.id);

  if (keys.length === 0) {
    return interaction.reply({
      content: "📭 You haven't generated any keys yet.",
      ephemeral: true
    });
  }

  // Create pagination for keys
  const embed = new EmbedBuilder()
    .setColor(0x5865F2)
    .setTitle("🔑 Your Generated Premium Keys")
    .setDescription(`Total keys generated: **${keys.length}**`)
    .setTimestamp();

  let usedCount = 0;
  let pendingCount = 0;
  let expiredCount = 0;

  keys.forEach((key, index) => {
    const isUsed = key.usedAt !== null;
    const isExpired = new Date(key.expiresAt) < new Date();
    const durationDays = key.durationDays === 7 ? 7 : 30;
    
    if (isUsed) usedCount++;
    else if (isExpired) expiredCount++;
    else pendingCount++;

    const status = isUsed ? "✅ Used" : isExpired ? "❌ Expired" : "⏳ Pending";
    const value = 
      `Plan: **${key.plan}**\n` +
      `Duration: **${durationDays} days**\n` +
      `Status: ${status}\n` +
      `Created: <t:${Math.floor(new Date(key.createdAt).getTime() / 1000)}:R>\n` +
      `Expires: <t:${Math.floor(new Date(key.expiresAt).getTime() / 1000)}:R>` +
      (isUsed ? `\nUsed in: <@${key.usedInGuild}> on <t:${Math.floor(new Date(key.usedAt).getTime() / 1000)}:f>` : "");

    embed.addFields({
      name: `Key #${index + 1} - \`${key.code.substring(0, 8)}...\``,
      value: value,
      inline: false
    });
  });

  embed.addFields({
    name: "Summary",
    value: `✅ Used: ${usedCount} | ⏳ Pending: ${pendingCount} | ❌ Expired: ${expiredCount}`,
    inline: false
  });

  return interaction.reply({
    embeds: [embed],
    ephemeral: true
  });
}

async function handleUserKeys(interaction) {
  const targetUser = interaction.options.getUser("user");
  const keys = getKeysByUser(targetUser.id);

  if (keys.length === 0) {
    return interaction.reply({
      content: `📭 **${targetUser.tag}** has no keys assigned to them.`,
      ephemeral: true
    });
  }

  const embed = new EmbedBuilder()
    .setColor(0x5865F2)
    .setTitle(`🔑 Keys for ${targetUser.tag}`)
    .setThumbnail(targetUser.displayAvatarURL())
    .setDescription(`Total keys: **${keys.length}**`)
    .setTimestamp();

  keys.forEach((key, index) => {
    const isUsed = key.usedAt !== null;
    const isExpired = new Date(key.expiresAt) < new Date();
    const durationDays = key.durationDays === 7 ? 7 : 30;
    
    const status = isUsed ? "✅ Used" : isExpired ? "❌ Expired" : "⏳ Pending";
    const value = 
      `Plan: **${key.plan}**\n` +
      `Duration: **${durationDays} days**\n` +
      `Status: ${status}\n` +
      `Created: <t:${Math.floor(new Date(key.createdAt).getTime() / 1000)}:R>` +
      (isUsed ? `\nUsed in Guild ID: ${key.usedInGuild}` : "");

    embed.addFields({
      name: `Key #${index + 1} - ${status}`,
      value: value,
      inline: false
    });
  });

  return interaction.reply({
    embeds: [embed],
    ephemeral: true
  });
}

async function handleDelete(interaction) {
  const keyCode = interaction.options.getString("keycode").trim();

  const success = deleteKey(keyCode);

  if (!success) {
    return interaction.reply({
      content: `❌ Key \`${keyCode}\` not found.`,
      ephemeral: true
    });
  }

  const embed = new EmbedBuilder()
    .setColor(0xed4245)
    .setTitle("🗑️ Key Deleted")
    .setDescription(`Key \`${keyCode.substring(0, 8)}...\` has been permanently deleted.`)
    .setTimestamp();

  return interaction.reply({
    embeds: [embed],
    ephemeral: true
  });
}
