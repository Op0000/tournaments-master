# Premium Enforcement Integration Checklist

> **Historical snapshot — not current product documentation.** This file records implementation or validation notes from an earlier version. For current setup and behavior, use [README.md](README.md), [INDEX.md](INDEX.md), and the current source. Verify commands, limits, environment variables, and deployment steps before relying on details below.

## Pre-Deployment Checklist

### 1. Code Integration
- [x] Premium enforcement module created (`src/dashboard/premiumEnforcement.js`)
- [x] UI enforcement script created (`src/dashboard/views/premium-ui-enforcement.js`)
- [x] Dashboard server updated with enforcement middleware
- [x] Feature availability API endpoint added (`/api/features/availability`)
- [ ] Add script tag to dashboard HTML to load `premium-ui-enforcement.js`
- [ ] Initialize enforcement on dashboard load

### 2. Dashboard HTML Updates Required

Add the following to [dashboard.html](src/dashboard/views/dashboard.html):

**Before closing `</body>` tag:**
```html
<!-- Premium UI Enforcement -->
<script src="/views/premium-ui-enforcement.js"></script>
```

**In the main dashboard initialization function (after guild selection):**
```javascript
// After guild is selected and currentGuildId is set
async function onGuildSelected(guildId) {
  currentGuildId = guildId;
  
  // Initialize premium enforcement
  try {
    await premiumUI.initialize(guildId);
  } catch (err) {
    console.error('Failed to initialize premium enforcement:', err);
  }
  
  // Load rest of dashboard data
  refreshDashboard();
}
```

**Add JSON Export Button for Elite Users** (in analytics section):
```html
<!-- After CSV export button -->
<button class="btn btn-secondary" onclick="exportAnalytics('json')" 
  id="jsonExportBtn" style="display: none;">
  Export JSON
</button>
```

### 3. Server Static Files

Ensure the UI enforcement script is served:

```javascript
// In server.js, add if not already present:
app.use('/views', express.static(path.join(__dirname, 'views')));
```

### 4. Testing Plan

#### Test Free Plan
- [ ] Cannot export CSV
- [ ] Cannot export JSON
- [ ] Cannot enable public listings
- [ ] Cannot view activity logs
- [ ] Cannot view analytics
- [ ] Cannot customize embed color
- [ ] Cannot upload banners
- [ ] Cannot enable automation
- [ ] Cannot create webhooks

#### Test Starter Plan
- [ ] Cannot export CSV
- [ ] Cannot export JSON
- [ ] Cannot enable public listings
- [ ] Can view activity logs ✅
- [ ] Can view basic analytics ✅
- [ ] Can customize embed color ✅
- [ ] Cannot upload banners
- [ ] Can schedule tournaments ✅
- [ ] Cannot enable auto-start
- [ ] Cannot create webhooks

#### Test Pro Plan
- [ ] Can export CSV ✅
- [ ] Cannot export JSON
- [ ] Can enable public listings ✅
- [ ] Can view activity logs ✅
- [ ] Can view detailed analytics ✅
- [ ] Can customize embed color ✅
- [ ] Can upload banners ✅
- [ ] Can enable automation ✅
- [ ] Can create webhooks ✅

#### Test Elite Plan
- [ ] Can export CSV ✅
- [ ] Can export JSON ✅
- [ ] Can enable public listings ✅
- [ ] Can view activity logs ✅
- [ ] Can view unlimited analytics ✅
- [ ] Can customize embed color ✅
- [ ] Can upload banners ✅
- [ ] Can customize emojis ✅
- [ ] Can enable automation ✅
- [ ] Can create webhooks ✅

### 5. Error Scenarios to Test

- [ ] Attempt CSV export via direct API call as Free user → 403 Forbidden
- [ ] Attempt to POST tournament with publicListing=true as Free user → Field removed/rejected
- [ ] Attempt to enable automation as Starter user → Rejected
- [ ] Attempt to access activity logs as Free user → 403 Forbidden
- [ ] Attempt to upload banner as Starter user → 403 Forbidden

### 6. Downgrade Scenarios

Test plan downgrade behavior:
- [ ] Pro → Starter: Auto-start disabled, banners removed, exports disabled
- [ ] Starter → Free: Analytics locked, activity logs locked, scheduled tournaments disabled
- [ ] Elite → Pro: JSON export disabled, custom emojis removed

### 7. UI/UX Validation

- [ ] Locked features show 🔒 badge
- [ ] Hover over locked features shows upgrade message
- [ ] Disabled inputs have proper opacity and cursor
- [ ] Premium badges appear on restricted sections
- [ ] Upgrade prompts link to premium section
- [ ] Plan badge displays correctly in header

### 8. Monitoring & Logging

- [ ] Verify audit logs are recording access attempts
- [ ] Monitor for "Premium Violation" warnings in logs
- [ ] Set up alerts for repeated bypass attempts
- [ ] Review logs daily for first week after deployment

### 9. Documentation

- [x] PREMIUM_ENFORCEMENT_GUIDE.md created
- [x] PREMIUM_ENFORCEMENT_COMPLETE.md created
- [ ] Update README.md with enforcement info
- [ ] Update team documentation
- [ ] Create support team guide for enforcement

### 10. Performance Validation

- [ ] Test dashboard load time with enforcement
- [ ] Verify no memory leaks from MutationObserver
- [ ] Check API response times with middleware
- [ ] Monitor database queries for sanitization overhead

## Deployment Steps

1. **Backup Production Data**
   ```bash
   # Backup current guild data
   cp -r data/ data_backup_$(date +%Y%m%d)/
   ```

2. **Deploy Backend Changes**
   - Upload `src/dashboard/premiumEnforcement.js`
   - Upload updated `src/dashboard/server.js`
   - Restart server

3. **Deploy Frontend Changes**
   - Upload `src/dashboard/views/premium-ui-enforcement.js`
   - Update `src/dashboard/views/dashboard.html` with script tag and initialization
   - Clear browser cache

4. **Verify Deployment**
   - Check `/api/features/availability` endpoint works
   - Test one feature from each plan tier
   - Monitor logs for errors

5. **Gradual Rollout** (Optional)
   - Enable for one test guild first
   - Monitor for 24 hours
   - Gradually enable for all guilds

## Post-Deployment Monitoring

### First 24 Hours
- [ ] Monitor error logs for enforcement failures
- [ ] Check user feedback for UX issues
- [ ] Verify audit logs are recording properly
- [ ] Test with real users across plan tiers

### First Week
- [ ] Review bypass attempts in logs
- [ ] Collect user feedback on locked features
- [ ] Monitor support tickets related to enforcement
- [ ] Adjust UI messaging if needed

### Ongoing
- [ ] Weekly review of enforcement logs
- [ ] Monthly audit of plan compliance
- [ ] Quarterly review of feature usage by plan
- [ ] Update enforcement as new features are added

## Rollback Plan

If critical issues arise:

1. **Disable UI Enforcement**
   - Remove `premium-ui-enforcement.js` script tag
   - Features will still be API-enforced but UI won't change

2. **Disable API Enforcement**
   - Comment out middleware in server.js
   - Replace `checkFeatureAccess()` calls with `hasFeature()` (legacy)

3. **Full Rollback**
   - Restore `server.js` from backup
   - Remove enforcement module
   - Restart server

## Support Resources

- **Technical Documentation**: `PREMIUM_ENFORCEMENT_GUIDE.md`
- **Implementation Summary**: `PREMIUM_ENFORCEMENT_COMPLETE.md`
- **Code Location**: `src/dashboard/premiumEnforcement.js`
- **UI Script**: `src/dashboard/views/premium-ui-enforcement.js`

## Contact

For issues during deployment:
- Check error logs in `/logs/`
- Review audit logs for violations
- Test with `NODE_ENV=development` for detailed logging

---

**Status**: Ready for integration and testing
**Last Updated**: 2026-02-03
**Version**: 1.0.0
