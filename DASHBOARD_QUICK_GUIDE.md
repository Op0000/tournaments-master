# Dashboard quick guide

1. Configure `DISCORD_TOKEN`, `CLIENT_ID`, and `CLIENT_SECRET`, then start with `npm start`.
2. For a public deployment, set `PUBLIC_BASE_URL` to the HTTPS origin and register `/api/auth/callback` and `/verify/callback` in Discord's OAuth2 settings.
3. Open the dashboard and sign in with Discord.
4. Select a guild where your Discord account is the owner or has **Manage Server** or **Administrator** permission.
5. Use the dashboard sections for tournaments, scrims, automation, leaderboard, analytics, activity, bot status, premium, and webhooks. Some actions depend on the guild's plan.

See the maintained [Dashboard Guide](DASHBOARD_GUIDE.md) and [README](README.md) for details.
