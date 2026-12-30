import {
  ActionRowBuilder,
  AttachmentBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  MediaGalleryBuilder,
  MediaGalleryItemBuilder,
  MessageFlags,
  PermissionFlagsBits,
  SeparatorBuilder,
  SlashCommandBuilder,
  StringSelectMenuBuilder,
  TextDisplayBuilder,
} from "discord.js";
import { getAnalyticsReport } from "../premium/analytics.js";
import { getEffectiveConfig, getPremiumStatus, hasFeature } from "../premium/premiumUtils.js";
import { generateAnalyticsChartPng } from "../utils/tournamentResultsImage.js";

const COMPONENT_PREFIX = "analytics:";
const CHART_FILENAME = "analytics-chart.png";
const METRICS = [
  { key: "tournamentsCreated", label: "Tournaments created", category: "Tournament" },
  { key: "playersJoined", label: "Players joined", category: "Tournament" },
  { key: "playersLeft", label: "Players left", category: "Tournament" },
  { key: "tournamentStarts", label: "Tournaments started", category: "Tournament" },
  { key: "tournamentEnds", label: "Tournaments ended", category: "Tournament" },
  { key: "tournamentExports", label: "Tournament exports", category: "Tournament" },
  { key: "verifications", label: "Verifications", category: "Community" },
  { key: "scrimsCreated", label: "Scrims created", category: "Scrim" },
  { key: "scrimStarts", label: "Scrims started", category: "Scrim" },
  { key: "scrimEnds", label: "Scrims ended", category: "Scrim" },
  { key: "scrimTeamsJoined", label: "Scrim teams joined", category: "Scrim" },
  { key: "scrimTeamsRemoved", label: "Scrim teams removed", category: "Scrim" },
  { key: "uniqueUsers", label: "Daily unique users", category: "Detailed", feature: "detailedAnalytics" },
];
const PERIODS = [
  { value: "24h", label: "Today" },
  { value: "7d", label: "7 days", days: 7 },
  { value: "30d", label: "30 days", days: 30 },
  { value: "90d", label: "90 days", days: 90 },
  { value: "all", label: "All retained" },
];

export const data = new SlashCommandBuilder()
  .setName("analytics")
  .setDescription("View interactive visual analytics for this server")
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
  .setDMPermission(false);

function isAuthorized(interaction) {
  return Boolean(interaction.member?.permissions?.has(PermissionFlagsBits.ManageGuild));
}

function getAvailableMetrics(guildId) {
  return METRICS.filter(metric => !metric.feature || hasFeature(guildId, metric.feature));
}

function makeGraphSeries(series, metricKey) {
  const points = series.map(day => ({
    date: day.date,
    value: Number(day[metricKey]) || 0,
  }));
  const groupSize = Math.max(1, Math.ceil(points.length / 36));
  const grouped = [];
  for (let index = 0; index < points.length; index += groupSize) {
    const group = points.slice(index, index + groupSize);
    grouped.push({
      label: group[0].date.slice(5),
      value: group.reduce((sum, point) => sum + point.value, 0),
    });
  }
  return grouped;
}

function buildAnalyticsPanel(guildId, metricKey, period) {
  const availableMetrics = getAvailableMetrics(guildId);
  const metric = availableMetrics.find(item => item.key === metricKey) || availableMetrics[0];
  const report = getAnalyticsReport(guildId, period);
  if (report.error || !Array.isArray(report.series)) {
    const container = new ContainerBuilder()
      .setAccentColor(0xed4245)
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(
        "## ⚠️ Analytics unavailable\n" +
        "The time-series history could not be loaded. Check the bot's analytics storage configuration and try again."
      ));
    return {
      components: [container],
      flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2,
    };
  }
  const status = getPremiumStatus(guildId);
  const config = getEffectiveConfig(status);
  const retentionDays = config?.limits?.analyticsHistoryDays ?? null;
  const retentionLabel = retentionDays === null ? "unlimited" : `${retentionDays} days`;
  const periodLabel = PERIODS.find(item => item.value === period)?.label || "7 days";
  const value = report.totals?.[metric.key] || 0;
  const points = makeGraphSeries(report.series || [], metric.key);
  const image = generateAnalyticsChartPng(
    `${metric.category} analytics`,
    `${metric.label} - ${periodLabel} - ${retentionLabel} retained`,
    points,
  );
  const filename = CHART_FILENAME;

  const metricSelect = new StringSelectMenuBuilder()
    .setCustomId(`${COMPONENT_PREFIX}metric:${metric.key}:${period}`)
    .setPlaceholder("Choose an analytics metric")
    .addOptions(...availableMetrics.map(item => ({
      label: item.label,
      value: item.key,
      description: `${item.category} activity`,
      default: item.key === metric.key,
    })));

  const container = new ContainerBuilder()
    .setAccentColor(0x5865f2)
    .addTextDisplayComponents(new TextDisplayBuilder().setContent(
      `## 📊 Server Analytics\n` +
      `**${metric.label}:** ${value.toLocaleString()}\n` +
      `**Range:** ${periodLabel} · **History available:** ${retentionLabel} · **Plan:** ${status.isActive ? status.config.displayName : "Free"}\n` +
      (report.series?.length ? "The chart groups older dates when needed; totals include the full selected range." : "No recorded activity yet.")
    ))
    .addActionRowComponents(new ActionRowBuilder().addComponents(metricSelect))
    .addSeparatorComponents(new SeparatorBuilder())
    .addMediaGalleryComponents(new MediaGalleryBuilder().addItems(
      new MediaGalleryItemBuilder()
        .setURL(`attachment://${filename}`)
        .setDescription(`${metric.label}, ${periodLabel}: ${value} total`),
    ))
    .addSeparatorComponents(new SeparatorBuilder());

  const periodRow = new ActionRowBuilder().addComponents(...PERIODS.map(option => {
    const unavailable = option.days && retentionDays !== null && retentionDays < option.days;
    return new ButtonBuilder()
      .setCustomId(`${COMPONENT_PREFIX}period:${option.value}:${metric.key}`)
      .setLabel(option.label)
      .setStyle(option.value === period ? ButtonStyle.Primary : ButtonStyle.Secondary)
      .setDisabled(Boolean(unavailable));
  }));
  container.addActionRowComponents(periodRow);

  return {
    components: [container],
    files: [new AttachmentBuilder(image, { name: filename })],
    flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2,
    allowedMentions: { parse: [] },
  };
}

function buildLockedPanel() {
  const container = new ContainerBuilder()
    .setAccentColor(0xfaa61a)
    .addTextDisplayComponents(new TextDisplayBuilder().setContent(
      "## 📊 Analytics is a Starter+ feature\n" +
      "Upgrade this server to Starter, Pro, or Elite to unlock activity charts and selectable reporting periods."
    ));
  return {
    components: [container],
    flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2,
  };
}

export async function execute(interaction) {
  if (!interaction.inGuild()) {
    return interaction.reply({ content: "Use `/analytics` in a server.", ephemeral: true });
  }
  if (!isAuthorized(interaction)) {
    return interaction.reply({ content: "❌ You need `Manage Server` permission to view server analytics.", ephemeral: true });
  }
  if (!hasFeature(interaction.guildId, "basicAnalytics")) {
    return interaction.reply(buildLockedPanel());
  }
  return interaction.reply(buildAnalyticsPanel(interaction.guildId, "tournamentsCreated", "7d"));
}

export async function handleAnalyticsComponent(interaction) {
  if (!interaction.customId?.startsWith(COMPONENT_PREFIX)) return false;
  if (!isAuthorized(interaction)) {
    await interaction.reply({ content: "❌ You need `Manage Server` permission to view server analytics.", ephemeral: true });
    return true;
  }
  if (!hasFeature(interaction.guildId, "basicAnalytics")) {
    await interaction.reply(buildLockedPanel());
    return true;
  }

  let metricKey = "tournamentsCreated";
  let period = "7d";
  if (interaction.isStringSelectMenu() && interaction.customId.startsWith(`${COMPONENT_PREFIX}metric:`)) {
    const [, , currentMetric, currentPeriod] = interaction.customId.split(":");
    metricKey = interaction.values?.[0] || metricKey;
    period = currentPeriod || period;
  } else if (interaction.isButton() && interaction.customId.startsWith(`${COMPONENT_PREFIX}period:`)) {
    const [, , selectedPeriod, currentMetric] = interaction.customId.split(":");
    period = selectedPeriod || period;
    metricKey = currentMetric || metricKey;
  } else {
    await interaction.reply({ content: "❌ This analytics control is no longer available. Run `/analytics` again.", ephemeral: true });
    return true;
  }

  if (!PERIODS.some(item => item.value === period)) period = "7d";
  if (!getAvailableMetrics(interaction.guildId).some(item => item.key === metricKey)) {
    metricKey = "tournamentsCreated";
  }
  await interaction.update(buildAnalyticsPanel(interaction.guildId, metricKey, period));
  return true;
}
