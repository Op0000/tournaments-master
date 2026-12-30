import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import crypto from "crypto";
import { readEncryptedJson, writeEncryptedJson } from "../utils/encryptedStorage.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const TOKENS_FILE = path.join(__dirname, "../../data/verificationTokens.json");

function ensureDataDir() {
  const dataDir = path.dirname(TOKENS_FILE);
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
}

function loadTokens() {
  ensureDataDir();
  try {
    const data = readEncryptedJson(TOKENS_FILE);
    return data || {};
  } catch (err) {
    console.error("Error loading verification tokens:", err);
  }
  return {};
}

function saveTokens(tokens) {
  ensureDataDir();
  try {
    writeEncryptedJson(TOKENS_FILE, tokens);
  } catch (err) {
    console.error("Error saving verification tokens:", err);
  }
}

/**
 * Generate a secure verification token
 * @param {string} userId - Discord user ID
 * @param {number} expiryMinutes - Token expiry in minutes (default: 10)
 * @returns {string} Generated token
 */
export function generateToken(userId, expiryMinutes = 10, guildId = null) {
  const tokens = loadTokens();
  const token = crypto.randomBytes(32).toString("hex");
  const expiresAt = Date.now() + (expiryMinutes * 60 * 1000);

  tokens[token] = {
    userId,
    expiresAt,
    guildId // optional, used for verification logging
  };

  saveTokens(tokens);
  return token;
}

/**
 * Validate and consume a verification token
 * @param {string} token - Token to validate
 * @param {string} userId - Discord user ID from OAuth
 * @returns {boolean} True if valid and consumed
 */
export function validateAndConsumeToken(token, userId) {
  const tokens = loadTokens();
  const tokenData = tokens[token];

  if (!tokenData) {
    return false;
  }

  // Check expiry
  if (Date.now() > tokenData.expiresAt) {
    delete tokens[token];
    saveTokens(tokens);
    return false;
  }

  // Check user ID match
  if (tokenData.userId !== userId) {
    return false;
  }

  // Token valid - consume it (one-time use)
  delete tokens[token];
  saveTokens(tokens);
  return true;
}

/**
 * Clean up expired tokens
 */
export function cleanupExpiredTokens() {
  const tokens = loadTokens();
  const now = Date.now();
  let cleaned = false;

  for (const [token, data] of Object.entries(tokens)) {
    if (now > data.expiresAt) {
      delete tokens[token];
      cleaned = true;
    }
  }

  if (cleaned) {
    saveTokens(tokens);
  }
}

/**
 * Check if token exists and is valid (without consuming)
 * @param {string} token - Token to check
 * @returns {object|null} Token data if valid, null otherwise
 */
export function getTokenData(token) {
  const tokens = loadTokens();
  const tokenData = tokens[token];

  if (!tokenData) {
    return null;
  }

  if (Date.now() > tokenData.expiresAt) {
    return null;
  }

  return tokenData;
}
