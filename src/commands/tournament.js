import {
  SlashCommandBuilder,
  EmbedBuilder,
  PermissionFlagsBits,
  ButtonBuilder,
  ButtonStyle,
  ActionRowBuilder,
  AttachmentBuilder,
} from "discord.js";
import { loadGuild, saveGuild } from "../storage/guildStore.js";
import {
  createTournamentChannel,
  grantPlayerAccess,
  revokePlayerAccess,
  updateTournamentInfo,
  sendTournamentAnnouncement,
  buildTournamentEmbed,
  buildRulesEmbed,
  DEFAULT_RULES
} from "../utils/tournamentChannel.js";
import { 
  checkLimitGate, 
  checkFeatureGate,
  checkAutomationGate,
  createLimitExceededEmbed,
  checkLimitWithSoftFail
} from "../premium/featureGates.js";
import { getPremiumStatus, hasFeature, canUseAutomation, logPremiumEvent, incrementUsage, getEmbedColor } from "../premium/premiumUtils.js";
import analyticsUtil from "../utils/analytics.js";
import { triggerWebhooks } from "../premium/webhooks.js";
import { logActivity } from "../storage/activityLog.js";
import { 
  generateTournamentCSV, 
  generateTournamentExcel, 
  generateExportFilename,
  validateExportRequest,
  getExportStats
} from "../utils/tournamentExport.js";

/* =======================
   COMMAND DEFINITION
======================= */
export const data = new SlashCommandBuilder()
  .setName("tournament")
  .setDescription("🏆 Tournament management system")

  // CREATE
  .addSubcommand(s =>
    s.setName("create")
      .setDescription("Create a new tournament")
      .addStringOption(o =>
        o.setName("id")
          .setDescription("Tournament ID (unique identifier)")
          .setRequired(true)
      )
      .addStringOption(o =>
        o.setName("name")
          .setDescription("Tournament name (optional)")
          .setRequired(false)
      )
      .addIntegerOption(o =>
        o.setName("maxslots")
          .setDescription("Maximum players (0 = unlimited)")
          .setMinValue(0)
      )
      .addIntegerOption(o =>
        o.setName("groups")
          .setDescription("Number of groups")
      )
      .addBooleanOption(o =>
        o.setName("public_listing")
          .setDescription("Make this tournament publicly listed (requires premium)")
      )
      .addStringOption(o =>
        o.setName("banner_url")
          .setDescription("Optional banner image URL for tournament (Pro+)")
      )
      .addStringOption(o =>
        o.setName("description")
          .setDescription("Tournament description")
      )
      .addStringOption(o =>
        o.setName("prize")
          .setDescription("Prize pool or rewards")
      )
      // Automation options (optional, premium features)
      .addBooleanOption(o =>
        o.setName("automation_enabled")
          .setDescription("Enable automation for this tournament (requires premium)")
      )
      .addStringOption(o =>
        o.setName("start_at")
          .setDescription("ISO start time / timestamp (e.g., 2026-01-01T20:00:00Z)")
      )
      .addBooleanOption(o =>
        o.setName("start_when_full")
          .setDescription("Automatically start when tournament becomes full")
      )
      .addIntegerOption(o =>
        o.setName("start_when_players")
          .setDescription("Automatically start when player count reaches this number")
          .setMinValue(0)
      )
      .addStringOption(o =>
        o.setName("end_at")
          .setDescription("ISO end time / timestamp")
      )
      .addIntegerOption(o =>
        o.setName("end_after_minutes")
          .setDescription("Automatically end X minutes after the tournament starts")
          .setMinValue(0)
      )
  )
  .addSubcommand(s =>
    s.setName("list")
      .setDescription("List all tournaments")
      .addStringOption(o =>
        o.setName("filter")
          .setDescription("Filter by status")
          .addChoices(
            { name: "Open", value: "open" },
            { name: "Started", value: "started" },
            { name: "Ended", value: "ended" }
          )
      )
  )

  // VIEW
  .addSubcommand(s =>
    s.setName("view")
      .setDescription("View tournament details")
      .addStringOption(o =>
        o.setName("id")
          .setDescription("Tournament ID")
          .setRequired(true)
      )
  )

  // JOIN / LEAVE
  .addSubcommand(sub =>
  sub
    .setName("join")
    .setDescription("Join a tournament")
    .addStringOption(opt =>
      opt
        .setName("id")
        .setDescription("Tournament ID")
        .setRequired(true)
    )
    .addStringOption(opt =>
      opt
        .setName("ingame_id")
        .setDescription("Your in-game ID / username")
        .setRequired(true)
    )
    .addStringOption(opt =>
      opt
        .setName("rank")
        .setDescription("Your rank or level")
        .setRequired(true)
    )
    .addStringOption(opt =>
      opt
        .setName("mode")
        .setDescription("Game mode")
        .setRequired(true)
        .addChoices(
          { name: "Solo", value: "solo" },
          { name: "Duo", value: "duo" },
          { name: "Squad", value: "squad" }
        )
    )
    .addStringOption(opt =>
      opt
        .setName("teammates")
        .setDescription("Teammates (comma separated, if any)")
        .setRequired(false)
    )
    .addStringOption(opt =>
      opt
        .setName("pass")
        .setDescription("Tournament password (if required)")
        .setRequired(false)
    )
   )
  .addSubcommand(s =>
    s.setName("leave")
      .setDescription("Leave a tournament")
      .addStringOption(o =>
        o.setName("id")
          .setDescription("Tournament ID")
          .setRequired(true)
      )
  )

  // MANAGE PANEL
  .addSubcommand(s =>
    s.setName("manage")
      .setDescription("Admin tournament management")
      .addStringOption(o =>
        o.setName("id")
          .setDescription("Tournament ID")
          .setRequired(true)
      )
      .addStringOption(o =>
        o.setName("action")
          .setDescription("Action to perform")
          .setRequired(true)
          .addChoices(
            { name: "View Players", value: "players" },
            { name: "Kick Player", value: "kick" },
            { name: "Set Max Slots", value: "slots" },
            { name: "Set Groups", value: "groups" },
            { name: "Start Tournament", value: "start" },
            { name: "End Tournament", value: "end" },
            { name: "Show Triggerer", value: "triggerer" },
            { name: "Share Password", value: "sharepass" }
          )
      )
      .addUserOption(o =>
        o.setName("user")
          .setDescription("Player to kick (required for kick action)")
      )
      .addIntegerOption(o =>
        o.setName("number")
          .setDescription("Value for slots/groups")
          .setMinValue(0)
      )
      // Optional room info when starting a tournament
      .addStringOption(o =>
        o.setName("room_id")
          .setDescription("Optional room/room ID to post when starting")
          .setRequired(false)
      )
      .addStringOption(o =>
        o.setName("room_pass")
          .setDescription("Optional room password to post when starting")
          .setRequired(false)
      )
  )

  // ANNOUNCE
  .addSubcommand(s =>
    s.setName("announce")
      .setDescription("Announce tournament to channel")
      .addStringOption(o =>
        o.setName("id")
          .setDescription("Tournament ID")
          .setRequired(true)
      )
      .addChannelOption(o =>
        o.setName("channel")
          .setDescription("Channel to announce in")
          .setRequired(true)
      )
      .addStringOption(o =>
        o.setName("message")
          .setDescription("Custom announcement message")
      )
  )

  // RULES - New subcommand
  .addSubcommand(s =>
    s.setName("rules")
      .setDescription("View or set tournament rules")
      .addStringOption(o =>
        o.setName("id")
          .setDescription("Tournament ID")
          .setRequired(true)
      )
      .addStringOption(o =>
        o.setName("action")
          .setDescription("Action to perform")
          .setRequired(true)
          .addChoices(
            { name: "View Rules", value: "view" },
            { name: "Set Rules", value: "set" },
            { name: "Reset to Default", value: "reset" }
          )
      )
  )
  .addSubcommand(s =>
    s.setName("automation")
      .setDescription("Configure tournament automation (admin only, premium)")
      .addStringOption(o =>
        o.setName("id")
          .setDescription("Tournament ID")
          .setRequired(true)
      )
      .addBooleanOption(o =>
        o.setName("enabled")
          .setDescription("Enable or disable automation for this tournament")
      )
      .addStringOption(o =>
        o.setName("start_at")
          .setDescription("ISO start time (e.g., 2026-01-01T20:00:00Z)")
      )
      .addBooleanOption(o =>
        o.setName("start_when_full")
          .setDescription("Start when max slots are filled")
      )
      .addIntegerOption(o =>
        o.setName("start_when_players")
          .setDescription("Start when player count reaches this number")
      )
      .addStringOption(o =>
        o.setName("end_at")
          .setDescription("ISO end time")
      )
      .addIntegerOption(o =>
        o.setName("end_after_minutes")
          .setDescription("Automatically end X minutes after start")
      )
      .addBooleanOption(o =>
        o.setName("clear")
          .setDescription("Clear automation settings for this tournament")
      )
  )
  .addSubcommand(s =>
    s.setName("export")
      .setDescription("Export tournament registrations (CSV or Excel)")
      .addStringOption(o =>
        o.setName("id")
          .setDescription("Tournament ID")
          .setRequired(true)
      )
      .addStringOption(o =>
        o.setName("format")
          .setDescription("Export format")
          .setRequired(true)
          .addChoices(
            { name: "CSV (Comma-Separated Values)", value: "csv" },
            { name: "Excel (CSV with UTF-8 BOM)", value: "excel" }
          )
      )
  );

// Automation command handler will be processed in the main execute flow


/* =======================
   EXECUTION
======================= */
export async function execute(interaction) {
  try {
    const guildData = loadGuild(interaction.guildId);
    
    // Ensure required properties exist
    if (!guildData.tournaments) guildData.tournaments = {};
    if (!guildData.points) guildData.points = {};

    const sub = interaction.options.getSubcommand();

    const createEmbed = () =>
      new EmbedBuilder()
        .setAuthor({ name: "🏆 Tournament System" });

    /* ---------- CREATE ---------- */
    if (sub === "create") {
      if (!interaction.member?.permissions.has(PermissionFlagsBits.ManageGuild)) {
        return interaction.reply({
          content: "❌ Admin only. You need `Manage Guild` permission.",
          ephemeral: true,
        });
      }

      // 🔐 PREMIUM CHECK: Max tournaments limit
      const limitCheck = checkLimitGate(interaction.guildId, "maxActiveTournaments");
      if (!limitCheck.allowed) {
        const embed = createLimitExceededEmbed("maxActiveTournaments", 
          limitCheck.limit, 
          getPremiumStatus(interaction.guildId));
        return interaction.reply({ embeds: [embed], ephemeral: true });
      }

      const id = interaction.options.getString("id").trim();
      const name = interaction.options.getString("name")?.trim() || id;
      const maxSlots = interaction.options.getInteger("maxslots") ?? 0;
      const groups = interaction.options.getInteger("groups") ?? 0;
      const description = interaction.options.getString("description") || "";
      const prize = interaction.options.getString("prize") || "";

      if (!id) {
        return interaction.reply({
          content: "❌ Tournament ID cannot be empty.",
          ephemeral: true,
        });
      }

      if (guildData.tournaments[id]) {
        return interaction.reply({
          content: `❌ Tournament **${id}** already exists.`,
          ephemeral: true,
        });
      }

      // Defer reply as channel creation might take time
      await interaction.deferReply();

      // Create tournament data first
      const tournamentData = {
        id,
        name,
        lifecycle: "open",
        maxSlots,
        groups,
        description,
        prize,
        players: [],
        rules: [...DEFAULT_RULES],
        createdAt: new Date().toISOString(),
        channelId: null,
        infoMessageId: null,
        rulesMessageId: null,
        organizerId: interaction.user.id,
        automation: {
          enabled: false,
          startAt: null,
          startWhenPlayers: null,
          startWhenFull: false,
          endAt: null,
          endAfterMinutes: null
        }
      };

      // optional premium fields
      const requestedPublicListing = interaction.options.getBoolean("public_listing");
      if (requestedPublicListing && !hasFeature(interaction.guildId, "publicListings")) {
        return interaction.reply({ 
          content: "❌ Public listings require Pro or Elite plan.", 
          ephemeral: true 
        });
      }
      tournamentData.publicListing = requestedPublicListing || false;

      // Entry settings
      tournamentData.isPaid = interaction.options.getBoolean("is_paid") || false;
      tournamentData.pass = interaction.options.getString("pass") || null;

      // Automation options (premium gated)
      const automationEnabled = interaction.options.getBoolean("automation_enabled");
      const createStartAt = interaction.options.getString("start_at");
      const createStartWhenFull = interaction.options.getBoolean("start_when_full");
      const createStartWhenPlayers = interaction.options.getInteger("start_when_players");
      const createEndAt = interaction.options.getString("end_at");
      const createEndAfterMinutes = interaction.options.getInteger("end_after_minutes");

      if (automationEnabled || createStartAt || createStartWhenFull || createStartWhenPlayers || createEndAt || createEndAfterMinutes) {
        // Check automation permission
        const automationGate = checkAutomationGate(interaction.guildId, "autoStartTournaments");
        if (!automationGate.allowed) {
          return interaction.reply({ content: automationGate.message, ephemeral: true });
        }

        // If scheduling a start time, check scheduled limits
        if (createStartAt) {
          const scheduleLimit = checkLimitGate(interaction.guildId, "maxScheduledTournaments");
          if (!scheduleLimit.allowed) {
            return interaction.reply({ content: scheduleLimit.message, ephemeral: true });
          }
          // increment scheduled usage tracking
          try { incrementUsage(interaction.guildId, "scheduledCount", 1); } catch (e) {}
        }

        tournamentData.automation = {
          enabled: !!automationEnabled,
          startAt: createStartAt || null,
          startWhenPlayers: createStartWhenPlayers || null,
          startWhenFull: !!createStartWhenFull,
          endAt: createEndAt || null,
          endAfterMinutes: createEndAfterMinutes || null
        };
      }

      // bannerUrl only allowed for premium plans that support banners
      const requestedBanner = interaction.options.getString("banner_url") || null;
      try {
        if (requestedBanner && hasFeature(interaction.guildId, "customBranding")) {
          tournamentData.bannerUrl = requestedBanner;
        } else if (requestedBanner) {
          // ignore the field safely and inform user
          return interaction.reply({ content: "❌ Setting a banner requires Pro or higher plan.", ephemeral: true });
        } else {
          tournamentData.bannerUrl = null;
        }
      } catch (e) {
        tournamentData.bannerUrl = null;
      }

      // Create private tournament channel
      try {
        const channelInfo = await createTournamentChannel(
          interaction.guild,
          tournamentData,
          interaction.user.id
        );

        tournamentData.channelId = channelInfo.channelId;
        tournamentData.infoMessageId = channelInfo.messageId;
        tournamentData.rulesMessageId = channelInfo.rulesMessageId;
      } catch (channelError) {
        console.error("Failed to create tournament channel:", channelError);
        // Continue without channel if it fails
      }

      guildData.tournaments[id] = tournamentData;
      saveGuild(interaction.guildId, guildData);

      // Best-effort analytics: record tournament creation for time-series analytics
      try {
        analyticsUtil.recordEvent(interaction.guildId, "tournament_created", { userId: interaction.user.id });
      } catch (e) {
        console.error("analytics.recordEvent failed (create command):", e);
      }

      // Fire webhooks (non-blocking)
      try {
        triggerWebhooks(interaction.guildId, "tournament.created", { tournament: tournamentData }).catch(e => console.error("Webhook trigger failed (create):", e));
      } catch (e) {
        console.error("Failed to dispatch tournament.created webhook:", e);
      }
      
      try {
        const activeCount = Object.values(guildData.tournaments || {}).filter(t => t.lifecycle === 'open').length;
        const softLimitWarning = null; // Placeholder if logic was needed
        
        const embed = createEmbed()
          .setTitle("✅ Tournament Created")
          .setColor(0x57f287)
          .addFields(
            { name: "Tournament ID", value: `\`${id}\``, inline: true },
            { name: "Tournament Name", value: name, inline: true },
            { name: "Status", value: "🟢 Open", inline: true },
            { name: "Max Players", value: maxSlots === 0 ? "Unlimited" : maxSlots.toString(), inline: true },
            { name: "Groups", value: groups.toString(), inline: true },
            { name: "Players", value: "0", inline: true }
          )
          .setTimestamp();

        if (tournamentData.channelId) {
          embed.addFields({
            name: "🔒 Private Channel",
            value: `<#${tournamentData.channelId}> created automatically`
          });
        }

        if (description) {
          embed.setDescription(description);
        }

        if (softLimitWarning) {
          embed.addFields({
            name: "⚠️ Soft Limit Warning",
            value: softLimitWarning
          });
        }

        // Log premium event
        logPremiumEvent(interaction.guildId, "tournament_created", { 
          id, 
          maxSlots, 
          activeCount: activeCount
        });

        await interaction.editReply({ embeds: [embed] });
      } catch (e) {
        console.error("tournament.create.finalization failed:", e);
      }
    }

    /* ---------- LIST ---------- */
    if (sub === "list") {
      const filter = interaction.options.getString("filter");
      const tournaments = Object.values(guildData.tournaments || {});
      const filtered = filter
        ? tournaments.filter(t => t?.lifecycle === filter)
        : tournaments;

      if (!filtered.length) {
        return interaction.reply({
          content: filter
            ? `❌ No tournaments found with status: **${filter}**`
            : "❌ No tournaments found in this server.",
          ephemeral: true,
        });
      }

      const embed = createEmbed()
        .setTitle("🏆 Tournaments")
        .setColor(0x5865f2)
        .setDescription(
          filtered
            .map(
              t =>
                `**${t?.name || t?.id}** \`${t?.id}\`\n` +
                `Status: ${t?.lifecycle === "open" ? "🟢 Open" : t?.lifecycle === "started" ? "🟡 Started" : "🔴 Ended"} | Players: ${(t?.players?.length || 0)}/${t?.maxSlots === 0 ? "∞" : t?.maxSlots || 0}` +
                (t?.channelId ? ` | <#${t.channelId}>` : "")
            )
            .join("\n\n")
        )
        .setFooter({ text: `Total: ${filtered.length} tournament(s)` })
        .setTimestamp();

      return interaction.reply({ embeds: [embed] });
    }

    /* ---------- VIEW ---------- */
    if (sub === "view") {
      const id = interaction.options.getString("id").trim();
      const t = guildData.tournaments[id];

      if (!t) {
        return interaction.reply({
          content: `❌ Tournament **${id}** not found.`,
          ephemeral: true,
        });
      }

      const embed = buildTournamentEmbed(t, interaction.guildId);

      if (t.channelId) {
        embed.addFields({
          name: "🔒 Tournament Channel",
          value: `<#${t.channelId}>`,
          inline: true
        });
      }

      return interaction.reply({ embeds: [embed] });
    }

    /* ---------- JOIN ---------- */
    if (sub === "join") {
      const id = interaction.options.getString("id").trim();
      const t = guildData.tournaments[id];

      if (!t) {
        return interaction.reply({
          content: `❌ Tournament **${id}** not found.`,
          ephemeral: true,
        });
      }

      if (t.lifecycle !== "open") {
        return interaction.reply({
          content: `❌ This tournament is no longer open (Status: ${t.lifecycle}).`,
          ephemeral: true,
        });
      }

      // Check if already registered
      if (t.players && t.players.some(p => (typeof p === 'string' ? p === interaction.user.id : p && p.userId === interaction.user.id))) {
        return interaction.reply({
          content: `❌ You are already registered for **${t.name}**.`,
          ephemeral: true,
        });
      }

      if (t.maxSlots > 0 && (t.players?.length || 0) >= t.maxSlots) {
        return interaction.reply({
          content: `❌ Tournament **${t.name}** is full (${t.players?.length || 0}/${t.maxSlots} players).`,
          ephemeral: true,
        });
      }

      // Deferring to Modal
      try {
        const { ModalBuilder, TextInputBuilder, TextInputStyle } = await import('discord.js');

        const modal = new ModalBuilder()
          .setCustomId(`tournament_join_modal_${id}`)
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
      return;
    }
  if (!maxPlayersCheck.allowed) {
    const embed = createLimitExceededEmbed("maxPlayersPerTournament",
      maxPlayersCheck.limit,
      getPremiumStatus(interaction.guildId));
    return interaction.reply({ embeds: [embed], ephemeral: true });
  }

  // Soft limit warning for players
  const playerSoftCheck = checkLimitWithSoftFail(interaction.guildId, "maxPlayersPerTournament", playerCount);
  let playerSoftWarning = playerSoftCheck.warning || null;

  if (t.maxSlots > 0 && t.players.length >= t.maxSlots) {
    return interaction.reply({
      content: `❌ Tournament **${t.name}** is full (${t.players.length}/${t.maxSlots} players).`,
      ephemeral: true,
    });
  }

  await interaction.deferReply({ ephemeral: true });

  // Store player with metadata (NEW STRUCTURE)
  t.players.push({
    userId: interaction.user.id,
    ingameId,
    rank,
    mode,
    teammates,
    joinedAt: Date.now(),
  });

  saveGuild(interaction.guildId, guildData);

  // Record player join in analytics (best-effort)
  try {
    analyticsUtil.recordEvent(interaction.guildId, "player_joined", { userId: interaction.user.id });
  } catch (e) {
    console.error("analytics.recordEvent failed (join command):", e);
  }

  // Grant access to tournament channel
  if (t.channelId) {
    try {
      await grantPlayerAccess(
        interaction.guild,
        t.channelId,
        interaction.user.id
      );
    } catch (err) {
      console.error("Error granting channel access:", err);
    }

    // Update pinned tournament info
    if (t.infoMessageId) {
      try {
        await updateTournamentInfo(
          interaction.guild,
          t.channelId,
          t.infoMessageId,
          t
        );
      } catch (err) {
        console.error("Error updating tournament info:", err);
      }
    }
  }

  // Check automation triggers (start when full or threshold)
  try {
    if (t.automation && t.automation.enabled) {
      // If start when full or player threshold configured, attempt immediate start
      const sched = await import("../utils/tournamentScheduler.js");
      // Attempt to start - scheduler will no-op if conditions not met
      await sched.default._tryStart(interaction.guildId, t, interaction.client, "player_join", interaction.user.id);
    }
  } catch (e) {
    console.error("Failed to trigger automation on join:", e);
  }

  const embed = createEmbed()
    .setTitle("✅ Joined Tournament")
    .setColor(0x57f287)
    .addFields(
      { name: "🏆 Tournament", value: t.name, inline: true },
      { name: "🎮 In-Game ID", value: ingameId, inline: true },
      { name: "📊 Rank / Level", value: rank, inline: true },
      { name: "👥 Mode", value: mode.toUpperCase(), inline: true },
      {
        name: "🤝 Teammates",
        value: teammates.length ? teammates.join(", ") : "—",
        inline: false,
      },
      {
        name: "👤 Total Players",
        value: `${t.players.length}/${t.maxSlots === 0 ? "∞" : t.maxSlots}`,
        inline: true,
      }
    )
    .setTimestamp();

  if (t.channelId) {
    embed.addFields({
      name: "🔓 Channel Access",
      value: `You now have access to <#${t.channelId}>`,
    });
  }

  if (playerSoftWarning) {
    embed.addFields({
      name: "⚠️ Soft Limit Warning",
      value: playerSoftWarning
    });
  }

  // Log premium event
  logPremiumEvent(interaction.guildId, "player_joined", {
    tournamentId: id,
    playerId: interaction.user.id,
    totalPlayers: t.players.length
  });

  // Fire webhooks (non-blocking)
  try {
    triggerWebhooks(interaction.guildId, "tournament.player_joined", {
      tournamentId: id,
      player: {
        userId: interaction.user.id,
        ingameId,
        rank,
        mode,
        teammates
      },
      totalPlayers: t.players.length
    }).catch(e => console.error("Webhook trigger failed (player_joined):", e));
  } catch (e) {
    console.error("Failed to dispatch tournament.player_joined webhook:", e);
  }

  return interaction.editReply({ embeds: [embed] });
}

    /* ---------- LEAVE ---------- */
    if (sub === "leave") {
      const id = interaction.options.getString("id").trim();
      const t = guildData.tournaments[id];

      if (!t) {
        return interaction.reply({
          content: `❌ Tournament **${id}** not found.`,
          ephemeral: true,
        });
      }

      if (!t.players || !t.players.some(p => (typeof p === 'string' ? p === interaction.user.id : p && p.userId === interaction.user.id))) {
        return interaction.reply({
          content: `❌ You are not registered for **${t.name}**.`,
          ephemeral: true,
        });
      }

      await interaction.deferReply();

// Remove user entries (support both legacy string list and new object list)
  t.players = t.players.filter(p => {
    if (typeof p === 'string') return p !== interaction.user.id;
    if (p && typeof p === 'object' && p.userId) return p.userId !== interaction.user.id;
    return true;
  });

  saveGuild(interaction.guildId, guildData);

  // Analytics: player left
  try {
    analyticsUtil.recordEvent(interaction.guildId, "player_left", { userId: interaction.user.id });
  } catch (e) {
    console.error("analytics.recordEvent failed (leave command):", e);
  }

      // Revoke access to tournament channel
      if (t.channelId) {
        try {
          await revokePlayerAccess(interaction.guild, t.channelId, interaction.user.id);
        } catch (err) {
          console.error("Error revoking channel access:", err);
        }

        // Update pinned tournament info
        if (t.infoMessageId) {
          try {
            await updateTournamentInfo(interaction.guild, t.channelId, t.infoMessageId, t);
          } catch (err) {
            console.error("Error updating tournament info:", err);
          }
        }
      }

      const embed = createEmbed()
        .setTitle("✅ Left Tournament")
        .setColor(0x57f287)
        .addFields(
          { name: "Tournament", value: t.name, inline: true },
          { name: "Remaining Players", value: `${t.players.length}/${t.maxSlots === 0 ? "∞" : t.maxSlots}`, inline: true }
        )
        .setTimestamp();

      return interaction.editReply({ embeds: [embed] });
    }

    /* ---------- MANAGE ---------- */
    if (sub === "manage") {
      if (!interaction.member?.permissions.has(PermissionFlagsBits.ManageGuild)) {
        return interaction.reply({
          content: "❌ Admin only. You need `Manage Guild` permission.",
          ephemeral: true,
        });
      }

      const id = interaction.options.getString("id").trim();
      const action = interaction.options.getString("action");
      const t = guildData.tournaments[id];

      if (!t) {
        return interaction.reply({
          content: `❌ Tournament **${id}** not found.`,
          ephemeral: true,
        });
      }

      const embed = createEmbed().setTitle(`🏆 ${t.name} - Manage`);

      /* ---- View Players ---- */
      if (action === "players") {
        if (!t.players || t.players.length === 0) {
          return interaction.reply({
            content: `ℹ️ No players registered for **${t.name}**.`,
            ephemeral: true,
          });
        }

        const playerList = t.players
          .slice(0, 25)
          .map((p, i) => {
            // Support legacy string list and new object list
            if (!p) return `${i + 1}. Unknown`;
            if (typeof p === 'string') return `${i + 1}. <@${p}>`;

            const teammatesText = p.teammates && p.teammates.length ? p.teammates.join(", ") : "—";
            return `${i + 1}. <@${p.userId}> — \`${p.ingameId || '—'}\` • ${p.rank || '—'} • ${p.mode ? p.mode.toUpperCase() : '—'}${p.teammates && p.teammates.length ? ` • ${teammatesText}` : ''}`;
          })
          .join("\n");

        embed
          .setColor(0x5865f2)
          .setDescription(playerList)
          .setFooter({
            text: `Total: ${t.players.length} player(s)${t.players.length > 25 ? ` | Showing first 25` : ""}`,
          })
          .setTimestamp();

        return interaction.reply({ embeds: [embed] });
      }

      if (action === 'triggerer') {
        const lt = t.lastTriggeredBy;
        if (!lt) {
          return interaction.reply({ content: `ℹ️ No trigger information available for **${t.name}**.`, ephemeral: true });
        }

        let msg = '';
        if (lt.type === 'admin') msg = `🔧 **Last Trigger**: Admin ${lt.id ? `<@${lt.id}>` : ''} • ${lt.reason || 'manual'}${lt.at ? ` • <t:${Math.floor(new Date(lt.at).getTime()/1000)}:R>` : ''}`;
        else if (lt.type === 'player') msg = `🎮 **Last Trigger**: Player ${lt.id ? `<@${lt.id}>` : ''} • ${lt.reason || 'player action'}${lt.at ? ` • <t:${Math.floor(new Date(lt.at).getTime()/1000)}:R>` : ''}`;
        else msg = `🤖 **Last Trigger**: Automation • ${lt.reason || 'scheduled'}${lt.at ? ` • <t:${Math.floor(new Date(lt.at).getTime()/1000)}:R>` : ''}`;

        return interaction.reply({ content: msg, ephemeral: true });
      }

      /* ---- Share Password ---- */
      if (action === 'sharepass') {
        if (!t.pass) {
          return interaction.reply({ content: `❌ No password set for **${t.name}**.`, ephemeral: true });
        }

        await interaction.deferReply();

        const passMsg = `🔐 **Tournament Password** for **${t.name}**:\n\n**Password:** \`${t.pass}\``;

        // Send to tournament channel if available
        if (t.channelId) {
          try {
            await sendTournamentAnnouncement(interaction.guild, t.channelId, passMsg, 'info');
          } catch (err) {
            console.error('Failed to announce password in channel:', err);
          }
        }

        // Attempt to DM each registered player (best-effort)
        if (t.players && t.players.length) {
          for (const p of t.players) {
            try {
              const userId = typeof p === 'string' ? p : (p && p.userId) ? p.userId : null;
              if (!userId) continue;
              const user = await interaction.client.users.fetch(userId);
              if (user) {
                await user.send({ content: `🔐 **Password for ${t.name}:** \`${t.pass}\`\nJoin the tournament channel: ${t.channelId ? `<#${t.channelId}>` : 'N/A'}` });
              }
            } catch (err) {
              // ignore DM errors
            }
          }
        }

        const confirm = createEmbed()
          .setTitle('🔐 Password Shared')
          .setColor(0x57f287)
          .setDescription(`Password for **${t.name}** has been sent to the tournament channel and DM'd to registered players.`)
          .setTimestamp();

        return interaction.editReply({ embeds: [confirm] });
      }

      /* ---- Kick Player ---- */
      if (action === "kick") {
        const user = interaction.options.getUser("user");
        if (!user) {
          return interaction.reply({
            content: "❌ Please specify a user to kick.",
            ephemeral: true,
          });
        }

        // Check membership supporting both legacy and new format
        if (!t.players || !t.players.some(p => (typeof p === 'string' ? p === user.id : p && p.userId === user.id))) {
          return interaction.reply({
            content: `❌ **${user.tag}** is not registered for this tournament.`,
            ephemeral: true,
          });
        }

        await interaction.deferReply();

        // Remove the player whether they are stored as string or object
        t.players = t.players.filter(p => {
          if (typeof p === 'string') return p !== user.id;
          if (p && typeof p === 'object' && p.userId) return p.userId !== user.id;
          return true;
        });
        saveGuild(interaction.guildId, guildData);

        // Revoke channel access
        if (t.channelId) {
          try {
            await revokePlayerAccess(interaction.guild, t.channelId, user.id);
          } catch (err) {
            console.error("Error revoking kicked player access:", err);
          }

          if (t.infoMessageId) {
            await updateTournamentInfo(interaction.guild, t.channelId, t.infoMessageId, t);
          }
        }

        embed
          .setColor(0xed4245)
          .setDescription(`**${user.tag}** has been removed from the tournament.`)
          .addFields({ name: "Action", value: "Player Kicked", inline: true })
          .setTimestamp();

        return interaction.editReply({ embeds: [embed] });
      }

      /* ---- Set Slots ---- */
      if (action === "slots") {
        const slots = interaction.options.getInteger("number");
        if (slots === null || slots === undefined) {
          return interaction.reply({
            content: "❌ Please specify the number of slots.",
            ephemeral: true,
          });
        }

        t.maxSlots = slots;
        saveGuild(interaction.guildId, guildData);

        // Fire webhook: tournament.updated (slots)
        try {
          triggerWebhooks(interaction.guildId, "tournament.updated", { tournamentId: t.id, change: "slots", maxSlots: slots }).catch(e => console.error("Webhook trigger failed (slots):", e));
        } catch (e) {
          console.error("Failed to dispatch tournament.updated webhook (slots):", e);
        }

        // Update channel info
        if (t.channelId && t.infoMessageId) {
          await updateTournamentInfo(interaction.guild, t.channelId, t.infoMessageId, t);
        }

        embed
          .setColor(0x57f287)
          .setDescription(`Max slots updated for **${t.name}**.`)
          .addFields(
            { name: "Max Slots", value: slots === 0 ? "Unlimited" : slots.toString(), inline: true },
            { name: "Current Players", value: `${t.players?.length || 0}`, inline: true }
          )
          .setTimestamp();

        return interaction.reply({ embeds: [embed] });
      }

      /* ---- Set Groups ---- */
      if (action === "groups") {
        const groups = interaction.options.getInteger("number");
        if (groups === null || groups === undefined) {
          return interaction.reply({
            content: "❌ Please specify the number of groups.",
            ephemeral: true,
          });
        }

        t.groups = groups;
        saveGuild(interaction.guildId, guildData);

        // Fire webhook: tournament.updated (groups)
        try {
          triggerWebhooks(interaction.guildId, "tournament.updated", { tournamentId: t.id, change: "groups", groups }).catch(e => console.error("Webhook trigger failed (groups):", e));
        } catch (e) {
          console.error("Failed to dispatch tournament.updated webhook (groups):", e);
        }

        // Update channel info
        if (t.channelId && t.infoMessageId) {
          await updateTournamentInfo(interaction.guild, t.channelId, t.infoMessageId, t);
        }

        embed
          .setColor(0x57f287)
          .setDescription(`Groups updated for **${t.name}**.`)
          .addFields({ name: "Groups", value: groups.toString(), inline: true })
          .setTimestamp();

        return interaction.reply({ embeds: [embed] });
      }

      /* ---- Start ---- */
      if (action === "start") {
        if (t.lifecycle !== "open") {
          return interaction.reply({
            content: `❌ Cannot start tournament with status: **${t.lifecycle}**.`,
            ephemeral: true,
          });
        }

        // 🔐 PREMIUM CHECK: Auto-start automation (optional enhancement)
        const canAutoStart = canUseAutomation(interaction.guildId, "autoStartTournaments");
        const automationNote = canAutoStart ? " (Automation available on premium)" : "";

          // Optional room information supplied by organizer
        const roomId = interaction.options.getString("room_id");
        const roomPass = interaction.options.getString("room_pass");

        await interaction.deferReply();

        t.lifecycle = "started";
        t.startedAt = new Date().toISOString();
        t.lastTriggeredBy = {
          type: "admin",
          id: interaction.user.id,
          reason: "manual_start",
          at: t.startedAt
        };
        try {
          triggerWebhooks(interaction.guildId, "tournament.started", { tournamentId: t.id, players: t.players.map(p => (typeof p === 'string' ? p : p.userId)), startedAt: t.startedAt }).catch(e => console.error("Webhook trigger failed (started):", e));
        } catch (e) {
          console.error("Failed to dispatch tournament.started webhook:", e);
        }

        // 
        saveGuild(interaction.guildId, guildData);

        // Analytics: tournament started
        try {
          analyticsUtil.recordEvent(interaction.guildId, "tournament_started", { tournamentId: t.id });
        } catch (e) {
          console.error("analytics.recordEvent failed (start command):", e);
        }

        // Log premium event
        logPremiumEvent(interaction.guildId, "tournament_started", {
          id: t.id,
          players: t.players.length,
          by: interaction.user.id
        });

        // Update channel and send announcement
        if (t.channelId) {
          if (t.infoMessageId) {
            await updateTournamentInfo(interaction.guild, t.channelId, t.infoMessageId, t);
          }

          // Build announcement message including optional room info
          let annMsg = `🎮 **The tournament has officially started!**\n\nGood luck to all ${t.players?.length || 0} participants!`;
          if (roomId) annMsg += `\n\n**Room ID:** \`${roomId}\``;
          if (roomPass) annMsg += `\n**Password:** \`${roomPass}\``;

          await sendTournamentAnnouncement(
            interaction.guild,
            t.channelId,
            annMsg,
            "success"
          );
        }

        embed
          .setColor(0xfee75c)
          .setTitle(`🏆 ${t.name} - Started`)
          .setDescription("Tournament has been started!")
          .addFields(
            { name: "Status", value: "🟡 Started", inline: true },
            { name: "Players", value: (t.players?.length || 0).toString(), inline: true }
          )
          .setTimestamp();

        // Add room details to admin feedback embed when provided
        if (roomId) embed.addFields({ name: "Room ID", value: roomId, inline: true });
        if (roomPass) embed.addFields({ name: "Password", value: `\`${roomPass}\``, inline: true });

        return interaction.editReply({ embeds: [embed] });
      }

      /* ---- End ---- */
      if (action === "end") {
        if (t.lifecycle !== "started") {
          return interaction.reply({
            content: `❌ Cannot end tournament that hasn't started yet.`,
            ephemeral: true,
          });
        }

        await interaction.deferReply();

        t.lifecycle = "ended";
        t.endedAt = new Date().toISOString();
        t.lastTriggeredBy = {
          type: "admin",
          id: interaction.user.id,
          reason: "manual_end",
          at: t.endedAt
        };
        saveGuild(interaction.guildId, guildData);

        // Analytics: tournament ended
        try {
          analyticsUtil.recordEvent(interaction.guildId, "tournament_ended", { tournamentId: t.id });
        } catch (e) {
          console.error("analytics.recordEvent failed (end command):", e);
        }

        // Log premium event
        logPremiumEvent(interaction.guildId, "tournament_ended", {
          id: t.id,
          players: t.players.length,
          duration: t.startedAt ? Math.round((Date.now() - new Date(t.startedAt).getTime()) / 1000 / 60) : 0,
          by: interaction.user.id
        });

        // Fire webhook: tournament.ended
        try {
          triggerWebhooks(interaction.guildId, "tournament.ended", { tournamentId: t.id, finalPlayers: t.players.map(p => (typeof p === 'string' ? p : p.userId)), endedAt: t.endedAt }).catch(e => console.error("Webhook trigger failed (ended):", e));
        } catch (e) {
          console.error("Failed to dispatch tournament.ended webhook:", e);
        }

        // Update channel and send announcement
        if (t.channelId) {
          if (t.infoMessageId) {
            await updateTournamentInfo(interaction.guild, t.channelId, t.infoMessageId, t);
          }
          await sendTournamentAnnouncement(
            interaction.guild,
            t.channelId,
            `🏁 **The tournament has ended!**\n\nThank you to all ${t.players?.length || 0} participants for competing!\n\nThis channel will remain open for post-tournament discussions.`,
            "info"
          );
        }

        embed
          .setColor(0x57f287)
          .setTitle(`🏆 ${t.name} - Ended`)
          .setDescription("Tournament has been concluded!")
          .addFields(
            { name: "Status", value: "🔴 Ended", inline: true },
            { name: "Final Players", value: (t.players?.length || 0).toString(), inline: true }
          )
          .setTimestamp();

        return interaction.editReply({ embeds: [embed] });
      }
    }

    /* ---------- ANNOUNCE ---------- */
    if (sub === "announce") {
      if (!interaction.member?.permissions.has(PermissionFlagsBits.ManageGuild)) {
        return interaction.reply({
          content: "❌ Admin only. You need `Manage Guild` permission.",
          ephemeral: true,
        });
      }

      const id = interaction.options.getString("id").trim();
      const channel = interaction.options.getChannel("channel");
      const customMsg = interaction.options.getString("message");

      const t = guildData.tournaments[id];
      if (!t) {
        return interaction.reply({
          content: `❌ Tournament **${id}** not found.`,
          ephemeral: true,
        });
      }

      const statusEmoji =
        t.lifecycle === "open"
          ? "🟢"
          : t.lifecycle === "started"
            ? "🟡"
            : "🔴";

      const announceEmbed = new EmbedBuilder()
        .setTitle(`🏆 ${t.name}`)
        .setColor(getEmbedColor(interaction.guildId) || 0x5865f2)
        .setDescription(customMsg || `Tournament **${t.name}** is now available!`)
        .addFields(
          { name: "Status", value: `${statusEmoji} ${(t.lifecycle || "unknown").toUpperCase()}`, inline: true },
          { name: "Players", value: `${t.players?.length || 0}/${t.maxSlots === 0 ? "∞" : t.maxSlots || 0}`, inline: true }
        )
        .setFooter({ text: `Use /tournament join ${id} to participate` })
        .setTimestamp();

      if (t.description) {
        announceEmbed.addFields({ name: "Description", value: t.description });
      }

      if (t.prize) {
        announceEmbed.addFields({ name: "🏅 Prize", value: t.prize, inline: true });
      }

      // Add join button
      const joinButton = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(`tournament_join_${id}`)
          .setLabel("Join Tournament")
          .setStyle(ButtonStyle.Success)
          .setEmoji("🎮")
          .setDisabled(t.lifecycle !== "open")
      );

      try {
        await channel.send({ embeds: [announceEmbed], components: [joinButton] });

        const confirmEmbed = createEmbed()
          .setTitle("✅ Announcement Sent")
          .setColor(0x57f287)
          .setDescription(`Announcement posted to <#${channel.id}>`)
          .addFields({ name: "Tournament", value: t.name, inline: true })
          .setTimestamp();

        return interaction.reply({ embeds: [confirmEmbed] });
      } catch (error) {
        console.error("Announce error:", error);
        return interaction.reply({
          content: `❌ Failed to post announcement. Check my permissions in <#${channel.id}>.`,
          ephemeral: true,
        });
      }
    }

    /* ---------- RULES ---------- */
    if (sub === "rules") {
      const id = interaction.options.getString("id").trim();
      const action = interaction.options.getString("action");
      const rulesInput = interaction.options.getString("rules");
      const t = guildData.tournaments[id];

      if (!t) {
        return interaction.reply({
          content: `❌ Tournament **${id}** not found.`,
          ephemeral: true,
        });
      }

      /* ---- View Rules ---- */
      if (action === "view") {
        const rulesEmbed = buildRulesEmbed(t);
        rulesEmbed.setTitle(`📜 ${t.name} - Rules`);
        return interaction.reply({ embeds: [rulesEmbed] });
      }

      /* ---- Set Rules ---- */
      if (action === "set") {
        if (!interaction.member?.permissions.has(PermissionFlagsBits.ManageGuild)) {
          return interaction.reply({
            content: "❌ Admin only. You need `Manage Guild` permission.",
            ephemeral: true,
          });
        }

        if (!rulesInput) {
          return interaction.reply({
            content: "❌ Please provide rules separated by `|` (e.g., `Rule 1|Rule 2|Rule 3`).",
            ephemeral: true,
          });
        }

        const newRules = rulesInput.split("|").map(r => r.trim()).filter(r => r.length > 0);

        if (newRules.length === 0) {
          return interaction.reply({
            content: "❌ No valid rules provided.",
            ephemeral: true,
          });
        }

        t.rules = newRules;
        saveGuild(interaction.guildId, guildData);

        // Fire webhook: tournament.updated (rules)
        try {
          triggerWebhooks(interaction.guildId, "tournament.updated", { tournamentId: t.id, change: "rules", rules: newRules }).catch(e => console.error("Webhook trigger failed (rules):", e));
        } catch (e) {
          console.error("Failed to dispatch tournament.updated webhook (rules):", e);
        }

        const embed = createEmbed()
          .setTitle("✅ Rules Updated")
          .setColor(0x57f287)
          .setDescription(`Updated ${newRules.length} rules for **${t.name}**.`)
          .addFields({
            name: "New Rules",
            value: newRules.map((r, i) => `${i + 1}. ${r}`).join("\n")
          })
          .setTimestamp();

        return interaction.reply({ embeds: [embed] });
      }

      /* ---- Reset Rules ---- */
      if (action === "reset") {
        if (!interaction.member?.permissions.has(PermissionFlagsBits.ManageGuild)) {
          return interaction.reply({
            content: "❌ Admin only. You need `Manage Guild` permission.",
            ephemeral: true,
          });
        }

        t.rules = [...DEFAULT_RULES];
        saveGuild(interaction.guildId, guildData);

        const embed = createEmbed()
          .setTitle("✅ Rules Reset")
          .setColor(0x57f287)
          .setDescription(`Rules for **${t.name}** have been reset to default.`)
          .setTimestamp();

        return interaction.reply({ embeds: [embed] });
      }
    }

    /* ---------- EXPORT ---------- */
    if (sub === "export") {
      // Permission check - admin only
      if (!interaction.member?.permissions.has(PermissionFlagsBits.ManageGuild)) {
        return interaction.reply({ 
          content: "❌ Admin only. You need `Manage Guild` permission to export tournament data.", 
          ephemeral: true 
        });
      }

      const id = interaction.options.getString("id").trim();
      const format = interaction.options.getString("format");

      const t = guildData.tournaments[id];
      if (!t) {
        return interaction.reply({ 
          content: `❌ Tournament **${id}** not found.`, 
          ephemeral: true 
        });
      }

      // Validate export request (security check - ensure guild ownership)
      const validation = validateExportRequest(t, interaction.guildId);
      if (!validation.valid) {
        return interaction.reply({ 
          content: `❌ ${validation.error}`, 
          ephemeral: true 
        });
      }

      await interaction.deferReply({ ephemeral: true });

      try {
        // Generate export content
        let exportContent;
        let contentType;
        let fileExtension;

        if (format === 'excel') {
          exportContent = generateTournamentExcel(t, interaction.guildId);
          contentType = 'text/csv; charset=utf-8';
          fileExtension = 'xlsx.csv';
        } else {
          exportContent = generateTournamentCSV(t, interaction.guildId);
          contentType = 'text/csv; charset=utf-8';
          fileExtension = 'csv';
        }

        // Create filename
        const filename = generateExportFilename(t, format);

        // Create attachment
        const buffer = Buffer.from(exportContent, 'utf-8');
        const attachment = new AttachmentBuilder(buffer, { 
          name: filename,
          description: `Tournament registration export for ${t.name || t.id}`
        });

        // Get export stats
        const stats = getExportStats(t);

        // Create response embed
        const embed = createEmbed()
          .setTitle(`📊 Tournament Export - ${t.name || t.id}`)
          .setDescription(`Export completed successfully!`)
          .addFields(
            { name: "Tournament ID", value: t.id, inline: true },
            { name: "Status", value: t.lifecycle || 'unknown', inline: true },
            { name: "Players", value: String(stats.playerCount), inline: true },
            { name: "Format", value: format === 'excel' ? 'Excel (CSV)' : 'CSV', inline: true },
            { name: "Exported At", value: new Date().toLocaleString(), inline: true }
          )
          .setColor(0x57f287)
          .setTimestamp();

        // Log the export action
        try {
          analyticsUtil.recordEvent(interaction.guildId, "tournament_exported", { 
            tournamentId: t.id, 
            format,
            playerCount: stats.playerCount 
          });
          logActivity(interaction.guildId, {
            action: "tournament_export",
            tournamentId: t.id,
            format,
            playerCount: stats.playerCount,
            userId: interaction.user.id,
            timestamp: Date.now()
          });
        } catch (err) {
          console.error("Failed to log export activity:", err);
        }

        // Send response with attachment
        await interaction.editReply({ 
          embeds: [embed], 
          files: [attachment]
        });

      } catch (err) {
        console.error("Export failed:", err);
        await interaction.editReply({ 
          content: `❌ Export failed: ${err.message}. Please try again or contact support.`,
          ephemeral: true 
        });
      }
    }

    /* ---------- AUTOMATION ---------- */
    if (sub === "automation") {
      if (!interaction.member?.permissions.has(PermissionFlagsBits.ManageGuild)) {
        return interaction.reply({ content: "❌ Admin only. You need `Manage Guild` permission.", flags: 1 << 6 });
      }

      const id = interaction.options.getString("id").trim();
      const t = guildData.tournaments[id];
      if (!t) {
        return interaction.reply({ content: `❌ Tournament **${id}** not found.`, flags: 1 << 6 });
      }

      const clear = interaction.options.getBoolean("clear");
      const requestedEnabled = interaction.options.getBoolean("enabled");
      const startAt = interaction.options.getString("start_at");
      const startWhenFull = interaction.options.getBoolean("start_when_full");
      const startWhenPlayers = interaction.options.getInteger("start_when_players");
      const endAt = interaction.options.getString("end_at");
      const endAfterMinutes = interaction.options.getInteger("end_after_minutes");

      // Initialize automation object
      t.automation = t.automation || { enabled: false };

      // Prepare response embed
      const embed = createEmbed()
        .setTitle(`Automation - ${t.name}`)
        .addFields({ name: "Enabled", value: t.automation.enabled ? "✅ Enabled" : "❌ Disabled", inline: true });

      // Clear automation settings
      if (clear) {
        const hadSchedule = !!t.automation.startAt;
        if (hadSchedule) {
          try { incrementUsage(interaction.guildId, "scheduledCount", -1); } catch (e) {}
        }

        t.automation = { enabled: false };
        saveGuild(interaction.guildId, guildData);
        logPremiumEvent(interaction.guildId, "automation_cleared", { id });

        // Webhook: automation cleared (tournament.updated)
        try {
          triggerWebhooks(interaction.guildId, "tournament.updated", { tournamentId: t.id, change: "automation_cleared" }).catch(e => console.error("Webhook trigger failed (automation_cleared):", e));
        } catch (e) {
          console.error("Failed to dispatch tournament.updated webhook (automation_cleared):", e);
        }

        return interaction.reply({ content: `✅ Automation cleared for **${t.name}**.`, flags: 1 << 6 });
      }

      // Handle enabling/disabling
      if (requestedEnabled !== null) {
        if (requestedEnabled && !canUseAutomation(interaction.guildId, "autoStartTournaments") && !canUseAutomation(interaction.guildId, "autoEndTournaments")) {
          const gate = checkAutomationGate(interaction.guildId, "autoStartTournaments");
          return interaction.reply({ content: gate.message, flags: 1 << 6 });
        }

        // If enabling and scheduling a start_at, check scheduled limits
        if (requestedEnabled && startAt) {
          const limitCheck = checkLimitGate(interaction.guildId, "maxScheduledTournaments");
          if (!limitCheck.allowed) {
            return interaction.reply({ content: limitCheck.message, flags: 1 << 6 });
          }
          // increment scheduled count only if previously not scheduled
          if (!t.automation || !t.automation.startAt) {
            try { incrementUsage(interaction.guildId, "scheduledCount", 1); } catch (e) {}
          }
        }

        t.automation.enabled = requestedEnabled;

        // Webhook: automation toggled
        try {
          triggerWebhooks(interaction.guildId, "tournament.updated", { tournamentId: t.id, change: "automation_toggled", enabled: requestedEnabled }).catch(e => console.error("Webhook trigger failed (automation_toggled):", e));
        } catch (e) {
          console.error("Failed to dispatch tournament.updated webhook (automation_toggled):", e);
        }
      }

      // Update times and thresholds (no validation beyond parseability)
      if (startAt !== null && startAt !== undefined) t.automation.startAt = startAt || null;
      if (startWhenFull !== null && startWhenFull !== undefined) t.automation.startWhenFull = !!startWhenFull;
      if (startWhenPlayers !== null && startWhenPlayers !== undefined) t.automation.startWhenPlayers = startWhenPlayers || null;
      if (endAt !== null && endAt !== undefined) t.automation.endAt = endAt || null;
      if (endAfterMinutes !== null && endAfterMinutes !== undefined) t.automation.endAfterMinutes = endAfterMinutes || null;

      saveGuild(interaction.guildId, guildData);
      logPremiumEvent(interaction.guildId, "automation_updated", { id, automation: t.automation });

      // If enabling and should start immediately (e.g., past startAt or full), attempt to trigger it now
      try {
        if (t.automation && t.automation.enabled) {
          const sched = await import("../utils/tournamentScheduler.js");
          await sched.default._tryStart(interaction.guildId, t, interaction.client, "admin_config");
        }
      } catch (e) {
        console.error("Failed to trigger automation after update:", e);
      }

      // Add runtime details to the embed
      if (t.automation.startWhenPlayers) embed.addFields({ name: "Start When Players", value: `${t.automation.startWhenPlayers}`, inline: true });
      if (t.automation.startWhenFull) embed.addFields({ name: "Start When Full", value: `${t.automation.startWhenFull ? "Yes" : "No"}`, inline: true });
      if (t.automation.endAt) embed.addFields({ name: "End At", value: t.automation.endAt, inline: true });
      if (t.automation.endAfterMinutes) embed.addFields({ name: "End After (min)", value: `${t.automation.endAfterMinutes}`, inline: true });

      return interaction.reply({ embeds: [embed], flags: 1 << 6 });
    }
  } catch (error) {
    console.error("Tournament command error:", error);
    try {
      if (!interaction.replied && !interaction.deferred) {
        await interaction.reply({ content: "❌ An error occurred.", ephemeral: true });
      } else if (interaction.deferred) {
        await interaction.editReply({ content: "❌ An error occurred." });
      }
    } catch (e) {
      console.error("Failed to reply:", e);
    }
  }
}
