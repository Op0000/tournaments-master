# OAuth Verification Quick Reference

## 🚀 Quick Start

### 1. Configure Environment
```bash
# Edit .env
VERIFICATION_URL=http://your-domain.com:9016
VERIFIED_ROLE_ID=YOUR_ROLE_ID  # Optional
```

### 2. Deploy
```bash
npm run register  # Register updated commands
npm start         # Start the bot
```

### 3. Test
```
/verify link  # Get verification link
```

## 📋 Commands

| Command | Permission | Description |
|---------|-----------|-------------|
| `/verify link` | Everyone | Get verification link |
| `/verify setup` | Manage Server | Setup button verification |
| `/verify status` | Manage Server | View verification stats |
| `/verify verified` | Manage Server | List verified users |

## 🔗 Verification URLs

| Route | Method | Description |
|-------|--------|-------------|
| `/verify?token=TOKEN` | GET | Start verification |
| `/verify/callback` | GET | OAuth callback |

## 📁 Storage Files

```
data/
├── verificationTokens.json  # Active tokens
└── verifiedUsers.json       # Verified users
```

## 🔐 Security Checklist

- ✅ OAuth required for verification
- ✅ One-time use tokens
- ✅ 10-minute expiration
- ✅ User ID validation
- ✅ Token cleanup every 5 minutes
- ✅ No database required

## 🐛 Common Issues

### Link doesn't work
- Check `VERIFICATION_URL` in .env
- Ensure port 9016 is accessible
- Verify firewall rules

### Role not assigned
- Set `VERIFIED_ROLE_ID` in .env
- Bot needs permission to assign role
- Bot's role must be higher than verified role

### DM not received
- User has DMs disabled (expected)
- Link still available in ephemeral reply

## 📊 Monitoring

Check verification status:
```
/verify status
```

View verified users:
```
/verify verified
```

Check logs:
```bash
# Token cleanup runs every 5 minutes
# Role assignment logged to console
```

## 🔄 Cleanup

Remove test data:
```bash
rm data/verificationTokens.json
rm data/verifiedUsers.json
```

## 📝 Files Modified

- `src/commands/verification.js` - Added /verify link
- `src/dashboard/server.js` - Added OAuth routes
- `src/storage/verificationTokens.js` - New
- `src/storage/verifiedUsers.js` - New
- `src/index.js` - Added token cleanup
- `.env` - Added verification config

## 🎯 Next Steps

1. Set your domain in `VERIFICATION_URL`
2. Create a Verified role in Discord
3. Add role ID to `.env`
4. Register commands
5. Restart bot
6. Test verification

---

**Status:** ✅ Production Ready
**Docs:** [VERIFICATION_OAUTH_GUIDE.md](VERIFICATION_OAUTH_GUIDE.md)
**Summary:** [OAUTH_IMPLEMENTATION_SUMMARY.md](OAUTH_IMPLEMENTATION_SUMMARY.md)
