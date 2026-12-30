
import {
  SlashCommandBuilder,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder,
} from "discord.js";
import { getPublicBaseUrl } from "../utils/publicUrl.js";

export const COMMAND_CATEGORIES = {
  tournament: {
    name: "🏆 Tournament",
    description: "Manage competitive tournaments",
    summary: "Manage tournaments",
    menuDescription: "Tournament management commands",
    commands: [
      {
        name: "/tournament create",
        desc: "Create a tournament with the interactive setup wizard using its tournament ID",
      },
      {
        name: "/tournament list",
        desc: "List all tournaments (with optional filter)",
      },
      {
        name: "/tournament view",
        desc: "View detailed tournament information",
      },
      {
        name: "/tournament join",
        desc: "Join an open tournament",
      },
      {
        name: "/tournament leave",
        desc: "Leave a tournament you joined",
      },
      {
        name: "/tournament manage",
        desc: "Admin: Manage tournament (players, slots, groups, start/end)",
      },
      {
        name: "/tournament results",
        desc: "Admin: Enter placements, preview a scorecard, and publish results",
      },
      {
        name: "/tournament start",
        desc: "Admin: Quickly start a tournament with optional room details",
      },
      {
        name: "/tournament announce",
        desc: "Admin: Announce tournament to a channel",
      },
      {
        name: "/tournament rules",
        desc: "View or update tournament rules",
      },
      {
        name: "/tournament automation",
        desc: "Configure tournament automation settings",
        premium: true,
      },
      {
        name: "/tournament export",
        desc: "Export tournament data",
        premium: true,
      },
    ],
  },
  scrim: {
    name: "🎯 Scrims",
    description: "Manage scrims, teams, fixtures, and match results",
    summary: "Scrim management",
    menuDescription: "Scrim lifecycle, fixtures, and results",
    commands: [
      {
        name: "/scrim create",
        desc: "Admin: Create a new scrim",
      },
      {
        name: "/scrim list",
        desc: "List all scrims (with optional lifecycle filter)",
      },
      {
        name: "/scrim view",
        desc: "View detailed scrim information",
      },
      {
        name: "/scrim join",
        desc: "Register your team to an open scrim",
      },
      {
        name: "/scrim leave",
        desc: "Leave a scrim team (leader/admin/organizer)",
      },
      {
        name: "/scrim fixtures",
        desc: "List/generate/manual-create scrim fixtures",
      },
      {
        name: "/scrim report",
        desc: "Submit a match result as team leader or admin",
      },
      {
        name: "/scrim confirm",
        desc: "Admin/organizer: Confirm or reject submitted results",
      },
      {
        name: "/scrim manage",
        desc: "Admin: Manage teams, fixture format, and scrim settings",
      },
      {
        name: "/scrim start",
        desc: "Admin/organizer: Start a scrim",
      },
      {
        name: "/scrim end",
        desc: "Admin/organizer: End a scrim",
      },
      {
        name: "/scrim export",
        desc: "Export scrim teams and matches as CSV (Pro/Elite)",
        premium: true,
      },
    ],
  },
  analytics: {
    name: "📊 Analytics",
    description: "Visual reporting for tournament, scrim, verification, and community activity",
    summary: "Visual activity reports",
    menuDescription: "Interactive analytics charts (Starter+)",
    commands: [
      {
        name: "/analytics",
        desc: "Manage Server: View interactive charts and filter metrics/timeframes (Starter+)",
        premium: true,
      },
    ],
  },
  points: {
    name: "💎 Points & Rewards",
    description: "Manage player points and leaderboards",
    summary: "Points & leaderboards",
    menuDescription: "Points and leaderboard commands",
    commands: [
      {
        name: "/points add",
        desc: "Admin: Award points to a user",
      },
      {
        name: "/points remove",
        desc: "Admin: Deduct points from a user",
      },
      {
        name: "/points set",
        desc: "Admin: Set exact points for a user",
      },
      {
        name: "/points view",
        desc: "Check your or another user's points",
      },
      {
        name: "/points reset",
        desc: "Admin: Reset all points",
      },
      {
        name: "/leaderboard",
        desc: "View top players by points (paginated)",
      },
    ],
  },
  moderation: {
    name: "⚔️ Moderation",
    description: "Server moderation tools",
    summary: "Moderation tools",
    menuDescription: "Moderation tools",
    commands: [
      {
        name: "/mod warn",
        desc: "Warn a member",
      },
      {
        name: "/mod kick",
        desc: "Remove a member from server",
      },
      {
        name: "/mod ban",
        desc: "Ban a user from server",
      },
      {
        name: "/mod unban",
        desc: "Remove a ban from a user",
      },
      {
        name: "/mod mute",
        desc: "Mute/timeout a member for specified duration",
      },
      {
        name: "/mod unmute",
        desc: "Unmute/remove timeout from a member",
      },
    ],
  },
  verification: {
    name: "✅ Verification",
    description: "Server verification system",
    summary: "Verify members",
    menuDescription: "Verification system",
    commands: [
      {
        name: "/verify setup",
        desc: "Admin: Set up verification system",
      },
      {
        name: "/verify status",
        desc: "View verification status",
      },
      {
        name: "/verify verified",
        desc: "List verified members",
      },
    ],
  },
  admin: {
    name: "⚙️ Admin",
    description: "Server administration",
    summary: "Server admin tools",
    menuDescription: "Admin and setup commands",
    commands: [
      {
        name: "/admin prefix",
        desc: "Set custom server prefix",
      },
      {
        name: "/reload",
        desc: "Owner: Reload commands (owner-only)",
        ownerOnly: true,
      },
      {
        name: "/admin settings",
        desc: "View server settings",
      },
      {
        name: "/admin backup",
        desc: "Backup server data",
      },
      {
        name: "/admin reset",
        desc: "Reset server data (tournaments/points/all)",
      },
      {
        name: "/admin stats",
        desc: "View detailed server statistics",
      },
      {
        name: "/setup",
        desc: "Guided onboarding for new servers",
      },
    ],
  },
  info: {
    name: "ℹ️ Information",
    description: "Get information about server and users",
    summary: "Server/user info",
    menuDescription: "Information and help commands",
    commands: [
      {
        name: "/help",
        desc: "Show command categories and usage",
      },
      {
        name: "/guide",
        desc: "Open the full interactive command guide",
      },
      {
        name: "/getting-started",
        desc: "Quick onboarding walkthrough",
      },
      {
        name: "/info server",
        desc: "Get server information and stats",
      },
      {
        name: "/info user",
        desc: "Get user profile information",
      },
      {
        name: "/info bot",
        desc: "Get bot status and version info",
      },
      {
        name: "/status",
        desc: "Show detailed bot and system status",
      },
    ],
  },
  utility: {
    name: "🔧 Utility",
    description: "General utility commands",
    summary: "Utility commands",
    menuDescription: "General utility commands",
    commands: [
      {
        name: "/utility ping",
        desc: "Check bot latency and response time",
      },
      {
        name: "/utility calculator",
        desc: "Perform simple math calculations",
      },
      {
        name: "/utility avatar",
        desc: "Get user avatar image",
      },
      {
        name: "/utility translate",
        desc: "Encode text with ROT13",
      },
      {
        name: "/report",
        desc: "Submit bug/suggestion/server/user reports",
      },
    ],
  },
  branding: {
    name: "🎨 Branding",
    description: "Server branding and customization",
    summary: "Branding & customization",
    menuDescription: "Branding and customization",
    commands: [
      {
        name: "/branding view",
        desc: "View current server customization",
      },
      {
        name: "/branding set-color",
        desc: "Set embed color (Starter+)",
        premium: true,
      },
      {
        name: "/branding set-name",
        desc: "Set custom guild name (Pro+)",
        premium: true,
      },
      {
        name: "/branding set-bio",
        desc: "Set custom guild bio (Pro+)",
        premium: true,
      },
      {
        name: "/branding set-avatar",
        desc: "Set custom guild avatar URL (Pro+)",
        premium: true,
      },
      {
        name: "/branding set-banner",
        desc: "Set custom guild banner URL (Pro+)",
        premium: true,
      },
      {
        name: "/branding set-footer",
        desc: "Set embed footer text (Pro+)",
        premium: true,
      },
      {
        name: "/branding set-emoji",
        desc: "Set custom emojis (Elite)",
        premium: true,
      },
      {
        name: "/branding reset",
        desc: "Reset branding to defaults",
      },
    ],
  },
  premium: {
    name: "💳 Premium",
    description: "Activate and manage premium plans",
    summary: "Premium key & plans",
    menuDescription: "Premium plans, keys, and webhooks",
    commands: [
      {
        name: "/premium status",
        desc: "Check current premium status",
        premium: true,
      },
      {
        name: "/premium plans",
        desc: "View available premium plans",
        premium: true,
      },
      {
        name: "/premium features",
        desc: "View features for your current plan",
        premium: true,
      },
      {
        name: "/premium limits",
        desc: "Check premium usage limits",
        premium: true,
      },
      {
        name: "/premium view",
        desc: "View current plan details",
        premium: true,
      },
      {
        name: "/premium list",
        desc: "List all premium plans and pricing",
        premium: true,
      },
      {
        name: "/genkey",
        desc: "Owner: Generate premium activation key for a user",
        ownerOnly: true,
        premium: true,
      },
      {
        name: "/activate-key",
        desc: "Activate your premium key in this server",
        premium: true,
      },
      {
        name: "/managekeys list",
        desc: "Owner: List generated premium keys",
        ownerOnly: true,
        premium: true,
      },
      {
        name: "/managekeys userkeys",
        desc: "Owner: View keys generated for a user",
        ownerOnly: true,
        premium: true,
      },
      {
        name: "/managekeys delete",
        desc: "Owner: Delete a generated premium key",
        ownerOnly: true,
        premium: true,
      },
      {
        name: "/webhooks create",
        desc: "Create webhook integration (Pro/Elite)",
        premium: true,
      },
      {
        name: "/webhooks list",
        desc: "List webhook integrations",
        premium: true,
      },
      {
        name: "/webhooks toggle",
        desc: "Enable or disable a webhook",
        premium: true,
      },
      {
        name: "/webhooks update",
        desc: "Update webhook URL/events",
        premium: true,
      },
      {
        name: "/webhooks remove",
        desc: "Remove a webhook",
        premium: true,
      },
      {
        name: "/webhooks test",
        desc: "Send a test webhook",
        premium: true,
      },
      {
        name: "/webhooks logs",
        desc: "View webhook delivery logs",
        premium: true,
      },
      {
        name: "/webhooks clear_logs",
        desc: "Clear webhook logs",
        premium: true,
      },
    ],
  },
  billing: {
    name: "💰 Billing",
    description: "Owner billing and payment review commands",
    summary: "Billing tools",
    menuDescription: "Owner billing and payment review",
    commands: [
      {
        name: "/payment",
        desc: "Owner: Generate payment checkout link",
        ownerOnly: true,
        premium: true,
      },
      {
        name: "/payment-review",
        desc: "Owner: Manually review a payment receipt",
        ownerOnly: true,
        premium: true,
      },
    ],
  },
  developer: {
    name: "🛠️ Developer",
    description: "Owner-only developer and control commands",
    summary: "Developer controls",
    menuDescription: "Owner-only controls",
    commands: [
      {
        name: "/control",
        desc: "Owner: Open bot control panel",
        ownerOnly: true,
      },
    ],
  },
};

const CATEGORY_ORDER = [
  "tournament",
  "scrim",
  "analytics",
  "points",
  "moderation",
  "verification",
  "admin",
  "info",
  "utility",
  "branding",
  "premium",
  "billing",
  "developer",
];

export function getPremiumBadge() {
  return process.env.PREMIUM_BADGE_EMOJI || process.env.PREMIUM_BADGE || process.env.EMOJI_PREMIUM || "💠";
}

export function canViewOwnerCommands(interaction) {
  const ownerGuildId = process.env.OWNER_GUILD_ID;
  const ownerId = process.env.OWNER_ID;
  return Boolean(
    (ownerGuildId && interaction.guildId === ownerGuildId) ||
    (ownerId && interaction.user.id === ownerId)
  );
}

export function getCategoryCommandsForUser(categoryKey, allowOwnerView = false) {
  const category = COMMAND_CATEGORIES[categoryKey];
  if (!category) return [];
  return category.commands.filter(cmd => {
    if (cmd.ownerOnly) return allowOwnerView;
    if (typeof cmd.desc === "string" && cmd.desc.trim().startsWith("Owner:")) return allowOwnerView;
    return true;
  });
}

export function getVisibleCategoryKeys(allowOwnerView = false) {
  return CATEGORY_ORDER.filter(key => getCategoryCommandsForUser(key, allowOwnerView).length > 0);
}

export function formatCommandsForHelp(commands, premiumBadge = getPremiumBadge()) {
  return commands
    .map(cmd => {
      const commandName = cmd.premium ? `${premiumBadge} ${cmd.name}` : cmd.name;
      return `**${commandName}**\n${cmd.desc}`;
    })
    .join("\n\n");
}

export const data = new SlashCommandBuilder()
  .setName("help")
  .setDescription("📖 Get help with commands")
  .addStringOption(o =>
    o.setName("category")
      .setDescription("Select a category (optional)")
      .addChoices(...CATEGORY_ORDER.map(key => ({ name: COMMAND_CATEGORIES[key].name, value: key })))
  );

export async function execute(interaction) {
  const selectedCategory = interaction.options.getString("category");
  const allowOwnerView = canViewOwnerCommands(interaction);
  const premiumBadge = getPremiumBadge();
  const webGuideUrl = `${getPublicBaseUrl()}/guide`;
  const privacyUrl = `${getPublicBaseUrl()}/privacy-policy`;

  // If category is specified, show that category
  if (selectedCategory) {
    const category = COMMAND_CATEGORIES[selectedCategory];
    if (!category) {
      return interaction.reply({ content: "❌ Category not found.", ephemeral: true });
    }

    const cmds = getCategoryCommandsForUser(selectedCategory, allowOwnerView);
    const hasPremiumCommands = cmds.some(cmd => cmd.premium);

    const categoryEmbed = new EmbedBuilder()
      .setAuthor({ name: "📖 Help" })
      .setTitle(category.name)
      .setColor(0x5865f2)
      .setDescription(`${category.description}${hasPremiumCommands ? `\n\n${premiumBadge} = Premium command` : ""}`)
      .addFields({
        name: "Commands",
        value: cmds.length > 0 ? formatCommandsForHelp(cmds, premiumBadge) : "No commands available",
      })
      .setFooter({ text: "Use /help with no category to see all categories" })
      .setTimestamp();

    return interaction.reply({
      embeds: [categoryEmbed],
      components: [
        new ActionRowBuilder().addComponents(
          new ButtonBuilder()
            .setLabel("🌐 Open Web Guide")
            .setStyle(ButtonStyle.Link)
            .setURL(webGuideUrl),
          new ButtonBuilder()
            .setLabel("🔒 Privacy Policy")
            .setStyle(ButtonStyle.Link)
            .setURL(privacyUrl)
        )
      ]
    });
  }

  // Show main help menu with category selection
  const visibleCategoryKeys = getVisibleCategoryKeys(allowOwnerView);

  const mainEmbed = new EmbedBuilder()
    .setAuthor({ name: "📖 Help" })
    .setTitle("📖 Tournaments Master Bot")
    .setColor(0x5865f2)
    .setDescription("Select a command category using the menu below:")
    .addFields(...visibleCategoryKeys.map(key => ({
      name: COMMAND_CATEGORIES[key].name,
      value: COMMAND_CATEGORIES[key].summary || COMMAND_CATEGORIES[key].description,
      inline: true,
    })))
    .setFooter({
      text: "Use the select menu or /help category to view specific commands • Privacy policy available on the dashboard",
    })
    .setTimestamp();

  // Create select menu for categories
  const selectMenu = new StringSelectMenuBuilder()
    .setCustomId("help_category_select")
    .setPlaceholder("🔍 Choose a category...")
    .addOptions(
      ...visibleCategoryKeys.map(key =>
        new StringSelectMenuOptionBuilder()
          .setLabel(COMMAND_CATEGORIES[key].name)
          .setValue(key)
          .setDescription(COMMAND_CATEGORIES[key].menuDescription || COMMAND_CATEGORIES[key].description)
      )
    );

  const selectRow = new ActionRowBuilder().addComponents(selectMenu);

  // Create quick command buttons
  const buttonRow = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId("help_tournament")
      .setLabel("Tournament")
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId("help_points")
      .setLabel("Points")
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId("help_moderation")
      .setLabel("Moderation")
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId("help_admin")
      .setLabel("Admin")
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId("help_open_guide")
      .setLabel("Guide")
      .setStyle(ButtonStyle.Secondary)
  );

  await interaction.reply({
    embeds: [mainEmbed],
    components: [
      selectRow,
      buttonRow,
      new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setLabel("🌐 Open Web Guide")
          .setStyle(ButtonStyle.Link)
          .setURL(webGuideUrl),
        new ButtonBuilder()
          .setLabel("🔒 Privacy Policy")
          .setStyle(ButtonStyle.Link)
          .setURL(privacyUrl)
      )
    ],
  });
}
