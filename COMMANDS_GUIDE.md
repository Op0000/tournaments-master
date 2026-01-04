# Tournaments Master Bot - Command Guide

## Overview

The Tournaments Master Bot is a comprehensive Discord bot designed to manage competitive tournaments, points systems, and server administration. All commands are slash-command based with professional embed formatting and intuitive UI/UX.

---

## Command Categories

### 🏆 **Tournament Commands** (`/tournament`)

Manage competitive tournaments with player registration, admin controls, and announcements.

#### `/tournament create`
Creates a new tournament in the server.
- **Required:** Tournament ID (unique identifier)
- **Optional:** Tournament name, max slots, number of groups
- **Permission:** Manage Guild
- **Output:** Confirmation embed with tournament details

#### `/tournament list`
Lists all tournaments in the server.
- **Optional:** Filter by status (open, started, ended)
- **Output:** Embed with all tournaments and player counts

#### `/tournament view`
View detailed information about a specific tournament.
- **Required:** Tournament ID
- **Output:** Embed showing tournament name, status, player list, creation date

#### `/tournament join`
Join an open tournament.
- **Required:** Tournament ID
- **Output:** Confirmation with player count
- **Note:** Cannot join if tournament is closed or full

#### `/tournament leave`
Leave a tournament you've joined.
- **Required:** Tournament ID
- **Output:** Confirmation that you've left
- **Note:** Only works if you're registered in the tournament

#### `/tournament manage`
Admin panel for tournament management (requires Manage Guild permission).
- **Actions:**
  - **View Players:** See all registered players
  - **Kick Player:** Remove a player from tournament
  - **Set Max Slots:** Change player limit (0 = unlimited)
  - **Set Groups:** Set number of groups/brackets
  - **Start Tournament:** Change status to "started"
  - **End Tournament:** Change status to "ended"
- **Permission:** Manage Guild
- **Output:** Confirmation embed with updated information

#### `/tournament announce`
Post tournament announcement to a channel.
- **Required:** Tournament ID, Channel
- **Optional:** Custom announcement message
- **Permission:** Manage Guild
- **Output:** Embed posted to specified channel

---

### 💎 **Points & Rewards** (`/points`, `/leaderboard`)

Manage player points and view competitive leaderboards.

#### `/points add`
Award points to a player.
- **Required:** User, Amount
- **Optional:** Reason for award
- **Permission:** Manage Guild
- **Output:** Confirmation with new total

#### `/points remove`
Deduct points from a player.
- **Required:** User, Amount
- **Optional:** Reason for removal
- **Permission:** Manage Guild
- **Output:** Confirmation with remaining points

#### `/points view`
Check a player's current points.
- **Optional:** User (default: yourself)
- **Output:** Embed showing player and point total

#### `/points set`
Set exact point amount for a player.
- **Required:** User, Amount
- **Permission:** Manage Guild
- **Output:** Confirmation with old and new values

#### `/points reset`
Reset all points in the server.
- **Permission:** Manage Guild
- **Output:** Confirmation with count of affected users
- **⚠️ Warning:** This action cannot be undone!

#### `/leaderboard`
View top players by points (paginated, 10 per page).
- **Optional:** Page number (1-10)
- **Output:** Embed with leaderboard and navigation buttons
- **Features:** Previous/Next buttons for easy navigation

---

### ⚔️ **Moderation** (`/mod`)

Tools for server moderation and member management.

#### `/mod warn`
Issue a warning to a member.
- **Required:** User
- **Optional:** Reason
- **Permission:** Manage Guild
- **Output:** Warning embed with member and reason

#### `/mod kick`
Remove a member from the server.
- **Required:** User
- **Optional:** Reason
- **Permission:** Manage Guild + Kick Members
- **Output:** Kick confirmation embed

#### `/mod ban`
Ban a user from the server.
- **Required:** User
- **Optional:** Reason, Delete messages (0-7 days)
- **Permission:** Manage Guild + Ban Members
- **Output:** Ban confirmation with details

#### `/mod unban`
Remove a ban from a user.
- **Required:** User ID
- **Permission:** Manage Guild + Ban Members
- **Output:** Unban confirmation

#### `/mod mute`
Timeout/mute a member for specified duration.
- **Required:** User, Duration (minutes)
- **Optional:** Reason
- **Permission:** Manage Guild + Moderate Members
- **Output:** Mute confirmation with duration

#### `/mod unmute`
Remove timeout from a muted member.
- **Required:** User
- **Permission:** Manage Guild + Moderate Members
- **Output:** Unmute confirmation

---

### ✅ **Verification** (`/verify`)

Automated verification system for new members.

#### `/verify setup`
Set up the verification system for your server.
- **Required:** Verification channel, Verified role
- **Permission:** Manage Guild
- **Output:** Setup confirmation + verification message posted to channel
- **Auto-sends:** Button for members to click to verify

#### `/verify status`
View current verification statistics.
- **Output:** Embed with total verified members, verification rate
- **Shows:** System enabled status

#### `/verify verified`
List all verified members.
- **Output:** Embed with list of verified user mentions
- **Shows:** Total verified count

---

### ⚙️ **Admin** (`/admin`)

Server administration and management tools.

#### `/admin prefix`
Set a custom prefix for the server.
- **Required:** Prefix (1-5 characters)
- **Permission:** Administrator
- **Output:** Confirmation with new prefix
- **Note:** Bot primarily uses slash commands

#### `/admin settings`
View all server settings and configuration.
- **Output:** Embed with server info, tournaments, points, verification status
- **Shows:** All active features

#### `/admin backup`
Create a backup of all server data.
- **Permission:** Administrator
- **Output:** Confirmation embed + JSON file download
- **File:** `backup_[guildID]_[date].json`
- **Includes:** Tournaments, points, verification data

#### `/admin reset`
Reset specified server data.
- **Required:** Category (tournaments, points, or all)
- **Permission:** Administrator
- **Process:** Shows confirmation buttons before executing
- **⚠️ Warning:** Data deletion cannot be undone!

#### `/admin stats`
View comprehensive server statistics.
- **Output:** Embed with detailed stats
- **Shows:** Active tournaments, completed tournaments, player counts, points distribution, top 5 players

---

### ℹ️ **Information** (`/info`)

Get information about server, users, and bot status.

#### `/info server`
View detailed server information.
- **Output:** Embed with server stats
- **Shows:** Member count, channels, roles, boost level, creation date, verification level

#### `/info user`
View user profile information.
- **Optional:** User (default: yourself)
- **Output:** Embed with user details
- **Shows:** User ID, account creation, join date, roles, nickname

#### `/info bot`
Check bot status and version information.
- **Output:** Bot stats embed
- **Shows:** Uptime, latency, guild count, memory usage, Discord.js version

---

### 🔧 **Utility** (`/utility`)

General purpose utility commands.

#### `/utility ping`
Check bot latency and response time.
- **Output:** Embed with API and response latency
- **Includes:** Status indicator (good/moderate/high)

#### `/utility calculator`
Perform simple mathematical calculations.
- **Required:** Expression (e.g., "2+2", "100-50")
- **Output:** Calculation result embed
- **Supported:** +, -, *, /, parentheses
- **Security:** Input validation to prevent injection

#### `/utility avatar`
Get a user's avatar image.
- **Optional:** User (default: yourself)
- **Output:** User card with large avatar + direct link
- **Features:** Dynamic avatar (animated if available)

#### `/utility translate`
Encode text using ROT13 cipher.
- **Required:** Text to encode
- **Output:** Original and encoded text
- **Use:** Fun text encoding

---

### 📖 **Help** (`/help`)

Interactive help system with command browser.

#### `/help`
Open the main help menu.
- **Features:** 
  - Category selection via dropdown menu
  - Quick access buttons for popular categories
  - Full command listings with descriptions
- **Interactive:** Click buttons/menu to browse categories

#### `/help [category]`
View commands for a specific category.
- **Categories:** Tournament, Points, Moderation, Verification, Admin, Info, Utility
- **Output:** Embed with all commands in category + descriptions

---

## User Experience Features

### 📊 **Smart Embeds**
All responses use beautifully formatted Discord embeds with:
- Color coding by category (tournament=blue, points=green, etc.)
- Author fields with category icons
- Organized field layouts
- Timestamps for verification
- Proper error messages with context

### 🔘 **Interactive Components**
- **Buttons:** Navigation, confirmation, quick actions
- **Select Menus:** Category browsing in help system
- **Pagination:** Leaderboard with Previous/Next navigation

### 🛡️ **Permission Checks**
All admin commands verify:
- User permissions (Manage Guild, Administrator, etc.)
- Bot permissions (can kick, ban, timeout members)
- Tournament/data validity before operations
- Clear error messages for permission failures

### 📝 **Contextual Help**
- Every command has detailed description in slash menu
- Help command provides full reference
- Error messages explain what went wrong

---

## Data Management

### Storage Structure
Each guild stores:
```json
{
  "tournaments": {
    "tourney_id": {
      "id": "tourney_id",
      "name": "Tournament Name",
      "lifecycle": "open|started|ended",
      "maxSlots": 32,
      "groups": 4,
      "players": ["user_id1", "user_id2"],
      "createdAt": "2024-01-04T10:30:00Z"
    }
  },
  "points": {
    "user_id": 1250,
    "user_id2": 980
  },
  "verification": {
    "enabled": true,
    "channel": "channel_id",
    "role": "role_id",
    "verified": ["user_id1", "user_id2"]
  },
  "prefix": "!"
}
```

### Backup & Recovery
- Use `/admin backup` to download guild data as JSON
- Data persists across bot restarts
- Regular backups recommended for important data

---

## Best Practices

### Tournament Management
1. Create tournament with clear ID
2. Set max slots if you want a limit
3. Announce to channel for visibility
4. Start when ready for competition
5. End when complete, archive results

### Points System
1. Award points consistently for achievements
2. Use reasons for transparency
3. Regular leaderboard checks for engagement
4. Reset only when season changes

### Server Moderation
1. Warn before kick/ban (educate members)
2. Document reasons for audit trail
3. Use mute before ban for escalation
4. Check verification status for suspicious accounts

### Verification
1. Set up on day one for new servers
2. Choose appropriate role (not admin)
3. Regularly review verified member lists
4. Monitor new member verification rates

---

## Troubleshooting

### Bot can't perform moderation actions
- **Check:** Bot role position in role hierarchy
- **Check:** Bot has required permissions
- **Check:** Target user isn't a bot or has higher role

### Tournament full error
- **Check:** Max slots setting with `/tournament manage` → Set Max Slots
- **Check:** Current player count with `/tournament view`

### Verification not working
- **Check:** Setup with `/verify setup`
- **Check:** Bot has role assignment permissions
- **Check:** Verification message was posted to correct channel

### Data loss/reset
- **Recover:** Use backup file from `/admin backup`
- **Manual:** Contact server admin to restore from backup

---

## Quick Reference

| Task | Command |
|------|---------|
| Start tournament | `/tournament create [id]` |
| Join tournament | `/tournament join [id]` |
| Check points | `/points view [user]` |
| View leaderboard | `/leaderboard` |
| Award points | `/points add [user] [amount]` |
| Kick member | `/mod kick [user]` |
| Ban user | `/mod ban [user]` |
| Verify system setup | `/verify setup [channel] [role]` |
| Server stats | `/admin stats` |
| Bot status | `/info bot` |
| Browse help | `/help` |

---

## Support

For issues or feature requests, contact the server administrators or bot developers.

**Last Updated:** January 4, 2026  
**Bot Version:** v2.0  
**Discord.js:** v14
