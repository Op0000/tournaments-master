# Tournaments Master Bot

## Overview
A Discord tournament management bot with a web dashboard for managing tournaments, players, and leaderboards without Discord rate limits.

## Project Structure
- `src/index.js` - Main entry point, Discord client setup
- `src/commands/` - Discord slash commands
- `src/dashboard/server.js` - Express web dashboard API
- `src/dashboard/views/` - HTML frontend files
- `src/storage/guildStore.js` - Data persistence layer
- `src/interactions/buttons.js` - Discord button handlers
- `src/utils/` - Utility functions

## Key Configuration
- Dashboard runs on port 5000 (set via `DASHBOARD_PORT` env var)
- Requires `DISCORD_TOKEN` secret for bot authentication
- Optional: `CLIENT_ID`, `CLIENT_SECRET` for Discord OAuth in dashboard

## Running the Project
```bash
npm start
```

## Recent Changes
- 2026-01-12: Configured for Replit environment, dashboard bound to 0.0.0.0:5000
