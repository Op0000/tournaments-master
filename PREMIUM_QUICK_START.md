# Premium System Quick Start

> **Historical snapshot — not current product documentation.** This file records implementation or validation notes from an earlier version. For current setup and behavior, use [README.md](README.md), [INDEX.md](INDEX.md), and the current source. Verify commands, limits, environment variables, and deployment steps before relying on details below.

## 📦 What's Included

The premium system has been fully implemented with:

```
✅ 4 plan tiers (Free, Starter, Pro, Elite)
✅ Feature gates (not command blocking)
✅ Usage tracking and limits
✅ Analytics and reporting
✅ Billing integration ready
✅ Webhook support (Pro/Elite)
✅ Premium command (/premium)
✅ Comprehensive documentation
```

## 🚀 Getting Started (5 minutes)

### Step 1: Verify Files Created

All premium files should exist:
```
src/premium/
├── index.js                    # Main exports
├── plans.js                    # Plan definitions
├── premiumUtils.js             # Core utilities
├── featureGates.js             # Feature gating
├── billing.js                  # Subscription management
├── analytics.js                # Analytics tracking
├── webhooks.js                 # Webhook integration
└── INTEGRATION_EXAMPLES.js     # Usage examples

src/commands/
└── premium.js                  # User command

src/storage/
└── guildStore.js               # Updated with premium data
```

### Step 2: Test the Premium Command

Make sure the premium command is loaded in your command loader (src/index.js):

```javascript
// In your command loading logic, add:
import { data as premiumData, execute as premiumExecute } from "./commands/premium.js";

// Then register it with other commands
```

Test with:
```
/premium status
/premium plans
/premium upgrade [plan]
```

### Step 3: Add Feature Gates to Existing Commands

Use this pattern in your tournament command:

```javascript
import { checkLimitGate } from "../premium/featureGates.js";
import { incrementUsage } from "../premium/premiumUtils.js";

export async function execute(interaction) {
  const guildId = interaction.guildId;

  // Check tournament limit
  const limitCheck = checkLimitGate(guildId, "maxTournaments");
  if (!limitCheck.allowed) {
    return interaction.reply(limitCheck.message);
  }

  // Create tournament...

  // Track usage
  incrementUsage(guildId, "tournamentsCreated");
  
  return interaction.reply("Tournament created!");
}
```

See `src/premium/INTEGRATION_EXAMPLES.js` for 8 detailed examples.

### Step 4: Run and Test

```bash
npm start
```

Test with commands:
```
/premium status                    # Check current plan
/premium plans                     # View all plans
/premium upgrade starter           # Upgrade to Starter (7-day trial)
/premium features                  # View available features
/premium limits                    # Check usage
```

## 🎯 Key Concepts

### Feature Gating (Not Command Blocking)

**Right way** ✅ - Feature gates:
```javascript
if (!hasFeature(guildId, "basicAnalytics")) {
  // Show informational message, suggest upgrade
  return interaction.reply("Analytics available on Starter plan+");
}
// Command executes but with limited data
```

**Wrong way** ❌ - Command blocking:
```javascript
if (!isPremium(guildId)) {
  return interaction.reply("Premium only!");
}
// This blocks the entire command - DON'T DO THIS
```

### Hard vs Soft Limits

**Hard Limits** (block):
- `maxTournaments` - Can't create more
- `maxScheduledTournaments` - Can't schedule more

**Soft Limits** (warn but allow):
- `maxPlayersPerTournament` - Warns at 80%, still allows
- `maxTournamentGroups` - Warns at 80%, still allows
- `maxTournamentRules` - Warns at 80%, still allows

```javascript
// Hard limit - blocks if exceeded
const check = checkLimitGate(guildId, "maxTournaments");
if (!check.allowed) return error("Limit exceeded");

// Soft limit - warns but allows
const check = checkLimitWithSoftFail(guildId, "maxPlayersPerTournament", currentValue);
if (check.warning) await followUp(check.warning); // Just a warning
```

## 📊 Plan Details

| Plan | Price | Tournaments | Players | Analytics | Features |
|------|-------|-------------|---------|-----------|----------|
| **Free** | FREE | 3 | 50 | ❌ | Basic |
| **Starter** | $4.99 | 15 | 200 | ✅ | Auto-schedule |
| **Pro** | $9.99 | 50 | 500 | ✅ | API + Webhooks |
| **Elite** | $24.99 | ∞ | 10k | ✅ | Priority support |

## 🔧 Common Integration Patterns

### Pattern 1: Check and Track
```javascript
const limitCheck = checkLimitGate(guildId, "maxTournaments");
if (!limitCheck.allowed) return error();

// Create tournament...

incrementUsage(guildId, "tournamentsCreated");
logAnalyticsEvent(guildId, "tournament_created", {
  tournamentId,
  maxSlots
});
```

### Pattern 2: Feature + Limit
```javascript
const featureGate = checkFeatureGate(guildId, "basicAnalytics");
if (!featureGate.allowed) return interaction.reply(featureGate.message);

const limitCheck = checkLimitGate(guildId, "maxScheduledTournaments");
if (!limitCheck.allowed) return error();

// Enable feature...
```

### Pattern 3: Soft Limit Warning
```javascript
const check = checkLimitWithSoftFail(guildId, "maxPlayersPerTournament", playerCount);

// Always allow but warn if needed
if (check.warning) {
  await interaction.followUp(check.warning);
}

// Continue with action...
```

### Pattern 4: Get Plan-Specific Data
```javascript
const status = getPremiumStatus(guildId);

// Use plan-specific settings
const maxSize = status.config.limits.maxPlayersPerTournament;
const hasAnalytics = status.config.features.basicAnalytics;
const responseTime = status.config.support.responseTime;
```

## 📈 Analytics Integration

Track events for better insights:

```javascript
import { logAnalyticsEvent } from "../premium/analytics.js";

// On tournament start
logAnalyticsEvent(guildId, "tournament_started", {
  tournamentId: tournament.id,
  playerCount: tournament.players.length,
  prize: tournament.prize
});

// On player join
logAnalyticsEvent(guildId, "player_joined", {
  tournamentId,
  userId,
  totalPlayers: newCount
});

// On points awarded
logAnalyticsEvent(guildId, "points_awarded", {
  userId,
  points,
  tournament: tournamentId
});
```

## 💳 Billing (Optional)

The system is ready for Stripe/PayPal integration:

```javascript
import {
  createSubscriptionIntent,
  processSubscription,
  renewSubscription
} from "../premium/billing.js";

// Create checkout
const intent = createSubscriptionIntent(guildId, "pro", "monthly");

// On successful payment (webhook)
processSubscription(guildId, "pro", "monthly", {
  method: "stripe",
  paymentId: "pi_1234..."
});

// Auto-renew
renewSubscription(guildId);
```

## 🔗 Webhooks (Pro/Elite)

Send tournament events to external services:

```javascript
import { triggerWebhooks } from "../premium/webhooks.js";

// When tournament starts
await triggerWebhooks(guildId, "tournament_started", {
  tournamentId: tournament.id,
  playerCount: tournament.players.length
});

// When player joins
await triggerWebhooks(guildId, "player_joined", {
  userId,
  tournamentId
});
```

Users can configure webhooks with `/premium webhook add`.

## ❓ FAQ

### Q: Will free tier users be able to use all commands?
**A:** Yes! Commands work on all tiers. Premium enhances them (more tournaments, analytics, etc.).

### Q: Can I change plan names/prices?
**A:** Yes, edit `src/premium/plans.js` - all prices are defined there.

### Q: How do I add a new feature?
**A:** 
1. Add to `PLAN_CONFIG` in `plans.js`
2. Use `hasFeature()` to gate it
3. Add integration examples

### Q: How do I integrate with Stripe?
**A:** See `/src/premium/billing.js` - it has the structure ready. Set up a webhook handler that calls `processSubscription()`.

### Q: Can limits be extended per guild?
**A:** Yes, manually edit guild JSON or create an admin override command.

### Q: How do I view analytics?
**A:** Call `getAdvancedReport(guildId)` for full report (Pro/Elite only).

## 🐛 Troubleshooting

### Guild data missing premium field
```javascript
// Auto-init on load:
const premium = guild.premium || initializePremium(guildId);
```

### Feature gate always blocked
- Check plan is set: `setPremiumPlan(guildId, "starter")`
- Verify feature name matches `PLAN_CONFIG`

### Usage tracking not updating
- Ensure `incrementUsage()` is called
- Check `guild.premium.usageTracking` exists

### Analytics not logging
- Verify plan has `basicAnalytics: true`
- Check `premium.analytics.enabled`

## 📚 Documentation Files

- `PREMIUM_SYSTEM.md` - Complete documentation
- `src/premium/INTEGRATION_EXAMPLES.js` - 8 code examples
- `src/premium/plans.js` - JSDoc for all functions
- JSDoc comments in each module file

## ✅ Implementation Checklist

- [ ] Files created in `src/premium/`
- [ ] `premium.js` command loaded
- [ ] `guildStore.js` updated
- [ ] Test `/premium status`
- [ ] Add feature gates to 1-2 commands
- [ ] Test `checkLimitGate()` pattern
- [ ] Configure pricing if needed
- [ ] (Optional) Set up Stripe webhook
- [ ] (Optional) Add analytics tracking

## 🎉 You're Ready!

Your Tournaments Master bot now has a professional tiered premium system. All core features remain free, but premium adds:

- 🚀 Increased limits (more tournaments, players)
- 📊 Analytics and reporting
- 🤖 Automation features
- 🎨 Custom branding
- 🔗 Webhooks
- ⚡ Priority support

Users can upgrade with `/premium upgrade [plan]` and see `/premium plans` to compare.

Need help? Check `PREMIUM_SYSTEM.md` or ask!
