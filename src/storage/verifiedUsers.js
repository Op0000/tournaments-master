import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const VERIFIED_FILE = path.join(__dirname, "../../data/verifiedUsers.json");

function ensureDataDir() {
  const dataDir = path.dirname(VERIFIED_FILE);
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
}

function loadVerified() {
  ensureDataDir();
  try {
    if (fs.existsSync(VERIFIED_FILE)) {
      const data = fs.readFileSync(VERIFIED_FILE, "utf-8");
      return JSON.parse(data);
    }
  } catch (err) {
    console.error("Error loading verified users:", err);
  }
  return {};
}

function saveVerified(verified) {
  ensureDataDir();
  try {
    fs.writeFileSync(VERIFIED_FILE, JSON.stringify(verified, null, 2));
  } catch (err) {
    console.error("Error saving verified users:", err);
  }
}

/**
 * Mark a user as verified
 * @param {string} userId - Discord user ID
 * @param {string} username - Discord username
 * @returns {boolean} True if newly verified, false if already verified
 */
export function markUserVerified(userId, username) {
  const verified = loadVerified();
  
  if (verified[userId]) {
    return false;
  }

  verified[userId] = {
    username,
    verifiedAt: new Date().toISOString(),
  };

  saveVerified(verified);
  return true;
}

/**
 * Check if a user is verified
 * @param {string} userId - Discord user ID
 * @returns {boolean} True if verified
 */
export function isUserVerified(userId) {
  const verified = loadVerified();
  return !!verified[userId];
}

/**
 * Get verified user data
 * @param {string} userId - Discord user ID
 * @returns {object|null} User data if verified, null otherwise
 */
export function getVerifiedUser(userId) {
  const verified = loadVerified();
  return verified[userId] || null;
}

/**
 * Get all verified users
 * @returns {object} All verified users
 */
export function getAllVerifiedUsers() {
  return loadVerified();
}

/**
 * Remove verification from a user
 * @param {string} userId - Discord user ID
 * @returns {boolean} True if removed, false if not found
 */
export function removeVerification(userId) {
  const verified = loadVerified();
  
  if (!verified[userId]) {
    return false;
  }

  delete verified[userId];
  saveVerified(verified);
  return true;
}
