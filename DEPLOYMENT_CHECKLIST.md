# OAuth Verification Deployment Checklist

## ✅ Pre-Deployment Checklist

### 1. Environment Configuration
- [ ] Update `VERIFICATION_URL` in .env with your actual domain/IP
  ```env
  VERIFICATION_URL=http://your-domain.com:9016
  ```
- [ ] (Optional) Create a Verified role in Discord
- [ ] (Optional) Add role ID to `VERIFIED_ROLE_ID` in .env
  ```env
  VERIFIED_ROLE_ID=1234567890
  ```
- [ ] Verify `CLIENT_ID` and `CLIENT_SECRET` are set
- [ ] Verify `DASHBOARD_PORT` is set (default: 9016)

### 2. Discord Bot Setup
- [ ] Bot has `applications.commands` scope
- [ ] Bot has `Manage Roles` permission (if using role assignment)
- [ ] Bot's role is higher than the Verified role
- [ ] Bot is invited to your guild

### 3. Server Configuration
- [ ] Port 9016 is open in firewall
- [ ] Domain/IP is publicly accessible
- [ ] SSL certificate (if using HTTPS) is valid
- [ ] Reverse proxy configured (if using one)

### 4. File Verification
- [ ] `src/storage/verificationTokens.js` exists
- [ ] `src/storage/verifiedUsers.js` exists
- [ ] `src/commands/verification.js` updated with `/verify link`
- [ ] `src/dashboard/server.js` has OAuth routes
- [ ] `src/index.js` has token cleanup
- [ ] `data/` directory exists

## 🚀 Deployment Steps

### Step 1: Update Environment
```bash
# Edit .env file
nano .env

# Set:
VERIFICATION_URL=http://your-domain.com:9016
VERIFIED_ROLE_ID=YOUR_ROLE_ID  # Optional
```

### Step 2: Install Dependencies (if needed)
```bash
npm install
```

### Step 3: Register Commands
```bash
npm run register
```

Expected output:
```
✅ Successfully registered commands
```

### Step 4: Start Bot
```bash
npm start
```

Expected output:
```
🤖 Logged in as YourBot#1234
🌐 Dashboard running on port 9016
```

### Step 5: Test Verification

#### Test 1: Generate Link
```
1. Open Discord
2. Run: /verify link
3. Check: Ephemeral reply received
4. Check: DM received (if enabled)
```

#### Test 2: Verify Account
```
1. Click the verification link
2. Check: Redirected to Discord OAuth
3. Authorize the application
4. Check: Success page displayed
5. Check: Role assigned (if configured)
```

#### Test 3: Verify Status
```
1. Run: /verify status (admin only)
2. Check: Shows 1 verified member
3. Run: /verify verified (admin only)
4. Check: Shows your username
```

## 🔍 Verification Tests

### Token Generation Test
```bash
node -e "
import('./src/storage/verificationTokens.js').then(mod => {
  const token = mod.generateToken('TEST_ID', 10);
  console.log('✅ Token generated:', token.substring(0, 16) + '...');
  console.log('✅ Token valid:', !!mod.getTokenData(token));
  mod.validateAndConsumeToken(token, 'TEST_ID');
  console.log('✅ Token consumed:', !mod.getTokenData(token));
});
"
```

Expected output:
```
✅ Token generated: a1b2c3d4e5f6g7h8...
✅ Token valid: true
✅ Token consumed: true
```

### User Storage Test
```bash
node -e "
import('./src/storage/verifiedUsers.js').then(mod => {
  mod.markUserVerified('TEST_ID', 'TestUser#1234');
  console.log('✅ User verified:', mod.isUserVerified('TEST_ID'));
  console.log('✅ User data:', mod.getVerifiedUser('TEST_ID'));
  mod.removeVerification('TEST_ID');
  console.log('✅ User removed:', !mod.isUserVerified('TEST_ID'));
});
"
```

Expected output:
```
✅ User verified: true
✅ User data: { username: 'TestUser#1234', verifiedAt: '...' }
✅ User removed: true
```

## 🐛 Troubleshooting

### Issue: Commands not showing
**Fix:**
```bash
npm run register
# Wait 5 minutes for Discord to sync
```

### Issue: Link returns 404
**Check:**
- [ ] Bot is running
- [ ] Dashboard port is correct
- [ ] `VERIFICATION_URL` matches your domain
- [ ] Firewall allows connections

**Test:**
```bash
curl http://localhost:9016/verify?token=test
# Should return HTML page (not 404)
```

### Issue: OAuth fails
**Check:**
- [ ] `CLIENT_ID` is correct
- [ ] `CLIENT_SECRET` is correct
- [ ] Redirect URI matches in Discord app settings
- [ ] Bot has `identify` and `guilds` scopes

### Issue: Role not assigned
**Check:**
- [ ] `VERIFIED_ROLE_ID` is set in .env
- [ ] Role exists in the guild
- [ ] Bot has `Manage Roles` permission
- [ ] Bot's role is higher than verified role

**Verify:**
```bash
# Check .env
grep VERIFIED_ROLE_ID .env

# Check bot logs for role assignment
# Should see: "✅ Assigned verified role to USERNAME in GUILD"
```

### Issue: Token expired immediately
**Check:**
- [ ] System clock is correct
- [ ] Token expiry is 10 minutes (600000 ms)

**Verify:**
```bash
node -e "
import('./src/storage/verificationTokens.js').then(mod => {
  const token = mod.generateToken('TEST', 10);
  const data = mod.getTokenData(token);
  const now = Date.now();
  const expiresIn = Math.round((data.expiresAt - now) / 1000);
  console.log('Token expires in', expiresIn, 'seconds');
});
"
```

## 📊 Monitoring

### Check Bot Status
```bash
# View logs
tail -f logs/bot.log  # If using PM2 or similar

# Check token cleanup (runs every 5 minutes)
# Should see periodic cleanup in logs
```

### Check Data Files
```bash
# View active tokens
cat data/verificationTokens.json

# View verified users
cat data/verifiedUsers.json

# Check file sizes
ls -lh data/
```

### Health Checks
```bash
# Check dashboard
curl http://localhost:9016/api/status

# Check verification endpoint
curl http://localhost:9016/verify?token=test

# Should return HTML, not JSON error
```

## 🔒 Security Verification

- [ ] Tokens are 64 characters (256-bit)
- [ ] Tokens expire in 10 minutes
- [ ] Tokens are one-time use
- [ ] OAuth callback validates user ID
- [ ] Session-based token storage
- [ ] OAuth tokens are revoked after use
- [ ] No sensitive data in logs

## 📝 Post-Deployment

### 1. Document Configuration
- [ ] Record verification URL
- [ ] Record verified role ID
- [ ] Document any custom changes

### 2. User Communication
- [ ] Announce new verification method
- [ ] Provide instructions to users
- [ ] Update server rules/info

### 3. Monitor
- [ ] Watch logs for errors
- [ ] Check token cleanup runs
- [ ] Monitor verification success rate
- [ ] Respond to user issues

## ✅ Success Criteria

All of the following should be true:
- [ ] Bot starts without errors
- [ ] `/verify link` command appears in Discord
- [ ] Verification link is generated
- [ ] Link redirects to Discord OAuth
- [ ] OAuth callback succeeds
- [ ] User is marked as verified
- [ ] Role is assigned (if configured)
- [ ] Success page is displayed
- [ ] Token is consumed (one-time use)
- [ ] Token cleanup runs every 5 minutes
- [ ] No errors in logs

## 📚 Additional Resources

- [VERIFICATION_OAUTH_GUIDE.md](VERIFICATION_OAUTH_GUIDE.md) - Full documentation
- [OAUTH_IMPLEMENTATION_SUMMARY.md](OAUTH_IMPLEMENTATION_SUMMARY.md) - Implementation details
- [OAUTH_FLOW_DIAGRAM.md](OAUTH_FLOW_DIAGRAM.md) - Visual flows
- [OAUTH_QUICK_REFERENCE.md](OAUTH_QUICK_REFERENCE.md) - Quick commands

---

**Deployment Date:** _____________
**Deployed By:** _____________
**Status:** [ ] Success  [ ] Failed  [ ] Pending

**Notes:**
```

```
