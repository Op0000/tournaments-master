import { createHash, randomBytes } from "node:crypto";
import {
  ActionRowBuilder,
  AttachmentBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  LabelBuilder,
  MediaGalleryBuilder,
  MediaGalleryItemBuilder,
  MessageFlags,
  ModalBuilder,
  PermissionFlagsBits,
  SeparatorBuilder,
  StringSelectMenuBuilder,
  TextDisplayBuilder,
  TextInputBuilder,
  TextInputStyle,
} from "discord.js";
import { loadGuild, saveGuild } from "../storage/guildStore.js";
import { generateTournamentResultPng } from "../utils/tournamentResultsImage.js";

const COMPONENT_PREFIX = "tresults:";
const MAX_PLACEMENTS = 12;

function getTournamentToken(id) {
  return createHash("sha256").update(id).digest("hex").slice(0, 24);
}

function resolveTournament(guildId, token) {
  const tournaments = loadGuild(guildId).tournaments || {};
  const matches = Object.entries(tournaments).filter(([id]) => getTournamentToken(id) === token);
  if (matches.length !== 1) return null;
  return { id: matches[0][0], tournament: matches[0][1] };
}

function isAuthorized(interaction) {
  return Boolean(interaction.member?.permissions?.has(PermissionFlagsBits.ManageGuild));
}

function isValidResult(result) {
  return Boolean(
    result
    && typeof result.id === "string"
    && Array.isArray(result.entries)
    && result.entries.length > 0
    && result.entries.every(entry =>
      entry
      && Number.isInteger(entry.place)
      && typeof entry.name === "string"
      && typeof entry.score === "string"
    )
  );
}

function escapeMarkdown(value) {
  return String(value).replace(/[\\`*_~|]/g, "\\$&");
}

function formatResultText(tournament, result) {
  const standings = result.entries
    .map(entry => `**${entry.place}.** ${escapeMarkdown(entry.name)} — **${escapeMarkdown(entry.score)}**`)
    .join("\n");
  return `## 🏆 ${escapeMarkdown(result.title || tournament.name || tournament.id)}\n` +
    `**Tournament:** ${escapeMarkdown(tournament.name || tournament.id)} · **Placements:** ${result.entries.length}\n\n` +
    `${standings}` +
    (result.notes ? `\n\n**Notes:** ${escapeMarkdown(result.notes)}` : "");
}

function createResultFile(tournament, result) {
  const filename = `tournament-result-${result.id}.png`;
  const image = generateTournamentResultPng(tournament, result);
  return {
    filename,
    file: new AttachmentBuilder(image, { name: filename }),
  };
}

function createResultsPanel(tournament, id, selectedResultId, notice = "") {
  const token = getTournamentToken(id);
  const results = Array.isArray(tournament.results) ? tournament.results.filter(isValidResult) : [];
  const selected = results.find(result => result.id === selectedResultId) || results.at(-1) || null;
  let scorecard = null;
  const container = new ContainerBuilder()
    .setAccentColor(0x5865f2)
    .addTextDisplayComponents(new TextDisplayBuilder().setContent(
      `## 🏆 ${tournament.name || id} — Results\n` +
      `**Tournament ID:** \`${id}\` · **Saved results:** ${results.length} · ` +
      `**Publish to:** ${tournament.channelId ? `<#${tournament.channelId}>` : "No tournament channel configured"}\n` +
      (selected
        ? `**Selected:** ${escapeMarkdown(selected.title || "Tournament results")} · ${selected.entries.length} placements · ${selected.publishedAt ? "Published" : "Not published"}\n\n` +
          formatResultText(tournament, selected)
        : "\nNo results saved yet. Add a scorecard to preview and publish it.")
    ));

  if (notice) {
    container.addSeparatorComponents(new SeparatorBuilder())
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(notice));
  }

  if (selected) {
    scorecard = createResultFile(tournament, selected);
    container.addMediaGalleryComponents(new MediaGalleryBuilder().addItems(
      new MediaGalleryItemBuilder()
        .setURL(`attachment://${scorecard.filename}`)
        .setDescription(`${selected.title || tournament.name || "Tournament"} scorecard`)
    ));
    const resultSelect = new StringSelectMenuBuilder()
      .setCustomId(`${COMPONENT_PREFIX}${token}:select`)
      .setPlaceholder("Review another saved result")
      .addOptions(...results.slice(-25).reverse().map((result, index) => ({
        label: `${results.length - index}. ${result.title || "Results"}`.slice(0, 100),
        value: result.id,
        description: `${result.entries.length} placements · ${new Date(result.createdAt).toLocaleDateString()}`.slice(0, 100),
        default: result.id === selected.id,
      })));
    container.addActionRowComponents(new ActionRowBuilder().addComponents(resultSelect));
  }

  container.addSeparatorComponents(new SeparatorBuilder());
  container.addActionRowComponents(new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`${COMPONENT_PREFIX}${token}:add`)
      .setLabel("Add Results")
      .setStyle(ButtonStyle.Primary),
    new ButtonBuilder()
      .setCustomId(`${COMPONENT_PREFIX}${token}:publish:${selected?.id || "none"}`)
      .setLabel(selected?.publishedAt ? "Publish Again" : "Publish Results")
      .setStyle(ButtonStyle.Success)
      .setDisabled(!selected || !tournament.channelId),
    new ButtonBuilder()
      .setCustomId(`${COMPONENT_PREFIX}${token}:refresh:${selected?.id || "latest"}`)
      .setLabel("Refresh")
      .setStyle(ButtonStyle.Secondary)
  ));
  const payload = {
    components: [container],
    flags: MessageFlags.IsComponentsV2,
    allowedMentions: { parse: [] },
  };
  if (scorecard) payload.files = [scorecard.file];
  return payload;
}

function createResultsModal(token) {
  const title = new TextInputBuilder()
    .setCustomId("title")
    .setStyle(TextInputStyle.Short)
    .setMaxLength(100)
    .setRequired(false)
    .setPlaceholder("Optional: Final, Round 2, Grand Final…");
  const placements = new TextInputBuilder()
    .setCustomId("placements")
    .setStyle(TextInputStyle.Paragraph)
    .setMaxLength(3000)
    .setRequired(true)
    .setPlaceholder("1 | Team Alpha | 3-1\n2 | Team Bravo | 1-3");
  const notes = new TextInputBuilder()
    .setCustomId("notes")
    .setStyle(TextInputStyle.Paragraph)
    .setMaxLength(1000)
    .setRequired(false)
    .setPlaceholder("Optional notes or congratulations");
  return new ModalBuilder()
    .setCustomId(`${COMPONENT_PREFIX}${token}:modal`)
    .setTitle("Enter Tournament Results")
    .addLabelComponents(
      new LabelBuilder().setLabel("Result title").setTextInputComponent(title),
      new LabelBuilder()
        .setLabel("Placements and scores")
        .setDescription("One entry per line: place | player or team | score. Up to 12 entries; ties are allowed.")
        .setTextInputComponent(placements),
      new LabelBuilder().setLabel("Notes").setTextInputComponent(notes)
    );
}

function getModalText(interaction, field) {
  try {
    return interaction.fields.getTextInputValue(field).trim();
  } catch {
    return "";
  }
}

function parsePlacements(input) {
  const entries = input.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  if (!entries.length) throw new Error("Enter at least one placement.");
  if (entries.length > MAX_PLACEMENTS) throw new Error(`Enter no more than ${MAX_PLACEMENTS} placements.`);

  const seenNames = new Set();
  const parsed = entries.map((line, index) => {
    const parts = line.split("|").map(part => part.trim());
    if (parts.length !== 3) {
      throw new Error(`Line ${index + 1} must use: place | player or team | score.`);
    }
    const place = Number(parts[0]);
    if (!Number.isInteger(place) || place < 1 || place > 99) {
      throw new Error(`Line ${index + 1} needs a place from 1 to 99.`);
    }
    const name = parts[1];
    const score = parts[2];
    if (!name || name.length > 60) throw new Error(`Line ${index + 1} needs a player/team name up to 60 characters.`);
    if (!score || score.length > 20) throw new Error(`Line ${index + 1} needs a score up to 20 characters.`);
    const nameKey = name.toLocaleLowerCase();
    if (seenNames.has(nameKey)) throw new Error(`"${name}" appears more than once.`);
    seenNames.add(nameKey);
    return { place, name, score, inputOrder: index };
  });
  return parsed
    .sort((left, right) => left.place - right.place || left.inputOrder - right.inputOrder)
    .map(({ place, name, score }) => ({ place, name, score }));
}

export async function showTournamentResultsPanel(interaction, tournament, id) {
  return interaction.reply({
    ...createResultsPanel(tournament, id),
    flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2,
  });
}

export async function handleTournamentResultsComponent(interaction) {
  const customId = interaction.customId;
  if (!customId?.startsWith(COMPONENT_PREFIX)) return false;
  if (!isAuthorized(interaction)) {
    await interaction.reply({ content: "❌ Admin only. You need `Manage Guild` permission.", ephemeral: true });
    return true;
  }

  const payload = customId.slice(COMPONENT_PREFIX.length);
  const firstSeparator = payload.indexOf(":");
  const token = payload.slice(0, firstSeparator);
  const action = payload.slice(firstSeparator + 1);
  const resolved = resolveTournament(interaction.guildId, token);
  if (!resolved) {
    await interaction.reply({ content: "❌ Tournament not found. Run `/tournament results` again.", ephemeral: true });
    return true;
  }
  const { id, tournament } = resolved;

  if (action === "add") {
    await interaction.showModal(createResultsModal(token));
    return true;
  }
  if (action === "select" && interaction.isStringSelectMenu()) {
    await interaction.update(createResultsPanel(tournament, id, interaction.values?.[0]));
    return true;
  }
  if (action.startsWith("refresh:")) {
    const selectedId = action.slice("refresh:".length);
    await interaction.update(createResultsPanel(tournament, id, selectedId === "latest" ? null : selectedId));
    return true;
  }
  if (action.startsWith("publish:")) {
    const resultId = action.slice("publish:".length);
    const result = (tournament.results || []).find(item => item?.id === resultId && isValidResult(item));
    if (!result) {
      await interaction.reply({ content: "❌ Select a saved result before publishing.", ephemeral: true });
      return true;
    }
    if (!tournament.channelId) {
      await interaction.reply({ content: "❌ This tournament has no configured channel to publish results to.", ephemeral: true });
      return true;
    }

    await interaction.deferReply({ ephemeral: true });
    try {
      const channel = await interaction.guild.channels.fetch(tournament.channelId);
      if (!channel?.send) throw new Error("The tournament channel is unavailable or cannot accept messages.");
      const { filename, file } = createResultFile(tournament, result);
      const message = await channel.send({
        components: [
          new ContainerBuilder()
            .setAccentColor(0x5865f2)
            .addTextDisplayComponents(new TextDisplayBuilder().setContent(formatResultText(tournament, result)))
            .addSeparatorComponents(new SeparatorBuilder())
            .addMediaGalleryComponents(new MediaGalleryBuilder().addItems(
              new MediaGalleryItemBuilder()
                .setURL(`attachment://${filename}`)
                .setDescription(`${result.title || tournament.name || "Tournament"} scorecard`)
            )),
        ],
        files: [file],
        flags: MessageFlags.IsComponentsV2,
        allowedMentions: { parse: [] },
      });
      const guildData = loadGuild(interaction.guildId);
      const currentTournament = guildData.tournaments?.[id];
      const currentResult = currentTournament?.results?.find(item => item?.id === result.id && isValidResult(item));
      if (!currentResult) throw new Error("Result was removed before publishing completed.");
      currentResult.publishedAt = new Date().toISOString();
      currentResult.publishedMessageId = message.id;
      saveGuild(interaction.guildId, guildData);
      await interaction.editReply({ content: `✅ Results published in <#${tournament.channelId}>.` });
    } catch (error) {
      console.error("Failed to publish tournament results:", error);
      await interaction.editReply({ content: "❌ Could not publish the scorecard. Check the tournament channel and bot permissions, then try again." });
    }
    return true;
  }

  await interaction.reply({ content: "❌ This results-panel action is no longer available.", ephemeral: true });
  return true;
}

export async function handleTournamentResultsModal(interaction) {
  const customId = interaction.customId;
  if (!customId?.startsWith(`${COMPONENT_PREFIX}`) || !customId.endsWith(":modal")) return false;
  if (!isAuthorized(interaction)) {
    await interaction.reply({ content: "❌ Admin only. You need `Manage Guild` permission.", ephemeral: true });
    return true;
  }

  const token = customId.slice(COMPONENT_PREFIX.length, -":modal".length);
  const resolved = resolveTournament(interaction.guildId, token);
  if (!resolved) {
    await interaction.reply({ content: "❌ Tournament not found. Run `/tournament results` again.", ephemeral: true });
    return true;
  }

  let entries;
  try {
    entries = parsePlacements(getModalText(interaction, "placements"));
  } catch (error) {
    await interaction.reply({ content: `❌ ${error.message}`, ephemeral: true });
    return true;
  }

  const guildData = loadGuild(interaction.guildId);
  const tournament = guildData.tournaments?.[resolved.id];
  if (!tournament) {
    await interaction.reply({ content: "❌ Tournament not found.", ephemeral: true });
    return true;
  }
  if (!Array.isArray(tournament.results)) tournament.results = [];
  let resultId;
  do {
    resultId = randomBytes(6).toString("hex");
  } while (tournament.results.some(result => result?.id === resultId));
  const result = {
    id: resultId,
    title: getModalText(interaction, "title"),
    entries,
    notes: getModalText(interaction, "notes"),
    createdAt: new Date().toISOString(),
    createdBy: interaction.user.id,
    publishedAt: null,
    publishedMessageId: null,
  };
  tournament.results.push(result);
  saveGuild(interaction.guildId, guildData);
  await interaction.update(createResultsPanel(tournament, resolved.id, result.id, "✅ Result saved. Review the scorecard, then publish when ready."));
  return true;
}
