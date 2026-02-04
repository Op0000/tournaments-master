# Premium System Documentation

## Overview

The Tournaments Master premium system implements a **tiered subscription model** with three paid plans (Starter, Pro, Elite) plus a free tier. The system is designed with:

- ✅ **Feature Gating** - not command blocking; premium features enhance existing commands
- ✅ **Soft Limits** - allow usage with warnings, not hard blocks
- ✅ **Modular Design** - easily extensible for new features
- ✅ **Billing Ready** - architecture supports Stripe, PayPal, etc.
- ✅ **Free Tier First** - all core features work on free plan

---

## Plan Tiers

### 📊 Plan Comparison

| Feature | Free | Starter | Pro | Elite |
|---------|------|---------|-----|-------|
| **Price** | Free | $4.99/mo | $9.99/mo | $24.99/mo |
| **Max Tournaments** | 3 | 15 | 50 | Unlimited |
| **Max Players/Tournament** | 50 | 200 | 500 | 10,000 |
| **Storage** | 0.1GB | 1GB | 5GB | 50GB |
| **Basic Analytics** | ❌ | ✅ | ✅ | ✅ |
| **Advanced Reports** | ❌ | ❌ | ✅ | ✅ |
| **Custom Branding** | ❌ | Basic | Full | Full |
| **API Access** | ❌ | ❌ | Limited | Full |
| **Priority Support** | ❌ | ❌ | ✅ | ✅ |
| **Auto-Scheduling** | ❌ | ✅ | ✅ | ✅ |
| **Auto-Roles** | ❌ | ❌ | ✅ | ✅ |

### 🎯 Plan Features Breakdown

#### Free Plan
- Basic tournament creation and management
- Points tracking
- Leaderboards
- Role assignment
- Channel creation
- **Limits**: 3 tournaments, 50 players max per tournament
- **Support**: Community & documentation only
- **Analytics**: None

#### Starter Plan ($4.99/month)
- Everything in Free
- Basic analytics (90-day history)
- Tournament scheduling
- Custom emoji in embeds
- Data export (CSV)
- Up to 5 scheduled tournaments
- **Support**: Email support (24h response)
- **New Limits**: 15 tournaments, 200 players

#### Pro Plan ($9.99/month)
- Everything in Starter
- Advanced analytics and reports
- Webhook integrations
- Custom banners and logos
- Full API access (limited rate limit)
- Automatic role assignment
- Advanced filtering options
- **Support**: Priority email (12h response)
- **New Limits**: 50 tournaments, 500 players

#### Elite Plan ($24.99/month)
- Everything in Pro
- Unlimited tournaments and players
- Full API access (high rate limit)
- 1-year analytics history (unlimited)
- Priority support (2h response)
- Unlimited custom branding
- Advanced webhooks with custom workflows
- **Analytics**: Full audit logs, detailed usage reports
- **Support**: Discord support channel included

---

## Architecture

### Directory Structure

```
src/premium/
├── plans.js              # Plan definitions and pricing
├── premiumUtils.js       # Core premium status and feature checking
├── featureGates.js       # Feature gate utilities (hard/soft limits)
├── billing.js            # Subscription and billing management
└── analytics.js          # Analytics tracking and reporting

src/commands/
└── premium.js            # User-facing premium management command

src/storage/
└── guildStore.js         # Extended with premium data structure
```

### Data Model

Each guild stores premium data in `/data/{guildId}.json`:

```json
{
  "guildId": "1234567890",
  "tournaments": {},
  "points": {},
  "premium": {
    "plan": "starter",
    "since": "2026-01-26T00:00:00Z",
    "expiresAt": "2026-02-26T00:00:00Z",
    "billingCycle": "monthly",
    "autoRenew": true,
    "customization": {
      "embedColor": "#5865F2",
      "footerText": "Custom Tournament Footer",
      "bannerUrl": "https://...",
      "customEmoji": {}
    },
    "limits": {
      "maxTournaments": 15,
      "maxPlayersPerTournament": 200
    },
    "usageTracking": {
      "activeUsageData": {
        "tournamentsCreated": 8,
        "tournamentsActive": 2,
        "totalPlayers": 250,
        "totalPoints": 5000,
        "scheduledCount": 2,
        "customRolesCount": 3,
        "verificationChannels": 1
      },
      "lastReset": "2026-01-01T00:00:00Z"
    },
    "analytics": {
      "enabled": true,
      "trackingId": "ga_1234567890_1234567890",
      "dataRetention": 90
    },
    "billingHistory": [
      {
        "type": "subscription_created",
        "timestamp": "2026-01-26T00:00:00Z",
        "plan": "starter",
        "billingCycle": "monthly",
        "price": 4.99
      }
    ]
  }
}
```

---

## Usage Guide

### For Bot Developers

#### 1. Check if Feature is Available

```javascript
import { hasFeature, checkFeatureGate } from "../premium/premiumUtils.js";

export async function execute(interaction) {
  const guildId = interaction.guildId;
  
  // Method 1: Simple boolean check
  if (!hasFeature(guildId, "basicAnalytics")) {
    return interaction.reply("This requires a premium plan");
  }
  
  // Method 2: Get detailed gate info
  const gate = checkFeatureGate(guildId, "basicAnalytics");
  if (!gate.allowed) {
    return interaction.reply(gate.message);
  }
}
```

#### 2. Enforce Limit Checks

```javascript
import { checkLimit, checkLimitWithSoftFail } from "../premium/featureGates.js";

// Hard limit (tournament count) - blocks if exceeded
const hardCheck = checkLimit(guildId, "maxTournaments");
if (!hardCheck.allowed) {
  return interaction.reply(`You've reached the limit: ${hardCheck.message}`);
}

// Soft limit (players per tournament) - warns but allows
const softCheck = checkLimitWithSoftFail(guildId, "maxPlayersPerTournament", currentPlayers);
if (softCheck.warning) {
  await interaction.reply(softCheck.warning);
}
```

#### 3. Track Usage

```javascript
import { incrementUsage, updateUsageTracking } from "../premium/premiumUtils.js";

// When creating a tournament
incrementUsage(guildId, "tournamentsCreated", 1);

// When adding players
updateUsageTracking(guildId, "totalPlayers", newTotal);
```

#### 4. Log Analytics Events

```javascript
import { logAnalyticsEvent } from "../premium/analytics.js";

// When tournament is created
logAnalyticsEvent(guildId, "tournament_created", {
  tournamentId: tournament.id,
  playerCount: tournament.maxSlots,
  tier: "premium_tournament"
});

// When tournament starts
logAnalyticsEvent(guildId, "tournament_started", {
  tournamentId: tournament.id,
  actualPlayers: tournament.players.length
});
```

#### 5. Get Premium Status

```javascript
import { getPremiumStatus } from "../premium/premiumUtils.js";

const status = getPremiumStatus(guildId);

console.log(status.plan); // "starter"
console.log(status.isPremium); // true
console.log(status.isActive); // true
console.log(status.daysRemaining); // 20
console.log(status.config.limits.maxTournaments); // 15
console.log(status.config.features.basicAnalytics); // true
```

#### 6. Embed Branding

Branding now includes: **custom emojis**, **banners**, **logos**, **embed colors**, **footer text**, and **layout preferences**. These are stored per-guild under `premium.customization` and are validated and cached for performance.

Use helpers:

```javascript
import { getEmbedColor, getEmbedFooter } from "../premium/premiumUtils.js";
import branding from "../premium/branding.js";
import { EmbedBuilder } from "discord.js";

const embed = new EmbedBuilder()
  .setColor(getEmbedColor(guildId))
  .setTitle("Tournament Results")
  .setFooter(getEmbedFooter(guildId));

const emoji = branding.getEmoji(guildId, 'status_open');
```

Dashboard and API:

- `GET /api/customization` → Returns the current customization object (requires dashboard auth)
- `POST /api/customization` → Updates customization fields (JSON)
- `POST /api/customization/upload?type=banner|logo|emoji` → Upload an image file via multipart form (field name `file`)

Uploads are saved under `/data/uploads/{guildId}/` and served at `/uploads/{guildId}/{file}` on the dashboard server. Files are validated for type and size by plan.

When a guild downgrades, disallowed branding fields are cleared automatically; all operations fall back to safe defaults to ensure messages never fail to render.

#### 7. Check Automation Features

```javascript
import { canUseAutomation } from "../premium/premiumUtils.js";

if (canUseAutomation(guildId, "autoStartTournaments")) {
  // Enable auto-start button
}
```

---

### For Server Admins (Commands)

#### View Premium Status
```
/premium status
```
Shows current plan, expiration date, and billing cycle.

#### View All Plans
```
/premium plans
```
Displays detailed comparison of all available plans with pricing.

#### Upgrade Server
```
/premium upgrade [plan]
```
Upgrade to Starter, Pro, or Elite plan. Includes 7-day free trial.

#### View Features
```
/premium features
```
Shows all features available on current plan.

#### Check Limits
```
/premium limits
```
Shows current usage against plan limits.

#### Downgrade to Free
```
/premium downgrade
```
Removes premium features and returns to free tier.

---

## Feature Integration Examples

### Adding Premium Feature to Tournament Command

```javascript
import { checkFeatureGate, checkLimitGate, checkLimitWithSoftFail } from "../premium/featureGates.js";
import { incrementUsage, logAnalyticsEvent } from "../premium/premiumUtils.js";

export async function execute(interaction) {
  const guildId = interaction.guildId;

  // Check hard limit
  const limitCheck = checkLimitGate(guildId, "maxTournaments");
  if (!limitCheck.allowed) {
    const embed = createLimitExceededEmbed("maxTournaments", limitCheck.config.limits.maxTournaments);
    return interaction.reply({ embeds: [embed] });
  }

  // Create tournament
  const tournament = createTournament(guildId, tournamentData);

  // Check soft limit on players
  const playerCheck = checkLimitWithSoftFail(guildId, "maxPlayersPerTournament", tournament.maxSlots);
  if (playerCheck.warning) {
    await interaction.followUp(playerCheck.warning);
  }

  // Track usage
  incrementUsage(guildId, "tournamentsCreated", 1);

  // Log analytics
  logAnalyticsEvent(guildId, "tournament_created", {
    tournamentId: tournament.id,
    maxSlots: tournament.maxSlots
  });

  return interaction.reply(`Tournament created!`);
}
```

### Adding Premium Analytics Command

```javascript
import { hasFeature, createFeatureUnavailableEmbed } from "../premium/featureGates.js";
import { getAdvancedReport } from "../premium/analytics.js";

// In premium.js command
case "analytics":
  const gateCheck = checkFeatureGate(guildId, "advancedReports");
  if (!gateCheck.allowed) {
    const embed = createFeatureUnavailableEmbed("Analytics", gateCheck.config);
    return interaction.reply({ embeds: [embed] });
  }

  const report = getAdvancedReport(guildId);
  // Display report...
  break;
```

---

## Billing Integration (Future)

The system is designed to integrate with payment providers:

### Stripe Integration (Example)

```javascript
import { createSubscriptionIntent, processSubscription } from "../premium/billing.js";

// Create checkout session
const intent = createSubscriptionIntent(guildId, "pro", "monthly");
const session = await stripe.checkout.sessions.create({
  payment_method_types: ["card"],
  line_items: [
    {
      price_data: {
        currency: "usd",
        product_data: { name: "Pro Plan" },
        unit_amount: 999 // $9.99
      },
      quantity: 1
    }
  ],
  mode: "subscription",
  success_url: "https://...",
  metadata: intent.metadata
});

// On successful payment (webhook)
const event = req.body;
if (event.type === "invoice.payment_succeeded") {
  const guildId = event.data.object.metadata.guildId;
  processSubscription(guildId, "pro", "monthly", {
    method: "stripe",
    paymentId: event.data.object.payment_intent
  });
}
```

### Manual Trial Setup

```javascript
import { setPremiumPlan } from "../premium/premiumUtils.js";

// Give user 7-day trial
const expiresAt = new Date();
expiresAt.setDate(expiresAt.getDate() + 7);

setPremiumPlan(guildId, "pro", {
  expiresAt: expiresAt.toISOString(),
  billingCycle: "monthly"
});
```

---

## Soft Limits vs Hard Limits

### Hard Limits (Block Action)
- `maxTournaments` - Cannot create more tournaments
- `maxScheduledTournaments` - Cannot schedule more

### Soft Limits (Warn But Allow)
- `maxPlayersPerTournament` - Warning at 80%, still accepts
- `maxTournamentGroups` - Warns but allows
- `maxTournamentRules` - Warns but allows

---

## Analytics Events

The system automatically tracks these events:

- `tournament_created` - New tournament
- `tournament_started` - Tournament lifecycle change
- `tournament_ended` - Tournament completion
- `player_joined` - Player added
- `player_left` - Player removed
- `points_awarded` - Points modification
- `schedule_created` - Automated scheduling
- `role_created` - Custom roles
- `api_request` - API usage (Pro/Elite)

---

## Future Enhancements

1. **Webhook Integrations** - Send tournament events to external services

   See `src/premium/WEBHOOKS.md` for payload structure, signing headers, and delivery guarantees.
2. **API Rate Limiting** - Per-guild API rate limits based on plan
3. **Advanced Scheduling** - Cron-based tournament scheduling
4. **Custom Webhooks** - User-defined webhook workflows
5. **Team Management** - Multi-admin support for Pro/Elite
6. **Custom Analytics Dashboard** - Web dashboard for analytics
7. **Marketplace** - Third-party bot integrations
8. **White Label** - Custom branding for agencies

---

## Migration Guide (From Non-Premium)

### Step 1: Initialize Premium Data
When loading a guild without premium data, `initializePremium()` is called automatically.

### Step 2: Update Existing Commands
Wrap feature usage with feature gates:
```javascript
// Before
if (tournament.maxSlots > config.MAX_SLOTS) error();

// After
const limitCheck = checkLimitGate(guildId, "maxPlayersPerTournament");
if (!limitCheck.allowed) return error(limitCheck.message);
```

### Step 3: Track Usage
Add `incrementUsage()` calls when relevant:
```javascript
incrementUsage(guildId, "tournamentsCreated");
```

### Step 4: Test with `/premium` commands
Use `/premium status`, `/premium plans`, `/premium upgrade` to verify.

---

## Support & Troubleshooting

### Guild data doesn't have premium field
- Automatically initialized on first load
- Check: `guild.premium` exists after `loadGuild()`

### Feature gate always returns false
- Verify feature name matches PLAN_CONFIG
- Check plan is correctly set with `setPremiumPlan()`

### Usage tracking not updating
- Ensure `incrementUsage()` is called in relevant command
- Check `guild.premium.usageTracking` exists

### Analytics not logging
- Verify plan has `basicAnalytics: true`
- Check analytics is enabled: `premium.analytics.enabled`

---

## Implementation Checklist

For implementing this system in your bot:

- [ ] Copy all files from `src/premium/`
- [ ] Update `src/storage/guildStore.js` default schema
- [ ] Add `/premium` command to command loader
- [ ] Update existing commands with feature gates
- [ ] Test with `/premium status` and `/premium upgrade`
- [ ] Set up billing provider (Stripe/PayPal) - optional
- [ ] Configure analytics tracking - optional
- [ ] Create admin dashboard for managing subscriptions - optional

---

**Questions?** Check the function JSDoc comments in each module for detailed parameter info.
