# Dashboard guide

The dashboard is served by the bot process. It uses Discord OAuth2 for sign-in and only exposes guild data to users who own a guild or have **Manage Server** or **Administrator** permission there.

## Configure and sign in

1. Set `DISCORD_TOKEN`, `CLIENT_ID`, and `CLIENT_SECRET` in `.env`.
2. For local development, start the app and open <http://localhost:9016>.
3. For a hosted deployment, set `PUBLIC_BASE_URL` to the public HTTPS origin. Register these callback URLs in the Discord Developer Portal:
   - `${PUBLIC_BASE_URL}/api/auth/callback`
   - `${PUBLIC_BASE_URL}/verify/callback`
4. Open the dashboard, choose **Login**, authorize the application, and select a guild you can manage.

`CLIENT_SECRET` is required by the current application. `SESSION_SECRET` should be set to a random secret in production; if omitted, the app generates a temporary secret at startup.

## Dashboard areas

- **Overview:** guild summary and onboarding checklist.
- **Tournaments:** create and manage tournaments, registrations, lifecycle, results, and available exports.
- **Scrims:** manage teams, fixtures, and match results.
- **Automations:** review scheduled work and trigger or cancel supported actions.
- **Leaderboard:** view guild points and rankings.
- **Analytics and Activity:** view the analytics and activity data available for the current plan.
- **Bot Status:** view bot status and runtime information.
- **Premium:** review the current plan and available limits/features.
- **Webhooks:** manage configured webhook integrations where the guild plan allows them.

Some sections and actions are gated by the guild's plan. The dashboard displays a plan restriction when an action is unavailable; check `/premium features` and `/premium limits` in Discord for the current plan configuration.

## Data and access

Guild records are stored in the local `data/` directory. Dashboard requests are authenticated and checked against the selected guild's ownership or permissions. Do not expose the dashboard publicly over plain HTTP, and do not share `.env` or `data/` contents when asking for help.

## Troubleshooting

- **Login fails:** verify `CLIENT_ID`, `CLIENT_SECRET`, `PUBLIC_BASE_URL`, and both registered callback URLs.
- **Guild is missing or access is denied:** confirm the signed-in Discord account owns the guild or has Manage Server/Administrator permission.
- **A feature is unavailable:** check the plan with `/premium status` and `/premium features`; do not assume older plan documentation matches the checked-out version.
- **Dashboard does not start:** check bot logs, the selected port, and required Discord credentials.

For deployment steps and reverse-proxy requirements, see [DEPLOYMENT_CHECKLIST.md](DEPLOYMENT_CHECKLIST.md).
