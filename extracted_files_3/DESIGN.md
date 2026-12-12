---
name: Owino Mono
description: Owino monochrome dark-first design system (light-ready). Black, white and greys carry all UI; colour is reserved for money direction and status text only.
colors:
  # Neutrals (zinc, no blue/green tint). Dark is the only shipped theme; names are semantic so a light map can be added later.
  background: '#050505'
  surface: '#0C0C0D'
  surface-dim: '#050505'
  surface-bright: '#1C1C1F'
  surface-container-lowest: '#050505'
  surface-container-low: '#0C0C0D'
  surface-container: '#141416'
  surface-container-high: '#1C1C1F'
  surface-container-highest: '#26262A'
  on-background: '#F5F5F5'
  on-surface: '#F5F5F5'
  on-surface-variant: '#B4B4BC'
  outline: '#8A8A93'
  outline-variant: '#2A2A2E'
  # Primary = white. The ONLY filled CTA style is white fill + near-black text.
  primary: '#FFFFFF'
  on-primary: '#0A0A0A'
  primary-container: '#E4E4E7'
  on-primary-container: '#18181B'
  inverse-primary: '#18181B'
  inverse-surface: '#F5F5F5'
  inverse-on-surface: '#0A0A0A'
  secondary: '#B4B4BC'
  on-secondary: '#0A0A0A'
  secondary-container: '#26262A'
  on-secondary-container: '#E4E4E7'
  # Tertiary is intentionally NEUTRAL. No brand accent colour exists.
  tertiary: '#E4E4E7'
  on-tertiary: '#0A0A0A'
  tertiary-container: '#26262A'
  on-tertiary-container: '#F5F5F5'
  # Functional colours: TEXT, thin dots and 1px borders only. Never fills, buttons, glows, icon tiles or backgrounds.
  money-credit: '#7DDFB0'
  money-debt: '#FF8A98'
  status-pending: '#F2C46D'
  error: '#FF8A98'
  on-error: '#0A0A0A'
  error-container: '#2A1215'
  on-error-container: '#FFB3BC'
  surface-tint: '#FFFFFF'
  surface-variant: '#26262A'
typography:
  display:      { fontFamily: Plus Jakarta Sans, fontSize: 40px, fontWeight: '800', lineHeight: 44px }
  headline-lg:  { fontFamily: Plus Jakarta Sans, fontSize: 28px, fontWeight: '700', lineHeight: 34px }
  headline-md:  { fontFamily: Plus Jakarta Sans, fontSize: 22px, fontWeight: '700', lineHeight: 28px }
  headline-sm:  { fontFamily: Plus Jakarta Sans, fontSize: 18px, fontWeight: '600', lineHeight: 24px }
  body-lg:      { fontFamily: Inter, fontSize: 16px, fontWeight: '400', lineHeight: 24px }
  body-md:      { fontFamily: Inter, fontSize: 15px, fontWeight: '400', lineHeight: 22px }
  body-sm:      { fontFamily: Inter, fontSize: 13px, fontWeight: '400', lineHeight: 18px }
  label-lg:     { fontFamily: Inter, fontSize: 15px, fontWeight: '600', lineHeight: 22px }
  label-md:     { fontFamily: Inter, fontSize: 13px, fontWeight: '500', lineHeight: 18px }
  label-sm:     { fontFamily: Inter, fontSize: 12px, fontWeight: '600', lineHeight: 16px }
rounded:
  sm: 0.5rem
  DEFAULT: 0.75rem
  md: 1rem
  lg: 1.25rem
  xl: 1.75rem
  full: 9999px
spacing:
  space-1: 0.25rem
  space-2: 0.5rem
  space-3: 0.75rem
  space-4: 1rem
  space-5: 1.25rem
  space-6: 1.5rem
  space-8: 2rem
  gutter: 1rem
  margin: 1rem
---

# Owino Mono — Design System v3 (monochrome, dark-first)

## 0. Rules that override everything
1. **Black, white, greys.** No green, indigo, blue or any brand accent anywhere in chrome: backgrounds, buttons, icon tiles, borders, glows, charts, loaders, rims.
2. **Colour exists in exactly three places:** money-credit text, money-debt text, status-pending text (plus a 6px status dot). Always paired with a sign (+/−) and a word ("you lent", "you owe", "pending"). Never colour alone. Never as a fill.
3. **One filled button style:** white fill, near-black text, pill. Everything else is glass (secondary) or text (ghost). Destructive = outline with `money-debt` text, never a red fill.
4. **Dark only is shipped.** All colours are semantic roles so a light map can be added later; do not design light screens now.
5. **Plain language.** Banned words: cryptographic, SHA, DAG, Min-Cut, rail, gateway, protocol, ledger key, sandbox, "NPCI approved", "RBI registered", "256-bit", "zero-discrepancy". Use: "fewer payments", "verified", "settled", "password".
6. **No claim without a source.** No regulator/partner names, review scores, user counts, percentages or company/address details unless the founder supplied them. Payment disclaimer text is fixed (see §9).
7. **Only features that exist** (§10). Hidden for launch: FairScore, FX netting, public ratings, "Pro" badge.

## 1. Visual theme: Monochrome Liquid Glass
Glass is a material for navigation and floating layers, not for content rows.
- **Index 1.50 / Thickness 36 / Bevel 28 / Frost 1.0× / Merge 40** (Glassy UI preset) with **Dispersion = 0** (chromatic split was the source of the old green/indigo; it is removed).
- **Rim:** 1px gradient `135deg, rgba(255,255,255,.32) → rgba(255,255,255,.06) 45% → rgba(255,255,255,.16)`. Neutral only.
- **Bevel:** inset top `0 1px 1px rgba(255,255,255,.14)`; inset bottom `0 -1px 2px rgba(0,0,0,.5)`.
- **Tiers:** E0 flat (rows, tables, forms, lists — never blurred) · E1 slab (grouped sections, hero cards; blur 16 desktop / 8 mobile) · E2 float (dock, top bar, sidebar, sheets, modals, toasts; blur 28 / 12) · E3 refractive (dock and hero only, Chromium desktop, ≤2 per screen). Fallback chain: refractive → frosted → solid. No nested blur.
- **Backdrop:** a faint dotted grid (as in the Hub reference frame) on desktop; flat canvas on mobile.

## 2. Surfaces & elevation (dark)
canvas `#050505` · slab `#0C0C0D` · control `#141416` · pressed/selected `#1C1C1F` · hairline `rgba(255,255,255,.08)` · strong line `rgba(255,255,255,.14)`.
Text: primary `#F5F5F5` · secondary `#B4B4BC` · tertiary `#8A8A93` (lowest allowed for text, ≥4.8:1).
Shadows: `sm 0 1px 2px rgba(0,0,0,.5)` · `md 0 8px 24px rgba(0,0,0,.4)` · `lg 0 24px 48px -12px rgba(0,0,0,.6)`. No coloured glows.
Z-index: sticky 1100 · dropdown 1200 · scrim 1300 · modal/sheet 1400 · toast 1500.

## 3. Typography
Plus Jakarta Sans (headings, hero numbers) + Inter (everything else). **All buttons, inputs and selects inherit these fonts explicitly** (fixes the serif fallback seen on "Save Expense"). Fallback stack: `Inter, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif`.
Amounts: `font-variant-numeric: tabular-nums`, `en-IN` grouping (₹5,05,540), `money-xl 40/44 · money-lg 24/30 · money-md 16/22`. Minimum text size **12px** (no 9–11px micro-labels). Inputs ≥16px on mobile.

## 4. Layout, spacing, shape
- 4-pt scale only: 4 · 8 · 12 · 16 · 20 · 24 · 32 · 40 · 48 · 64.
- Mobile 390: page padding 16, section gap 24, card gap 12. Desktop 1440: sidebar 240, content max 1120, 12-col grid gap 24, page padding 32.
- Radius: chip 8 · input 12 · row 16 · section slab 20 · hero/sheet 28 · pill full. Inner radius = outer − padding.
- Touch ≥44px. One primary action per screen. Exactly one Add (+) jewel, inside the dock. No FABs.

## 5. Navigation (canonical, identical on every screen)
**Mobile dock (5 slots):** Home · Groups · **(+)** · Spending · Hub. Active = white icon + label + 4px dot; inactive = tertiary.
**Top bar (mobile):** logo left; search + bell (white dot, no colour) + avatar right. Back-arrow replaces logo on inner pages; title centred 17/600.
**Desktop sidebar:** Home · Groups · Spending · Settlements · Friends · Activity · Budgets · Reports · Settings; "Add expense" white pill on top; user chip at the bottom. Same order everywhere.
**Hub (the reference drawer):** opened from dock Hub tab; grouped rows (§6). Do not invent other menus.

## 6. The Hub pattern = the universal list/section pattern
Reference: "Mobile Hub & Settings Drawer". Use it for settings, budgets, friends, reports, import — anything list-like.
- **Section label:** caps, 12px, 600, +0.08em tracking, tertiary, 24px above, 8px below.
- **Section container:** E1 slab, radius 20, 1px hairline, padding 0; rows separated by inset hairlines (indent 56px).
- **Row (min 64px):** 40px monochrome icon tile (surface-container, white 1.75px stroke icon, no coloured tiles) · title 15/600 · subtitle 13/400 secondary · trailing: value in `tabular-nums` 13/600 (or a status chip) · chevron 16px tertiary.
- **Status chip:** pill, hairline border, 12/600; pending = amber text + dot; none = neutral.
- **Profile card:** E1, 48px avatar with presence dot, name 17/600, handle 13 tertiary, chevron.
- **Danger row:** outline pill full width, `money-debt` text, at the bottom.
- **Sheet chrome:** drag handle 36×4, title headline-sm, 40px close button.

## 7. Components (every one ships with default, pressed, focus-visible, disabled, loading, error)
Button primary/secondary/ghost/destructive-outline × sm36/md44/lg52 · Chip (filter, status, removable, "All Members (N)") · Segmented control (pill indicator, ≤5 segments) · Inputs (text, amount hero, search, VPA, select, date, textarea, OTP) · Switch/checkbox/radio · Slab/section · Rows (expense, settlement, transfer, member, friend, activity, setting) · Avatar (initials 24/32/40/56, stack +N, presence dot) · Progress bar/ring (white fill on `#26262A`; over-limit = `money-debt` text, bar stays white with a hatched overflow) · Charts (monochrome series: white, `#B4B4BC`, `#71717A`, `#3F3F46`, with distinct line dash/markers) · Sheet/Modal/Popover/Toast/Banner/Tooltip · Skeleton · Empty/Error/Offline states · `Amount` · `SplitProof` · `UpiQr` (white card, ≥220px).
Focus ring: 2px white, 2px offset. Disabled: 40% opacity.

## 8. Motion (transform/opacity only; no hover scale)
Durations 80 / 150 / 240 / 360 / 600 ms; ease `cubic-bezier(.2,0,0,1)`; spring stiffness 380 damping 28. Success = white ring completes, white check draws, a single white rim sweep; money direction colour appears only on the amount text. Error = 4px shake ×3 + `money-debt` text + inline reason + retry. Reduced motion = 150ms fades only. Loader = monochrome glass mark with progress; after 8s show "Still loading — Retry".

## 9. Fixed copy
- **Payment disclaimer (footers, settle sheets):** "Owino is an expense-tracking tool. It does not hold or move money. Payments happen directly between you and the other person in your UPI app."
- **Tagline:** "Know where your money went. Split it. Settle it."
- **Free promise:** "No ads. Splitting is free forever."
- **Privacy line:** "Delete your account and data any time in Settings."
- **Entity/contact:** `support@owino.app` only. No address, company name, registration, ratings, or user counts.

## 10. Features that exist (design only these)
Groups & members · invites/QR · friends (requests, balances, reminders) · expenses (equal/exact/percent/shares/adjustment, categories, receipts, edit/delete, detail page) · natural-language/voice add · personal (non-group) expenses · **True Spend** · **Safe-to-Spend + Daily Pulse** (morning brief, live meter, nightly verdict, tones Gentle/Straight/Roast, share card, web-push) · fixed bills & income setup · budgets (category caps, 80/100% alerts) · recurring · **statement import** (CSV from PhonePe/GPay/Paytm/banks, review queue, merchant rules, duplicate detection) · **leak finder & subscriptions** · settlements (UPI QR/deep link, two-party confirm, pending/confirmed/failed) · debt simplification · reports/export (CSV/PDF) · currency (basic) · activity feed & notifications · Splitwise import · ⌘K palette · onboarding · settings (profile, avatar, UPI ID, sessions, preferences) · **delete account / export data** · privacy & terms pages.

## 11. Avatars
Launch: initials + a curated set of 12 illustrated avatars (cartoon/gaming-style, original art only — no licensed characters) + photo upload. Avatars are the one place with personality; identity colour is a muted 8-colour ring (`#A78BFA #F0A8A8 #8BC5F5 #E5D08A #9AD9B5 #E2A5D8 #F5B684 #9CA3AF` at 70%) used only for avatar rings and chart identity, never for UI chrome. Pipeline in OWINO_UI_AUDIT_AND_BATCH_PLAN.md §7.

## 12. Light-ready (future, not designed now)
Roles map 1:1: background `#F7F7F8`, surface `#FFFFFF`, container `#F1F1F3`, text `#0A0A0A / #52525B / #71717A`, primary `#0A0A0A` on `#FFFFFF`, money-credit `#047857`, money-debt `#BE123C`, status-pending `#B45309`. Do not use raw hex in screens; use role names.

## 13. v3.1 colour revision (supersedes §0 rules 1–3, §2 and §7 colour restrictions)
Feedback from the implemented UI: pure monochrome felt drained and harder to scan. Revised rule: neutral dark base + **one accent colour from a single variable** (`--accent-h/s/l`, default violet 252/90%/68%) for primary buttons, active nav, focus, progress and links; **soft tinted pills** for money (credit/debt/pending); an **8-colour category palette** for icons and charts. Neutrals stay zinc (no blue tint). Dimensions in OWINO_PERFORMANCE_AND_POLISH_AGENT_PROMPT.md §E (tighter spacing, smaller radii/cards) supersede the larger values in §4.
