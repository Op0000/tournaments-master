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

function sanitizeName(text) {
  if (!text) return null;
  const t = text.toString().trim();
  if (t.length === 0) return null;
  return t.slice(0, 80);
}

function sanitizeBio(text) {
  if (!text) return null;
  const t = text.toString().trim();
  if (t.length === 0) return null;
  return t.slice(0, 300);
}

function sanitizeImageUrl(url) {
  if (!url) return null;
  const val = url.toString().trim();
  if (val.startsWith("/uploads/")) return val;
  if (/^https?:\/\//i.test(val)) return val;
  throw new Error("Invalid image URL");
}

function getGuildUploadDir(guildId) {
  const dir = path.join(UPLOAD_DIR, guildId);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  return dir;
}

export async function saveImageFromUrl(guildId, type, url, maxBytes = 1024 * 1024) {
  // type: 'banner' | 'logo' | 'avatar' | 'emoji'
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
  if (type === "logo" || type === "avatar") {
    guild.premium.customization.logoUrl = publicPath;
    guild.premium.customization.avatarUrl = publicPath;
  }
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

  if (updates.customName !== undefined) {
    if (!plan.features.customBranding && updates.customName) throw new Error("Custom guild name not available on this plan");
    guild.premium.customization.customName = sanitizeName(updates.customName);
  }

  if (updates.customBio !== undefined) {
    if (!plan.features.customBranding && updates.customBio) throw new Error("Custom guild bio not available on this plan");
    guild.premium.customization.customBio = sanitizeBio(updates.customBio);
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
    guild.premium.customization.bannerUrl = sanitizeImageUrl(updates.bannerUrl);
  }

  if (updates.logoUrl !== undefined) {
    if (!plan.features.customBranding && updates.logoUrl) throw new Error("Logo not available on this plan");
    const sanitizedLogo = sanitizeImageUrl(updates.logoUrl);
    guild.premium.customization.logoUrl = sanitizedLogo;
    guild.premium.customization.avatarUrl = sanitizedLogo;
  }

  if (updates.avatarUrl !== undefined) {
    if (!plan.features.customBranding && updates.avatarUrl) throw new Error("Avatar not available on this plan");
    const sanitizedAvatar = sanitizeImageUrl(updates.avatarUrl);
    guild.premium.customization.avatarUrl = sanitizedAvatar;
    guild.premium.customization.logoUrl = sanitizedAvatar;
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
    logoUrl: premium.customization?.logoUrl || premium.customization?.avatarUrl || null,
    avatarUrl: premium.customization?.avatarUrl || premium.customization?.logoUrl || null,
    customName: premium.customization?.customName || null,
    customBio: premium.customization?.customBio || null,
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
      guild.premium.customization.avatarUrl = null;
      guild.premium.customization.footerText = null;
      guild.premium.customization.customName = null;
      guild.premium.customization.customBio = null;
    }
  }

  if (!plan.features.customEmbedColor && guild.premium?.customization) {
    guild.premium.customization.embedColor = null;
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
