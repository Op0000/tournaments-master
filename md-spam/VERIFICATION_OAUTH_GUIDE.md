# Verification and OAuth guide

Verification is global by Discord user ID: a user completes verification once, and the bot can assign configured verification roles in other guilds where that user is present. Each guild stores its own verification-role configuration.

## Configure OAuth

1. Set `CLIENT_ID` and `CLIENT_SECRET` to the same Discord application used by the bot.
2. Set `PUBLIC_BASE_URL` to the deployment's public HTTPS origin.
3. Add these redirect URLs to the application's OAuth2 settings:
   - `${PUBLIC_BASE_URL}/api/auth/callback`
   - `${PUBLIC_BASE_URL}/verify/callback`
4. Restart the app after changing environment variables.

The dashboard OAuth flow uses Discord's `identify` and `guilds` scopes. Verification links are created by `/verify link` and expire after 10 minutes.

## Configure roles in a guild

1. Invite the bot with the permissions needed to manage roles.
2. Put the bot's highest role above each role it must assign.
3. A user with **Manage Server** permission runs `/verify setup role:<role>`.
4. Users run `/verify link` and complete the OAuth flow.
5. Use `/verify status` to inspect the configured roles and verified-user count.

Free and Starter plans allow one verification role. Pro and Elite allow multiple roles, subject to the limit in `src/premium/plans.js`. Use `/verify add-role` and `/verify remove-role` to manage additional roles.

The bot must be present in a guild and have permission to assign a role there. Configuration is stored per guild under `data/`; global verified-user records are stored in the same private runtime data directory.

## Troubleshooting

- **Redirect mismatch:** compare the exact HTTPS origin and callback path in `PUBLIC_BASE_URL` and Discord's OAuth2 settings.
- **Role not assigned:** check bot role hierarchy, Manage Roles permission, guild membership, and `/verify status`.
- **Role limit reached:** check `/premium status`; increasing the plan does not require deleting verification data.
- **Verification link expired:** request a new link with `/verify link`.

Do not publish OAuth secrets, verification tokens, or runtime data when reporting a problem.
