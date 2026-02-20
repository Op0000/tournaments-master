import { EmbedBuilder } from "discord.js";
import branding from "../premium/branding.js";
import { getEmbedColor, hasFeature } from "../premium/premiumUtils.js";

function applyColorToEmbed(embed, color) {
  if (!embed) return embed;

  if (embed instanceof EmbedBuilder) {
    embed.setColor(color);
    return embed;
  }

  if (typeof embed === "object") {
    return { ...embed, color };
  }

  return embed;
}

function applyBrandingToEmbed(embed, guildId) {
  if (!guildId || !hasFeature(guildId, "customBranding")) return embed;

  const custom = branding.getCustomization(guildId) || {};
  const avatar = custom.avatarUrl || custom.logoUrl || null;

  if (embed instanceof EmbedBuilder) {
    const data = embed.data || {};

    if (!data.author && (custom.customName || avatar)) {
      embed.setAuthor({
        name: custom.customName || "Tournament Hub",
        iconURL: avatar || undefined
      });
    }

    if (!data.footer && custom.footerText) {
      embed.setFooter({
        text: custom.footerText,
        iconURL: avatar || custom.bannerUrl || undefined
      });
    }

    if (!data.image && custom.bannerUrl) {
      embed.setImage(custom.bannerUrl);
    }

    if (!data.description && custom.customBio) {
      embed.setDescription(custom.customBio);
    }

    return embed;
  }

  if (typeof embed === "object" && embed) {
    const next = { ...embed };

    if (!next.author && (custom.customName || avatar)) {
      next.author = {
        name: custom.customName || "Tournament Hub",
        icon_url: avatar || undefined
      };
    }

    if (!next.footer && custom.footerText) {
      next.footer = {
        text: custom.footerText,
        icon_url: avatar || custom.bannerUrl || undefined
      };
    }

    if (!next.image && custom.bannerUrl) {
      next.image = { url: custom.bannerUrl };
    }

    if (!next.description && custom.customBio) {
      next.description = custom.customBio;
    }

    return next;
  }

  return embed;
}

export function applyGuildEmbedColorToPayload(payload, guildId) {
  if (!guildId || !payload || typeof payload !== "object") return payload;

  const color = getEmbedColor(guildId) || 0x5865f2;

  if (Array.isArray(payload.embeds)) {
    payload.embeds = payload.embeds
      .map(embed => applyColorToEmbed(embed, color))
      .map(embed => applyBrandingToEmbed(embed, guildId));
  }

  if (payload.embed) {
    payload.embed = applyBrandingToEmbed(applyColorToEmbed(payload.embed, color), guildId);
  }

  return payload;
}

export function enforceInteractionEmbedColor(interaction) {
  const methods = ["reply", "editReply", "followUp", "update"];

  for (const method of methods) {
    if (typeof interaction[method] !== "function") continue;

    const original = interaction[method].bind(interaction);
    interaction[method] = (...args) => {
      if (args.length > 0 && args[0] && typeof args[0] === "object") {
        const guildId = interaction.guildId || interaction.guild?.id;
        args[0] = applyGuildEmbedColorToPayload(args[0], guildId);
      }
      return original(...args);
    };
  }
}
