/**
 * EXAMPLE: Premium Feature Gates Integration
 * 
 * This file shows how to integrate premium feature gates into existing commands.
 * Copy the patterns from here into your actual command files.
 */

import {
  checkFeatureGate,
  checkLimitGate,
  checkAutomationGate,
  checkLimitWithSoftFail,
  createLimitExceededEmbed,
  logFeatureUse
} from "../premium/featureGates.js";
import {
  hasFeature,
  incrementUsage,
  logPremiumEvent,
  getPremiumStatus
} from "../premium/premiumUtils.js";
import { logAnalyticsEvent } from "../premium/analytics.js";

/**
 * EXAMPLE 1: Feature Gate on Tournament Creation
 * 
 * Pattern: Check hard limit before allowing action
 */
export async function exampleTournamentCreation(interaction, guildId, tournamentData) {
  // === PREMIUM CHECK 1: Max Tournaments Limit ===
  const limitCheck = checkLimitGate(guildId, "maxTournaments");
  if (!limitCheck.allowed) {
    logFeatureUse(guildId, "maxTournaments", "blocked", { action: "create_tournament" });
    const embed = createLimitExceededEmbed(
      "maxTournaments",
      getPremiumStatus(guildId).config.limits.maxTournaments,
      getPremiumStatus(guildId).config
    );
    return interaction.reply({ embeds: [embed] });
  }

  // === PREMIUM CHECK 2: Player Limit (Soft) ===
  const playerLimitCheck = checkLimitWithSoftFail(
    guildId,
    "maxPlayersPerTournament",
    tournamentData.maxSlots
  );
  if (playerLimitCheck.warning) {
    // Warning sent as follow-up after success
  }

  // Create the tournament (your existing logic)
  const tournament = {
    id: Date.now().toString(),
    name: tournamentData.name,
    maxSlots: tournamentData.maxSlots,
    players: [],
    createdAt: new Date().toISOString()
  };

  // === USAGE TRACKING ===
  incrementUsage(guildId, "tournamentsCreated", 1);

  // === ANALYTICS LOGGING ===
  logAnalyticsEvent(guildId, "tournament_created", {
    tournamentId: tournament.id,
    maxSlots: tournament.maxSlots,
    createdBy: interaction.user.id
  });

  logFeatureUse(guildId, "tournament_creation", "allowed", {
    tournaments: limitCheck.remaining
  });

  // Send success reply
  await interaction.reply(`✅ Tournament "${tournament.name}" created!`);

  // Send soft limit warning if needed
  if (playerLimitCheck.warning) {
    await interaction.followUp(playerLimitCheck.warning);
  }

  return tournament;
}

/**
 * EXAMPLE 2: Feature Gate on Analytics
 * 
 * Pattern: Block feature if plan doesn't support it
 */
export async function exampleAnalyticsCommand(interaction, guildId) {
  // === PREMIUM CHECK: Analytics Feature ===
  const featureGate = checkFeatureGate(guildId, "basicAnalytics");
  if (!featureGate.allowed) {
    logFeatureUse(guildId, "basicAnalytics", "blocked", { action: "view_analytics" });
    return interaction.reply({
      content: featureGate.message,
      ephemeral: true
    });
  }

  // Feature is allowed - show analytics
  logFeatureUse(guildId, "basicAnalytics", "allowed");

  // Get analytics data (your logic here)
  const analytics = {
    totalTournaments: 5,
    totalPlayers: 120,
    averagePlayerCount: 24
  };

  return interaction.reply(`📊 Analytics:\n\`\`\`\n${JSON.stringify(analytics, null, 2)}\n\`\`\``);
}

/**
 * EXAMPLE 3: Automation Feature Gate
 * 
 * Pattern: Check if automation feature is available
 */
export async function exampleAutoScheduling(interaction, guildId, tournamentData) {
  // === PREMIUM CHECK: Auto Scheduling ===
  const automationGate = checkAutomationGate(guildId, "autoStartTournaments");
  if (!automationGate.allowed) {
    logFeatureUse(guildId, "autoStartTournaments", "blocked");
    return interaction.reply({
      content: automationGate.message,
      ephemeral: true
    });
  }

  // === USAGE TRACKING ===
  incrementUsage(guildId, "scheduledCount", 1);

  // === ANALYTICS ===
  logAnalyticsEvent(guildId, "scheduled_tournament_created", {
    tournamentId: tournamentData.id,
    startTime: tournamentData.startTime
  });

  logFeatureUse(guildId, "autoStartTournaments", "allowed");

  return interaction.reply("✅ Tournament scheduled with auto-start enabled!");
}

/**
 * EXAMPLE 4: Custom Branding
 * 
 * Pattern: Use premium customization data
 */
export async function exampleCustomBranding(interaction, guildId) {
  const status = getPremiumStatus(guildId);

  // === PREMIUM CHECK: Custom Branding ===
  if (!status.config.features.bannersAndLogos) {
    return interaction.reply(
      "❌ Custom branding requires a Pro or Elite plan. Upgrade with `/premium upgrade`"
    );
  }

  logFeatureUse(guildId, "bannersAndLogos", "allowed");

  // Show branding options (your logic)
  return interaction.reply(
    "🎨 Custom branding options available on your Pro plan!"
  );
}

/**
 * EXAMPLE 5: Tiered Feature - Different Behavior by Plan
 * 
 * Pattern: Feature works on all plans but differently per tier
 */
export async function exampleTieredAnalyticsExport(interaction, guildId) {
  const status = getPremiumStatus(guildId);

  let exportCapability = "JSON";
  let retentionDays = 7;

  if (status.plan === "starter") {
    exportCapability = "CSV (90-day history)";
    retentionDays = 90;
  } else if (status.plan === "pro") {
    exportCapability = "CSV, JSON (1-year history)";
    retentionDays = 365;
  } else if (status.plan === "elite") {
    exportCapability = "CSV, JSON, API (unlimited history)";
    retentionDays = null;
  }

  logAnalyticsEvent(guildId, "export_initiated", {
    plan: status.plan,
    exportType: exportCapability
  });

  return interaction.reply(
    `📥 Export available as: **${exportCapability}**\nData retention: ${retentionDays ? retentionDays + " days" : "Unlimited"}`
  );
}

/**
 * EXAMPLE 6: Multiple Limits in One Action
 * 
 * Pattern: Check multiple limits for a single feature
 */
export async function exampleAdvancedTournamentSetup(
  interaction,
  guildId,
  tournamentData
) {
  const guildStatus = getPremiumStatus(guildId);

  // Check tournament count limit
  const tournamentsCheck = checkLimitGate(guildId, "maxTournaments");
  if (!tournamentsCheck.allowed) {
    return interaction.reply({
      content: "❌ Maximum tournaments reached",
      ephemeral: true
    });
  }

  // Check player count limit (soft)
  const playersCheck = checkLimitWithSoftFail(
    guildId,
    "maxPlayersPerTournament",
    tournamentData.maxSlots
  );

  // Check groups limit (soft)
  const groupsCheck = checkLimitWithSoftFail(
    guildId,
    "maxTournamentGroups",
    tournamentData.groups
  );

  // Check rules limit (soft)
  const rulesCheck = checkLimitWithSoftFail(
    guildId,
    "maxTournamentRules",
    tournamentData.rules?.length || 0
  );

  // Collect all warnings
  const warnings = [
    playersCheck.warning,
    groupsCheck.warning,
    rulesCheck.warning
  ].filter(Boolean);

  // Create tournament (hard limits passed)
  const tournament = { id: Date.now(), ...tournamentData };

  incrementUsage(guildId, "tournamentsCreated");

  logAnalyticsEvent(guildId, "advanced_tournament_created", {
    tournamentId: tournament.id,
    groups: tournamentData.groups,
    rulesCount: tournamentData.rules?.length
  });

  // Reply with success and warnings
  let replyContent = `✅ Tournament created: **${tournament.name}**`;
  if (warnings.length > 0) {
    replyContent += `\n\n${warnings.join("\n")}`;
  }

  return interaction.reply(replyContent);
}

/**
 * EXAMPLE 7: Premium Event Logging
 * 
 * Pattern: Log important premium events for audit trail
 */
export async function examplePremiumEventTracking(interaction, guildId, action) {
  const status = getPremiumStatus(guildId);

  logPremiumEvent(guildId, "USER_ACTION", {
    action,
    userId: interaction.user.id,
    timestamp: new Date().toISOString(),
    plan: status.plan
  });

  logAnalyticsEvent(guildId, `premium_${action}`, {
    userId: interaction.user.id
  });

  return interaction.reply("Action logged");
}

/**
 * EXAMPLE 8: Support Tier Messaging
 * 
 * Pattern: Different support messaging based on plan
 */
export async function exampleSupportMessage(interaction, guildId) {
  const status = getPremiumStatus(guildId);
  const supportTier = status.config.support;

  let supportMessage = "";

  if (supportTier.priority) {
    supportMessage = `⚡ You have **priority support** (${supportTier.responseTime}h response time)\nEmail: support@tournaments-master.bot`;
  } else if (supportTier.email) {
    supportMessage = `📧 Email support available (${supportTier.responseTime}h response)\nEmail: support@tournaments-master.bot`;
  } else {
    supportMessage = `📚 Community support and documentation\nDocs: https://docs.tournaments-master.bot`;
  }

  return interaction.reply(supportMessage);
}

export default {
  exampleTournamentCreation,
  exampleAnalyticsCommand,
  exampleAutoScheduling,
  exampleCustomBranding,
  exampleTieredAnalyticsExport,
  exampleAdvancedTournamentSetup,
  examplePremiumEventTracking,
  exampleSupportMessage
};
