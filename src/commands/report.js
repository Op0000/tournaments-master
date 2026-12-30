import {
  SlashCommandBuilder,
  EmbedBuilder,
  ChannelType,
  PermissionFlagsBits,
} from "discord.js";

export const data = new SlashCommandBuilder()
  .setName("report")
  .setDescription("Submit bug, suggestion, server, or user reports")
  .setDMPermission(true)
  .addSubcommand((subcommand) =>
    subcommand
      .setName("bug")
      .setDescription("Report a bug")
      .addStringOption((option) =>
        option
          .setName("details")
          .setDescription("Describe the bug")
          .setRequired(true)
      )
  )
  .addSubcommand((subcommand) =>
    subcommand
      .setName("suggestion")
      .setDescription("Send a suggestion")
      .addStringOption((option) =>
        option
          .setName("details")
          .setDescription("Describe your suggestion")
          .setRequired(true)
      )
  )
  .addSubcommand((subcommand) =>
    subcommand
      .setName("server")
      .setDescription("Report a server misusing the bot or violating TOS")
      .addStringOption((option) =>
        option
          .setName("details")
          .setDescription("What is the server doing wrong?")
          .setRequired(true)
      )
      .addStringOption((option) =>
        option
          .setName("server")
          .setDescription("Server name / ID / invite (optional)")
          .setRequired(false)
      )
  )
  .addSubcommand((subcommand) =>
    subcommand
      .setName("user")
      .setDescription("Report a user misusing the bot or violating TOS")
      .addStringOption((option) =>
        option
          .setName("details")
          .setDescription("What is the user doing wrong?")
          .setRequired(true)
      )
      .addUserOption((option) =>
        option
          .setName("target")
          .setDescription("User to report (optional)")
          .setRequired(false)
      )
      .addStringOption((option) =>
        option
          .setName("userid")
          .setDescription("User ID if they are not in this server (optional)")
          .setRequired(false)
      )
  );

function clipText(text, max = 1024) {
  if (!text) return "Not provided";
  if (text.length <= max) return text;
  return `${text.slice(0, max - 3)}...`;
}

async function getWhereSubmitted(interaction) {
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
    const permissions = channel.permissionsFor(me);
    return permissions?.has(PermissionFlagsBits.ViewChannel) && permissions?.has(PermissionFlagsBits.CreateInstantInvite);
  });

  if (!inviteChannel) {
    return `${guild.name} (${guild.id}) - Invite unavailable (missing permission)`;
  }

  try {
    const invite = await inviteChannel.createInvite({
      maxAge: 0,
      maxUses: 0,
      unique: false,
      reason: "Source server reference for report",
    });
    return `${guild.name} (${guild.id}) - ${invite.url}`;
  } catch {
    return `${guild.name} (${guild.id}) - Invite unavailable`;
  }
}

function getDestinationChannelId(reportType) {
  if (reportType === "bug") return process.env.REPORT_BUG_CHANNEL_ID;
  if (reportType === "suggestion") return process.env.REPORT_SUGGESTION_CHANNEL_ID;
  return process.env.REPORT_OTHER_CHANNEL_ID;
}

function getEmbedColor(reportType) {
  if (reportType === "bug") return 0xed4245;
  if (reportType === "suggestion") return 0x57f287;
  return 0xfee75c;
}

function getTitle(reportType) {
  if (reportType === "bug") return "🐞 Bug Report";
  if (reportType === "suggestion") return "💡 Suggestion Report";
  if (reportType === "server") return "🚨 Server Abuse Report";
  return "⚠️ User Abuse Report";
}

export async function execute(interaction) {
  const reportType = interaction.options.getSubcommand();
  const details = interaction.options.getString("details", true).trim();

  if (!details) {
    return interaction.reply({
      content: "❌ Please provide report details.",
      ephemeral: true,
    });
  }

  await interaction.deferReply({ ephemeral: true });

  try {
    const destinationChannelId = getDestinationChannelId(reportType);
    if (!destinationChannelId) {
      await interaction.editReply("❌ Reporting is not configured for this report type.");
      return;
    }

    const reportChannel = await interaction.client.channels.fetch(destinationChannelId);

    if (!reportChannel || !reportChannel.isTextBased()) {
      await interaction.editReply("❌ Report channel is unavailable right now.");
      return;
    }

    const whereSubmitted = await getWhereSubmitted(interaction);
    const whenUnix = Math.floor(Date.now() / 1000);
    const targetUser = interaction.options.getUser("target");
    const userIdText = interaction.options.getString("userid");
    const serverInfo = interaction.options.getString("server");

    const embed = new EmbedBuilder()
      .setColor(getEmbedColor(reportType))
      .setTitle(getTitle(reportType))
      .addFields(
        {
          name: "Report Type",
          value: reportType,
          inline: true,
        },
        {
          name: "User who reported",
          value: `${interaction.user.tag} (${interaction.user.id})`,
          inline: false,
        },
        {
          name: "What reported",
          value: clipText(details),
          inline: false,
        },
        {
          name: "Where reported",
          value: clipText(whereSubmitted),
          inline: false,
        },
        {
          name: "When reported",
          value: `<t:${whenUnix}:F>`,
          inline: false,
        }
      )
      .setTimestamp();

    if (reportType === "server") {
      embed.addFields({
        name: "Reported server",
        value: clipText(serverInfo || "Not provided"),
        inline: false,
      });
    }

    if (reportType === "user") {
      const targetValue = targetUser
        ? `${targetUser.tag} (${targetUser.id})`
        : userIdText || "Not provided";

      embed.addFields({
        name: "Reported user",
        value: clipText(targetValue),
        inline: false,
      });
    }

    await reportChannel.send({ embeds: [embed] });
    await interaction.editReply("✅ Your report was sent. Thank you.");
  } catch (error) {
    console.error("Failed to submit report:", error);
    await interaction.editReply("❌ Failed to send report. Please try again later.");
  }
}
