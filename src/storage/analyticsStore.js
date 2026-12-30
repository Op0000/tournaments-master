import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { readEncryptedJson, writeEncryptedJson } from "../utils/encryptedStorage.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, "../../data/analytics");

// Ensure data directory exists
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

/**
 * Load analytics for a guild. Returns default structure if not found.
 * @param {string} guildId
 * @returns {object}
 */
export function loadAnalytics(guildId) {
  const filePath = path.join(DATA_DIR, `${guildId}.json`);

  try {
    const data = readEncryptedJson(filePath);
    if (data) return data;
  } catch (err) {
    console.error(`Error loading analytics for guild ${guildId}:`, err);
  }

  // default analytics structure
  return {
    totals: {
      tournamentsCreated: 0,
      playersJoined: 0,
      playersLeft: 0,
      tournamentStarts: 0,
      tournamentEnds: 0,
      verifications: 0
    },
    daily: {}
  };
}

/**
 * Save analytics for a guild to disk.
 * @param {string} guildId
 * @param {object} data
 */
export function saveAnalytics(guildId, data) {
  const filePath = path.join(DATA_DIR, `${guildId}.json`);

  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    writeEncryptedJson(filePath, data);
  } catch (err) {
    console.error(`Error saving analytics for guild ${guildId}:`, err);
  }
}

export default {
  loadAnalytics,
  saveAnalytics
};
