import { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } from "discord.js";

export const ownerOnly = true;

export const data = new SlashCommandBuilder()
  .setName("payment")
  .setDescription("Generate a payment QR code (Owner only)")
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

  // Construct the UPI URL and QR API URL
  // The user provided: https://api.qrserver.com/v1/create-qr-code/?size=120x120&data=upi://pay?pa=ch-raghav@fam&pn=RaghavChaudhary&am=99.0
  // Requested size: 256x256
  const upiUrl = `upi://pay?pa=ch-raghav@fam&pn=RaghavChaudhary&am=${amount.toFixed(2)}`;
  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=256x256&data=${encodeURIComponent(upiUrl)}`;

  const embed = new EmbedBuilder()
    .setTitle("💳 Premium Payment")
    .setDescription(`Scan the QR code below to pay via **${mode}**.`)
    .addFields(
      { name: "Amount", value: `₹${amount.toFixed(2)}`, inline: true },
      { name: "Mode", value: mode, inline: true },
      { name: "Recipient", value: "Raghav Chaudhary", inline: false }
    )
    .setImage(qrUrl)
    .setColor(0x00ff00)
    .setFooter({ text: "Please send a screenshot of the payment for verification." })
    .setTimestamp();

  await interaction.reply({ embeds: [embed] });
}
