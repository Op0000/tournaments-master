# Discord OAuth Verification System - Implementation Guide

## Overview
This implementation provides a secure link-based user verification system using Discord OAuth2. Users verify their accounts by clicking a link that redirects them to Discord's OAuth login.

## Flow Diagram

```
User → /verify link → Bot generates token → User receives link (DM + ephemeral)
                                                      ↓
                                            User clicks link
                                                      ↓
                                            Website → Discord OAuth
                                                      ↓
                                            OAuth Callback validates:
                                            - Token exists
                                            - Token not expired
                                            - User ID matches
                                                      ↓
                                            Success → Mark verified
                                                   → Store user data
                                                   → Invalidate token
                                                   → Assign role (optional)
```

## Files Modified/Created

### Created Files:
1. **src/storage/verificationTokens.js** - Token storage and management
2. **src/storage/verifiedUsers.js** - Verified users storage

### Modified Files:
1. **src/commands/verification.js** - Added `/verify link` subcommand
2. **src/dashboard/server.js** - Added OAuth verification routes
3. **src/index.js** - Added token cleanup task
4. **.env** - Added verification configuration

## Configuration

### Environment Variables (.env)

```env
# Required OAuth credentials
CLIENT_ID=your_client_id
CLIENT_SECRET=your_client_secret

# Verification URL (your bot's public URL)
VERIFICATION_URL=http://your-domain.com:9016

# Optional: Role to assign on verification (leave empty to disable)
VERIFIED_ROLE_ID=
```

### Setup Instructions

1. **Update .env file** with your domain/IP in `VERIFICATION_URL`
2. **Add verified role** (optional): Create a role in Discord and add its ID to `VERIFIED_ROLE_ID`
3. **Register commands**: Run `npm run register` to register the updated `/verify` command
4. **Restart bot**: Start/restart the bot with `npm start`

## Usage

### For Users

1. Run `/verify link` in Discord
2. Receive verification link via:
   - Ephemeral reply (only you can see)
   - DM (if DMs are open)
3. Click the link
4. Login with Discord
5. Done! You're verified

### For Admins

**Button-based verification (legacy - still works):**
```
/verify setup #verification-channel @Verified
```
This creates a verification button in the channel.

**Link-based verification (new):**
Users can run `/verify link` themselves - no setup needed!

**View verification status:**
```
/verify status
/verify verified
```

## Technical Details

### Token System

**Token Structure:**
```json
{
  "token_hash": {
    "userId": "123456789",
    "expiresAt": 1730000000
  }
}
```

**Security Features:**
- 64-character hex token (256 bits of entropy)
- 10-minute expiry
- One-time use only
- User-bound (must match OAuth user ID)
- Automatic cleanup every 5 minutes

### Verified Users Storage

**Data Structure:**
```json
{
  "123456789": {
    "username": "Player#1234",
    "verifiedAt": "2026-01-13T12:00:00Z"
  }
}
```

### Routes

**GET /verify?token=TOKEN**
- Validates token exists
- Redirects to Discord OAuth

**GET /verify/callback**
- OAuth callback handler
- Validates user ID matches token
- Marks user as verified
- Assigns role (if configured)
- Returns success/failure HTML page

## API Endpoints

### Verification Routes (Public)

```
GET /verify?token=TOKEN
GET /verify/callback
```

No authentication required - OAuth handles identity verification.

## Security Considerations

✅ **Implemented:**
- Discord OAuth required for verification
- Tokens are user-bound and validated
- One-time use tokens
- Automatic token expiration
- Tokens invalidated after use
- Session-based token storage during OAuth flow

⚠️ **Notes:**
- No rate limiting on token generation (users can spam `/verify link`)
- No IP validation (tokens work from any IP)
- Tokens stored in plain text (acceptable for short-lived tokens)

## Testing

### Test Token Generation
```bash
node -e "
import('./src/storage/verificationTokens.js').then(mod => {
  const token = mod.generateToken('TEST_USER_ID', 10);
  console.log('Token:', token);
  console.log('Valid:', mod.getTokenData(token));
});
"
```

### Test User Verification
```bash
node -e "
import('./src/storage/verifiedUsers.js').then(mod => {
  mod.markUserVerified('TEST_ID', 'TestUser#1234');
  console.log('Verified:', mod.isUserVerified('TEST_ID'));
  console.log('Data:', mod.getVerifiedUser('TEST_ID'));
});
"
```

### Manual Test Flow

1. Start bot: `npm start`
2. Run `/verify link` in Discord
3. Click the link
4. Verify through Discord OAuth
5. Check verification status with `/verify status`

## Troubleshooting

### Issue: Link doesn't work
- Check `VERIFICATION_URL` in .env is correct
- Ensure bot dashboard is running on correct port
- Verify firewall allows connections to the port

### Issue: "Session Expired" error
- Token expired (10 minute limit)
- Request new link with `/verify link`

### Issue: Role not assigned
- Check `VERIFIED_ROLE_ID` is set in .env
- Verify bot has permission to assign the role
- Ensure bot's role is higher than the verified role
- Check bot is in the same guild as the user

### Issue: DM not received
- User has DMs disabled
- Link still sent as ephemeral reply
- User can check their Discord messages

## Backward Compatibility

The legacy button-based verification system (`verify_button`) remains fully functional:
- Existing verification setups are not affected
- Button verification still works
- Both systems can coexist
- Both systems mark users in the guild-specific verification list

## Future Enhancements (Not Implemented)

- Rate limiting on token generation
- Multiple verification methods (email, phone)
- Verification analytics dashboard
- Bulk verification management
- Verification webhooks for external systems

## Support

For issues or questions:
1. Check bot logs for errors
2. Verify environment variables are correct
3. Test with manual commands first
4. Check Discord API status
