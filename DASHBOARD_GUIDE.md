# Tournaments Master Dashboard Guide

## 🎯 Overview

The **Tournaments Master Dashboard** is a comprehensive web-based management system for Discord tournament communities. It bypasses Discord's rate limits by providing all features through an intuitive web interface instead of slash commands.

### Key Features

✅ **Complete Tournament Management**
- Create, edit, delete tournaments
- Set max players, group divisions, prizes
- Change tournament status (open/started/ended)
- View player lists and manage participants

✅ **Player Management**
- Add/remove players from tournaments
- Kick specific players
- View all participants in real-time
- Track player participation across tournaments

✅ **Points & Leaderboard System**
- Automatic leaderboard with top 100 players
- Edit individual player points
- Award/remove points manually
- Real-time updates

✅ **Mobile-First Design**
- Fully responsive (mobile, tablet, desktop)
- Touch-friendly buttons and inputs
- Smooth animations and transitions
- Fast, lightweight interface

✅ **No Rate Limits**
- Unlimited API calls (no Discord restrictions)
- Instant updates across all operations
- Scalable for large communities

---

## 🚀 Getting Started

### 1. Access the Dashboard

**Home Page:** `http://localhost:9016/` (or your configured domain)
**Dashboard:** `http://localhost:9016/dashboard.html`

### 2. Load Your Guild

1. Go to the dashboard
2. Find your **Guild ID** in Discord:
   - Enable Developer Mode (Settings → Advanced → Developer Mode)
   - Right-click your server → Copy Guild ID
3. Paste it into the Guild ID input field
4. Click "Load Guild"

Once loaded, you'll see:
- Guild name and icon
- Number of tournaments
- Total player count
- Guild overview statistics

---

## 📋 Tournament Management

### Creating a Tournament

1. Click **"+ Create Tournament"** button
2. Fill in the following fields:
   - **Tournament ID** ⭐ Required - Unique identifier (lowercase, hyphens/numbers only)
   - **Name** - Display name for the tournament
   - **Description** - Rules, format, details
   - **Max Players** - Set 0 for unlimited
   - **Number of Groups** - For bracket divisions
   - **Prize/Reward** - Prize pool or rewards (optional)
3. Click **"Save Tournament"**

### Editing a Tournament

1. Find the tournament in the list
2. Click **"✏️ Edit"** button
3. Update any field
4. Click **"Save Changes"**

### Managing a Tournament

Click **"⚙️ Manage"** to access:

#### Details Tab
- Edit name, description, prize
- Adjust max slots and groups
- All settings persist immediately

#### Players Tab
- View all registered players
- Add new players by Discord ID
- Kick players individually
- Player list auto-updates

#### Actions Tab
- Change tournament status:
  - 🟢 **Open** - Accepting new players
  - 🔵 **Started** - Tournament in progress
  - 🔴 **Ended** - Tournament completed
- Delete tournament (irreversible)

---

## 👥 Player Management

### Adding Players

**Method 1: Through Web Dashboard**
1. Open tournament
2. Go to "Players" tab
3. Enter player's Discord ID
4. Click "Add"

**Method 2: Discord Slash Command**
```
/tournament join [tournament-id]
```

### Removing/Kicking Players

1. Click "⚙️ Manage" on tournament
2. Go to "Players" tab
3. Click "🚫 Kick" next to player name
4. Confirm removal

---

## 🏅 Leaderboard & Points

### Viewing the Leaderboard

1. Click **"🏅 Leaderboard"** in navigation
2. See top 100 players ranked by points
3. Top 3 have special badges (🥇 🥈 🥉)

### Awarding Points

**Through Dashboard:**
1. Go to Leaderboard
2. Click "✏️ Edit" on a player
3. Set their point total
4. Click "Save Points"

**Through Discord Slash Command:**
```
/points add @player [amount]
/points remove @player [amount]
```

### Bulk Point Management

Import/export points data by:
1. Exporting leaderboard (Save as CSV)
2. Modify points externally
3. Re-import through API (advanced)

---

## 🤖 Bot Status

### Real-Time Monitoring

Click **"🤖 Bot Status"** to see:
- Bot online status
- Bot username/tag
- Number of connected guilds
- Current ping (latency)
- Uptime duration
- Memory usage

Auto-refreshes every time you visit the tab.

---

## 💾 Data & Storage

### File Storage

All guild data stored in: `data/[GUILD_ID].json`

Structure:
```json
{
  "guildId": "123456789",
  "tournaments": {
    "tournament-id": {
      "id": "tournament-id",
      "name": "Tournament Name",
      "description": "...",
      "lifecycle": "open",
      "maxSlots": 32,
      "groups": 4,
      "players": ["userId1", "userId2"],
      "prize": "Prize description",
      "createdAt": "2025-01-03T12:00:00.000Z"
    }
  },
  "points": {
    "userId": 1500,
    "userId2": 1200
  }
}
```

### Backup Recommendations

- Regularly back up the `data/` directory
- Export leaderboards periodically
- Keep version control of important tournaments

---

## 🔐 Security

### Guild Protection

- Data is **guild-specific** - each guild has isolated data
- No authentication required (assumes trusted admins)
- For public access, consider:
  - IP whitelisting
  - Reverse proxy with auth (Cloudflare, nginx)
  - Discord OAuth integration (advanced)

### Best Practices

1. ✅ Only share dashboard URL with trusted admins
2. ✅ Regularly back up the `data/` directory
3. ✅ Use strong server passwords
4. ✅ Keep bot token secure in `.env`
5. ✅ Monitor server logs for suspicious activity

---

## 🎨 UI/UX Features

### Responsive Design

- **Desktop**: Full-width layout with all features visible
- **Tablet**: Optimized grid layout
- **Mobile**: Single-column, touch-optimized buttons

### Navigation

- Tab bar for easy section switching
- Floating buttons stay accessible
- Quick access to main features
- Breadcrumb-style modal titles

### Visual Feedback

- ✅ Success alerts (green)
- ❌ Error alerts (red)
- ℹ️ Info alerts (blue)
- Auto-dismiss after 5 seconds

### Accessibility

- Large touch targets (min 44px)
- High contrast colors
- Clear typography hierarchy
- Keyboard navigation support

---

## 🔧 Advanced Features

### API Endpoints

The dashboard uses REST API endpoints:

**Tournament Management**
```
GET    /api/tournaments?guild={guildId}
GET    /api/tournaments/{id}?guild={guildId}
POST   /api/tournaments?guild={guildId}
PATCH  /api/tournaments/{id}?guild={guildId}
DELETE /api/tournaments/{id}?guild={guildId}
```

**Player Management**
```
POST   /api/tournaments/{id}/players?guild={guildId}
DELETE /api/tournaments/{id}/players/{userId}?guild={guildId}
```

**Points System**
```
GET    /api/leaderboard?guild={guildId}
PATCH  /api/points/{userId}?guild={guildId}
POST   /api/points/{userId}?guild={guildId}
```

**Guild Info**
```
GET    /api/guild?guild={guildId}
GET    /api/status
```

### Custom Styling

Edit `src/dashboard/views/dashboard.html` CSS variables:

```css
:root {
  --primary: #3b82f6;        /* Main color */
  --secondary: #8b5cf6;      /* Accent color */
  --success: #10b981;        /* Success green */
  --danger: #ef4444;         /* Error red */
  --dark-bg: #0f172a;        /* Background */
  --card-bg: #1e293b;        /* Card background */
}
```

---

## 🐛 Troubleshooting

### Guild Not Loading

**Issue**: "Guild not found" error

**Solutions**:
- Verify Guild ID is correct (right-click server, copy ID)
- Ensure bot is in the guild
- Check `.env` file is loaded
- Restart the bot

### Players Not Saving

**Issue**: Added players disappear after refresh

**Solutions**:
- Check `data/` directory exists
- Verify write permissions on data folder
- Check server logs for errors
- Restart bot and retry

### Dashboard Not Accessible

**Issue**: Can't connect to dashboard

**Solutions**:
- Check `DASHBOARD_PORT` in `.env` (default 9016)
- Verify bot is running (`npm start`)
- Check firewall/ports are open
- Try `http://localhost:9016` (not HTTPS)

### Slow Performance

**Issue**: Dashboard is sluggish

**Solutions**:
- Clear browser cache
- Use a different browser
- Check internet connection
- Reduce number of open tabs
- Upgrade server hardware

---

## 📱 Mobile Optimization Tips

- Save dashboard as bookmarks for quick access
- Use landscape mode for better visibility
- Test on multiple devices
- Enable notifications for updates (future feature)

---

## 🚦 Next Steps

1. **Customize** tournament names and divisions
2. **Train** admins on using the dashboard
3. **Export** initial leaderboard (if migrating)
4. **Promote** the dashboard to your community
5. **Monitor** usage and collect feedback
6. **Iterate** on features based on needs

---

## 📞 Support

For issues or feature requests:

1. Check this guide first
2. Review server logs (`console` output)
3. Test with a fresh guild
4. Check file permissions
5. Review `.env` configuration

---

## 🎉 You're All Set!

Your tournament management system is ready to use. Start creating tournaments and enjoy lag-free administration!

**Happy Tournaments! 🏆**
