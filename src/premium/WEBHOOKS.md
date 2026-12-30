# Webhook integrations

Custom webhooks are a Pro/Elite feature. Manage them with `/webhooks` or the authenticated dashboard. Webhook definitions, delivery counters, and the most recent 1,000 log entries per guild are stored in that guild's private `data/` record.

## Events currently emitted

- `tournament.created` — tournament data at creation
- `tournament.updated` — changes such as slots, groups, rules, or automation settings
- `tournament.started` — tournament ID, player IDs, and start time
- `tournament.ended` — tournament ID, final player IDs, and end time
- `verification.verified` — verified user ID and username

The exact `data` fields vary by event. Generic webhook bodies have this shape:

```json
{
  "version": "1.0",
  "event": "tournament.started",
  "eventId": "evt_<timestamp>_<random>",
  "guildId": "<guild-id>",
  "timestamp": "<ISO-8601 timestamp>",
  "data": {}
}
```

Discord webhook URLs receive a Discord embed body instead of the generic JSON envelope.

## Headers and signature verification

Requests include `Content-Type`, `X-TM-Signature`, `X-TM-Timestamp`, `X-TM-Payload-Version`, and `User-Agent`. Each configured webhook has its own generated `secret`.

The signature is `sha256=` followed by the lowercase hex HMAC-SHA256 of:

```text
<X-TM-Timestamp>.<exact request body bytes>
```

Verify the signature using the webhook's secret and the exact received body, then reject timestamps outside a short replay window. Do not log or publish webhook secrets.

## Delivery behavior

- Default rate limit: 60 delivery attempts per 60 seconds per webhook (in-memory state; resets on process restart).
- Default retry count: 3 total attempts, with exponential delay based on a 5-second default retry delay.
- Failed or rate-limited deliveries are logged and do not change tournament state.
- `/webhooks test` sends a `test` event.

Consumers should tolerate retries and avoid treating delivery as exactly-once. Monitor webhook logs from `/webhooks logs`; delivery is best-effort, not a durable queue.
