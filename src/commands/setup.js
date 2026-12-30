import {
  SlashCommandBuilder,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
} from "discord.js";
import { getPublicBaseUrl } from "../utils/publicUrl.js";

export const data = new SlashCommandBuilder()
  .setName("setup")
  .setDescription("🚀 Guided onboarding for new servers");

export async function execute(interaction) {
  const step = interaction.options.getString("step") || "1";

  const embeds = {
    "1": new EmbedBuilder()
      .setTitle("Step 1: Verification Setup")
      .setColor(0x5865f2)
      .setDescription("Secure your server by requiring users to verify their accounts.\n\n**Action:** Use `/verify setup` to configure the verified role and instructions.")
      .setFooter({ text: "Next: Create Tournament" }),
    "2": new EmbedBuilder()
      .setTitle("Step 2: Create Tournament")
      .setColor(0x5865f2)
      .setDescription(`Host your first competition in seconds.\n\n**Action:** Use \`/tournament create\` or visit the [Dashboard](${getPublicBaseUrl()}) to set up your event.`)
      .setFooter({ text: "Next: Invite Players" }),
    "3": new EmbedBuilder()
      .setTitle("Step 3: Invite Players")
      .setColor(0x5865f2)
      .setDescription("Spread the word and get players to join.\n\n**Action:** Use `/tournament announce` to post the tournament details in a public channel.")
      .setFooter({ text: "You're all set!" }),
  };

  const privacyUrl = `${getPublicBaseUrl()}/privacy-policy`;

  const mainEmbed = new EmbedBuilder()
    .setTitle("🚀 Getting Started")
    .setColor(0x5865f2)
    .setDescription("Welcome to Tournaments Master! Follow these 3 steps to get your server running:")
    .addFields(
      { name: "1️⃣ Verify Setup", value: "Secure your server with `/verify setup`", inline: false },
      { name: "2️⃣ Create Tournament", value: "Start an event with `/tournament create`", inline: false },
      { name: "3️⃣ Invite Players", value: "Get people joining with `/tournament announce`", inline: false }
    )
    .setFooter({ text: "Tip: Most settings can be managed via the Dashboard! Privacy policy is linked below." });

  const actionRow = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId("getting_started_open_guide")
      .setLabel("Guide")
      .setStyle(ButtonStyle.Primary),
    new ButtonBuilder()
      .setCustomId("getting_started_open_help")
      .setLabel("Help")
      .setStyle(ButtonStyle.Secondary)
  );

  const privacyRow = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setLabel("🔒 Privacy Policy")
      .setStyle(ButtonStyle.Link)
      .setURL(privacyUrl)
  );

  await interaction.reply({
    embeds: [mainEmbed, embeds["1"], embeds["2"], embeds["3"]],
    components: [actionRow, privacyRow],
  });
}
