/**
 * Activate Premium Key Command
 * User command to activate premium in their server using a key
 */

import { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } from "discord.js";
import { redeemKey } from "../storage/premiumKeys.js";
import { setPremiumPlan, getPremiumStatus } from "../premium/premiumUtils.js";
import { PLAN_CONFIG } from "../premium/plans.js";

/**
 * Get formatted plan limits
 * @param {string} plan - The plan type
 * @returns {string} Formatted limits string
 */
function getPlanLimits(plan) {
  const config = PLAN_CONFIG[plan];
  if (!config) return "Unknown plan";

  const limits = config.limits;
  const maxTournaments = limits.maxActiveTournaments === null ? "∞" : limits.maxActiveTournaments;
  const maxPlayers = limits.maxPlayersPerTournament === null ? "∞" : limits.maxPlayersPerTournament;
  const maxRoles = limits.maxVerificationRoles === null ? "∞" : limits.maxVerificationRoles;
  const analyticsHistory = limits.analyticsHistoryDays === null ? "∞" : `${limits.analyticsHistoryDays} days`;

  return `🏆 **Tournaments**: ${maxTournaments} active\n👥 **Players per tournament**: ${maxPlayers}\n🔐 **Verification roles**: ${maxRoles}\n📊 **Analytics history**: ${analyticsHistory}`;
}

export const data = new SlashCommandBuilder()
  .setName("activate-key")
  .setDescription("🔓 Activate your premium key in this server")
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
  .addStringOption(opt =>
    opt
      .setName("key")
      .setDescription("Your premium activation key")
      .setRequired(true)
  );

export async function execute(interaction) {
  try {
    const keyCode = interaction.options.getString("key").trim();
    const guildId = interaction.guildId;
    const userId = interaction.user.id;

    // Check if user has permission to manage guild
    if (!interaction.member.permissions.has(PermissionFlagsBits.ManageGuild)) {
      return interaction.reply({
        content: "❌ You need the `Manage Server` permission to activate premium.",
        ephemeral: true
      });
    }

    // Attempt to redeem the key
    const result = redeemKey(keyCode, guildId, userId);

    if (!result.success) {
      const errorEmbed = new EmbedBuilder()
        .setColor(0xed4245)
        .setTitle("❌ Key Activation Failed")
        .setDescription(result.error)
        .addFields(
          { name: "Key Entered", value: `\`${keyCode.substring(0, 8)}...\`` },
          { name: "Status", value: "❌ Not activated" }
        )
        .setFooter({ text: "Make sure your key is correct and hasn't expired or been used." })
        .setTimestamp();

      return interaction.reply({
        embeds: [errorEmbed],
        ephemeral: true
      });
    }

    // Key is valid - activate premium in the guild
    const durationDays = Number(result.durationDays) === 7 ? 7 : 30;
    setPremiumPlan(guildId, result.key, {
      since: new Date().toISOString(),
      expiresAt: new Date(Date.now() + durationDays * 24 * 60 * 60 * 1000).toISOString(),
      billingCycle: durationDays === 7 ? "weekly" : "monthly"
    });

    // Get updated premium status
    const status = getPremiumStatus(guildId);

      const planLimits = getPlanLimits(result.key);
    const successEmbed = new EmbedBuilder()
      .setColor(0x57f287)
      .setTitle("🎉 Premium Activated!")
      .setDescription(`Your server now has **${result.key.charAt(0).toUpperCase() + result.key.slice(1)}** premium access!`)
      .addFields(
        { name: "Plan", value: result.key.charAt(0).toUpperCase() + result.key.slice(1), inline: true },
        { name: "Duration", value: `${durationDays} days`, inline: true },
        { name: "Expires", value: `<t:${Math.floor(new Date(status.expiresAt).getTime() / 1000)}:R>`, inline: true },
        {
          name: "Plan Limits",
          value: planLimits,
          inline: false
        },
        { 
          name: "What's New?", 
          value: "✨ All premium features are now available in this server!\nUse `/premium features` to see what you can do.",
          inline: false 
        }
      )
      .setFooter({ text: "Thank you for going premium!" })
      .setTimestamp();

    // Send success response in channel
    await interaction.reply({
      embeds: [successEmbed],
      ephemeral: false
    });

    // Also send a DM confirmation
    try {
      const dmEmbed = new EmbedBuilder()
        .setColor(0x5865F2)
        .setTitle("✅ Premium Activated")
        .setDescription(`Your premium key has been successfully activated in the server.`)
        .addFields(
          { name: "Guild", value: interaction.guild.name || "Unknown Server" },
          { name: "Plan", value: result.key.charAt(0).toUpperCase() + result.key.slice(1) },
          { name: "Activated At", value: `<t:${Math.floor(Date.now() / 1000)}:F>` }
        );

      await interaction.user.send({ embeds: [dmEmbed] });
    } catch (dmError) {
      // Silently fail if DM can't be sent
      console.log("Could not send DM confirmation:", dmError.message);
    }

  } catch (error) {
    console.error("Error in activate-key command:", error);
    return interaction.reply({
      content: "❌ An error occurred while activating your key.",
      ephemeral: true
    });
  }
}
