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

    // Key is valid - activate or renew premium in the guild
    const previousStatus = getPremiumStatus(guildId);
    const wasActivePremium = previousStatus.isActive && previousStatus.plan !== "free";
    const previousPlan = previousStatus.plan || "free";

    const durationDays = Number(result.durationDays) === 7 ? 7 : 30;
    const durationMs = durationDays * 24 * 60 * 60 * 1000;
    const nowMs = Date.now();

    // If premium is still active, extend from the current expiry to support true renewals.
    // Otherwise, start from now (new activation or reactivation).
    const previousExpiryMs = previousStatus.expiresAt ? new Date(previousStatus.expiresAt).getTime() : NaN;
    const baseMs = wasActivePremium && Number.isFinite(previousExpiryMs)
      ? Math.max(nowMs, previousExpiryMs)
      : nowMs;
    const nextExpiryIso = new Date(baseMs + durationMs).toISOString();

    setPremiumPlan(guildId, result.key, {
      since: wasActivePremium ? (previousStatus.since || new Date().toISOString()) : new Date().toISOString(),
      expiresAt: nextExpiryIso,
      billingCycle: durationDays === 7 ? "weekly" : "monthly"
    });

    // Get updated premium status
    const status = getPremiumStatus(guildId);

    const planLimits = getPlanLimits(result.key);
    const isSamePlanRenewal = wasActivePremium && previousPlan === result.key;
    const actionLabel = isSamePlanRenewal ? "Premium Renewed" : "Premium Activated";
    const actionEmoji = isSamePlanRenewal ? "🔄" : "🎉";
    const detailsLine = isSamePlanRenewal
      ? `Your **${result.key.charAt(0).toUpperCase() + result.key.slice(1)}** premium has been renewed successfully.`
      : wasActivePremium
        ? `Your server plan has been updated from **${previousPlan.charAt(0).toUpperCase() + previousPlan.slice(1)}** to **${result.key.charAt(0).toUpperCase() + result.key.slice(1)}**.`
        : `Your server now has **${result.key.charAt(0).toUpperCase() + result.key.slice(1)}** premium access!`;

    const successEmbed = new EmbedBuilder()
      .setColor(0x57f287)
      .setTitle(`${actionEmoji} ${actionLabel}!`)
      .setDescription(detailsLine)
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
          value: isSamePlanRenewal
            ? "✅ Your premium access duration has been extended.\nUse `/premium status` to track the updated expiry."
            : "✨ Premium features are now available in this server!\nUse `/premium features` to see what you can do.",
          inline: false 
        }
      )
      .setFooter({ text: isSamePlanRenewal ? "Thank you for renewing premium!" : "Thank you for going premium!" })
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
        .setTitle(isSamePlanRenewal ? "✅ Premium Renewed" : "✅ Premium Activated")
        .setDescription(`Your premium key has been successfully applied in the server.`)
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
