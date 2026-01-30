
import {
  SlashCommandBuilder,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder,
} from "discord.js";

const COMMAND_CATEGORIES = {
  tournament: {
    name: "🏆 Tournament",
    description: "Manage competitive tournaments",
    commands: [
      {
        name: "/tournament create",
        desc: "Create a new tournament",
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
        name: "/tournament announce",
        desc: "Admin: Announce tournament to a channel",
      },
    ],
  },
  points: {
    name: "💎 Points & Rewards",
    description: "Manage player points and leaderboards",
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
    commands: [
      {
        name: "/admin prefix",
        desc: "Set custom server prefix",
      },
      {
        name: "/reload",
        desc: "Owner: Reload commands (owner-only)",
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
    ],
  },
  info: {
    name: "ℹ️ Information",
    description: "Get information about server and users",
    commands: [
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
    ],
  },
  utility: {
    name: "🔧 Utility",
    description: "General utility commands",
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
    ],
  },
  premium: {
    name: "💳 Premium",
    description: "Activate and manage premium plans",
    commands: [
      {
        name: "/genkey",
        desc: "Owner: Generate premium activation key for a user",
      },
      {
        name: "/premium-admin upgrade",
        desc: "Owner: Upgrade a guild (testing only)",
      },
      {
        name: "/premium-admin downgrade",
        desc: "Owner: Downgrade a guild (testing only)",
      },
      {
        name: "/activate-key",
        desc: "Activate your premium key in this server",
      },
      {
        name: "/managekeys",
        desc: "Owner: Manage generated premium keys",
      },
      {
        name: "/premium",
        desc: "Check and manage your server's premium plan",
      },
    ],
  },
};

export const data = new SlashCommandBuilder()
  .setName("help")
  .setDescription("📖 Get help with commands")
  .addStringOption(o =>
    o.setName("category")
      .setDescription("Select a category (optional)")
      .addChoices(
        { name: "🏆 Tournament", value: "tournament" },
        { name: "💎 Points & Rewards", value: "points" },
        { name: "⚔️ Moderation", value: "moderation" },
        { name: "✅ Verification", value: "verification" },
        { name: "⚙️ Admin", value: "admin" },
        { name: "ℹ️ Information", value: "info" },
        { name: "🔧 Utility", value: "utility" },
        { name: "💳 Premium", value: "premium" }
      )
  );

export async function execute(interaction) {
  const selectedCategory = interaction.options.getString("category");
  const OWNER_GUILD_ID = process.env.OWNER_GUILD_ID || "1455234458184712285";
  const OWNER_ID = process.env.OWNER_ID;
  const allowOwnerView = interaction.guildId === OWNER_GUILD_ID || interaction.user.id === OWNER_ID;

  // If category is specified, show that category
  if (selectedCategory) {
    const category = COMMAND_CATEGORIES[selectedCategory];

    // filter out owner-only commands unless allowed
    const cmds = category.commands.filter(cmd => {
      if (typeof cmd.desc === "string" && cmd.desc.trim().startsWith("Owner:")) {
        return allowOwnerView;
      }
      return true;
    });

    const categoryEmbed = new EmbedBuilder()
      .setAuthor({ name: "📖 Help" })
      .setTitle(category.name)
      .setColor(0x5865f2)
      .setDescription(category.description)
      .addFields({
        name: "Commands",
        value: cmds.length > 0 ? cmds.map(cmd => `**${cmd.name}**\n${cmd.desc}`).join("\n\n") : "No commands available",
      })
      .setFooter({ text: "Use /help with no category to see all categories" })
      .setTimestamp();

    return interaction.reply({ embeds: [categoryEmbed] });
  }

  // Show main help menu with category selection
  const mainEmbed = new EmbedBuilder()
    .setAuthor({ name: "📖 Help" })
    .setTitle("📖 Tournaments Master Bot")
    .setColor(0x5865f2)
    .setDescription("Select a command category using the menu below:")
    .addFields(
      {
        name: "🏆 Tournament",
        value: "Manage tournaments",
        inline: true,
      },
      {
        name: "💎 Points & Rewards",
        value: "Points & leaderboards",
        inline: true,
      },
      {
        name: "⚔️ Moderation",
        value: "Moderation tools",
        inline: true,
      },
      {
        name: "✅ Verification",
        value: "Verify members",
        inline: true,
      },
      {
        name: "⚙️ Admin",
        value: "Server admin tools",
        inline: true,
      },
      {
        name: "ℹ️ Information",
        value: "Server/user info",
        inline: true,
      },
      {
        name: "🔧 Utility",
        value: "Utility commands",
        inline: true,
      },
      {
        name: "💳 Premium",
        value: "Premium key & plans",
        inline: true,
      }
    )
    .setFooter({
      text: "Use the select menu or /help category to view specific commands",
    })
    .setTimestamp();

  // Create select menu for categories
  const selectMenu = new StringSelectMenuBuilder()
    .setCustomId("help_category_select")
    .setPlaceholder("🔍 Choose a category...")
    .addOptions(
      new StringSelectMenuOptionBuilder()
        .setLabel("🏆 Tournament")
        .setValue("tournament")
        .setDescription("Tournament management commands"),
      new StringSelectMenuOptionBuilder()
        .setLabel("💎 Points & Rewards")
        .setValue("points")
        .setDescription("Points and leaderboard commands"),
      new StringSelectMenuOptionBuilder()
        .setLabel("⚔️ Moderation")
        .setValue("moderation")
        .setDescription("Moderation tools"),
      new StringSelectMenuOptionBuilder()
        .setLabel("✅ Verification")
        .setValue("verification")
        .setDescription("Verification system"),
      new StringSelectMenuOptionBuilder()
        .setLabel("⚙️ Admin")
        .setValue("admin")
        .setDescription("Admin commands"),
      new StringSelectMenuOptionBuilder()
        .setLabel("ℹ️ Information")
        .setValue("info")
        .setDescription("Information commands"),
      new StringSelectMenuOptionBuilder()
        .setLabel("🔧 Utility")
        .setValue("utility")
        .setDescription("Utility commands"),
      new StringSelectMenuOptionBuilder()
        .setLabel("💳 Premium")
        .setValue("premium")
        .setDescription("Premium key activation"),
      new StringSelectMenuOptionBuilder()
        .setLabel("🎨 Branding")
        .setValue("branding")
        .setDescription("Server branding and customization")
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
      .setStyle(ButtonStyle.Secondary)
  );

  await interaction.reply({
    embeds: [mainEmbed],
    components: [selectRow, buttonRow],
  });
}
