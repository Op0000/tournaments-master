import { EmbedBuilder } from "discord.js";
import { loadGuild, saveGuild } from "../storage/guildStore.js";
import { grantPlayerAccess, updateTournamentInfo } from "../utils/tournamentChannel.js";
import { checkLimitGate, checkLimitWithSoftFail, createLimitExceededEmbed } from "../premium/featureGates.js";
import { getPremiumStatus, logPremiumEvent } from "../premium/premiumUtils.js";
import analyticsUtil from "../utils/analytics.js";

export async function handleModals(interaction) {
  const { customId } = interaction;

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
    const rank = interaction.fields.getTextInputValue("rank").trim();
    const mode = interaction.fields.getTextInputValue("mode").trim().toLowerCase();
    const teammatesRaw = (interaction.fields.getTextInputValue("teammates") || "").trim();

    // Password field may not exist in the modal if the tournament is not password-protected
    let pass = null;
    try { pass = interaction.fields.getTextInputValue("pass").trim(); } catch (e) { pass = null; }

    const teammates = teammatesRaw
      ? teammatesRaw.split(",").map(t => t.trim()).filter(Boolean)
      : [];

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
    const playerCount = t.players?.length || 0;
    const maxPlayersCheck = checkLimitGate(interaction.guildId, "maxPlayersPerTournament", playerCount);
    if (!maxPlayersCheck.allowed) {
      const embed = createLimitExceededEmbed("maxPlayersPerTournament", maxPlayersCheck.limit, getPremiumStatus(interaction.guildId));
      return interaction.reply({ embeds: [embed], ephemeral: true });
    }

    // Soft limit warning
    const playerSoftCheck = checkLimitWithSoftFail(interaction.guildId, "maxPlayersPerTournament", playerCount);
    let playerSoftWarning = playerSoftCheck.warning || null;

    if (t.maxSlots > 0 && (t.players?.length || 0) >= t.maxSlots) {
      return interaction.reply({ content: `❌ Tournament **${t.name}** is full (${t.players?.length || 0}/${t.maxSlots} players).`, ephemeral: true });
    }

    // Store player object
    if (!t.players) t.players = [];
    t.players.push({
      userId: interaction.user.id,
      ingameId,
      rank,
      mode,
      teammates,
      joinedAt: Date.now(),
    });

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
      totalPlayers: t.players.length
    });

    const embed = new EmbedBuilder()
      .setTitle("✅ Joined Tournament")
      .setColor(0x57f287)
      .setDescription(`You have successfully joined **${t.name}**!`)
      .addFields(
        { name: "🏆 Tournament", value: t.name, inline: true },
        { name: "🆔 ID", value: `\`${t.id}\``, inline: true },
        { name: "🎮 In-Game ID", value: ingameId || '—', inline: true },
        { name: "📊 Rank / Level", value: rank || '—', inline: true },
        { name: "👥 Mode", value: (mode || '—').toUpperCase(), inline: true },
        { name: "🤝 Teammates", value: teammates.length ? teammates.join(", ") : "—", inline: false },
        { name: "👤 Total Players", value: `${t.players.length}/${t.maxSlots === 0 ? "∞" : t.maxSlots}`, inline: true }
      )
      .setTimestamp();

    if (t.channelId) {
      embed.addFields({ name: "🔓 Channel Access", value: `You now have access to <#${t.channelId}>` });
    }

    if (playerSoftWarning) {
      embed.addFields({ name: "⚠️ Soft Limit Warning", value: playerSoftWarning });
    }

    return interaction.reply({ embeds: [embed], ephemeral: true });
  }
}