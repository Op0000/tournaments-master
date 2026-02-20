import { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } from "discord.js";
import { createPaymentIntent } from "../storage/paymentIntents.js";

export const ownerOnly = true;

const PAYMENT_RECIPIENT_NAME = "VG Tournaments";
const CRYPTO_WALLETS = {
  LTC: {
    network: "Litecoin",
    address: process.env.CRYPTO_LTC_ADDRESS || "ltc1qundwpf3rj6n9adseaymvudkp8fx8xm3nl0m4dc"
  },
  SOL: {
    network: "Solana",
    address: process.env.CRYPTO_SOL_ADDRESS || "BFve6VwyHbksJmp8g3p66jD3bcR3g6URmWAainKUkoTG"
  },
  USDT_SPL: {
    network: "USDT (SPL)",
    address: process.env.CRYPTO_USDT_SPL_ADDRESS || "BFve6VwyHbksJmp8g3p66jD3bcR3g6URmWAainKUkoTG"
  }
};

const MODE_LABELS = {
  UPI: "UPI",
  LTC: "LTC",
  SOL: "SOL",
  USDT_SPL: "USDT (SPL)"
};

const CRYPTO_PAYMENT_EXPIRY_MINUTES = 15;
const CRYPTO_TOLERANCE_PCT = 2;

function getCoinGeckoIdByMode(mode) {
  if (mode === "SOL") return "solana";
  if (mode === "LTC") return "litecoin";
  return null;
}

async function getInrQuote(mode, amountInr) {
  const coinId = getCoinGeckoIdByMode(mode);
  if (!coinId) return null;

  try {
    const url = `https://api.coingecko.com/api/v3/simple/price?ids=${encodeURIComponent(coinId)}&vs_currencies=inr`;
    const response = await fetch(url);
    const data = await response.json();
    const rateInr = Number(data?.[coinId]?.inr);
    if (!Number.isFinite(rateInr) || rateInr <= 0) return null;

    const expectedCoinAmount = Number(amountInr) / rateInr;
    if (!Number.isFinite(expectedCoinAmount) || expectedCoinAmount <= 0) return null;

    return {
      rateInr,
      expectedCoinAmount
    };
  } catch {
    return null;
  }
}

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
      .addChoices(
        { name: "UPI", value: "UPI" },
        { name: "LTC", value: "LTC" },
        { name: "SOL", value: "SOL" },
        { name: "USDT (SPL)", value: "USDT_SPL" }
      )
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
  const modeLabel = MODE_LABELS[mode] || mode;
  const buyer = interaction.options.getString("buyer");
  const receiptId = `TM-${Date.now()}-${interaction.user.id.slice(-4)}`;
  const createdAtIso = new Date().toISOString();
  const expiresAtIso = new Date(Date.now() + CRYPTO_PAYMENT_EXPIRY_MINUTES * 60 * 1000).toISOString();
  const buyerName = buyer || interaction.user.tag || interaction.user.username;
  const quote = mode !== "UPI" ? await getInrQuote(mode, amount.toFixed(2)) : null;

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
    if (mode !== "UPI") {
      const wallet = CRYPTO_WALLETS[mode];
      if (!wallet?.address) {
        return interaction.reply({
          content: `❌ Wallet address is missing for mode ${mode}. Please configure it before using this mode.`,
          ephemeral: true
        });
      }

      parsed.searchParams.set("wallet", wallet.address);
      parsed.searchParams.set("network", wallet.network);
      parsed.searchParams.set("expires", expiresAtIso);

      try {
        createPaymentIntent({
          receipt: receiptId,
          mode,
          amountInr: amount.toFixed(2),
          expectedCoinAmount: quote?.expectedCoinAmount ? quote.expectedCoinAmount.toFixed(8) : null,
          quoteInrRate: quote?.rateInr || null,
          tolerancePct: CRYPTO_TOLERANCE_PCT,
          confirmationsRequired: mode === "LTC" ? 2 : 1,
          buyer: buyerName,
          wallet: wallet.address,
          network: wallet.network,
          createdBy: interaction.user.id,
          createdAt: createdAtIso,
          expiresAt: expiresAtIso,
          status: "awaiting_payment"
        });
      } catch (intentErr) {
        console.error("Failed to create payment intent:", intentErr);
      }
    }
    paymentUrl = parsed.toString();
  } catch (error) {
    return interaction.reply({
      content: "❌ Payment link is not configured correctly. Please set a valid PAYMENT_REDIRECT_URL.",
      ephemeral: true
    });
  }

  const embed = new EmbedBuilder()
    .setTitle("💳 Premium Payment")
    .setDescription(`Click **Pay** to continue on our website and complete payment via **${modeLabel}**.\n\n⚠️ You will be leaving discord to complete your payment.`)
    .addFields(
      { name: "Amount", value: `₹${amount.toFixed(2)}`, inline: true },
      { name: "Mode", value: modeLabel, inline: true },
      { name: "Receipt", value: receiptId, inline: true },
      { name: "Time", value: `<t:${Math.floor(new Date(createdAtIso).getTime() / 1000)}:F>`, inline: false },
      { name: "Who is buying?", value: buyerName, inline: false },
      { name: "Recipient", value: PAYMENT_RECIPIENT_NAME, inline: false }
    )
    .setColor(0x00ff00)
    .setFooter({ text: "After payment, share your confirmation with the support team." })
    .setTimestamp();

  if (mode !== "UPI") {
    const wallet = CRYPTO_WALLETS[mode];
    if (wallet) {
      embed.addFields(
        { name: "Network", value: wallet.network, inline: true },
        { name: "Wallet", value: wallet.address, inline: false },
        {
          name: "Payment Expiry",
          value: `Expires in 15 minutes (<t:${Math.floor(new Date(expiresAtIso).getTime() / 1000)}:R>)`,
          inline: false
        }
      );
      embed.setFooter({ text: "Crypto payment expires in 15 minutes. Submit transaction hash before expiry." });
    }
  }

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setLabel("Pay")
      .setStyle(ButtonStyle.Link)
      .setURL(paymentUrl)
  );

  await interaction.reply({ embeds: [embed], components: [row] });
}
