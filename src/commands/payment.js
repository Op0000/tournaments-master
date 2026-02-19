import { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } from "discord.js";

export const ownerOnly = true;

export const data = new SlashCommandBuilder()
  .setName("payment")
  .setDescription("Generate a payment QR code (Owner only)")
  .addStringOption(option =>
    option.setName("buyer")
      .setDescription("Who is buying")
      .setRequired(true)
  )
  .addStringOption(option =>
    option.setName("mode")
      .setDescription("Payment mode")
      .setRequired(true)
      .addChoices({ name: "UPI", value: "UPI" })
  )
  .addNumberOption(option =>
    option.setName("amount")
      .setDescription("Amount to be paid")
      .setRequired(true)
  );

export async function execute(interaction) {
  // Check if user is the bot owner
  if (interaction.user.id !== process.env.OWNER_ID) {
    return interaction.reply({ content: "❌ This command is only accessible by the bot owner.", ephemeral: true });
  }

  // Check if in the bot's home guild (STATUS_GUILD_ID is used as the home guild)
  const homeGuildId = process.env.STATUS_GUILD_ID;
  if (homeGuildId && interaction.guildId !== homeGuildId) {
    return interaction.reply({ content: "❌ This command can only be used in the official bot server.", ephemeral: true });
  }

  const amount = interaction.options.getNumber("amount");
  const mode = interaction.options.getString("mode");
  const buyer = interaction.options.getString("buyer");
  const receiptId = `TM-${Date.now()}-${interaction.user.id.slice(-4)}`;
  const createdAtIso = new Date().toISOString();
  const buyerName = buyer || interaction.user.tag || interaction.user.username;

  const defaultBaseUrl = (process.env.VERIFICATION_URL || "http://bot.vgtournaments.games:9016").replace(/\/$/, "");
  const rawPaymentUrl = process.env.PAYMENT_REDIRECT_URL || `${defaultBaseUrl}/pay`;

  let paymentUrl;
  try {
    const parsed = new URL(rawPaymentUrl);
    if (!["http:", "https:"].includes(parsed.protocol)) {
      throw new Error("Invalid payment URL protocol");
    }
    parsed.searchParams.set("source", "discord");
    parsed.searchParams.set("amount", amount.toFixed(2));
    parsed.searchParams.set("mode", mode);
    parsed.searchParams.set("receipt", receiptId);
    parsed.searchParams.set("time", createdAtIso);
    parsed.searchParams.set("buyer", buyerName);
    parsed.searchParams.set("buyerId", interaction.user.id);
    paymentUrl = parsed.toString();
  } catch (error) {
    return interaction.reply({
      content: "❌ Payment link is not configured correctly. Please set a valid PAYMENT_REDIRECT_URL.",
      ephemeral: true
    });
  }

  const embed = new EmbedBuilder()
    .setTitle("💳 Premium Payment")
    .setDescription(`Click **Pay** to continue on our website and complete payment via **${mode}**.\n\n⚠️ You will be leaving discord to complete your payment.`)
    .addFields(
      { name: "Amount", value: `₹${amount.toFixed(2)}`, inline: true },
      { name: "Mode", value: mode, inline: true },
      { name: "Receipt", value: receiptId, inline: true },
      { name: "Time", value: `<t:${Math.floor(new Date(createdAtIso).getTime() / 1000)}:F>`, inline: false },
      { name: "Who is buying", value: `${buyerName} (${interaction.user.id})`, inline: false },
      { name: "Recipient", value: "Raghav Chaudhary", inline: false }
    )
    .setColor(0x00ff00)
    .setFooter({ text: "After payment, share your confirmation with the support team." })
    .setTimestamp();

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setLabel("Pay")
      .setStyle(ButtonStyle.Link)
      .setURL(paymentUrl)
  );

  await interaction.reply({ embeds: [embed], components: [row] });
}
