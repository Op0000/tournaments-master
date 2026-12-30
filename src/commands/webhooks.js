import { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } from "discord.js";
import {
  addWebhook,
  updateWebhook,
  removeWebhook,
  getWebhooks,
  testWebhook,
  getWebhookLogs,
  clearWebhookLogs
} from "../premium/webhooks.js";
import { hasFeature } from "../premium/premiumUtils.js";
import { loadGuild } from "../storage/guildStore.js";

export const data = new SlashCommandBuilder()
  .setName("webhooks")
  .setDescription("Manage tournament webhooks (Pro/Elite)")
  .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)

  // CREATE
  .addSubcommand(s =>
    s.setName("create")
      .setDescription("Create a new webhook")
      .addStringOption(o =>
        o.setName("url")
          .setDescription("Webhook URL (must be HTTPS)")
          .setRequired(true)
      )
      .addStringOption(o =>
        o.setName("events")
          .setDescription("Events to listen for (comma-separated or * for all)")
          .setRequired(true)
      )
  )

  // LIST
  .addSubcommand(s =>
    s.setName("list")
      .setDescription("List all webhooks")
  )

  // TOGGLE
  .addSubcommand(s =>
    s.setName("toggle")
      .setDescription("Enable or disable a webhook")
      .addStringOption(o =>
        o.setName("webhook_id")
          .setDescription("Webhook ID")
          .setRequired(true)
          .setAutocomplete(true)
      )
      .addBooleanOption(o =>
        o.setName("enabled")
          .setDescription("Enable or disable")
          .setRequired(true)
      )
  )

  // UPDATE
  .addSubcommand(s =>
    s.setName("update")
      .setDescription("Update a webhook")
      .addStringOption(o =>
        o.setName("webhook_id")
          .setDescription("Webhook ID")
          .setRequired(true)
          .setAutocomplete(true)
      )
      .addStringOption(o =>
        o.setName("url")
          .setDescription("New webhook URL")
          .setRequired(false)
      )
      .addStringOption(o =>
        o.setName("events")
          .setDescription("New events to listen for")
          .setRequired(false)
      )
  )

  // REMOVE
  .addSubcommand(s =>
    s.setName("remove")
      .setDescription("Remove a webhook")
      .addStringOption(o =>
        o.setName("webhook_id")
          .setDescription("Webhook ID")
          .setRequired(true)
          .setAutocomplete(true)
      )
  )

  // TEST
  .addSubcommand(s =>
    s.setName("test")
      .setDescription("Send a test webhook")
      .addStringOption(o =>
        o.setName("webhook_id")
          .setDescription("Webhook ID")
          .setRequired(true)
          .setAutocomplete(true)
      )
  )

  // LOGS
  .addSubcommand(s =>
    s.setName("logs")
      .setDescription("View webhook logs")
      .addStringOption(o =>
        o.setName("webhook_id")
          .setDescription("Webhook ID (optional)")
          .setRequired(false)
          .setAutocomplete(true)
      )
      .addIntegerOption(o =>
        o.setName("limit")
          .setDescription("Number of logs to show (1-50)")
          .setMinValue(1)
          .setMaxValue(50)
          .setRequired(false)
      )
  )

  // CLEAR_LOGS
  .addSubcommand(s =>
    s.setName("clear_logs")
      .setDescription("Clear webhook logs")
      .addStringOption(o =>
        o.setName("webhook_id")
          .setDescription("Webhook ID (optional, clears all if not provided)")
          .setRequired(false)
          .setAutocomplete(true)
      )
  );

export async function execute(interaction) {
  const guildId = interaction.guildId;
  const sub = interaction.options.getSubcommand();

  // Check premium feature
  if (!hasFeature(guildId, "webhookIntegrations")) {
    return interaction.reply({
      content: "❌ Webhooks require a **Pro** or **Elite** plan. Activate a valid premium key with `/activate-key` to enable this feature.",
      flags: 64
    });
  }

  try {
    if (sub === "create") return handleCreate(interaction, guildId);
    if (sub === "list") return handleList(interaction, guildId);
    if (sub === "toggle") return handleToggle(interaction, guildId);
    if (sub === "update") return handleUpdate(interaction, guildId);
    if (sub === "remove") return handleRemove(interaction, guildId);
    if (sub === "test") return handleTest(interaction, guildId);
    if (sub === "logs") return handleLogs(interaction, guildId);
    if (sub === "clear_logs") return handleClearLogs(interaction, guildId);

    return interaction.reply({ content: "Unknown subcommand.", flags: 64 });
  } catch (err) {
    console.error("Webhooks command error:", err);
    return interaction.reply({
      content: `❌ Error: ${err.message}`,
      flags: 64
    });
  }
}

async function handleCreate(interaction, guildId) {
  await interaction.deferReply({ ephemeral: true });

  const url = interaction.options.getString("url");
  const eventsStr = interaction.options.getString("events");

  // Validate URL
  try {
    new URL(url);
    if (!url.startsWith("https://")) {
      return interaction.editReply("❌ Webhook URL must use HTTPS for security.");
    }
  } catch {
    return interaction.editReply("❌ Invalid webhook URL format.");
  }

  // Parse events
  const events = eventsStr.includes("*") ? ["*"] : eventsStr.split(",").map(e => e.trim()).filter(e => e);

  if (events.length === 0) {
    return interaction.editReply("❌ Please specify at least one event.");
  }

  try {
    const webhook = addWebhook(guildId, url, events);

    const embed = new EmbedBuilder()
      .setTitle("✅ Webhook Created")
      .setColor(0x57f287)
      .addFields(
        { name: "ID", value: `\`${webhook.id}\``, inline: false },
        { name: "Events", value: webhook.events.join(", "), inline: true },
        { name: "Status", value: webhook.enabled ? "🟢 Active" : "🔴 Inactive", inline: true },
        { name: "Secret", value: "Automatically generated", inline: true }
      )
      .setFooter({ text: "Test with /webhooks test or via dashboard" })
      .setTimestamp();

    return interaction.editReply({ embeds: [embed] });
  } catch (err) {
    return interaction.editReply(`❌ Failed to create webhook: ${err.message}`);
  }
}

async function handleList(interaction, guildId) {
  await interaction.deferReply({ ephemeral: true });

  const webhooks = getWebhooks(guildId);

  if (webhooks.length === 0) {
    return interaction.editReply("📭 No webhooks configured yet. Use `/webhooks create` to add one.");
  }

  const embed = new EmbedBuilder()
    .setTitle("🪝 Webhook Configuration")
    .setColor(0x3b82f6);

  webhooks.forEach(wh => {
    const status = wh.enabled ? "🟢 Active" : "🔴 Inactive";
    const events = wh.events.includes("*") ? "All Events" : wh.events.join(", ");
    const stats = `Success: ${wh.successCount || 0} | Failed: ${wh.failureCount || 0}`;

    embed.addFields({
      name: `${status} ${wh.id}`,
      value: `**Events:** ${events}\n**Stats:** ${stats}\n**URL:** ${wh.url.substring(0, 50)}...`,
      inline: false
    });
  });

  embed.setFooter({ text: `Total: ${webhooks.length} webhook(s)` });
  return interaction.editReply({ embeds: [embed] });
}

async function handleToggle(interaction, guildId) {
  await interaction.deferReply({ ephemeral: true });

  const webhookId = interaction.options.getString("webhook_id");
  const enabled = interaction.options.getBoolean("enabled");

  try {
    const webhook = updateWebhook(guildId, webhookId, { enabled });

    const status = enabled ? "🟢 Enabled" : "🔴 Disabled";
    const embed = new EmbedBuilder()
      .setTitle(`${status}`)
      .setColor(enabled ? 0x57f287 : 0xed4245)
      .addFields(
        { name: "Webhook ID", value: `\`${webhookId}\``, inline: true },
        { name: "Status", value: status, inline: true }
      )
      .setTimestamp();

    return interaction.editReply({ embeds: [embed] });
  } catch (err) {
    return interaction.editReply(`❌ ${err.message}`);
  }
}

async function handleUpdate(interaction, guildId) {
  await interaction.deferReply({ ephemeral: true });

  const webhookId = interaction.options.getString("webhook_id");
  const newUrl = interaction.options.getString("url");
  const eventsStr = interaction.options.getString("events");

  const updates = {};

  if (newUrl) {
    try {
      new URL(newUrl);
      if (!newUrl.startsWith("https://")) {
        return interaction.editReply("❌ Webhook URL must use HTTPS.");
      }
      updates.url = newUrl;
    } catch {
      return interaction.editReply("❌ Invalid webhook URL format.");
    }
  }

  if (eventsStr) {
    updates.events = eventsStr.includes("*")
      ? ["*"]
      : eventsStr.split(",").map(e => e.trim()).filter(e => e);

    if (updates.events.length === 0) {
      return interaction.editReply("❌ Please specify at least one event.");
    }
  }

  if (Object.keys(updates).length === 0) {
    return interaction.editReply("❌ Please specify at least one field to update.");
  }

  try {
    const webhook = updateWebhook(guildId, webhookId, updates);

    const embed = new EmbedBuilder()
      .setTitle("✅ Webhook Updated")
      .setColor(0x57f287)
      .addFields(
        { name: "ID", value: `\`${webhook.id}\``, inline: false },
        { name: "Events", value: webhook.events.join(", "), inline: true },
        { name: "Status", value: webhook.enabled ? "🟢 Active" : "🔴 Inactive", inline: true }
      )
      .setTimestamp();

    return interaction.editReply({ embeds: [embed] });
  } catch (err) {
    return interaction.editReply(`❌ ${err.message}`);
  }
}

async function handleRemove(interaction, guildId) {
  await interaction.deferReply({ ephemeral: true });

  const webhookId = interaction.options.getString("webhook_id");

  try {
    const removed = removeWebhook(guildId, webhookId);

    if (!removed) {
      return interaction.editReply("❌ Webhook not found.");
    }

    const embed = new EmbedBuilder()
      .setTitle("🗑️ Webhook Removed")
      .setColor(0xed4245)
      .addFields(
        { name: "ID", value: `\`${webhookId}\``, inline: true }
      )
      .setTimestamp();

    return interaction.editReply({ embeds: [embed] });
  } catch (err) {
    return interaction.editReply(`❌ ${err.message}`);
  }
}

async function handleTest(interaction, guildId) {
  await interaction.deferReply({ ephemeral: true });

  const webhookId = interaction.options.getString("webhook_id");

  try {
    const result = await testWebhook(guildId, webhookId);

    const embed = new EmbedBuilder()
      .setTitle("🧪 Webhook Test")
      .setColor(result.success ? 0x57f287 : 0xed4245);

    if (result.success) {
      embed.setDescription("✅ Test webhook sent successfully!");
      embed.addFields(
        { name: "Status", value: "Success", inline: true }
      );
    } else {
      embed.setDescription("❌ Test webhook failed.");
      embed.addFields(
        { name: "Error", value: result.error || "Unknown error", inline: true }
      );
    }

    embed.setTimestamp();
    return interaction.editReply({ embeds: [embed] });
  } catch (err) {
    return interaction.editReply(`❌ ${err.message}`);
  }
}

async function handleLogs(interaction, guildId) {
  await interaction.deferReply({ ephemeral: true });

  const webhookId = interaction.options.getString("webhook_id");
  const limit = interaction.options.getInteger("limit") || 10;

  try {
    let logs;
    if (webhookId) {
      logs = getWebhookLogs(guildId, webhookId, limit);
    } else {
      // Get all logs for all webhooks
      const webhooks = getWebhooks(guildId);
      logs = [];
      webhooks.forEach(wh => {
        logs.push(...getWebhookLogs(guildId, wh.id, limit));
      });
      logs.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
      logs = logs.slice(0, limit);
    }

    if (logs.length === 0) {
      return interaction.editReply("📭 No webhook logs found.");
    }

    const embed = new EmbedBuilder()
      .setTitle("📋 Webhook Logs")
      .setColor(0x5865f2);

    logs.forEach(log => {
      const status = log.status === "success" ? "✅" : "❌";
      const details = log.details?.reason || log.details?.error || JSON.stringify(log.details);
      const timestamp = new Date(log.timestamp).toLocaleString();

      embed.addFields({
        name: `${status} ${timestamp}`,
        value: `ID: \`${log.webhookId.substring(0, 30)}\`\nDetails: ${details}`,
        inline: false
      });
    });

    embed.setFooter({ text: `Showing ${logs.length} log(s)` });
    return interaction.editReply({ embeds: [embed] });
  } catch (err) {
    return interaction.editReply(`❌ ${err.message}`);
  }
}

async function handleClearLogs(interaction, guildId) {
  await interaction.deferReply({ ephemeral: true });

  const webhookId = interaction.options.getString("webhook_id");

  try {
    const cleared = clearWebhookLogs(guildId, webhookId);

    const embed = new EmbedBuilder()
      .setTitle("🧹 Logs Cleared")
      .setColor(0x57f287)
      .addFields(
        { name: "Logs Cleared", value: `${cleared} log(s)`, inline: true },
        { name: "Scope", value: webhookId ? "Single webhook" : "All webhooks", inline: true }
      )
      .setTimestamp();

    return interaction.editReply({ embeds: [embed] });
  } catch (err) {
    return interaction.editReply(`❌ ${err.message}`);
  }
}

// Autocomplete for webhook IDs
export async function autocomplete(interaction) {
  const guildId = interaction.guildId;
  const focusedOption = interaction.options.getFocused(true);

  if (focusedOption.name === "webhook_id") {
    const webhooks = getWebhooks(guildId);
    const choices = webhooks.map(wh => ({
      name: `${wh.enabled ? "🟢" : "🔴"} ${wh.id} (${wh.events.join(", ")})`,
      value: wh.id
    })).filter(choice => choice.name.toLowerCase().includes(focusedOption.value.toLowerCase()));

    return interaction.respond(choices.slice(0, 25));
  }
}
