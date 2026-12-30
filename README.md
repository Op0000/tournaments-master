# Tournaments Master

Tournaments Master is a Discord bot and web dashboard for running tournaments and scrims, managing player registrations and points, and configuring community verification. It is a self-hosted Node.js application; each deployment uses its own Discord application, OAuth credentials, payment settings, and runtime data.

## Features

- **Tournaments:** interactive creation and management, team registration, groups, rules, results, announcements, automation, and CSV-compatible exports.
- **Scrims:** team registration, fixture generation, match-result reporting and review, lifecycle management, and CSV export.
- **Community tools:** points and leaderboards, moderation, global user verification with per-guild roles, reporting, and onboarding.
- **Dashboard:** Discord OAuth sign-in, guild access checks, tournament and scrim management, analytics, activity, automations, leaderboards, premium status, webhooks, and public listings.
- **Plans:** Free, Starter, Pro, and Elite tiers. Feature access and limits are enforced centrally; `/premium plans` and `/premium limits` show the values configured by the running version.

## Requirements

- Node.js 20 or newer
- A Discord application and bot
- OAuth2 credentials for dashboard sign-in (the current app requires `CLIENT_ID` and `CLIENT_SECRET` to start)

## Quick start

```bash
git clone https://github.com/Op0000/tournaments-master.git
cd tournaments-master
npm ci
cp .env.example .env
```

Set `DISCORD_TOKEN`, `CLIENT_ID`, and `CLIENT_SECRET` in `.env`, then run:

```bash
npm start
```

Global slash commands are registered at startup. The dashboard listens on port `9016` by default; open <http://localhost:9016>. To register owner-only commands, set `OWNER_GUILD_ID` and run `npm run register`. Use `npm run dev` for local development.

For OAuth outside local development, set `PUBLIC_BASE_URL` to the public HTTPS origin and add these exact redirect URIs in the Discord Developer Portal:

```text
https://your-host.example/api/auth/callback
https://your-host.example/verify/callback
```

## Configuration

`.env.example` contains every environment variable currently read by the application, with optional settings left blank where appropriate. Copy it to `.env`; do not commit `.env`.

| Variable | Required? | Purpose |
| --- | --- | --- |
| `DISCORD_TOKEN` | Yes | Discord bot token |
| `CLIENT_ID` | Yes | Discord application ID, also used to build the bot invite |
| `CLIENT_SECRET` | Yes | Discord OAuth2 client secret |
| `SESSION_SECRET` | Recommended | Stable secret for signing dashboard sessions. If blank, a random process-local secret is generated and sessions will not survive restarts. |
| `PUBLIC_BASE_URL` | Production | Public dashboard origin. OAuth callback URLs are derived from this value; use HTTPS in production. |
| `PORT` | No | Dashboard port; takes precedence over `DASHBOARD_PORT` (default `9016`) |
| `DASHBOARD_PORT` | No | Legacy/fallback dashboard port |
| `OWNER_ID` | For owner tools | Discord user ID authorized for owner-only commands |
| `OWNER_GUILD_ID` | For owner commands | Guild where owner-only slash commands are registered |
| `STATUS_CHANNEL_ID`, `STATUS_GUILD_ID` | No | Optional status-message destination and guild override |
| `REPORT_BUG_CHANNEL_ID`, `REPORT_SUGGESTION_CHANNEL_ID`, `REPORT_OTHER_CHANNEL_ID` | For `/report` delivery | Channels for bug, suggestion, and server/user reports |
| `PAYMENT_LOG_CHANNEL_ID` | No | Optional payment review log channel |
| `PAYMENT_RECIPIENT_NAME` | No | Name displayed by `/payment` (defaults to Tournaments Master) |
| `PAYMENT_REDIRECT_URL` | No | Payment page URL; defaults to `${PUBLIC_BASE_URL}/pay` |
| `CRYPTO_LTC_ADDRESS`, `CRYPTO_SOL_ADDRESS`, `CRYPTO_USDT_SPL_ADDRESS` | Per crypto mode | Wallet destinations for the respective payment modes. No wallet is configured by default. |
| `SOLANA_RPC_URL` | No | Solana RPC endpoint used for payment verification; defaults to Solana mainnet RPC |
| `TOPGG_WEBHOOK_AUTH` | If using Top.gg webhook | Shared authorization value expected by the vote webhook |
| `GITHUB_TOKEN` | No | Optional GitHub API token for changelog requests |
| `DATA_ENCRYPTION_KEY` | No | Optional key used by encrypted-storage utilities |
| `API_RAM_CACHE_MS` | No | Dashboard API cache duration in milliseconds (default `5000`) |
| `NODE_ENV` | No | Runtime mode; use `production` behind HTTPS |
| `DASHBOARD_URL`, `VERIFICATION_URL` | No | Legacy public-URL aliases; `PUBLIC_BASE_URL` takes precedence |
| `EMOJI_ONLINE`, `EMOJI_RESTART`, `EMOJI_OFFLINE` | No | Optional status-message emoji overrides |
| `PREMIUM_BADGE_EMOJI` | No | Premium badge override; `PREMIUM_BADGE` and `EMOJI_PREMIUM` remain supported aliases |

Use your own Discord application and crypto wallet addresses. Never use another deployment's credentials or payment destinations. Keep the entire `data/` directory private; the application creates guild, verification, key, analytics, and upload data there at runtime.

## Useful commands

- `/tournament` — create, list, view, join, manage, start, announce, configure automation, enter results, and export tournaments.
- `/scrim` — manage teams, fixtures, reported results, reviews, and CSV exports.
- `/verify` — get a user verification link or configure/list verification roles for a guild.
- `/premium` — inspect plan, features, and limits.
- `/webhooks` — manage event webhooks when enabled by the guild's plan.
- `/managekeys`, `/genkey`, and `/payment-review` — owner-only premium administration tools.

Available subcommands and plan gates can change; the bot's slash-command descriptions and `src/commands/` are authoritative.

## Development and tests

```bash
npm ci
npm test
```

The test command runs the focused Node.js test suite in `test/`. It does not start the bot or call Discord, GitHub, Top.gg, or payment services.

## Documentation

- [Documentation index](INDEX.md)
- [Getting started](00_START_HERE.md)
- [Dashboard guide](DASHBOARD_GUIDE.md)
- [Deployment checklist](DEPLOYMENT_CHECKLIST.md)
- [Premium system](PREMIUM_SYSTEM.md)
- [Premium key administration](PREMIUM_KEY_SYSTEM.md)
- [Tournament and scrim exports](TOURNAMENT_EXPORT_GUIDE.md)
- [Verification and OAuth](VERIFICATION_OAUTH_GUIDE.md)
- [Webhook payloads](src/premium/WEBHOOKS.md)
- [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [Code of conduct](CODE_OF_CONDUCT.md)

The privacy policy and terms served by the dashboard describe the project's hosted service. Self-hosters must replace them with policies that accurately describe their own deployment and legal obligations.

## License

Apache-2.0. See [LICENSE](LICENSE).
