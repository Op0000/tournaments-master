# Quick Start Guide - Tournament Bot v2.0

## 🚀 Getting Started

### Prerequisites
- Node.js 16+
- Discord Bot Token
- Discord Server (with admin permissions)

### Installation

```bash
# Install dependencies
npm install

# Create .env file with required variables
cat > .env << EOF
DISCORD_TOKEN=your_bot_token_here
CLIENT_ID=your_client_id
OWNER_ID=your_user_id
STATUS_GUILD_ID=status_guild_id
STATUS_CHANNEL_ID=status_channel_id
DASHBOARD_PORT=9016
EOF

# Start the bot
npm start
```

---

## 📋 First Time Setup

### 1. **Register Commands**
The bot auto-loads all commands from `src/commands/`. Ensure bot has:
- ✅ Send Messages
- ✅ Embed Links
- ✅ Manage Roles (for verification)
- ✅ Moderate Members (for timeouts)
- ✅ Kick Members
- ✅ Ban Members

### 2. **Set Up Verification** (Optional)
```
/verify setup channel:#verification role:@Verified
```
- Choose a private channel for verification
- Creates a role to assign verified members
- Posts verification button automatically

### 3. **Create First Tournament**
```
/tournament create id:championship name:"2024 Championship" maxslots:64 groups:8
```
- Users can now `/tournament join championship`
- Admin: `/tournament manage championship action:players`

### 4. **Start Awarding Points**
```
/points add @winner 100 reason:"Tournament winner"
/leaderboard
```
- View standings anytime with `/leaderboard`
- Pages auto-paginate with buttons

---

## 🎮 Basic Usage Flows

### Tournament Lifecycle

```
Create Tournament
    ↓
/tournament create [id]
    ↓
Announce Tournament
    ↓
/tournament announce [id] [channel]
    ↓
Players Join
    ↓
/tournament join [id] (repeat by users)
    ↓
Admin Starts Tournament
    ↓
/tournament manage [id] action:start
    ↓
Tournament Runs...
    ↓
Admin Ends Tournament
    ↓
/tournament manage [id] action:end
    ↓
Award Points
    ↓
/points add @winner1 100
/points add @winner2 75
    ↓
View Results
    ↓
/leaderboard
```

### Server Moderation

```
User breaks rules
    ↓
/mod warn @user reason:"Spam"
    ↓
User warned but continues
    ↓
/mod mute @user 10 reason:"Persistent spam"
    ↓
User still breaks rules
    ↓
/mod kick @user reason:"Violated rules multiple times"
    ↓
If severe/repeated
    ↓
/mod ban @user reason:"Repeated violations"
    ↓
If false ban
    ↓
/mod unban userid
```

---

## 💬 Command Quick Reference

### Tournament Commands
```
🏆 Create & Manage
/tournament create [id] → Create tournament
/tournament list → View all tournaments
/tournament view [id] → See details
/tournament join [id] → Register player
/tournament leave [id] → Unregister player
/tournament manage [id] → Admin actions
/tournament announce [id] [channel] → Post announcement
```

### Points Commands
```
💎 Award & Track
/points add @user [amount] → Award points
/points remove @user [amount] → Deduct points
/points set @user [amount] → Set exact amount
/points view [@user] → Check points
/points reset → Clear all points
/leaderboard [page] → View rankings
```

### Moderation Commands
```
⚔️ Manage Members
/mod warn @user → Issue warning
/mod kick @user → Remove from server
/mod ban @user → Ban user
/mod unban [userid] → Lift ban
/mod mute @user [mins] → Timeout member
/mod unmute @user → Remove timeout
```

### Admin Commands
```
⚙️ Server Management
/admin settings → View config
/admin backup → Download data
/admin reset [category] → Clear data
/admin stats → View statistics
/admin prefix [prefix] → Set prefix
```

### Utility Commands
```
🔧 General Tools
/utility ping → Check latency
/utility calculator [expression] → Do math
/utility avatar [@user] → Get profile pic
/utility translate [text] → Encode text
```

### Info Commands
```
ℹ️ Get Information
/info server → Server stats
/info user [@user] → User profile
/info bot → Bot status
```

### Help System
```
📖 Get Help
/help → Browse all commands
/help tournament → See tournament commands
/help points → See points commands
(etc for all categories)
```

---

## 🛡️ Permission Requirements

### Manage Guild (Most Admin Commands)
- Tournament: create, manage, announce
- Points: add, remove, set, reset
- Verify: setup
- Admin: prefix, settings, backup, reset, stats

### Administrator (Global Admin)
- Admin panel (all subcommands)

### Specific Permissions
- **KickMembers**: /mod kick
- **BanMembers**: /mod ban, /mod unban
- **ModerateMembers**: /mod mute, /mod unmute

### Automatic Role Permission
- **Verification**: Assigned by `/verify setup`

---

## 📊 Viewing Data

### Tournament Status
```
/tournament list → See all
/tournament view [id] → See details
/tournament manage [id] action:players → List players
```

### Points & Rankings
```
/points view → See your points
/points view @user → See user points
/leaderboard → Top 10 (page through)
/leaderboard page:2 → Specific page
```

### Server Health
```
/admin settings → Current configuration
/admin stats → Detailed statistics
/info server → Server information
/info bot → Bot status
```

---

## 🔧 Advanced Features

### Backup Data
```
/admin backup
```
Creates downloadable JSON file of all server data:
- Tournaments list
- Points for all users
- Verification status
- Custom prefix

**Use case:** Before major data reset, seasonal backup

### Reset Data
```
/tournament manage [id] action:players → View then:
/tournament manage [id] action:kick @user → Remove player

/admin reset tournaments → Clear all tournaments
/admin reset points → Clear all points
/admin reset all → Nuclear option
```

**Note:** Confirmation required, cannot be undone!

### Leaderboard Pagination
```
/leaderboard → Shows first 10 players
[Click Next →] → Next 10 players
[← Click Previous] → Previous 10 players
```

---

## 🎯 Common Scenarios

### Scenario 1: Running a Weekly Tournament

**Monday:**
```
/tournament create id:weekly-m1 name:"Weekly Tournament" maxslots:32 groups:4
/tournament announce weekly-m1 #announcements message:"Join our weekly tournament!"
```

**Throughout week:**
```
Players: /tournament join weekly-m1
```

**Friday (Start Tournament):**
```
/tournament manage weekly-m1 action:start
```

**Sunday (End & Award):**
```
/tournament manage weekly-m1 action:end
/points add @winner1 100 reason:"1st place"
/points add @winner2 75 reason:"2nd place"
/points add @winner3 50 reason:"3rd place"
/leaderboard
```

### Scenario 2: Handling a Problematic Member

**Step 1 - Warning:**
```
/mod warn @troublemaker reason:"Disrespect in chat"
```

**Step 2 - Temporary Silence (if continues):**
```
/mod mute @troublemaker 60 reason:"Continued disrespect"
```

**Step 3 - Removal (if still continues):**
```
/mod kick @troublemaker reason:"Repeated violations after warnings"
```

**Step 4 - Permanent Ban (if evading/returning):**
```
/mod ban @troublemaker reason:"Ban evasion"
```

### Scenario 3: Seasonal Cleanup

**End of Season:**
```
/admin backup → Download final data

/leaderboard page:1 → Screenshot top players
/leaderboard page:2 → (repeat for records)

/admin stats → Record season stats

/admin reset points → Clear points for next season
```

---

## ⚠️ Important Notes

### Data Persistence
- All data saved to `src/storage/` directory
- Persists across bot restarts
- **Backup regularly** using `/admin backup`

### Permissions
- Check if bot has high role position for timeouts/kicks
- Verify role hierarchy for verification role assignment
- Ensure bot isn't trying to moderate its own role

### Rate Limiting
- Discord allows ~100 requests/sec per guild
- High volume operations (mass reset) may experience brief delays

### Tournament Full
- If `maxslots: 0` → Unlimited players
- If `maxslots: 32` → Can't join with 32+ players
- Admin must use `/tournament manage` to increase slots

---

## 🆘 Troubleshooting

### Bot won't respond
```
✓ Check bot has Send Messages permission
✓ Check bot is in the server
✓ Check DISCORD_TOKEN is correct
```

### Commands don't appear
```
✓ Bot may need to be invited with applications.commands scope
✓ Run: npm start (restarts command registration)
✓ Wait 5 minutes for Discord to sync
```

### Moderation actions fail
```
✓ Check bot role is above target role
✓ Check bot has specific permission (Kick/Ban/Moderate)
✓ Check target isn't the server owner
```

### Verification not assigning role
```
✓ Check verification role exists
✓ Check bot has Manage Roles permission
✓ Check bot role is above verification role
✓ Ensure role was created in /verify setup
```

### Data lost/reset
```
✓ Check /admin backup for file
✓ Restore from JSON file if available
✓ Use previous leaderboard screenshots
✓ No undo available - ensure backup strategy
```

---

## 📚 Further Reading

- **COMMANDS_GUIDE.md** - Full command reference
- **ARCHITECTURE_GUIDE.md** - System design & flows
- **IMPLEMENTATION_COMPLETE.md** - What was built

---

## ✅ Setup Checklist

- [ ] Node.js installed (16+)
- [ ] Dependencies installed (`npm install`)
- [ ] `.env` file created with TOKEN
- [ ] Bot added to Discord server
- [ ] Bot has required permissions
- [ ] Commands loaded (bot responds to /)
- [ ] Test: `/utility ping`
- [ ] Test: `/tournament create test`
- [ ] Test: `/tournament join test`
- [ ] Verification setup (optional): `/verify setup`

---

**You're ready to go! 🚀**

Start with `/help` to explore all commands, or use the command quick reference above.

For detailed information on any command, use `/help [category]` or see COMMANDS_GUIDE.md.

Good luck with your tournament server! 🏆
