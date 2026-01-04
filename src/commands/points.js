
import {
  SlashCommandBuilder,
  EmbedBuilder,
  PermissionFlagsBits,
} from "discord.js";
import { loadGuild, saveGuild } from "../storage/guildStore.js";

export const data = new SlashCommandBuilder()
  .setName("points")
  .setDescription("💎 Points & rewards management")
  .addSubcommand(s =>
    s.setName("add")
      .setDescription("Add points to a user")
      .addUserOption(o =>
        o.setName("user")
          .setDescription("User to reward")
          .setRequired(true)
      )
      .addIntegerOption(o =>
        o.setName("amount")
          .setDescription("Points to add")
          .setRequired(true)
          .setMinValue(1)
      )
      .addStringOption(o =>
        o.setName("reason")
          .setDescription("Reason for points")
      )
  )
  .addSubcommand(s =>
    s.setName("remove")
      .setDescription("Remove points from a user")
      .addUserOption(o =>
        o.setName("user")
          .setDescription("User to remove points from")
          .setRequired(true)
      )
      .addIntegerOption(o =>
        o.setName("amount")
          .setDescription("Points to remove")
          .setRequired(true)
          .setMinValue(1)
      )
      .addStringOption(o =>
        o.setName("reason")
          .setDescription("Reason for removal")
      )
  )
  .addSubcommand(s =>
    s.setName("view")
      .setDescription("View user points")
      .addUserOption(o =>
        o.setName("user")
          .setDescription("User to check (default: yourself)")
      )
  )
  .addSubcommand(s =>
    s.setName("set")
      .setDescription("Set exact points for a user")
      .addUserOption(o =>
        o.setName("user")
          .setDescription("User to set points for")
          .setRequired(true)
      )
      .addIntegerOption(o =>
        o.setName("amount")
          .setDescription("Points to set")
          .setRequired(true)
          .setMinValue(0)
      )
  )
  .addSubcommand(s =>
    s.setName("reset")
      .setDescription("Reset all points")
  );

export async function execute(interaction) {
  const guildData = loadGuild(interaction.guildId);
  guildData.points ??= {};

  const sub = interaction.options.getSubcommand();
  const user = interaction.options.getUser("user") || interaction.user;
  const reason = interaction.options.getString("reason") || "No reason provided";

  const embed = new EmbedBuilder()
    .setAuthor({ name: "Points System", iconURL: "💎" });

  // Permission check for mutations
  if (["add", "remove", "set", "reset"].includes(sub)) {
    if (!interaction.member.permissions.has(PermissionFlagsBits.ManageGuild)) {
      return interaction.reply({
        content: "❌ Admin only. You need `Manage Guild` permission.",
        ephemeral: true,
      });
    }
  }

  guildData.points[user.id] ??= 0;

  /* ---------- ADD ---------- */
  if (sub === "add") {
    const amount = interaction.options.getInteger("amount");
    guildData.points[user.id] += amount;
    saveGuild(interaction.guildId, guildData);

    embed
      .setTitle("✅ Points Added")
      .setColor(0x57f287)
      .addFields(
        { name: "User", value: `${user.tag}`, inline: true },
        { name: "Amount Added", value: `+${amount}`, inline: true },
        { name: "Total Points", value: `${guildData.points[user.id]}`, inline: true },
        { name: "Reason", value: reason }
      )
      .setTimestamp();

    return interaction.reply({ embeds: [embed] });
  }

  /* ---------- REMOVE ---------- */
  if (sub === "remove") {
    const amount = interaction.options.getInteger("amount");
    const previousPoints = guildData.points[user.id];
    guildData.points[user.id] = Math.max(0, guildData.points[user.id] - amount);
    const removed = previousPoints - guildData.points[user.id];

    saveGuild(interaction.guildId, guildData);

    embed
      .setTitle("✅ Points Removed")
      .setColor(0xfee75c)
      .addFields(
        { name: "User", value: `${user.tag}`, inline: true },
        { name: "Amount Removed", value: `-${removed}`, inline: true },
        { name: "Remaining Points", value: `${guildData.points[user.id]}`, inline: true },
        { name: "Reason", value: reason }
      )
      .setTimestamp();

    return interaction.reply({ embeds: [embed] });
  }

  /* ---------- VIEW ---------- */
  if (sub === "view") {
    embed
      .setTitle("💎 User Points")
      .setColor(0x5865f2)
      .setThumbnail(user.displayAvatarURL({ size: 256 }))
      .addFields(
        { name: "User", value: `${user.tag}`, inline: true },
        { name: "Points", value: `${guildData.points[user.id]}`, inline: true }
      )
      .setTimestamp();

    return interaction.reply({ embeds: [embed] });
  }

  /* ---------- SET ---------- */
  if (sub === "set") {
    const amount = interaction.options.getInteger("amount");
    const previousPoints = guildData.points[user.id];
    guildData.points[user.id] = amount;
    saveGuild(interaction.guildId, guildData);

    embed
      .setTitle("✅ Points Updated")
      .setColor(0x57f287)
      .addFields(
        { name: "User", value: `${user.tag}`, inline: true },
        { name: "Previous", value: `${previousPoints}`, inline: true },
        { name: "New Total", value: `${amount}`, inline: true }
      )
      .setTimestamp();

    return interaction.reply({ embeds: [embed] });
  }

  /* ---------- RESET ---------- */
  if (sub === "reset") {
    const count = Object.keys(guildData.points).length;
    guildData.points = {};
    saveGuild(interaction.guildId, guildData);

    embed
      .setTitle("⚠️ Points Reset")
      .setColor(0xfee75c)
      .setDescription("All points have been reset to 0.")
      .addFields({ name: "Users Affected", value: `${count}`, inline: true })
      .setTimestamp();

    return interaction.reply({ embeds: [embed] });
  }
}
