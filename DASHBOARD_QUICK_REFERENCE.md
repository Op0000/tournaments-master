# Dashboard quick reference

The dashboard requires the bot application credentials and Discord OAuth configuration in `.env`. Production OAuth must use an HTTPS `PUBLIC_BASE_URL` and matching Discord callback URLs.

| Dashboard area | Purpose |
| --- | --- |
| Overview | Guild-level summary and onboarding |
| Tournaments | Manage tournament records and participants |
| Scrims | Manage scrims, teams, fixtures, and results |
| Automations | View and manage scheduled actions |
| Leaderboard | Review points and rankings |
| Analytics / Activity | Review available metrics and activity history |
| Bot status | Check current bot status |
| Premium | View plan and available features |
| Webhooks | Manage plan-gated integrations |

Dashboard API requests require an authenticated Discord session and guild access. Consult [DASHBOARD_GUIDE.md](DASHBOARD_GUIDE.md) for setup and access details.
