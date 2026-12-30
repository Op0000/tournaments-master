# GitHub Copilot Instructions – Tournaments Master

## Project Overview
Tournaments Master is a Discord bot + web dashboard designed to manage tournaments, verification, and competitive communities at scale.  
The project is currently in **Public Beta 🧪**, and stability, backward compatibility, and non-breaking changes are critical.

The bot uses:
- Discord.js v14
- Node.js (ESM)
- Slash commands + prefix commands
- File-based or lightweight persistent storage
- A web dashboard with Discord OAuth2

## Core Goals
- Never break existing commands or stored data
- Always prefer additive changes over refactors
- Ensure features are safe for public servers
- Maintain clean separation between bot logic, storage, and dashboard
- All features must work without restarting the bot whenever possible

---

## Architectural Rules (IMPORTANT)
- Do NOT remove existing features unless explicitly instructed
- Do NOT rename environment variables
- Do NOT change command names or behaviors without backward compatibility
- Always assume production usage with real guilds and users
- Fail safely: errors must not crash the bot or block unrelated commands

---

## Command Development Rules
- Slash commands must be registered properly and respect Discord limits
- Prefix commands are owner/developer-only where applicable
- Permission checks are mandatory for admin actions
- All replies should be ephemeral where appropriate
- Commands must validate inputs and handle missing data gracefully

---

## Verification System Rules
- Verification is global (user-based), not guild-specific
- Once a user is verified, they should auto-receive verification roles in any configured guild
- Guilds can configure their own verification role
- Never force re-verification for already verified users
- Verification data must persist across restarts

---

## Premium & Feature Gating Rules
- Premium features must be gated via a centralized plan-check system
- Never delete data when a guild downgrades
- Downgrades should disable access, not remove configurations
- Free tier must remain fully usable
- Premium checks must fail safely and default to free behavior

---

## Automation & Background Tasks
- Automation must not block the main event loop
- Avoid duplicate executions and race conditions
- All scheduled or automated actions must recover after restart
- Use guards to prevent double-processing

---

## Analytics & Data Rules
- Analytics are read-only and must never affect tournament state
- Store historical data efficiently and per-guild
- Handle missing or partial data gracefully
- Advanced analytics should never slow down core bot functions

---

## Dashboard Rules
- OAuth2 must use existing environment variables
- Never hardcode redirect URIs or client IDs
- Dashboard errors must not affect the bot
- UI should degrade gracefully if data is missing
- Always validate guild access and permissions

---

## Coding Style Expectations
- Use clear, readable, production-quality code
- Prefer small, focused functions
- Add comments only where logic is non-obvious
- Avoid over-engineering
- Optimize for maintainability, not cleverness

---

## Error Handling & Logging
- Catch and log all external API failures
- Never throw uncaught errors in commands
- Log warnings instead of crashing
- Always provide user-friendly error messages

---

## What NOT to Do
- Do not introduce breaking changes
- Do not change storage formats without migration
- Do not assume single-guild usage
- Do not hardcode IDs, tokens, or secrets
- Do not remove beta warnings unless instructed

---

## Final Principle
This project prioritizes:
Stability > Features  
User trust > Speed  
Backward compatibility > Refactors  

When in doubt, choose the safest and least disruptive approach.
