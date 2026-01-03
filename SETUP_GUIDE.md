# Tournaments Master Bot - Complete Setup Guide

A powerful Discord tournament management bot with a full-featured web dashboard. Bypass Discord rate limits with unlimited API operations!

## 🌟 What's Included

### Discord Bot Features
- ⚡ Slash commands for basic tournament operations
- 🎮 Player joining/leaving system
- 📊 Points & leaderboard tracking
- 🔔 Tournament announcements

### Web Dashboard Features
- 🎯 **Complete Tournament Management** - Create, edit, delete, manage all tournament aspects
- 👥 **Player Management** - Add, remove, track thousands of players without rate limits
- 🏅 **Leaderboard System** - Top 100 players, edit points, award achievements
- 📱 **Mobile-First Design** - Works perfectly on phones, tablets, and desktops
- ⚙️ **Real-Time Updates** - Instant feedback on all operations
- 🔐 **Guild-Isolated Data** - Each server manages its own tournaments independently
- 📈 **Scalable** - Handle large communities with thousands of players

---

## 📋 Quick Start

### Prerequisites
- Node.js 16+ installed
- Discord bot created at https://discord.com/developers/applications
- Discord server to test in

### 1. Installation

```bash
# Clone or download the project
cd tournaments-bot

# Install dependencies
npm install

# Create .env file with required values
```

### 2. Configure .env

Copy and fill in your values:

```env
# Discord Bot Token
DISCORD_TOKEN=your_bot_token_here

# Discord App/Client ID
CLIENT_ID=your_client_id_here

# Owner ID (your Discord user ID)
OWNER_ID=your_user_id_here

# Status notifications (optional)
STATUS_GUILD_ID=your_guild_id_here
STATUS_CHANNEL_ID=your_channel_id_here

# Dashboard settings (optional)
DASHBOARD_PORT=9016
DASHBOARD_GUILD_ID=your_guild_id_here

# Custom emojis (optional, use standard emojis if not available)
EMOJI_ONLINE=🟢
EMOJI_RESTART=🔄
EMOJI_OFFLINE=🔴
```

### 3. Start the Bot

```bash
npm start
```

You'll see:
```
🤖 Logged in as YourBot#1234
🌐 Dashboard running on port 9016
```

### 4. Access the Dashboard

Open: **http://localhost:9016/**

---

## 🎯 Core Features

### Tournament Management (No Rate Limits!)

Create unlimited tournaments with:
- Unique tournament IDs
- Custom names & descriptions
- Player slot limits
- Group/bracket divisions
- Prize information
- Status tracking (open/started/ended)

### Player Management

Manage thousands of players:
- Add players by Discord ID
- Remove/kick players
- View all participants
- Track registrations
- Auto-update player lists

### Points & Rankings

Award and track points:
- Automatic top 100 leaderboard
- Edit individual player points
- Award bonus points
- Remove penalty points
- Real-time ranking updates

### Admin Controls

Full administrative features:
- Edit all tournament settings
- Manage player lists
- Change tournament status
- Delete tournaments
- Bulk operations (coming soon)

---

## 🚀 Architecture

### Backend Structure

```
src/
├── index.js                    # Bot bootstrap & Discord client
├── commands/                   # Slash commands
│   ├── tournament.js          # Tournament commands
│   ├── points.js              # Points system
│   ├── leaderboard.js         # Leaderboard display
│   ├── control.js             # Owner controls
│   ├── help.js                # Help command
│   └── utility.js             # Utility commands
├── dashboard/
│   ├── server.js              # Express API server
│   └── views/
│       ├── index.html         # Home page
│       └── dashboard.html     # Main dashboard
├── interactions/
│   └── buttons.js             # Button click handlers
├── storage/
│   └── guildStore.js          # Data persistence (JSON)
└── utils/
    ├── statusNotifier.js      # Status logging
    └── restartFlag.js         # Restart flag management

data/
└── [GUILD_ID].json            # Guild data storage
```

### Data Flow

```
User Input (Web)
    ↓
API Endpoint (Express)
    ↓
Storage Layer (guildStore.js)
    ↓
JSON Files (data/)
    ↓
Web Dashboard Display
```

---

## 📖 Usage Guide

### For Community Admins

1. **Load your guild** in dashboard (right-click server → Copy Guild ID)
2. **Create tournaments** with desired settings
3. **Add players** by Discord ID or have them use `/tournament join`
4. **Manage participants** - kick, view, or update anytime
5. **Award points** via leaderboard interface
6. **Change status** as tournament progresses
7. **View statistics** in guild overview

### For End Users

Via Discord Bot Commands:
```
/tournament create [tournament-id]    # Create tournament
/tournament list                       # List all tournaments
/tournament join [tournament-id]       # Join tournament
/tournament leave [tournament-id]      # Leave tournament

/points view @user                     # Check points
/leaderboard                           # View top players
```

Via Web Dashboard:
- All admin features available
- No Discord rate limits
- Instant UI updates
- Mobile-friendly interface

---

## 🔧 Configuration

### Environment Variables

Required:
- `DISCORD_TOKEN` - Bot token from Discord Developer Portal
- `CLIENT_ID` - Application ID

Optional:
- `OWNER_ID` - User ID for control command access
- `STATUS_GUILD_ID` - Guild for status notifications
- `STATUS_CHANNEL_ID` - Channel for status messages
- `DASHBOARD_PORT` - Port for web server (default: 9016)
- `DASHBOARD_GUILD_ID` - Guild for dashboard API access
- `EMOJI_*` - Custom emoji IDs for status messages

### Dashboard Port

Default: **9016**

Change in `.env`:
```env
DASHBOARD_PORT=3000
```

Access at: `http://localhost:3000/`

---

## 📊 Data Storage

Guild data stored as JSON:
- Location: `data/[GUILD_ID].json`
- Persists between restarts
- Human-readable format
- Easy to backup/restore

Structure:
```json
{
  "guildId": "123...",
  "tournaments": {
    "tournament-id": {
      "id": "tournament-id",
      "name": "Tournament Name",
      "description": "Details",
      "lifecycle": "open",
      "maxSlots": 32,
      "groups": 4,
      "players": ["userId1", "userId2"],
      "prize": "Prize info",
      "createdAt": "2025-01-03T..."
    }
  },
  "points": {
    "userId1": 1500,
    "userId2": 1200
  }
}
```

### Backup Data

Regularly backup the `data/` directory:

```bash
# Linux/Mac
cp -r data/ backups/data-backup-$(date +%Y%m%d).tar.gz

# Windows PowerShell
Copy-Item -Path data -Destination "backups/data-backup-$(Get-Date -Format yyyyMMdd)" -Recurse
```

---

## 🎨 Customization

### Dashboard Styling

Edit color scheme in `src/dashboard/views/dashboard.html`:

```css
:root {
  --primary: #3b82f6;        /* Primary blue */
  --secondary: #8b5cf6;      /* Purple accent */
  --success: #10b981;        /* Green */
  --danger: #ef4444;         /* Red */
  --dark-bg: #0f172a;        /* Dark background */
  --card-bg: #1e293b;        /* Card background */
}
```

### Bot Status Messages

Customize in `src/utils/statusNotifier.js`:

```javascript
// Example: Change status activity
const activities = [
  { name: "Your custom status", type: ActivityType.Listening },
  // Add more...
];
```

### Slash Commands

Modify command options in `src/commands/`:
- Add new subcommands
- Change option types
- Update descriptions
- Add validations

---

## 🔐 Security Considerations

### Public Deployment

For production deployment:

1. **Use Reverse Proxy**
   - Nginx/Apache to expose dashboard safely
   - Add SSL/TLS certificates
   - Enable CORS appropriately

2. **Authentication** (Advanced)
   - Implement Discord OAuth
   - Add session management
   - Restrict to guild members

3. **Rate Limiting**
   - Add API rate limiting
   - Implement request validation
   - Monitor for abuse

### Data Protection

- ✅ Data is guild-isolated
- ✅ No passwords stored
- ✅ Regular backups recommended
- ✅ Consider encryption for sensitive data

---

## 🐛 Troubleshooting

### Bot Won't Start

```
Error: Cannot find module 'discord.js'
```

**Solution:**
```bash
npm install
```

### Dashboard Not Accessible

```
Error: Connection refused on port 9016
```

**Solutions:**
1. Check bot is running (`npm start`)
2. Verify port not in use: `netstat -an | grep 9016`
3. Change `DASHBOARD_PORT` in `.env`

### Guild Data Not Loading

**Solutions:**
1. Verify Guild ID is correct
2. Check `data/` directory exists
3. Ensure read/write permissions
4. Check browser console for errors

### Players Not Saving

**Solutions:**
1. Check file system write permissions
2. Verify `data/` directory writeable
3. Check server disk space
4. Review server logs for errors

### Rate Limits Still Occurring

⚠️ Rate limits only apply to Discord bot commands, not dashboard!

Use the dashboard instead:
- Create tournaments (web instead of `/tournament create`)
- Add players (web instead of `/tournament join`)
- Award points (web instead of `/points add`)

---

## 📈 Scaling Tips

### For Large Communities (10k+ players)

1. **Database Migration**
   - Consider SQLite or PostgreSQL
   - Modify `src/storage/guildStore.js`
   - Add indexing for fast queries

2. **API Optimization**
   - Implement pagination for leaderboards
   - Cache tournament data
   - Add search/filter endpoints

3. **Dashboard Enhancement**
   - Virtual scrolling for large lists
   - Lazy loading for data
   - Export/import features

### Performance Optimization

- Monitor memory usage (displayed in bot status)
- Archive old tournaments
- Prune inactive players
- Implement request caching

---

## 📚 API Reference

Full API documentation: See **DASHBOARD_GUIDE.md**

Quick endpoints:

```javascript
// Tournaments
GET    /api/tournaments?guild={id}
POST   /api/tournaments?guild={id}
PATCH  /api/tournaments/{id}?guild={id}
DELETE /api/tournaments/{id}?guild={id}

// Players
POST   /api/tournaments/{id}/players?guild={id}
DELETE /api/tournaments/{id}/players/{userId}?guild={id}

// Points
GET    /api/leaderboard?guild={id}
PATCH  /api/points/{userId}?guild={id}

// Info
GET    /api/guild?guild={id}
GET    /api/status
```

---

## 🤝 Contributing

Want to add features?

1. Create a new command in `src/commands/`
2. Add API endpoints to `src/dashboard/server.js`
3. Update dashboard UI if needed
4. Test thoroughly
5. Share improvements!

---

## 📝 Version History

**v2.0.0** (Current)
- ✨ Full web dashboard
- 📱 Mobile-first design
- 🚀 No Discord rate limits
- 💾 File-based storage
- 🎯 Complete tournament management

**v1.0.0**
- Basic Discord slash commands
- Manual tournament management
- Simple status notifications

---

## 🆘 Need Help?

1. **Check Logs**
   - Review console output for errors
   - Check `data/` directory exists

2. **Verify Setup**
   - Confirm `.env` has all required values
   - Verify Discord app has correct scopes
   - Test bot is in your server

3. **Test Manually**
   - Try creating tournament via dashboard
   - Check if data file was created
   - Verify API responses

4. **Common Issues**
   - Guild ID wrong → Get from right-clicking server
   - Token invalid → Regenerate in Developer Portal
   - Port in use → Change `DASHBOARD_PORT`

---

## 📄 Files Reference

| File | Purpose |
|------|---------|
| `.env` | Configuration (tokens, IDs, settings) |
| `src/index.js` | Bot initialization |
| `src/dashboard/server.js` | API endpoints |
| `src/dashboard/views/dashboard.html` | Main UI |
| `src/storage/guildStore.js` | Data storage |
| `data/[GUILD_ID].json` | Guild data |

---

## 🎉 You're Ready!

Your tournament management system is complete and ready for thousands of players!

**Next Steps:**
1. ✅ Configure `.env`
2. ✅ Start bot: `npm start`
3. ✅ Open dashboard: `http://localhost:9016`
4. ✅ Load your guild
5. ✅ Create first tournament
6. ✅ Invite players
7. ✅ Award points
8. ✅ Manage competitively!

---

## 📞 Support Resources

- Discord bot docs: https://discord.js.org
- Express.js docs: https://expressjs.com
- Node.js docs: https://nodejs.org/docs

---

**Built with ❤️ for Discord communities**

**Happy Tournaments! 🏆**
