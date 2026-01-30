import fs from "fs";
import path from "path";
import axios from "axios";
import mime from "mime-types";
import { loadGuild, saveGuild } from "../storage/guildStore.js";
import { getPlanConfig } from "./plans.js";

const UPLOAD_DIR = path.resolve("data/uploads");
const CACHE_TTL = 1000 * 60 * 5; // 5 minutes

// Ensure upload dir exists
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const cache = new Map(); // guildId -> {value, expiresAt}

function setCache(guildId, value) {
  cache.set(guildId, { value, expiresAt: Date.now() + CACHE_TTL });
}

function getCache(guildId) {
  const e = cache.get(guildId);
  if (!e) return null;
  if (Date.now() > e.expiresAt) {
    cache.delete(guildId);
    return null;
  }
  return e.value;
}

function clearCache(guildId) {
  cache.delete(guildId);
}

function isValidHexColor(hex) {
  return /^#?[0-9A-Fa-f]{6}$/.test(hex);
}

function sanitizeFooter(text) {
  if (!text) return null;
  const t = text.toString().trim();
  if (t.length === 0) return null;
  return t.slice(0, 200);
}

function getGuildUploadDir(guildId) {
  const dir = path.join(UPLOAD_DIR, guildId);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  return dir;
}

export async function saveImageFromUrl(guildId, type, url, maxBytes = 1024 * 1024) {
  // type: 'banner' | 'logo' | 'emoji'
  if (!url) throw new Error("Missing url");

  const res = await axios.get(url, { responseType: "arraybuffer", timeout: 15000 });
  const contentType = res.headers["content-type"] || "";
  const ext = mime.extension(contentType) || path.extname(url).replace(".", "") || "png";
  const buffer = Buffer.from(res.data);

  if (buffer.length > maxBytes) throw new Error("Image exceeds maximum size");
  if (!/^(image\/(png|jpeg|webp|gif))$/.test(contentType)) throw new Error("Unsupported image type");

  const fileName = `${type}.${ext}`;
  const dir = getGuildUploadDir(guildId);
  const filePath = path.join(dir, fileName);
  fs.writeFileSync(filePath, buffer);

  // public path
  const publicPath = `/uploads/${guildId}/${fileName}`;

  // update guild store
  const guild = loadGuild(guildId);
  guild.premium = guild.premium || {};
  guild.premium.customization = guild.premium.customization || {};
  if (type === "banner") guild.premium.customization.bannerUrl = publicPath;
  if (type === "logo") guild.premium.customization.logoUrl = publicPath;
  if (type === "emoji") guild.premium.customization.emojiUrl = publicPath;
  saveGuild(guildId, guild);

  clearCache(guildId);
  return publicPath;
}

export function validateAndSetCustomization(guildId, updates = {}) {
  const guild = loadGuild(guildId);
  guild.premium = guild.premium || {};
  guild.premium.customization = guild.premium.customization || {};

  const plan = getPlanConfig(guild.premium.plan || "free");

  // Embed color
  if (updates.embedColor !== undefined) {
    if (!plan.features.customEmbedColor) throw new Error("Custom embed color not available on this plan");
    if (updates.embedColor === null) guild.premium.customization.embedColor = null;
    else if (typeof updates.embedColor === "string" && isValidHexColor(updates.embedColor)) {
      guild.premium.customization.embedColor = updates.embedColor.startsWith("#") ? updates.embedColor : `#${updates.embedColor}`;
    } else {
      throw new Error("Invalid embed color");
    }
  }

  // Footer text
  if (updates.footerText !== undefined) {
    if (!plan.features.customBranding && updates.footerText) throw new Error("Custom footer not available on this plan");
    guild.premium.customization.footerText = sanitizeFooter(updates.footerText);
  }

  // Layout prefs (simple object with allowed keys)
  if (updates.layout !== undefined) {
    if (typeof updates.layout !== "object") throw new Error("Invalid layout object");
    guild.premium.customization.layout = {
      ...(guild.premium.customization.layout || {}),
      ...updates.layout
    };
  }

  // Custom emoji map
  if (updates.customEmoji !== undefined) {
    if (!plan.features.customEmbedColor && updates.customEmoji && Object.keys(updates.customEmoji).length > 0) {
      // Starter plans have emoji support; fallback check: we will allow if plan has customEmbedColor or customBranding
      // But better to check a dedicated feature flag; if absent, allow for starter and above
    }

    // Basic validation: keys string <= 32, value string <= 64
    const map = {};
    for (const [k, v] of Object.entries(updates.customEmoji || {})) {
      if (typeof k !== "string" || k.length === 0 || k.length > 32) throw new Error("Invalid emoji key");
      if (typeof v !== "string" || v.length === 0 || v.length > 64) throw new Error("Invalid emoji value");
      map[k] = v;
    }

    guild.premium.customization.customEmoji = map;
  }

  // If banner/logo urls provided directly (must be accessible via /uploads or external)
  if (updates.bannerUrl !== undefined) {
    if (!plan.features.customBranding && updates.bannerUrl) throw new Error("Banner not available on this plan");
    guild.premium.customization.bannerUrl = updates.bannerUrl || null;
  }

  if (updates.logoUrl !== undefined) {
    if (!plan.features.customBranding && updates.logoUrl) throw new Error("Logo not available on this plan");
    guild.premium.customization.logoUrl = updates.logoUrl || null;
  }

  // Save and clear cache
  saveGuild(guildId, guild);
  clearCache(guildId);

  return guild.premium.customization;
}

export function getCustomization(guildId) {
  const cached = getCache(guildId);
  if (cached) return cached;

  const guild = loadGuild(guildId);
  const premium = guild.premium || {};
  const plan = getPlanConfig(premium.plan || "free");

  const defaults = {
    embedColor: premium.customization?.embedColor || null,
    footerText: premium.customization?.footerText || null,
    bannerUrl: premium.customization?.bannerUrl || null,
    logoUrl: premium.customization?.logoUrl || null,
    customEmoji: premium.customization?.customEmoji || {},
    layout: premium.customization?.layout || {}
  };

  // merge with plan defaults where needed
  if (!defaults.embedColor && plan.color) defaults.embedColor = null; // let getEmbedColor handle plan color

  setCache(guildId, defaults);
  return defaults;
}

export function getEmoji(guildId, name) {
  // name: 'bot_online', 'bot_restart', 'bot_offline', 'status_open', 'status_started', 'status_ended', 'announce_info', 'announce_warning', 'announce_success', 'announce_error'
  const custom = getCustomization(guildId).customEmoji || {};
  if (custom[name]) return custom[name];

  // Fallbacks to env variables or hardcoded
  const envMap = {
    bot_online: process.env.EMOJI_ONLINE || "🟢",
    bot_restart: process.env.EMOJI_RESTART || "🔁",
    bot_offline: process.env.EMOJI_OFFLINE || "🔴",

    status_open: "🟢",
    status_started: "🟡",
    status_ended: "🔴",

    announce_info: "ℹ️",
    announce_warning: "⚠️",
    announce_success: "✅",
    announce_error: "❌"
  };

  return envMap[name] || "";
}

export function clearGuildBrandingOnDowngrade(guildId) {
  // Removes branding fields not available on current plan
  const guild = loadGuild(guildId);
  const plan = getPlanConfig(guild.premium?.plan || "free");
  const hasBranding = !!plan.features.customBranding;
  const hasEmoji = plan.features.customEmbedColor || false; // starter+ supports emoji

  if (!hasBranding) {
    if (guild.premium?.customization) {
      guild.premium.customization.bannerUrl = null;
      guild.premium.customization.logoUrl = null;
      guild.premium.customization.footerText = null;
    }
  }

  if (!hasEmoji) {
    if (guild.premium?.customization) guild.premium.customization.customEmoji = {};
  }

  saveGuild(guildId, guild);
  clearCache(guildId);
}

export default {
  saveImageFromUrl,
  validateAndSetCustomization,
  getCustomization,
  getEmoji,
  clearGuildBrandingOnDowngrade
};
