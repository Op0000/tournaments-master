import { EmbedBuilder } from "discord.js";
import { getEmbedColor } from "../premium/premiumUtils.js";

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

export function applyGuildEmbedColorToPayload(payload, guildId) {
  if (!guildId || !payload || typeof payload !== "object") return payload;

  const color = getEmbedColor(guildId) || 0x5865f2;

  if (Array.isArray(payload.embeds)) {
    payload.embeds = payload.embeds.map(embed => applyColorToEmbed(embed, color));
  }

  if (payload.embed) {
    payload.embed = applyColorToEmbed(payload.embed, color);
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
