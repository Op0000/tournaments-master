# Premium Enforcement Quick Reference

> **Historical snapshot — not current product documentation.** This file records implementation or validation notes from an earlier version. For current setup and behavior, use [README.md](README.md), [INDEX.md](INDEX.md), and the current source. Verify commands, limits, environment variables, and deployment steps before relying on details below.

## 🎯 Feature Access Rules

| Feature | Free | Starter | Pro | Elite |
|---------|:----:|:-------:|:---:|:-----:|
| CSV Export | ❌ | ❌ | ✅ | ✅ |
| JSON Export | ❌ | ❌ | ❌ | ✅ |
| Public Listings | ❌ | ❌ | ✅ | ✅ |
| Activity Log | ❌ | ✅ | ✅ | ✅ |
| Custom Embed Color | ❌ | ✅ | ✅ | ✅ |
| Custom Branding | ❌ | ❌ | ✅ | ✅ |
| Scheduled Tournaments | ❌ | ✅ | ✅ | ✅ |
| Auto-Start/End | ❌ | ❌ | ✅ | ✅ |
| Basic Analytics | ❌ | ✅ | ✅ | ✅ |
| Advanced Analytics | ❌ | ❌ | ✅ | ✅ |
| Webhooks | ❌ | ❌ | ✅ | ✅ |

## 🛡️ Three-Layer Protection

### Layer 1: UI
```javascript
// Initialize enforcement
await premiumUI.initialize(guildId);

// Check availability
if (premiumUI.isFeatureAvailable('csvExport')) {
  showExportButton();
}
```

### Layer 2: API
```javascript
// Apply middleware
app.get('/api/premium/export', 
  requireAuth, 
  requireGuildAccess,
  auditFeatureAccess('csvExport'),
  (req, res) => {
    // Handler
  }
);

// Inline check
const access = checkFeatureAccess(guildId, 'csvExport');
if (!access.allowed) {
  return res.status(403).json({ error: access.message });
}
```

### Layer 3: Data
```javascript
// Validate and sanitize
const validation = validateTournamentData(guildId, req.body);
if (!validation.valid) {
  return res.status(403).json({ errors: validation.errors });
}
const tournament = createTournament(guildId, validation.sanitizedData);
```

## 📋 Common Tasks

### Add New Premium Feature

1. Update `FEATURE_REQUIREMENTS`:
```javascript
export const FEATURE_REQUIREMENTS = {
  myNewFeature: [PLANS.PRO, PLANS.ELITE]
};
```

2. Add API enforcement:
```javascript
app.post('/api/my-feature', requireAuth, requireGuildAccess,
  auditFeatureAccess('myNewFeature'), (req, res) => {
  
  const access = checkFeatureAccess(guildId, 'myNewFeature');
  if (!access.allowed) {
    return res.status(403).json({ error: access.message });
  }
  // Process...
});
```

3. Add UI enforcement:
```javascript
if (!isFeatureAvailable('myNewFeature')) {
  element.disabled = true;
  element.title = getUpgradeMessage('myNewFeature');
}
```

4. Update plan configs in `src/premium/plans.js`:
```javascript
features: {
  myNewFeature: true // for Pro plan
}
```

### Test Feature Enforcement

```bash
# Test API directly
curl -X GET "http://localhost:9016/api/premium/export?guild=123&type=csv" \
  -H "Cookie: tm_session=..." 

# Should return 403 for Free/Starter users
```

### Debug Enforcement Issues

```javascript
// Check guild plan
const status = getPremiumStatus(guildId);
console.log('Plan:', status.plan, 'Active:', status.isActive);

// Check feature availability
const availability = getFeatureAvailability(guildId);
console.log('Features:', availability);

// Check specific feature
const access = checkFeatureAccess(guildId, 'csvExport');
console.log('Access:', access.allowed, 'Message:', access.message);
```

## 🔍 Troubleshooting

### Feature Still Accessible After Downgrade
1. Clear cache: `premiumUI.reload()`
2. Check plan: `/api/debug/premium?guild=123`
3. Verify middleware: Check server logs

### API Allows But UI Blocks
- Refresh feature availability
- Check plan expiration
- Verify `_planInfo` in availability response

### Data Saved Despite Block
- Ensure using `validation.sanitizedData`
- Check data validation function
- Review audit logs for violations

## 📞 Quick Help

**View audit logs:**
```bash
grep "Premium Audit" logs/server.log
grep "Premium Violation" logs/server.log
```

**Check feature availability:**
```bash
curl "http://localhost:9016/api/features/availability?guild=123" | jq
```

**Test with different plans:**
```javascript
// In Node console
import { loadGuild, saveGuild } from './src/storage/guildStore.js';
const guild = loadGuild('123');
guild.premium.plan = 'pro'; // or 'starter', 'elite'
saveGuild('123', guild);
```

## 📚 Documentation Files

- **Complete Guide**: `PREMIUM_ENFORCEMENT_GUIDE.md`
- **Implementation Summary**: `PREMIUM_ENFORCEMENT_COMPLETE.md`
- **Integration Checklist**: `PREMIUM_ENFORCEMENT_INTEGRATION_CHECKLIST.md`
- **This Quick Ref**: `PREMIUM_ENFORCEMENT_QUICK_REF.md`

## ⚡ Key Functions

| Function | Purpose | Location |
|----------|---------|----------|
| `checkFeatureAccess()` | Check if guild can use feature | `premiumEnforcement.js` |
| `requireFeature()` | Middleware for routes | `premiumEnforcement.js` |
| `validateTournamentData()` | Sanitize tournament data | `premiumEnforcement.js` |
| `validateCustomizationData()` | Sanitize customization data | `premiumEnforcement.js` |
| `getFeatureAvailability()` | Get all features for guild | `premiumEnforcement.js` |
| `auditFeatureAccess()` | Log access attempts | `premiumEnforcement.js` |
| `premiumUI.initialize()` | Setup UI enforcement | `premium-ui-enforcement.js` |
| `premiumUI.isFeatureAvailable()` | Check feature in UI | `premium-ui-enforcement.js` |

## 🚀 Quick Start

### Backend
```javascript
import { checkFeatureAccess } from './src/dashboard/premiumEnforcement.js';

const access = checkFeatureAccess(guildId, 'featureName');
if (!access.allowed) {
  return res.status(403).json({ error: access.message });
}
```

### Frontend
```html
<script src="/views/premium-ui-enforcement.js"></script>
<script>
  await premiumUI.initialize(guildId);
  if (premiumUI.isFeatureAvailable('csvExport')) {
    // Show feature
  }
</script>
```

---

**Version**: 1.0.0  
**Updated**: 2026-02-03
