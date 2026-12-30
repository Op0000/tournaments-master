# Premium features

Premium access is configured per guild and enforced centrally by `src/premium/plans.js` and `src/premium/featureGates.js`. Use `/premium status`, `/premium plans`, `/premium features`, and `/premium limits` to see the running version's values.

| Plan | Active tournaments | Players per tournament | Active scrims | Verification roles |
| --- | ---: | ---: | ---: | ---: |
| Free | 3 | 50 | 1 | 1 |
| Starter | 6 | 100 | 4 | 1 |
| Pro | 15 | 250 | 12 | 5 |
| Elite | Unlimited | Unlimited | Unlimited | Unlimited |

Plan settings also control scheduled work, automation, analytics retention, branding, exports, public listings, webhooks, and other features. Limits may change with source updates; the values in `src/premium/plans.js` are authoritative.

For implementation and plan-gate guidance, see [PREMIUM_SYSTEM.md](PREMIUM_SYSTEM.md). For owner key operations, see [PREMIUM_KEY_SYSTEM.md](PREMIUM_KEY_SYSTEM.md). This project does not require Stripe configuration to use its premium-key flow; `STRIPE_INTEGRATION_TEMPLATE.js` is only a template.
