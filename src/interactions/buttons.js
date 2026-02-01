import {
  EmbedBuilder,
  ButtonBuilder,
  ButtonStyle,
  ActionRowBuilder,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder,
} from "discord.js";
import { markRestart } from "../utils/restartFlag.js";
import { loadGuild, saveGuild } from "../storage/guildStore.js";
import {
  grantPlayerAccess,
  updateTournamentInfo
} from "../utils/tournamentChannel.js";
import { markUserVerified, isUserVerified } from "../storage/verifiedUsers.js";
import analyticsUtil from "../utils/analytics.js";
import { triggerWebhooks } from "../premium/webhooks.js";

const COMMAND_CATEGORIES = {
  tournament: {
    name: "🏆 Tournament",
    description: "Manage competitive tournaments",
    commands: [
      { name: "/tournament create", desc: "Create a new tournament (auto-creates private channel)" },
      { name: "/tournament list", desc: "List all tournaments" },
      { name: "/tournament view", desc: "View tournament details" },
      { name: "/tournament join", desc: "Join a tournament (auto-grants channel access)" },
      { name: "/tournament leave", desc: "Leave a tournament" },
      { name: "/tournament manage", desc: "Admin: Manage tournament" },
      { name: "/tournament announce", desc: "Admin: Announce tournament" },
      { name: "/tournament rules", desc: "View or set tournament rules" },
    ],
  },
  points: {
    name: "💎 Points & Rewards",
    description: "Manage player points and leaderboards",
    commands: [
      { name: "/points add", desc: "Admin: Award points" },
      { name: "/points remove", desc: "Admin: Deduct points" },
      { name: "/points set", desc: "Admin: Set exact points" },
      { name: "/points view", desc: "Check points" },
      { name: "/points reset", desc: "Admin: Reset all points" },
      { name: "/leaderboard", desc: "View top players" },
    ],
  },
  moderation: {
    name: "⚔️ Moderation",
    description: "Server moderation tools",
    commands: [
      { name: "/mod warn", desc: "Warn a member" },
      { name: "/mod kick", desc: "Remove member" },
      { name: "/mod ban", desc: "Ban a user" },
      { name: "/mod unban", desc: "Unban a user" },
      { name: "/mod mute", desc: "Mute a member" },
      { name: "/mod unmute", desc: "Unmute a member" },
    ],
  },
  verification: {
    name: "✅ Verification",
    description: "Server verification system",
    commands: [
      { name: "/verify setup", desc: "Admin: Set up verification" },
      { name: "/verify status", desc: "View verification status" },
      { name: "/verify verified", desc: "List verified members" },
    ],
  },
  admin: {
    name: "⚙️ Admin",
    description: "Server administration",
    commands: [
      { name: "/admin prefix", desc: "Set custom prefix" },
      { name: "/admin settings", desc: "View settings" },
      { name: "/admin backup", desc: "Backup data" },
      { name: "/admin reset", desc: "Reset data" },
      { name: "/admin stats", desc: "View statistics" },
    ],
  },
  info: {
    name: "ℹ️ Information",
    description: "Get information about server and users",
    commands: [
      { name: "/info server", desc: "Server information" },
      { name: "/info user", desc: "User information" },
      { name: "/info bot", desc: "Bot status" },
    ],
  },
  utility: {
    name: "🔧 Utility",
    description: "General utility commands",
    commands: [
      { name: "/utility ping", desc: "Check bot latency" },
      { name: "/utility calculator", desc: "Math calculator" },
      { name: "/utility avatar", desc: "Get user avatar" },
      { name: "/utility translate", desc: "Encode text (ROT13)" },
    ],
  },
};

export async function handleButtons(interaction) {
  const { customId } = interaction;

  /* ===== CONTROL COMMANDS ===== */
  if (customId === "ctrl_restart") {
    await interaction.reply({ content: "♻️ Restarting..." });
    markRestart();
    process.exit(0);
  }

  if (customId === "ctrl_status") {
    const ping = interaction.client.ws.ping;
    const embed = new EmbedBuilder()
      .setTitle("🤖 Bot Status")
      .setColor(0x5865f2)
      .addFields(
        { name: "Ping", value: `${ping}ms`, inline: true },
        { name: "Uptime", value: `${Math.floor(interaction.client.uptime / 60000)}m`, inline: true },
        { name: "Guilds", value: `${interaction.client.guilds.cache.size}`, inline: true }
      );
    await interaction.reply({ embeds: [embed], ephemeral: true });
  }

  /* ===== VERIFICATION ===== */
  if (customId === "verify_button") {
    const guildData = loadGuild(interaction.guildId);

    if (!guildData.verification?.enabled) {
      return interaction.reply({
        content: "❌ Verification is not set up for this server.",
        ephemeral: true,
      });
    }

    // Check if user is already verified globally
    if (isUserVerified(interaction.user.id)) {
      // Ensure they have the role in this guild
      try {
        const role = await interaction.guild.roles.fetch(guildData.verification.role);
        if (role && !interaction.member.roles.cache.has(role.id)) {
          await interaction.member.roles.add(role);
        }
      } catch (error) {
        console.error("Error assigning verification role:", error);
      }

      return interaction.reply({
        content: "✅ You are already verified globally!",
        ephemeral: true,
      });
    }

    // Mark user as verified globally
    const username = `${interaction.user.username}#${interaction.user.discriminator || '0000'}`;
    markUserVerified(interaction.user.id, username);

    // Assign role in this guild
    try {
      const role = await interaction.guild.roles.fetch(guildData.verification.role);
      if (role) {
        await interaction.member.roles.add(role);
      }
    } catch (error) {
      console.error("Error assigning verification role:", error);
    }

    const embed = new EmbedBuilder()
      .setTitle("✅ Verification Complete")
      .setColor(0x57f287)
      .setDescription(
        "Welcome! You have been verified globally.\n\n" +
        "🌐 Your verification works across **all servers** with this bot.\n" +
        "✅ You now have the verified role in this server."
      )
      .setTimestamp();

    await interaction.reply({ embeds: [embed], ephemeral: true });

    // Analytics: record verification for guild (non-blocking)
    try {
      analyticsUtil.recordEvent(interaction.guildId, "verification", { userId: interaction.user.id });
    } catch (e) {
      console.error("analytics.recordEvent failed (verify_button):", e);
    }

    // Fire webhook: verification.success (non-blocking)
    try {
      triggerWebhooks(interaction.guildId, "verification.verified", { userId: interaction.user.id, username }).catch(e => console.error("Webhook trigger failed (verification.verified):", e));
    } catch (e) {
      console.error("Failed to dispatch verification.verified webhook:", e);
    }
  }

  /* ===== HELP MENU INTERACTIONS ===== */
  if (customId === "help_category_select") {
    const category = interaction.values?.[0];
    if (!category || !COMMAND_CATEGORIES[category]) {
      if (!interaction.replied && !interaction.deferred) {
        await interaction.reply({ content: "❌ Category not found.", flags: 1 << 6 });
      }
      return;
    }
    const categoryData = COMMAND_CATEGORIES[category];

    const embed = new EmbedBuilder()
      .setAuthor({ name: "📖 Help" })
      .setTitle(categoryData.name)
      .setColor(0x5865f2)
      .setDescription(categoryData.description)
      .addFields({
        name: "Commands",
        value: categoryData.commands.map(cmd => `**${cmd.name}**\n${cmd.desc}`).join("\n\n"),
      })
      .setFooter({ text: "Use /help to view other categories" })
      .setTimestamp();

    const backButton = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId("help_back")
        .setLabel("← Back to Categories")
        .setStyle(ButtonStyle.Secondary)
    );

    await interaction.update({
      embeds: [embed],
      components: [backButton],
    });
  }

  if (customId === "help_back") {
    const mainEmbed = new EmbedBuilder()
      .setAuthor({ name: "📖 Help" })
      .setTitle("📖 Tournaments Master Bot")
      .setColor(0x5865f2)
      .setDescription("Select a command category using the menu below:")
      .addFields(
        { name: "🏆 Tournament", value: "Manage tournaments", inline: true },
        { name: "💎 Points & Rewards", value: "Points & leaderboards", inline: true },
        { name: "⚔️ Moderation", value: "Moderation tools", inline: true },
        { name: "✅ Verification", value: "Verify members", inline: true },
        { name: "⚙️ Admin", value: "Server admin tools", inline: true },
        { name: "ℹ️ Information", value: "Server/user info", inline: true },
        { name: "🔧 Utility", value: "Utility commands", inline: true }
      )
      .setFooter({
        text: "Use the select menu or /help category to view specific commands",
      })
      .setTimestamp();

    const selectMenu = new StringSelectMenuBuilder()
      .setCustomId("help_category_select")
      .setPlaceholder("🔍 Choose a category...")
      .addOptions(
        new StringSelectMenuOptionBuilder()
          .setLabel("🏆 Tournament")
          .setValue("tournament"),
        new StringSelectMenuOptionBuilder()
          .setLabel("💎 Points & Rewards")
          .setValue("points"),
        new StringSelectMenuOptionBuilder()
          .setLabel("⚔️ Moderation")
          .setValue("moderation"),
        new StringSelectMenuOptionBuilder()
          .setLabel("✅ Verification")
          .setValue("verification"),
        new StringSelectMenuOptionBuilder()
          .setLabel("⚙️ Admin")
          .setValue("admin"),
        new StringSelectMenuOptionBuilder()
          .setLabel("ℹ️ Information")
          .setValue("info"),
        new StringSelectMenuOptionBuilder()
          .setLabel("🔧 Utility")
          .setValue("utility")
      );

    const selectRow = new ActionRowBuilder().addComponents(selectMenu);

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

    await interaction.update({
      embeds: [mainEmbed],
      components: [selectRow, buttonRow],
    });
  }

  // Quick help buttons
  const helpButtonCategories = {
    help_tournament: "tournament",
    help_points: "points",
    help_moderation: "moderation",
    help_admin: "admin",
  };

  if (helpButtonCategories[customId]) {
    const category = helpButtonCategories[customId];
    const categoryData = COMMAND_CATEGORIES[category];

    const embed = new EmbedBuilder()
      .setAuthor({ name: "📖 Help" })
      .setTitle(categoryData.name)
      .setColor(0x5865f2)
      .setDescription(categoryData.description)
      .addFields({
        name: "Commands",
        value: categoryData.commands.map(cmd => `**${cmd.name}**\n${cmd.desc}`).join("\n\n"),
      })
      .setFooter({ text: "Use /help to view other categories" })
      .setTimestamp();

    const backButton = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId("help_back")
        .setLabel("← Back to Categories")
        .setStyle(ButtonStyle.Secondary)
    );

    await interaction.update({
      embeds: [embed],
      components: [backButton],
    });
  }

  /* ===== LEADERBOARD PAGINATION ===== */
  if (customId.startsWith("leaderboard_")) {
    const [, action, pageStr] = customId.split("_");
    const currentPage = parseInt(pageStr);
    const guildData = loadGuild(interaction.guildId);
    const pointsData = guildData.points || {};

    const entries = Object.entries(pointsData).sort((a, b) => b[1] - a[1]);
    const pageSize = 10;
    const totalPages = Math.ceil(entries.length / pageSize);

    let newPage = currentPage;
    if (action === "next") newPage++;
    if (action === "prev") newPage--;

    if (newPage < 0 || newPage >= totalPages) {
      return interaction.reply({
        content: "❌ Cannot navigate to that page.",
        ephemeral: true,
      });
    }

    const pageEntries = entries.slice(newPage * pageSize, (newPage + 1) * pageSize);
    const leaderboardText = pageEntries
      .map(
        (entry, i) =>
          `**#${newPage * pageSize + i + 1}** <@${entry[0]}> — \`${entry[1]} pts\``
      )
      .join("\n");

    const embed = new EmbedBuilder()
      .setAuthor({ name: "🏅 Leaderboard" })
      .setTitle(`💎 Top Points - Page ${newPage + 1}/${totalPages}`)
      .setColor(0x5865f2)
      .setDescription(leaderboardText)
      .addFields(
        { name: "Total Users", value: `${entries.length}`, inline: true },
        { name: "Total Points", value: `${Object.values(pointsData).reduce((a, b) => a + b, 0)}`, inline: true }
      )
      .setFooter({ text: `Page ${newPage + 1} of ${totalPages}` })
      .setTimestamp();

    const buttons = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`leaderboard_prev_${newPage}`)
        .setLabel("← Previous")
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(newPage === 0),
      new ButtonBuilder()
        .setCustomId(`leaderboard_next_${newPage}`)
        .setLabel("Next →")
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(newPage === totalPages - 1)
    );

    await interaction.update({
      embeds: [embed],
      components: [buttons],
    });
  }

  /* ===== ADMIN RESET CONFIRMATION ===== */
  if (customId.startsWith("admin_reset_confirm_")) {
    const category = customId.replace("admin_reset_confirm_", "");
    const guildData = loadGuild(interaction.guildId);

    if (category === "tournaments") {
      guildData.tournaments = {};
    } else if (category === "points") {
      guildData.points = {};
    } else if (category === "all") {
      guildData.tournaments = {};
      guildData.points = {};
      guildData.verification = { enabled: false, channel: null, role: null, verified: [] };
    }

    saveGuild(interaction.guildId, guildData);

    const embed = new EmbedBuilder()
      .setTitle("✅ Data Reset Complete")
      .setColor(0x57f287)
      .setDescription(`All **${category}** data has been reset.`)
      .setTimestamp();

    await interaction.update({
      embeds: [embed],
      components: [],
    });
  }

  if (customId === "admin_reset_cancel") {
    const embed = new EmbedBuilder()
      .setTitle("❌ Reset Cancelled")
      .setColor(0xfee75c)
      .setDescription("Data reset has been cancelled.")
      .setTimestamp();

    await interaction.update({
      embeds: [embed],
      components: [],
    });
  }

  /* ===== TOURNAMENT JOIN BUTTON ===== */
  if (customId.startsWith("tournament_join_")) {
    const tournamentId = customId.replace("tournament_join_", "");
    const guildData = loadGuild(interaction.guildId);
    const t = guildData.tournaments?.[tournamentId];

    if (!t) {
      return interaction.reply({
        content: `❌ Tournament **${tournamentId}** not found.`,
        ephemeral: true,
      });
    }

    if (t.lifecycle !== "open") {
      return interaction.reply({
        content: `❌ This tournament is no longer open for registration (Status: ${t.lifecycle}).`,
        ephemeral: true,
      });
    }

    // Support legacy and new player formats when checking registration
    const alreadyRegistered = t.players && t.players.some(p => (typeof p === 'string' ? p === interaction.user.id : p && p.userId === interaction.user.id));
    if (alreadyRegistered) {
      return interaction.reply({
        content: `❌ You are already registered for **${t.name}**.${t.channelId ? ` Check <#${t.channelId}> for tournament info.` : ""}`,
        ephemeral: true,
      });
    }

    if (t.maxSlots > 0 && (t.players?.length || 0) >= t.maxSlots) {
      return interaction.reply({
        content: `❌ Tournament **${t.name}** is full (${t.players?.length || 0}/${t.maxSlots} players).`,
        ephemeral: true,
      });
    }

    // Show a modal to collect join details (In-Game ID, Rank, Mode, Teammates)
    try {
      const { ModalBuilder, TextInputBuilder, TextInputStyle } = await import('discord.js');

      const modal = new ModalBuilder()
        .setCustomId(`tournament_join_modal_${tournamentId}`)
        .setTitle(`Join: ${t.name}`);

      const ingameInput = new TextInputBuilder()
        .setCustomId('ingame_id')
        .setLabel('In-Game ID')
        .setStyle(TextInputStyle.Short)
        .setMaxLength(100)
        .setRequired(true);

      const rankInput = new TextInputBuilder()
        .setCustomId('rank')
        .setLabel('Rank / Level')
        .setStyle(TextInputStyle.Short)
        .setMaxLength(50)
        .setRequired(true);

      const modeInput = new TextInputBuilder()
        .setCustomId('mode')
        .setLabel('Mode (Solo/Duo/Squad)')
        .setStyle(TextInputStyle.Short)
        .setMaxLength(20)
        .setRequired(true);

      const teammatesInput = new TextInputBuilder()
        .setCustomId('teammates')
        .setLabel('Teammates (comma separated, optional)')
        .setStyle(TextInputStyle.Short)
        .setMaxLength(200)
        .setRequired(false);

      const passInput = new TextInputBuilder()
        .setCustomId('pass')
        .setLabel('Tournament Password (if required)')
        .setStyle(TextInputStyle.Short)
        .setMaxLength(200)
        .setRequired(false);

      const row1 = new ActionRowBuilder().addComponents(ingameInput);
      const row2 = new ActionRowBuilder().addComponents(rankInput);
      const row3 = new ActionRowBuilder().addComponents(modeInput);
      const row4 = new ActionRowBuilder().addComponents(teammatesInput);

      // If tournament is password protected, include the password field in the modal
      if (t.pass) {
        const row5 = new ActionRowBuilder().addComponents(passInput);
        await interaction.showModal(modal.addComponents(row1, row2, row3, row4, row5));
      } else {
        await interaction.showModal(modal.addComponents(row1, row2, row3, row4));
      }
    } catch (err) {
      console.error('Failed to show join modal:', err);
      return interaction.reply({ content: '❌ Failed to open join form. Try again later.', ephemeral: true });
    }
  }
}
