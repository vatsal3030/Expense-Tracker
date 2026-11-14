# OWINO — LIQUID GLASS REDESIGN: MASTER AGENT PROMPT

> Paste this whole file into Antigravity (Gemini 3 Flash High). It is written for a smaller model: explicit, phased, with exact values. Follow it literally. Do not improvise a different design.

---

## 0. ROLE AND MISSION

You are a senior product designer + frontend engineer. Redesign the existing app **Owino** (expense splitting, UPI settlements, groups, analytics) into a **dark-first Liquid Glass UI** that looks hand-designed, calm, consistent and production-ready.

You are **restyling, not rebuilding**.

### Hard rules (never break)
1. **Do not change business logic**, API calls, database, auth, routes, calculations, or data shape. Only presentation, layout, copy and component structure.
2. **No new heavy dependencies.** Use the stack already in the repo (Tailwind/CSS, existing component lib, existing icon lib, existing chart lib). Allowed additions: one font via the framework's font loader. Nothing else without asking.
3. **Work in phases (Section 12).** After each phase: run lint + build, fix errors, commit with message `phase N: <name>`, append 3 lines to `PROGRESS.md`, then continue.
4. **One source of truth:** all colors, radii, blur, shadows, spacing come from CSS variables in one file (`styles/tokens.css` or the global CSS). **No hard-coded hex, rgba, px radius or shadow inside components** after Phase 2.
5. **Never invent data.** If a number, testimonial, stat, badge or claim is not computed from real data, remove it (see Section 9).
6. If something is ambiguous or a bug is in business logic, **list it in `REPORT.md` and move on**. Do not guess-fix calculations.

---

## 1. WHAT IS WRONG TODAY (the "AI slop" to remove)

Audit of the current UI shows these problems. Fix every one.

**Visual**
- Neon-green-on-black "generic fintech" look: glowing buttons, glowing borders, green text everywhere.
- Every surface is the same dark rounded card with a faint top highlight. No depth hierarchy.
- Random accent colors (blue, orange, purple, red) with no system.
- Mixed icon styles: filled Material-style icons in the sidebar, line icons elsewhere, and emoji (🍔 🚗 🎁 ☕) in presets and categories.
- Too many tiny UPPERCASE letter-spaced labels, too many pill shapes, too many colored chips on one screen.
- Heading letter-spacing is over-tightened; the sidebar tagline "SMARTEXPENSE SPLITTING" collapses its spaces.
- Gradient headline text on landing, stacked glows, decorative gradients that carry no meaning.

**Copy / content slop**
- Invented stats: "Up to 70%", "94.2% Settlement Rate", "2.4x faster debt resolution", "Top 8% of reliable friends", "Ultra-Reliable Splitter".
- Fake testimonial ("Alex Rivera · 5.0 Verified User · Mumbai Flat 402") and fake "Reviews / Case studies" sections.
- Jargon titles: "Financial Telemetry", "Reports & Intelligence", "Financial Velocity", "Positive Equity", "Pay Friends".
- Marketing badges inside the app: "v2.4 Pro", "PRO", "NEW", "Product Tour ●", "256-bit encryption".

**Consistency / UI bugs to surface**
- Dashboard "This month ₹0 / -100%" (should show "—" when no baseline).
- Dashboard "Expenses this month 0" while the Expenses page lists 25 expenses in October.
- Expenses subtitle says "(0 total)" while rows exist.
- Split Bill shows "0 members loaded" and every row "0 Members" for group "the bhikharis".
- 30-day share ₹6,432.5 (Analytics) vs total outflow ₹6,890 (Reports) vs category totals that do not match (General ₹3,100 vs ₹2,722.5).
- Streak says 1 day but the week log shows Mon–Sat all filled.
- "Active Shared Bills 14 — All friend & trip groups" while Active groups = 3.
- Currency symbols/decimals inconsistent (₹6,432.5 vs ₹650 vs ₹2,700.00).
- Next.js dev "1 Issue" overlay visible on login.

For data mismatches: **do not change calculations.** Log each in `REPORT.md` with page + what differs. Fix only the *display* (formatting, empty states, labels).

---

## 2. DESIGN DIRECTION (single strategy — do not blend others)

**Dark-first Liquid Glass**, inspired by Apple's Liquid Glass: translucent layered surfaces over a soft colorful ambient background, strong blur + saturation, thin bright specular edges, calm motion. One accent color. Quiet, premium, readable.

Principles:
1. **Glass needs something behind it.** Ambient background is mandatory (Section 3.2).
2. **Max 2 glass layers stacked.** Page → glass panel → (inside it) flat content or subtle fill. Never glass inside glass inside glass.
3. **Hierarchy through depth, not color.** Primary content = brighter/more opaque glass. Secondary = quieter.
4. **Content first.** Text and numbers must stay crisp: contrast ≥ 4.5:1 for body, ≥ 3:1 for large text/icons.
5. **One accent (emerald), used sparingly:** primary button, active nav, positive amounts, focus ring. Everything else is neutral.
6. **Numbers are the hero.** Use tabular figures, generous size, consistent currency formatting.

---

## 3. DESIGN TOKENS (create exactly these)

Create `styles/tokens.css` (or put in `globals.css` under `:root`) and import it first.

```css
:root {
  color-scheme: dark;

  /* Base */
  --bg-base: #070b0d;
  --ink-0: #f4f7f6;                 /* primary text */
  --ink-1: rgba(244,247,246,.74);   /* secondary text */
  --ink-2: rgba(244,247,246,.54);   /* tertiary / captions (min size 12px) */
  --ink-3: rgba(244,247,246,.36);   /* disabled only */

  /* Accent + semantic */
  --accent: #34d399;
  --accent-strong: #10b981;
  --on-accent: #04130d;
  --pos: #34d399;
  --neg: #fb7185;
  --warn: #fbbf24;
  --info: #7dd3fc;

  /* Ambient orbs (background only) */
  --orb-1: rgba(16,185,129,.28);    /* emerald */
  --orb-2: rgba(45,212,191,.16);    /* teal */
  --orb-3: rgba(99,102,241,.18);    /* indigo */

  /* Glass levels */
  --glass-1-bg: linear-gradient(180deg, rgba(255,255,255,.075), rgba(255,255,255,.035));
  --glass-1-blur: blur(20px) saturate(160%);
  --glass-1-border: rgba(255,255,255,.10);

  --glass-2-bg: linear-gradient(180deg, rgba(255,255,255,.11), rgba(255,255,255,.055));
  --glass-2-blur: blur(28px) saturate(170%);
  --glass-2-border: rgba(255,255,255,.15);

  --glass-3-bg: rgba(16,22,25,.74);  /* overlays: modal, dropdown, popover, toast */
  --glass-3-blur: blur(40px) saturate(180%);
  --glass-3-border: rgba(255,255,255,.18);

  --glass-tint-accent: linear-gradient(180deg, rgba(52,211,153,.26), rgba(16,185,129,.14));

  --hairline: rgba(255,255,255,.08);          /* dividers */
  --highlight-top: inset 0 1px 0 rgba(255,255,255,.18);
  --shade-bottom: inset 0 -1px 0 rgba(0,0,0,.28);

  --shadow-1: 0 6px 20px -8px rgba(0,0,0,.55);
  --shadow-2: 0 14px 40px -12px rgba(0,0,0,.6);
  --shadow-3: 0 28px 72px -18px rgba(0,0,0,.7);

  /* Radius */
  --r-sm: 10px;   /* inputs, small buttons, chips */
  --r-md: 14px;   /* buttons, list rows */
  --r-lg: 20px;   /* cards */
  --r-xl: 28px;   /* hero panels, modals, topbar */
  --r-pill: 999px;/* ONLY segmented controls, avatars, tiny status tags */

  /* Spacing (4px grid) */
  --s-1: 4px;  --s-2: 8px;  --s-3: 12px; --s-4: 16px;
  --s-5: 20px; --s-6: 24px; --s-8: 32px; --s-10: 40px; --s-12: 48px;

  /* Motion */
  --ease: cubic-bezier(.2,.8,.2,1);
  --t-fast: 150ms;
  --t-base: 240ms;

  /* Layout */
  --sidebar-w: 264px;
  --topbar-h: 64px;
  --content-max: 1280px;
}
```

Map these into the Tailwind config (`theme.extend`) so classes like `bg-glass-1`, `rounded-lg`, `text-ink-1`, `shadow-glass-2` exist. Delete old unused color/radius tokens after migration.

### 3.1 Typography
- Font: **Geist Sans** for UI and **Geist Mono** for amounts/IDs (via `next/font` or the framework's equivalent). Fallback `system-ui`.
- Numbers: `font-variant-numeric: tabular-nums; font-feature-settings: "tnum" 1;` on every amount.
- Letter-spacing: headings `-0.01em` max. Body `0`. Uppercase labels `0.06em` and **only** for tiny section labels (max 1 per card).
- Scale (px / line-height / weight):
  - Display (landing only): 56 / 1.05 / 600
  - H1 page title: 28 / 1.2 / 600
  - H2 card title: 18 / 1.3 / 600
  - Body: 15 / 1.55 / 400
  - Small: 13 / 1.45 / 400
  - Caption: 12 / 1.4 / 500
  - Metric (big number): 32 / 1.1 / 600, mono-tabular
- Only 2 weights in the app: 400 and 600 (500 for captions).
- Remove gradient text everywhere. Landing headline is solid `--ink-0`; at most one word colored `--accent`.

### 3.2 Ambient background (global, once, in the root layout)
```css
body { background: var(--bg-base); color: var(--ink-0); }
.ambient {
  position: fixed; inset: 0; z-index: -1; pointer-events: none;
  background:
    radial-gradient(60vmax 50vmax at 12% -10%, var(--orb-1), transparent 60%),
    radial-gradient(50vmax 45vmax at 95% 10%,  var(--orb-3), transparent 60%),
    radial-gradient(55vmax 45vmax at 70% 110%, var(--orb-2), transparent 60%);
}
.ambient::after { /* fine noise to kill banding */
  content:""; position:absolute; inset:0; opacity:.035; mix-blend-mode:overlay;
  background-image:url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.8' numOctaves='2'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>");
}
```
Static. No animation on the ambient layer.

---

## 4. THE GLASS UTILITY (build once, reuse everywhere)

```css
.glass { position: relative; border-radius: var(--r-lg); isolation: isolate;
  background: var(--glass-1-bg);
  -webkit-backdrop-filter: var(--glass-1-blur); backdrop-filter: var(--glass-1-blur);
  border: 1px solid var(--glass-1-border);
  box-shadow: var(--highlight-top), var(--shade-bottom), var(--shadow-1);
}
.glass--raised  { background: var(--glass-2-bg); -webkit-backdrop-filter: var(--glass-2-blur); backdrop-filter: var(--glass-2-blur); border-color: var(--glass-2-border); box-shadow: var(--highlight-top), var(--shade-bottom), var(--shadow-2); }
.glass--overlay { background: var(--glass-3-bg); -webkit-backdrop-filter: var(--glass-3-blur); backdrop-filter: var(--glass-3-blur); border-color: var(--glass-3-border); border-radius: var(--r-xl); box-shadow: var(--highlight-top), var(--shadow-3); }

/* Specular edge: bright top-left fading to nothing */
.glass::before { content:""; position:absolute; inset:0; border-radius:inherit; padding:1px; pointer-events:none; z-index:-1;
  background: linear-gradient(135deg, rgba(255,255,255,.35), rgba(255,255,255,0) 35%, rgba(255,255,255,0) 65%, rgba(255,255,255,.12));
  -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
  -webkit-mask-composite: xor; mask-composite: exclude;
}

/* Fallbacks */
@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {
  .glass, .glass--raised { background: rgba(20,27,30,.92); }
}
@media (prefers-reduced-transparency: reduce) {
  .glass, .glass--raised, .glass--overlay { background: rgba(20,27,30,.96); backdrop-filter: none; -webkit-backdrop-filter: none; }
}
```

Create React components wrapping this: `<GlassPanel level="1|2|3" tint?>`. Every card, panel, modal, dropdown uses it. **Delete all ad-hoc card styling.**

### Performance rules (important)
- Max ~8 elements with `backdrop-filter` visible at once. Large lists/tables: **one** glass container, rows inside are flat (`background: transparent`, divided by `--hairline`, hover = `rgba(255,255,255,.04)`).
- Never put `backdrop-filter` on elements that animate position/size every frame.
- Sticky topbar and sidebar are glass; page cards are glass level 1; modals/menus level 3.

---

## 5. LAYOUT SHELL

**Sidebar** (`--sidebar-w`, fixed, full-height, inset 12px from viewport edges, `--r-xl`, glass level 1)
- Brand: logo + "Owino" wordmark only. Remove the "FairShare" green chip and the tagline from the app shell.
- Section labels (MAIN MENU / FINANCES / CONNECTIONS / TOOLS): 11px caps, `--ink-2`. Keep.
- Nav item: height 40, radius `--r-md`, icon 18px + label 14px/500. Inactive `--ink-1`; hover bg `rgba(255,255,255,.05)`.
- Active item: a **sliding glass pill** (`--glass-tint-accent` + 1px `rgba(52,211,153,.35)` border) behind the item; icon + text `--ink-0`/`--accent`. The pill translates between items with `transition: transform var(--t-base) var(--ease), height var(--t-base) var(--ease)` (or `layoutId` if framer-motion is already installed). No left green bar, no glow.
- Remove "PRO" and "NEW" badges from nav. If a feature is genuinely gated, show a small lock icon instead.
- Collapse button stays. Collapsed width 72px, tooltips on hover.

**Topbar** (sticky, top 12px, height `--topbar-h`, `--r-xl`, glass level 2)
- Left: search field (flat inner input, `⌘K` hint as `kbd`). Right: notifications, avatar menu.
- Remove "Product Tour ●" button and the "595 ⭐ 1d 🔥" chips from the topbar. FairScore lives on its own page and in one dashboard card.

**Content area**
- `max-width: var(--content-max)`, padding `--s-8` desktop, `--s-4` mobile, gap between sections `--s-6`.
- Page header pattern (same on every page): H1 (28px) + one-line subtitle `--ink-1` on the left; actions on the right (max 1 primary + 1 secondary).
- Mobile (<1024px): sidebar becomes a bottom glass tab bar (5 key items) + "More" sheet. Topbar compresses.

---

## 6. COMPONENT SPECS

**Buttons** (height 40, radius `--r-md`, 14px/600)
- Primary: bg `--accent`, text `--on-accent`, inner top highlight `inset 0 1px 0 rgba(255,255,255,.35)`, shadow `0 6px 16px -6px rgba(16,185,129,.5)` (one soft shadow, **no glow rings**). Hover: brightness 1.05. Active: `scale(.98)`.
- Secondary: `.glass` level 1, text `--ink-0`.
- Ghost: transparent, hover `rgba(255,255,255,.06)`.
- Destructive: secondary style with `--neg` text; confirm in a modal.
- Icon button: 40×40, same as secondary. Always has `aria-label`.
- Disabled: opacity .45, no shadow, `cursor:not-allowed`.

**Inputs / selects / textareas** (height 44, radius `--r-sm`)
- bg `rgba(255,255,255,.05)`, border `--hairline`, text 15px. Hover border `rgba(255,255,255,.16)`.
- Focus: border `rgba(52,211,153,.6)` + `box-shadow: 0 0 0 3px rgba(52,211,153,.18)`. This is the single focus style for the whole app (`:focus-visible` on all interactive elements).
- Labels above fields, 13px `--ink-1`. Errors under field, 12px `--neg`, with icon.

**Segmented control / tabs** (replaces all the pill tab bars)
- Container: glass level 1, radius `--r-pill`, padding 4. Active segment: sliding `--glass-2-bg` thumb + `--highlight-top`, text `--ink-0`. Inactive `--ink-1`. Thumb slides with `--t-base var(--ease)`.

**Cards**
- Standard: `<GlassPanel level=1>` padding `--s-6`, radius `--r-lg`. Title H2 + optional caption. No nested cards with their own borders.
- **Stat card:** caption label (12px caps `--ink-2`), metric (32px mono-tabular), one optional delta line (13px). No icon-in-colored-square decoration unless it encodes meaning; if kept, a 32px neutral glass icon chip with a 18px stroke icon.
- Money colors: positive `--pos`, negative `--neg`, neutral `--ink-0`. Never use accent green for non-money UI text.

**Badges / chips**: height 24, radius `--r-sm`, 12px/500. Variants: neutral (`rgba(255,255,255,.07)`), success, warning, danger — tinted bg at 14% alpha, text at full semantic color. Max 1–2 per row.

**List rows (expenses, settlements, activity)**: one glass container, rows 64–72px tall, divided by `--hairline`. Left: 40px avatar/icon chip. Middle: title 15px/600 + meta 13px `--ink-1`. Right: amount (mono-tabular, semantic color) + 12px caption ("you owe" / "you lent"). Hover bg `rgba(255,255,255,.04)`, chevron fades in.

**Tables (Reports ledger)**: sticky header on glass level 2, 12px caps header, rows flat, numeric columns right-aligned tabular-nums, zebra none.

**Modals, drawers, dropdowns, popovers, command palette**: `.glass--overlay`, radius `--r-xl`, backdrop scrim `rgba(4,8,10,.55)` + `blur(6px)`. Enter: opacity+`translateY(8px) scale(.98)` → none, 220ms `--ease`. Esc closes, focus trapped, focus returns.

**Toasts**: glass level 3, bottom-right, 4s, icon + one line + optional action. No colored full-bleed toasts.

**Charts**
- Use the existing chart lib. Transparent background, gridlines `rgba(255,255,255,.06)` dashed, axis labels 12px `--ink-2`.
- Palette (in this order, defined as tokens `--chart-1..5`): emerald `#34d399`, teal `#2dd4bf`, indigo `#818cf8`, amber `#fbbf24`, slate `#94a3b8`. Replace current blue/orange/grey donut colors.
- Area fill: vertical gradient accent 28% → 0%. Line 2px. No glow filters. Tooltip = glass level 3.
- Donut: 12px stroke, rounded caps, center shows total. Legend lists name + % + amount, aligned in 3 columns.
- Empty state for charts: centered 24px icon + "No data for this period" + one CTA. Never an empty box.

**Icons**: use **one** icon library (the one already installed, preferably Lucide), stroke 1.75, 18px in nav/buttons, 20px in headers. **Remove every emoji and every filled icon.** Categories (Food, Transport, Groceries, Gifts, General…) get a Lucide icon on a neutral glass chip, tinted with `--chart-n` at 14% alpha.

**Empty / loading / error states**
- Loading: skeletons (shimmer 1.4s, `rgba(255,255,255,.06)` → `.10`) matching final layout. No spinners except inside buttons.
- Empty: icon in glass chip, title, one-sentence help, one primary action.
- Error: inline glass panel with `--neg` icon, short message, "Retry".

**Motion rules**
- Only animate `transform` and `opacity`. 150–240ms, `--ease`.
- Hover: border brightens + `translateY(-1px)` on interactive cards only. Press: `scale(.98)`.
- Page transition: 160ms fade only.
- Respect `@media (prefers-reduced-motion: reduce)` → disable all transforms/transitions.
- Remove: pulsing dots, glowing badges, bouncing icons, looping animations.

---

## 7. PAGE-BY-PAGE INSTRUCTIONS

Apply the shell + components above. Page-specific changes:

**Landing (`/`)**
- Sticky glass nav pill, max 5 links: Features, How it works, Pricing, FAQ, Sign in. Remove "Case studies", "Reviews" unless real content exists. "VS Splitwise" becomes a factual comparison section (only claims you can verify from the product).
- Hero: H1 "Split expenses fairly." sub "Settle instantly with UPI." (solid white; accent on "UPI" only), 1 paragraph max 2 lines, 2 buttons (Primary: Get started / Go to dashboard; Secondary: Try the simulator).
- Replace the 4 stat tiles with 3 honest feature chips: "No platform fee", "5 split methods", "UPI QR settle". Remove "Up to 70%".
- Hero visual: a static glass mock of the dashboard (real component, sample data, labelled "Sample data").
- Simulator: one large `glass--raised` panel, segmented control Equal / Percentage / Shares, outputs in mono-tabular.
- Logged-in pill above the hero: remove; the nav button already says Dashboard.

**Auth (login/signup)**
- Left: form in a `glass--raised` card (max 420px, centered on mobile). Google button = secondary glass. Divider "or". Email + password inputs per spec, "Forgot?" ghost link.
- Right panel: remove fake testimonial and "5.0 Verified User". Replace with a glass preview card of the app (sample balance + 3 sample rows, labelled "Sample") over the ambient glow.
- Remove "v2.4 Pro" badge. Keep one trust line: "Secured by Supabase Auth" (only if true) — drop "256-bit encryption".
- Make sure no dev error overlay is caused by our code (check console; fix hydration/key warnings).

**Dashboard**
- Header: "Dashboard" + "Your balances and recent activity". Actions: Settle up (secondary), Add expense (primary).
- Quick-add bar: glass level 1 input with bolt icon, mic icon, "Quick log" button. Presets as ghost chips with Lucide icons (no emoji, no prices baked into labels — show price as a muted suffix).
- Tabs Overview/Breakdown/Balances/Activity → segmented control.
- Stat row (4): Net balance, You owe, Owed to you, This month. Rename: "You owe" caption, no "Pay Friends"/"Receivable"/"Positive Equity" badges. "This month ₹0 −100%" → show `₹0` and `—` delta when no prior period.
- FairScore + "Financial velocity" cards: merge into **one** compact FairScore card (score ring, tier name, "View details"). Remove "Top 8%", "94.2% Settlement Rate", "2.4x faster". Show only values computed from real data.
- Spending chart + category donut per chart spec; Quick Summary + Recent Activity as flat rows in one glass container each. Activity text: single line, name bold, relative time on the right.

**Expenses**
- Header + Export (dropdown), Split bill (secondary), Add expense (primary). Subtitle shows the **real** count.
- Filters row: one glass bar (search, category, group, date, sort) with flat selects, wraps on mobile.
- Month sections: sticky month header (13px caps) with expense count. Rows per list spec: date block (DD / MON) on the left, category chip, title, group tag (neutral chip, not green), payer + shares meta, amount right with "you owe"/"you lent".
- Fix long raw titles display with ellipsis + tooltip, not wrapping.

**Split bill**
- Two-column: items editor (glass panel) + sticky summary (glass raised). Items table: name, amount (mono), "Who split it?" as a multi-select popover (glass overlay) with avatars and checkboxes.
- Quick dishes as ghost chips with icons (no emoji).
- Summary: subtotal, tax, tip, grand total (metric size), per-member list. If members = 0 show an inline warning "Select a group with members" and disable Save (report the "0 members loaded" bug in REPORT.md).

**Settlements**
- Debt simplification: one glass panel, 2-column grid of rows. Each row: avatar, name, direction text ("owes you" / "you owe"), amount mono-tabular semantic color, action (Pay primary small / Remind secondary small with WhatsApp icon). Header shows counts; keep "Your debts / All" as segmented control.
- History list: flat rows, status chip (Confirmed = success, Pending = warning), amount with sign. Fix the copy "Vadgama V. paid Prince S." to a clean "Paid Prince S.".

**Friends**
- Invite card: glass panel with the link in a monospace flat field + Copy (secondary) + WhatsApp + QR icon buttons. Segmented tabs Friends / Received / Sent (counts on all). Empty state per spec.

**Analytics ("Insights")**
- Rename title "Financial Telemetry" → "Insights", subtitle "Spending trends across your groups".
- Controls: segmented 7D/30D/90D/1Y/All + My share / Total volume, group + category selects in one glass bar.
- 4 stat cards: Your share (30d), Daily average, Reimbursed %, Active bills. Labels must be plain English.
- Charts per spec.

**Reports**
- Rename "Reports & Intelligence" → "Reports". Quick period as segmented control; date range inputs; Generate primary.
- Stats row, category distribution as horizontal bars (4px track, rounded, `--chart-n` fill, % + amount right), ledger table per table spec. Print and Export CSV in the header; add `@media print` that turns all glass into plain white-on-black-free print styles (white bg, black text, no blur).

**FairScore**
- Rename "FairScore & Karma" → "FairScore". Score ring (stroke 10, accent gradient, rounded cap), tier + short explanation, factor cards as progress rows (one color: accent; no blue/orange/green mix), streak card with correct week log (only mark days that actually have activity), badges grid (locked = 40% opacity + lock icon). Remove "Top 8% in peer network" unless computed.

**Groups, Budgets, Recurring, Currency, Settings, any other page not listed**
- Same shell, same page header, same cards/lists/forms. No page may use styling that does not come from the tokens/components above.

---

## 8. CURRENCY & NUMBER FORMATTING (one helper)

Create `formatINR(value, {compact?, signed?})` using `Intl.NumberFormat('en-IN', { style:'currency', currency:'INR', minimumFractionDigits: v % 1 ? 2 : 0 })`. Use it everywhere (no manual "₹" + number). Always 2 decimals when the value has paise, otherwise 0. Signs: `−₹469` (use the real minus), positive amounts without `+` except in deltas/activity rows. Dates: `13 Nov, 11:59 am` consistent, relative time under 7 days.

---

## 9. COPY RULES

- Plain English, short, sentence case for titles/buttons ("Add expense", not "Add Expense").
- Remove: "Ultra-Reliable Splitter", "Positive Equity", "Pay Friends", "Receivable", "Telemetry", "Intelligence", "Velocity", "Fast Presets", "Karma", "Syntax: item amount [group]" (replace with placeholder text hint: `e.g. Dinner 1200 Goa`).
- Remove every fabricated metric, testimonial, "Verified User", "Top X%", "Up to 70%" and unverifiable security claims.
- Keep brand to one name: **Owino**. "FairShare" may appear only as a small secondary text where already product-named (e.g., FairScore feature). Do not put "FairShare" chips beside the logo.
- Every button/link label is a verb or a clear noun. No emojis in UI text.

---

## 10. ACCESSIBILITY & QUALITY BAR

- Contrast: body text ≥ 4.5:1 against the *worst* glass background (test over the brightest orb area). If it fails, raise surface opacity, not text size.
- Visible `:focus-visible` ring everywhere (Section 6 input spec). Keyboard order logical. Dialogs trap focus.
- Hit targets ≥ 40px (44px on mobile).
- All icon-only buttons have `aria-label`. Charts have `role="img"` + text summary.
- Responsive checks at 360, 768, 1024, 1440. No horizontal scroll. Tables scroll inside their own container.
- `prefers-reduced-motion` and `prefers-reduced-transparency` supported (Sections 4, 6).
- Lighthouse (desktop): Performance ≥ 85, Accessibility ≥ 95. If blur hurts performance, reduce blur radii by 25% before removing glass.
- No console errors/warnings from our code. No leftover `console.log`.

---

## 11. FORBIDDEN LIST (instant fail)

- Glow rings, neon outer shadows, animated gradient borders, rainbow gradients, gradient text.
- Emoji or mixed icon libraries.
- More than one accent color; random blue/orange/purple UI accents (charts only use `--chart-n`).
- Glass inside glass inside glass; blur on every table row.
- Hard-coded colors/radii/shadows in components.
- Fake stats, fake reviews, fake badges, lorem ipsum.
- Changing routes, API contracts, DB, or calculation code.
- Adding libraries without asking.

---

## 12. EXECUTION PHASES (do in order; commit after each)

**Phase 0 — Recon (no code changes).** Read the repo: framework, styling system, component library, icon library, chart library, page list, shared layout. Write `PROGRESS.md` with: stack summary, list of all routes/pages, list of shared components, where colors/radii are currently defined. Create `REPORT.md` (empty headings: *Data mismatches*, *Functional bugs*, *Decisions*).

**Phase 1 — Tokens & globals.** Add `tokens.css`, Tailwind mapping, font setup, ambient background, global focus style, reduced-motion/transparency rules, `formatINR` helper.

**Phase 2 — Primitives.** Build/restyle: `GlassPanel`, Button, IconButton, Input, Select, Textarea, Segmented, Badge, Avatar, Tooltip, Modal/Drawer/Popover/Dropdown, Toast, Skeleton, EmptyState, StatCard, ListRow, DataTable, ChartCard. Add a hidden `/design-system` route (dev only) that renders every primitive and state for visual checking.

**Phase 3 — Shell.** Sidebar (sliding active pill), Topbar, page header component, content container, mobile bottom bar. Remove Product Tour button, nav badges, topbar score chips.

**Phase 4 — Pages, in this order:** Dashboard → Expenses → Split bill → Settlements → Friends → Analytics → Reports → FairScore → Groups/Budgets/Recurring/Currency/Settings → Auth → Landing. One page at a time; after each page, replace its inline styles with primitives and apply copy rules.

**Phase 5 — Content & data cleanup.** Apply Section 8 and 9 across the app. Remove all fabricated content. Fill `REPORT.md` with every data mismatch/bug found (Section 1 list plus anything new).

**Phase 6 — Polish & QA.** Empty/loading/error states on every data view, responsive pass (360/768/1024/1440), accessibility pass, contrast fixes, print stylesheet for Reports, remove dead CSS and unused components, run lint/typecheck/build.

**Phase 7 — Optional refraction (only if everything above is clean).** Chromium-only progressive enhancement on the topbar and the primary CTA, behind `@supports (backdrop-filter: url(#x))`:
```html
<svg width="0" height="0" aria-hidden="true"><filter id="lg-refract" x="-5%" y="-5%" width="110%" height="110%">
  <feTurbulence type="fractalNoise" baseFrequency="0.008 0.012" numOctaves="2" seed="7" result="n"/>
  <feDisplacementMap in="SourceGraphic" in2="n" scale="12" xChannelSelector="R" yChannelSelector="G"/>
</filter></svg>
```
`backdrop-filter: url(#lg-refract) blur(16px) saturate(170%);`
If it flickers, lags or breaks in any browser, delete it. It is not required.

---

## 13. DEFINITION OF DONE

- [ ] Every page uses the same shell, header, cards, buttons, inputs, lists.
- [ ] Zero hard-coded colors/radii/shadows in components (grep for `#`, `rgba(`, `px` radius in component files).
- [ ] No emoji, no filled/mixed icons, no gradient text, no glow.
- [ ] No fabricated stats, reviews, badges or claims.
- [ ] All money uses `formatINR`; all numbers tabular.
- [ ] Contrast, focus, keyboard, reduced-motion, reduced-transparency verified.
- [ ] Responsive at 360 / 768 / 1024 / 1440.
- [ ] `lint`, `typecheck`, `build` pass; no console errors.
- [ ] `PROGRESS.md` and `REPORT.md` complete.

**Final response format (max 25 lines):** what changed per phase, files created, the list from `REPORT.md` that needs my decision, and anything you skipped and why.

Start with **Phase 0 now**. Do not ask questions unless a phase is blocked.
