# Premium key quick start

1. Configure `OWNER_ID` and `OWNER_GUILD_ID`.
2. Run `npm run register`.
3. Owner: run `/genkey user:<user> plan:<plan> duration:<7|30>`.
4. Recipient: run `/activate-key key:<code>` in the target guild with **Manage Server** permission.
5. Verify with `/premium status` and `/premium features`.

Use `/managekeys` to list, inspect, or delete owner-generated keys. Keep key codes and the `data/` directory private. See [PREMIUM_KEY_SYSTEM.md](PREMIUM_KEY_SYSTEM.md) for recovery and security guidance.
