# Repository guidance

Tournaments Master is a Discord.js v14 bot and Express dashboard using Node.js ESM and JSON files in `data/` for runtime persistence.

## Current structure

- `src/commands/` contains slash commands, including tournament, scrim, verification, premium, payment, and owner tools.
- `src/dashboard/` contains OAuth, the authenticated dashboard API, and static dashboard views.
- `src/storage/` and `src/utils/` contain persistence and shared domain logic.
- `src/premium/plans.js` is the plan/limit source of truth; use the central feature and quota gates.
- `.env.example` is the complete environment-variable reference. Do not add real credentials, payment addresses, guild data, or user data to source.

## Change expectations

- Preserve existing command names, stored-data compatibility, and permissions unless the request explicitly changes them.
- Keep guild data isolated and verification user-global with per-guild role configuration.
- Premium downgrades must not delete guild configuration.
- Analytics and webhook failures must not mutate core tournament state.
- Keep external operations guarded and provide useful logs/errors.
- Update maintained user documentation when behavior, configuration, commands, or plan limits change.
- Treat root files named `*_COMPLETE`, `*_SUMMARY`, `*_REPORT`, or `*_CHECKLIST` as historical snapshots; do not use them as current specifications.

## Validation

Use Node.js 20 or newer. Run `npm test` for the focused Node test suite and add focused tests for new behavior.
