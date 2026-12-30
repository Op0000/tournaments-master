import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { getAnalyticsReport } from "../src/premium/analytics.js";
import { setPremiumPlan } from "../src/premium/premiumUtils.js";
import {
  data as analyticsCommand,
  execute as executeAnalytics,
  handleAnalyticsComponent,
} from "../src/commands/analytics.js";
import { saveAnalytics } from "../src/storage/analyticsStore.js";
import { recordEvent, getSummary } from "../src/utils/analytics.js";
import { generateAnalyticsChartPng } from "../src/utils/tournamentResultsImage.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function createGuildFixture(t) {
  const guildId = `analytics-test-${randomUUID()}`;
  const files = [
    path.join(root, "data", `${guildId}.json`),
    path.join(root, "data", "analytics", `${guildId}.json`),
  ];
  t.after(() => {
    for (const file of files) fs.rmSync(file, { force: true });
  });
  return guildId;
}

function dateOffset(days) {
  const date = new Date();
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCDate(date.getUTCDate() - days);
  return date.toISOString().slice(0, 10);
}

function findComponentByCustomId(component, customId) {
  if (component.custom_id === customId) return component;
  for (const child of component.components || []) {
    const match = findComponentByCustomId(child, customId);
    if (match) return match;
  }
  return null;
}

test("analytics events are not stored or reported for Free servers", t => {
  const guildId = createGuildFixture(t);
  assert.equal(recordEvent(guildId, "tournament_created"), false);
  assert.equal(fs.existsSync(path.join(root, "data", "analytics", `${guildId}.json`)), false);
  assert.equal(getAnalyticsReport(guildId, "7d").error, "Analytics not available on your plan");
});

test("Starter analytics count supported events and deduplicate daily users", t => {
  const guildId = createGuildFixture(t);
  setPremiumPlan(guildId, "starter");
  const today = dateOffset(0);
  saveAnalytics(guildId, {
    totals: {},
    daily: {
      [today]: { uniqueUserCount: 9, playersJoined: 0 },
    },
  });

  recordEvent(guildId, "tournament_created");
  recordEvent(guildId, "player_joined", { userId: "user-a" });
  recordEvent(guildId, "player_joined", { userId: "user-a" });
  recordEvent(guildId, "player_left", { userId: "user-a" });
  recordEvent(guildId, "tournament_started");
  recordEvent(guildId, "tournament_ended");
  recordEvent(guildId, "tournament_exported");
  recordEvent(guildId, "verification", { userId: "user-a" });
  recordEvent(guildId, "player_joined", { userId: "user-b" });
  recordEvent(guildId, "scrim_created");
  recordEvent(guildId, "scrim_started");
  recordEvent(guildId, "scrim_ended");
  recordEvent(guildId, "scrim_team_joined");
  recordEvent(guildId, "scrim_team_removed");

  const summary = getSummary(guildId);
  const todayRecord = summary.series.find(day => day.date === today);
  assert.equal(todayRecord.tournamentsCreated, 1);
  assert.equal(todayRecord.playersJoined, 3);
  assert.equal(todayRecord.playersLeft, 1);
  assert.equal(todayRecord.tournamentStarts, 1);
  assert.equal(todayRecord.tournamentEnds, 1);
  assert.equal(todayRecord.tournamentExports, 1);
  assert.equal(todayRecord.scrimsCreated, 1);
  assert.equal(todayRecord.scrimStarts, 1);
  assert.equal(todayRecord.scrimEnds, 1);
  assert.equal(todayRecord.scrimTeamsJoined, 1);
  assert.equal(todayRecord.scrimTeamsRemoved, 1);
  assert.equal(todayRecord.uniqueUsers, 2);

  const report = getAnalyticsReport(guildId, "24h");
  assert.equal(report.totals.playersJoined, 3);
  assert.equal(report.totals.tournamentExports, 1);
  assert.equal(report.totals.activeUsers, 2);
  assert.equal(report.series.length, 1);
});

test("report date windows include seven UTC dates and exclude the eighth", t => {
  const guildId = createGuildFixture(t);
  setPremiumPlan(guildId, "starter");
  saveAnalytics(guildId, {
    totals: {},
    daily: {
      [dateOffset(0)]: { tournamentsCreated: 1 },
      [dateOffset(6)]: { tournamentsCreated: 2 },
      [dateOffset(7)]: { tournamentsCreated: 100 },
    },
  });

  const report = getAnalyticsReport(guildId, "7d");
  assert.equal(report.series.length, 7);
  assert.equal(report.totals.tournamentsCreated, 3);
});

test("Elite All history includes older records and uses unlimited retention", t => {
  const guildId = createGuildFixture(t);
  setPremiumPlan(guildId, "elite");
  const olderDate = dateOffset(50);
  saveAnalytics(guildId, {
    totals: {},
    daily: {
      [olderDate]: { tournamentsCreated: 4 },
    },
  });

  const summary = getSummary(guildId);
  const report = getAnalyticsReport(guildId, "all");
  assert.equal(summary.retentionDays, null);
  assert.equal(summary.series.find(day => day.date === olderDate).tournamentsCreated, 4);
  assert.equal(report.totals.tournamentsCreated, 4);
});

test("analytics chart renderer produces a PNG", () => {
  const image = generateAnalyticsChartPng("Tournament analytics", "Created", [
    { label: "06-01", value: 3 },
    { label: "06-02", value: 0 },
  ]);
  assert.equal(image.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
});

test("analytics command builds V2 controls and preserves selected metric/timeframe", async t => {
  const guildId = createGuildFixture(t);
  setPremiumPlan(guildId, "pro");
  recordEvent(guildId, "scrim_started");
  assert.equal(analyticsCommand.toJSON().name, "analytics");
  let initialPayload;
  await executeAnalytics({
    guildId,
    inGuild: () => true,
    member: { permissions: { has: () => true } },
    reply: async payload => { initialPayload = payload; },
  });
  assert.ok(initialPayload.flags & (1 << 15));
  assert.ok(initialPayload.flags & (1 << 6));
  assert.match(JSON.stringify(initialPayload.components[0].toJSON()), /analytics:metric:tournamentsCreated:7d/);

  const interaction = {
    customId: "analytics:period:30d:scrimStarts",
    guildId,
    member: { permissions: { has: () => true } },
    isButton: () => true,
    isStringSelectMenu: () => false,
    update: async payload => { interaction.updatedPayload = payload; },
  };
  await handleAnalyticsComponent(interaction);
  const updatedComponents = JSON.stringify(interaction.updatedPayload.components[0].toJSON());
  assert.match(updatedComponents, /Scrims started/);
  assert.match(updatedComponents, /30 days/);

  const selectorInteraction = {
    customId: "analytics:metric:scrimStarts:30d",
    guildId,
    member: { permissions: { has: () => true } },
    values: ["verifications"],
    isButton: () => false,
    isStringSelectMenu: () => true,
    update: async payload => { selectorInteraction.updatedPayload = payload; },
  };
  await handleAnalyticsComponent(selectorInteraction);
  const selectedComponents = JSON.stringify(selectorInteraction.updatedPayload.components[0].toJSON());
  assert.match(selectedComponents, /Verifications/);
  assert.match(selectedComponents, /30 days/);
});

test("Starter analytics controls hide detailed metrics and cap long periods", async t => {
  const guildId = createGuildFixture(t);
  setPremiumPlan(guildId, "starter");
  let payload;
  await executeAnalytics({
    guildId,
    inGuild: () => true,
    member: { permissions: { has: () => true } },
    reply: async value => { payload = value; },
  });
  const serialized = payload.components[0].toJSON();
  assert.doesNotMatch(JSON.stringify(serialized), /Daily unique users/);
  const ninetyDayButton = findComponentByCustomId(serialized, "analytics:period:90d:tournamentsCreated");
  assert.equal(ninetyDayButton.disabled, true);
  assert.equal(findComponentByCustomId(serialized, "analytics:period:all:tournamentsCreated").disabled, false);
});
