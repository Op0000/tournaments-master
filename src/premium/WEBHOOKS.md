# Webhook Integrations (Tournaments Master)

This document describes the webhook payloads, delivery guarantees, security headers, rate limiting, and events emitted by the bot.

---

## Versioning
- All webhook payloads are versioned in their body as `version` (current: `1.0`).
- Consumers should parse `version` and support forward/backward compatibility.

## Headers
- `Content-Type: application/json`
- `X-TM-Signature: sha256=<hex>` — HMAC-SHA256 of `<timestamp>.<body>` using the per-webhook `secret`. Use the whole header value for verification.
- `X-TM-Timestamp` — ISO8601 timestamp used in signing to mitigate replay attacks.
- `X-TM-Payload-Version` — mirrors `version` in the JSON payload.
- `User-Agent: TournamentsMasterWebhook/1.0`

## Payload structure (1.0)
All payloads follow this top-level shape:

{
  "version": "1.0",
  "event": "<event.name>",
  "eventId": "evt_<timestamp>_<random>",
  "guildId": "<guild id>",
  "timestamp": "ISO8601",
  "data": { /* event-specific details */ }
}

### Events emitted
- `tournament.created` — data: `{ tournament }` (full tournament object at time of creation)
- `tournament.updated` — data: `{ tournamentId, change, ...details }` (change is a string such as `slots`, `groups`, `rules`, `automation_toggled`)
- `tournament.player_joined` — data: `{ tournamentId, player: { userId, ingameId, rank, mode, teammates }, totalPlayers }`
- `tournament.started` — data: `{ tournamentId, players: [userId], startedAt }`
- `tournament.ended` — data: `{ tournamentId, finalPlayers: [userId], endedAt }`
- `verification.verified` — data: `{ userId, username }`

Note: Sensitive fields (passwords, private room pass) are not included by default.

## Security
- Each webhook has a per-webhook `secret` (created automatically) used to HMAC-sign payloads.
- Verify signature using HMAC-SHA256 over `<timestamp>.<body>`.
- Timestamps in `X-TM-Timestamp` should be checked (e.g., reject if older than a reasonable threshold) to mitigate replay attacks.

## Rate limiting & retries
- Each webhook has a configurable `rateLimit` `{ max, windowMs }` (default: 60 requests / 60s).
- When the per-webhook rate limit is exceeded, events will be dropped (logged) — this is deliberate to avoid blocking core bot flows.
- Delivery uses best-effort retries with an exponential backoff (configured via `retryCount` and `retryDelay` per webhook). If all retries fail, the event is marked failed and logged.

## Fault tolerance
- Failures in webhook delivery are non-blocking and will not affect normal bot flows.
- Webhook delivery attempts and failures are logged per-guild and can be inspected via the dashboard or premium stats APIs.

---

For dashboard integration and management use the server-side `webhooks` manager in `src/premium/webhooks.js`.

If you need customizations (additional headers, different rate limits or secrets) these can be configured per-webhook.
