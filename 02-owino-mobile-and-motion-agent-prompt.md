# OWINO — MOBILE-FIRST + MOTION & FEEDBACK: MASTER AGENT PROMPT (Companion 02)

> Paste into Antigravity (Gemini 3 Flash High) **after** `01-owino-liquid-glass-agent-prompt.md` has been executed through its Phase 6 and committed. This file extends 01. All tokens, components, copy rules and the Forbidden List from 01 still apply. Where this file conflicts with 01 **on screens narrower than 768px or for motion**, this file wins.

---

## 0. ROLE AND MISSION

Most Owino users are on **phones** (Indian Android majority, many mid/low-end devices, UPI-driven). Make the app feel like a native-quality mobile product, then add **purposeful, polished feedback animations** for every important user action (payment success/error being the flagship).

You are **restyling and adding presentation-layer behavior**, not rebuilding.

### Hard rules
1. **No business-logic changes**: APIs, DB, routes, calculations, auth, UPI payload generation stay untouched. You may *read* existing function results/statuses and map them to UI states.
2. **No fake outcomes.** Success UI appears only when the real operation succeeded (or the real status says Confirmed). Never show success optimistically for payments. Optimistic UI is allowed only for low-risk actions (add expense, copy, toggle) and must roll back visibly on failure.
3. **No new dependencies** unless already installed. Build the small utilities in Section 7 yourself (haptics, count-up, confetti, sheet, swipe). If `framer-motion` / `vaul` are already in `package.json`, you may use them; otherwise CSS + Web Animations API + pointer events.
4. **One hero moment per action.** Never stack 3 effects. Keep it tasteful.
5. **Every animation has a reduced-motion fallback** and every success/error has an accessible announcement (Section 9).
6. Work in phases M0–M6 (Section 12). After each: lint + build, commit `mobile phase N: <name>`, 3 lines in `PROGRESS.md`. Log bugs/ambiguity in `REPORT.md`, don't guess-fix logic.

---

## 1. MOBILE FOUNDATIONS (M0)

### 1.1 Viewport, safe areas, units
```html
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#070b0d">
<meta name="color-scheme" content="dark">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
```
- **Never** set `maximum-scale=1` or `user-scalable=no` (accessibility).
- Use `100dvh` / `min-height: 100dvh`, never `100vh`.
- Safe-area tokens:
```css
:root{
  --safe-top: env(safe-area-inset-top, 0px);
  --safe-bottom: env(safe-area-inset-bottom, 0px);
  --safe-left: env(safe-area-inset-left, 0px);
  --safe-right: env(safe-area-inset-right, 0px);
  --kb: 0px;               /* keyboard height, set by JS (1.6) */
  --tabbar-h: 64px;
  --topbar-h-m: 56px;
}
```
- Page content bottom padding on mobile: `calc(var(--tabbar-h) + var(--safe-bottom) + 24px)`.

### 1.2 Breakpoints & design targets
Design **mobile-first** (base styles = phone), enhance upward.
- Base: 360–430px. Tablet ≥768px. Desktop ≥1024px (sidebar layout from 01).
- Verify at: **360×640** (small Android), **375×667** (iPhone SE), **390×844**, **412×915**, **430×932**. No horizontal scroll at any of them. Support 200% system text size (no fixed-height text containers; use `min-height`).

### 1.3 Touch rules (global CSS)
```css
html{ -webkit-text-size-adjust:100%; }
*{ -webkit-tap-highlight-color: transparent; }
button,a,[role="button"],input,select{ touch-action: manipulation; }
.app-chrome{ user-select:none; -webkit-user-select:none; }   /* nav, buttons, chips; NOT text content or amounts */
.scroll-y{ overscroll-behavior-y: contain; }
```
- Min hit target **44×44px** (48 for primary actions), min 8px gap between adjacent targets.
- Pressed state on every tappable: `:active { transform: scale(.97); transition: transform 80ms; }` (cards: `.99`). Hover styles only inside `@media (hover:hover)`.
- Inputs: **font-size ≥ 16px** (prevents iOS zoom). Set `inputmode`, `enterkeyhint`, `autocomplete`, `autocapitalize` correctly (amount: `inputmode="decimal"`; email: `type="email"` + `autocomplete="email"`; password: `autocomplete="current-password"`).
- Primary actions live in the **thumb zone** (bottom third). Destructive/rare actions go behind a sheet.

### 1.4 Mobile performance (very important for glass)
Blur is expensive on mid-range Android. Apply:
```css
@media (max-width: 767px){
  :root{
    --glass-1-blur: blur(12px) saturate(150%);
    --glass-2-blur: blur(16px) saturate(160%);
    --glass-3-blur: blur(24px) saturate(170%);
  }
  .ambient::after{ display:none; }     /* no noise layer on mobile */
}
/* Low-end mode: added to <html> by JS when navigator.deviceMemory<=4 || hardwareConcurrency<=4 || saveData */
.perf-lite .glass, .perf-lite .glass--raised, .perf-lite .glass--overlay{
  backdrop-filter:none; -webkit-backdrop-filter:none; background: rgba(20,27,30,.94);
}
.perf-lite .ambient{ background: radial-gradient(60vmax 50vmax at 12% -10%, var(--orb-1), transparent 60%); }
```
- **Backdrop-filter budget on mobile: max 4 simultaneously visible** (tab bar, topbar, one sheet, one hero card). Everything else uses flat translucent fills (`rgba(255,255,255,.05)` + hairline border).
- Animate only `transform`/`opacity`. Never animate `backdrop-filter`, `filter: blur`, `box-shadow` size, or layout properties (`height` only for the row-collapse in Section 6, using `grid-template-rows: 1fr → 0fr`).
- Long lists (Expenses can hold thousands, e.g. a Splitwise import of ~1,949 expenses): **virtualize or paginate rendering** (windowing with fixed row height 72px). If the backend does not paginate, note it in `REPORT.md`; do not change the API.
- Lazy-load below-the-fold charts/sections (`IntersectionObserver` / dynamic import). Images: `loading="lazy"`, explicit width/height.
- Target on a throttled 4× CPU Chrome profile: scrolling stays smooth, tab switch < 100ms to first paint, LCP < 2.5s.

### 1.5 Installable PWA basics
- `manifest.webmanifest`: `name: "Owino"`, `short_name: "Owino"`, `display: "standalone"`, `background_color`/`theme_color: "#070b0d"`, `start_url: "/dashboard"`, icons 192 + 512 (+ maskable). Add `apple-touch-icon`.
- Offline: minimal service worker **only** if Next/Vite PWA tooling already exists; otherwise skip the SW and just ship a friendly offline state (Section 10). Do not cache API responses.

### 1.6 Keyboard handling
```ts
// lib/viewport.ts — call once in root layout (client)
export function trackKeyboard(){
  const vv = window.visualViewport; if(!vv) return;
  const set = () => {
    const kb = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
    document.documentElement.style.setProperty('--kb', kb + 'px');
    document.documentElement.classList.toggle('kb-open', kb > 120);
  };
  vv.addEventListener('resize', set); vv.addEventListener('scroll', set); set();
}
```
- Sticky bottom bars: `bottom: calc(var(--kb) + var(--safe-bottom))`.
- Hide the bottom tab bar when `.kb-open`.
- Focused inputs scroll into view with `scroll-margin-bottom: 120px`.

---

## 2. MOBILE NAVIGATION & SHELL (M1)

Below 1024px the desktop sidebar is replaced by:

**Bottom tab bar** (floating glass level 2, inset 12px from edges and `safe-bottom`, height 64, radius `--r-xl`)
- 5 slots: **Home · Expenses · [＋ Add] · Groups · More**
- Center **Add** is a 52px accent circle raised 10px above the bar (primary gradient, one soft shadow). Tap = opens Add Expense sheet (Section 6B). Long-press = quick actions menu (Quick log, Split bill, Settle up).
- Other slots: 24px Lucide icon + 11px label. Active: sliding glass pill behind icon+label (translateX, 240ms `--ease-out`), icon stroke → accent, label `--ink-0`. Inactive `--ink-2`.
- Badge dot (8px, `--neg`) only for real unread/pending items (e.g. pending settlements).
- Tap the active tab again = scroll to top (smooth).

**More sheet** (bottom sheet, 90% snap): grid of 3 columns, icon-chip + label: Settlements, Friends, Analytics, Reports, FairScore, Budgets, Recurring, Currency, Activity, Settings. Profile card at top (avatar, name, "Sign out" ghost at the bottom).

**Top bar (mobile)**: height 56 + safe-top. Large-title pattern: page title 28px/600 under the bar; when scrolled > 40px the large title fades and a 17px centered title appears; the bar gains glass level 1 only after scroll (at top it is transparent). Left: back chevron (on pushed screens) or logo. Right: search icon (opens search sheet with `⌘K` palette content), bell.
Remove from mobile: "Product Tour" pill, score/streak chips.

**Page transitions**: tab switch = 160ms cross-fade. Push (e.g. Expenses → detail) = new screen slides from right 240ms with 20% parallax of the old screen. Use `document.startViewTransition` when available, fallback to opacity fade. Honor reduced motion (fade only, 120ms).

### 2.1 Bottom sheet primitive (build once, reuse everywhere)
- `glass--overlay`, top radius 28, drag handle (36×4px, `rgba(255,255,255,.28)`), max-height `calc(100dvh - var(--safe-top) - 12px)`, content scrolls inside, footer actions sticky with `safe-bottom` padding.
- Snap points: `auto` (fit content), `50%`, `90%`. Drag with pointer events; dismiss if dragged > 35% or velocity > 0.6px/ms. Rubber-band at the top. Scrim `rgba(4,8,10,.55)`, opacity animates with sheet position (scrim only fades, no blur animation).
- Open: `translateY(100%) → 0`, 320ms `--ease-out`. Close: 220ms `--ease-in`. Focus trap, Esc/back-button closes, restores focus. **Hardware back button on Android closes the topmost sheet** (push a history state when a sheet opens).
- **On mobile, every modal, dropdown, popover and select becomes a bottom sheet.** Desktop keeps popovers.

---

## 3. MOBILE PAGE LAYOUTS

Apply 01's page specs, adapted:

**Dashboard**
- Hero card (glass raised, full-width): "Net balance" metric 40px, under it two flat columns **You owe** / **Owed to you** (semantic colors). Below: two buttons side by side — **Settle up** (primary), **Add expense** (secondary).
- "This month" and FairScore become a compact horizontally snap-scrolling row (`scroll-snap-type:x mandatory`, cards 78% width, peek of the next card).
- Quick-log bar: single-line glass input, mic + send icons; presets are a horizontally scrollable chip row (no wrap).
- Charts: spending chart height 180px, full-bleed within card; donut + legend stacked. Recent activity = 5 rows + "View all".
- First-run empty state: a "Get started" glass card with 3 checklist rows (Add a friend · Create a group · Log an expense), each ticks with the check animation (6C) when done. Show only when the account is genuinely empty.

**Expenses**
- Sticky glass filter strip under the top bar: search icon button (expands inline), horizontally scrollable chips (Category, Group, Date, Sort) — each chip opens a bottom sheet with options. Active filters show a count dot.
- Month headers sticky. Row 72px: category icon chip (40), title (1 line, ellipsis), meta (payer · shares), right: amount + caption. Whole row tappable → detail sheet. **Swipe actions** (Section 6D). Pull-to-refresh (6J).

**Split bill (mobile stepper)**: Steps shown as a 3-segment progress at top: **1 Items → 2 Who → 3 Review**. One focus per screen, large inputs. Sticky bottom bar: running **Grand total** (metric) + `Next`/`Save` button; tapping the total expands a summary sheet with per-member shares. "Who split it?" = member multi-select sheet with avatar rows and large checkboxes + "Select all".

**Settlements**: list of debt cards (flat rows inside one glass panel). Row: avatar, name, "you owe"/"owes you", amount; action button (Pay primary-small 44px high / Remind secondary-small). Filters as segmented (Your debts / All). History below as flat rows. "Settle all" appears as a sticky bottom bar when ≥2 debts (Section 6A.5).

**Friends**: Invite link card compact (Copy is a 44px button; WhatsApp and QR are icon buttons). **My QR** opens a sheet with a 260px QR on a **white rounded card** (scan reliability), name below, "Share" button using `navigator.share` when available.

**Analytics / Reports**: period segmented control scrolls horizontally; Group/Category pickers collapse into one **Filters** button (sheet) with active-count badge. Charts full width; touch tooltip = press-and-hold or tap on a point, tooltip is a small glass pill pinned above the finger offset, no hover assumptions. Reports ledger → card list (date + description, amount right, tap expands row: category, scope/group, paid by). Export uses `navigator.share` with a generated file when supported, otherwise download.

**FairScore**: ring (180px) centered as hero, tier chip, one-line explanation, factor rows (label, score, progress), streak row (7 dots), badges as 2-column grid.

**Groups / Budgets / Recurring / Currency / Settings**: same row/list/sheet patterns. Settings includes a **"Haptics"** toggle (default on) and **"Reduce motion"** follows OS but can be overridden.

**Auth (mobile)**: single column; remove the right-hand preview panel entirely. Logo + "Welcome back", Google button first, divider, email, password (eye toggle ≥44px), Sign in primary full-width pinned above the keyboard via `--kb`. "Sign up" link under. Autofill friendly.

**Landing (mobile)**: hero stacked and left-aligned; H1 40px; one primary CTA full-width; sticky bottom CTA bar appears after hero scrolls away (glass level 2, safe-bottom aware); simulator controls large (segmented ≥44px, slider thumb 28px, steppers); sections spaced 64px; nav collapses to a glass menu button opening a full-height sheet.

---

## 4. MOTION SYSTEM

### 4.1 Tokens (add to `tokens.css`)
```css
:root{
  --dur-instant: 80ms;  --dur-fast: 150ms; --dur-base: 240ms;
  --dur-slow: 400ms;    --dur-hero: 700ms;
  --ease-out: cubic-bezier(.2,.8,.2,1);
  --ease-in: cubic-bezier(.4,0,1,1);
  --ease-spring: cubic-bezier(.34,1.56,.64,1);   /* slight overshoot */
}
```

### 4.2 Principles
1. **Feedback within 100ms** of every tap (pressed state / haptic / spinner).
2. **Meaning over decoration**: motion explains cause → effect (where did this go, what changed).
3. **Never block**: users can tap/dismiss at any moment; animations are interruptible and never delay a real result by more than 400ms.
4. **Ordered choreography**: sequence elements (ring → check → text → details), 40–120ms apart. Max ~1.2s total for any hero sequence.
5. **Calm palette**: success = emerald, error = rose, neutral/cancelled = ink. No shaking on non-errors, no red on user-cancelled flows.
6. **Haptics pair with visuals** (Section 7.1) — Android only; iOS Safari ignores `vibrate`, so visuals must always carry the meaning alone.

### 4.3 Shared keyframes (create `styles/motion.css`)
```css
@keyframes draw    { to { stroke-dashoffset: 0; } }               /* needs pathLength="1" + dasharray 1 */
@keyframes pop     { 0%{transform:scale(.6);opacity:0} 60%{transform:scale(1.08);opacity:1} 100%{transform:scale(1);opacity:1} }
@keyframes ripple  { 0%{transform:scale(.9);opacity:.35} 100%{transform:scale(1.7);opacity:0} }
@keyframes shake   { 0%,100%{transform:translateX(0)} 20%{transform:translateX(-6px)} 40%{transform:translateX(5px)} 60%{transform:translateX(-4px)} 80%{transform:translateX(2px)} }
@keyframes fade-up { from{opacity:0;transform:translateY(10px)} to{opacity:1;transform:none} }
@keyframes flash   { from{background:rgba(52,211,153,.20)} to{background:transparent} }
@keyframes sheet-in{ from{transform:translateY(100%)} to{transform:none} }
@keyframes shimmer { from{background-position:-200% 0} to{background-position:200% 0} }
@keyframes spin    { to{transform:rotate(360deg)} }
@keyframes sweep   { from{transform:translateX(-120%)} to{transform:translateX(220%)} }  /* badge shine */

@media (prefers-reduced-motion: reduce){
  *,*::before,*::after{ animation-duration:1ms !important; animation-delay:0ms !important; transition-duration:1ms !important; }
  .mark-ring,.mark-check,.mark-cross{ stroke-dashoffset:0 !important; }   /* show final state statically */
}
```

---

## 5. ACTION FEEDBACK MATRIX (what to build and where)

Every row below must be implemented with the primitives in Section 7. "Haptic" = `haptic(kind)` helper.

| # | Action | Page(s) | Feedback sequence | Haptic | Error path |
|---|---|---|---|---|---|
| A | **Pay a debt via UPI** | Settlements, Dashboard, Groups | Pay sheet → app handoff → confirm → **Result screen** (6A) | success / error | Failed / cancelled / network screens |
| A5 | Settle all | Settlements | Sequential row tick-off → summary result | success | Per-row failure listed |
| B | **Add expense** | FAB sheet, Dashboard, Expenses, Groups | Button morph → sheet closes toward list → new row slides in + flash → numbers count | light→success | Button shake, inline error, data kept |
| C | Quick log | Dashboard, Expenses | Parsed preview chip → collapses to confirmation row → clears | light | Inline error under bar |
| D | Edit / delete expense | Expenses | Swipe reveal → threshold tick → row collapse + Undo toast | tick, medium | Row restores with shake |
| E | Split bill save / share | Split bill | Avatar pops, count-up totals, save morph, Copy→"Copied ✓" | light, success | Disabled state + inline reason |
| F | Remind on WhatsApp | Settlements | Button press → opens WhatsApp → label becomes "Reminded" (session only) | light | n/a |
| G | Copy link / invite / QR | Friends, Groups | Icon morphs to check 1.5s, toast not needed | light | Fallback select-text |
| H | Create group / add member / make admin | Groups | Avatar pop-in; role chip morphs; success sheet with invite share | light/success | Inline error |
| H2 | **Splitwise import** | Groups/Settings | Progress ring → count-up summary ("1,949 expenses · 280 settlements") → success | success | Error screen with retry |
| I | Sign in / sign up | Auth | Button morph → check → fade-through to dashboard | success | Shake + inline error + haptic |
| I2 | Password visibility | Auth | Eye ↔ eye-off crossfade + 90° rotate (150ms) | tick | n/a |
| J | Pull to refresh | Dashboard, Expenses, Settlements, Activity | Glass pill indicator rotates with pull distance → "Updated ✓" 800ms | light | "Couldn't refresh" pill |
| K | FairScore view / badge unlock | FairScore | Ring draw + count-up on first view; **only real** badge unlock → medal pop + shine sweep + sheet | success | n/a |
| L | Budget threshold crossed | Budgets, after add expense | Bar fill animates; amber at 80%, rose at 100% with one-time pulse + toast | warning | n/a |
| M | Toggle (recurring, haptics, notifications) | Recurring, Settings | Thumb slides with `--ease-spring`, track tint crossfade | tick | Thumb returns + shake if save fails |
| N | Currency convert / swap | Currency | Amount rolls (count-up), swap icon rotates 180° | tick | Inline error |
| O | Export / Print / Download | Reports, Expenses | Button → progress → "Downloaded ✓" morph (or share sheet) | light | Toast with retry |
| P | Friend request accept / send | Friends | Row slides to Friends list, tab count bounces once | light | Inline error |
| Q | Online/offline change | Global | Glass banner slides from top | warning | n/a |
| R | Notifications bell | Global | Badge pops (`pop`) when a new real notification arrives | none | n/a |
| S | List data loads | All lists | Skeleton → content cross-fade, stagger 30ms for first 8 rows only | none | Error panel + Retry |
| T | Landing scroll reveals | Landing | Opacity + translateY(16px) once per element, 400ms | none | n/a |

---

## 6. FLAGSHIP FLOWS (build these exactly)

### 6A. UPI payment flow (most important)

**State machine** (UI state only; map to the real API/status values already in the app):
`idle → sheet_open → handoff → confirming → success | pending | failed | cancelled | network_error`

**6A.1 Pay sheet** (bottom sheet 90%)
```
        ───── (handle)
   Pay Sumee T.                    (H2)
   ₹2,700                          (metric 48px, mono)
   the bhikharis · Settle balance  (13px, ink-1)

   [  Pay with UPI app  →  ]       (primary, full width, 52px)  ← MOBILE primary
   [  Show QR instead       ]      (secondary)
   ─────────────────────────
   UPI ID  sumee@upi   [Copy]      (flat row)
   Note: "Owino settlement"         
   ─────────────────────────
   Already paid? [ I've paid ]     (ghost)
```
- On touch devices: primary = deep link button using the **same UPI payload string the existing QR already uses** (`upi://pay?...`); QR is secondary because users can't scan their own screen. On desktop: QR first, deep link hidden.
- "Show QR": QR on a white rounded card (260px) with a soft 1px accent hairline; QR appears with `pop`.
- On tap of deep link: sheet shows "Opening your UPI app…" for max 600ms, then state `handoff`.
- **Return detection**: listen to `document.visibilitychange`. When the page becomes visible again after a handoff, slide in the **Confirm panel** (inside the same sheet, 240ms): "Did the payment go through?" → **[Yes, I paid]** (primary) / **[Not yet]** (secondary) / **[It failed]** (ghost). Mapping of "Yes" → the app's existing mark-as-paid call; show `confirming` (button spinner, ≤ real latency).

**6A.2 SUCCESS result screen** (replaces sheet content; same sheet, 100% height on mobile)
```
            (ring + check, 96px)
        Payment sent                 (H1, fade-up)
        ₹2,700                       (metric 48px, count-up)
        to Sumee T.                  (15px, ink-1)

   ┌─ Receipt (glass level 1) ───────────┐
   │ Date       14 Nov 2026, 11:59 am    │
   │ Method     UPI                      │
   │ Group      the bhikharis            │
   │ Status     [Pending confirmation]*  │   *or Confirmed — use the REAL status
   └──────────────────────────────────────┘
   [ Share receipt ]   [ Done ]
```
Use the app's real status text. If the status is "Pending" (awaiting receiver confirmation) show the **pending variant** (6A.4) not success.

**Success choreography (hero, ~1.1s)**

| t (ms) | Element | Animation |
|---|---|---|
| 0 | Previous content | fade out 120ms |
| 0 | Result container | fade-in + scale .96→1, 200ms `--ease-out` |
| 80 | Ring (`circle`, `pathLength=1`) | stroke draws 0→100%, 450ms `--ease-out` |
| 300 | Ring tint fill (emerald 18%) | fade in 300ms |
| 320 | Check path | draws 280ms `--ease-out` |
| 560 | **Haptic `success`**; ring | scale 1→1.06→1 (240ms `--ease-spring`) + one `ripple` (600ms) |
| 600 | Heading "Payment sent" | `fade-up` 240ms |
| 640 | Amount | count-up 0→amount, 600ms easeOutCubic |
| 760 | Receipt card | `fade-up` 280ms |
| 900 | Buttons | `fade-up` 200ms |
| 1000 | **Confetti** — *only if this payment clears the user's last outstanding debt* | ≤40 particles, emerald/teal/indigo/amber, 900ms, gravity fall, then removed from DOM |

After **Done**: sheet closes (220ms), the settled debt row **collapses** (`grid-template-rows 1fr→0fr`, 280ms + fade), Net balance / You owe numbers **count to their new values** (500ms), and if the app awards FairScore points show a `+N` chip floating up 24px and fading (700ms) — **only if the points value is real**.

**6A.3 FAILED result** (real failure from API / user selected "It failed")
- Ring `--neg` draws, tint rose 14%, **X** draws as two strokes (200ms each, 80ms apart), then `shake` (360ms), **haptic `error`**.
- Heading: "Payment didn't go through". Body (13px): plain reason if available ("Your bank declined it", "UPI app closed"), else "No money was moved. You can try again."
- Buttons: **[Try again]** primary (returns to Pay sheet, amount preserved), **[Pay another way]** secondary (shows QR/UPI ID), **[Cancel]** ghost.
- Do NOT claim money state you don't know. If unsure: "We couldn't confirm this payment. Check your bank app before trying again." with **[Check status]**.

**6A.4 PENDING (awaiting receiver confirmation)**
- Neutral ring (`--ink-1`) with a clock icon, **no loop animation**. Heading "Waiting for Sumee to confirm". Body: "We'll update this when they do." Buttons: **[Remind on WhatsApp]** (secondary), **[Done]** (primary). Haptic `light`.
- When the real status flips to Confirmed while the screen is open: crossfade to the SUCCESS choreography (skip count-up).

**6A.5 CANCELLED (user backed out)** — no red, no shake: neutral X-less "Payment not completed", ring dashed `--ink-2`, single button **[Back to payment]**.

**6A.6 NETWORK ERROR / OFFLINE** — wifi-off icon, "No connection", body "Your payment status couldn't be checked. Reconnect and check status.", **[Check status]**. Auto-retry once when `online` event fires.

**6A.7 Settle all (≥2 debts)**: sticky bottom bar "Settle all · ₹X" → confirm sheet listing debts with checkboxes → per-debt rows tick sequentially (each: spinner → check, 120ms stagger) → one summary result screen (same choreography, heading "All settled", count of payments). Failed rows stay listed with a **[Retry]** chip.

### 6B. Add expense (FAB sheet, amount-first)
```
   ───── (handle)
   Add expense          [Personal | Group]   (segmented)

           ₹ 1,250                           (metric 48px, caret blink)
   [ What was it for? ____________ ]          (input 16px)

   (Food)(Transport)(Groceries)(Gifts)(…)    (horizontal snap chips w/ Lucide icons)
   [ the bhikharis ▾ ]  [ Paid by You ▾ ]  [ Split equally · 4 ▾ ]   (chips → sheets)

   ┌───┬───┬───┐
   │ 1 │ 2 │ 3 │   custom keypad (3×4), key h=52, radius md
   │ 4 │ 5 │ 6 │   key press: scale .96 + haptic tick
   │ 7 │ 8 │ 9 │
   │ . │ 0 │ ⌫ │
   └───┴───┴───┘
   [          Save expense          ]         (sticky primary, ActionButton)
```
- Amount field is read-only (keypad-driven) so the system keyboard doesn't open; focusing "What was it for?" shows the system keyboard and collapses the custom keypad (200ms).
- **Save flow:** button `idle → pending` (spinner only if > 150ms) → `success` (check draws 220ms, label "Added") → sheet closes (220ms) **toward the list** (scales .98 + translates down) → new row **slides in at top** (`fade-up` 280ms) with `flash` highlight (1200ms) → toast "Added ₹1,250 · Dinner" with **Undo** (only if undo is genuinely supported by the API; otherwise toast without Undo) → stat numbers count to new values → if a budget threshold is crossed, show 6L.
- **Error:** button turns neutral→rose outline, `shake`, haptic `error`, inline error above the button, all input preserved.

### 6C. Checkmark + completion primitives
Used in checklists, Copy buttons, toggles, import steps.
- 20–24px circle: ring draws 240ms then check draws 200ms; haptic `light`.

### 6D. Swipe actions on expense rows
- Row translates with finger (`touch-action: pan-y`). **Swipe left**: reveals **Delete** (rose glass, 88px). **Swipe right**: reveals **Edit** (neutral glass).
- Crossing 40% width: haptic `tick` and the action icon scales 1→1.15. Release beyond 70%: commits the action; below: snaps back (240ms `--ease-spring`).
- **Delete**: always open a confirm sheet first (title "Delete expense?", shows description + amount, buttons Delete (destructive) / Cancel). After confirmation: row collapses 260ms; toast "Deleted" with **Undo (5s)** *only if the API supports soft-delete/restore*; if not, no Undo (no fake undo) — note in `REPORT.md`.
- Provide a non-gesture alternative (row detail sheet has Edit/Delete buttons) for accessibility.

### 6E. Count-up everywhere money changes
Use `<CountUp value>` for any metric that changes due to a user action (not on initial server render): 500–700ms, easeOutCubic, tabular-nums, formatted via `formatINR`. Direction color flash: brief `--pos`/`--neg` tint of the number (300ms) then back to ink.

### 6F. Pull-to-refresh (custom, only in standalone/PWA or where native PTR is blocked)
- Pull distance maps to a 36px glass circle drawn from the top with a rotating arc; release > 72px triggers refresh (haptic `light`), arc spins; on finish: circle becomes a check + "Updated" (800ms) then retracts. Don't conflict with native Chrome PTR: set `overscroll-behavior-y: contain` on the scroll container being enhanced.

### 6G. Badge unlock (FairScore)
- Only when the app reports a newly unlocked badge. Medal `pop`, shine `sweep` across (700ms, once), haptic `success`, bottom sheet "Badge unlocked: <name>" + points chip + **[Nice]**.

### 6H. Splitwise import progress
- Determinate ring if progress is available, otherwise indeterminate bar. Step list with 6C checks: *Reading file → Creating group → Importing expenses → Importing settlements → Done*. Final: summary counts count-up ("1,949 expenses", "280 settlements") and success choreography (no confetti). Error: failure screen with the failing step marked and **[Try again]**.

---

## 7. PRIMITIVES TO BUILD (M2)

Create `components/feedback/` (names are mandatory so the agent stays consistent):

1. **`haptic.ts`**
```ts
type Kind = 'tick'|'light'|'medium'|'success'|'warning'|'error';
const P: Record<Kind, number|number[]> = {
  tick: 8, light: 12, medium: 20,
  success: [12, 40, 18], warning: [20, 50, 20], error: [30, 60, 30, 60, 30],
};
export function haptic(kind: Kind){
  if (typeof navigator === 'undefined' || !('vibrate' in navigator)) return;
  try {
    if (localStorage.getItem('owino:haptics') === 'off') return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    navigator.vibrate(P[kind]);
  } catch {}
}
```
2. **`useCountUp(to, ms = 600)`** — `requestAnimationFrame`, easeOutCubic, returns the current number; if reduced motion → returns `to` immediately; cancels on unmount; animates from the previous value.
3. **`<ResultMark status="success|error|pending|neutral"/>`** — SVG 96×96:
```tsx
// success: ring + check ; error: ring + cross ; pending: ring + clock ; neutral: dashed ring
<svg viewBox="0 0 96 96" width="96" height="96" aria-hidden="true">
  <circle className="mark-fill" cx="48" cy="48" r="44" />
  <circle className="mark-ring" cx="48" cy="48" r="44" pathLength="1" fill="none" strokeWidth="4" strokeLinecap="round" />
  <path className="mark-check" d="M30 50 L44 64 L68 36" pathLength="1" fill="none" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
</svg>
```
```css
.mark-ring,.mark-check,.mark-cross{ stroke-dasharray:1; stroke-dashoffset:1; stroke: var(--mark-color,var(--accent)); }
.mark-ring { animation: draw 450ms var(--ease-out) 80ms forwards; }
.mark-check{ animation: draw 280ms var(--ease-out) 320ms forwards; }
.mark-fill { fill: var(--mark-color,var(--accent)); opacity:0; animation: fade-up 300ms ease-out 300ms forwards; fill-opacity:.18; }
[data-status="error"]{ --mark-color: var(--neg); }
[data-status="pending"],[data-status="neutral"]{ --mark-color: var(--ink-1); }
[data-status="error"] .mark-wrap{ animation: shake 360ms 700ms; }
```
4. **`<ActionButton onAction successLabel errorLabel>`** — state machine `idle|pending|success|error`; width morphs smoothly (fixed min-width to avoid layout shift), spinner appears only if the action takes > 150ms, success holds 1.2s then resets (or navigates), error shakes + haptic and resets after 1.6s; blocks double taps while pending; label swaps via crossfade (120ms). Used for **every** async primary button.
5. **`<CountUp value formatter>`**.
6. **`<Confetti trigger>`** — own canvas utility (~60 lines): ≤40 particles, 900ms, `pointer-events:none`, removed afterwards, disabled under reduced motion and `.perf-lite`.
7. **`<ResultSheet status title amount detail actions>`** — composes `ResultMark` + heading + amount + receipt slot + actions; sets `role="status"` (success/pending) or `role="alert"` (error), moves focus to the heading.
8. **`<Toast>` with optional Undo** — glass level 3, above the tab bar (`bottom: calc(var(--tabbar-h) + var(--safe-bottom) + 20px)`), enter `fade-up` 200ms, auto-dismiss 4s (5s with Undo), swipe down to dismiss, max 1 visible (queue the rest).
9. **`<SwipeRow>`**, **`<PullToRefresh>`**, **`<Sheet>`** (2.1), **`<Segmented>`** thumb, **`<Toggle>`** (thumb `--ease-spring`, 240ms), **`<Skeleton>`** + cross-fade helper.
10. **`<NetworkBanner>`** (Section 10).
11. **Dev-only page `/design-system/motion`**: buttons that trigger each ResultSheet state (success, pending, failed, cancelled, network), ActionButton states, toast, swipe row, sheet, confetti, count-up, so every animation can be reviewed without real payments. **Delete or guard it behind `NODE_ENV !== 'production'`.**

Skeleton → content: render skeleton matching final layout; when data arrives, cross-fade 200ms; stagger first 8 rows 30ms; never re-animate on refetch (only on first mount).

---

## 8. ILLUSTRATIVE STATES TO ADD (screens)

Create these glass-styled screens/components (no emoji, Lucide icons only):
1. Result screens: success, pending, failed, cancelled, network (6A).
2. Pay sheet, Confirm-return panel, Settle-all sheet.
3. Add-expense sheet with keypad; category / group / payer / split pickers as sheets.
4. More sheet; Search sheet; Filters sheet (Analytics/Reports/Expenses).
5. Empty states per page (icon chip, title, one-line help, one CTA).
6. Offline banner and offline full-page fallback.
7. 404 and 500 pages (glass card, icon, "Something went wrong", **[Try again]**, **[Go home]**; no stack traces).
8. Install-app sheet (shown after the 2nd visit, dismissible, never again for 30 days after dismissal): uses `beforeinstallprompt` when available; iOS shows "Share → Add to Home Screen" instructions with a small illustration made from SVG.
9. Import progress and result screens (6H).
10. Badge-unlocked sheet (6G).

---

## 9. ACCESSIBILITY FOR MOTION & FEEDBACK

- Success → `role="status"` + `aria-live="polite"`, announcing e.g. "Payment of ₹2,700 to Sumee T. sent." Error → `role="alert"`.
- Move focus to the result heading when a ResultSheet appears; return focus to the triggering control when it closes.
- Reduced motion: replace all choreography with a 120ms cross-fade and static final marks (Section 4.3 media query); no count-up (show final value), no confetti, no shake, no parallax.
- Never rely on color alone: rose/emerald always paired with icon + text.
- Swipe gestures always have a button alternative. Touch targets ≥ 44px. Keep animated text readable (no animating while text is being read longer than 1.2s).
- No flashing > 3 times per second. No auto-playing loops except spinners.
- Haptics are optional and user-controllable (Settings toggle, stored as `owino:haptics`).

---

## 10. CONNECTIVITY & RESILIENCE UI

- `NetworkBanner`: glass pill sliding from the top (`translateY(-100%) → 0`, 240ms). Offline: "You're offline. Some actions are unavailable." with disabled (not hidden) action buttons that explain why on tap. Online again: emerald "Back online" for 2s then slide out; trigger data refetch.
- Never lose user input on failure (forms keep values).
- Idempotent UI: while an async action is pending, disable the control and ignore repeats; show a "Still working…" hint if > 4s.

---

## 11. FORBIDDEN LIST (adds to 01)

- Success UI before a real success; fake confetti on routine actions; fake "Undo".
- Looping decorative animations, bouncing icons, glowing pulses, parallax on scroll, auto-playing sounds.
- Animating blur/backdrop-filter/box-shadow or layout properties (except the documented row-collapse).
- Hover-only interactions. Tooltips that require hover.
- Any tap target < 44px. Any input with font-size < 16px.
- Desktop modals on mobile (must be sheets). Horizontal page scroll.
- `100vh`, `user-scalable=no`, `maximum-scale=1`.
- Adding Lottie / confetti / gesture / animation libraries.
- Changing API, calculation, or UPI payload logic.

---

## 12. EXECUTION PHASES (commit after each)

**M0 — Foundations.** Viewport/meta/manifest, safe-area + dvh, touch CSS, mobile blur tokens, `perf-lite` detection, keyboard tracker, motion tokens + `motion.css`, reduced-motion rules. Add `haptic.ts`, `useCountUp`.

**M1 — Mobile shell.** Bottom tab bar (with raised Add), More sheet, mobile top bar with large-title collapse, Sheet primitive (drag, snap, Android back), view/page transitions, Toast.

**M2 — Feedback primitives.** `ResultMark`, `ActionButton`, `ResultSheet`, `Confetti`, `SwipeRow`, `PullToRefresh`, `Toggle`, `NetworkBanner`, skeleton cross-fade. Build `/design-system/motion` and verify every state at 360px width before continuing.

**M3 — Payment flow (hero).** Pay sheet, handoff/return detection, confirm panel, SUCCESS/PENDING/FAILED/CANCELLED/NETWORK screens, Settle-all, row collapse + metric count-up after success. Map to the existing real statuses only.

**M4 — Pages & actions.** In this order: Dashboard → Expenses (swipe, PTR, filters) → Add expense sheet (keypad) → Split bill stepper → Settlements → Friends (QR sheet) → Groups (+import) → Analytics/Reports → FairScore → Budgets/Recurring/Currency/Settings → Auth → Landing. For each: apply Section 3 layout + the Section 5 actions relevant to that page.

**M5 — States & PWA.** Empty states, 404/500, offline page, install sheet, manifest/icons verified. (Service worker only if tooling already exists.)

**M6 — QA & performance.** Test at 360/375/390/412/430 + tablet 768 + desktop. Chrome DevTools: 4× CPU throttle + "Fast 4G", Lighthouse mobile (Perf ≥ 80, A11y ≥ 95, Best Practices ≥ 95). Check: no horizontal scroll, keyboard never covers the primary button, sheets close with Android back, reduced-motion pass, perf-lite pass (force the class), 100% of async buttons use `ActionButton`, no console errors. Remove dead CSS. Finalize `REPORT.md`.

---

## 13. DEFINITION OF DONE

- [ ] Every page is usable one-handed at 360px; primary actions in the bottom third; no horizontal scroll anywhere.
- [ ] Bottom tab bar, More sheet, sheets-instead-of-modals implemented; Android back closes sheets.
- [ ] Payment flow has success, pending, failed, cancelled, network states, mapped to real statuses, with the choreography in 6A.2 and haptics.
- [ ] Add-expense keypad sheet, swipe actions, pull-to-refresh, count-ups, toasts, copy/toggle micro-interactions all present per the Section 5 matrix.
- [ ] All async primary buttons are `ActionButton`; no double-submit possible.
- [ ] Reduced-motion and perf-lite paths verified; blur budget respected.
- [ ] Inputs ≥16px, targets ≥44px, safe areas respected on notch devices, keyboard-aware sticky bars.
- [ ] No fake success / fake undo; every uncertainty logged in `REPORT.md`.
- [ ] `lint`, `typecheck`, `build` pass; Lighthouse mobile targets met.
- [ ] `/design-system/motion` guarded for dev only.

**Final response (max 25 lines):** per-phase summary, files created, mapping of each Section 5 action to the files/pages implemented, `REPORT.md` items needing my decision (esp. undo support, pagination, real status values), anything skipped and why.

Start with **M0 now**. Do not ask questions unless a phase is blocked.
