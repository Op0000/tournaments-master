import { SlashCommandBuilder } from "discord.js";
import { PermissionFlagsBits, EmbedBuilder } from "discord.js";
import axios from "axios";
import { hasFeature, getPremiumStatus } from "../premium/premiumUtils.js";
import branding from "../premium/branding.js";

const DISCORD_API_BASE = "https://discord.com/api/v10";

async function imageUrlToDataUri(url) {
  const response = await axios.get(url, { responseType: "arraybuffer", timeout: 15000 });
  const contentType = response.headers["content-type"] || "";
  if (!/^(image\/(png|jpeg|webp|gif))$/i.test(contentType)) {
    throw new Error("Image must be png, jpeg, webp, or gif");
  }
  const base64 = Buffer.from(response.data).toString("base64");
  return `data:${contentType};base64,${base64}`;
}

async function patchBotGuildProfile(guildId, payload) {
  const token = process.env.DISCORD_TOKEN;
  if (!token) throw new Error("DISCORD_TOKEN is missing");

  await axios.patch(`${DISCORD_API_BASE}/guilds/${guildId}/members/@me`, payload, {
    headers: {
      Authorization: `Bot ${token}`,
      "Content-Type": "application/json"
    },
    timeout: 15000
  });
}

export const data = new SlashCommandBuilder()
  .setName("branding")
  .setDescription("Manage server branding and customization")
  .addSubcommand(sc => sc.setName("view").setDescription("View current customization"))
  .addSubcommand(sc => sc.setName("set-color").setDescription("Set embed color (hex)")
    .addStringOption(o => o.setName("color").setDescription("Hex color, e.g. #5865F2").setRequired(true)))
  .addSubcommand(sc => sc.setName("set-name").setDescription("Set custom guild display name for embeds")
    .addStringOption(o => o.setName("name").setDescription("Custom guild name (max 80 chars)").setRequired(true)))
  .addSubcommand(sc => sc.setName("set-bio").setDescription("Set custom guild bio for embeds")
    .addStringOption(o => o.setName("bio").setDescription("Custom guild bio (max 300 chars)").setRequired(true)))
  .addSubcommand(sc => sc.setName("set-avatar").setDescription("Set custom guild avatar via URL")
    .addStringOption(o => o.setName("url").setDescription("Direct image URL").setRequired(true)))
  .addSubcommand(sc => sc.setName("set-banner").setDescription("Set custom guild banner via URL")
    .addStringOption(o => o.setName("url").setDescription("Direct image URL").setRequired(true)))
  .addSubcommand(sc => sc.setName("set-footer").setDescription("Set embed footer text")
    .addStringOption(o => o.setName("text").setDescription("Footer text (max 200 chars)").setRequired(true)))
  .addSubcommand(sc => sc.setName("set-emoji").setDescription("Set a named emoji (key and value)")
    .addStringOption(o => o.setName("key").setDescription("Emoji key (eg: status_open)").setRequired(true))
    .addStringOption(o => o.setName("value").setDescription("Emoji value (unicode or <:name:id>)").setRequired(true)))
  .addSubcommand(sc => sc.setName("reset").setDescription("Reset branding to defaults"));

export async function execute(interaction) {
  if (!interaction.member.permissions.has(PermissionFlagsBits.ManageGuild)) {
    return interaction.reply({ content: "❌ You need Manage Server permission.", ephemeral: true });
  }

  const sub = interaction.options.getSubcommand();
  const guildId = interaction.guildId;

  try {
    if (sub === "view") {
      const cust = branding.getCustomization(guildId);
      const status = getPremiumStatus(guildId);
      const embed = new EmbedBuilder()
        .setTitle("Server Customization")
        .setColor(status.config.color || 0x5865f2)
        .setDescription(`Plan: **${status.plan}**`)
        .addFields(
          { name: "Embed Color", value: cust.embedColor || "(default)", inline: true },
          { name: "Custom Name", value: cust.customName || "(default)", inline: true },
          { name: "Custom Bio", value: cust.customBio || "(default)", inline: false },
          { name: "Footer Text", value: cust.footerText || "(default)", inline: true },
          { name: "Banner", value: cust.bannerUrl || "(none)", inline: true },
          { name: "Avatar", value: cust.avatarUrl || cust.logoUrl || "(none)", inline: true }
        )
        .setTimestamp();

      return interaction.reply({ embeds: [embed], ephemeral: true });
    }

    if (sub === "set-color") {
      if (!hasFeature(guildId, "customEmbedColor")) return interaction.reply({ content: "This requires a Starter or higher plan.", ephemeral: true });
      const color = interaction.options.getString("color");
      branding.validateAndSetCustomization(guildId, { embedColor: color });
      return interaction.reply({ content: `✅ Embed color set to ${color}`, ephemeral: true });
    }

    if (sub === "set-name") {
      if (!hasFeature(guildId, "customBranding")) return interaction.reply({ content: "This requires a Pro or higher plan.", ephemeral: true });
      const name = interaction.options.getString("name");
      branding.validateAndSetCustomization(guildId, { customName: name });

      let profileNote = "";
      try {
        const nick = name.slice(0, 32);
        if (interaction.guild?.members?.me) {
          await interaction.guild.members.me.setNickname(nick);
          profileNote = " Bot nickname updated.";
        }
      } catch (e) {
        profileNote = " Stored for embeds, but bot nickname update failed (check Manage Nicknames permission).";
      }

      return interaction.reply({ content: `✅ Custom guild name updated.${profileNote}`, ephemeral: true });
    }

    if (sub === "set-bio") {
      if (!hasFeature(guildId, "customBranding")) return interaction.reply({ content: "This requires a Pro or higher plan.", ephemeral: true });
      const bio = interaction.options.getString("bio");
      branding.validateAndSetCustomization(guildId, { customBio: bio });

      let profileNote = "";
      try {
        await patchBotGuildProfile(guildId, { bio: bio.slice(0, 190) });
        profileNote = " Bot guild bio updated.";
      } catch (e) {
        profileNote = " Stored for embeds, but bot guild bio update failed (may be unsupported in this guild/API).";
      }

      return interaction.reply({ content: `✅ Custom guild bio updated.${profileNote}`, ephemeral: true });
    }

    if (sub === "set-avatar") {
      if (!hasFeature(guildId, "customBranding")) return interaction.reply({ content: "This requires a Pro or higher plan.", ephemeral: true });
      const url = interaction.options.getString("url");
      branding.validateAndSetCustomization(guildId, { avatarUrl: url });

      let profileNote = "";
      try {
        const avatarData = await imageUrlToDataUri(url);
        await patchBotGuildProfile(guildId, { avatar: avatarData });
        profileNote = " Bot guild avatar updated.";
      } catch (e) {
        profileNote = " Stored for embeds, but bot guild avatar update failed (check image URL/size/API support).";
      }

      return interaction.reply({ content: `✅ Custom guild avatar updated.${profileNote}`, ephemeral: true });
    }

    if (sub === "set-banner") {
      if (!hasFeature(guildId, "customBranding")) return interaction.reply({ content: "This requires a Pro or higher plan.", ephemeral: true });
      const url = interaction.options.getString("url");
      branding.validateAndSetCustomization(guildId, { bannerUrl: url });

      let profileNote = "";
      try {
        const bannerData = await imageUrlToDataUri(url);
        await patchBotGuildProfile(guildId, { banner: bannerData });
        profileNote = " Bot guild banner updated.";
      } catch (e) {
        profileNote = " Stored for embeds, but bot guild banner update failed (check image URL/size/API support).";
      }

      return interaction.reply({ content: `✅ Custom guild banner updated.${profileNote}`, ephemeral: true });
    }

    if (sub === "set-footer") {
      if (!hasFeature(guildId, "customBranding")) return interaction.reply({ content: "This requires a Pro or higher plan.", ephemeral: true });
      const text = interaction.options.getString("text");
      branding.validateAndSetCustomization(guildId, { footerText: text });
      return interaction.reply({ content: `✅ Footer updated.`, ephemeral: true });
    }

    if (sub === "set-emoji") {
      if (!hasFeature(guildId, "customEmojis")) {
        return interaction.reply({ content: "Custom emojis require an Elite plan.", ephemeral: true });
      }
      const key = interaction.options.getString("key");
      const val = interaction.options.getString("value");
      const cust = branding.getCustomization(guildId);
      cust.customEmoji = cust.customEmoji || {};
      cust.customEmoji[key] = val;
      branding.validateAndSetCustomization(guildId, { customEmoji: cust.customEmoji });
      return interaction.reply({ content: `✅ Emoji *${key}* set to ${val}`, ephemeral: true });
    }

    if (sub === "reset") {
      // Remove customization entries
      branding.validateAndSetCustomization(guildId, {
        embedColor: null,
        footerText: null,
        bannerUrl: null,
        logoUrl: null,
        avatarUrl: null,
        customName: null,
        customBio: null,
        customEmoji: {}
      });

      let profileNote = "";
      try {
        if (interaction.guild?.members?.me) {
          await interaction.guild.members.me.setNickname(null);
        }
        await patchBotGuildProfile(guildId, { avatar: null, banner: null, bio: null });
        profileNote = " Bot guild profile reset attempted.";
      } catch (e) {
        profileNote = " Stored branding reset, but bot guild profile reset was partial/failed.";
      }

      return interaction.reply({ content: `✅ Branding reset to defaults.${profileNote}`, ephemeral: true });
    }

    return interaction.reply({ content: "Unknown subcommand", ephemeral: true });
  } catch (err) {
    console.error("Branding command error:", err);
    return interaction.reply({ content: `❌ Error: ${err.message}`, ephemeral: true });
  }
}
