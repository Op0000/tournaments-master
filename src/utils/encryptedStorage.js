import fs from "fs";
import crypto from "crypto";

const rawKey = process.env.DATA_ENCRYPTION_KEY || "";

function parseKey(keyString) {
  if (!keyString) return null;
  if (keyString.startsWith("hex:")) {
    return Buffer.from(keyString.slice(4), "hex");
  }
  if (keyString.startsWith("base64:")) {
    return Buffer.from(keyString.slice(7), "base64");
  }
  return Buffer.from(keyString, "base64");
}

const KEY = parseKey(rawKey);
const ENCRYPTION_ENABLED = KEY && KEY.length === 32;

if (rawKey && !ENCRYPTION_ENABLED) {
  throw new Error(
    "DATA_ENCRYPTION_KEY must be a 32-byte key encoded as Base64 or hex (prefix with base64: or hex: if needed)."
  );
}

const ENCRYPTED_PREFIX = "ENC|";

function encodePayload(iv, tag, ciphertext) {
  return `${ENCRYPTED_PREFIX}${iv.toString("base64")}.${tag.toString("base64")}.${ciphertext.toString("base64")}`;
}

function decodePayload(payload) {
  const raw = payload.slice(ENCRYPTED_PREFIX.length);
  const [ivB64, tagB64, cipherB64] = raw.split(".");
  if (!ivB64 || !tagB64 || !cipherB64) {
    throw new Error("Invalid encrypted payload format");
  }
  return {
    iv: Buffer.from(ivB64, "base64"),
    tag: Buffer.from(tagB64, "base64"),
    ciphertext: Buffer.from(cipherB64, "base64"),
  };
}

export function readEncryptedJson(filePath) {
  if (!fs.existsSync(filePath)) return null;

  const raw = fs.readFileSync(filePath, "utf8");
  if (!raw) return null;

  if (raw.startsWith(ENCRYPTED_PREFIX)) {
    if (!ENCRYPTION_ENABLED) {
      throw new Error("Cannot decrypt data: DATA_ENCRYPTION_KEY is not configured.");
    }

    const { iv, tag, ciphertext } = decodePayload(raw);
    const decipher = crypto.createDecipheriv("aes-256-gcm", KEY, iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    return JSON.parse(decrypted.toString("utf8"));
  }

  return JSON.parse(raw);
}

export function writeEncryptedJson(filePath, value) {
  const json = JSON.stringify(value, null, 2);

  if (!ENCRYPTION_ENABLED) {
    fs.writeFileSync(filePath, json, "utf8");
    return;
  }

  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", KEY, iv);
  const ciphertext = Buffer.concat([cipher.update(json, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  fs.writeFileSync(filePath, encodePayload(iv, tag, ciphertext), "utf8");
}
