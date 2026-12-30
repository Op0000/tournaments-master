import {
  SlashCommandBuilder,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder,
} from "discord.js";
import {
  COMMAND_CATEGORIES,
  canViewOwnerCommands,
  getCategoryCommandsForUser,
  getVisibleCategoryKeys,
  getPremiumBadge,
} from "./help.js";

const GUIDE_STYLE = {
  color: 0x5865f2,
};

const DETAILED_GUIDE_TEXT = {
  tournament: {
    "/tournament create": "Opens an interactive setup wizard to create a tournament and its private room. Supply the tournament ID in the command, then complete the details, capacity, mode, and optional automation settings; players can then join using that ID.",
    "/tournament list": "Shows every tournament in this server. You can quickly check open, started, or ended tournaments.",
    "/tournament view": "Opens full details for one tournament, including status, players, and settings.",
    "/tournament join": "Lets a player register for an open tournament using the tournament ID.",
    "/tournament leave": "Removes your registration from that tournament if you joined by mistake or changed your mind.",
    "/tournament manage": "Admin control panel for one tournament. Use it to edit players, slots, groups, and other controls.",
    "/tournament results": "Admin workflow for entering placements and scores, previewing a generated PNG scorecard, and publishing the image with a text summary in the tournament channel.",
    "/tournament start": "Fast start command for admins. You can add room ID/password quickly, and Pro+ can add auto-end timing.",
    "/tournament announce": "Posts tournament details to a selected channel so your community can see and join.",
    "/tournament rules": "Views, updates, or resets tournament rules so everyone follows the same format.",
    "/tournament automation": "Premium automation settings for start/end timing and trigger conditions. Best for hands-off hosting.",
    "/tournament export": "Exports registrations to CSV/Excel so you can review, archive, or share participant data.",
  },
  scrim: {
    "/scrim create": "Creates a new scrim event with mode, fixture type, and optional automation settings.",
    "/scrim list": "Shows all scrims in your server, and can filter by open/started/ended lifecycle.",
    "/scrim view": "Displays one scrim with current status, teams, matches, and result counters.",
    "/scrim join": "Registers your team into an open scrim while enforcing team size rules for solo/duo/squad.",
    "/scrim leave": "Removes your team from a scrim. Team leaders can leave, while admins can force-remove teams.",
    "/scrim fixtures": "Lists fixtures or generates/manual-creates matches depending on the scrim format.",
    "/scrim report": "Submits a match winner for admin review. Intended for participating team leaders.",
    "/scrim confirm": "Admin or organizer action to approve or reject submitted match results.",
    "/scrim manage": "Admin control command for team cleanup, max teams, fixture format updates, and scrim deletion.",
    "/scrim start": "Moves a scrim from open to started state so reporting and match progress can begin.",
    "/scrim end": "Closes a started scrim and locks the lifecycle as ended.",
    "/scrim export": "Exports teams and matches to CSV for records or external reporting.",
  },
  premium: {
    "/premium status": "Checks your guild plan, active state, and premium health in one quick view.",
    "/premium plans": "Shows available plans and what each one unlocks before you upgrade.",
    "/premium features": "Lists feature access for your current plan so you know what is enabled right now.",
    "/premium limits": "Shows usage limits like tournament caps and how much space is left.",
    "/premium view": "Displays detailed plan info for this guild in a readable format.",
    "/premium list": "Quick comparison list of all plans and pricing.",
    "/activate-key": "Activates a purchased key for the current server.",
    "/webhooks create": "Adds a webhook endpoint so tournament events can be sent to external tools.",
    "/webhooks list": "Shows all configured webhooks for this guild.",
    "/webhooks toggle": "Enables or disables an existing webhook without removing it.",
    "/webhooks update": "Edits webhook URL or subscribed events.",
    "/webhooks remove": "Deletes an unused webhook configuration.",
    "/webhooks test": "Sends a test event so you can confirm the endpoint is working.",
    "/webhooks logs": "Shows webhook delivery history for debugging failures.",
    "/webhooks clear_logs": "Clears stored webhook logs when you want a fresh history.",
  },
};

function getCategoryGuideIntro(categoryKey) {
  switch (categoryKey) {
    case "tournament":
      return "This is the main section for running tournaments from start to finish. Create an event, collect players, start matches, and close events with minimal manual work.";
    case "scrim":
      return "Use this section to run scrims with team-based registration, fixture generation, result reporting, and admin confirmations.";
    case "premium":
      return "This section controls plans, premium unlocks, activation keys, and webhook integrations. Use it to manage billing-related feature access safely.";
    case "verification":
      return "Use this category to set up and monitor member verification. Verified users can be trusted and auto-assigned roles across configured guilds.";
    case "admin":
      return "Admin tools help configure the server and maintain clean data. These commands are best for server owners and trusted staff.";
    default:
      return "Use these commands for this category based on what you want to do. Each command below includes a plain-language explanation.";
  }
}

function getSimpleGuideText(cmd) {
  return cmd.desc || "Runs this command action.";
}

function getGuideTextForCommand(categoryKey, cmd) {
  const detailedMap = DETAILED_GUIDE_TEXT[categoryKey] || {};
  return detailedMap[cmd.name] || getSimpleGuideText(cmd);
}

function buildCommandGuideBlocks(categoryKey, commands, premiumBadge) {
  return commands.map((cmd) => {
    const premiumPrefix = cmd.premium ? `${premiumBadge} ` : "";
    const ownerLine = cmd.ownerOnly ? "\nOwner-only: This command is restricted to bot owner scope." : "";
    return `**${premiumPrefix}${cmd.name}**\n${getGuideTextForCommand(categoryKey, cmd)}${ownerLine}`;
  });
}

function chunkTextBlocks(blocks, limit = 1000) {
  const chunks = [];
  let current = "";

  for (const block of blocks) {
    const candidate = current ? `${current}\n\n${block}` : block;
    if (candidate.length <= limit) {
      current = candidate;
    } else {
      if (current) chunks.push(current);
      current = block;
    }
  }

  if (current) chunks.push(current);
  return chunks;
}

export function buildGuideMainView(allowOwnerView) {
  const visibleCategoryKeys = getVisibleCategoryKeys(allowOwnerView);

  const mainEmbed = new EmbedBuilder()
    .setAuthor({ name: "📘 Guide" })
    .setTitle("📘 Tournaments Master Full Guide")
    .setColor(GUIDE_STYLE.color)
    .setDescription(
      "Pick a category to see a simple but complete explanation of all commands.\n" +
      "Use this when training staff or learning commands quickly."
    )
    .addFields(
      ...visibleCategoryKeys.map((key) => ({
        name: COMMAND_CATEGORIES[key].name,
        value: COMMAND_CATEGORIES[key].menuDescription || COMMAND_CATEGORIES[key].description,
        inline: true,
      }))
    )
    .setFooter({ text: "Use the select menu or buttons to open a category guide" })
    .setTimestamp();

  const selectMenu = new StringSelectMenuBuilder()
    .setCustomId("guide_category_select")
    .setPlaceholder("📚 Choose a category for detailed guide...")
    .addOptions(
      ...visibleCategoryKeys.map((key) =>
        new StringSelectMenuOptionBuilder()
          .setLabel(COMMAND_CATEGORIES[key].name)
          .setValue(key)
          .setDescription(COMMAND_CATEGORIES[key].menuDescription || COMMAND_CATEGORIES[key].description)
      )
    );

  const selectRow = new ActionRowBuilder().addComponents(selectMenu);

  const buttonRow = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId("guide_tournament")
      .setLabel("Tournament Guide")
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId("guide_scrim")
      .setLabel("Scrims Guide")
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId("guide_premium")
      .setLabel("Premium Guide")
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId("guide_admin")
      .setLabel("Admin Guide")
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId("guide_verification")
      .setLabel("Verification")
      .setStyle(ButtonStyle.Secondary)
  );

  const navRow = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId("guide_open_help")
      .setLabel("Open Help")
      .setStyle(ButtonStyle.Primary)
  );

  return { embeds: [mainEmbed], components: [selectRow, buttonRow, navRow] };
}

export function buildGuideCategoryView(categoryKey, allowOwnerView) {
  const category = COMMAND_CATEGORIES[categoryKey];
  if (!category) return null;

  const premiumBadge = getPremiumBadge();
  const commands = getCategoryCommandsForUser(categoryKey, allowOwnerView);
  const hasPremiumCommands = commands.some((cmd) => cmd.premium);

  const blocks = buildCommandGuideBlocks(categoryKey, commands, premiumBadge);
  const chunks = chunkTextBlocks(blocks);

  const embed = new EmbedBuilder()
    .setAuthor({ name: "📘 Guide" })
    .setTitle(`${category.name} Guide`)
    .setColor(GUIDE_STYLE.color)
    .setDescription(
      `${getCategoryGuideIntro(categoryKey)}${hasPremiumCommands ? `\n\n${premiumBadge} = Premium command` : ""}`
    )
    .setFooter({ text: "Use /guide for full menu • Use buttons below to navigate" })
    .setTimestamp();

  if (!chunks.length) {
    embed.addFields({ name: "Commands", value: "No commands available for your view." });
  } else {
    chunks.slice(0, 8).forEach((chunk, idx) => {
      embed.addFields({
        name: `Commands ${chunks.length > 1 ? `(${idx + 1}/${chunks.length})` : ""}`,
        value: chunk,
      });
    });
  }

  const navRow = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId("guide_back")
      .setLabel("← Back to Guide Menu")
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId("guide_open_help")
      .setLabel("Open Help")
      .setStyle(ButtonStyle.Primary)
  );

  return { embeds: [embed], components: [navRow] };
}

export const data = new SlashCommandBuilder()
  .setName("guide")
  .setDescription("📘 Full command guide in simple words")
  .addStringOption((o) =>
    o
      .setName("category")
      .setDescription("Open a specific category guide (optional)")
      .addChoices(
        { name: "🏆 Tournament", value: "tournament" },
        { name: "🎯 Scrims", value: "scrim" },
        { name: "💳 Premium", value: "premium" },
        { name: "⚙️ Admin", value: "admin" },
        { name: "✅ Verification", value: "verification" },
        { name: "💎 Points & Rewards", value: "points" },
        { name: "⚔️ Moderation", value: "moderation" },
        { name: "ℹ️ Information", value: "info" },
        { name: "🔧 Utility", value: "utility" },
        { name: "🎨 Branding", value: "branding" },
        { name: "💰 Billing", value: "billing" },
        { name: "🛠️ Developer", value: "developer" }
      )
  );

export async function execute(interaction) {
  const selectedCategory = interaction.options.getString("category");
  const allowOwnerView = canViewOwnerCommands(interaction);

  if (selectedCategory) {
    const view = buildGuideCategoryView(selectedCategory, allowOwnerView);
    if (!view) {
      return interaction.reply({ content: "❌ Category not found.", ephemeral: true });
    }
    return interaction.reply(view);
  }

  return interaction.reply(buildGuideMainView(allowOwnerView));
}
