# Command Flow & Architecture Guide

## System Architecture

```
Discord User
    ↓
/slash_command
    ↓
Discord.js Client
    ↓
index.js (interactionCreate handler)
    ↓
    ├─→ isChatInputCommand() → Load from client.commands collection
    │           ↓
    │       Execute handler from module
    │           ↓
    │       Load guildData from storage
    │           ↓
    │       Process subcommands
    │           ↓
    │       Build embed response
    │           ↓
    │       Save data (if modified)
    │           ↓
    │       Reply with embed
    │
    └─→ isButton() or isStringSelectMenu() → handleButtons()
                ↓
            Check customId
                ↓
            Process interaction
                ↓
                ├─→ Update message with new embed
                ├─→ Reply with confirmation
                └─→ Perform data operation

        Reply to Discord
            ↓
        Display to User
```

---

## Command Category Flow

### 🏆 TOURNAMENT COMMANDS
```
/tournament
├── create [id] [name] [maxslots] [groups]
│   ├─ Check: ManageGuild permission
│   ├─ Check: Tournament ID uniqueness
│   ├─ Action: Create tournament in guildData
│   └─ Response: Success embed with details
│
├── list [filter?]
│   ├─ Get: All tournaments from guildData
│   ├─ Filter: By status if provided
│   └─ Response: List embed with counts
│
├── view [id]
│   ├─ Get: Tournament by ID
│   ├─ Check: Exists
│   └─ Response: Detail embed with players
│
├── join [id]
│   ├─ Get: Tournament by ID
│   ├─ Check: Open, not full, not joined
│   ├─ Action: Add user to players array
│   └─ Response: Success embed
│
├── leave [id]
│   ├─ Get: Tournament by ID
│   ├─ Check: User is joined
│   ├─ Action: Remove user from players
│   └─ Response: Success embed
│
├── manage [id] [action] [params]
│   ├─ Check: ManageGuild permission
│   ├─ Get: Tournament by ID
│   └─ Action Branch:
│       ├─ players → List all players
│       ├─ kick [user] → Remove player
│       ├─ slots [number] → Update maxSlots
│       ├─ groups [number] → Update groups
│       ├─ start → Change lifecycle to "started"
│       └─ end → Change lifecycle to "ended"
│
└── announce [id] [channel] [message?]
    ├─ Check: ManageGuild permission
    ├─ Get: Tournament by ID
    ├─ Action: Send announce embed to channel
    └─ Response: Confirmation embed
```

### 💎 POINTS & REWARDS FLOW
```
/points
├── add [user] [amount] [reason?]
│   ├─ Check: ManageGuild permission
│   ├─ Initialize: points[userID] ??= 0
│   ├─ Action: += amount
│   ├─ Save: guildData
│   └─ Response: Embed with new total
│
├── remove [user] [amount] [reason?]
│   ├─ Check: ManageGuild permission
│   ├─ Get: Current points
│   ├─ Action: -= amount (min 0)
│   ├─ Save: guildData
│   └─ Response: Embed with remaining
│
├── view [user?]
│   ├─ Get: User (self if not specified)
│   ├─ Get: Points balance
│   └─ Response: User card embed
│
├── set [user] [amount]
│   ├─ Check: ManageGuild permission
│   ├─ Get: Previous amount
│   ├─ Action: = amount
│   ├─ Save: guildData
│   └─ Response: Embed with before/after
│
└── reset
    ├─ Check: ManageGuild permission
    ├─ Get: Count of users with points
    ├─ Action: Clear points object
    ├─ Save: guildData
    └─ Response: Confirmation with count
```

### 🏅 LEADERBOARD FLOW
```
/leaderboard [page?]
├─ Get: All points from guildData
├─ Sort: Descending by value
├─ Paginate: 10 per page
├─ Calculate: Page bounds, totals
├─ Build: Embed with rank numbers
├─ Add: Previous/Next buttons
│  ├─ Previous disabled if page=0
│  └─ Next disabled if page=last
├─ Button: leaderboard_prev_[page]
│  └─ On click: Load prev page, update embed
├─ Button: leaderboard_next_[page]
│  └─ On click: Load next page, update embed
└─ Response: Paged embed with navigation
```

### ⚔️ MODERATION FLOW
```
/mod
├── warn [user] [reason?]
│   └─ Response: Warning embed (no action)
│
├── kick [user] [reason?]
│   ├─ Check: KickMembers permission
│   ├─ Check: User in guild
│   ├─ Action: member.kick(reason)
│   └─ Response: Kick confirmation embed
│
├── ban [user] [reason?] [deletedays?]
│   ├─ Check: BanMembers permission
│   ├─ Action: guild.bans.create(userID, {reason, deleteMessageSeconds})
│   └─ Response: Ban confirmation embed
│
├── unban [userid]
│   ├─ Check: BanMembers permission
│   ├─ Action: guild.bans.remove(userID)
│   └─ Response: Unban confirmation embed
│
├── mute [user] [duration] [reason?]
│   ├─ Check: ModerateMembers permission
│   ├─ Convert: duration (minutes) → milliseconds
│   ├─ Action: member.timeout(durationMs, reason)
│   └─ Response: Mute confirmation embed
│
└── unmute [user]
    ├─ Check: ModerateMembers permission
    ├─ Action: member.timeout(null)
    └─ Response: Unmute confirmation embed
```

### ✅ VERIFICATION FLOW
```
/verify
├── setup [channel] [role]
│   ├─ Check: ManageGuild permission
│   ├─ Action: Save channel/role IDs to guildData
│   ├─ Action: Post verify message to channel with button
│   ├─ Button ID: verify_button
│   └─ Response: Setup confirmation embed
│
├── status
│   ├─ Get: Verification config
│   ├─ Get: Guild member count
│   ├─ Calculate: Verification rate %
│   └─ Response: Stats embed
│
└── verified
    ├─ Get: Verified users array
    ├─ List: First 10 users
    └─ Response: List embed with count
```

**Button Handler: verify_button**
```
verify_button click
├─ Get: Verification config from guildData
├─ Check: Not already verified
├─ Action: Add userID to verified array
├─ Action: Fetch role and assign to member
├─ Save: guildData
└─ Response: Success ephemeral embed
```

### ⚙️ ADMIN FLOW
```
/admin
├── prefix [prefix]
│   ├─ Check: 1-5 characters
│   ├─ Action: Save to guildData.prefix
│   ├─ Save: guildData
│   └─ Response: Confirmation embed
│
├── settings
│   ├─ Get: All guildData values
│   ├─ Calculate: Tournament/points counts
│   └─ Response: Settings dashboard embed
│
├── backup
│   ├─ Get: Entire guildData object
│   ├─ Action: Create JSON string
│   ├─ Create: File buffer
│   └─ Response: Embed + downloadable JSON file
│
├── reset [category]
│   ├─ Check: category in [tournaments, points, all]
│   ├─ Show: Confirmation buttons
│   │  ├─ admin_reset_confirm_[category]
│   │  └─ admin_reset_cancel
│   └─ Response: Pending confirmation embed
│
│   Button: admin_reset_confirm_[category]
│   ├─ Action: Clear specified data
│   ├─ Save: guildData
│   └─ Update: Confirmation embed
│
│   Button: admin_reset_cancel
│   └─ Update: Cancelled embed
│
└── stats
    ├─ Calculate: Tournament counts/statuses
    ├─ Calculate: Point distribution stats
    ├─ Get: Top 5 users by points
    ├─ Build: Stats embed
    └─ Response: Comprehensive stats embed
```

### ℹ️ INFORMATION FLOW
```
/info
├── server
│   ├─ Get: Guild data via fetch
│   ├─ Extract: Members, channels, roles, boost level, creation date
│   └─ Response: Server card embed with thumbnail
│
├── user [user?]
│   ├─ Get: User object (self if not specified)
│   ├─ Get: Member data (if in guild)
│   ├─ Extract: Join date, roles, nickname
│   └─ Response: User card embed with avatar
│
└── bot
    ├─ Get: Client uptime, ping, guild count
    ├─ Get: Memory usage, Node/Discord.js versions
    └─ Response: Bot stats embed
```

### 🔧 UTILITY FLOW
```
/utility
├── ping
│   ├─ Get: client.ws.ping
│   ├─ Calculate: Date.now() - created timestamp
│   ├─ Determine: Status (good/moderate/high)
│   └─ Response: Ping card embed
│
├── calculator [expression]
│   ├─ Validate: Only [0-9+\-*() ]
│   ├─ Execute: eval(expression)
│   ├─ Check: isFinite(result)
│   └─ Response: Result embed (or error)
│
├── avatar [user?]
│   ├─ Get: User avatar URL
│   ├─ Build: User card with large image
│   └─ Response: Avatar embed with link
│
└── translate [text]
    ├─ Process: rot13(text)
    ├─ Display: Original and encoded
    └─ Response: Encoding embed
```

### 📖 HELP FLOW
```
/help [category?]
├─ If category specified:
│  ├─ Get: COMMAND_CATEGORIES[category]
│  ├─ Build: Category embed with all commands
│  └─ Response: Embed with back button
│
└─ If no category:
   ├─ Build: Main help embed with all categories
   ├─ Add: String select menu (help_category_select)
   ├─ Add: 4 quick buttons (tournament, points, moderation, admin)
   └─ Response: Interactive help menu

Select Menu: help_category_select
├─ Get: Selected category from values[0]
├─ Build: Category detail embed
├─ Replace: Components with back button
└─ Update: Message with new embed

Button: help_[category]
├─ Get: Category from customId
├─ Build: Category embed
├─ Replace: Components with back button
└─ Update: Message

Button: help_back
├─ Build: Main menu embed
├─ Restore: Select menu and buttons
└─ Update: Message
```

---

## Data Flow

### Saving Data
```
Command Handler
    ↓
guildData = loadGuild(guildId)
    ↓
Modify guildData
    ↓
saveGuild(guildId, guildData)
    ↓
File System Update
    ↓
Data Persists
```

### Loading Data
```
Command Execution
    ↓
guildData = loadGuild(guildId)
    ↓
Check guildData.tournaments ??= {}
    ↓
Check guildData.points ??= {}
    ↓
Access data for read/modify
```

---

## Error Handling Flow

```
Command Execution
    ↓
Try block (index.js)
    ├─→ Execute command handler
    │       ├─ Catch permission error → "Admin only" message
    │       ├─ Catch not found error → "Tournament not found" message
    │       ├─ Catch validation error → Specific error message
    │       └─ Send embed response
    │
    └─→ Catch error → Send "❌ Interaction failed." message
```

---

## Embed Response Format

```
All embeds follow this structure:

Title: 🏆 Action Name
Color: Category-specific
    
Fields:
├─ Related item (tournament, user, etc.)
├─ Status/Result
├─ Additional info
└─ Timestamps

Footer: Context or helpful hint
Timestamp: Current time
```

---

## Component Interaction Matrix

| Component Type | Custom ID Pattern | Handler | Response |
|---|---|---|---|
| Button | `ctrl_*` | buttons.js | Ephemeral embed |
| Button | `help_*` | buttons.js | Update message |
| Button | `leaderboard_*` | buttons.js | Update message |
| Button | `admin_reset_*` | buttons.js | Update message |
| Button | `verify_button` | buttons.js | Create/Update |
| Select Menu | `help_category_select` | buttons.js | Update message |

---

## Scalability Notes

### For Adding New Commands
1. Create file in `src/commands/newcommand.js`
2. Export `data` (SlashCommandBuilder) and `execute` function
3. Add to help system in COMMAND_CATEGORIES
4. Auto-loaded by index.js

### For Adding New Button Handlers
1. Add customId check in `handleButtons()`
2. Implement interaction logic
3. Use `interaction.reply()` or `interaction.update()`

### For Adding New Interactions
1. Add handler in `handleButtons()`
2. Add component creation in relevant command
3. Update button matrix above

---

This architecture ensures:
- ✅ Modular command structure
- ✅ Scalable interaction handling  
- ✅ Persistent data across restarts
- ✅ Clear error messages
- ✅ Professional UI/UX
- ✅ Easy to extend and maintain
