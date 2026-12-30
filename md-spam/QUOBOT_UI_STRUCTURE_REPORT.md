# Quobot.app UI Structure Extraction (Pattern Report)

> **Historical snapshot — not current product documentation.** This file records implementation or validation notes from an earlier version. For current setup and behavior, use [README.md](README.md), [INDEX.md](INDEX.md), and the current source. Verify commands, limits, environment variables, and deployment steps before relying on details below.

## Scope
This report extracts **UI structure and CSS patterns** from `https://quobot.app/` for reference, without copying brand assets/content verbatim.

## High-level stack signals
- Framework/build: **Astro** (`meta generator: Astro v5.x`)
- Styling approach: utility-first class composition (Tailwind-like tokens/classes)
- Theme system: light/dark toggles with `dark:` variants and theme scripts
- Motion: custom JS animation scripts + CSS transitions

## Page architecture (homepage)
1. **Fixed top header**
   - Left: brand/logo
   - Center: desktop nav links (Home, Docs, Legal, Contact, Updates)
   - Right: icon buttons (search, user/login, theme toggle, mobile drawer)

2. **Mobile drawer navigation**
   - Hidden on desktop, toggled by menu button
   - Fullscreen/overlay drawer with nav links + utility buttons

3. **Hero/intro section**
   - Full viewport visual section
   - Prominent product heading + short descriptive copy
   - CTA button group

4. **Content stream sections (stacked vertically)**
   - Recent docs/cards list
   - Tech stack badges/icons
   - Updates section
   - Contact/social links section

5. **Footer blocks**
   - Back-to-top action
   - Brand/status row
   - Legal + social links row

## Reusable component patterns
- **Pill nav buttons**
  - Rounded-full, compact height, active-state filled background
- **Icon action circles**
  - Circular bordered icon buttons, subtle hover bg/stroke transitions
- **Card/list items**
  - Border + rounded corners + hover tint + right-arrow affordance
- **Section headers**
  - Label + title/action link layout with consistent spacing rhythm
- **CTA rows**
  - Flexible, wraps on smaller screens

## Visual language patterns
- Clean monochrome base (black/white + neutral grays), accent mainly from state/hover
- High use of translucent backgrounds in dark mode
- Soft borders (`border-black/10`, `dark:border-white/20`-style)
- Motion style: subtle translate/opacity transitions (`duration-300`, ease-in-out)

## Responsiveness patterns
- Desktop: centered max-width containers (`max-w-screen-md` signals)
- Tablet/mobile: nav collapses to drawer, CTA rows wrap, tighter padding
- Visibility switches via breakpoint classes (`hidden md:flex`, `md:hidden`)

## Interaction behavior patterns
- Drawer open/close by class toggle
- Theme toggle updates icon variants (sun/moon)
- Scroll-driven helpers (back-to-top, background/particles scripts)
- Incremental motion reveal of section blocks/cards

## Suggested adaptation blueprint (for your project)
If you want this style language in your dashboard without cloning:
1. Keep your existing brand colors/tokens
2. Implement:
   - fixed compact header,
   - pill nav active states,
   - icon circle actions,
   - card list rows with hover transitions,
   - mobile drawer pattern
3. Add low-intensity motion:
   - entrance fade+translate,
   - hover micro-lift,
   - no heavy parallax by default

## Notes
- Extracted from publicly served homepage markup/signals.
- This report is intended as a **design/system reference**, not a source clone.
