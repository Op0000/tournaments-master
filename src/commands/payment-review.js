import { SlashCommandBuilder, EmbedBuilder } from "discord.js";
import { getPaymentIntentByReceipt, updatePaymentIntentByReceipt } from "../storage/paymentIntents.js";
import { updateLatestCryptoSubmissionByReceipt } from "../storage/cryptoPayments.js";

export const ownerOnly = true;

const OWNER_GUILD_ID = process.env.OWNER_GUILD_ID;
const OWNER_ID = process.env.OWNER_ID;
const PAYMENT_LOG_CHANNEL_ID = process.env.PAYMENT_LOG_CHANNEL_ID;

export const data = new SlashCommandBuilder()
  .setName("payment-review")
  .setDescription("Owner: manually review payment status by receipt")
  .addStringOption(opt =>
    opt
      .setName("receipt")
      .setDescription("Payment receipt ID (e.g., TM-...)")
      .setRequired(true)
  )
  .addStringOption(opt =>
    opt
      .setName("decision")
      .setDescription("Final decision for this payment")
      .setRequired(true)
      .addChoices(
        { name: "paid", value: "paid" },
        { name: "failed", value: "failed" }
      )
  )
  .addStringOption(opt =>
    opt
      .setName("reason")
      .setDescription("Optional reason or note")
      .setRequired(false)
  );

export async function execute(interaction) {
  try {
    if (interaction.user.id !== OWNER_ID) {
      return interaction.reply({
        content: "❌ Only the bot owner can use this command.",
        ephemeral: true
      });
    }

    if (!OWNER_GUILD_ID || interaction.guildId !== OWNER_GUILD_ID) {
      return interaction.reply({
        content: "❌ This command can only be used in the owner guild.",
        ephemeral: true
      });
    }

    const receipt = interaction.options.getString("receipt", true).trim();
    const decision = interaction.options.getString("decision", true).trim();
    const reason = interaction.options.getString("reason")?.trim() || "Manual review decision by owner.";

    const intent = getPaymentIntentByReceipt(receipt);
    if (!intent) {
      return interaction.reply({
        content: `❌ No payment found for receipt: ${receipt}`,
        ephemeral: true
      });
    }

    const updatedIntent = updatePaymentIntentByReceipt(receipt, {
      status: decision,
      verificationReason: reason,
      reviewedAt: new Date().toISOString(),
      reviewedBy: interaction.user.id
    });

    const updatedSubmission = updateLatestCryptoSubmissionByReceipt(receipt, {
      status: decision,
      verificationReason: reason,
      reviewedAt: new Date().toISOString(),
      reviewedBy: interaction.user.id
    });

    const embed = new EmbedBuilder()
      .setColor(decision === "paid" ? 0x57f287 : 0xed4245)
      .setTitle("🧾 Payment Review Updated")
      .addFields(
        { name: "Receipt", value: receipt, inline: false },
        { name: "Decision", value: decision.toUpperCase(), inline: true },
        { name: "Mode", value: updatedIntent?.mode || "Unknown", inline: true },
        { name: "Who is buying?", value: updatedIntent?.buyer || "Unknown", inline: false },
        { name: "Reason", value: reason, inline: false }
      )
      .setTimestamp();

    await interaction.reply({ embeds: [embed], ephemeral: true });

    if (PAYMENT_LOG_CHANNEL_ID) {
      try {
        const channel = interaction.client.channels.cache.get(PAYMENT_LOG_CHANNEL_ID)
          || await interaction.client.channels.fetch(PAYMENT_LOG_CHANNEL_ID);

        if (channel?.isTextBased()) {
          await channel.send({
            content: [
              "🛠️ **Manual Payment Review Applied**",
              `Receipt: ${receipt}`,
              `Decision: ${decision}`,
              `Mode: ${updatedIntent?.mode || "Unknown"}`,
              `Who is buying?: ${updatedIntent?.buyer || "Unknown"}`,
              `Reviewer: ${interaction.user.tag} (${interaction.user.id})`,
              `Reason: ${reason}`,
              `Updated Submission: ${updatedSubmission ? "yes" : "no"}`
            ].join("\n")
          });
        }
      } catch (notifyErr) {
        console.error("Failed to send manual review log:", notifyErr);
      }
    }
  } catch (error) {
    console.error("payment-review command error:", error);
    return interaction.reply({
      content: "❌ Failed to update payment review status.",
      ephemeral: true
    });
  }
}
