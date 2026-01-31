import { SlashCommandBuilder } from "discord.js";
import { handleUpgrade, handleDowngrade } from "./premium.js";

export const ownerOnly = true;
export const data = new SlashCommandBuilder()
  .setName("premium-admin")
  .setDescription("Owner: Premium admin actions (owner-only)")
  .addSubcommand(sub => sub.setName("upgrade").setDescription("Upgrade to a premium plan").addStringOption(opt => opt.setName("plan").setDescription("Plan to upgrade to (starter/pro/elite)").setRequired(true)))
  .addSubcommand(sub => sub.setName("downgrade").setDescription("Downgrade to free plan"));

export async function execute(interaction) {
  const sub = interaction.options.getSubcommand();
  const guildId = interaction.guildId;

  try {
    if (sub === "upgrade") return handleUpgrade(interaction, guildId);
    if (sub === "downgrade") return handleDowngrade(interaction, guildId);
    return interaction.reply({ content: "Unknown subcommand.", ephemeral: true });
  } catch (err) {
    console.error("Premium-admin error:", err);
    return interaction.reply({ content: "❌ An error occurred.", ephemeral: true });
  }
}
