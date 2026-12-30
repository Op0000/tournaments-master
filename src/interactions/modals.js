import { EmbedBuilder } from "discord.js";
import { loadGuild, saveGuild } from "../storage/guildStore.js";
import {
  ensureTournamentGroupThreads,
  getGroupChoices,
  grantPlayerAccess,
  normalizeGroupInput,
  updateTournamentInfo
} from "../utils/tournamentChannel.js";
import { checkLimitGate, checkLimitWithSoftFail, createLimitExceededEmbed } from "../premium/featureGates.js";
import { getPremiumStatus, logPremiumEvent } from "../premium/premiumUtils.js";
import analyticsUtil from "../utils/analytics.js";
import { handleTournamentManageModal } from "./tournamentManage.js";
import { handleTournamentCreateModal } from "./tournamentCreate.js";
import { handleTournamentResultsModal } from "./tournamentResults.js";
import {
  getNextTournamentSlotStart,
  getTournamentMode,
  getTournamentRegisteredPlayerCount,
  getTournamentTeamSize,
  parseTournamentTeammates,
} from "../utils/tournamentRoster.js";

function getGroupDistributionPlan(tournament) {
  const groups = getGroupChoices(tournament?.groups || 0).map(choice => choice.value);
  if (!groups.length) {
    return { groups: [], capacities: {}, counts: {} };
  }

  const hasLimitedSlots = Number(tournament?.maxSlots) > 0;
  const teamCapacity = hasLimitedSlots
    ? Math.ceil(Number(tournament.maxSlots) / getTournamentTeamSize(tournament))
    : 0;
  const maxSlots = hasLimitedSlots ? teamCapacity : 0;
  const base = hasLimitedSlots ? Math.floor(maxSlots / groups.length) : Number.POSITIVE_INFINITY;
  const remainder = hasLimitedSlots ? maxSlots % groups.length : 0;

  const capacities = {};
  const counts = {};

  groups.forEach((group, index) => {
    capacities[group] = hasLimitedSlots ? (base + (index < remainder ? 1 : 0)) : Number.POSITIVE_INFINITY;
    counts[group] = 0;
  });

  return { groups, capacities, counts };
}

function getNextRoundRobinGroup(groups, capacities, counts, startIndex = 0) {
  if (!groups.length) return { group: null, nextIndex: 0 };

  const normalizedStart = Number.isInteger(startIndex)
    ? ((startIndex % groups.length) + groups.length) % groups.length
    : 0;

  for (let offset = 0; offset < groups.length; offset++) {
    const idx = (normalizedStart + offset) % groups.length;
    const group = groups[idx];
    if (counts[group] < capacities[group]) {
      return {
        group,
        nextIndex: (idx + 1) % groups.length,
      };
    }
  }

  return { group: null, nextIndex: normalizedStart };
}

function normalizeAndBackfillPlayerGroups(tournament) {
  const { groups, capacities, counts } = getGroupDistributionPlan(tournament);
  if (!groups.length) return { assignedGroup: null, nextCursor: 0 };

  const hasStoredCursor = Number.isInteger(tournament.groupAssignmentCursor);
  let cursor = hasStoredCursor ? tournament.groupAssignmentCursor : 0;
  let assignedCount = 0;

  for (const player of tournament.players || []) {
    if (player && typeof player === "object") {
      const normalized = normalizeGroupInput(player.group || "");
      if (normalized && groups.includes(normalized)) {
        player.group = normalized;
        counts[normalized] += 1;
        assignedCount += 1;
      } else {
        const next = getNextRoundRobinGroup(groups, capacities, counts, cursor);
        if (next.group) {
          player.group = next.group;
          counts[next.group] += 1;
          assignedCount += 1;
          cursor = next.nextIndex;
        }
      }
    } else {
      const synthetic = getNextRoundRobinGroup(groups, capacities, counts, cursor);
      if (synthetic.group) {
        counts[synthetic.group] += 1;
        assignedCount += 1;
        cursor = synthetic.nextIndex;
      }
    }
  }

  if (!hasStoredCursor) {
    cursor = assignedCount % groups.length;
  }

  const assigned = getNextRoundRobinGroup(groups, capacities, counts, cursor);
  return { assignedGroup: assigned.group, nextCursor: assigned.nextIndex };
}

function getNextRegistrationSlot(tournament) {
  if (Number.isInteger(tournament.nextRegistrationSlot) && tournament.nextRegistrationSlot > 0) {
    return tournament.nextRegistrationSlot;
  }

  const existingSlots = (tournament.players || [])
    .map(player => (player && typeof player === "object" ? Number(player.slot) : NaN))
    .filter(slot => Number.isInteger(slot) && slot > 0);

  const maxSlot = existingSlots.length ? Math.max(...existingSlots) : 0;
  return Math.max(maxSlot + 1, (tournament.players?.length || 0) + 1, 1);
}

function getOptionalModalValue(interaction, field) {
  try {
    return interaction.fields.getTextInputValue(field).trim();
  } catch {
    return "";
  }
}

export async function handleModals(interaction) {
  const { customId } = interaction;

  if (customId?.startsWith("tcreate:")) {
    await handleTournamentCreateModal(interaction);
    return;
  }

  if (customId?.startsWith("tmanage:")) {
    await handleTournamentManageModal(interaction);
    return;
  }

  if (customId?.startsWith("tresults:")) {
    await handleTournamentResultsModal(interaction);
    return;
  }

  if (customId.startsWith("tournament_join_modal_")) {
    const tournamentId = customId.replace("tournament_join_modal_", "");
    const guildData = loadGuild(interaction.guildId);
    const t = guildData.tournaments?.[tournamentId];

    if (!t) {
      return interaction.reply({ content: `❌ Tournament **${tournamentId}** not found.`, ephemeral: true });
    }

    if (t.lifecycle !== "open") {
      return interaction.reply({ content: `❌ This tournament is no longer open for registration (Status: ${t.lifecycle}).`, ephemeral: true });
    }

    // Read modal fields
    const ingameId = interaction.fields.getTextInputValue("ingame_id").trim();
    const uid = getOptionalModalValue(interaction, "uid");
    const rank = getOptionalModalValue(interaction, "rank");
    const mode = getTournamentMode(t);
    const teamSize = getTournamentTeamSize(t);

    const teammatesRaw = getOptionalModalValue(interaction, "teammates");

    // Password field may not exist in the modal if the tournament is not password-protected
    let pass = null;
    try { pass = interaction.fields.getTextInputValue("pass").trim(); } catch (e) { pass = null; }

    let teammates;
    try {
      teammates = parseTournamentTeammates(teammatesRaw, t);
    } catch (error) {
      return interaction.reply({ content: `❌ ${error.message}`, ephemeral: true });
    }
    if (teammates.some(name => name.toLocaleLowerCase() === ingameId.toLocaleLowerCase())) {
      return interaction.reply({ content: "❌ Your in-game name cannot also be listed as a teammate.", ephemeral: true });
    }

    // If tournament has a password set, validate it
    if (t && t.pass) {
      if (!pass || pass !== t.pass) {
        return interaction.reply({ content: "❌ Incorrect or missing tournament password.", ephemeral: true });
      }
    }

    // Check if already registered (support legacy string list and new object list)
    if (t.players && t.players.some(p => (typeof p === 'string' ? p === interaction.user.id : p && p.userId === interaction.user.id))) {
      return interaction.reply({ content: `❌ You are already registered for **${t.name}**.`, ephemeral: true });
    }

    // 🔐 PREMIUM CHECK: Max players per tournament
    const playerCount = getTournamentRegisteredPlayerCount(t);
    const slotStart = getNextTournamentSlotStart(t, teamSize);
    if (!slotStart) {
      return interaction.reply({ content: `❌ No open player slots remain for a full ${mode.toUpperCase()} team.`, ephemeral: true });
    }
    const maxPlayersCheck = checkLimitGate(interaction.guildId, "maxPlayersPerTournament", playerCount);
    if (!maxPlayersCheck.allowed
      || (maxPlayersCheck.limit !== null && playerCount + teamSize > maxPlayersCheck.limit)) {
      const embed = createLimitExceededEmbed("maxPlayersPerTournament", maxPlayersCheck.limit, getPremiumStatus(interaction.guildId));
      return interaction.reply({ embeds: [embed], ephemeral: true });
    }

    // Soft limit warning
    const playerSoftCheck = checkLimitWithSoftFail(interaction.guildId, "maxPlayersPerTournament", playerCount + teamSize);
    let playerSoftWarning = playerSoftCheck.warning || null;

    if (t.maxSlots > 0 && playerCount + teamSize > t.maxSlots) {
      return interaction.reply({ content: `❌ Not enough player slots for a full ${mode.toUpperCase()} team in **${t.name}** (${playerCount}/${t.maxSlots} players used).`, ephemeral: true });
    }

    let assignedGroup = null;
    let nextGroupCursor = null;
    if ((Number(t.groups) || 0) > 0) {
      const assignment = normalizeAndBackfillPlayerGroups(t);
      assignedGroup = assignment.assignedGroup;
      nextGroupCursor = assignment.nextCursor;

      if (!assignedGroup) {
        return interaction.reply({
          content: "❌ All groups are full. Registration is closed.",
          ephemeral: true,
        });
      }
    }

    // Store player object
    if (!t.players) t.players = [];
    const slotNumber = getNextRegistrationSlot(t);

    const playerEntry = {
      userId: interaction.user.id,
      slot: slotNumber,
      slotStart,
      slotCount: teamSize,
      ingameId,
      uid,
      rank,
      mode,
      teammates,
      joinedAt: Date.now(),
    };

    if (assignedGroup) {
      playerEntry.group = assignedGroup;
      t.groupAssignmentCursor = nextGroupCursor;
    }

    t.players.push(playerEntry);
    t.nextRegistrationSlot = slotNumber + 1;
    saveGuild(interaction.guildId, guildData);

    const slotLabel = teamSize > 1 ? `${slotStart}-${slotStart + teamSize - 1}` : `${slotStart}`;

    if (t.channelId && (Number(t.groups) || 0) > 0) {
      try {
        const ensuredThreads = await ensureTournamentGroupThreads(
          interaction.guild,
          t.channelId,
          t.groups,
          t.organizerId || null
        );
        t.groupThreads = {
          ...(t.groupThreads || {}),
          ...ensuredThreads,
        };
      } catch (threadEnsureError) {
        console.error("Failed to ensure group threads in join modal:", threadEnsureError);
      }
    }

    const groupThreadId = assignedGroup ? t.groupThreads?.[assignedGroup] : null;
    const groupThreadLink = groupThreadId
      ? `https://discord.com/channels/${interaction.guildId}/${groupThreadId}`
      : null;

    let dmSent = false;
    try {
      const dmEmbed = new EmbedBuilder()
        .setTitle("🧾 Tournament Registration Confirmed")
        .setColor(0x5865f2)
        .setDescription(`You are registered for **${t.name}**.`)
        .addFields(
          { name: "🏆 Tournament", value: t.name || t.id, inline: true },
          { name: "🆔 Tournament ID", value: `\`${t.id}\``, inline: true },
          { name: "🎟️ Slots", value: `${slotLabel}`, inline: true },
          { name: "🎯 Group", value: assignedGroup ? `Group ${assignedGroup}` : "N/A", inline: true },
          { name: "🎮 In-Game ID", value: ingameId || "—", inline: true },
          { name: "🆔 UID", value: uid || "—", inline: true },
          { name: "📊 Rank / Level", value: rank || "—", inline: true },
          { name: "👥 Mode", value: mode.toUpperCase(), inline: true },
          { name: "🤝 Teammates", value: teammates.length ? teammates.join(", ") : "—", inline: false },
          { name: "🔒 Password", value: t.pass ? "Verified" : "Not required", inline: false }
        )
        .setTimestamp();

      if (groupThreadLink) {
        dmEmbed.addFields({ name: "🧵 Group Thread", value: `[Open Group Thread](${groupThreadLink})`, inline: false });
      }

      await interaction.user.send({ embeds: [dmEmbed] });
      dmSent = true;
    } catch (dmError) {
      console.error("Failed to DM player registration details:", dmError);
    }

    saveGuild(interaction.guildId, guildData);

    // Analytics
    try {
      analyticsUtil.recordEvent(interaction.guildId, "player_joined", { userId: interaction.user.id });
    } catch (e) {
      console.error("analytics.recordEvent failed (join modal):", e);
    }

    // Grant channel access
    if (t.channelId) {
      try {
        await grantPlayerAccess(interaction.guild, t.channelId, interaction.user.id);
      } catch (err) {
        console.error("Error granting channel access via modal:", err);
      }

      if (assignedGroup && t.groupThreads?.[assignedGroup]) {
        try {
          const groupThread = await interaction.guild.channels.fetch(t.groupThreads[assignedGroup]);
          if (groupThread?.isThread?.()) {
            await groupThread.members.add(interaction.user.id);
          }
        } catch (err) {
          console.error("Error granting group thread access via modal:", err);
        }
      }

      // Update pinned info
      if (t.infoMessageId) {
        try {
          await updateTournamentInfo(interaction.guild, t.channelId, t.infoMessageId, t);
        } catch (err) {
          console.error("Error updating tournament info via modal:", err);
        }
      }
    }

    // Log premium event
    logPremiumEvent(interaction.guildId, "player_joined", {
      tournamentId,
      playerId: interaction.user.id,
      totalPlayers: getTournamentRegisteredPlayerCount(t)
    });

    const embed = new EmbedBuilder()
      .setTitle("✅ Joined Tournament")
      .setColor(0x57f287)
      .setDescription(`You have successfully joined **${t.name}**!`)
      .addFields(
        { name: "🏆 Tournament", value: t.name, inline: true },
        { name: "🆔 ID", value: `\`${t.id}\``, inline: true },
        { name: "🎮 In-Game ID", value: ingameId || '—', inline: true },
        { name: "🆔 UID", value: uid || '—', inline: true },
        { name: "🎟️ Slots", value: `${slotLabel}`, inline: true },
        { name: "📊 Rank / Level", value: rank || '—', inline: true },
        { name: "👥 Mode", value: (mode || '—').toUpperCase(), inline: true },
        { name: "🎯 Group", value: assignedGroup ? `Group ${assignedGroup}` : "N/A", inline: true },
        { name: "🤝 Teammates", value: teammates.length ? teammates.join(", ") : "—", inline: false },
        { name: "👤 Total Players", value: `${getTournamentRegisteredPlayerCount(t)}/${t.maxSlots === 0 ? "∞" : t.maxSlots}`, inline: true }
      )
      .setTimestamp();

    if (t.channelId) {
      embed.addFields({ name: "🔓 Channel Access", value: `You now have access to <#${t.channelId}>` });
    }

    if (groupThreadLink) {
      embed.addFields({ name: "🧵 Group Thread", value: `[Open Group Thread](${groupThreadLink})`, inline: false });
    }

    if (!dmSent) {
      embed.addFields({ name: "✉️ DM Status", value: "Could not send DM (DMs may be disabled)." });
    }

    if (playerSoftWarning) {
      embed.addFields({ name: "⚠️ Soft Limit Warning", value: playerSoftWarning });
    }

    return interaction.reply({ embeds: [embed], ephemeral: true });
  }
}