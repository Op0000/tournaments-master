import {
  SlashCommandBuilder,
  EmbedBuilder,
  ChannelType,
  PermissionFlagsBits,
} from "discord.js";

const BUG_REPORT_CHANNEL_ID = "1455235229475147920";

export const data = new SlashCommandBuilder()
  .setName("bugreport")
  .setDescription("Report a bug to the developers")
  .setDMPermission(true)
  .addStringOption((option) =>
    option
      .setName("report")
      .setDescription("Describe the bug you found")
      .setRequired(true)
  );

function formatReportText(text) {
  if (text.length <= 1024) return text;
  return `${text.slice(0, 1021)}...`;
}

async function getWhereReported(interaction) {
  if (!interaction.guild) {
    return "Direct Message (no server invite)";
  }

  const guild = interaction.guild;
  const me = guild.members.me || (await guild.members.fetchMe().catch(() => null));

  if (!me) {
    return `${guild.name} (${guild.id}) - Invite unavailable`;
  }

  const inviteChannel = guild.channels.cache.find((channel) => {
    if (channel.type !== ChannelType.GuildText) return false;
    const perms = channel.permissionsFor(me);
    return perms?.has(PermissionFlagsBits.ViewChannel) && perms?.has(PermissionFlagsBits.CreateInstantInvite);
  });

  if (!inviteChannel) {
    return `${guild.name} (${guild.id}) - Invite unavailable (missing permission)`;
  }

  try {
    const invite = await inviteChannel.createInvite({
      maxAge: 0,
      maxUses: 0,
      unique: false,
      reason: "Source server reference for bug report",
    });

    return `${guild.name} (${guild.id}) - ${invite.url}`;
  } catch {
    return `${guild.name} (${guild.id}) - Invite unavailable`;
  }
}

export async function execute(interaction) {
  const report = interaction.options.getString("report", true).trim();

  if (!report) {
    return interaction.reply({
      content: "❌ Please provide a bug description.",
      ephemeral: true,
    });
  }

  await interaction.deferReply({ ephemeral: true });

  try {
    const reportChannel = await interaction.client.channels.fetch(BUG_REPORT_CHANNEL_ID);

    if (!reportChannel || !reportChannel.isTextBased()) {
      await interaction.editReply("❌ Bug report channel is not available right now.");
      return;
    }

    const whereReported = await getWhereReported(interaction);
    const whenUnix = Math.floor(Date.now() / 1000);

    const embed = new EmbedBuilder()
      .setColor(0xed4245)
      .setTitle("🐞 New Bug Report")
      .addFields(
        {
          name: "User who reported",
          value: `${interaction.user.tag} (${interaction.user.id})`,
          inline: false,
        },
        {
          name: "What reported",
          value: formatReportText(report),
          inline: false,
        },
        {
          name: "Where reported",
          value: whereReported,
          inline: false,
        },
        {
          name: "When reported",
          value: `<t:${whenUnix}:F>`,
          inline: false,
        }
      )
      .setTimestamp();

    await reportChannel.send({ embeds: [embed] });

    await interaction.editReply("✅ Your bug report was sent. Thank you!");
  } catch (error) {
    console.error("Failed to submit bug report:", error);
    await interaction.editReply("❌ Failed to send bug report. Please try again later.");
  }
}
