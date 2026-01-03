# Tournaments Master Bot - Quick Reference

## 🚀 Start the Bot

```bash
npm start
```

Access dashboard: **http://localhost:9016**

---

## 📋 Essential Configuration

In `.env`:
```env
DISCORD_TOKEN=your_token
CLIENT_ID=your_client_id
OWNER_ID=your_user_id
STATUS_GUILD_ID=optional_guild_id
STATUS_CHANNEL_ID=optional_channel_id
DASHBOARD_PORT=9016
```

---

## 🎮 Discord Slash Commands

### Tournament Commands
```
/tournament create [id]           Create new tournament
/tournament list                  List all tournaments
/tournament join [id]             Join a tournament
/tournament leave [id]            Leave a tournament
/tournament manage [id] [action]  Admin management
/tournament announce [id] ...     Announce tournament
```

### Points Commands
```
/points add @user [amount]        Award points
/points remove @user [amount]     Remove points
/points view @user                Check user points
```

### Other Commands
```
/leaderboard                      View top 100
/utility ping                     Check bot latency
/help                            Show all commands
/control                         Owner control panel (restart)
```

---

## 🌐 Dashboard Features

### Main Sections

| Section | Features |
|---------|----------|
| **Tournaments** | Create, edit, manage, delete tournaments |
| **Players** | Add/remove, view all participants |
| **Leaderboard** | Top 100 players, edit points |
| **Bot Status** | Real-time bot info & metrics |

### Quick Actions

- ➕ Create tournament
- ✏️ Edit tournament details
- ⚙️ Manage tournament
- 👥 Add/remove players
- 🏅 Award points
- 🚀 Start tournament
- 🏁 End tournament
- 🗑️ Delete tournament

---

## 💾 File Locations

```
📁 tournaments-bot/
├── 📄 .env                    Configuration
├── 📄 package.json            Dependencies
├── 📁 src/
│   ├── 📄 index.js           Bot entry point
│   ├── 📁 commands/          Slash commands
│   ├── 📁 dashboard/         Web server
│   ├── 📁 storage/           Data storage
│   └── 📁 utils/             Helper functions
├── 📁 data/                   Guild JSON files
└── 📁 docs/                   Documentation
```

---

## 🔑 Finding Your Discord IDs

### Guild ID (Server)
1. Right-click server name
2. Copy Guild ID

### User ID
1. Right-click user name
2. Copy User ID

### Channel ID
1. Right-click channel
2. Copy Channel ID

### Bot Token
1. Discord Developer Portal
2. Applications → Your Bot
3. Copy Token

---

## 🎯 Tournament Status States

| Status | Icon | Meaning |
|--------|------|---------|
| Open | 🟢 | Accepting players |
| Started | 🔵 | Tournament running |
| Ended | 🔴 | Tournament finished |

---

## 🌍 API Endpoints

All endpoints require: `?guild={GUILD_ID}` query parameter

### Tournaments
```
GET    /api/tournaments               List all
GET    /api/tournaments/{id}          Get one
POST   /api/tournaments               Create
PATCH  /api/tournaments/{id}          Update
DELETE /api/tournaments/{id}          Delete
```

### Players
```
POST   /api/tournaments/{id}/players              Add player
DELETE /api/tournaments/{id}/players/{userId}    Remove player
```

### Points
```
GET    /api/leaderboard               Get top 100
PATCH  /api/points/{userId}           Update points
```

### General
```
GET    /api/guild                     Guild overview
GET    /api/status                    Bot status (no auth)
```

---

## 📊 Data Structure

Guild data stored in: `data/[GUILD_ID].json`

```json
{
  "tournaments": {
    "tournament-id": {
      "id": "tournament-id",
      "name": "Display Name",
      "description": "...",
      "lifecycle": "open|started|ended",
      "maxSlots": 32,
      "groups": 4,
      "players": ["userId1", "userId2"],
      "prize": "Prize info"
    }
  },
  "points": {
    "userId1": 1500,
    "userId2": 1200
  }
}
```

---

## 🎨 Customization

### Change Dashboard Colors

Edit `src/dashboard/views/dashboard.html`:

```css
:root {
  --primary: #3b82f6;      /* Change blue */
  --secondary: #8b5cf6;    /* Change purple */
  --success: #10b981;      /* Change green */
  --danger: #ef4444;       /* Change red */
}
```

### Change Bot Status Message

Edit `src/utils/statusNotifier.js`:

```javascript
const activities = [
  { name: "Your status", type: ActivityType.Listening },
];
```

---

## 🔧 Troubleshooting

### Bot won't start
```bash
npm install              # Install dependencies
node src/index.js        # Test directly
```

### Dashboard not accessible
- Check if bot is running
- Verify port: `DASHBOARD_PORT=9016`
- Try: `http://localhost:9016`

### Data not saving
- Check `data/` directory exists
- Verify write permissions
- Check `.env` is properly configured

### Rate limit issues
- **Use web dashboard instead of commands!**
- Slash commands have Discord rate limits
- Dashboard API has no rate limits

---

## 📈 Performance Tips

- Archive old tournaments
- Delete inactive tournaments
- Regular data backups
- Monitor memory usage
- Check bot status regularly

---

## 🔐 Security Checklist

- ✅ Keep `.env` private (never commit)
- ✅ Regular backups of `data/`
- ✅ Strong server password
- ✅ Verify guild IDs before loading
- ✅ Monitor admin access
- ✅ Use latest Node.js version

---

## 📞 Quick Help

**Bot says "Interaction failed"?**
- Check command syntax
- Verify guild ID is correct
- Check server logs

**Tournament not appearing?**
- Refresh page (F5)
- Verify guild loaded
- Check data folder

**Player not added?**
- Use correct Discord ID
- Check tournament status
- Verify slots not full

---

## 🎓 Learning Path

1. Read **SETUP_GUIDE.md** - Full setup
2. Run bot: `npm start`
3. Open dashboard
4. Load your guild
5. Create test tournament
6. Add test players
7. Award test points
8. Explore features

---

## 📚 Documentation Files

- **README.md** - Overview
- **SETUP_GUIDE.md** - Complete installation
- **DASHBOARD_GUIDE.md** - Detailed dashboard usage
- **QUICK_REFERENCE.md** - This file

---

## 🌟 Key Features Reminder

✅ **No Discord Rate Limits** - Use web dashboard  
✅ **Mobile Friendly** - Works on all devices  
✅ **Unlimited Players** - Handle large communities  
✅ **Real-Time Updates** - Instant changes  
✅ **Easy Data Management** - JSON storage  
✅ **Beautiful UI** - Modern design  

---

## 🚀 Power User Tips

- Save dashboard as bookmark
- Use keyboard shortcuts
- Export leaderboards periodically
- Archive completed tournaments
- Set up auto-backups
- Monitor bot status regularly

---

## 🎯 Common Workflows

### Create Tournament & Register Players
1. Click "+ Create Tournament"
2. Fill tournament details
3. Click "Manage"
4. Go to "Players" tab
5. Enter player IDs
6. Click "Add"

### Award Tournament Points
1. Click "🏅 Leaderboard"
2. Find player name
3. Click "✏️ Edit"
4. Set points
5. Click "Save"

### End Tournament & Archive
1. Click "⚙️ Manage"
2. Go to "Actions" tab
3. Set status to "Ended"
4. Download leaderboard (future feature)
5. Keep backup of data file

---

**Last Updated:** January 3, 2025  
**Version:** 2.0.0  
**Status:** Production Ready  

🏆 Happy Tournaments!
