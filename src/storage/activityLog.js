import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { readEncryptedJson, writeEncryptedJson } from "../utils/encryptedStorage.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, "../../data");

/**
 * Activity Log System
 * Tracks important events for each guild in chronological order
 * Guild-specific, informational only, helps admins understand what happened and when
 */

const MAX_LOG_ENTRIES = 200; // Keep last 200 entries per guild

/**
 * Log an activity event for a guild
 * @param {string} guildId - Discord guild ID
 * @param {string} type - Event type (e.g., 'tournament_created', 'player_joined', 'verification_completed')
 * @param {object} data - Event data (e.g., { tournamentName, userId, userName })
 */
export function logActivity(guildId, type, data = {}) {
  try {
    const logPath = path.join(DATA_DIR, `${guildId}_activity.json`);
    let log = [];

    if (fs.existsSync(logPath)) {
      try {
        const data = readEncryptedJson(logPath);
        log = Array.isArray(data) ? data : [];
      } catch (e) {
        console.error(`Failed to parse activity log for ${guildId}:`, e);
        log = [];
      }
    }

    const entry = {
      id: Date.now() + Math.random(), // Simple unique ID
      timestamp: new Date().toISOString(),
      type,
      data
    };

    log.unshift(entry); // Add to beginning

    // Keep only MAX_LOG_ENTRIES
    if (log.length > MAX_LOG_ENTRIES) {
      log = log.slice(0, MAX_LOG_ENTRIES);
    }

    writeEncryptedJson(logPath, log);
  } catch (err) {
    console.error(`Failed to log activity for ${guildId}:`, err);
  }
}

/**
 * Get activity log for a guild
 * @param {string} guildId - Discord guild ID
 * @param {number} limit - Max number of entries to return (default: 50)
 * @returns {array} Array of activity entries
 */
export function getActivityLog(guildId, limit = 50) {
  try {
    const logPath = path.join(DATA_DIR, `${guildId}_activity.json`);

    const data = readEncryptedJson(logPath);
    if (!Array.isArray(data)) return [];
    return data.slice(0, limit);
  } catch (err) {
    console.error(`Failed to read activity log for ${guildId}:`, err);
    return [];
  }
}

/**
 * Clear activity log for a guild
 * @param {string} guildId - Discord guild ID
 */
export function clearActivityLog(guildId) {
  try {
    const logPath = path.join(DATA_DIR, `${guildId}_activity.json`);
    if (fs.existsSync(logPath)) {
      fs.unlinkSync(logPath);
    }
  } catch (err) {
    console.error(`Failed to clear activity log for ${guildId}:`, err);
  }
}
