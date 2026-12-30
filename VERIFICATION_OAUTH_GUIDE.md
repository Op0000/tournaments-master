# Multi-Guild OAuth Verification System - Complete Guide

## 🌐 Overview
This is a **global verification system** for a public Discord bot. Users verify once and their verification status works across **ALL servers** where the bot is present.

## ✨ Key Features

- **Global Verification**: Verify once, verified everywhere
- **Multi-Guild Support**: Works across unlimited servers
- **Per-Guild Role Assignment**: Each server can have its own verified role
- **OAuth Security**: Discord OAuth2 authentication required
- **One-Time Tokens**: Secure 10-minute expiration
- **Dual Verification Methods**: Button or OAuth link

## 🔄 Verification Flow

```
User → /verify link (any server)
    ↓
Bot generates global token
    ↓
User receives link (DM + ephemeral)
    ↓
User clicks → Discord OAuth
    ↓
OAuth validates identity
    ↓
User marked as GLOBALLY verified
    ↓
Roles assigned in ALL servers with bot
    ↓
Success! Works everywhere
```

## 📁 Files Modified

### Core Implementation:

1. **src/commands/verification.js**
   - `/verify link` - Global verification (anyone can use)
   - `/verify setup` - Per-guild role configuration (admin only)
   - `/verify status` - Guild-specific status (admin only)
   - `/verify verified` - List verified users in guild (admin only)

2. **src/dashboard/server.js**
   - OAuth verification routes
   - Multi-guild role assignment logic
   - Checks each guild for verification setup
   - Assigns roles in ALL guilds where user is member

3. **src/interactions/buttons.js**
   - Button verification now uses global storage
   - Checks global verification status
   - Marks user as globally verified

4. **src/storage/verifiedUsers.js**
   - Global user verification storage
   - Not guild-specific

5. **src/storage/verificationTokens.js**
   - Token management
   - Global token validation

## 🚀 Setup Instructions

### Step 1: Update Environment Variables

```bash
# Edit .env
PUBLIC_BASE_URL=https://your-domain.example

# Optional: Legacy global role (not recommended for multi-guild)
# VERIFIED_ROLE_ID=
```

**Important**: Do NOT set `VERIFIED_ROLE_ID` for multi-guild bots. Instead, use per-guild setup.

### Step 2: Per-Guild Configuration

In each server where you want verification:

```
/verify setup #verification-channel @VerifiedRole
```

This configures:
- Verification channel (for button)
- Role to assign when user verifies

Each guild can have a different verified role!

### Step 3: Register Commands & Start

```bash
npm run register
npm start
```

## 💡 Usage

### For Users (Any Guild)

**Method 1: OAuth Link (Recommended)**
```
/verify link
```
- Works from any server with the bot
- Verification is global
- Most secure method

**Method 2: Button**
- Click button in verification channel
- Also creates global verification
- Instant (no OAuth redirect)

### For Admins (Per Guild)

**Setup Verification:**
```
/verify setup #channel @role
```

**Check Status:**
```
/verify status
```
Shows:
- How many verified users in THIS guild
- Total guild members
- Verification rate

**List Verified Members:**
```
/verify verified
```
Shows verified members in THIS guild only.

## 🔐 Security Model

### Global Verification Storage
```json
// data/verifiedUsers.json
{
  "123456789": {
    "username": "Player#1234",
    "verifiedAt": "2026-01-13T12:00:00Z"
  }
}
```

### Per-Guild Configuration
```json
// data/GUILD_ID.json
{
  "verification": {
    "enabled": true,
    "channel": "channel_id",
    "role": "role_id"
  }
}
```

### Token System
```json
// data/verificationTokens.json
{
  "token_hash": {
    "userId": "123456789",
    "expiresAt": 1730000000
  }
}
```

## 🎯 How Multi-Guild Works

### Verification Process:
1. User verifies in **any** server
2. System marks user as globally verified
3. System checks **all** guilds bot is in
4. For each guild where:
   - User is a member
   - Verification is setup (`/verify setup`)
   - User doesn't have the role yet
5. Assign the configured role

### Example Scenario:

**User joins 3 servers with the bot:**
- Server A: Has verification setup with @Verified role
- Server B: Has verification setup with @Member role  
- Server C: No verification setup

**User runs `/verify link` in Server A:**
1. User completes OAuth verification
2. User marked as globally verified
3. Bot assigns @Verified role in Server A
4. Bot assigns @Member role in Server B
5. Nothing happens in Server C (no setup)

**User later joins Server D:**
- Admin runs `/verify setup` with @Trusted role
- User already globally verified
- Next time user interacts, they can get the role
- Or admin can manually assign based on verified status

## 📊 Verification Status by Guild

Each guild sees only their members:

```
Server A:
- Total members: 1000
- Verified in this server: 850
- Rate: 85%

Server B:
- Total members: 500
- Verified in this server: 400
- Rate: 80%
```

Global verification count is stored centrally but displayed per-guild.

## 🔧 Technical Details

### Role Assignment Logic

```javascript
// When user verifies:
for each guild in bot.guilds:
  if user is member of guild:
    load guild verification config
    if config.enabled and config.role:
      if user doesn't have role:
        assign role
        log success
```

### Why Per-Guild Configuration?

- Different servers have different role names
- Some servers may not want verification
- Allows flexibility for server admins
- Scales to unlimited servers

### Why Global Verification?

- User convenience (verify once)
- Reduced friction
- Better security (OAuth once)
- Prevents verification spam

## 🐛 Troubleshooting

### User verified but no role in new server

**Cause**: Server admin hasn't run `/verify setup`

**Fix**: Admin runs:
```
/verify setup #channel @role
```

Then user can:
- Click the button (instant)
- Or wait for next verification check

### Role not assigned in some servers

**Possible causes:**
1. Bot doesn't have `Manage Roles` permission
2. Bot's role is lower than verified role
3. Verification not setup in that server

**Fix**:
```
1. Check bot permissions
2. Move bot role higher
3. Run /verify setup if needed
```

### Verification button vs link confusion

**Both methods are supported:**
- Button: Quick, guild-specific looking but globally verified
- Link: OAuth-based, clearly global, more secure

**Recommendation**: Educate users that both create global verification.

## 📈 Scaling Considerations

### Storage
- Global verification list grows linearly with unique users
- Per-guild configs are small
- Token storage is temporary (10 min expiry, auto-cleanup)

### Performance
- Role assignment loops through all guilds
- For large bots (1000+ guilds), this may take time
- Non-blocking: doesn't affect user experience
- Logged for monitoring

### Optimization Tips
- Keep guild configs minimal
- Use caching for guild data
- Consider rate limits for role assignment
- Monitor bot memory usage

## 🚦 Deployment Checklist

- [x] Update `VERIFICATION_URL` to public domain
- [x] Remove or comment out `VERIFIED_ROLE_ID` (not used)
- [x] Register commands: `npm run register`
- [x] Start bot: `npm start`
- [x] Test verification in multiple guilds
- [x] Verify role assignment in all guilds
- [x] Check logs for errors

## 📝 Migration from Single-Guild

If you had single-guild verification before:

1. Old data in `guildData.verification.verified[]` is **not** migrated
2. Users need to re-verify using new system
3. Old button verification overwrites to use global storage
4. Both systems can coexist temporarily

**Migration Script** (if needed):
```javascript
// Run once to migrate old data
import { loadGuild } from './src/storage/guildStore.js';
import { markUserVerified } from './src/storage/verifiedUsers.js';

const guildIds = ['guild1', 'guild2']; // Your guild IDs
for (const guildId of guildIds) {
  const data = loadGuild(guildId);
  if (data.verification?.verified) {
    for (const userId of data.verification.verified) {
      markUserVerified(userId, 'Unknown#0000');
      console.log(`Migrated ${userId}`);
    }
  }
}
```

## 🎉 Summary

**What Changed:**
- Verification is now **global** across all guilds
- Role assignment is **per-guild** configured
- Users verify **once**, works everywhere
- Admins configure **per-guild** settings

**What Stayed the Same:**
- `/verify link` command syntax
- OAuth security flow
- Token expiration (10 minutes)
- Button verification still works

**Discord OAuth2 Redirect URIs:**
- `https://your-domain.example/api/auth/callback`
- `https://your-domain.example/verify/callback`

---

**Status**: ✅ Production-Ready Multi-Guild System  
**Tested**: Multiple guild scenarios  
**Scalable**: Unlimited guilds supported
