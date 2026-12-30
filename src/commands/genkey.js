/**
 * Generate Premium Key Command
 * Owner-only command to generate premium activation keys for users
 */

import { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } from "discord.js";
import { generateKey } from "../storage/premiumKeys.js";
import { PLAN_CONFIG } from "../premium/plans.js";
import { getPublicBaseUrl } from "../utils/publicUrl.js";

export const ownerOnly = true;
const OWNER_ID = process.env.OWNER_ID;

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
  .setName("genkey")
  .setDescription("🔑 Generate a premium activation key for a user (Owner only)")
  .addUserOption(opt =>
    opt
      .setName("user")
      .setDescription("The user to generate a key for")
      .setRequired(true)
  )
  .addStringOption(opt =>
    opt
      .setName("plan")
      .setDescription("The premium plan for this key")
      .setRequired(true)
      .addChoices(
        { name: "Starter - ₹100/mo (6 tournaments, 100 players)", value: "starter" },
        { name: "Pro - ₹199/mo (15 tournaments, 250 players)", value: "pro" },
        { name: "Elite - ₹299/mo (Unlimited)", value: "elite" }
      )
  )
  .addStringOption(opt =>
    opt
      .setName("duration")
      .setDescription("Premium duration for this key")
      .setRequired(true)
      .addChoices(
        { name: "7 days", value: "7" },
        { name: "30 days", value: "30" }
      )
  );

export async function execute(interaction) {
  try {
    // Check if user is owner
    if (interaction.user.id !== OWNER_ID) {
      return interaction.reply({
        content: "❌ Only the bot owner can generate premium keys.",
        ephemeral: true
      });
    }

    const targetUser = interaction.options.getUser("user");
    const plan = interaction.options.getString("plan");
    const durationDays = Number(interaction.options.getString("duration")) === 7 ? 7 : 30;

    // Generate the key
    const keyData = generateKey(targetUser.id, plan, interaction.user.id, durationDays);

    // Create confirmation embed for owner
    const confirmEmbed = new EmbedBuilder()
      .setColor(0x57f287)
      .setTitle("🔑 Premium Key Generated")
      .setDescription(`A premium key has been generated and sent to the user.`)
      .addFields(
        { name: "User", value: `${targetUser.tag} (${targetUser.id})` },
        { name: "Plan", value: plan.charAt(0).toUpperCase() + plan.slice(1) },
        { name: "Duration", value: `${durationDays} days` },
        { name: "Key Code", value: `\`${keyData.code}\`` },
        { name: "Expires At", value: `<t:${Math.floor(new Date(keyData.expiresAt).getTime() / 1000)}:F>` },
        { name: "Status", value: "✅ Sent to user via DM" }
      )
      .setTimestamp();

    // Send DM to user with key and instructions
    try {
      const planLimits = getPlanLimits(plan);
      const userEmbed = new EmbedBuilder()
        .setColor(0x5865F2)
        .setTitle("🎉 Premium Activation Key")
        .setDescription(
          `Hello ${targetUser.username}! You've received a premium activation key from the bot owner.`
        )
        .addFields(
          { 
            name: "Your Activation Key", 
            value: `\`\`\`\n${keyData.code}\n\`\`\``, 
            inline: false 
          },
          { 
            name: "Plan", 
            value: `**${plan.charAt(0).toUpperCase() + plan.slice(1)}**`, 
            inline: true 
          },
          { 
            name: "Expires In", 
            value: `${durationDays} days`, 
            inline: true 
          },
          {
            name: "Plan Limits",
            value: planLimits,
            inline: false
          },
          {
            name: "How to Activate",
            value: "1. Join the server you want to activate premium in\n2. Use `/activate-key` command\n3. Paste your key code\n4. Enjoy premium features! 🚀",
            inline: false
          }
        )
        .setFooter({ text: "Keep this key safe - it can only be used once!" })
        .setTimestamp();

      const infoButton = new ActionRowBuilder()
        .addComponents(
          new ButtonBuilder()
            .setLabel("View Premium Features")
            .setStyle(ButtonStyle.Link)
            .setURL(`${getPublicBaseUrl()}/plans.html`)
        );

      await targetUser.send({ 
        embeds: [userEmbed], 
        components: [infoButton] 
      });

      // Send confirmation to owner
      return interaction.reply({
        embeds: [confirmEmbed],
        ephemeral: false
      });
    } catch (dmError) {
      console.error("Failed to DM user:", dmError);

      // Inform owner that DM failed
      const failEmbed = new EmbedBuilder()
        .setColor(0xfee75c)
        .setTitle("⚠️ Key Generated But DM Failed")
        .setDescription(`The key was generated but the DM could not be sent to the user.`)
        .addFields(
          { name: "User", value: `${targetUser.tag}` },
          { name: "Key Code", value: `\`${keyData.code}\`` },
          { name: "Note", value: "User may have DMs disabled. Share the key code with them manually." }
        );

      return interaction.reply({
        embeds: [failEmbed],
        ephemeral: true
      });
    }
  } catch (error) {
    console.error("Error in genkey command:", error);
    return interaction.reply({
      content: "❌ An error occurred while generating the key.",
      ephemeral: true
    });
  }
}
