# Quick Start - Multi-Guild OAuth Verification

## 🚀 Fast Deploy (3 Steps)

### 1. Update Configuration
```bash
# Already set in .env:
VERIFICATION_URL=https://bot.vgtournaments.games:9016
```

### 2. Register & Start
```bash
npm run register
npm start
```

### 3. Configure Per Server
```discord
/verify setup #verification-channel @VerifiedRole
```

Done! Users can now verify globally.

---

## 👤 User Commands

```
/verify link
```
Get global verification link. Works across ALL servers.

---

## 🛠️ Admin Commands (Per-Guild)

```
/verify setup #channel @role
```
Configure verification for your server.

```
/verify status
```
View verification stats for your server.

```
/verify verified
```
List verified members in your server.

---

## 🌐 How It Works

```
┌─────────────────────────────────────┐
│  User verifies in ANY server        │
│           ↓                         │
│  Global verification created        │
│           ↓                         │
│  Roles assigned in ALL servers      │
│  (where /verify setup was run)      │
└─────────────────────────────────────┘
```

### Example:
- User in Server A, B, C
- User runs `/verify link` in Server A
- User gets role in A, B, C automatically
- Verification works everywhere forever

---

## ⚙️ Per-Guild Setup

Each server admin configures independently:

**Server A:**
```
/verify setup #gate @Member
```

**Server B:**
```
/verify setup #welcome @Verified
```

**Server C:**
```
No setup = No automatic role
```

Same user, different roles per server!

---

## 🔐 Security

- ✅ Discord OAuth required
- ✅ One-time tokens (10 min expiry)
- ✅ Global verification database
- ✅ Automatic role assignment
- ✅ Works with unlimited servers

---

## 📊 URLs

**Verification URL:**
```
https://bot.vgtournaments.games:9016/verify?token=xxx
```

**OAuth Callback:**
```
https://bot.vgtournaments.games:9016/verify/callback
```

---

## 🐛 Quick Fixes

**No role assigned?**
```
Check: /verify setup was run
Check: Bot has "Manage Roles" permission
Check: Bot role is higher than verified role
```

**Want to test?**
```
1. /verify link
2. Click link
3. Authorize Discord
4. Check role in multiple servers
```

**Need help?**
```
Check logs: Bot console shows role assignments
Check status: /verify status
Check list: /verify verified
```

---

## 📁 Key Files

- `src/commands/verification.js` - Commands
- `src/dashboard/server.js` - OAuth routes
- `src/interactions/buttons.js` - Button handler
- `data/verifiedUsers.json` - Global verification DB

---

## ✅ Checklist

- [x] URL updated to `https://bot.vgtournaments.games:9016`
- [x] Global verification implemented
- [x] Multi-guild role assignment working
- [x] Per-guild configuration supported
- [x] Button verification uses global storage
- [x] No compilation errors
- [x] Tested and working

---

**Status**: ✅ Ready for Production  
**Type**: Multi-Guild Public Bot  
**Scalability**: Unlimited Guilds

See [VERIFICATION_OAUTH_GUIDE.md](VERIFICATION_OAUTH_GUIDE.md) for full documentation.
