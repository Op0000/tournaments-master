import {
  SlashCommandBuilder,
  EmbedBuilder,
  ButtonBuilder,
  ButtonStyle,
  ActionRowBuilder,
  PermissionFlagsBits,
} from "discord.js";
import { loadGuild, saveGuild } from "../storage/guildStore.js";
import { generateToken } from "../storage/verificationTokens.js";
import { isUserVerified } from "../storage/verifiedUsers.js";

export const data = new SlashCommandBuilder()
  .setName("verify")
  .setDescription("Verification system")
  .setDefaultMemberPermissions(null) // No default permissions - we'll check manually

  // LINK (NO PERMISSIONS - anyone can use)
  .addSubcommand(s =>
    s.setName("link")
      .setDescription("Get your verification link")
  )

  // SETUP
  .addSubcommand(s =>
    s.setName("setup")
      .setDescription("Setup verification system")
      .addChannelOption(o =>
        o.setName("channel")
          .setDescription("Verification message channel")
          .setRequired(true)
      )
      .addRoleOption(o =>
        o.setName("role")
          .setDescription("Role to assign on verification")
          .setRequired(true)
      )
  )

  // STATUS
  .addSubcommand(s =>
    s.setName("status")
      .setDescription("Check verification status")
  )

  // VERIFIED
  .addSubcommand(s =>
    s.setName("verified")
      .setDescription("List verified members")
  );

export async function execute(interaction) {
  const sub = interaction.options.getSubcommand();
  const guildData = loadGuild(interaction.guildId);
  guildData.verification ??= { enabled: false, channel: null, role: null, verified: [] };

  const embed = new EmbedBuilder()
    .setAuthor({ name: "✅ Verification System" });

  /* ---------- LINK ---------- */
  if (sub === "link") {
    // Check if user is already verified
    if (isUserVerified(interaction.user.id)) {
      return interaction.reply({
        content: "✅ You are already verified!",
        ephemeral: true,
      });
    }

    // Generate verification token (expires in 10 minutes)
    const token = generateToken(interaction.user.id, 10);
    const verificationUrl = `${process.env.VERIFICATION_URL || 'http://localhost:9016'}/verify?token=${token}`;

    const linkEmbed = new EmbedBuilder()
      .setTitle("🔗 Verification Link")
      .setColor(0x5865f2)
      .setDescription(
        "Click the link below to verify your account:\n\n" +
        `**[Verify Account](${verificationUrl})**\n\n` +
        "⏱️ This link expires in **10 minutes**.\n" +
        "🔒 This link is one-time use only."
      )
      .setTimestamp();

    // Send ephemeral reply
    await interaction.reply({
      embeds: [linkEmbed],
      ephemeral: true,
    });

    // Try to send DM
    try {
      const dmEmbed = new EmbedBuilder()
        .setTitle("🔗 Verification Link")
        .setColor(0x5865f2)
        .setDescription(
          "Click the link below to verify your account:\n\n" +
          `**[Verify Account](${verificationUrl})**\n\n` +
          "⏱️ This link expires in **10 minutes**.\n" +
          "🔒 This link is one-time use only.\n\n" +
          `Requested from: **${interaction.guild.name}**`
        )
        .setTimestamp();

      await interaction.user.send({ embeds: [dmEmbed] });
    } catch (error) {
      // DM failed (user has DMs disabled), but we already sent ephemeral reply
      console.log(`Could not DM verification link to ${interaction.user.tag}`);
    }

    return;
  }

  /* ---------- SETUP ---------- */
  if (sub === "setup") {
    // Permission check for admin commands
    if (!interaction.member.permissions.has(PermissionFlagsBits.ManageGuild)) {
      return interaction.reply({
        content: "❌ You need **Manage Server** permission to use this command.",
        ephemeral: true,
      });
    }

    const channel = interaction.options.getChannel("channel");
    const role = interaction.options.getRole("role");

    guildData.verification = {
      enabled: true,
      channel: channel.id,
      role: role.id,
      verified: guildData.verification.verified || [],
    };

    saveGuild(interaction.guildId, guildData);

    embed
      .setTitle("✅ Verification Setup Complete")
      .setColor(0x57f287)
      .addFields(
        { name: "Verification Channel", value: `<#${channel.id}>`, inline: true },
        { name: "Verified Role", value: `<@&${role.id}>`, inline: true },
        { name: "Status", value: "Active", inline: true }
      )
      .setDescription("Members can now verify themselves by clicking the button.")
      .setTimestamp();

    await interaction.reply({ embeds: [embed] });

    // Send verification message to channel
    const verifyEmbed = new EmbedBuilder()
      .setTitle("🛡️ Guild Verification")
      .setDescription("Click the button below to verify your account and gain access to the server.")
      .setColor(0x5865f2)
      .addFields(
        { name: "Why Verify?", value: "Protect the server from raids and spam bots." }
      )
      .setTimestamp();

    const verifyButton = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId("verify_button")
        .setLabel("Verify Account")
        .setStyle(ButtonStyle.Success)
        .setEmoji("✅")
    );

    await channel.send({ embeds: [verifyEmbed], components: [verifyButton] });
  }

  /* ---------- STATUS ---------- */
  if (sub === "status") {
    // Permission check for admin commands
    if (!interaction.member.permissions.has(PermissionFlagsBits.ManageGuild)) {
      return interaction.reply({
        content: "❌ You need **Manage Server** permission to use this command.",
        ephemeral: true,
      });
    }

    const verified = guildData.verification.verified.length || 0;
    const guild = await interaction.guild.fetch();

    embed
      .setTitle("📊 Verification Status")
      .setColor(0x5865f2)
      .addFields(
        { name: "Enabled", value: guildData.verification.enabled ? "✅ Yes" : "❌ No", inline: true },
        { name: "Verified Members", value: `${verified}`, inline: true },
        { name: "Total Members", value: `${guild.memberCount}`, inline: true },
        { name: "Verification Rate", value: `${guild.memberCount ? Math.round((verified / guild.memberCount) * 100) : 0}%`, inline: true }
      )
      .setTimestamp();

    await interaction.reply({ embeds: [embed] });
  }

  /* ---------- VERIFIED ---------- */
  if (sub === "verified") {
    // Permission check for admin commands
    if (!interaction.member.permissions.has(PermissionFlagsBits.ManageGuild)) {
      return interaction.reply({
        content: "❌ You need **Manage Server** permission to use this command.",
        ephemeral: true,
      });
    }

    const verified = guildData.verification.verified || [];

    if (verified.length === 0) {
      return interaction.reply({
        content: "No verified members yet.",
        ephemeral: true,
      });
    }

    const verifiedList = verified
      .slice(0, 10)
      .map((id, i) => `${i + 1}. <@${id}>`)
      .join("\n");

    embed
      .setTitle(`✅ Verified Members (${verified.length})`)
      .setColor(0x57f287)
      .setDescription(verifiedList)
      .setFooter({ text: `Showing first 10 of ${verified.length}` })
      .setTimestamp();

    await interaction.reply({ embeds: [embed] });
  }
}
