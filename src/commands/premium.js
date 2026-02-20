/**
 * Premium Command
 * Manage server premium plans, billing, and features
 */

import { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, StringSelectMenuBuilder, PermissionFlagsBits } from "discord.js";
import {
  getPremiumStatus,
  setPremiumPlan,
  hasFeature,
  checkLimit,
  getRemainingQuota,
  getEmbedColor,
  logPremiumEvent
} from "../premium/premiumUtils.js";
import { PLANS, PLAN_CONFIG, getAllPlans } from "../premium/plans.js";

export const data = new SlashCommandBuilder()
  .setName("premium")
  .setDescription("Manage your server's premium plan and features")
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
  .addSubcommand(sub =>
    sub
      .setName("status")
      .setDescription("Check your server's current premium status")
  )
  .addSubcommand(sub =>
    sub
      .setName("plans")
      .setDescription("View all available premium plans")
  )
  .addSubcommand(sub =>
    sub
      .setName("upgrade")
      .setDescription("Upgrade to a premium plan")
      .addStringOption(opt =>
        opt
          .setName("plan")
          .setDescription("Plan to upgrade to")
          .setRequired(true)
          .addChoices(
            { name: "Starter - ₹100/mo", value: "starter" },
            { name: "Pro - ₹199/mo", value: "pro" },
            { name: "Elite - ₹299/mo", value: "elite" }
          )
      )
  )
  .addSubcommand(sub =>
    sub
      .setName("downgrade")
      .setDescription("Downgrade to free plan")
  )
  .addSubcommand(sub =>
    sub
      .setName("features")
      .setDescription("View premium features available on your plan")
  )
  .addSubcommand(sub =>
    sub
      .setName("limits")
      .setDescription("Check your server's usage limits and remaining quota")
  )
  .addSubcommand(sub =>
    sub
      .setName("view")
      .setDescription("View your current plan details and usage")
  )
  .addSubcommand(sub =>
    sub
      .setName("list")
      .setDescription("View all available premium plans and pricing")
  );

export async function execute(interaction) {
  const guildId = interaction.guildId;
  const subcommand = interaction.options.getSubcommand();

  try {
    switch (subcommand) {
      case "status":
        return handleStatus(interaction, guildId);
      case "plans":
        return handlePlans(interaction, guildId);
      case "upgrade":
        return handleUpgrade(interaction, guildId);
      case "downgrade":
        return handleDowngrade(interaction, guildId);
      case "features":
        return handleFeatures(interaction, guildId);
      case "limits":
        return handleLimits(interaction, guildId);
      case "view":
        return handleView(interaction, guildId);
      case "list":
        return handleList(interaction, guildId);
      default:
        return interaction.reply({ content: "Unknown subcommand.", ephemeral: true });
    }
  } catch (err) {
    console.error("Premium command error:", err);
    return interaction.reply({ content: "❌ An error occurred.", ephemeral: true });
  }
}

async function handleStatus(interaction, guildId) {
  const status = getPremiumStatus(guildId);

  const embed = new EmbedBuilder()
    .setColor(status.config.color)
    .setTitle(`${status.config.displayName}`)
    .setDescription(status.config.description)
    .addFields(
      {
        name: "Status",
        value: status.isActive ? "✅ Active" : "⏰ Expired / Free Tier",
        inline: true
      },
      {
        name: "Plan Started",
        value: status.since ? new Date(status.since).toLocaleDateString() : "N/A",
        inline: true
      },
      {
        name: "Expires",
        value: status.expiresAt ? new Date(status.expiresAt).toLocaleDateString() : "No expiration",
        inline: true
      },
      {
        name: "Billing Cycle",
        value: status.billingCycle === "monthly" ? "📅 Monthly" : "📅 Weekly",
        inline: true
      }
    );

  if (status.daysRemaining && status.daysRemaining > 0) {
    embed.addFields({
      name: "Days Remaining",
      value: `${status.daysRemaining} days`,
      inline: true
    });
  }

  if (!status.isActive && status.plan !== "free") {
    embed.addFields({
      name: "Action Required",
      value: "Your premium plan has expired. Use `/premium upgrade` to renew.",
      inline: false
    });
  }

  return interaction.reply({ embeds: [embed], ephemeral: true });
}

async function handlePlans(interaction, guildId) {
  const plans = getAllPlans();
  const currentStatus = getPremiumStatus(guildId);

  const embeds = plans.map(planType => {
    const config = PLAN_CONFIG[planType];
    const isCurrent = currentStatus.plan === planType;

    const embed = new EmbedBuilder()
      .setColor(config.color)
      .setTitle(`${config.displayName}${isCurrent ? " (Current)" : ""}`)
      .setDescription(config.description)
      .addFields(
        {
          name: "Pricing",
          value: `💵 **${config.monthlyPrice === 0 ? "Free" : `₹${config.monthlyPrice}/mo`}** (${config.weeklyPrice === 0 ? "Free" : `₹${config.weeklyPrice}/week`})`,
          inline: false
        },
        {
          name: "Tournament Limits",
          value: `Max Tournaments: ${config.limits.maxTournaments === 999 ? "Unlimited" : config.limits.maxTournaments}\nMax Players: ${config.limits.maxPlayersPerTournament === 10000 ? "Unlimited" : config.limits.maxPlayersPerTournament}`,
          inline: true
        },
        {
          name: "Storage",
          value: `${config.limits.storageGB}GB available`,
          inline: true
        },
        {
          name: "Key Features",
          value: getFeaturesList(config),
          inline: false
        }
      );

    if (planType !== "free") {
      embed.addFields({
        name: "Support Response Time",
        value: config.support.priority ? `⚡ ${config.support.responseTime}h priority` : "📧 Community & docs",
        inline: true
      });
    }

    return embed;
  });

  return interaction.reply({ embeds, ephemeral: true });
}

export async function handleUpgrade(interaction, guildId) {
  const planType = interaction.options.getString("plan");
  const currentStatus = getPremiumStatus(guildId);

  if (currentStatus.plan === planType) {
    return interaction.reply({
      content: `Your server is already on the ${currentStatus.config.name} plan.`,
      ephemeral: true
    });
  }

  // Set trial period (7 days) or real billing would happen here
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + 7); // 7-day trial

  try {
    setPremiumPlan(guildId, planType, {
      expiresAt: expiresAt.toISOString(),
      billingCycle: "monthly"
    });

    logPremiumEvent(guildId, "UPGRADE", {
      from: currentStatus.plan,
      to: planType,
      trial: true
    });

    const newStatus = getPremiumStatus(guildId);
    const embed = new EmbedBuilder()
      .setColor(0x57f287) // Green
      .setTitle("✅ Premium Plan Activated!")
      .setDescription(`Your server has been upgraded to **${newStatus.config.name}**`)
      .addFields(
        {
          name: "Plan",
          value: newStatus.config.displayName,
          inline: true
        },
        {
          name: "Trial Period",
          value: "7 days free",
          inline: true
        },
        {
          name: "After Trial",
          value: `$${newStatus.config.monthlyPrice}/month (auto-renews)`,
          inline: true
        },
        {
          name: "New Limits",
          value: `Tournaments: ${newStatus.config.limits.maxTournaments === 999 ? "Unlimited" : newStatus.config.limits.maxTournaments}\nPlayers: ${newStatus.config.limits.maxPlayersPerTournament === 10000 ? "Unlimited" : newStatus.config.limits.maxPlayersPerTournament}`,
          inline: false
        },
        {
          name: "💡 Tip",
          value: "Use `/premium features` to see what's now available!",
          inline: false
        }
      );

    return interaction.reply({ embeds: [embed], ephemeral: true });
  } catch (err) {
    console.error("Upgrade error:", err);
    return interaction.reply({ content: "❌ Failed to upgrade plan.", ephemeral: true });
  }
}

export async function handleDowngrade(interaction, guildId) {
  const currentStatus = getPremiumStatus(guildId);

  if (currentStatus.plan === "free") {
    return interaction.reply({
      content: "Your server is already on the free plan.",
      ephemeral: true
    });
  }

  try {
    setPremiumPlan(guildId, "free", { since: null, expiresAt: null });

    logPremiumEvent(guildId, "DOWNGRADE", {
      from: currentStatus.plan,
      to: "free"
    });

    const embed = new EmbedBuilder()
      .setColor(0xed4245) // Red
      .setTitle("Downgraded to Free Plan")
      .setDescription("Your server is now on the free plan.")
      .addFields({
        name: "Free Plan Includes",
        value: "✅ Basic tournaments\n✅ Points tracking\n✅ Leaderboards\n✅ Role assignment\n\n❌ Limited to 3 tournaments max\n❌ No analytics\n❌ No custom branding",
        inline: false
      });

    return interaction.reply({ embeds: [embed], ephemeral: true });
  } catch (err) {
    console.error("Downgrade error:", err);
    return interaction.reply({ content: "❌ Failed to downgrade plan.", ephemeral: true });
  }
}

async function handleFeatures(interaction, guildId) {
  const status = getPremiumStatus(guildId);
  const config = status.config || {};

  // Map of feature keys to user-friendly labels and where to read them
  const categories = [
    {
      name: "Core Features",
      items: [
        { key: "basicTournaments", label: "Basic Tournaments" },
        { key: "pointsTracking", label: "Points & Scoring" },
        { key: "basicLeaderboard", label: "Leaderboards" },
        { key: "roleAssignment", label: "Role Assignment" },
        { key: "channelCreation", label: "Auto Channel Creation" },
        { key: "verificationSystem", label: "Verification System" }
      ]
    },
    {
      name: "Branding & Customization",
      items: [
        { key: "defaultBranding", label: "Default Branding" },
        { key: "customEmbedColor", label: "Custom Embed Color" },
        { key: "customBranding", label: "Custom Branding (name, bio, avatar, banner, footer)" }
      ]
    },
    {
      name: "Automation",
      items: [
        { key: "autoRegistrationClose", label: "Auto Registration Close" },
        { key: "autoStartTournaments", label: "Auto Start (scheduled & triggers)" },
        { key: "autoEndTournaments", label: "Auto End (duration/finish)" },
        { key: "autoAnnouncements", label: "Auto Announcements" },
        { key: "autoRoleManagement", label: "Auto Role Management" },
        { key: "fullAutomation", label: "Full Lifecycle Automation" },
        { key: "customNotifications", label: "Custom Notifications / Webhooks" }
      ]
    },
    {
      name: "Analytics & Data",
      items: [
        { key: "basicAnalytics", label: "Basic Analytics" },
        { key: "detailedAnalytics", label: "Detailed Analytics" },
        { key: "csvExport", label: "CSV Export" },
        { key: "dashboardAccess", label: "Dashboard Access" },
        { key: "advancedDashboard", label: "Advanced Dashboard Controls" },
        { key: "publicListings", label: "Public Tournament Listings" }
      ]
    },
    {
      name: "Support & Integrations",
      items: [
        { key: "prioritySupport", label: "Priority Support" },
        { key: "email", label: "Email Support" }
      ]
    }
  ];

  const embed = new EmbedBuilder()
    .setColor(status.config.color)
    .setTitle(`${status.config.displayName} - Features`)
    .setDescription(`Available on your **${status.config.name}** plan`);

  for (const cat of categories) {
    const lines = cat.items.map(item => {
      // Read feature from features block first, then automation block, then support block
      const hasFeatureFlag = (config.features && config.features[item.key]) !== undefined
        ? config.features[item.key]
        : (config.automation && config.automation[item.key]) !== undefined
          ? config.automation[item.key]
          : (config.support && config.support[item.key]) !== undefined
            ? config.support[item.key]
            : false;

      return `${hasFeatureFlag ? "✅" : "❌"} ${item.label}`;
    });

    embed.addFields({ name: cat.name, value: lines.join("\n"), inline: true });
  }

  return interaction.reply({ embeds: [embed], ephemeral: true });
}

async function handleLimits(interaction, guildId) {
  const status = getPremiumStatus(guildId);
  const config = status.config;

  const limitNames = Object.keys(config.limits);
  
  const embed = new EmbedBuilder()
    .setColor(status.config.color)
    .setTitle(`${status.config.displayName} - Limits & Usage`)
    .setDescription(`Current usage and limits for your server`);

  const limitDisplay = limitNames
    .map(name => {
      // Calculate usage inside the loop for accuracy
      const check = checkLimit(guildId, name);
      const statusIcon =
        check.allowed && !check.isWarning
          ? "✅"
          : check.isWarning
            ? "⚠️"
            : "❌";

      const displayName = name
        .replace(/^max/, "")
        .replace(/([A-Z])/g, " $1")
        .trim();

      if (check.limit === null || check.limit === 999) {
        return `${statusIcon} **${displayName}**: Unlimited`;
      }

      return `${statusIcon} **${displayName}**: ${check.usage}/${check.limit}`;
    })
    .join("\n");

  embed.addFields({
    name: "Usage Overview",
    value: limitDisplay || "No limits configured",
    inline: false
  });

  if (status.isPremium) {
    embed.addFields({
      name: "Storage",
      value: `${config.limits.storageGB}GB available`,
      inline: true
    });

    embed.addFields({
      name: "Analytics Retention",
      value: config.limits.analyticsHistoryDays === null ? "Unlimited" : `${config.limits.analyticsHistoryDays} days`,
      inline: true
    });
  }

  return interaction.reply({ embeds: [embed], ephemeral: true });
}

/**
 * Get features list for a plan
 */
function getFeaturesList(config) {
  const featuresArray = [];

  if (config.features.basicAnalytics) featuresArray.push("📊 Analytics");
  if (config.features.webhookIntegrations) featuresArray.push("🔗 Webhooks");
  if (config.features.customBranding) featuresArray.push("🎨 Custom Branding");
  if (config.features.apiAccess) featuresArray.push("📡 API Access");
  if (config.features.prioritySupport) featuresArray.push("⚡ Priority Support");
  if (config.features.autoRoleAssignment) featuresArray.push("🤖 Auto Role Assignment");
  if (config.features.scheduledTournaments) featuresArray.push("⏱️ Scheduled Tournaments");

  if (featuresArray.length === 0) {
    return "All basic tournament features";
  }

  return featuresArray.slice(0, 5).join(" • ");
}

/**
 * Enhanced /premium view - Show current plan details with full info
 */
async function handleView(interaction, guildId) {
  const status = getPremiumStatus(guildId);
  const config = status.config;

  const embed = new EmbedBuilder()
    .setColor(config.color)
    .setTitle(`📊 ${config.displayName} - Plan Overview`)
    .setDescription(config.description)
    .addFields(
      {
        name: "Current Status",
        value: status.isActive ? `✅ Active - Expires ${new Date(status.expiresAt).toLocaleDateString()}` : "⏰ Expired / Free Tier",
        inline: false
      },
      {
        name: "Tournaments Limit",
        value: `${status.currentTournaments}/${config.limits.tournaments} tournaments`,
        inline: true
      },
      {
        name: "Players Limit",
        value: `${status.currentPlayers}/${config.limits.maxPlayers} players`,
        inline: true
      },
      {
        name: "Storage",
        value: `${config.limits.storageGB}GB available`,
        inline: true
      },
      {
        name: "Analytics Retention",
        value: config.limits.analyticsHistoryDays === null ? "Unlimited" : `${config.limits.analyticsHistoryDays} days`,
        inline: true
      },
      {
        name: "Key Features",
        value: getFeaturesList(config) || "All basic features",
        inline: false
      }
    );

  if (!status.isActive && status.plan !== "free") {
    embed.addFields({
      name: "Action Required",
      value: "Your premium plan has expired. Use `/premium upgrade` to renew.",
      inline: false
    });
  }

  embed.setFooter({ text: "💡 Tip: Use /premium list to compare all plans" });

  return interaction.reply({ embeds: [embed], ephemeral: true });
}

/**
 * Enhanced /premium list - Show all plans with comparison
 */
async function handleList(interaction, guildId) {
  const currentStatus = getPremiumStatus(guildId);
  const plans = getAllPlans();

  const embeds = plans.map(planType => {
    const config = PLAN_CONFIG[planType];
    const isCurrent = currentStatus.plan === planType;

    return new EmbedBuilder()
      .setColor(config.color)
      .setTitle(`${config.displayName}${isCurrent ? " (Current)" : ""} ${config.displayName === "Elite" ? "👑" : ""}`)
      .setDescription(config.description)
      .addFields(
        {
          name: "Price",
          value: `₹${config.price}${config.billingCycle ? `/${config.billingCycle}` : ""}`,
          inline: true
        },
        {
          name: "Tournaments",
          value: config.limits.tournaments === Infinity ? "Unlimited" : config.limits.tournaments.toString(),
          inline: true
        },
        {
          name: "Players",
          value: config.limits.maxPlayers === Infinity ? "Unlimited" : config.limits.maxPlayers.toString(),
          inline: true
        },
        {
          name: "Key Benefits",
          value: getFeaturesList(config) || "All basic features",
          inline: false
        },
        {
          name: "Best For",
          value: planType === "free" ? "Learning & Small servers" : 
                 planType === "starter" ? "Growing communities" :
                 planType === "pro" ? "Professional organizers" :
                 "Large-scale tournaments",
          inline: false
        }
      );
  });

  const row = new ActionRowBuilder()
    .addComponents(
      new StringSelectMenuBuilder()
        .setCustomId('plan_select')
        .setPlaceholder('Select a plan to learn more')
        .addOptions(
          { label: 'Free', value: 'free', description: 'No cost, all core features' },
          { label: 'Starter', value: 'starter', description: '₹100/month, advanced features' },
          { label: 'Pro', value: 'pro', description: '₹199/month, professional tools' },
          { label: 'Elite', value: 'elite', description: '₹299/month, unlimited everything' }
        )
    );

  return interaction.reply({ embeds, components: [row], ephemeral: true });
}

