import { createHash } from "node:crypto";
import {
  ActionRowBuilder,
  AttachmentBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  MediaGalleryBuilder,
  MediaGalleryItemBuilder,
  MessageFlags,
  SeparatorBuilder,
  TextDisplayBuilder,
} from "discord.js";
import { generateTournamentSlotsPng } from "../utils/tournamentResultsImage.js";
import {
  getTournamentRegisteredPlayerCount,
  getTournamentSlotRows,
} from "../utils/tournamentRoster.js";

const ROWS_PER_PAGE = 30;
const PAGES_PER_MESSAGE = 10;

function getTournamentToken(id) {
  return createHash("sha256").update(id).digest("hex").slice(0, 24);
}

function getPageCount(rows) {
  return Math.max(1, Math.ceil(rows.length / ROWS_PER_PAGE));
}

function createSlotTablePayload(tournament, id, page) {
  const rows = getTournamentSlotRows(tournament);
  const pageCount = getPageCount(rows);
  const selectedPage = Math.min(Math.max(0, page), pageCount - 1);
  const pageRows = rows.slice(selectedPage * ROWS_PER_PAGE, (selectedPage + 1) * ROWS_PER_PAGE);
  const filename = `tournament-slots-${id}-${selectedPage + 1}.png`;
  const image = generateTournamentSlotsPng(tournament, pageRows, selectedPage + 1, pageCount);
  const container = new ContainerBuilder()
    .setAccentColor(0x5865f2)
    .addTextDisplayComponents(new TextDisplayBuilder().setContent(
      `## 🎟️ ${tournament.name || id} — Player Slots\n` +
      `**Format:** ${(tournament.mode || "solo").toUpperCase()} · ` +
      `**Registered:** ${getTournamentRegisteredPlayerCount(tournament)}/${tournament.maxSlots > 0 ? tournament.maxSlots : "Unlimited"} players · ` +
      `**Table page:** ${selectedPage + 1}/${pageCount}\n` +
      "Each team occupies consecutive player slots. Use the arrows to browse the full roster."
    ))
    .addSeparatorComponents(new SeparatorBuilder())
    .addMediaGalleryComponents(new MediaGalleryBuilder().addItems(
      new MediaGalleryItemBuilder()
        .setURL(`attachment://${filename}`)
        .setDescription(`${tournament.name || id} player slot table, page ${selectedPage + 1} of ${pageCount}`),
    ))
    .addSeparatorComponents(new SeparatorBuilder())
    .addActionRowComponents(new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`tmanage:${getTournamentToken(id)}:slots:${selectedPage - 1}`)
        .setLabel("Previous")
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(selectedPage === 0),
      new ButtonBuilder()
        .setCustomId(`tmanage:${getTournamentToken(id)}:back`)
        .setLabel("Back to Manage")
        .setStyle(ButtonStyle.Secondary),
      new ButtonBuilder()
        .setCustomId(`tmanage:${getTournamentToken(id)}:slots:${selectedPage + 1}`)
        .setLabel("Next")
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(selectedPage >= pageCount - 1),
    ));
  return {
    components: [container],
    files: [new AttachmentBuilder(image, { name: filename })],
    flags: MessageFlags.IsComponentsV2,
    allowedMentions: { parse: [] },
  };
}

export async function showTournamentSlots(interaction, tournament, id, page = 0) {
  return interaction.update(createSlotTablePayload(tournament, id, page));
}

export async function publishTournamentSlotTables(guild, tournament) {
  if (!tournament?.channelId) return false;
  const rows = getTournamentSlotRows(tournament);
  const pageCount = getPageCount(rows);
  const channel = await guild.channels.fetch(tournament.channelId);
  if (!channel?.send) throw new Error("Tournament channel is unavailable or cannot accept messages.");

  for (let batchStart = 0; batchStart < pageCount; batchStart += PAGES_PER_MESSAGE) {
    const pages = Array.from(
      { length: Math.min(PAGES_PER_MESSAGE, pageCount - batchStart) },
      (_, index) => batchStart + index,
    );
    const files = pages.map(page => {
      const filename = `tournament-slots-${tournament.id}-${page + 1}.png`;
      const pageRows = rows.slice(page * ROWS_PER_PAGE, (page + 1) * ROWS_PER_PAGE);
      return {
        filename,
        attachment: new AttachmentBuilder(
          generateTournamentSlotsPng(tournament, pageRows, page + 1, pageCount),
          { name: filename },
        ),
      };
    });
    const container = new ContainerBuilder()
      .setAccentColor(0x5865f2)
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(
        `## 🎟️ ${tournament.name || tournament.id} — Final Slot Table\n` +
        `**Format:** ${(tournament.mode || "solo").toUpperCase()} · ` +
        `**Players:** ${getTournamentRegisteredPlayerCount(tournament)}/${tournament.maxSlots > 0 ? tournament.maxSlots : "Unlimited"} · ` +
        `**Pages:** ${pages[0] + 1}-${pages.at(-1) + 1} of ${pageCount}`
      ))
      .addMediaGalleryComponents(new MediaGalleryBuilder().addItems(
        ...files.map(file => new MediaGalleryItemBuilder()
          .setURL(`attachment://${file.filename}`)
          .setDescription(`${tournament.name || tournament.id} slot table page ${file.filename.match(/-(\d+)\.png$/)?.[1] || ""}`)),
      ));
    await channel.send({
      components: [container],
      files: files.map(file => file.attachment),
      flags: MessageFlags.IsComponentsV2,
      allowedMentions: { parse: [] },
    });
  }
  return true;
}

