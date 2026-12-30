# Dashboard Architecture - Correct Implementation

> **Historical snapshot — not current product documentation.** This file records implementation or validation notes from an earlier version. For current setup and behavior, use [README.md](README.md), [INDEX.md](INDEX.md), and the current source. Verify commands, limits, environment variables, and deployment steps before relying on details below.

## Overview

The dashboard uses a **modular architecture** with separate files for sections, loaders, and server logic.

## File Structure

```
src/dashboard/
├── server.js                          # Express API server
├── auth.js                            # OAuth2 authentication
├── premiumEnforcement.js              # Premium feature gating
└── views/
    ├── index.html                     # Main dashboard container
    ├── dashboard.html                 # (Legacy - DO NOT USE)
    ├── js/
    │   ├── dashboard-loader.js        # Section loading & navigation
    │   ├── dashboard-sections.js      # Section init functions
    │   └── dashboard-webhooks.js      # Webhook-specific logic
    └── dashboard/
        └── sections/
            ├── tournaments.html       # Tournaments section HTML
            ├── automations.html       # Automations section HTML
            ├── analytics.html         # Analytics section HTML
            ├── leaderboard.html       # Leaderboard section HTML
            ├── bot-status.html        # Bot status section HTML
            ├── premium.html           # Premium section HTML
            └── webhooks.html          # Webhooks section HTML
```

## How It Works

### 1. Page Load (dashboard-loader.js)
```javascript
DOMContentLoaded → 
  setupEventListeners() → 
  checkAuth() → 
  loadGuilds() → 
  loadInitialSection()
```

### 2. Section Navigation
```javascript
navigateToSection(sectionName) → 
  loadSectionHTML(sectionName) →  // Loads HTML from /dashboard/sections/
  init{SectionName}()              // Calls section-specific init function
```

### 3. Section Initialization Functions (dashboard-sections.js)

Each section has two functions:
- `init{SectionName}()` - Called once when section is first loaded
- `refresh{SectionName}()` - Called to reload section data

Available functions:
- `initTournaments()` / `refreshTournaments()`
- `initAutomations()` / `refreshAutomations()`
- `initAnalytics()` / `refreshAnalytics()`
- `initLeaderboard()` / `refreshLeaderboard()`
- `initBotStatus()` / `refreshBotStatus()`
- `initPremium()` / `refreshPremium()`
- (Webhooks handled separately in dashboard-webhooks.js)

### 4. Guild Switching
```javascript
switchGuild() → 
  updateGuildHeader() → 
  navigateToSection(activeSection) → 
  re-init section with new guild data
```

## API Endpoints Used

All endpoints are defined in `src/dashboard/server.js`:

### Core Endpoints
| Endpoint | Purpose | Status |
|----------|---------|--------|
| `/api/auth/me` | User authentication & guild list | ✅ Exists |
| `/api/dashboard/overview` | Dashboard metrics | ✅ Exists |
| `/api/verification/stats` | Verified user count | ✅ Exists (added recently) |

### Section Endpoints
| Endpoint | Used By | Status |
|----------|---------|--------|
| `/api/tournaments` | Tournaments | ✅ Exists |
| `/api/activity` | Activity log | ✅ Exists |
| `/api/analytics/report` | Analytics | ✅ Exists |
| `/api/leaderboard` | Leaderboard | ✅ Exists |
| `/api/status` | Bot Status | ✅ Exists |
| `/api/premium/status` | Premium | ✅ Exists |
| `/api/webhooks` | Webhooks | ✅ Exists |

## Current Status

### ✅ What's Working
- Modular section loading from separate HTML files
- Dynamic section navigation via `navigateToSection()`
- Guild switching with data reload
- All init and refresh functions exist
- All required API endpoints exist
- Error handling in most functions
- Loading states in most functions

### ⚠️ Potential Issues to Check

Based on your report that "sections are rendering empty", here are things to verify:

1. **Check if sections are loading properly**:
   - Open browser console (F12)
   - Look for: `✓ Loaded section: tournaments`
   - If missing, section HTML files may not be accessible

2. **Check API responses**:
   - Open Network tab (F12)
   - Look for failed API calls (red entries)
   - Check response data is not empty

3. **Check console errors**:
   - Look for JavaScript errors
   - Check for "Failed to load..." messages

4. **Verify section HTML files exist**:
   - Files should be in: `/dashboard/sections/*.html`
   - Server must serve these files correctly

## Fixes Already Applied (from previous session)

### server.js Fixes
1. ✅ Added `/api/verification/stats` endpoint (line ~332)
2. ✅ Removed activity log premium gating (line ~1430)
3. ✅ All endpoints have error handling

### dashboard-sections.js Status
All init/refresh functions already have:
- ✅ Error handling with try-catch
- ✅ Loading states where appropriate  
- ✅ Empty state messages
- ✅ Console logging
- ✅ User-friendly error alerts

## Testing Checklist

### 1. Verify Section Files Load
```javascript
// In browser console:
fetch('/dashboard/sections/tournaments.html')
  .then(r => r.text())
  .then(html => console.log('HTML length:', html.length))
```

Expected: Should show HTML length (not 404 or empty)

### 2. Verify API Endpoints
```javascript
// Test dashboard overview
fetch('/api/dashboard/overview?guild=YOUR_GUILD_ID')
  .then(r => r.json())
  .then(data => console.log('Overview:', data))
```

Expected: Should return `{ metrics: {...}, analytics: {...} }`

### 3. Check Section Initialization
```javascript
// In browser console, after navigating to a section:
console.log('Current guild:', currentGuildId);
console.log('Current premium:', currentPremiumStatus);

// Manual refresh:
await refreshTournaments();
await refreshAnalytics();
```

### 4. Check if Sections Exist in DOM
```javascript
// List all loaded sections
document.querySelectorAll('section').forEach(s => 
  console.log('Section loaded:', s.id)
);
```

Expected: Should show `tournaments`, `analytics`, etc.

## Common Issues & Solutions

### Issue: "Section HTML Not Loading"
**Symptom**: Console shows "Failed to load {section}"
**Solution**: Check server.js routes for static file serving:
```javascript
app.use('/dashboard/sections', express.static(path.join(__dirname, 'views/dashboard/sections')));
```

### Issue: "Data Not Rendering"
**Symptom**: Section loads but shows empty
**Solution**: Check:
1. API returns data (Network tab)
2. DOM elements exist (`getElementById` finds elements)
3. No JavaScript errors in console

### Issue: "Guild Not Set"
**Symptom**: `currentGuildId` is empty
**Solution**: Check `/api/auth/me` returns guilds array

### Issue: "403 Forbidden"
**Symptom**: API calls return 403
**Solution**: Check session authentication and `requireAuth` middleware

## Next Steps

1. **Test in browser**:
   - Open dashboard
   - Check browser console for errors
   - Verify sections load when clicked
   - Check Network tab for API responses

2. **Report specific errors**:
   - Which sections show empty?
   - What do browser console logs show?
   - Are there Network tab errors?
   - Do section HTML files load?

3. **If sections still empty**:
   - Provide console.log output
   - Provide Network tab screenshot
   - Check if `/dashboard/sections/*.html` files are accessible

## Key Difference from Previous Work

**IMPORTANT**: The previous fixes were applied to `dashboard.html` (a legacy monolithic file). The actual live dashboard uses:
- `index.html` (main container)
- `dashboard-loader.js` (navigation)
- `dashboard-sections.js` (logic)
- Individual section HTML files

The fixes need to be verified in **dashboard-sections.js**, not the monolithic dashboard.html!

