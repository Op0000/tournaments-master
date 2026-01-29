## Premium Key System - Complete Guide

### Overview
The premium key system allows server owners to:
- Generate premium activation keys for users
- Keys activate specific premium plans (Starter, Pro, Elite)
- Keys are single-use and expire after 30 days
- Each plan has specific limits on tournaments, players, and features

---

## Plan Limits & Pricing

### Free Plan (No Key Needed)
- **Price**: Free
- **Tournaments**: 3 active max
- **Players per tournament**: 50 max
- **Verification roles**: 1
- **Analytics**: None
- **Storage**: 0.5GB

### Starter Plan (₹100/month or ₹29/week)
- **Key Required**: Yes
- **Tournaments**: 6 active max
- **Players per tournament**: 100 max
- **Verification roles**: 1
- **Analytics**: 30 days history
- **Storage**: 2GB
- **Features**: Custom embed colors, auto registration close

### Pro Plan (₹199/month or ₹59/week)
- **Key Required**: Yes
- **Tournaments**: 15 active max
- **Players per tournament**: 250 max
- **Verification roles**: 5
- **Analytics**: 90 days history, detailed analytics, CSV export
- **Storage**: 10GB
- **Features**: Full automation, custom branding, advanced verification

### Elite Plan (₹299/month or ₹99/week)
- **Key Required**: Yes
- **Tournaments**: Unlimited
- **Players per tournament**: Unlimited
- **Verification roles**: Unlimited
- **Analytics**: Unlimited history
- **Storage**: 100GB
- **Features**: Everything + priority support

---

## Owner Commands (Premium Key Management)

### 1. Generate a Key
```
/genkey @user <plan>
```
**Options:**
- `@user` - The Discord user who will receive the key
- `plan` - Choose: Starter, Pro, or Elite

**Example:**
```
/genkey @john_doe starter
```

**What happens:**
1. Bot generates a 32-character key code
2. Sends DM to the user with:
   - The activation key
   - Plan details and limits
   - Activation instructions
   - 30-day expiration notice
3. Shows confirmation to you with the key code

---

### 2. Manage Keys
```
/managekeys list
```
View all keys you've generated with their status:
- ✅ Used (already redeemed)
- ⏳ Pending (available to activate)
- ❌ Expired (older than 30 days)

---

### 3. Check User's Keys
```
/managekeys userkeys @user
```
View all premium keys assigned to a specific user

---

### 4. Delete a Key
```
/managekeys delete <keycode>
```
Permanently delete a key (useful if you made a mistake)

---

## User Commands (Activate Premium)

### Activate Your Key
```
/activate-key <keycode>
```

**Requirements:**
- Must have "Manage Server" permission in the server
- Key must be assigned to you
- Key must not have expired
- Key must not have been used before

**What happens:**
1. Bot validates your key
2. Activates the specified plan for the server (30 days)
3. Server immediately gets all plan features and limits
4. You receive a DM confirmation

**Example:**
```
/activate-key ABC123DEF456GHI789JKL012MNO345PQRS
```

---

## How Limits Work

When a guild reaches a limit, users see:
```
❌ You've reached the limit for maxActiveTournaments (3).
Upgrade your plan with `/premium upgrade` to increase this limit.
```

### Examples:

**Free Plan - Trying to create 4th tournament:**
```
❌ You've reached the limit for maxActiveTournaments (3).
```

**Starter Plan - Trying to add 101st player:**
```
❌ You've reached the limit for maxPlayersPerTournament (100).
```

**No verification roles left:**
```
❌ You've reached the limit for maxVerificationRoles (1).
```

---

## Key Expiration & Reuse

- **Expiration**: 30 days from creation if not used
- **Single Use**: Each key can only be redeemed once
- **User Locked**: Key works ONLY for the user it was assigned to
- **Guild Independent**: One key activates premium in ONE guild

If a user needs premium in multiple servers, you need to generate separate keys for each server.

---

## Troubleshooting

### "This key is not assigned to you"
The key was generated for a different user. Ask the owner to generate a new key for you.

### "Key has already been used"
The key was already redeemed. Ask the owner for a new key.

### "Key has expired"
Keys expire after 30 days if unused. Ask the owner to generate a fresh key.

### "You need the Manage Server permission"
You must have the "Manage Server" permission to activate premium.

### "User may have DMs disabled"
If the bot couldn't send the DM to the user, you'll get this warning. Share the key code with them manually.

---

## Best Practices

1. **Generate keys in bulk**: If giving premium to multiple users, generate all keys at once
2. **Keep track of keys**: Use `/managekeys list` to monitor pending vs used keys
3. **Share securely**: DMs are the safest way to share keys
4. **Backup**: Save important key codes if DMs fail
5. **Plan upgrades**: Users can't "stack" keys - next key deactivates the previous plan

---

## FAQ

**Q: Can I use one key in multiple servers?**
A: No, each key is single-use. You need separate keys for each server.

**Q: What happens if a key expires?**
A: Ask the owner for a new key. Expired keys cannot be redeemed.

**Q: Can I downgrade after activating premium?**
A: Yes, use `/premium downgrade` to go back to Free plan.

**Q: Do I need to pay to use premium keys?**
A: No, if the owner generates keys for you, they don't cost you anything directly.

**Q: How long is premium active?**
A: 30 days from activation. After that, you need a new key or use `/premium upgrade` for billing.

---

## Security Notes

✅ Keys are cryptographically random (256-bit)
✅ Keys are locked to specific users
✅ Keys are single-use only
✅ Keys expire automatically after 30 days
✅ No payment information required
✅ Owner can delete keys at any time

