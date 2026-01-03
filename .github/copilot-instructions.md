# Copilot Instructions for Tournaments Master Bot

## Project Overview
**Tournaments Master** is a Discord bot for managing competitive tournaments and player rankings. It combines:
- **Discord.js v14** slash commands for tournament management
- **Express.js** dashboard server for status monitoring  
- **File-based storage** (guild-specific data persistence)

## Architecture

### Core Bootstrap (`src/index.js`)
- Loads all command modules from `src/commands/` dynamically
- Initializes Discord client with `GatewayIntentBits.Guilds` only (minimal permissions)
- Registers interaction handlers for slash commands and buttons
- Starts status notification system and web dashboard on client ready
- Handles graceful shutdown: SIGTERM/SIGINT mark restart flag, SIGKILL sends crash notice

### Command System
All commands in `src/commands/` follow a pattern:
```javascript
export const data = new SlashCommandBuilder()...  // slash command definition
export async function execute(interaction) {...}  // handler
```
Commands load via dynamic import with `mod.data` and `mod.execute` checks.

**Key Commands:**
- **tournament.js** - Lifecycle (create/list/join/leave) + admin manage panel (kick/slots/groups/start/end) + announce
- **points.js** - Add/remove/view points per user (admin-only mutations)
- **leaderboard.js** - Top 10 by points
- **control.js** - Owner-only restart/status buttons
- **help.js, utility.js** - Informational

### Storage Pattern
**⚠️ Missing Implementation:** Commands reference `../storage/guildStore.js` which doesn't exist yet.
- Expected functions: `loadGuild(guildId)` → object with `{tournaments, points}`
- Expected functions: `saveGuild(guildId, data)` → persist to file/DB
- Data structure: Per-guild object with nested tournament/points objects
- **TODO:** Implement `src/storage/guildStore.js` using file-based JSON or better persistence

### Dashboard (`src/dashboard/server.js`)
- Runs on `DASHBOARD_PORT` (default 9016)
- **GET `/`** - Serves static HTML from `src/dashboard/views/`
- **GET `/api/status`** - Returns: online, bot tag, uptime, guilds, ping, memory (no auth)
- **GET `/api/tournaments`** - Calls undefined `getGuildTournaments()` (**TODO: implement**)

### Utilities

#### Status Notifier (`src/utils/statusNotifier.js`)
- **Restart Flag System:** `markRestart()` writes `.restart` file; `consumeRestartFlag()` checks/deletes it
- **Status Channel Logging:** Sends embeds to `STATUS_GUILD_ID:STATUS_CHANNEL_ID` for:
  - Bot online (cold start vs restart with 6s delay)
  - Graceful shutdown vs crash
- **Rotating Status:** Updates user presence every 30s with listening/playing/watching activities

#### Button Interactions (`src/interactions/buttons.js`)
- `ctrl_restart` - Marks restart, exits process (graceful shutdown)
- `ctrl_status` - Replies with current ping

## Development Patterns & Conventions

### Environment Variables
Required (in `.env`):
- `DISCORD_TOKEN` - Bot token
- `CLIENT_ID` - Discord app ID  
- `OWNER_ID` - Owner user ID for control commands
- `STATUS_GUILD_ID`, `STATUS_CHANNEL_ID` - For status logging
- `DASHBOARD_PORT` (optional, default 9016)
- `DASHBOARD_GUILD_ID` - For tournament API (optional)
- Emoji variables: `EMOJI_ONLINE`, `EMOJI_RESTART`, `EMOJI_OFFLINE`, plus lifecycle emojis

### Error Handling
- Commands wrapped in try/catch at index.js interaction level
- Failed interactions reply with: `"❌ Interaction failed."`
- Permission checks use `interaction.member.permissions.has(PermissionFlagsBits.ManageGuild)`
- Graceful shutdown on uncaught exceptions (logs crash notice, exits)

### Embed Styling
Use `EmbedBuilder` with:
- `.setColor(0xHEXVALUE)` - Green (0x57f287), Yellow (0xfee75c), Red (0xed4245)
- `.setTitle()` - With emoji prefix (🏆, 📢, ❌, ✅, etc.)
- `.setAuthor({ name: 'Status Logging' })` - For system messages
- `.setTimestamp()` - For status embeds

## Known TODOs / Missing Implementations
1. **Storage Module** - `src/storage/guildStore.js` not implemented; commands will fail
   - Decide: JSON files vs SQLite vs external DB
   - Implement with `loadGuild(guildId)` and `saveGuild(guildId, data)`
2. **Dashboard Tournament API** - `getGuildTournaments()` undefined in server.js
3. **Dashboard Frontend** - `tournaments.html` referenced but doesn't exist
4. **Bot Registration** - Commands not registered to Discord (missing registration script)

## Running the Bot
```bash
npm start  # Runs: node src/index.js
```
Requires `.env` with `DISCORD_TOKEN` and status channel IDs.

## Key Files to Know
- [src/index.js](src/index.js) - Entry point, initialization
- [src/commands/tournament.js](src/commands/tournament.js) - Core tournament logic (largest file)
- [src/utils/statusNotifier.js](src/utils/statusNotifier.js) - Status & restart handling
- [src/dashboard/server.js](src/dashboard/server.js) - Web API
- [.env](.env) - Configuration (emojis, IDs, tokens)
