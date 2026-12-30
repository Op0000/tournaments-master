# Premium System Implementation Checklist

> **Historical snapshot — not current product documentation.** This file records implementation or validation notes from an earlier version. For current setup and behavior, use [README.md](README.md), [INDEX.md](INDEX.md), and the current source. Verify commands, limits, environment variables, and deployment steps before relying on details below.

## ✅ Phase 1: Verification (5 minutes)

- [ ] **Verify all files exist**
  ```bash
  ls -la src/premium/
  ls -la src/commands/premium.js
  ```
  Expected: 8 .js files in src/premium/

- [ ] **Verify documentation**
  ```bash
  ls -la *.md | grep -i premium
  ```
  Expected: PREMIUM_SYSTEM.md, PREMIUM_QUICK_START.md, etc.

- [ ] **Check modified files**
  ```bash
  grep -l "premium" src/storage/guildStore.js
  ```
  Expected: guildStore.js should have premium data structure

---

## ✅ Phase 2: Command Testing (10 minutes)

Start your bot and test these commands:

- [ ] `/premium status` - Shows "Free" plan status
- [ ] `/premium plans` - Displays all 4 plans with features
- [ ] `/premium upgrade starter` - Upgrades to Starter (7-day trial)
- [ ] `/premium status` (again) - Shows "Starter" plan now
- [ ] `/premium features` - Shows Starter features
- [ ] `/premium limits` - Shows usage limits
- [ ] `/premium downgrade` - Returns to Free

**Expected Results:**
- ✅ All commands respond
- ✅ No errors in console
- ✅ Embeds display correctly
- ✅ Plan changes persist (restart bot, check again)

---

## ✅ Phase 3: Integration (30 minutes)

### 3a: Add to Tournament Command

In `src/commands/tournament.js` (or wherever you create tournaments):

```javascript
// Add imports at top
import { checkLimitGate, incrementUsage } from "../premium/featureGates.js";
import { logAnalyticsEvent } from "../premium/analytics.js";

// In the execute function, add before creating tournament:
const limitCheck = checkLimitGate(guildId, "maxTournaments");
if (!limitCheck.allowed) {
  return interaction.reply(limitCheck.message);
}

// After creating tournament, add:
incrementUsage(guildId, "tournamentsCreated");
logAnalyticsEvent(guildId, "tournament_created", {
  tournamentId: tournament.id,
  playerCount: tournament.maxSlots
});
```

- [ ] Imported feature gates
- [ ] Added limit check before creation
- [ ] Added usage tracking after creation
- [ ] Added analytics logging
- [ ] No syntax errors

### 3b: Test Tournament Creation

- [ ] Free account creates 1 tournament → works
- [ ] Free account creates 2nd tournament → works
- [ ] Free account creates 3rd tournament → works
- [ ] Free account creates 4th tournament → gets error message
- [ ] Upgrade to Starter → can create 15 tournaments
- [ ] Check `/premium limits` → shows updated counts

### 3c: (Optional) Add to Leaderboard/Points Command

```javascript
import { hasFeature } from "../premium/premiumUtils.js";

// In execute function:
if (!hasFeature(guildId, "basicAnalytics")) {
  return interaction.reply("Analytics available on Starter+");
}

// Then show analytics...
```

- [ ] Added feature check
- [ ] Message explains what plan is needed
- [ ] Premium users see full analytics
- [ ] Free users see helpful message

---

## ✅ Phase 4: Data Persistence (5 minutes)

Check that premium data persists:

- [ ] Create tournament on Free → 1 tournament created
- [ ] Restart bot
- [ ] Check `/premium limits` → still shows 1 tournament created
- [ ] Upgrade to Starter
- [ ] Restart bot
- [ ] Check plan → still Starter
- [ ] Check `/premium limits` → tournament count reset? No, still 1

**Expected:** All premium data saves to `/data/{guildId}.json`

---

## ✅ Phase 5: Documentation Review (10 minutes)

- [ ] Read `PREMIUM_QUICK_START.md` (5 min)
  - [ ] Understand feature gating concept
  - [ ] Understand soft vs hard limits
  - [ ] See integration patterns

- [ ] Skim `PREMIUM_SYSTEM.md` (3 min)
  - [ ] Find your plan's configuration
  - [ ] Note the limits you need

- [ ] Review `src/premium/INTEGRATION_EXAMPLES.js` (2 min)
  - [ ] See 8 real integration examples
  - [ ] Copy patterns for your use case

---

## ✅ Phase 6: Optional Enhancements (Ongoing)

### 6a: Analytics Tracking

Add event logging to important actions:

```javascript
logAnalyticsEvent(guildId, "player_joined", {
  tournamentId,
  userId,
  totalPlayers: tournament.players.length
});
```

- [ ] Added events to tournament creation
- [ ] Added events to player join/leave
- [ ] Added events to points awarded
- [ ] Can call `/analytics` to view (if you add command)

### 6b: Custom Branding

Use premium branding in embeds:

```javascript
import { getEmbedColor, getEmbedFooter } from "../premium/premiumUtils.js";

const embed = new EmbedBuilder()
  .setColor(getEmbedColor(guildId))
  .setFooter(getEmbedFooter(guildId));
```

- [ ] Updated tournament embeds
- [ ] Updated leaderboard embeds
- [ ] Updated points embeds
- [ ] Colors match plan (green for Starter, blue for Pro, gold for Elite)

### 6c: Billing Integration (Advanced)

See `STRIPE_INTEGRATION_TEMPLATE.js` for implementation guide:

- [ ] Review Stripe template
- [ ] Set up Stripe account
- [ ] Implement webhook handler
- [ ] Test payment flow
- [ ] Configure auto-renewal

---

## ✅ Phase 7: Final Testing

### Test Each Plan Type

- [ ] **Free Plan**
  - [ ] Can create 3 tournaments
  - [ ] Cannot create 4th
  - [ ] No analytics
  - [ ] No custom branding

- [ ] **Starter Plan** ($4.99)
  - [ ] Can create 15 tournaments
  - [ ] Can access analytics
  - [ ] Can schedule tournaments
  - [ ] No webhooks

- [ ] **Pro Plan** ($9.99)
  - [ ] Can create 50 tournaments
  - [ ] Full analytics
  - [ ] Can use webhooks
  - [ ] Custom branding available

- [ ] **Elite Plan** ($24.99)
  - [ ] Can create unlimited tournaments
  - [ ] Full analytics unlimited history
  - [ ] Full webhook support
  - [ ] Full API access

### Cross-Browser Testing

- [ ] Embed colors display correctly
- [ ] Footer text displays correctly
- [ ] All buttons work
- [ ] Responsive on mobile

---

## ✅ Phase 8: Production Readiness

- [ ] All commands working without errors
- [ ] Premium data persists across restarts
- [ ] No console errors or warnings
- [ ] User-friendly error messages
- [ ] Documentation is complete
- [ ] Code is committed to git
- [ ] Ready for production deployment

---

## 🆘 Troubleshooting Guide

### Issue: `/premium` command not recognized

**Solution:**
```bash
# Check command is loaded in index.js
grep -n "premium" src/index.js

# Check file exists
ls -la src/commands/premium.js
```

### Issue: Premium data not saving

**Solution:**
```javascript
// Check guild data exists
const guild = loadGuild(guildId);
console.log(guild.premium); // Should show premium object

// Check it saves
incrementUsage(guildId, "tournamentsCreated", 1);
const guild2 = loadGuild(guildId); 
console.log(guild2.premium.usageTracking); // Should show updated value
```

### Issue: Feature gates not working

**Solution:**
```javascript
// Verify plan is set
const status = getPremiumStatus(guildId);
console.log(status.plan); // Should not be "free"
console.log(status.config.features); // Should show features for plan
```

### Issue: Limits not enforcing

**Solution:**
```javascript
// Check limit function
const check = checkLimit(guildId, "maxTournaments");
console.log(check); // Should show { allowed: bool, limit: 3, usage: X }

// If always true, check you're using correct limit name
// Valid: maxTournaments, maxPlayersPerTournament, maxScheduledTournaments
```

---

## 📊 Completion Tracking

| Phase | Task | Status | Notes |
|-------|------|--------|-------|
| 1 | Verify files | ⬜ | |
| 2 | Test commands | ⬜ | |
| 3 | Add to commands | ⬜ | |
| 4 | Data persistence | ⬜ | |
| 5 | Read docs | ⬜ | |
| 6 | Enhancements | ⬜ | Optional |
| 7 | Final testing | ⬜ | |
| 8 | Production ready | ⬜ | |

---

## 🎯 Success Criteria

You'll know it's working when:

✅ `/premium status` shows plan correctly  
✅ `/premium upgrade starter` upgrades and persists  
✅ Tournament limit works (create 3, fail on 4th)  
✅ No console errors  
✅ Premium data in `/data/{guildId}.json`  
✅ All commands respond properly  
✅ Users understand features on their plan  

---

## 📞 Quick Reference

| Problem | File to Check |
|---------|---------------|
| Command not loading | `src/index.js` |
| Feature gate not working | `src/premium/featureGates.js` |
| Data not saving | `src/storage/guildStore.js` |
| Limit not enforcing | `src/premium/premiumUtils.js` |
| Embed color wrong | `src/premium/premiumUtils.js` (getEmbedColor) |

---

## 📚 Quick Links

- 📖 Full Documentation: `PREMIUM_SYSTEM.md`
- 🚀 Quick Start: `PREMIUM_QUICK_START.md`
- 📋 Examples: `src/premium/INTEGRATION_EXAMPLES.js`
- 🎯 Overview: `PREMIUM_SYSTEM_OVERVIEW.md`
- 🔗 Index: `README_PREMIUM.md`

---

**Status: Ready to implement! Follow checklist above and you'll have premium system live in 1 hour.** ✅
