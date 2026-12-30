import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { readEncryptedJson, writeEncryptedJson } from "../utils/encryptedStorage.js";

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
    const data = readEncryptedJson(VERIFIED_FILE);
    return data || {};
  } catch (err) {
    console.error("Error loading verified users:", err);
  }
  return {};
}

function saveVerified(verified) {
  ensureDataDir();
  try {
    writeEncryptedJson(VERIFIED_FILE, verified);
  } catch (err) {
    console.error("Error saving verified users:", err);
  }
}

/**
 * Mark a user as verified
 */
export function markUserVerified(userId, username) {
  const verified = loadVerified();

  if (verified[userId]) return false;

  verified[userId] = {
    userId,
    username,
    verifiedAt: new Date().toISOString(),
  };

  saveVerified(verified);
  return true;
}

/**
 * Check if a user is verified
 */
export function isUserVerified(userId) {
  const verified = loadVerified();
  return Boolean(verified[userId]);
}

/**
 * Get verified user data
 */
export function getVerifiedUser(userId) {
  const verified = loadVerified();
  return verified[userId] || null;
}

/**
 * ✅ FIXED: Get all verified users as ARRAY
 * This is what Discord commands expect
 */
export function getAllVerifiedUsers() {
  const verified = loadVerified();
  return Object.values(verified);
}

/**
 * Remove verification
 */
export function removeVerification(userId) {
  const verified = loadVerified();

  if (!verified[userId]) return false;

  delete verified[userId];
  saveVerified(verified);
  return true;
}

/**
 * Get count of verified users
 */
export function getVerifiedUsersCount() {
  const verified = loadVerified();
  return Object.keys(verified).length;
}
