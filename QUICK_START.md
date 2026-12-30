# Quick start

Run Tournaments Master locally with Node.js 20 or newer and your own Discord application.

## Install

```bash
git clone https://github.com/Op0000/tournaments-master.git
cd tournaments-master
npm ci
cp .env.example .env
```

Set `DISCORD_TOKEN`, `CLIENT_ID`, and `CLIENT_SECRET` in `.env`, then start the bot and dashboard:

```bash
npm start
```

The dashboard defaults to <http://localhost:9016>. Global slash commands register at startup. Set `OWNER_GUILD_ID` and run `npm run register` if you need owner-only commands.

## Dashboard OAuth

For a public deployment, set `PUBLIC_BASE_URL` to the HTTPS dashboard origin and add these redirect URIs in the Discord Developer Portal:

```text
https://your-host.example/api/auth/callback
https://your-host.example/verify/callback
```

Set a stable `SESSION_SECRET` for deployments. `.env.example` lists the application's environment variables. Keep `.env` and the runtime `data/` directory private.

See the [README](README.md) for features, configuration, and tests.
