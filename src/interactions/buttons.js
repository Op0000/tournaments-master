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
import {
  COMMAND_CATEGORIES,
  canViewOwnerCommands,
  getCategoryCommandsForUser,
  getVisibleCategoryKeys,
  getPremiumBadge,
  formatCommandsForHelp,
} from "../commands/help.js";
import {
  buildGuideMainView,
  buildGuideCategoryView,
} from "../commands/guide.js";

function buildMainHelpView(allowOwnerView) {
  const visibleCategoryKeys = getVisibleCategoryKeys(allowOwnerView);
  const webGuideUrl = `${process.env.DASHBOARD_URL || "http://bot.vgtournaments.games:9016"}/guide`;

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
      text: "Use the select menu or /help category to view specific commands",
    })
    .setTimestamp();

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

  const linkRow = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setLabel("🌐 Open Web Guide")
      .setStyle(ButtonStyle.Link)
      .setURL(webGuideUrl)
  );

  return { embeds: [mainEmbed], components: [selectRow, buttonRow, linkRow] };
}

export async function handleButtons(interaction) {
  const { customId } = interaction;
  const webGuideUrl = `${process.env.DASHBOARD_URL || "http://bot.vgtournaments.games:9016"}/guide`;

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
    const allowOwnerView = canViewOwnerCommands(interaction);
    const premiumBadge = getPremiumBadge();
    const commands = getCategoryCommandsForUser(category, allowOwnerView);
    const hasPremiumCommands = commands.some(cmd => cmd.premium);

    const embed = new EmbedBuilder()
      .setAuthor({ name: "📖 Help" })
      .setTitle(categoryData.name)
      .setColor(0x5865f2)
      .setDescription(`${categoryData.description}${hasPremiumCommands ? `\n\n${premiumBadge} = Premium command` : ""}`)
      .addFields({
        name: "Commands",
        value: commands.length ? formatCommandsForHelp(commands, premiumBadge) : "No commands available",
      })
      .setFooter({ text: "Use /help to view other categories" })
      .setTimestamp();

    const backButton = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId("help_back")
        .setLabel("← Back to Categories")
        .setStyle(ButtonStyle.Secondary),
      new ButtonBuilder()
        .setLabel("🌐 Web Guide")
        .setStyle(ButtonStyle.Link)
        .setURL(webGuideUrl)
    );

    await interaction.update({
      embeds: [embed],
      components: [backButton],
    });
  }

  if (customId === "help_back") {
    const allowOwnerView = canViewOwnerCommands(interaction);
    await interaction.update(buildMainHelpView(allowOwnerView));
  }

  if (customId === "help_open_guide") {
    const allowOwnerView = canViewOwnerCommands(interaction);
    await interaction.update(buildGuideMainView(allowOwnerView));
    return;
  }

  if (customId === "getting_started_open_guide") {
    const allowOwnerView = canViewOwnerCommands(interaction);
    await interaction.update(buildGuideMainView(allowOwnerView));
    return;
  }

  if (customId === "getting_started_open_help") {
    const allowOwnerView = canViewOwnerCommands(interaction);
    await interaction.update(buildMainHelpView(allowOwnerView));
    return;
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
    const allowOwnerView = canViewOwnerCommands(interaction);
    const premiumBadge = getPremiumBadge();
    const commands = getCategoryCommandsForUser(category, allowOwnerView);
    const hasPremiumCommands = commands.some(cmd => cmd.premium);

    const embed = new EmbedBuilder()
      .setAuthor({ name: "📖 Help" })
      .setTitle(categoryData.name)
      .setColor(0x5865f2)
      .setDescription(`${categoryData.description}${hasPremiumCommands ? `\n\n${premiumBadge} = Premium command` : ""}`)
      .addFields({
        name: "Commands",
        value: commands.length ? formatCommandsForHelp(commands, premiumBadge) : "No commands available",
      })
      .setFooter({ text: "Use /help to view other categories" })
      .setTimestamp();

    const backButton = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId("help_back")
        .setLabel("← Back to Categories")
        .setStyle(ButtonStyle.Secondary),
      new ButtonBuilder()
        .setLabel("🌐 Web Guide")
        .setStyle(ButtonStyle.Link)
        .setURL(webGuideUrl)
    );

    await interaction.update({
      embeds: [embed],
      components: [backButton],
    });
    return;
  }

  const guideButtonCategories = {
    guide_tournament: "tournament",
    guide_premium: "premium",
    guide_admin: "admin",
    guide_verification: "verification",
  };

  if (customId === "guide_category_select") {
    const category = interaction.values?.[0];
    const allowOwnerView = canViewOwnerCommands(interaction);
    const view = buildGuideCategoryView(category, allowOwnerView);

    if (!view) {
      if (!interaction.replied && !interaction.deferred) {
        await interaction.reply({ content: "❌ Category not found.", flags: 1 << 6 });
      }
      return;
    }

    await interaction.update(view);
    return;
  }

  if (customId === "guide_back") {
    const allowOwnerView = canViewOwnerCommands(interaction);
    await interaction.update(buildGuideMainView(allowOwnerView));
    return;
  }

  if (customId === "guide_open_help") {
    const allowOwnerView = canViewOwnerCommands(interaction);
    await interaction.update(buildMainHelpView(allowOwnerView));
    return;
  }

  if (guideButtonCategories[customId]) {
    const category = guideButtonCategories[customId];
    const allowOwnerView = canViewOwnerCommands(interaction);
    const view = buildGuideCategoryView(category, allowOwnerView);
    if (!view) {
      await interaction.reply({ content: "❌ Category not found.", flags: 1 << 6 });
      return;
    }
    await interaction.update(view);
    return;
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
