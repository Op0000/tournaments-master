import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { readEncryptedJson, writeEncryptedJson } from "../utils/encryptedStorage.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, "../../data");
const PAYMENTS_FILE = path.join(DATA_DIR, "cryptoPayments.json");

function ensureStoreFile() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }

  if (!fs.existsSync(PAYMENTS_FILE)) {
    fs.writeFileSync(PAYMENTS_FILE, "[]", "utf-8");
  }
}

function loadPayments() {
  ensureStoreFile();

  try {
    const data = readEncryptedJson(PAYMENTS_FILE);
    return Array.isArray(data) ? data : [];
  } catch (err) {
    console.error("Failed to parse cryptoPayments.json:", err);
    return [];
  }
}

function savePayments(payments) {
  try {
    writeEncryptedJson(PAYMENTS_FILE, payments);
  } catch (err) {
    console.error("Failed to save cryptoPayments.json:", err);
  }
}

export function hasCryptoTxHash(txHash) {
  if (!txHash) return false;
  const normalized = String(txHash).trim().toLowerCase();

  return loadPayments().some(entry => String(entry.txHash || "").trim().toLowerCase() === normalized);
}

export function createCryptoPaymentSubmission(payload) {
  const payments = loadPayments();
  const submission = {
    id: `cp_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    createdAt: new Date().toISOString(),
    status: "pending_review",
    ...payload
  };

  payments.unshift(submission);
  savePayments(payments);
  return submission;
}

export function getLatestCryptoSubmissionByReceipt(receipt) {
  if (!receipt) return null;
  const normalized = String(receipt).trim();

  const match = loadPayments().find(entry => String(entry.receipt || "").trim() === normalized);
  return match || null;
}

export function updateLatestCryptoSubmissionByReceipt(receipt, patch = {}) {
  if (!receipt) return null;

  const normalized = String(receipt).trim();
  const payments = loadPayments();
  const index = payments.findIndex(entry => String(entry.receipt || "").trim() === normalized);
  if (index === -1) return null;

  payments[index] = {
    ...payments[index],
    ...patch,
    updatedAt: new Date().toISOString()
  };

  savePayments(payments);
  return payments[index];
}
