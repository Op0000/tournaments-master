# Premium system

## Source of truth

`src/premium/plans.js` defines Free, Starter, Pro, and Elite features and limits. `premiumUtils.js` resolves a guild's effective plan; `featureGates.js` centralizes feature and quota checks. Commands and dashboard APIs should use these helpers instead of duplicating plan rules.

## Current plan limits

| Plan | Active tournaments | Players/tournament | Active scrims | Teams/scrim | Scheduled scrims | Verification roles |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Free | 3 | 50 | 1 | 8 | 0 | 1 |
| Starter | 6 | 100 | 4 | 16 | 2 | 1 |
| Pro | 15 | 250 | 12 | 32 | 12 | 5 |
| Elite | Unlimited | Unlimited | Unlimited | Unlimited | Unlimited | Unlimited |

These are source-defined values, not a promise of service or pricing. Check `PLAN_CONFIG` for analytics retention and individual feature flags.

## Feature families

- Core tournament, scrim, points, leaderboard, and verification functions are available on Free within its limits.
- Starter adds basic analytics, history, scheduling/automation options, and customization.
- Pro adds broader automation and analytics, custom branding, multiple verification roles, exports, public listings, and webhooks.
- Elite includes all configured features and removes the configured numeric caps.

Exact feature gates can differ by operation; `/premium features` shows the current guild's accessible features.

## Owner-issued keys

`/genkey` creates a key for a Discord user and a selected paid plan/duration. The recipient uses `/activate-key key:<code>` in the target guild with **Manage Server** permission. Owners can list, inspect, and delete generated keys with `/managekeys`. Keep `data/` private; it stores key records and guild state.

## Developer guidance

Use `checkFeatureGate` or `checkLimitGate` from `src/premium/featureGates.js` before restricted actions. Keep downgrade behavior non-destructive: denying a feature must not delete existing guild configuration. Add tests for changed plan behavior.

For the operator and user workflow notes, see [README_PREMIUM.md](md-spam/README_PREMIUM.md) and [PREMIUM_KEY_SYSTEM.md](PREMIUM_KEY_SYSTEM.md).
