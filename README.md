# Tournaments Master

Tournaments Master is an open-source Discord bot and web dashboard for managing tournaments, player registrations, leaderboards, verification, and community tools.

## Requirements

- Node.js 20 or newer
- A Discord application and bot, with the permissions and intents required by the features you enable

## Quick start

```bash
git clone https://github.com/Op0000/tournaments-master.git
cd tournaments-master
npm ci
cp .env.example .env
```

Set at least `DISCORD_TOKEN` and `CLIENT_ID` in `.env`, then start the bot:

```bash
npm start
```

The application registers global slash commands when it starts. To register owner-only commands, set `OWNER_GUILD_ID` and run `npm run register`. By default, the dashboard listens on port `9016`; open <http://localhost:9016>. Set `PUBLIC_BASE_URL` to the externally reachable HTTPS origin before enabling Discord OAuth or deploying publicly. Configure the matching OAuth redirect URI in the Discord Developer Portal.

Keep `.env`, Discord credentials, encryption/session keys, and the contents of `data/` private. Runtime guild data and generated keys are intentionally excluded from version control.

## Configuration

Copy `.env.example` to `.env`. Important settings:

| Variable | Purpose |
| --- | --- |
| `DISCORD_TOKEN` | Bot token |
| `CLIENT_ID` | Discord application ID |
| `CLIENT_SECRET` | Discord OAuth client secret for dashboard sign-in |
| `OWNER_ID` | Optional bot owner user ID |
| `OWNER_GUILD_ID` | Guild for owner-only slash commands |
| `PAYMENT_LOG_CHANNEL_ID` | Optional payment review log channel |
| `REPORT_BUG_CHANNEL_ID` | Optional destination for `/report bug` |
| `REPORT_SUGGESTION_CHANNEL_ID` | Optional destination for `/report suggestion` |
| `REPORT_OTHER_CHANNEL_ID` | Optional destination for server and user reports |
| `SESSION_SECRET` | Secret used to sign dashboard sessions |
| `DATA_ENCRYPTION_KEY` | Optional key for encrypted stored data |
| `PUBLIC_BASE_URL` | Public dashboard origin; use HTTPS in production |
| `PORT` | Dashboard listen port (defaults to `9016`) |
| `STATUS_CHANNEL_ID` | Optional channel for bot status messages |

Review the source and configure only the integrations you plan to use. Never paste real credentials into issues, pull requests, or documentation.

## Development

```bash
npm ci
npm test
```

Tests use Node's built-in test runner. Please add or update focused tests when changing behavior.

## Documentation

- [Getting started](00_START_HERE.md)
- [Dashboard guide](DASHBOARD_GUIDE.md)
- [Deployment checklist](DEPLOYMENT_CHECKLIST.md)
- [Discord OAuth verification guide](VERIFICATION_OAUTH_GUIDE.md)
- [Tournament exports](TOURNAMENT_EXPORT_GUIDE.md)
- [Premium features](README_PREMIUM.md)
- [Webhook integrations](src/premium/WEBHOOKS.md)

Self-hosters should review and customize the privacy policy, terms, OAuth callback settings, and operational security for their deployment.

## Contributing and support

Bug reports, feature requests, and pull requests are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) before contributing, and use the repository's issue templates when reporting problems. Please report security vulnerabilities privately as described in [SECURITY.md](SECURITY.md).

## License

This project is licensed under the [Apache License 2.0](LICENSE). Contributions are submitted under the same license unless stated otherwise.
