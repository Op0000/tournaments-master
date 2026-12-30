import { deflateSync } from "node:zlib";
import { getTournamentRegisteredPlayerCount, getTournamentSlotRows } from "./tournamentRoster.js";

const FONT = {
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  C: ["01111", "10000", "10000", "10000", "10000", "10000", "01111"],
  D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  G: ["01111", "10000", "10000", "10111", "10001", "10001", "01111"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["11111", "00100", "00100", "00100", "00100", "00100", "11111"],
  J: ["00111", "00010", "00010", "00010", "10010", "10010", "01100"],
  K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  Q: ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  W: ["10001", "10001", "10001", "10101", "10101", "10101", "01010"],
  X: ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
  Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  Z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
  "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00010", "00100", "01000", "11111"],
  "3": ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "10000", "11110", "00001", "00001", "11110"],
  "6": ["01110", "10000", "10000", "11110", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00001", "01110"],
  ".": ["00000", "00000", "00000", "00000", "00000", "00110", "00110"],
  ",": ["00000", "00000", "00000", "00000", "00110", "00100", "01000"],
  ":": ["00000", "00110", "00110", "00000", "00110", "00110", "00000"],
  "-": ["00000", "00000", "00000", "11111", "00000", "00000", "00000"],
  "/": ["00001", "00010", "00010", "00100", "01000", "01000", "10000"],
  "'": ["00100", "00100", "00010", "00000", "00000", "00000", "00000"],
  "?": ["01110", "10001", "00001", "00010", "00100", "00000", "00100"],
  "#": ["01010", "11111", "01010", "01010", "11111", "01010", "00000"],
  "+": ["00000", "00100", "00100", "11111", "00100", "00100", "00000"],
};

const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let value = n;
  for (let bit = 0; bit < 8; bit++) value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
  CRC_TABLE[n] = value >>> 0;
}

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBuffer = Buffer.from(type, "ascii");
  const chunk = Buffer.alloc(12 + data.length);
  chunk.writeUInt32BE(data.length, 0);
  typeBuffer.copy(chunk, 4);
  data.copy(chunk, 8);
  chunk.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])), 8 + data.length);
  return chunk;
}

function encodePng(width, height, pixels) {
  const stride = width * 4;
  const scanlines = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    const lineStart = y * (stride + 1);
    scanlines[lineStart] = 0;
    pixels.copy(scanlines, lineStart + 1, y * stride, (y + 1) * stride);
  }

  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  header[9] = 6;

  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk("IHDR", header),
    pngChunk("IDAT", deflateSync(scanlines)),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

function normalizeText(value) {
  return String(value ?? "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[’‘]/g, "'")
    .replace(/[^A-Za-z0-9 .,:/'?# +_-]/g, "?")
    .toUpperCase();
}

function createCanvas(width, height) {
  const pixels = Buffer.alloc(width * height * 4);
  return {
    pixels,
    rect(x, y, rectWidth, rectHeight, color) {
      const left = Math.max(0, Math.floor(x));
      const top = Math.max(0, Math.floor(y));
      const right = Math.min(width, Math.ceil(x + rectWidth));
      const bottom = Math.min(height, Math.ceil(y + rectHeight));
      for (let py = top; py < bottom; py++) {
        for (let px = left; px < right; px++) {
          const index = (py * width + px) * 4;
          pixels[index] = color[0];
          pixels[index + 1] = color[1];
          pixels[index + 2] = color[2];
          pixels[index + 3] = 255;
        }
      }
    },
    text(value, x, y, scale, color, maxWidth) {
      const text = normalizeText(value);
      const charWidth = 6 * scale;
      const maxCharacters = Math.max(0, Math.floor(maxWidth / charWidth));
      const clipped = text.length > maxCharacters && maxCharacters > 1
        ? `${text.slice(0, maxCharacters - 1)}?`
        : text.slice(0, maxCharacters);
      for (let index = 0; index < clipped.length; index++) {
        const glyph = FONT[clipped[index]] || FONT["?"];
        for (let row = 0; row < glyph.length; row++) {
          for (let column = 0; column < glyph[row].length; column++) {
            if (glyph[row][column] === "1") {
              this.rect(x + index * charWidth + column * scale, y + row * scale, scale, scale, color);
            }
          }
        }
      }
    },
  };
}

export function generateTournamentResultPng(tournament, result) {
  const width = 1200;
  const rowHeight = 52;
  const height = 320 + result.entries.length * rowHeight;
  const canvas = createCanvas(width, height);
  const createdDate = new Date(result.createdAt);
  const dateLabel = Number.isNaN(createdDate.getTime()) ? "DATE NOT SET" : createdDate.toISOString().slice(0, 10);
  const colors = {
    background: [12, 17, 33],
    panel: [23, 30, 52],
    alternate: [29, 37, 62],
    accent: [112, 93, 255],
    white: [245, 247, 255],
    muted: [166, 177, 205],
    gold: [255, 207, 89],
    silver: [199, 212, 235],
    bronze: [224, 148, 103],
  };

  canvas.rect(0, 0, width, height, colors.background);
  canvas.rect(0, 0, width, 12, colors.accent);
  canvas.text("TOURNAMENT RESULTS", 52, 40, 4, colors.white, width - 104);
  canvas.text(result.title || tournament.name || tournament.id, 54, 100, 3, colors.accent, width - 108);
  canvas.text(`${tournament.name || tournament.id}  /  ${dateLabel}`, 56, 150, 2, colors.muted, width - 112);
  canvas.rect(48, 184, width - 96, 2, colors.accent);
  canvas.text("PLACE", 66, 204, 2, colors.muted, 130);
  canvas.text("PLAYER / TEAM", 230, 204, 2, colors.muted, 560);
  canvas.text("SCORE", 920, 204, 2, colors.muted, 210);

  result.entries.forEach((entry, index) => {
    const rowY = 236 + index * rowHeight;
    canvas.rect(48, rowY, width - 96, rowHeight - 4, index % 2 ? colors.alternate : colors.panel);
    const placeColor = entry.place === 1 ? colors.gold : entry.place === 2 ? colors.silver : entry.place === 3 ? colors.bronze : colors.white;
    canvas.text(`#${entry.place}`, 66, rowY + 15, 2, placeColor, 130);
    canvas.text(entry.name, 230, rowY + 15, 2, colors.white, 650);
    canvas.text(entry.score, 920, rowY + 15, 2, colors.accent, 210);
  });

  const footerY = 252 + result.entries.length * rowHeight;
  canvas.rect(48, footerY - 12, width - 96, 2, colors.accent);
  canvas.text("FINAL STANDINGS", 56, footerY, 2, colors.muted, width - 112);
  if (result.notes) canvas.text(result.notes, 56, footerY + 36, 2, colors.white, width - 112);

  return encodePng(width, height, canvas.pixels);
}

export function generateTournamentSlotsPng(tournament, rows, pageNumber, pageCount) {
  const width = 1200;
  const rowHeight = 48;
  const height = 270 + Math.max(1, rows.length) * rowHeight;
  const canvas = createCanvas(width, height);
  const colors = {
    background: [12, 17, 33],
    panel: [23, 30, 52],
    alternate: [29, 37, 62],
    accent: [112, 93, 255],
    white: [245, 247, 255],
    muted: [166, 177, 205],
  };
  const mode = String(tournament.mode || "solo").toUpperCase();
  const registeredPlayers = getTournamentRegisteredPlayerCount(tournament);
  const capacity = Number(tournament.maxSlots) > 0
    ? `${registeredPlayers}/${tournament.maxSlots} PLAYERS`
    : `${registeredPlayers} PLAYERS`;

  canvas.rect(0, 0, width, height, colors.background);
  canvas.rect(0, 0, width, 12, colors.accent);
  canvas.text("TOURNAMENT SLOTS", 52, 38, 4, colors.white, width - 104);
  canvas.text(tournament.name || tournament.id, 54, 92, 3, colors.accent, width - 108);
  canvas.text(`${mode} MODE  /  ${capacity}  /  PAGE ${pageNumber} OF ${pageCount}`, 56, 140, 2, colors.muted, width - 112);
  canvas.rect(48, 172, width - 96, 2, colors.accent);
  canvas.text("SLOTS", 64, 190, 2, colors.muted, 150);
  canvas.text("TEAM / PLAYER", 250, 190, 2, colors.muted, 580);
  canvas.text("GROUP", 920, 190, 2, colors.muted, 210);

  if (rows.length === 0) {
    canvas.rect(48, 222, width - 96, rowHeight, colors.panel);
    canvas.text("NO PLAYERS REGISTERED", 66, 238, 2, colors.muted, width - 132);
  } else {
    rows.forEach((row, index) => {
      const y = 222 + index * rowHeight;
      canvas.rect(48, y, width - 96, rowHeight - 3, index % 2 ? colors.alternate : colors.panel);
      const slots = row.slotStart === row.slotEnd
        ? `#${row.slotStart}`
        : `#${row.slotStart}-#${row.slotEnd}`;
      const roster = [row.captain, ...row.teammates].join(" / ");
      canvas.text(slots, 66, y + 13, 2, colors.accent, 170);
      canvas.text(`${row.teamNumber}. ${roster}`, 250, y + 13, 2, colors.white, 640);
      canvas.text(row.group || "—", 920, y + 13, 2, colors.muted, 210);
    });
  }

  const occupiedPlayers = rows.reduce((total, row) => total + row.slotCount, 0);
  const emptyCount = Number(tournament.maxSlots) > 0
    ? Math.max(0, Number(tournament.maxSlots) - registeredPlayers)
    : null;
  const footerY = 235 + Math.max(1, rows.length) * rowHeight;
  canvas.rect(48, footerY - 10, width - 96, 2, colors.accent);
  canvas.text(
    emptyCount === null
      ? `THIS PAGE: ${occupiedPlayers} PLAYERS  /  OPEN CAPACITY`
      : `THIS PAGE: ${occupiedPlayers} PLAYERS  /  ${emptyCount} OPEN SLOTS`,
    56,
    footerY + 2,
    2,
    colors.muted,
    width - 112,
  );
  return encodePng(width, height, canvas.pixels);
}

export function generateAnalyticsChartPng(title, metric, series) {
  const width = 1200;
  const height = 620;
  const canvas = createCanvas(width, height);
  const colors = {
    background: [12, 17, 33],
    panel: [23, 30, 52],
    grid: [48, 58, 84],
    accent: [112, 93, 255],
    white: [245, 247, 255],
    muted: [166, 177, 205],
  };
  canvas.rect(0, 0, width, height, colors.background);
  canvas.rect(32, 32, width - 64, height - 64, colors.panel);
  canvas.text(title, 72, 65, 3, colors.white, width - 144);
  canvas.text(metric, 74, 112, 2, colors.muted, width - 148);

  const points = series.slice(-36);
  const chartLeft = 100;
  const chartTop = 175;
  const chartWidth = 1020;
  const chartHeight = 320;
  const chartBottom = chartTop + chartHeight;
  const maximum = Math.max(...points.map(point => point.value || 0), 1);
  const gridLines = 4;

  for (let index = 0; index <= gridLines; index++) {
    const y = chartTop + Math.round((chartHeight / gridLines) * index);
    canvas.rect(chartLeft, y, chartWidth, 2, colors.grid);
  }

  const slotWidth = chartWidth / Math.max(points.length, 1);
  const barWidth = Math.max(5, Math.min(24, slotWidth * 0.62));
  for (let index = 0; index < points.length; index++) {
    const point = points[index];
    const value = Math.max(0, Number(point.value) || 0);
    const barHeight = value === 0 ? 2 : Math.max(4, (value / maximum) * (chartHeight - 12));
    const x = chartLeft + index * slotWidth + (slotWidth - barWidth) / 2;
    const y = chartBottom - barHeight;
    canvas.rect(x, y, barWidth, barHeight, colors.accent);
    if (points.length <= 18 && value > 0) {
      canvas.text(value, x - 12, Math.max(chartTop + 2, y - 18), 1, colors.white, barWidth + 24);
    }
    if (points.length <= 18 || index % Math.ceil(points.length / 18) === 0 || index === points.length - 1) {
      canvas.text(point.label, x - slotWidth / 2, chartBottom + 18, 1, colors.muted, slotWidth);
    }
  }

  canvas.text(`TOTAL ${points.reduce((sum, point) => sum + (Number(point.value) || 0), 0)}`, 74, 535, 2, colors.white, width - 148);
  return encodePng(width, height, canvas.pixels);
}
