# OAuth Verification System - Visual Flow

## 🎯 Complete Verification Flow

```
┌─────────────────────────────────────────────────────────────────────┐
│                         USER VERIFICATION FLOW                       │
└─────────────────────────────────────────────────────────────────────┘

  Discord User
      │
      │ (1) Runs command
      ▼
  /verify link
      │
      │ (2) Bot processes
      ▼
┌─────────────────┐
│  Discord Bot    │
│  - Generate     │───────────────────┐
│    token        │                   │
│  - Create link  │                   │
└─────────────────┘                   │
      │                               │
      │ (3) Send link                 │
      ▼                               ▼
  ┌─────────────┐           ┌─────────────────┐
  │  Ephemeral  │           │   DM Message    │
  │   Reply     │           │  (if enabled)   │
  └─────────────┘           └─────────────────┘
      │                               │
      └───────────────┬───────────────┘
                      │
                      │ (4) User clicks link
                      ▼
          https://bot.domain.com/verify?token=xxx
                      │
                      ▼
          ┌──────────────────────┐
          │  Web Server          │
          │  - Validate token    │
          │  - Store in session  │
          └──────────────────────┘
                      │
                      │ (5) Redirect to Discord OAuth
                      ▼
          ┌──────────────────────┐
          │  Discord OAuth       │
          │  - User authorizes   │
          │  - Returns code      │
          └──────────────────────┘
                      │
                      │ (6) OAuth callback
                      ▼
          ┌──────────────────────┐
          │  Web Server          │
          │  - Exchange code     │
          │  - Get user info     │
          │  - Validate token    │
          │  - Check user ID     │
          └──────────────────────┘
                      │
          ┌───────────┴───────────┐
          │                       │
          ▼                       ▼
    ✅ SUCCESS              ❌ FAILED
          │                       │
          ▼                       ▼
┌─────────────────┐     ┌─────────────────┐
│  - Mark verified│     │  - Show error   │
│  - Save to disk │     │  - Explain why  │
│  - Assign role  │     └─────────────────┘
│  - Revoke token │
│  - Show success │
└─────────────────┘
```

## 🔐 Security Validation Steps

```
Token Validation (Step 5)
├── Check token exists in storage
├── Check token not expired (10 min)
└── Store token in session

User Validation (Step 6)
├── Get Discord user ID from OAuth
├── Compare with token's user ID
├── If match: PROCEED
└── If no match: REJECT
```

## 📂 Data Storage Flow

```
Token Generation
┌──────────────────────────────────────┐
│ /verify link command                  │
│   ↓                                  │
│ Generate token (crypto.randomBytes)  │
│   ↓                                  │
│ Store in verificationTokens.json     │
│   {                                  │
│     "token": {                       │
│       "userId": "123",               │
│       "expiresAt": timestamp         │
│     }                                │
│   }                                  │
└──────────────────────────────────────┘

Verification Complete
┌──────────────────────────────────────┐
│ OAuth callback success                │
│   ↓                                  │
│ Delete token from tokens.json        │
│   ↓                                  │
│ Add user to verifiedUsers.json       │
│   {                                  │
│     "123": {                         │
│       "username": "User#1234",       │
│       "verifiedAt": "2026-01-13..."  │
│     }                                │
│   }                                  │
└──────────────────────────────────────┘
```

## 🎭 Role Assignment Flow

```
Verification Success
      │
      ▼
┌──────────────────────┐
│ Check VERIFIED_ROLE  │
│ ID in .env           │
└──────────────────────┘
      │
      ├─────No ID set────────► Skip role assignment
      │
      └─────Has ID
            │
            ▼
      ┌──────────────────────┐
      │ Find user in guilds   │
      └──────────────────────┘
            │
            ├─────Not found────► Log warning
            │
            └─────Found
                  │
                  ▼
            ┌──────────────────────┐
            │ Check bot permissions│
            └──────────────────────┘
                  │
                  ├─────No perms─────► Log error
                  │
                  └─────Has perms
                        │
                        ▼
                  ┌──────────────────────┐
                  │ Assign role to user  │
                  │ ✅ Success           │
                  └──────────────────────┘
```

## 🔄 Token Cleanup Flow

```
Bot Ready Event
      │
      ▼
┌──────────────────────────────┐
│ Start 5-minute interval      │
└──────────────────────────────┘
      │
      │ Every 5 minutes
      ▼
┌──────────────────────────────┐
│ cleanupExpiredTokens()       │
└──────────────────────────────┘
      │
      ▼
┌──────────────────────────────┐
│ Load verificationTokens.json │
└──────────────────────────────┘
      │
      ▼
┌──────────────────────────────┐
│ For each token:              │
│   if (now > expiresAt)       │
│     delete token             │
└──────────────────────────────┘
      │
      ▼
┌──────────────────────────────┐
│ Save updated tokens.json     │
└──────────────────────────────┘
```

## 🌐 HTTP Routes Flow

```
GET /verify?token=xxx
      │
      ├─ No token ────────► 400 Error Page
      │
      ├─ Invalid token ───► 410 Expired Page
      │
      └─ Valid token
            │
            ├─ Store in session
            │
            └─ Redirect to Discord OAuth


GET /verify/callback?code=xxx
      │
      ├─ No code ─────────► 400 Error Page
      │
      ├─ No session ──────► 410 Session Expired
      │
      └─ Has code & session
            │
            ├─ Exchange code for token
            │
            ├─ Get user info
            │
            ├─ Validate token + user ID
            │
            ├─ Invalid ────────► 403 Failed Page
            │
            └─ Valid
                  │
                  ├─ Mark verified
                  │
                  ├─ Assign role
                  │
                  ├─ Revoke OAuth token
                  │
                  └─ 200 Success Page
```

## 📊 State Diagram

```
    [Not Verified]
          │
          │ /verify link
          ▼
    [Token Generated]
          │
          │ Click link
          ▼
    [OAuth Pending]
          │
          │ Authorize
          ▼
    [Validating]
          │
    ┌─────┴─────┐
    │           │
    ▼           ▼
[Success]   [Failed]
    │           │
    │           └──► [Not Verified]
    │
    ▼
[Verified] ◄───── (permanent)
```

## 🔄 Comparison: Button vs Link Verification

```
┌──────────────────────────────┬──────────────────────────────┐
│     Button Verification      │     Link Verification        │
│         (Legacy)             │         (New OAuth)          │
├──────────────────────────────┼──────────────────────────────┤
│ 1. Admin runs /verify setup  │ 1. User runs /verify link    │
│ 2. Bot creates button msg    │ 2. Bot generates token       │
│ 3. User clicks button        │ 3. User clicks link          │
│ 4. Bot assigns role          │ 4. Website → Discord OAuth   │
│ 5. Done                      │ 5. OAuth validates           │
│                              │ 6. Bot assigns role          │
│                              │ 7. Done                      │
├──────────────────────────────┼──────────────────────────────┤
│ ✓ Simple                     │ ✓ More secure                │
│ ✓ Fast                       │ ✓ External verification      │
│ ✗ No external auth           │ ✓ One-time tokens            │
│ ✗ Easy to bypass             │ ✓ Time-limited               │
│ ✗ Guild-only                 │ ✓ Works everywhere           │
└──────────────────────────────┴──────────────────────────────┘
```

## 📝 File Structure

```
tournaments-bot/
├── src/
│   ├── commands/
│   │   └── verification.js ──────► /verify link command
│   ├── dashboard/
│   │   └── server.js ─────────────► OAuth routes
│   ├── storage/
│   │   ├── verificationTokens.js ─► Token management
│   │   └── verifiedUsers.js ──────► User storage
│   └── index.js ──────────────────► Token cleanup
├── data/
│   ├── verificationTokens.json ───► Active tokens
│   └── verifiedUsers.json ────────► Verified users
└── .env ──────────────────────────► Configuration
```

---

**Legend:**
- `───►` : Data flow
- `│` : Process step
- `▼` : Continues to
- `✓` : Advantage
- `✗` : Disadvantage
