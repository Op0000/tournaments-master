# Dashboard Refactor - Modular Architecture Guide

> **Historical snapshot — not current product documentation.** This file records implementation or validation notes from an earlier version. For current setup and behavior, use [README.md](README.md), [INDEX.md](INDEX.md), and the current source. Verify commands, limits, environment variables, and deployment steps before relying on details below.

## Overview

The Tournaments Master dashboard has been completely refactored from a monolithic 2119-line HTML file into a modular, maintainable architecture with:

- **One main dashboard shell** (`dashboard-refactored.html`) - Layout, navigation, and styling
- **Separate section files** - Individual modules for each dashboard page
- **Modular JavaScript** - Separate script files for loader, sections, and webhooks
- **Dynamic content loading** - Sections load on-demand as users navigate
- **Persistent sidebar** - Navigation remains visible across all sections

## File Structure

```
src/dashboard/views/
├── dashboard-refactored.html          # Main dashboard shell (NEW - ACTIVE)
├── dashboard.html                     # Old monolithic dashboard (archived)
├── dashboard-v2.html                  # Old duplicate (archived)
├── dashboard/
│   └── sections/
│       ├── tournaments.html           # Tournament management section
│       ├── automations.html           # Automations & triggers section
│       ├── leaderboard.html           # Global leaderboard section
│       ├── analytics.html             # Analytics dashboard section
│       ├── bot-status.html            # Bot system health section
│       ├── premium.html               # Premium plans section
│       └── webhooks.html              # Webhooks configuration section
└── js/
    ├── dashboard-loader.js            # Core loader and navigation (NEW)
    ├── dashboard-sections.js          # Section handlers and logic (NEW)
    └── dashboard-webhooks.js          # Webhook management (NEW)
```

## Architecture Details

### Main Shell: `dashboard-refactored.html`

**Purpose**: Layout, styling, and modal definitions

**Includes**:
- CSS variables and base styles (dark theme)
- Persistent sidebar with navigation buttons
- Main content area with sections container
- Guild selector
- Alert container
- Modal templates (welcome, tournament management, webhooks)
- Script tags for loader, sections, and webhooks

**Key Features**:
- Fixed sidebar (collapsible on mobile)
- Responsive grid layout
- Consistent theming with CSS variables
- Modal system for dialogs
- Sticky header with guild info

### Section Files: `dashboard/sections/*.html`

**Purpose**: Individual section content without layout or styling

**Structure**: Each file contains:
```html
<section id="section-name" class="section">
  <!-- Section-specific HTML content -->
</section>
```

**Files**:
- `tournaments.html` - Tournament list and creation
- `automations.html` - Automation triggers
- `leaderboard.html` - Player rankings
- `analytics.html` - Activity and statistics
- `bot-status.html` - System health
- `premium.html` - Plan information
- `webhooks.html` - Webhook configuration

### JavaScript Modules

#### `dashboard-loader.js` (Core)
**Responsibilities**:
- Initialize dashboard on page load
- Check authentication
- Load user guilds
- Handle section navigation (dynamic loading)
- Manage sidebar toggling (mobile)
- Alert/notification system
- Section lifecycle management

**Key Functions**:
- `navigateToSection(sectionName)` - Load and display a section
- `loadSectionHTML(sectionName)` - Fetch section HTML file
- `checkAuth()` - Verify user authentication
- `loadGuilds()` - Fetch available guilds
- `switchGuild()` - Change active guild

#### `dashboard-sections.js` (Section Logic)
**Responsibilities**:
- Tournament management (CRUD operations)
- Automations handling
- Analytics data loading and visualization
- Leaderboard display
- Bot status monitoring
- Premium plan information

**Key Functions**:
- `initTournaments()` / `refreshTournaments()`
- `initAnalytics()` / `refreshAnalytics()`
- `initLeaderboard()` / `refreshLeaderboard()`
- `initBotStatus()` / `refreshBotStatus()`
- `initPremium()` / `refreshPremium()`
- `initAutomations()` / `refreshAutomations()`

#### `dashboard-webhooks.js` (Webhooks)
**Responsibilities**:
- Webhook CRUD operations
- Webhook testing
- Log viewing and clearing
- Event configuration

**Key Functions**:
- `loadWebhooks()` - Fetch and display webhooks
- `openWebhookCreateModal()` - Show webhook creation form
- `saveWebhook()` - Create new webhook
- `openWebhookDetails()` - View webhook info and logs
- `testWebhookSingle()` - Test webhook delivery

## Navigation Flow

```
User loads /dashboard
    ↓
dashboard-loader.js initializes
    ↓
checkAuth() verifies session
    ↓
loadGuilds() fetches available servers
    ↓
loadInitialSection() loads default (tournaments)
    ↓
navigateToSection() dynamically loads section HTML
    ↓
Section init function (e.g., initTournaments()) called
    ↓
Section-specific functions handle data loading & rendering
```

## Section Initialization Pattern

Each section follows a consistent pattern:

```javascript
// 1. Async init function called when section loads
async function initSectionName() {
  console.log('Initializing Section Name...');
  await refreshSectionName();
}

// 2. Refresh function loads data and renders
async function refreshSectionName() {
  if (!currentGuildId) return;
  
  try {
    // Fetch data from API
    const res = await fetch(`/api/endpoint?guild=${currentGuildId}`);
    const data = await res.json();
    
    // Render content
    const container = document.getElementById('containerElement');
    container.innerHTML = renderTemplate(data);
  } catch (err) {
    showAlert('Error message', 'error');
  }
}

// 3. Helper functions for specific actions
async function actionFunction() {
  // Handle user interactions
}
```

## Migration from Old Dashboard

**What Changed**:
- ✅ Monolithic file split into modules
- ✅ Persistent sidebar (no reload on navigation)
- ✅ Dynamic section loading
- ✅ Cleaner code organization
- ✅ Easier to maintain and extend

**What Stayed the Same**:
- ✅ All functionality and features
- ✅ API endpoints (no backend changes)
- ✅ Styling and dark theme
- ✅ User authentication
- ✅ Guild selection
- ✅ Data handling

**Backward Compatibility**:
- Authentication unchanged
- All API calls use same endpoints
- No breaking changes to data flow
- Session handling identical

## Extending the Dashboard

### Adding a New Section

1. **Create section HTML file**:
   ```html
   <!-- src/dashboard/views/dashboard/sections/new-section.html -->
   <section id="new-section" class="section">
     <h2>New Section</h2>
     <div id="newSectionContainer"></div>
   </section>
   ```

2. **Register in loader**:
   ```javascript
   // Add to SECTIONS object in dashboard-loader.js
   const SECTIONS = {
     'new-section': 'dashboard/sections/new-section.html',
     // ...
   };
   ```

3. **Add initialization in sections.js**:
   ```javascript
   async function initNewSection() {
     console.log('Initializing New Section...');
     await refreshNewSection();
   }

   async function refreshNewSection() {
     if (!currentGuildId) return;
     // Load and render content
   }
   ```

4. **Add sidebar button** (in dashboard-refactored.html):
   ```html
   <button class="sidebar-item" data-section="new-section" 
           onclick="navigateToSection('new-section')">
     <span>🆕</span> New Section
   </button>
   ```

### Adding Modal Functionality

Create modal content dynamically:
```javascript
function createMyModal() {
  const modal = document.getElementById('myModal');
  modal.innerHTML = `
    <div class="modal-content">
      <!-- Modal HTML -->
    </div>
  `;
}

function openMyModal() {
  createMyModal();
  document.getElementById('myModal').classList.add('active');
}
```

## Performance Optimizations

- **Lazy Loading**: Sections load only when navigated to
- **Minimal Redraws**: Section DOM updates only when needed
- **Efficient Routing**: No full page reloads, URL updates with history.replaceState()
- **Responsive Images**: Avatar and icon optimization
- **CSS Efficiency**: Minimal selectors, scoped styles via grid/flex

## Mobile Responsiveness

The dashboard is fully responsive with:
- Collapsible sidebar (< 1024px)
- Backdrop overlay for mobile navigation
- Flexible grid layouts
- Touch-friendly button sizes
- Optimized spacing on small screens

## Debugging & Development

**Enable Console Logging**:
```javascript
// Already included, check browser console for initialization logs
navigateToSection('tournaments'); // Logs to console
```

**Check Network Activity**:
- Monitor `/api/` calls in Network tab
- Verify section HTML files load (dashboard/sections/*.html)
- Check JavaScript file loads (js/*.js)

**Common Issues**:
- Section not loading? Check SECTIONS registry in dashboard-loader.js
- Functions not found? Verify script load order (loader → sections → webhooks)
- API errors? Check guild selection and network connectivity

## Future Improvements

Planned enhancements:
- [ ] Add caching for frequently accessed sections
- [ ] Implement real-time updates with WebSockets
- [ ] Add dark/light theme toggle
- [ ] Enhance mobile navigation UX
- [ ] Add keyboard shortcuts
- [ ] Implement undo/redo for changes
- [ ] Add export/import functionality

## Server Configuration

**Updated Routes** (src/dashboard/server.js):
```javascript
app.get('/dashboard', (_, res) => {
  res.set('Cache-Control', 'no-store');
  res.sendFile(path.join(__dirname, 'views', 'dashboard-refactored.html'));
});

app.get('/dashboard.html', (_, res) => {
  res.set('Cache-Control', 'no-store');
  res.sendFile(path.join(__dirname, 'views', 'dashboard-refactored.html'));
});
```

No API changes - all backend routes remain identical.

## Summary

This refactor transforms the dashboard from a 2119-line monolith into a scalable, modular system:

- **Maintainability** ✅ - Easy to locate and modify specific functionality
- **Scalability** ✅ - Simple to add new sections and features
- **Performance** ✅ - Lazy loading and efficient rendering
- **User Experience** ✅ - Smooth navigation without page reloads
- **Code Quality** ✅ - Clear separation of concerns
- **Compatibility** ✅ - All existing functionality preserved

The new architecture prioritizes readability, maintainability, and future extensibility while maintaining 100% backward compatibility with existing features and data.
