import {
  SlashCommandBuilder,
  EmbedBuilder,
  ButtonBuilder,
  ButtonStyle,
  ActionRowBuilder,
  PermissionFlagsBits,
} from "discord.js";
import { loadGuild, saveGuild } from "../storage/guildStore.js";

export const data = new SlashCommandBuilder()
  .setName("verify")
  .setDescription("Verification system")
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)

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
    .setAuthor({ name: "Verification System", iconURL: "✅" });

  /* ---------- SETUP ---------- */
  if (sub === "setup") {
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
