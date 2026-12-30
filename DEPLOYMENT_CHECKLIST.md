# Deployment checklist

Use this checklist for a self-hosted deployment. The app requires persistent local storage for `data/`; if the host uses ephemeral filesystems, mount a persistent volume or backups will be lost on redeploy.

## Before starting

- [ ] Use Node.js 20 or newer and install with `npm ci`.
- [ ] Create a Discord application and bot; configure bot permissions and install it in the target guilds.
- [ ] Set `DISCORD_TOKEN`, `CLIENT_ID`, and `CLIENT_SECRET` in the host's secret manager.
- [ ] Set a strong, persistent `SESSION_SECRET` (for example, generate 32 random bytes with Node's crypto module).
- [ ] Set `OWNER_ID`; set `OWNER_GUILD_ID` before registering owner-only commands.
- [ ] Set `PUBLIC_BASE_URL` to the externally reachable HTTPS origin.
- [ ] Configure the reverse proxy/host to route HTTPS requests to the app port (`PORT`, then `DASHBOARD_PORT`, default `9016`).
- [ ] In Discord Developer Portal, register `${PUBLIC_BASE_URL}/api/auth/callback` and `${PUBLIC_BASE_URL}/verify/callback`.
- [ ] Configure only the integrations in use: report/status channels, Top.gg auth, GitHub token, payment redirect, and crypto wallet addresses.
- [ ] Replace the hosted-service privacy policy and terms with documents appropriate for your own operator, data handling, and jurisdiction.

## Start and verify

```bash
npm ci
npm test
npm start
```

- [ ] Confirm the bot logs in and global slash commands are registered.
- [ ] If owner-only commands are needed, run `npm run register` after setting `OWNER_GUILD_ID`.
- [ ] Sign in to the dashboard with a guild owner/admin account.
- [ ] Check tournament, scrim, verification, and plan-gated behavior in a test guild.
- [ ] Confirm HTTPS cookies work through the production proxy.
- [ ] Confirm `data/` is on persistent storage and backups are protected.
- [ ] Review logs for missing optional configuration; never paste credentials or private guild data into public issues.

## Environment notes

`.env.example` lists every environment variable read by the application. Do not copy production secrets into a checked-in file. `PORT` takes precedence over `DASHBOARD_PORT`; the dashboard derives OAuth callback URLs from `PUBLIC_BASE_URL`.

Crypto payment modes are not configured until the corresponding `CRYPTO_*_ADDRESS` is set. Do not leave a production wallet address in source code or share it as an example value.

## Upgrade and recovery

Before upgrading, back up `data/` and keep the backup private. Deploy code and lockfile together, run `npm ci`, then `npm test`. Do not delete guild data when changing plans or versions; validate any data migration against a copy first.
