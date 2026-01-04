
import {
  SlashCommandBuilder,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
} from "discord.js";
import { loadGuild } from "../storage/guildStore.js";

export const data = new SlashCommandBuilder()
  .setName("leaderboard")
  .setDescription("🏅 View points leaderboard")
  .addIntegerOption(o =>
    o.setName("page")
      .setDescription("Page number (1-10)")
      .setMinValue(1)
      .setMaxValue(10)
  );

export async function execute(interaction) {
  const guildData = loadGuild(interaction.guildId);
  const pointsData = guildData.points || {};

  const entries = Object.entries(pointsData)
    .sort((a, b) => b[1] - a[1]);

  if (!entries.length) {
    return interaction.reply({
      content: "❌ No points have been distributed yet.",
      ephemeral: true,
    });
  }

  const pageSize = 10;
  const pageNum = (interaction.options.getInteger("page") || 1) - 1;
  const totalPages = Math.ceil(entries.length / pageSize);

  if (pageNum >= totalPages) {
    return interaction.reply({
      content: `❌ Page number out of range. Total pages: ${totalPages}`,
      ephemeral: true,
    });
  }

  const pageEntries = entries.slice(pageNum * pageSize, (pageNum + 1) * pageSize);

  const leaderboardText = pageEntries
    .map(
      (entry, i) =>
        `**#${pageNum * pageSize + i + 1}** <@${entry[0]}> — \`${entry[1]} pts\``
    )
    .join("\n");

  const embed = new EmbedBuilder()
    .setAuthor({ name: "Leaderboard", iconURL: "🏅" })
    .setTitle(`💎 Top Points - Page ${pageNum + 1}/${totalPages}`)
    .setColor(0x5865f2)
    .setDescription(leaderboardText)
    .addFields({
      name: "Total Users",
      value: `${entries.length}`,
      inline: true,
    })
    .addFields({
      name: "Total Points",
      value: `${Object.values(pointsData).reduce((a, b) => a + b, 0)}`,
      inline: true,
    })
    .setFooter({ text: `Page ${pageNum + 1} of ${totalPages}` })
    .setTimestamp();

  const buttons = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`leaderboard_prev_${pageNum}`)
      .setLabel("← Previous")
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(pageNum === 0),
    new ButtonBuilder()
      .setCustomId(`leaderboard_next_${pageNum}`)
      .setLabel("Next →")
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(pageNum === totalPages - 1)
  );

  await interaction.reply({
    embeds: [embed],
    components: [buttons],
  });
}
