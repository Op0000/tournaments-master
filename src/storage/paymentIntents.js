import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { readEncryptedJson, writeEncryptedJson } from "../utils/encryptedStorage.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, "../../data");
const PAYMENT_INTENTS_FILE = path.join(DATA_DIR, "paymentIntents.json");

function ensureStoreFile() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }

  if (!fs.existsSync(PAYMENT_INTENTS_FILE)) {
    fs.writeFileSync(PAYMENT_INTENTS_FILE, "[]", "utf-8");
  }
}

function loadIntents() {
  ensureStoreFile();

  try {
    const parsed = readEncryptedJson(PAYMENT_INTENTS_FILE);
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    console.error("Failed to parse paymentIntents.json:", err);
    return [];
  }
}

function saveIntents(intents) {
  try {
    writeEncryptedJson(PAYMENT_INTENTS_FILE, intents);
  } catch (err) {
    console.error("Failed to save paymentIntents.json:", err);
  }
}

export function createPaymentIntent(payload) {
  const intents = loadIntents();
  const intent = {
    id: `pi_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    createdAt: new Date().toISOString(),
    status: "awaiting_payment",
    ...payload
  };

  intents.unshift(intent);
  saveIntents(intents);
  return intent;
}

export function getPaymentIntentByReceipt(receipt) {
  if (!receipt) return null;

  const intents = loadIntents();
  const normalized = String(receipt).trim();
  return intents.find(item => item.receipt === normalized) || null;
}

export function updatePaymentIntentByReceipt(receipt, patch = {}) {
  if (!receipt) return null;

  const intents = loadIntents();
  const normalized = String(receipt).trim();
  const index = intents.findIndex(item => item.receipt === normalized);
  if (index === -1) return null;

  intents[index] = {
    ...intents[index],
    ...patch,
    updatedAt: new Date().toISOString()
  };

  saveIntents(intents);
  return intents[index];
}
