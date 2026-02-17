# Tournaments Master Bot

## Overview

Tournaments Master is a Discord bot for managing competitive gaming tournaments and player rankings. The system combines Discord.js v14 slash commands with an Express.js web dashboard, providing tournament lifecycle management, points/leaderboard tracking, and user verification—all with file-based JSON persistence for guild-isolated data.

The dashboard exists to bypass Discord's API rate limits, allowing unlimited tournament operations through a web interface.

## User Preferences

- Preferred communication style: Simple, everyday language.
- Dashboard Port: Must remain **9016**.
- Workflow Configuration: The Discord Bot Dashboard workflow must use port **9016** and output type **webview**.

## System Architecture

### Core Components

**Discord Bot (`src/index.js`)**
- Uses Discord.js v14 with minimal intents (`GatewayIntentBits.Guilds`)
- Dynamically loads command modules from `src/commands/`
- Commands follow pattern: `export const data` (SlashCommandBuilder) + `export async function execute(interaction)`
- Handles both slash commands and button/select menu interactions

**Command System**
- `tournament.js` - Full tournament lifecycle (create, join, leave, manage, announce)
- `points.js` - Award/remove/view points with admin controls
- `leaderboard.js` - Top players display with pagination
- `verification.js` - OAuth2 user verification flow
- `control.js` - Owner-only bot management
- `admin.js`, `moderation.js` - Server management tools

**Express Dashboard (`src/dashboard/server.js`)**
- Runs on port 9016 by default
- Serves static files from `src/dashboard/views/`
- Handles OAuth2 verification callback flow
- Provides API endpoints for bot status and tournament data

**Storage Layer (`src/storage/`)**
- `guildStore.js` - Per-guild JSON files in `data/` directory
- `verificationTokens.js` - Temporary OAuth tokens with expiry
- `verifiedUsers.js` - Global user verification status
- All storage uses synchronous file I/O with JSON serialization

### Data Structure

Each guild gets its own JSON file (`data/{guildId}.json`) containing:
```javascript
{
  guildId: string,
  tournaments: { [id]: tournamentObject },
  points: { [userId]: number },
  createdAt: string
}
```

### Key Design Decisions

1. **File-based storage over database** - Simpler deployment, no external dependencies, suitable for moderate scale
2. **Guild isolation** - Each Discord server has completely separate data
3. **OAuth2 verification** - Users verify once globally, works across all servers with the bot
4. **Dashboard for rate limit bypass** - Web interface handles bulk operations Discord API would throttle

## External Dependencies

**Runtime Dependencies**
- `discord.js` ^14.15.3 - Discord API wrapper
- `express` ^5.2.1 - Web server for dashboard
- `express-session` ^1.17.3 - Session management
- `axios` ^1.6.5 - HTTP client for OAuth2 flows
- `dotenv` ^16.4.5 - Environment variable loading

**Required Environment Variables**
- `DISCORD_TOKEN` - Bot authentication token
- `CLIENT_ID` - Discord application client ID
- `OWNER_ID` - Bot owner's Discord user ID
- `DISCORD_CLIENT_SECRET` - For OAuth2 verification
- `VERIFICATION_URL` - Base URL for verification callbacks
- `STATUS_GUILD_ID` / `STATUS_CHANNEL_ID` - Optional status logging
- `DASHBOARD_PORT` - Web server port (default: 9016)

**External Services**
- Discord API - Bot functionality and OAuth2
- No database required - uses local filesystem