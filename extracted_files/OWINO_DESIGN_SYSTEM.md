# Owino (FairShare) — Design System v2 (Glassy UI, production)

> **Audience: AI agents (Stitch, Claude Code, Antigravity).** This file is the single source of truth. If a screen, token or component is not defined here, do NOT invent it — add it to `OPEN_QUESTIONS` at the bottom and ask. Replaces the 40-line DESIGN.md currently in Stitch.

## 0. Non-negotiable rules for agents
1. **One token set.** Use only tokens in §3–§7. No raw hex, px or ms values in screens/components. The earlier Stitch output mixed MD3 names (`surface #10131c`) with this brand (`#070A12`) — the names below win.
2. **Glass is a material, not a decoration.** Use it only where §4 allows. Lists, rows, tables, forms-in-bodies are NEVER blurred.
3. **Mobile first (390px), then 768 / 1024 / 1440.** Every screen is delivered as a *pair* (mobile + desktop) unless marked mobile-only.
4. **Every screen ships with its states:** default, loading, empty, error, offline, and (if it has actions) success. A screen without states is incomplete.
5. **Surgical changes.** When editing, touch only what the task names; match existing code; state what you verified. Never commit unless told.
6. **Money is sacred.** Tabular numerals, `en-IN` grouping (₹5,05,540), sign + colour + label (never colour alone). `sum(net)=0` must be provable in UI where splits are shown.

---

## 1. What the audit found (why the current output drifts)
| Finding | Consequence | Fix in this spec |
|---|---|---|
| Stitch has **5 screens** vs **50+ routes** in the app | Agents improvise the other 45 → inconsistent UI | Full inventory §10 (≈70 screen specs) |
| DESIGN.md has no type scale, spacing, motion, component states, z-index | Agents guess → uneven layouts | §3, §5, §6, §7, §9 |
| Glassy UI sliders (Index/Thickness/Bevel/Dispersion/Frost/Merge) were translated to **CSS box-shadow numbers** | They are really parameters of an **SVG displacement-map refraction filter**; copying them as shadows loses the effect and costs perf | §2 maps each slider to a real implementation + fallbacks |
| The Glassy reference screenshot is **light mode**; the app was designed **dark only** | Dispersion/specular values need re-tuning per theme | §2.3 theme-specific values; light theme tokens §3.4 |
| 3 fonts (Inter, Plus Jakarta, Public Sans) | Visual noise | 2 fonts only (§5) |
| Blur everywhere (cards inside cards inside sheets) | Jank on mid-range Android, muddy depth | Glass tiers + blur budget §4 |
| Brand is "Owino" and "FairShare" interchangeably | Trust issue in a fintech | Decide one (OPEN_QUESTIONS #1) |

---

## 2. Glassy UI → real implementation mapping
Source: glassyui.com / github.com/alexburlis/glassyui. Chosen preset (from your control-panel screenshot): **Index 1.50 · Thickness 36 · Bevel 28 · Dispersion 0.25 · Frost 1.0× · Merge 40**.

### 2.1 Parameter meaning and where each is allowed
| Param | Real meaning | Value | Used as |
|---|---|---|---|
| Index (IOR) | Strength of refraction (how much the backdrop bends at the edge) | 1.50 | Displacement `scale` of the SVG filter; **hero/dock/sheets only** |
| Thickness | Width of the refracting edge band | 36px | Edge-band size in the displacement map; scaled 0.5× on mobile |
| Bevel | Corner radius / edge curvature profile | 28px | `--radius-slab` |
| Dispersion | RGB channel split at the rim | 0.25 | 1–2px R/B offset on rim only; **desktop only** |
| Frost | Backdrop blur multiplier | 1.0× | `--blur-*` × 1.0 |
| Merge | Distance at which adjacent glass pieces fuse | 40px | Gap < 40px between glass controls ⇒ share one container (segmented control, dock) |

### 2.2 Three implementation tiers (feature-detect, never UA-sniff)
| Tier | When | Technique |
|---|---|---|
| **T3 Refractive** | Chromium desktop, `backdrop-filter: url(#…)` supported, `prefers-reduced-transparency: no-preference` | SVG displacement + blur + specular rim + dispersion |
| **T2 Frosted** | Safari, Firefox, all mobile | `backdrop-filter: blur() saturate()` + gradient rim + inner bevel shadows (no SVG filter) |
| **T1 Solid** | `prefers-reduced-transparency`, no backdrop-filter, low-end device flag, battery saver | Opaque `--surface-2` with the same border/bevel |
All three must look **intentionally designed**, not "broken glass". Design T2 first; T3 is progressive enhancement.

### 2.3 Rim & bevel values by theme
| Token | Dark | Light |
|---|---|---|
| `--glass-bevel-top` | `inset 0 1.5px 1px 0 rgba(255,255,255,.20)` | `inset 0 1.5px 1px 0 rgba(255,255,255,.90)` |
| `--glass-bevel-bottom` | `inset 0 -1.5px 2px 0 rgba(0,0,0,.45)` | `inset 0 -1.5px 2px 0 rgba(15,23,42,.10)` |
| `--glass-rim` (1px border) | `linear-gradient(135deg, rgba(52,211,153,.55), rgba(255,255,255,.18) 45%, rgba(139,147,255,.45))` | same hues at 60% alpha |
| `--glass-fill` | `rgba(13,19,33,.55)` | `rgba(255,255,255,.55)` |
(The earlier value `.30` white top-bevel was too hot on dark — it reads as a white outline.)

---

## 3. Colour tokens
### 3.1 Neutrals (dark, default)
| Token | Hex | Use |
|---|---|---|
| `--canvas` | `#070A12` | App background |
| `--surface-1` | `#0D1321` | Slabs, cards |
| `--surface-2` | `#141C2E` | Nested controls, inputs, rows on hover |
| `--surface-3` | `#1B2540` | Pressed, selected row |
| `--line-subtle` | `rgba(255,255,255,.06)` | Dividers |
| `--line` | `rgba(255,255,255,.10)` | Borders |
| `--text-1` | `#E6EAF2` | Primary (≥ 12:1) |
| `--text-2` | `#A3ADC2` | Secondary (≥ 7:1) |
| `--text-3` | `#7A859C` | Captions, placeholders (≥ 4.8:1 — do not go lighter than this for text) |

### 3.2 Brand & semantic ramps
| Role | 300 (text on dark) | 500 (fill) | 600 (pressed) | Alpha tints |
|---|---|---|---|---|
| **Positive / Receivable / Primary CTA** Emerald | `#6EE7B7` | `#10B981` | `#059669` | bg `rgba(16,185,129,.12)`, border `.30`, glow `.30` |
| **Negative / You owe** Rose | `#FB7185` | `#F43F5E` | `#E11D48` | bg `.12`, border `.30`, glow `.15` |
| **Pending / Warning** Amber | `#FCD34D` | `#F59E0B` | `#D97706` | bg `.12`, border `.30` |
| **Info / Accent (dispersion only)** Indigo | `#B4BAFF` | `#8B93FF` | `#6C74F0` | bg `.12` |
**Rule:** Rose `#F43F5E` is for fills/borders; **text** in rose uses `#FB7185` (contrast). Emerald text uses `#34D399`/`#6EE7B7`. Indigo is never a CTA colour and never a money-state colour.

### 3.3 Money-state matrix (Splitwise stance)
| State | Colour | Sign | Label (always present) |
|---|---|---|---|
| You are owed | emerald | `+₹` | "you lent" / "owed to you" |
| You owe | rose | `−₹` | "you owe" |
| Settled | text-2 | none | "settled up" |
| Pending confirm | amber | none | "awaiting <Name>" |
| Not involved | text-3 | none | "not involved" |

### 3.4 Light theme (required, parity with dark)
`--canvas #F4F6FB` · `--surface-1 #FFFFFF` · `--surface-2 #F1F4FA` · `--surface-3 #E6EBF5` · `--line rgba(15,23,42,.10)` · `--text-1 #0F172A` · `--text-2 #475569` · `--text-3 #64748B`. Emerald text → `#047857`, Rose text → `#BE123C`, Amber text → `#B45309`.

---

## 4. Elevation, glass tiers, blur budget
| Tier | Name | Fill | Blur (desktop / mobile) | Allowed on |
|---|---|---|---|---|
| E0 | Flat | `--surface-1` solid | 0 | List rows, tables, forms inside body, long content |
| E1 | Slab | glass-fill + rim + bevel | 16 / 8 | Hero cards, KPI cards, group header |
| E2 | Float | glass-fill + rim + bevel + shadow-lg | 28 / 12 | Bottom dock, top bar, sidebar, sheets, modals, popovers, toasts |
| E3 | Refractive (T3 only) | E2 + SVG refraction | 28 | Dock, hero balance card, UPI modal — **max 2 per screen** |

**Blur budget:** ≤ 3 `backdrop-filter` elements visible at once on mobile, ≤ 6 on desktop. **No nested backdrop-filter** (child of a blurred parent is E0 or tinted `--surface-2`).
**Shadows:** `sm 0 1px 2px rgba(0,0,0,.4)` · `md 0 8px 24px rgba(0,0,0,.35)` · `lg 0 24px 48px -12px rgba(0,0,0,.55)` · glow = semantic colour @ .15–.30, `0 0 32px`.
**Z-index:** base 0 · sticky 1100 · dropdown 1200 · scrim 1300 · modal/sheet 1400 · toast 1500 · tooltip 1600.

## 5. Typography (2 families)
Display/headings **Plus Jakarta Sans** (600/700/800). UI/body/numbers **Inter** (400/500/600) with `font-variant-numeric: tabular-nums` on every amount.
| Token | Size/Line | Weight | Use |
|---|---|---|---|
| `display` | 40/44 (mobile 32/38) | 800 | Balance hero |
| `h1` | 28/34 | 700 | Page title |
| `h2` | 22/28 | 700 | Section |
| `h3` | 18/24 | 600 | Card title |
| `body` | 15/22 | 400 | Default |
| `body-strong` | 15/22 | 600 | Row title |
| `small` | 13/18 | 500 | Meta |
| `caption` | 12/16 | 500, +0.02em | Labels, chips |
| `money-xl` | 40/44 | 800 | Hero amount |
| `money-lg` | 24/30 | 700 | Card amount |
| `money-md` | 16/22 | 600 | Row amount |
Inputs are **16px minimum** on mobile (prevents iOS zoom). No text below 12px.

## 6. Spacing, radius, layout
- **4-pt scale:** 4 · 8 · 12 · 16 · 20 · 24 · 32 · 40 · 48 · 64. Nothing off-scale.
- **Radius:** `xs 8` chips-sm · `sm 12` inputs · `md 16` nested cards/rows · `lg 20` · `slab 28` (Bevel) · `pill 9999`. **Inner radius = outer radius − padding** (Merge rule).
- **Breakpoints:** `sm 390` base · `md 768` · `lg 1024` · `xl 1440`. Content max-width 1200.
- **Gutters / page padding:** 16 (mobile) · 24 (md) · 32 (lg+). Card padding 16 (mobile) / 20–24 (desktop). Stack gap between sections 24; between cards 12 (mobile)/16.
- **Mobile shell:** top bar 56 · bottom dock 64 + `env(safe-area-inset-bottom)` · content bottom padding = dock + 24. **Desktop shell:** sidebar 260 (collapsed 72) · top bar 64 · 8:4 grid (12 cols, gap 24).
- **Touch targets:** ≥ 44×44. **One primary action per screen.** Exactly **one** Add (+) jewel in the dock; no FABs.
- **Scrollbar:** `scrollbar-gutter: stable` on the scroll container (prevents shift when sheets open).
- **Names:** "First L." (`shortName`); full email only on profile/settings. "All Members (N)" chip when everyone selected.

## 7. Motion tokens
| Token | Value | Use |
|---|---|---|
| `--dur-instant` | 80ms | Press feedback |
| `--dur-fast` | 150ms | Hover, toggle, chip |
| `--dur-base` | 240ms | Tab indicator, expand |
| `--dur-slow` | 360ms | Sheet/modal, route |
| `--dur-hero` | 600ms | Success/celebration |
| `--ease-standard` | `cubic-bezier(.2,0,0,1)` | Most transitions |
| `--ease-enter` | `cubic-bezier(0,0,0,1)` | Elements entering |
| `--ease-exit` | `cubic-bezier(.3,0,1,1)` | Elements leaving (exit ≈ 70% of enter) |
| `--spring` | stiffness 380, damping 28 | Sheets, jewel, success pop |
Animate only `transform`, `opacity` (and `filter` on ≤ 1 element). **No hover scale/grow effects.** `prefers-reduced-motion`: replace movement with 150ms opacity fades; no confetti, no shake (use a border flash).

### 7.1 Required microinteractions (spec each as a Stitch frame-sequence + CSS/Framer spec)
| ID | Trigger | Sequence | Haptic |
|---|---|---|---|
| M01 Press | Any button/pill | scale .97 → 1, 80ms; glass sheen shifts 8px | light |
| M02 Tab/segment | Tab change | indicator slides (240ms standard); content cross-fades 150ms | selection |
| M03 Sheet | Open/close | rise 360ms spring from 24px, scrim 0→.5; drag-to-dismiss with rubber-band; velocity > 0.5 dismisses | — |
| M04 Amount entry | Typing amount | digits roll (tabular), currency chip stays fixed; per-person share updates with 150ms count | — |
| M05 Split proof | Splits balance | banner morphs amber→emerald, check draws (stroke 360ms) when `sum(net)=0`; if not, banner is rose with exact delta ("₹2.00 left to assign") | success / warning |
| M06 **Payment success** | UPI confirmed | 0ms: spinner ring completes → 120ms: ring fills emerald, check draws (360ms, `--spring`) → 300ms: amount counts to final, glass rim sweeps once (600ms, indigo→emerald) → 700ms: balance chip animates from rose to settled → 1200ms: toast "Settled ₹640 with Sumeet" + Undo(8s). Restrained particle burst (≤ 12 emerald/indigo dots, 600ms) **desktop & mobile, off in reduced-motion** | success |
| M07 **Payment pending** | Awaiting payee confirm | amber ring slow pulse (1.6s), copy "Waiting for Sumeet to confirm", never a dead spinner > 30s without a "Remind" action | — |
| M08 **Payment failed** | UPI error/cancel | rose rim flash 240ms, card shakes 4px × 3 (280ms), icon swaps to `error`, inline reason + primary "Try again" + secondary "Pay another way"; amount & payee stay on screen | error |
| M09 Form error | Validation | field border rose, 4px shake once, message slides 8px; focus moves to first error; announced via `aria-live` | error |
| M10 Skeleton | Loading | shape-matched placeholders (same radius/height as real content) with 1.4s diagonal shimmer; **after 8s** show "Still loading… Retry" — never a blank black screen | — |
| M11 Branded loader | Cold start/route > 400ms | liquid-emerald gem, determinate-looking progress, no jargon (hide SHA/DAG chips in prod) | — |
| M12 Swipe row | Swipe expense | reveals Edit (indigo) / Delete (rose); full-swipe commits with undo toast | medium |
| M13 Pull to refresh | Pull on lists | glass droplet stretches then snaps; "Updated just now" | light |
| M14 Toast | Any result | slide-up 240ms, auto-dismiss 4s (errors 6s, never auto-dismiss if has Undo until 8s), swipe to dismiss | per type |
| M15 Realtime update | Socket event | new row slides in 240ms with 1s emerald left-rail fade; balance chip pulses once | — |
| M16 Debt simplification | "Simplify" tapped | N arrows collapse into M; counter "5 → 2" counts down; "104 transfers saved" chip pops | success |
| M17 Empty-state | No data | one calm illustration (glass shapes), one sentence, one CTA | — |
| M18 Offline | Connection lost | top banner (amber) "You're offline — changes will sync"; queued items show a clock glyph | — |

---

## 8. Components (each must be delivered with ALL variants & states)
**States for every interactive component:** default · hover (desktop) · pressed · focus-visible (2px emerald ring, 2px offset) · disabled (40% opacity, no glow) · loading · error.
| Component | Variants / sizes |
|---|---|
| Button | `primary` (emerald, dark text) · `secondary` (glass) · `ghost` · `danger` (rose) · `success-confirm`; sizes `sm 36 / md 44 / lg 52`; icon-only; full-width; loading |
| Pill/Chip | filter · selectable · status (positive/negative/pending/neutral) · removable · "All Members (N)" |
| Segmented control / Tabs | 2–5 segments; pill indicator; no count suffixes unless value > 0 and meaningful |
| Input | text · amount (hero) · search · textarea · select · date · VPA (UPI ID, validates `name@bank`) · OTP; label, helper, error, prefix/suffix |
| Selection | checkbox · radio · switch · stepper |
| Card/Slab | hero balance · KPI · group · member · friend balance · budget · recurring · report · settings group |
| List rows | expense row (date chip · category icon · title/payer · amount + stance) · settlement row · activity row · member row · transfer row (from → to · amount · Pay) |
| Navigation | mobile dock (4 items + center jewel +) · sidebar · top bar · breadcrumb · "More" sheet (grouped rows, not a 9-tile grid) |
| Overlays | bottom sheet · modal · popover/menu · confirm dialog · toast · banner · tooltip |
| Data | avatar (initials, image, gaming avatar; sizes 24/32/40/56; stack +N) · category icon · progress bar · progress ring · sparkline · area/bar/donut chart (emerald/indigo/rose/amber series, colour-blind safe with patterns) · timeline |
| Money | `Amount` component (sign/colour/label rules §3.3) · `SplitProof` banner · `DebtGraph` · `UpiQr` (high-contrast white card, ≥ 220px, copyable VPA) |
| Feedback | skeleton set · empty state · error state · offline banner · success sheet · payment-status stepper |
| Media | receipt viewer (OCR items) · QR scanner · avatar uploader |

## 9. Accessibility & performance gates
- Contrast ≥ 4.5:1 text, ≥ 3:1 UI. Money state never by colour alone.
- Full keyboard path; focus trap in modals; `Esc` closes; `aria-live` for payment status.
- Honour `prefers-reduced-motion`, `prefers-reduced-transparency`, `prefers-color-scheme`.
- Budgets: LCP < 2.5s on 4G mid-Android; 60fps scroll on lists; INP < 200ms; CLS < 0.05.
- Dev gate before any UI task is "done": `npm run build` clean · Lighthouse a11y ≥ 95 · screenshots at 390/768/1440 attached.

---

## 10. Screen inventory (checklist for Stitch generation)
Legend: **M**=mobile, **D**=desktop. Each row = one spec; count is how many frames to generate (including states). Verify route list against `client/src/app/**/page.tsx` — if the repo has a route not listed here, add it before generating.
| # | Area | Routes / screens | Frames |
|---|---|---|---|
| A | **Foundations** | Colour sheet, type specimen, spacing/radius sheet, glass tiers (T1/T2/T3), icon set, elevation, motion storyboard | 8 |
| B | **Components** | §8, every variant × state (dark + light) | ~40 boards |
| C | **Marketing** | Landing (hero + live simulator, debt-graph demo, voice-add, QR, features, comparison, FAQ, CTA, footer) M+D · Pricing · Compare vs Splitwise · Privacy/Terms | 8 |
| D | **Auth** | Login · Sign up · Forgot/Reset · OAuth callback (loading/error/"wrong origin") · Onboarding (3 steps: profile+avatar, UPI VPA, first group) | 14 |
| E | **Home** | Dashboard M+D · Dashboard empty/loading/error | 8 |
| F | **Groups** | Groups list (+ non-group "Personal" ledger) · Create group · Group detail: Expenses / Balances & Graph / Members / Settings · Invite (link + QR) · Join via QR · Group archived | 22 |
| G | **Expenses** | Expenses list (filters, search, date-grouped) · New expense (M+D) with all 5 split modes (equal, exact, %, shares, adjustment) · Voice/natural-language add · Receipt scan/OCR review · Expense detail (full page M+D) · Edit · Delete confirm · Itemised bill splitter | 30 |
| H | **Settle** | Settlements overview · Simplified debts · Pay via UPI (sheet M / modal D) · QR scan · Payment sequence: initiated → awaiting → confirmed / failed / expired · Payee confirm/reject · Receipt of settlement · Reminder composer | 22 |
| I | **Friends** | Friends hub · Friend detail ledger · Add friend (search / QR / invite) · Requests (in/out) | 10 |
| J | **Insights** | Budgets (list, create, 80%/100% alert states) · Recurring (list, create, edit) · Reports (month/category/person, export) · Currency (multi-currency, converter, loading) · FairScore | 24 |
| K | **Activity** | Activity feed · Notifications centre · Notification settings | 6 |
| L | **Account** | Profile · Edit profile & avatar · UPI/payment methods · Security (sessions, 2FA) · Preferences (theme, currency, language) · Import from Splitwise (upload → map → review → done) · Export data · Delete account | 20 |
| M | **System** | More sheet · Search/⌘K command palette · Global loader · 404 · 500 · Offline · Maintenance · Permission denied · Toast/banner gallery · Confirm dialogs | 16 |
| N | **Motion boards** | M01–M18 as step-by-step frame strips | 18 |
**Total ≈ 250 frames.** Generate in the order A → B → E → F → G → H, review, then the rest.

---

## OPEN_QUESTIONS (agent must ask before assuming)
1. Final brand name: **Owino** or **FairShare**? (Footer says "Owino FairShare Technologies"; headline copy uses both.)
2. Is light theme in scope for v1, or tokens only? (This spec assumes both.)
3. Do marketing claims ("up to 70%", "zero fees", "Penny-Balanced") have legal sign-off? Don't ship unverified fintech claims.
4. Gaming/cartoon avatars: keep (illustration style needs a separate brief) or initials only?
