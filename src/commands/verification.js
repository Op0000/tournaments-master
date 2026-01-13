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
import { isUserVerified, getVerifiedUser, getAllVerifiedUsers } from "../storage/verifiedUsers.js";

export const data = new SlashCommandBuilder()
  .setName("verify")
  .setDescription("Verification system")
  .setDefaultMemberPermissions(null) // No default permissions - we'll check manually

  // LINK (NO PERMISSIONS - anyone can use)
  .addSubcommand(s =>
    s.setName("link")
      .setDescription("Get your verification link")
  )

  // SETUP (Admin only)
  .addSubcommand(s =>
    s.setName("setup")
      .setDescription("Setup verification system for this server")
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

  // STATUS (Admin only)
  .addSubcommand(s =>
    s.setName("status")
      .setDescription("Check verification status for this server")
  )

  // VERIFIED (Admin only)
  .addSubcommand(s =>
    s.setName("verified")
      .setDescription("List verified members in this server")
  );

export async function execute(interaction) {
  const sub = interaction.options.getSubcommand();

  /* ---------- LINK (PUBLIC - GLOBAL VERIFICATION) ---------- */
  if (sub === "link") {
    // Check if user is already verified globally
    if (isUserVerified(interaction.user.id)) {
      const userData = getVerifiedUser(interaction.user.id);
      return interaction.reply({
        content: `✅ You are already verified!\n📅 Verified on: <t:${Math.floor(new Date(userData.verifiedAt).getTime() / 1000)}:F>`,
        ephemeral: true,
      });
    }

    // Generate verification token (expires in 10 minutes)
    const token = generateToken(interaction.user.id, 10);
    const verificationUrl = `${process.env.VERIFICATION_URL || 'https://bot.vgtournaments.games:9016'}/verify?token=${token}`;

    const linkEmbed = new EmbedBuilder()
      .setTitle("🔗 Verification Link")
      .setColor(0x5865f2)
      .setDescription(
        "Click the link below to verify your Discord account globally:\n\n" +
        `**[Verify Your Account](${verificationUrl})**\n\n` +
        "⏱️ This link expires in **10 minutes**.\n" +
        "🔒 This link is **one-time use only**.\n" +
        "🌐 Verification is **global** - works across all servers with this bot."
      )
      .setFooter({ text: `Requested from: ${interaction.guild.name}` })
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
          "Click the link below to verify your Discord account:\n\n" +
          `**[Verify Your Account](${verificationUrl})**\n\n` +
          "⏱️ This link expires in **10 minutes**.\n" +
          "🔒 This link is **one-time use only**.\n" +
          "🌐 Your verification will work across **all servers** with this bot.\n\n" +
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

  /* ---------- SETUP (ADMIN - PER-GUILD CONFIGURATION) ---------- */
  if (sub === "setup") {
    // Permission check for admin commands
    if (!interaction.member.permissions.has(PermissionFlagsBits.ManageGuild)) {
      return interaction.reply({
        content: "❌ You need **Manage Server** permission to use this command.",
        ephemeral: true,
      });
    }

    const guildData = loadGuild(interaction.guildId);
    guildData.verification ??= { enabled: false, channel: null, role: null };

    const channel = interaction.options.getChannel("channel");
    const role = interaction.options.getRole("role");

    guildData.verification = {
      enabled: true,
      channel: channel.id,
      role: role.id,
    };

    saveGuild(interaction.guildId, guildData);

    const embed = new EmbedBuilder()
      .setTitle("✅ Verification Setup Complete")
      .setColor(0x57f287)
      .addFields(
        { name: "Verification Channel", value: `<#${channel.id}>`, inline: true },
        { name: "Verified Role", value: `<@&${role.id}>`, inline: true },
        { name: "Status", value: "Active", inline: true }
      )
      .setDescription(
        "Members can now verify themselves in two ways:\n" +
        "1️⃣ Click the button below (button verification)\n" +
        "2️⃣ Use `/verify link` command (OAuth verification)\n\n" +
        "**Note:** Verification via `/verify link` is **global** and works across all servers."
      )
      .setTimestamp();

    await interaction.reply({ embeds: [embed] });

    // Send verification message to channel
    const verifyEmbed = new EmbedBuilder()
      .setTitle("🛡️ Guild Verification")
      .setDescription(
        "Verify your Discord account to gain access to the server.\n\n" +
        "**Two verification methods:**\n" +
        "🔘 Click the button below for instant verification\n" +
        "🔗 Use `/verify link` for secure OAuth verification\n\n" +
        "OAuth verification works across all servers with this bot!"
      )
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
    return;
  }

  /* ---------- STATUS (ADMIN - PER-GUILD STATUS) ---------- */
  if (sub === "status") {
    // Permission check for admin commands
    if (!interaction.member.permissions.has(PermissionFlagsBits.ManageGuild)) {
      return interaction.reply({
        content: "❌ You need **Manage Server** permission to use this command.",
        ephemeral: true,
      });
    }

    const guildData = loadGuild(interaction.guildId);
    guildData.verification ??= { enabled: false, channel: null, role: null };

    // Count globally verified users in this guild
    const allVerified = getAllVerifiedUsers();
    const guildMembers = await interaction.guild.members.fetch();
    const verifiedInGuild = guildMembers.filter(member => 
      allVerified[member.id]
    ).size;

    const embed = new EmbedBuilder()
      .setTitle("📊 Verification Status")
      .setColor(0x5865f2)
      .addFields(
        { name: "Setup Enabled", value: guildData.verification.enabled ? "✅ Yes" : "❌ No", inline: true },
        { name: "Verified Members", value: `${verifiedInGuild}`, inline: true },
        { name: "Total Members", value: `${interaction.guild.memberCount}`, inline: true },
        { name: "Verification Rate", value: `${interaction.guild.memberCount ? Math.round((verifiedInGuild / interaction.guild.memberCount) * 100) : 0}%`, inline: true }
      )
      .setDescription(
        "**Verification System:**\n" +
        "• Verification is **global** across all servers\n" +
        "• Members use `/verify link` to verify\n" +
        "• Button verification is also available if setup\n" +
        (guildData.verification.role ? `• Verified role: <@&${guildData.verification.role}>` : "")
      )
      .setTimestamp();

    await interaction.reply({ embeds: [embed] });
    return;
  }

  /* ---------- VERIFIED (ADMIN - LIST VERIFIED IN GUILD) ---------- */
  if (sub === "verified") {
    // Permission check for admin commands
    if (!interaction.member.permissions.has(PermissionFlagsBits.ManageGuild)) {
      return interaction.reply({
        content: "❌ You need **Manage Server** permission to use this command.",
        ephemeral: true,
      });
    }

    // Get all globally verified users
    const allVerified = getAllVerifiedUsers();
    
    // Fetch guild members and filter for verified ones
    const guildMembers = await interaction.guild.members.fetch();
    const verifiedMembers = guildMembers.filter(member => 
      allVerified[member.id]
    );

    if (verifiedMembers.size === 0) {
      return interaction.reply({
        content: "No verified members in this server yet.",
        ephemeral: true,
      });
    }

    const verifiedList = Array.from(verifiedMembers.values())
      .slice(0, 10)
      .map((member, i) => {
        const verifiedAt = new Date(allVerified[member.id].verifiedAt);
        return `${i + 1}. <@${member.id}> - <t:${Math.floor(verifiedAt.getTime() / 1000)}:R>`;
      })
      .join("\n");

    const embed = new EmbedBuilder()
      .setTitle(`✅ Verified Members in ${interaction.guild.name}`)
      .setColor(0x57f287)
      .setDescription(verifiedList)
      .setFooter({ text: `Showing first 10 of ${verifiedMembers.size} verified members` })
      .setTimestamp();

    await interaction.reply({ embeds: [embed] });
  }
}
