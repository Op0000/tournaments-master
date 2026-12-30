# Tournaments Master on Replit

Tournaments Master is an ESM Node.js 20+ Discord bot with an Express dashboard. The bot and dashboard run in the same process; the dashboard defaults to port `9016` and honors `PORT` before `DASHBOARD_PORT`.

## Replit configuration

- Add `DISCORD_TOKEN`, `CLIENT_ID`, and `CLIENT_SECRET` to Replit Secrets.
- Set a persistent `SESSION_SECRET` and a production `PUBLIC_BASE_URL` when deploying behind an HTTPS custom domain.
- Configure Discord OAuth callbacks at `${PUBLIC_BASE_URL}/api/auth/callback` and `${PUBLIC_BASE_URL}/verify/callback`.
- Keep `data/` on persistent storage. It contains runtime guild, verification, premium-key, analytics, and upload data and must not be committed or shared.
- Add `OWNER_ID` and `OWNER_GUILD_ID` only when owner commands are needed.

Run `npm ci`, then `npm start`. `npm test` runs the focused local test suite without connecting to Discord or payment providers. See [README.md](README.md) and [DEPLOYMENT_CHECKLIST.md](DEPLOYMENT_CHECKLIST.md) for the maintained setup instructions.
