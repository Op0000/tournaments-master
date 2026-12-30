# Start here

Tournaments Master is a Discord bot plus an Express web dashboard. This page is a short route through the maintained documentation; the repository also contains older implementation reports that are marked as historical.

## Run a local instance

1. Install Node.js 20 or newer.
2. Run `npm ci`.
3. Copy `.env.example` to `.env`.
4. Set `DISCORD_TOKEN`, `CLIENT_ID`, and `CLIENT_SECRET`.
5. Run `npm start` and open <http://localhost:9016>.

For OAuth outside localhost, set `PUBLIC_BASE_URL` to an HTTPS origin and configure both OAuth callback URLs as described in the [deployment checklist](DEPLOYMENT_CHECKLIST.md).

## Find the right guide

- **Current feature and setup overview:** [README](README.md)
- **Documentation map:** [INDEX](INDEX.md)
- **Dashboard sign-in and sections:** [Dashboard guide](DASHBOARD_GUIDE.md)
- **Production and hosting checklist:** [Deployment checklist](DEPLOYMENT_CHECKLIST.md)
- **Plans and feature gates:** [Premium system](PREMIUM_SYSTEM.md)
- **Premium key operations:** [Premium key guide](PREMIUM_KEY_SYSTEM.md)
- **Verification and OAuth:** [Verification guide](VERIFICATION_OAUTH_GUIDE.md)
- **Tournament and scrim exports:** [Export guide](TOURNAMENT_EXPORT_GUIDE.md)
- **Webhook payload format:** [Webhook guide](src/premium/WEBHOOKS.md)
- **Contributing:** [CONTRIBUTING](CONTRIBUTING.md)

Command names and plan limits can change between versions. Check the running bot's slash-command descriptions and `src/commands/` and `src/premium/plans.js` for the implementation that matches your checkout.
