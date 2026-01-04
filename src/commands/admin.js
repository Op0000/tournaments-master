import {
  SlashCommandBuilder,
  EmbedBuilder,
  PermissionFlagsBits,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
} from "discord.js";
import { loadGuild, saveGuild } from "../storage/guildStore.js";

export const data = new SlashCommandBuilder()
  .setName("admin")
  .setDescription("Admin & server management")
  .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)

  // PREFIX
  .addSubcommand(s =>
    s.setName("prefix")
      .setDescription("Set server prefix")
      .addStringOption(o =>
        o.setName("prefix")
          .setDescription("New prefix (1-5 characters)")
          .setRequired(true)
      )
  )

  // SETTINGS
  .addSubcommand(s =>
    s.setName("settings")
      .setDescription("View server settings")
  )

  // BACKUP
  .addSubcommand(s =>
    s.setName("backup")
      .setDescription("Backup server data")
  )

  // RESET
  .addSubcommand(s =>
    s.setName("reset")
      .setDescription("Reset server data")
      .addStringOption(o =>
        o.setName("category")
          .setDescription("What to reset")
          .setRequired(true)
          .addChoices(
            { name: "Tournaments Only", value: "tournaments" },
            { name: "Points Only", value: "points" },
            { name: "All Data", value: "all" }
          )
      )
  )

  // STATS
  .addSubcommand(s =>
    s.setName("stats")
      .setDescription("View server statistics")
  );

export async function execute(interaction) {
  const sub = interaction.options.getSubcommand();
  const guildData = loadGuild(interaction.guildId);

  const embed = new EmbedBuilder()
    .setAuthor({ name: "Admin Panel", iconURL: "⚙️" });

  /* ---------- PREFIX ---------- */
  if (sub === "prefix") {
    const prefix = interaction.options.getString("prefix");

    if (prefix.length > 5) {
      return interaction.reply({
        content: "❌ Prefix must be 5 characters or less.",
        ephemeral: true,
      });
    }

    guildData.prefix = prefix;
    saveGuild(interaction.guildId, guildData);

    embed
      .setTitle("✅ Prefix Updated")
      .setColor(0x57f287)
      .addFields(
        { name: "New Prefix", value: `\`${prefix}\``, inline: true },
        { name: "Server", value: interaction.guild.name, inline: true }
      )
      .setTimestamp();

    await interaction.reply({ embeds: [embed] });
  }

  /* ---------- SETTINGS ---------- */
  if (sub === "settings") {
    const tournaments = Object.keys(guildData.tournaments || {}).length;
    const pointsUsers = Object.keys(guildData.points || {}).length;

    embed
      .setTitle("⚙️ Server Settings")
      .setColor(0x5865f2)
      .setThumbnail(interaction.guild.iconURL({ size: 256 }))
      .addFields(
        { name: "Server", value: interaction.guild.name, inline: true },
        { name: "Members", value: `${interaction.guild.memberCount}`, inline: true },
        { name: "Prefix", value: `\`${guildData.prefix || "/"}\``, inline: true },
        { name: "Active Tournaments", value: `${tournaments}`, inline: true },
        { name: "Users with Points", value: `${pointsUsers}`, inline: true },
        { name: "Verification", value: guildData.verification?.enabled ? "✅ Enabled" : "❌ Disabled", inline: true }
      )
      .setTimestamp();

    await interaction.reply({ embeds: [embed] });
  }

  /* ---------- BACKUP ---------- */
  if (sub === "backup") {
    const backupData = JSON.stringify(guildData, null, 2);
    const timestamp = new Date().toISOString().split("T")[0];

    embed
      .setTitle("💾 Backup Created")
      .setColor(0x57f287)
      .setDescription(`Guild data backed up successfully.`)
      .addFields(
        { name: "Tournaments", value: `${Object.keys(guildData.tournaments || {}).length}`, inline: true },
        { name: "Data Points", value: `${Object.keys(guildData.points || {}).length}`, inline: true },
        { name: "Backup Date", value: timestamp, inline: true }
      )
      .setTimestamp();

    await interaction.reply({ embeds: [embed] });

    // Create text file for download
    const attachment = Buffer.from(backupData, "utf-8");
    await interaction.followUp({
      content: `Backup file for ${interaction.guild.name}`,
      files: [{ attachment, name: `backup_${interaction.guildId}_${timestamp}.json` }],
    });
  }

  /* ---------- RESET ---------- */
  if (sub === "reset") {
    const category = interaction.options.getString("category");

    const confirmButton = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`admin_reset_confirm_${category}`)
        .setLabel("Confirm Reset")
        .setStyle(ButtonStyle.Danger),
      new ButtonBuilder()
        .setCustomId("admin_reset_cancel")
        .setLabel("Cancel")
        .setStyle(ButtonStyle.Secondary)
    );

    const confirmEmbed = new EmbedBuilder()
      .setTitle("⚠️ Confirm Data Reset")
      .setColor(0xfee75c)
      .setDescription(`Are you sure you want to reset ${category}? This action cannot be undone.`)
      .addFields(
        { name: "Category", value: category.toUpperCase(), inline: true },
        { name: "Server", value: interaction.guild.name, inline: true }
      );

    await interaction.reply({
      embeds: [confirmEmbed],
      components: [confirmButton],
      ephemeral: true,
    });
  }

  /* ---------- STATS ---------- */
  if (sub === "stats") {
    const tournaments = guildData.tournaments || {};
    const points = guildData.points || {};

    const activeTournaments = Object.values(tournaments).filter(t => t.lifecycle === "open").length;
    const completedTournaments = Object.values(tournaments).filter(t => t.lifecycle === "closed").length;
    const totalPlayers = new Set(
      Object.values(tournaments).flatMap(t => t.players || [])
    ).size;

    const topPoints = Object.entries(points)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);

    embed
      .setTitle("📊 Server Statistics")
      .setColor(0x5865f2)
      .addFields(
        { name: "Active Tournaments", value: `${activeTournaments}`, inline: true },
        { name: "Completed Tournaments", value: `${completedTournaments}`, inline: true },
        { name: "Total Players", value: `${totalPlayers}`, inline: true },
        { name: "Users with Points", value: `${Object.keys(points).length}`, inline: true },
        { name: "Total Points Distributed", value: `${Object.values(points).reduce((a, b) => a + b, 0)}`, inline: true },
        { name: "Creation Date", value: new Date(interaction.guild.createdTimestamp).toLocaleDateString(), inline: true }
      );

    if (topPoints.length > 0) {
      embed.addFields({
        name: "Top Points",
        value: topPoints
          .map((u, i) => `${i + 1}. <@${u[0]}> — ${u[1]} pts`)
          .join("\n"),
      });
    }

    embed.setTimestamp();

    await interaction.reply({ embeds: [embed] });
  }
}
