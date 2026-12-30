# Premium Feature Enforcement System

> **Historical snapshot — not current product documentation.** This file records implementation or validation notes from an earlier version. For current setup and behavior, use [README.md](README.md), [INDEX.md](INDEX.md), and the current source. Verify commands, limits, environment variables, and deployment steps before relying on details below.

## Overview

This document describes the **three-layer premium enforcement system** implemented across the Tournaments Master dashboard. The system ensures that users can only access features available in their subscription plan.

## Architecture

### Three Enforcement Layers

1. **UI Layer (Layer 1)**: Hides or disables UI controls for unavailable features
2. **API Layer (Layer 2)**: Validates and rejects unauthorized API requests
3. **Data Layer (Layer 3)**: Sanitizes and prevents saving premium-only fields

## Feature Access Matrix

| Feature | Free | Starter | Pro | Elite |
|---------|------|---------|-----|-------|
| CSV Export | ❌ | ❌ | ✅ | ✅ |
| JSON Export | ❌ | ❌ | ❌ | ✅ |
| Public Tournament Listing | ❌ | ❌ | ✅ | ✅ |
| Activity Log | ❌ | ✅ | ✅ | ✅ |
| Tournament History | ❌ | ✅ | ✅ | ✅ |
| Custom Embed Color | ❌ | ✅ | ✅ | ✅ |
| Custom Branding | ❌ | ❌ | ✅ | ✅ |
| Custom Banners | ❌ | ❌ | ✅ | ✅ |
| Custom Thumbnails | ❌ | ❌ | ✅ | ✅ |
| Custom Emojis | ❌ | ❌ | ❌ | ✅ |
| Scheduled Tournaments | ❌ | ✅ | ✅ | ✅ |
| Auto-Start Tournaments | ❌ | ❌ | ✅ | ✅ |
| Auto-End Tournaments | ❌ | ❌ | ✅ | ✅ |
| Start When Full | ❌ | ❌ | ✅ | ✅ |
| Start With Min Players | ❌ | ❌ | ✅ | ✅ |
| Basic Analytics | ❌ | ✅ | ✅ | ✅ |
| Detailed Analytics | ❌ | ❌ | ✅ | ✅ |
| Advanced Reports | ❌ | ❌ | ✅ | ✅ |
| Unlimited History | ❌ | ❌ | ❌ | ✅ |
| Webhook Integrations | ❌ | ❌ | ✅ | ✅ |

## Implementation Details

### Layer 1: UI Enforcement

**Location**: `src/dashboard/views/premium-ui-enforcement.js`

**How it works**:
- Fetches feature availability from `/api/features/availability`
- Dynamically hides/disables UI elements based on plan
- Adds visual indicators (🔒 badges) for locked features
- Intercepts form submissions to prevent bypassing

**Usage**:
```javascript
// Initialize on dashboard load
await premiumUI.initialize(guildId);

// Check if feature is available
if (premiumUI.isFeatureAvailable('csvExport')) {
  // Show export button
}

// Show upgrade modal
premiumUI.showUpgradeModal('customBranding');
```

### Layer 2: API Enforcement

**Location**: `src/dashboard/premiumEnforcement.js`

**How it works**:
- Middleware functions validate feature access before processing requests
- Returns 403 Forbidden with detailed error messages for unauthorized access
- Logs all premium feature access attempts for audit

**Key Functions**:

```javascript
// Middleware to require a specific feature
app.get('/api/analytics/report', requireFeature('basicAnalytics'), (req, res) => {
  // Handler only runs if feature is available
});

// Check feature access programmatically
const access = checkFeatureAccess(guildId, 'publicListings');
if (!access.allowed) {
  return res.status(403).json({ error: access.message });
}

// Audit middleware for logging
app.post('/api/tournaments', auditFeatureAccess('autoStartTournaments'), (req, res) => {
  // Logs access attempt
});
```

### Layer 3: Data Sanitization

**Location**: `src/dashboard/premiumEnforcement.js`

**How it works**:
- Validates and sanitizes data before saving
- Removes premium-only fields from requests for lower-tier plans
- Prevents data corruption and ensures integrity

**Key Functions**:

```javascript
// Validate tournament data
const validation = validateTournamentData(guildId, req.body);
if (!validation.valid) {
  return res.status(403).json({ errors: validation.errors });
}

// Use sanitized data
const tournament = createTournament(guildId, validation.sanitizedData);

// Validate customization data
const customValidation = validateCustomizationData(guildId, customizationData);
if (!customValidation.valid) {
  return res.status(403).json({ errors: customValidation.errors });
}
```

## API Endpoints

### Get Feature Availability

```http
GET /api/features/availability?guild={guildId}
```

**Response**:
```json
{
  "csvExport": {
    "available": true,
    "currentPlan": "pro",
    "requiredPlans": ["pro", "elite"]
  },
  "jsonExport": {
    "available": false,
    "currentPlan": "pro",
    "requiredPlans": ["elite"]
  },
  "_planInfo": {
    "plan": "pro",
    "isPremium": true,
    "isActive": true,
    "expiresAt": "2026-03-01T00:00:00.000Z",
    "daysRemaining": 25
  }
}
```

## Enforcement Examples

### Example 1: CSV Export (Pro+ only)

**UI Layer**:
```javascript
// Button disabled and styled for Free/Starter users
<button disabled style="opacity: 0.5" title="Requires Pro or Elite plan">
  🔒 Export CSV (Pro+)
</button>
```

**API Layer**:
```javascript
app.get('/api/premium/export', requireAuth, requireGuildAccess, 
  auditFeatureAccess('csvExport'), (req, res) => {
  
  const access = checkFeatureAccess(guildId, 'csvExport');
  if (!access.allowed) {
    return res.status(403).json({
      error: access.message,
      currentPlan: access.currentPlan,
      requiredPlans: access.requiredPlans
    });
  }
  
  // Process export...
});
```

**Data Layer**: N/A (read-only operation)

### Example 2: Tournament with Public Listing (Pro+ only)

**UI Layer**:
```javascript
// Checkbox disabled for Free/Starter
<input type="checkbox" id="publicListing" disabled 
  title="Requires Pro or Elite plan" />
```

**API Layer**:
```javascript
app.post('/api/tournaments', requireAuth, requireGuildAccess, async (req, res) => {
  const validation = validateTournamentData(guildId, req.body);
  if (!validation.valid) {
    return res.status(403).json({ errors: validation.errors });
  }
  
  // Use sanitized data
  const tournament = createTournament(guildId, validation.sanitizedData);
});
```

**Data Layer**:
```javascript
// validateTournamentData() removes publicListing field if not allowed
if (sanitizedData.publicListing === true) {
  const access = checkFeatureAccess(guildId, 'publicListings');
  if (!access.allowed) {
    errors.push('Public listings require Pro or Elite plan');
    sanitizedData.publicListing = false; // Sanitize
  }
}
```

### Example 3: Custom Branding (Pro+ only)

**UI Layer**:
```javascript
// Upload button hidden/disabled for Free/Starter
<input type="file" id="bannerUpload" disabled 
  title="Requires Pro or Elite plan" />
```

**API Layer**:
```javascript
app.post('/api/customization/upload', requireAuth, requireGuildAccess, 
  auditFeatureAccess('customBranding'), upload.single('file'), (req, res) => {
  
  if (type === 'banner') {
    const access = checkFeatureAccess(guildId, 'customBranding');
    if (!access.allowed) {
      return res.status(403).json({ error: access.message });
    }
  }
  
  // Process upload...
});
```

**Data Layer**:
```javascript
// validateCustomizationData() removes banner fields if not allowed
if (sanitizedData.bannerUrl !== undefined) {
  const access = checkFeatureAccess(guildId, 'customBranding');
  if (!access.allowed) {
    errors.push('Custom banners require Pro or Elite plan');
    delete sanitizedData.bannerUrl; // Sanitize
  }
}
```

## Audit Logging

All premium feature access attempts are logged:

```
[Premium Audit] Feature: csvExport | Guild: 1234567890 | Plan: free | User: john#1234 (9876543210) | Access: DENIED
[Premium Violation] Unauthorized access attempt to csvExport by guild 1234567890 (plan: free)
```

## Testing

### Manual Testing Checklist

- [ ] Free user cannot export CSV
- [ ] Free user cannot export JSON
- [ ] Pro user can export CSV but not JSON
- [ ] Elite user can export both CSV and JSON
- [ ] Free user cannot enable public listings
- [ ] Free user cannot view activity logs
- [ ] Starter user can view activity logs
- [ ] Free user cannot customize branding
- [ ] Pro user can customize branding
- [ ] Free user cannot enable automation
- [ ] Pro user can enable automation
- [ ] Free user cannot access analytics
- [ ] Starter user can access basic analytics
- [ ] Pro user can access detailed analytics
- [ ] Elite user has unlimited analytics history
- [ ] Free user cannot create webhooks
- [ ] Pro user can create webhooks

### Automated Testing

Run the test suite:
```bash
npm run test:premium-enforcement
```

## Maintenance

### Adding a New Premium Feature

1. **Define feature requirements** in `premiumEnforcement.js`:
   ```javascript
   export const FEATURE_REQUIREMENTS = {
     newFeature: [PLANS.PRO, PLANS.ELITE]
   };
   ```

2. **Add UI enforcement** in `premium-ui-enforcement.js`:
   ```javascript
   if (!isFeatureAvailable('newFeature')) {
     element.disabled = true;
   }
   ```

3. **Add API enforcement** in `server.js`:
   ```javascript
   app.post('/api/new-feature', requireAuth, requireGuildAccess,
     auditFeatureAccess('newFeature'), (req, res) => {
     
     const access = checkFeatureAccess(guildId, 'newFeature');
     if (!access.allowed) {
       return res.status(403).json({ error: access.message });
     }
   });
   ```

4. **Add data validation** if applicable:
   ```javascript
   if (data.newFeatureField) {
     const access = checkFeatureAccess(guildId, 'newFeature');
     if (!access.allowed) {
       errors.push('New feature requires Pro or Elite plan');
       delete sanitizedData.newFeatureField;
     }
   }
   ```

5. **Update plan configurations** in `src/premium/plans.js`:
   ```javascript
   features: {
     newFeature: true // for Pro plan
   }
   ```

## Security Considerations

- **Never trust client-side enforcement alone** - Always validate on the server
- **Sanitize all user input** - Remove premium-only fields before saving
- **Log access attempts** - Detect and respond to bypassing attempts
- **Regularly audit** - Review enforcement logs for violations
- **Test downgrade scenarios** - Ensure features are properly disabled on plan changes

## Troubleshooting

### Feature still accessible after downgrade

1. Check if premium data is properly initialized
2. Verify `getPremiumStatus()` returns correct plan
3. Clear any cached feature availability
4. Reload the page to re-apply UI enforcement

### UI shows locked but API allows access

1. Check API enforcement middleware is applied
2. Verify feature requirements in `FEATURE_REQUIREMENTS`
3. Test API endpoint directly with plan check

### Data saved despite enforcement

1. Check data validation is called before saving
2. Verify sanitized data is used, not raw request body
3. Review data layer enforcement logic

## Support

For questions or issues with premium enforcement:
- Review this documentation
- Check audit logs for violations
- Test with different plan tiers
- Contact development team if enforcement is bypassed
