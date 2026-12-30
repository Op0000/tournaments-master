# Premium Key System - Quick Start Guide

## 🚀 In 60 Seconds

### What Is It?
A system where **you (the owner)** generate premium activation keys that unlock plans in your Discord server with specific limits.

### The Flow
```
Owner: /genkey @user starter
  ↓
Bot sends user key via DM
  ↓
User: /activate-key ABC123...
  ↓
Guild gets 6 tournaments, 100 players (Starter plan limits)
  ↓
User tries to create 7th tournament → BLOCKED ❌
```

---

## 👨‍💼 Owner's Quick Start

### 1. Make Sure OWNER_ID is Set
In your `.env` file:
```env
OWNER_ID=your_discord_user_id_here
```

### 2. Generate a Key
```
/genkey @john_doe starter
```

The bot will:
- Create a random key
- Send it to john_doe via DM
- Show you confirmation

### 3. Done!
User will receive the key in DM and can activate it anytime.

---

## 👤 User's Quick Start

### 1. Receive Key from Owner
Check your DMs for:
- Your activation key (32 characters)
- Plan details
- How to activate

### 2. Activate in Your Server
Go to the server and run:
```
/activate-key ABC123DEF456GHI789JKL012MNO345PQRS
```

(Replace with your actual key)

### 3. Done!
Your server now has premium! ✅

---

## 📊 Plan Limits

### Free (No Key Needed)
- 3 tournaments max
- 50 players max
- 1 verification role

### Starter (via Key)
- 6 tournaments max
- 100 players max
- ₹100/month

### Pro (via Key)
- 15 tournaments max
- 250 players max
- ₹199/month

### Elite (via Key)
- Unlimited tournaments
- Unlimited players
- ₹299/month

---

## ⚡ Common Commands

### Owners
```
/genkey @user starter              Generate key
/managekeys list                   See your keys
/managekeys userkeys @user         See user's keys
/managekeys delete ABC123...       Delete a key
```

### Users
```
/activate-key ABC123...            Activate premium
/premium status                    Check plan
/premium features                  See features
/premium limits                    Check limits
```

---

## ❓ FAQ

**Q: Can I use one key in multiple servers?**
A: No, one key = one server only.

**Q: What if the key expires?**
A: Ask owner for a new key. Keys expire after 30 days if unused.

**Q: Can I downgrade?**
A: Yes, use `/premium downgrade` to go back to free.

**Q: What if DM fails?**
A: Owner will get a warning. They can share key code manually.

**Q: Are keys secure?**
A: Yes! Random 256-bit codes, single-use, user-locked.

---

## 🎯 Quick Troubleshooting

| Problem | Solution |
|---------|----------|
| "Key not found" | Check key spelling, ask owner for new one |
| "Key already used" | Ask owner for new key |
| "Not assigned to you" | Key is for different user, ask owner |
| "You need Manage Server permission" | Ask server admin to activate |
| "Key expired" | Older than 30 days, ask for new one |

---

## 📝 Key Facts

✅ **Single-use**: Can only activate once
✅ **User-locked**: Only assigned user can redeem
✅ **Guild-locked**: Activates in ONE guild
✅ **Auto-expire**: 30 days if unused
✅ **Limits enforced**: Automatically blocks when limit reached
✅ **₹ Currency**: All pricing in Indian Rupees

---

## 🎉 That's It!

You're ready to go. Generate keys, activate them, enjoy premium features!

Need help? Check the full guides:
- `PREMIUM_KEY_SYSTEM.md` - Complete user guide
- `PREMIUM_KEY_IMPLEMENTATION.md` - Technical details
- `PREMIUM_KEY_COMPLETE.md` - Full reference

