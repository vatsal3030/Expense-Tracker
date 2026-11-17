# Owino — Stitch Audit, Monochrome Conversion & Next Batches
*17 Nov 2026 · Scope: design only (Stitch). Nothing here should be coded until you approve the screens.*

**Important:** I cannot operate Stitch from this chat. This file gives your agent (the one with StitchMCP) exactly what to run. Order: upload `DESIGN.md` → run Batch R0 → review → continue.

## 1. Decisions applied from your last message
| Your decision | How it is applied |
|---|---|
| Brand = **Owino** | "FairShare" removed from every screen, footer, logo lockup |
| Light theme | **Not designed.** Tokens are semantic roles; a light map exists in DESIGN.md §12 |
| Marketing claims → recommended | Only verifiable claims; no regulator/partner/entity/review/percentage claims (§3) |
| Avatars → recommended + cartoon/gaming/3D pipeline | Launch with initials + 12 original illustrated avatars + upload; pipeline in §7 |
| Black & white instead of green | Monochrome chrome; colour only on money text and status text (§2) |
| Keep the Hub & Settings drawer look | Becomes the universal list/section pattern (DESIGN.md §6) |
| Match real backend features | Only features in DESIGN.md §10 are designed |

## 2. The one judgement call: "pure B&W" vs money colours
Fully colourless money screens force users to read signs and words to tell "you owe" from "you're owed", which is slower and error-prone in a finance app. **Recommendation (applied):** monochrome UI, with muted green/red/amber used *only as text colour and a 6px dot* on amounts and status, always with +/− and a word. White is the only fill. If you want strictly zero colour, change three tokens (`money-credit` → `#F5F5F5`, `money-debt` → `#B4B4BC` with a "−" and down-arrow icon, `status-pending` → `#B4B4BC` with clock icon). Say the word and I'll supply that variant.

## 3. Audit of the exported screens (34 PNGs across 3 zips)
| # | Finding (seen in the exports) | Severity | Fix |
|---|---|---|---|
| 1 | **Unverifiable regulatory/partner claims** on auth/onboarding and landing: "Registered under Reserve Bank of India FinTech Sandbox", "NPCI Live Gateway", "NPCI Approved Rail", "NPCI 256-bit Rail", "Owino Technologies Ltd" | **Critical** (legal/trust) | Delete everywhere. Use fixed disclaimer (DESIGN.md §9) |
| 2 | Jargon: "Access Ledger", "Master Ledger Key", "Cryptographic Guarantee", "Protocol Audit Status", "SHA-256 verified", "DAG Active", "Min-Cut", "Zero-discrepancy" | High | Plain words: Sign in, Password, "Verified", "Fewer payments" |
| 3 | "Slash 70% of transactions" and fixed "72% fewer transfers" shown as facts | High | Show the group's real number: "5 payments → 2" |
| 4 | **FairScore** (842/900) still shown in Hub and budgets | High | Hidden for launch; remove card and Hub row |
| 5 | Green remains in CTAs and chips (e.g. "Settle your share" is a green fill), red fills on debt chips, indigo/amber/emerald icon tiles in the Hub | High | White fill CTA; money = text colour only; mono icon tiles |
| 6 | **Navigation inconsistent:** docks vary (Home/Expenses/Groups/Profile; …/Settings; …/Settlements; …/Friends); headers vary | High | One dock: Home · Groups · (+) · Spending · Hub (§4) |
| 7 | **The core new features were never designed:** Home shows Net Standing only — no True Spend, Safe-to-Spend, Daily Pulse, nightly verdict, statement import, leak finder, income/fixed-bills setup, delete account | High | Batch N1/N2 below |
| 8 | Hub/Settings rows advertise things that don't exist ("PRO", "Live mid-market conversion", "Instant NPCI vPA clearance") | Medium | Real rows only (§4.3) |
| 9 | Micro-text 9–11px on dense desktop screens (settings, budgets, activity) | Medium | Min 12px; fewer cards per screen |
| 10 | "Save Expense" button renders in a serif font (button not inheriting font) | Medium | Explicit font on buttons/inputs |
| 11 | Desktop pages are dense dashboards of 8–12 cards with no clear hierarchy | Medium | 8:4 grid, ≤5 blocks above the fold, one primary action |
| 12 | 34 PNGs include superseded versions (3 dashboards, 2 UPI modals, 2 group details, 3 add-expense) | Low | Keep list in §5; archive the rest |
| 13 | Auth uses invented terms and a "Secure client terminal" framing | Low | Standard sign-in/sign-up/forgot patterns |

## 4. Canonical information architecture
### 4.1 Navigation
- **Mobile dock:** Home · Groups · **+** · Spending · Hub. **Desktop sidebar:** Home · Groups · Spending · Settlements · Friends · Activity · Budgets · Reports · Settings.
- **Groups** has a segmented control: *Groups | Friends* (Friends moves out of the dock).
- **Spending** (new tab) = personal money: *This month* (True Spend), *Budgets*, *Timeline* (all expenses), *Insights* (leaks, subscriptions), *Import*.
- **Settlements** reachable from Home card, Group detail, Friend detail and Hub.

### 4.2 Home layout (mobile, top→bottom; same order on desktop left column)
1. Top bar. 2. **Daily Pulse card** (Safe-to-Spend today ₹1,240, white progress bar, "₹890 left", tone-aware line). 3. **True Spend card** ("₹18,400 this month · ₹26,900 left your account · ₹8,500 owed back"). 4. **Net standing** with *Settle up* (glass, not white). 5. Active groups carousel. 6. Recent expenses (date-grouped E0 rows). The only white-filled action on Home is the dock **+**.

### 4.3 Hub contents (real features only)
*Profile card* → **Money:** Settlements (pending chip) · Budgets (₹12,450 / ₹30,000) · Recurring (3) · Reports & export · Import statement. **People & activity:** Friends (12) · Activity · Notifications. **Daily Pulse:** Morning & night times · Tone (Gentle/Straight/Roast) · Income & fixed bills. **Account:** Profile & UPI ID · Security & sessions · Preferences · Privacy & data (export / delete). *Log out* outline pill.

## 5. Screen disposition (from the exports)
| Keep & convert to mono | Rework heavily | Archive |
|---|---|---|
| Hub drawer (reference), Group ledger (mobile), Add expense (mobile, ergonomic version), Expense detail (mobile & desktop), UPI sheet/modal, Friends hub, Command palette, Loader, Landing | Dashboard (mobile+desktop: add Pulse/True Spend), Group detail desktop, Budgets (rebuild in Hub pattern, drop FairScore), Activity (drop crypto language), Settings/migration wizard, Onboarding/Auth, Motion boards | Older dashboards (b1 ×3), older UPI modal, older group details, duplicate add-expense versions |

## 6. Batches (run in order, review between)
**Batch R0 — foundations (gate 1).** Upload DESIGN.md (`update_design_system` / `upload_design_md`). Generate: (1) Foundations board (colours, type, spacing, glass tiers, icons); (2) Component board (all states). *Approve before anything else.*
**Batch R1 — core re-skin (gate 2), mobile+desktop pairs:** Hub, Home (with Pulse + True Spend), Groups (+Friends tab), Group detail, Add expense, Expense detail, Settle/UPI (+ success/pending/failed), Activity.
**Batch N1 — the new product (gate 3):** Daily Pulse set (morning brief, live meter states, nightly verdict ×3 tones, share card, push permission primer), Safe-to-Spend setup (income → fixed bills → tone → times), Spending tab (this month, timeline, insights), Budgets, Import (choose app → upload → review queue → done), Leak finder & subscriptions.
**Batch N2 — account & trust:** Auth (sign in/up/forgot), 3-step onboarding, Settings, Privacy & data (export/delete with debt-check state), Splitwise import wizard, Privacy/Terms pages, Landing (honest copy), avatar picker, empty/error/offline/loading states, ⌘K palette.
**Batch N3 — motion (gate 4):** M01–M18 storyboards in mono (payment success = white ring + check + one rim sweep).

## 7. Avatar & 3D asset pipeline (recommended)
| Stage | Launch (now) | Later |
|---|---|---|
| Content | Initials + **12 original illustrated avatars** (cartoon/gaming-style, no licensed characters/IP) + photo upload | Seasonal packs; unlockables for streaks |
| Creation | Commission an illustrator, or generate with a tool whose licence allows commercial use, then have a human clean up; **record the licence for every asset** | 3D: model in Blender/Spline → render **static** 512px poses |
| Format | SVG/WebP ≤ 15 KB each at 128/256/512; one sprite per avatar; `avatarId` stored on user | AVIF + light Lottie for 2–3 celebratory states |
| Delivery | Bundled/CDN, immutable cache; never real-time 3D on lists | Real-time 3D (three.js/Spline) only on hero/loader, lazy-loaded, off in reduced-motion/low-end |
| Style rule | Monochrome-friendly (clay/chrome look) with the muted identity ring colour | Same |
Rule: no avatar ever carries money-state colour.

## 8. Paste-ready prompts
### 8.1 Master template (use for every screen)
```
Use design system "Owino Mono" (DESIGN.md) exactly. Monochrome dark only. White is the only fill; no green/indigo/blue accents.
Money colour is text-only (credit/debt/pending) with +/− sign and a word. No claims, regulator names, ratings or company details.
Plain language: no "ledger/cryptographic/DAG/rail/gateway/protocol".
SCREEN: <name> | ROUTE: <route> | DEVICE: <mobile 390 | desktop 1440>
GOAL: <one sentence>   PRIMARY ACTION: <one>
SHELL: mobile = top bar + dock (Home · Groups · + · Spending · Hub) | desktop = sidebar (Home · Groups · Spending · Settlements · Friends · Activity · Budgets · Reports · Settings)
LAYOUT (top→bottom): <sections>   PATTERN: Hub rows/sections where list-like
DATA: <concrete Indian-context rows, "First L." names, ₹ en-IN>
STATE: <default|loading|empty|error|success|offline>
DO NOT: add sections, features outside DESIGN.md §10, text <12px, a second primary button, FAB, emoji in UI chrome.
```
### 8.2 Hub (conversion of your reference)
```
SCREEN: Hub | mobile 390. Keep the reference layout: sheet with drag handle, title "Hub", close button; profile card; sections MONEY, PEOPLE & ACTIVITY, DAILY PULSE, ACCOUNT as in plan §4.3; Log out outline pill. Icon tiles are monochrome. Pending chip is amber text only. Remove PRO badge, FairScore, FX rates.
```
### 8.3 Home (mobile)
```
SCREEN: Home | mobile 390. Order: top bar; Daily Pulse card ("Safe to spend today" ₹1,240, white bar 28% used, "₹890 left · rolls over tomorrow", line "Steady day."); True Spend card ("This month ₹18,400", rows: "Left your account ₹26,900", "Owed back to you +₹8,500"); Net standing "+₹4,250" with glass "Settle up"; Active groups (the bhikharis −₹640 you owe, Goa Trip +₹2,700 you're owed); Recent expenses (3 rows). No extra primary button.
```
### 8.4 Nightly verdict (3 tones as 3 frames)
```
SCREEN: Nightly Verdict | mobile sheet. Header "Today". Big "₹890 of ₹1,240". White bar. Top category "Food · ₹520". Line by tone — Gentle: "Nice pace. ₹350 rolls into tomorrow." Straight: "Under by ₹350. Month on track." Roast: "A responsible adult? Suspicious." Buttons: "Anything missed? Add" (glass), "Share" (glass), close. No colour except the amount signs.
```
### 8.5 Statement import review queue
```
SCREEN: Import review | mobile. Header "Review 24 payments". Info row "3 look like duplicates" with a Skip action. Rows (E0): Swiggy ₹512 → Food; Blinkit ₹640 → Groceries; sumeet@okaxis ₹640 → "Friend payment?" with chips [Settlement][Shared][Personal]. Footer sticky white button "Confirm 21". States: parsing, 0 found, unsupported file.
```
### 8.6 Safe-to-Spend setup (3 steps)
```
SCREEN: Daily budget setup | mobile, 3 steps with progress. 1 Income (₹ field, "Only you see this"). 2 Fixed bills (Rent 22,000 on 1st; Wi-Fi 799 on 5th; add row). 3 Tone + times (Gentle/Straight/Roast chips with one-line previews; Morning 8:30, Night 9:30). End: "Your daily budget: ₹1,240" white button "Start".
```
### 8.7 Account deletion
```
SCREEN: Delete account | mobile sheet. Lists what is erased (profile, budgets, bills, rules, notifications, memberships). Blocked state: "You still owe ₹640 to Sumeet T. Settle first." Normal state: type DELETE to enable an outline destructive button. No red fill.
```

## 9. Acceptance checklist (run on every returned screen)
- [ ] No colour except money/status text and avatar rings. White-only fills.
- [ ] Same dock/sidebar/top bar as §4.1.
- [ ] List sections use the Hub pattern.
- [ ] No text under 12px; amounts tabular, en-IN.
- [ ] No banned words, claims or invented entities.
- [ ] Only DESIGN.md §10 features; one primary action; one + only.
- [ ] Buttons/inputs use Inter/Jakarta (no serif fallback).
- [ ] States present (loading, empty, error) for list screens.

## 10. Questions for you
1. Accept the "colour only on money text" rule, or strict zero-colour variant?
2. Approve the new dock (Home · Groups · + · Spending · Hub) and moving Friends under Groups?
3. Spending as a dedicated tab (my recommendation) — or fold it into Home?
4. Source for avatars: commission, licensed pack, or tool-generated?
