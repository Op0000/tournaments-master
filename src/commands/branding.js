import { SlashCommandBuilder } from "discord.js";
import { PermissionFlagsBits, EmbedBuilder } from "discord.js";
import { hasFeature, getPremiumStatus } from "../premium/premiumUtils.js";
import branding from "../premium/branding.js";
import { loadGuild, saveGuild } from "../storage/guildStore.js";

export const data = new SlashCommandBuilder()
  .setName("branding")
  .setDescription("Manage server branding and customization")
  .addSubcommand(sc => sc.setName("view").setDescription("View current customization"))
  .addSubcommand(sc => sc.setName("set-color").setDescription("Set embed color (hex)")
    .addStringOption(o => o.setName("color").setDescription("Hex color, e.g. #5865F2").setRequired(true)))
  .addSubcommand(sc => sc.setName("set-footer").setDescription("Set embed footer text")
    .addStringOption(o => o.setName("text").setDescription("Footer text (max 200 chars)").setRequired(true)))
  .addSubcommand(sc => sc.setName("set-emoji").setDescription("Set a named emoji (key and value)")
    .addStringOption(o => o.setName("key").setDescription("Emoji key (eg: status_open)").setRequired(true))
    .addStringOption(o => o.setName("value").setDescription("Emoji value (unicode or <:name:id>)").setRequired(true)))
  .addSubcommand(sc => sc.setName("upload-banner").setDescription("Set banner via URL")
    .addStringOption(o => o.setName("url").setDescription("Direct image URL").setRequired(true)))
  .addSubcommand(sc => sc.setName("upload-logo").setDescription("Set logo via URL")
    .addStringOption(o => o.setName("url").setDescription("Direct image URL").setRequired(true)))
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
          { name: "Footer Text", value: cust.footerText || "(default)", inline: true },
          { name: "Banner", value: cust.bannerUrl || "(none)", inline: true },
          { name: "Logo", value: cust.logoUrl || "(none)", inline: true }
        )
        .setTimestamp();

      return interaction.reply({ embeds: [embed], ephemeral: true });
    }

    if (sub === "set-color") {
      if (!hasFeature(guildId, "customEmbedColor")) return interaction.reply({ content: "This requires a premium plan.", ephemeral: true });
      const color = interaction.options.getString("color");
      branding.validateAndSetCustomization(guildId, { embedColor: color });
      return interaction.reply({ content: `✅ Embed color set to ${color}`, ephemeral: true });
    }

    if (sub === "set-footer") {
      if (!hasFeature(guildId, "customBranding")) return interaction.reply({ content: "This requires a Pro or higher plan.", ephemeral: true });
      const text = interaction.options.getString("text");
      branding.validateAndSetCustomization(guildId, { footerText: text });
      return interaction.reply({ content: `✅ Footer updated.`, ephemeral: true });
    }

    if (sub === "set-emoji") {
      if (!hasFeature(guildId, "customEmbedColor") && !hasFeature(guildId, "customBranding")) {
        return interaction.reply({ content: "This requires a premium plan.", ephemeral: true });
      }
      const key = interaction.options.getString("key");
      const val = interaction.options.getString("value");
      const cust = branding.getCustomization(guildId);
      cust.customEmoji = cust.customEmoji || {};
      cust.customEmoji[key] = val;
      branding.validateAndSetCustomization(guildId, { customEmoji: cust.customEmoji });
      return interaction.reply({ content: `✅ Emoji *${key}* set to ${val}`, ephemeral: true });
    }

    if (sub === "upload-banner" || sub === "upload-logo") {
      if (!hasFeature(guildId, "customBranding")) return interaction.reply({ content: "This requires a Pro or higher plan.", ephemeral: true });
      const url = interaction.options.getString("url");
      await interaction.deferReply({ ephemeral: true });
      try {
        const path = await branding.saveImageFromUrl(guildId, sub === "upload-banner" ? "banner" : "logo", url);
        return interaction.editReply({ content: `✅ Uploaded and set: ${path}` });
      } catch (e) {
        return interaction.editReply({ content: `❌ Upload failed: ${e.message}` });
      }
    }

    if (sub === "reset") {
      // Remove customization entries
      branding.validateAndSetCustomization(guildId, {
        embedColor: null,
        footerText: null,
        bannerUrl: null,
        logoUrl: null,
        customEmoji: {}
      });
      return interaction.reply({ content: "✅ Branding reset to defaults", ephemeral: true });
    }

    return interaction.reply({ content: "Unknown subcommand", ephemeral: true });
  } catch (err) {
    console.error("Branding command error:", err);
    return interaction.reply({ content: `❌ Error: ${err.message}`, ephemeral: true });
  }
}
