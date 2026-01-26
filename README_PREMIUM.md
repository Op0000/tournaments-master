# Premium System - Complete Reference Index

## 📋 Table of Contents

1. [Files Created](#files-created)
2. [Quick Start](#quick-start)
3. [API Reference](#api-reference)
4. [Integration Patterns](#integration-patterns)
5. [Plan Details](#plan-details)
6. [Troubleshooting](#troubleshooting)

---

## 📁 Files Created

### Core Premium System (8 modules)

| File | Lines | Purpose |
|------|-------|---------|
| `src/premium/plans.js` | 287 | Plan definitions, pricing, features |
| `src/premium/premiumUtils.js` | 400+ | Core premium operations |
| `src/premium/featureGates.js` | 280+ | Feature gating and limits |
| `src/premium/billing.js` | 400+ | Subscription management |
| `src/premium/analytics.js` | 450+ | Event tracking and reports |
| `src/premium/webhooks.js` | 400+ | Custom webhook support |
| `src/premium/index.js` | 40 | Centralized exports |
| `src/premium/INTEGRATION_EXAMPLES.js` | 350+ | 8 usage examples |

### Commands

| File | Purpose |
|------|---------|
| `src/commands/premium.js` | User-facing `/premium` command |

### Storage

| File | Changes |
|------|---------|
| `src/storage/guildStore.js` | Extended with premium data schema |

### Documentation

| File | Purpose |
|------|---------|
| `PREMIUM_SYSTEM.md` | 500+ lines comprehensive documentation |
| `PREMIUM_QUICK_START.md` | 5-minute quick start guide |
| `IMPLEMENTATION_SUMMARY.md` | Feature overview and checklist |
| `STRIPE_INTEGRATION_TEMPLATE.js` | Stripe billing template (optional) |
| `README_PREMIUM.md` | This file |

---

## 🚀 Quick Start

### 1. Verify Installation
```bash
ls -la src/premium/
# Should show: plans.js, premiumUtils.js, featureGates.js, billing.js, analytics.js, webhooks.js, index.js
```

### 2. Test Premium Command
```
/premium status              # Check current plan (free)
/premium plans               # View all available plans
/premium upgrade starter     # Upgrade to Starter (7-day trial)
/premium features            # View Starter plan features
/premium limits              # Check usage and limits
```

### 3. Add to Tournament Command
```javascript
import { checkLimitGate, incrementUsage } from "../premium/featureGates.js";

export async function execute(interaction) {
  const limitCheck = checkLimitGate(guildId, "maxTournaments");
  if (!limitCheck.allowed) return interaction.reply(limitCheck.message);
  
  // Create tournament...
  incrementUsage(guildId, "tournamentsCreated");
}
```

---

## 📚 API Reference

### Getting Started

```javascript
// Initialize premium for a guild
import { initializePremium, getPremiumStatus } from "../premium/premiumUtils.js";

initializePremium(guildId);
const status = getPremiumStatus(guildId);
console.log(status.plan);           // "free"
console.log(status.isPremium);      // false
console.log(status.isActive);       // false
```

### Feature Checking

```javascript
import { hasFeature, checkFeatureGate } from "../premium/premiumUtils.js";

// Simple check
if (!hasFeature(guildId, "basicAnalytics")) {
  // Feature not available
}

// Detailed gate
const gate = checkFeatureGate(guildId, "basicAnalytics");
if (!gate.allowed) {
  return interaction.reply(gate.message);
}
```

### Limit Enforcement

```javascript
import { checkLimitGate, checkLimitWithSoftFail } from "../premium/featureGates.js";

// Hard limit (blocks)
const check = checkLimitGate(guildId, "maxTournaments");
if (!check.allowed) {
  return interaction.reply("Limit reached");
}

// Soft limit (warns)
const check = checkLimitWithSoftFail(guildId, "maxPlayersPerTournament", currentCount);
if (check.warning) {
  await interaction.followUp(check.warning);
}
```

### Usage Tracking

```javascript
import { incrementUsage, updateUsageTracking } from "../premium/premiumUtils.js";

// Increment counter
incrementUsage(guildId, "tournamentsCreated", 1);

// Set exact value
updateUsageTracking(guildId, "totalPlayers", 250);
```

### Analytics

```javascript
import { 
  logAnalyticsEvent, 
  getAdvancedReport,
  getTournamentStats,
  exportAnalyticsCSV 
} from "../premium/analytics.js";

// Log event
logAnalyticsEvent(guildId, "tournament_created", {
  tournamentId,
  playerCount,
  prize
});

// Get report (Pro/Elite only)
const report = getAdvancedReport(guildId);

// Export data
const csv = exportAnalyticsCSV(guildId, "leaderboard");
```

### Plan Management

```javascript
import { setPremiumPlan, getPremiumStatus } from "../premium/premiumUtils.js";

// Set plan with 7-day trial
const expiresAt = new Date();
expiresAt.setDate(expiresAt.getDate() + 7);

setPremiumPlan(guildId, "pro", {
  expiresAt: expiresAt.toISOString(),
  billingCycle: "monthly"
});
```

### Webhooks (Pro/Elite)

```javascript
import { 
  addWebhook, 
  triggerWebhooks,
  testWebhook 
} from "../premium/webhooks.js";

// Register webhook
const webhook = addWebhook(guildId, webhookUrl, 
  ["tournament_started", "player_joined"]
);

// Send event
await triggerWebhooks(guildId, "tournament_started", {
  tournamentId,
  playerCount
});

// Test webhook
await testWebhook(guildId, webhook.id);
```

### Custom Branding

```javascript
import { 
  getEmbedColor, 
  getEmbedFooter,
  setCustomBranding 
} from "../premium/premiumUtils.js";

// Use in embeds
const embed = new EmbedBuilder()
  .setColor(getEmbedColor(guildId))
  .setFooter(getEmbedFooter(guildId));

// Set custom branding (Pro only)
setCustomBranding(guildId, {
  embedColor: "#5865F2",
  footerText: "My Tournament Brand",
  bannerUrl: "https://..."
});
```

---

## 🔄 Integration Patterns

### Pattern 1: Basic Feature Gate
```javascript
if (!hasFeature(guildId, "featureName")) {
  return interaction.reply("Feature unavailable on free plan");
}
// Continue with feature...
```

### Pattern 2: Limit Check + Track
```javascript
const limitCheck = checkLimitGate(guildId, "maxTournaments");
if (!limitCheck.allowed) return error();

// Create item...
incrementUsage(guildId, "tournamentsCreated");
logAnalyticsEvent(guildId, "tournament_created", {});
```

### Pattern 3: Soft Warn
```javascript
const check = checkLimitWithSoftFail(guildId, "maxPlayers", count);

// Always succeeds but warns
if (check.warning) {
  await interaction.followUp(check.warning);
}
// Continue...
```

### Pattern 4: Get Plan Details
```javascript
const status = getPremiumStatus(guildId);

if (status.isPremium) {
  // Show premium features
  const maxTournaments = status.config.limits.maxTournaments;
  const hasAPI = status.config.features.apiAccess;
}
```

### Pattern 5: Multi-Gate Feature
```javascript
const featureGate = checkFeatureGate(guildId, "advancedReports");
const automationGate = checkAutomationGate(guildId, "autoScheduling");

if (!featureGate.allowed || !automationGate.allowed) {
  return interaction.reply("Requires Pro plan");
}
```

---

## 💰 Plan Details

### Pricing

| Plan | Monthly | Weekly | Billing |
|------|---------|--------|---------|
| Free | - | - | N/A |
| Starter | $4.99 | $1.49 | Monthly/Weekly |
| Pro | $9.99 | $2.99 | Monthly/Weekly |
| Elite | $24.99 | $7.49 | Monthly/Weekly |

### Limits by Plan

| Limit | Free | Starter | Pro | Elite |
|-------|------|---------|-----|-------|
| Tournaments | 3 | 15 | 50 | ∞ |
| Players/Tournament | 50 | 200 | 500 | 10k |
| Groups | 4 | 8 | 16 | 64 |
| Rules | 10 | 25 | 50 | 999 |
| Storage | 0.1GB | 1GB | 5GB | 50GB |
| Analytics Days | None | 90 | 365 | ∞ |
| Scheduled Tournaments | 0 | 5 | 20 | ∞ |

### Features by Plan

| Feature | Free | Starter | Pro | Elite |
|---------|------|---------|-----|-------|
| Basic Tournaments | ✅ | ✅ | ✅ | ✅ |
| Points Tracking | ✅ | ✅ | ✅ | ✅ |
| Leaderboards | ✅ | ✅ | ✅ | ✅ |
| Analytics | ❌ | ✅ | ✅ | ✅ |
| Advanced Reports | ❌ | ❌ | ✅ | ✅ |
| Custom Branding | ❌ | Basic | Full | Full |
| Webhooks | ❌ | ❌ | ✅ | ✅ |
| API Access | ❌ | ❌ | Limited | Full |
| Priority Support | ❌ | ❌ | ✅ | ✅ |
| Auto Scheduling | ❌ | ✅ | ✅ | ✅ |
| Auto Roles | ❌ | ❌ | ✅ | ✅ |

---

## 🐛 Troubleshooting

### Issue: Feature gate always returns false

**Solution:**
```javascript
// Verify plan is set
const status = getPremiumStatus(guildId);
console.log(status.plan); // Should be "starter", "pro", or "elite"

// Check feature name exists
import { PLAN_CONFIG } from "../premium/plans.js";
console.log(Object.keys(PLAN_CONFIG[status.plan].features));
```

### Issue: Usage not updating

**Solution:**
```javascript
// Verify tracking exists
const guild = loadGuild(guildId);
const usage = guild.premium?.usageTracking?.activeUsageData;
console.log(usage);

// Ensure increment is called
incrementUsage(guildId, "tournamentsCreated", 1);
```

### Issue: Analytics not logging

**Solution:**
```javascript
// Verify analytics enabled
const status = getPremiumStatus(guildId);
if (!status.config.features.basicAnalytics) {
  console.log("Analytics not available on this plan");
}

// Verify analytics is enabled
const guild = loadGuild(guildId);
console.log(guild.premium?.analytics?.enabled);
```

### Issue: Guild data missing premium field

**Solution:**
```javascript
// Auto-initialize on load
const guild = loadGuild(guildId);
if (!guild.premium) {
  const premium = initializePremium(guildId);
  console.log(premium);
}
```

---

## 📞 Support Resources

| Resource | Location | Purpose |
|----------|----------|---------|
| Comprehensive Docs | `PREMIUM_SYSTEM.md` | Full reference |
| Quick Start | `PREMIUM_QUICK_START.md` | 5-min intro |
| Code Examples | `src/premium/INTEGRATION_EXAMPLES.js` | Real examples |
| API Docs | Module JSDoc comments | Function reference |
| Stripe Template | `STRIPE_INTEGRATION_TEMPLATE.js` | Billing setup |

---

## ✅ Checklist for Integration

- [ ] Read `PREMIUM_QUICK_START.md`
- [ ] Test `/premium` command
- [ ] Add gates to 1-2 existing commands
- [ ] Test with `/premium upgrade starter`
- [ ] Check usage tracking works
- [ ] (Optional) Set up analytics
- [ ] (Optional) Configure Stripe
- [ ] Review JSDoc in modules
- [ ] Test all plan types

---

## 🎯 Next Steps

1. **Immediate**: Test `/premium` commands
2. **This Week**: Add gates to tournament command
3. **This Month**: Set up analytics tracking
4. **Future**: Integrate Stripe billing
5. **Advanced**: Build analytics dashboard

---

## 📖 How to Use This Index

- **Starting out?** → Read `PREMIUM_QUICK_START.md`
- **Need API details?** → Check relevant module section above
- **Looking for patterns?** → See "Integration Patterns"
- **Have a problem?** → Check "Troubleshooting"
- **Want examples?** → Open `src/premium/INTEGRATION_EXAMPLES.js`

---

**Your bot now has a professional premium system ready for production!** 🚀
