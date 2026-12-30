# Dashboard Quick Reference

## 🎯 New Dashboard Structure

### Navigation (9 Sections)

1. **🏠 Overview** (Default) - Your command center
2. **⚔️ Tournaments** - Create, manage, export tournaments
3. **⚙️ Automations** - Auto-start/end tournaments (Premium)
4. **🏅 Leaderboard** - Player rankings
5. **📊 Analytics** - Historical data and exports
6. **📜 Activity Log** - Full action history
7. **🤖 Bot Status** - Health monitoring
8. **💎 Premium Plans** - Upgrade and usage tracking
9. **🪝 Webhooks** - Event notifications (Pro+)

---

## ✨ What's New

### Overview Section
- **Quick Stats:** Tournaments, players, verified users
- **Recent Activity:** Last 5 actions at a glance
- **Quick Actions:** Jump to common tasks

### Activity Log
- **Full History:** All guild actions with timestamps
- **Icons:** Visual indicators for each action type
- **Clear Function:** Remove old logs

### Onboarding Banner
- **Progress Tracker:** 3-step setup guide
- **Auto-dismiss:** Hides after completion
- **Can dismiss:** Click X to hide permanently

### Better Mobile Experience
- **Responsive Grid:** Adapts to all screen sizes
- **Touch-Friendly:** Larger buttons on mobile
- **Sidebar Overlay:** Slides in/out smoothly

---

## 🚀 Quick Actions

### Create Tournament
1. Go to Overview → Click "Create Tournament"
2. Or: Tournaments → Click "+ Create New"

### View Activity
1. Click "📜 Activity Log" in sidebar
2. See all recent actions
3. Click "Clear Log" to remove history

### Export Tournament Data
1. Tournaments → Click "Manage" on tournament
2. Go to "Settings" tab
3. Click "Export CSV" or "Export Excel"

### Check Usage
1. Click "💎 Premium Plans"
2. View usage bars at top
3. See tournaments used vs limit

---

## 📱 Mobile Tips

- **Open Menu:** Tap ☰ icon (top left)
- **Close Menu:** Tap outside sidebar or backdrop
- **Switch Sections:** Tap menu item (auto-closes menu)
- **Scroll Content:** Swipe up/down in main area

---

## 🎨 Visual Improvements

### Active Navigation
- Left border indicates active section
- Translucent background vs solid color
- Better contrast on all screens

### Sticky Header
- Header stays visible when scrolling
- Blurred background effect
- Server name always visible

### Usage Bars
- Green: Under 70%
- Yellow: 70-90%
- Red: Over 90%

---

## 🔧 Keyboard Shortcuts

None currently - all actions are click/tap based

---

## ⚠️ Important Notes

1. **Onboarding:** Shows once, dismissible
2. **Activity Log:** Stored per guild
3. **Overview Stats:** Updates when switching guilds
4. **Animations:** Powered by Anime.js (requires internet)

---

## 🐛 Troubleshooting

### Dashboard Won't Load
- Check browser console for errors
- Verify you're logged in
- Try refreshing page

### Sections Don't Switch
- Check JavaScript is enabled
- Clear browser cache
- Check console for errors

### Mobile Menu Stuck
- Tap outside sidebar
- Refresh page
- Check z-index conflicts

### Stats Show Zero
- Verify guild is selected
- Check if tournaments exist
- Refresh data with "Sync" button

---

## 📊 API Endpoints (For Developers)

- `GET /api/tournaments?guild={id}` - Tournament list
- `GET /api/activity?guild={id}&limit={n}` - Activity log
- `POST /api/activity/clear?guild={id}` - Clear log
- `GET /api/verification/stats?guild={id}` - Verified count
- `GET /api/tournaments/{id}/export?guild={id}&format={csv|excel}` - Export data

---

## 🎓 Best Practices

1. **Start with Overview** - Get the big picture
2. **Check Activity Log** - Monitor changes
3. **Use Exports** - Backup tournament data
4. **Monitor Usage** - Stay within plan limits
5. **Dismiss Onboarding** - Once you're familiar

---

**Last Updated:** February 3, 2026  
**Dashboard Version:** Merged Final v1.0
