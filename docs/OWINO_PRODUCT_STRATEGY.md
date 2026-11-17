# Owino / FairShare — Product Strategy, Feature Roadmap & System Alignment
*Date: 17 Nov 2026 · Status: draft for founder decision · Not a replacement for the PRD — this is the "why / what next" layer above it.*

> **Note on sources:** the reel could not be opened directly; the transcript you supplied is now analysed in **§12 (Reel-informed update)**, which refines §3, §5 and §11.

---

## 1. The idea in one paragraph
Splitting bills and tracking personal spending are **the same problem seen from two sides**: when you pay ₹3,000 for a group dinner, your *real* spend is ₹750 and you are *owed* ₹2,250. Every UPI app shows ₹3,000 gone. No mainstream app shows the true number. **Owino can: "Know what you *really* spent, split it fairly, settle it instantly."**

### Proposed positioning
- **Tagline candidates:** "Your real spending, after friends." · "Split it. Settle it. Know where it went."
- **Primary user (v1):** Indian 20–32 yr-old, pays mostly via UPI, shares costs with roommates/friends/colleagues, has no budgeting habit.
- **Two jobs, one ledger:**
  1. **Shared money** (groups, friends, settlements) — *the hook, already built.*
  2. **Personal money awareness** (budget, true spend, safe-to-spend) — *the habit, mostly not built.*

## 2. Honest status: where the project actually is
| Area | State | Evidence |
|---|---|---|
| Split engine (5 modes), groups, friends, settlements, UPI QR/deep links, Splitwise import, debt simplification | **Built** | PRD §4, README |
| Personal-spend capture (the reel's problem) | **Missing** — budgets only see expenses someone *typed in* | PRD Module 6 |
| UI | In redesign; Stitch has a first batch, rest pending | prior sessions |
| Public-launch readiness (legal, privacy, support, monitoring) | **Not done** | see §8 |

### Strategic risk: two-front war
You are building (a) a Splitwise alternative (crowded, but incumbents are hated), and (b) a personal finance tracker (huge demand, hard data-access problem). **Do (a)'s polish + (b)'s minimum viable habit loop; defer everything else.**

## 3. The wedge: "True Spend"
`True spend = money out − money others owe me (for things I fronted) + my share of what others fronted`
- Dashboard shows **"You spent ₹18,400 this month (₹26,900 left your account; ₹8,500 is owed back to you)."**
- Budgets run on **true spend**, not raw outflow — this is what Splitwise/Walnut-style trackers don't do well and what makes Owino defensible.
- Requires every personal expense to carry: `amount, category, date, source (manual/statement/sms/aa), isShared`.

## 4. The hard problem: how does spending data get in?
In the UPI era the app can't just "see" payments. Options, honestly assessed:
| # | Method | Automation | Effort | Trust/Privacy | Platform | Verdict |
|---|---|---|---|---|---|---|
| 1 | **Quick-add** (⌘K, natural language "chai 40", voice, home-screen shortcut/widget, PWA share target) | Low | **Done** (parser exists) | Best | All | **Ship now; make it 3-second fast** |
| 2 | **Statement import** (PhonePe/GPay/bank PDF/CSV → parse → categorise → user reviews) | Medium (monthly/weekly) | Medium | Good (user-initiated, can parse on device) | All | **Build next — realistic automation without any licence** |
| 3 | **Android SMS/notification parsing** | High | Medium–High | Sensitive; Google Play restricts SMS permissions for non-default apps — **verify current policy before investing** | Android only | Later, optional, opt-in, on-device only |
| 4 | **Account Aggregator (AA)** — RBI consent framework; personal-finance apps are a stated use case | High, accurate | High | Strong consent model, but you'd need to qualify as/partner with an eligible FIU via an AA/TSP (Setu, Finvu, Onemoney, etc.); cost & eligibility must be confirmed with them | All | Phase 3+ and likely the **paid tier** |
| 5 | Gmail bank-alert parsing | High | High (Google sensitive-scope verification) | Poor optics | All | Skip |
| 6 | Capture from Owino's own UPI settle flow | n/a | Low | Best | All | Do — settlements auto-create ledger entries |

**Recommendation:** 1 + 2 + 6 for v1. Add 3 only if users ask. Treat 4 as the monetisable upgrade.
**Important limitation:** a UPI deep link cannot tell Owino the payment *succeeded*. That is why two-party confirmation (payee confirms) exists — keep it. Don't market "auto-reconciliation" until you have a licensed data source.

## 5. Feature map (what to build, in order)
### NOW — "Make the core trustworthy & launchable" (4–6 weeks)
1. Finish UI/Stitch → code for the 12 highest-traffic screens only (dashboard, groups, group detail, add expense, expense detail, settle/UPI, friends, budgets, onboarding, login, landing, more-menu).
2. **Quick-add everywhere** (⌘K, FAB-free dock jewel, PWA shortcut, share target).
3. **Personal expenses** (not tied to a group) as a first-class entry; `isShared` flag; **True Spend** on dashboard.
4. **Budgets v2:** monthly total + per-category, **"safe to spend today ₹X"**, month-end projection, 80/100% alerts (push/WhatsApp-free, in-app + email).
5. Settlement → auto-create ledger entry; undo window; clear pending/confirmed/failed states.
6. Launch hygiene (§8).

### NEXT — "Make it a habit" (6–10 weeks)
7. **Statement import** (PDF/CSV) with merchant→category learning ("Swiggy ⇒ Food" remembered forever) and a review queue.
8. Weekly digest (email/push): top categories, biggest surprise, budget status, who owes you.
9. **Subscription & recurring detector**; recurring expenses already exist — connect them.
10. "Leak finder": small frequent spends summed ("12 chai/coffee = ₹1,840").
11. Reminders: WhatsApp share (already planned), nudge flow that is polite, not spammy.
12. Month-in-review shareable card (organic growth, no personal data by default).

### LATER — "Differentiate & monetise"
13. Android on-device SMS parsing (opt-in).
14. Account Aggregator integration (Pro).
15. Household/couple shared budgets; exports (CSV/PDF/tax-friendly); receipt OCR improvements.
16. Native/PWA wrappers (TWA for Play Store) once retention is proven.

### CUT / DEFER (reduce scope, not ambition)
| Item | Why defer |
|---|---|
| Kubernetes / microservices (PRD §10 Phase 4) | A solo-run monolith on one small host is cheaper and safer until real load. Premature infra = money you said you don't have. |
| "NPCI direct auto-reconciliation webhooks" | Not available to a non-PSP app; remove from roadmap or reword as AA-based. |
| FairScore™ public trust score | Rating friends' reliability creates social friction and DPDP/consent risk. If kept: private, self-only, opt-in. |
| Multi-currency FX mid-market netting | Niche for v1 users (INR). Keep basic conversion only. |
| Gaming/cartoon avatars | Nice but off-wedge; ship initials + upload. |
| "Cryptographic/SHA-256" front-end badges | Jargon users don't care about; keep the audit log, hide the jargon. |

## 6. Monetisation (keeps your "no ads, no paywalled math" promise)
**Principle:** Free forever = splitting, settling, debt simplification, basic budgets, manual + statement import. **Paid = automation & convenience**, never core math.
| Tier | Content | Price (hypothesis to test, ₹) |
|---|---|---|
| Free | Everything in NOW + statement import (limited history) | 0 |
| **Plus** | Unlimited history, auto-categorisation rules, weekly insights, exports, household budgets, priority support | ~₹49/mo or ~₹399–499/yr |
| **Pro (later)** | AA auto-sync, Android SMS sync, advanced forecasting | ~₹99/mo or ~₹799–999/yr |
| Support | Optional "buy me a chai" / sponsor | voluntary |
**Break-even sketch (assumptions, not facts):** infra + tools ≈ ₹6,000/month; net revenue per paying user ≈ ₹35 after gateway fees ⇒ ~170 paying users. At 3–5% free→paid, you need roughly **3,500–5,500 monthly active users**. Replace the inputs with your real bill.
**Cost controls:** free tiers (Supabase, Vercel/Render) → one small VPS; cache; image compression; OCR on demand only; no per-message WhatsApp APIs (use share links).

## 7. Metrics that tell you it's working
- **Activation:** % new users who add ≥ 3 expenses *and* set a budget in 7 days (target ≥ 30%).
- **Habit:** weekly active ÷ monthly active (target ≥ 40%); D7 / D30 retention.
- **Core value:** expenses logged per active user per week; % of active users with a budget; **"surprise" insights opened**.
- **Network:** invites per group; groups with ≥ 3 active members.
- **Trust:** settlement confirmation rate; time-to-confirm; support tickets per 100 users.

## 8. Public-launch readiness (money app = trust app)
| Area | Must-have before public |
|---|---|
| **Claims** | The landing page lists a company ("Owino FairShare Technologies Pvt. Ltd.", Koramangala address), "Customer Reviews 4.9★", an "Algorithmic Research Paper", "Real-World Case Studies" and "up to 70%" savings. **If any of these don't exist, remove them** — fabricated claims on a finance product are a legal and trust liability (consumer-protection/ASCI). |
| **Algorithm wording** | Minimum-transfer settlement is NP-hard; the greedy method is a *good heuristic* (≤ n−1 transfers), not "provably minimal". It's a net-balance reduction, not a "DAG". Say "fewer payments", show real numbers per group instead of "70%". |
| **Legal** | Privacy Policy aligned to India's DPDP Act, Terms, data export & delete-account, grievance contact. Decide entity (sole proprietor vs Pvt Ltd) before taking money. |
| **Payments disclaimer** | "Owino does not move money. Payments happen in your UPI app; Owino records them." Never imply bank/RBI affiliation. |
| **Security** | Supabase RLS on every table, IDOR tests on all `/:id` routes, rate limits, secrets rotation, dependency audit, backups with a tested restore, 2FA option. |
| **Reliability** | Error monitoring (Sentry), uptime check, DB backups, staging env, feature flags. |
| **Product** | Onboarding (3 steps), all empty/error/offline states, PWA install, in-app feedback, status page/email support. |
| **Brand** | Pick **one** name (Owino *or* FairShare) — README says FairShare, PRD says Owino, footer says both. |

## 9. Alignment fixes for existing docs
| Doc | Fix |
|---|---|
| PRD §1.2 / §3 | Reword "provably fair/DAG/70–80%" per §8; add Module 10 **"Personal Spending & True Spend"** (this is the missing feature). |
| PRD §7 | Obsidian base listed as `#05070B`; design system uses `#070A12`. Use `OWINO_DESIGN_SYSTEM.md` tokens. |
| PRD §5/§10 | Dual-mode "microservices/Redis L2/K8s" vs README monolith — document the **actual** deployed architecture; move K8s to "Later". |
| PRD §10 | Roadmap marks "Stitch 5-batch (20+ screens)" done; the exported zip contained 5 screens. Re-baseline after the new design batches. |
| README | Update links (PRD/doc paths), rename consistently, list real stack (Next version, MUI vs custom Glassy tokens), remove PWA/"production-ready" claims until true. |
| PRD §9 | Sitemap omits `/reports`, `/recurring`, `/notifications`, `/onboarding` sub-steps, `/settings/import` — reconcile against `client/src/app`. |

## 10. Next 30 days (concrete)
| Week | Outcome |
|---|---|
| 1 | Decide name + scope (§11). Remove unverifiable claims. Add Module 10 to PRD. Finish Stitch Batch 1–2 review. |
| 2 | Build personal expenses + True Spend + budgets v2 backend/API; port tokens + primitives to code. |
| 3 | Ship dashboard, add-expense, group, settle screens on new UI; payment success/failure states. |
| 4 | Private beta with 15–20 real users (roommates, office group); weekly interviews; fix top 10 issues; privacy/terms live. |
| 5+ | Statement import; decide on monetisation timing from beta data. |

## 11. Decisions I need from you
1. **Name:** Owino or FairShare?
2. **Wedge:** is "True Spend" (personal + shared in one ledger) the headline, or do you want to stay "Splitwise alternative" for v1?
3. **Platform for launch:** PWA only, or Android app (TWA) at launch?
4. **Entity & timing of monetisation:** free beta for how long?
5. **Who is user #1?** (You + roommates? College? Office?) — gives a real test group.
6. **What did the reel say specifically?** Any feature it pushed that you want copied?


---

## 12. Reel-informed update (from the transcript)

### 12.1 What the reel actually asks for
| # | Reel's ask | Product feature |
|---|---|---|
| 1 | "₹1 lakh/month = ₹3,333/day" | **Daily budget** derived from income |
| 2 | Morning message: "Your daily budget is ₹3,333" | **Morning Brief** notification |
| 3 | Running subtraction through the day (coffee −250, Blinkit −600…) | **Live Daily Meter** |
| 4 | Night message: "budget ₹3,333, you spent ₹4,200" | **Nightly Verdict** (the viral hook) |
| 5 | "Connects to bank accounts, tracks automatically" | **Auto-capture** (see §4 — the hard part) |
| 6 | "Food, shopping, subscriptions, random UPI" in one dashboard | **Category dashboard + merchant intelligence** |
| 7 | "Would you use an app that tells you how badly you behaved?" | **Tone setting** (gentle ↔ roast) |
The audience signal is strong: relatable pain, a clear emotional hook, and an explicit "someone build this". It validates demand; it does not validate that people will *keep logging* — that is the real risk.

### 12.2 One correction that makes the product honest
"Income ÷ 30" (₹3,333) is a fun number but **misleading**: rent, EMIs, SIPs and bills are already committed. Use two numbers:
| Mode | Formula | Use |
|---|---|---|
| **Daily Income** (viral framing) | `monthly income ÷ days in month` | Shareable, playful, shown as "your earning rate" |
| **Safe-to-Spend** (the truth) | `(income − fixed bills − savings goal − already spent) ÷ days left` | The number the meter, alerts and verdicts use |
Month-end forecast: "At this pace you'll overshoot by ₹9,400." Carry-over: an under-spend day rolls into tomorrow (capped), an overspend reduces it gradually, so one bad day doesn't ruin the month.

### 12.3 The "Daily Pulse" loop (new core of the product)
| Moment | Content | Rule |
|---|---|---|
| **Morning (user-set time)** | "Good morning. Safe-to-spend today: ₹1,240. Rent due in 3 days." | One number + one heads-up |
| **During day** | Live meter; optional nudge at 50% / 80% / 100% | Max 2 nudges/day, user-configurable |
| **Night (~9–10 pm)** | Verdict: spent vs budget, top category, biggest surprise, one-tap "anything missed?" | Tone selectable: **Gentle · Straight · Roast** |
| **Weekly** | Best/worst day, leak finder, streak, true spend incl. friends' shares | Shareable card |
| **Month-end** | Review + next month plan | Auto-suggested budgets from real data |
Guardrails: default tone **Gentle**; roasts are opt-in, never shame for essentials (medical, rent), pause button ("tough month"), and no guilt-driven upsells. This is a wellbeing and trust issue as much as a UX one.
Shareable "verdict card" hides amounts by default (shows %, category emoji, streak) — organic growth without privacy leakage.

### 12.4 Making auto-capture real (updates §4)
The reel wants "connect your bank". Honest paths, in the order I'd test them:
1. **Concierge MVP (weeks 1–3, zero new tech):** manual quick-add + Daily Pulse + nightly "anything missed?" check-in. Tests whether the *loop* sticks before you pay for data.
2. **Statement/UPI-history import** (weekly 1-tap): covers the reel's categories without any licence.
3. **Android notification/SMS capture, on-device, opt-in:** closest to "automatic" for most Indian users; **iOS cannot do this**, and Google Play policies on SMS/notification access must be re-checked before building.
4. **Account Aggregator:** the legitimate "connect bank" experience; needs an eligible FIU/partner route and costs money, so make it the **Pro tier** once retention is proven.
Merchant intelligence needed from day one: map payees (Blinkit, Zepto, Swiggy, Amazon, coffee shops, VPAs) to categories, learn corrections per user, flag **subscriptions** and **recurring** payments, group "random UPI" (unknown P2P) into a review queue instead of guessing.

### 12.5 How this changes the roadmap
| Old plan (§5) | New plan |
|---|---|
| NOW: personal expenses + True Spend + budgets v2 | NOW: **income & fixed-bills setup → Safe-to-Spend → Morning Brief + Live Meter + Nightly Verdict** (on top of quick-add) |
| NEXT: statement import | NEXT: statement import + merchant/category learning + subscription detector + weekly card |
| LATER: SMS, AA | LATER: Android capture, AA (Pro) |
| Splitting = headline | Splitting = **the differentiator inside the daily loop** ("₹3,000 dinner → your true spend ₹750") |
**Positioning options:** (a) "Know where your salary goes — and split what isn't yours." (b) "Your daily money coach that understands friends' bills." Splitwise-clone messaging should become secondary.
**Cuts that matter more now:** FairScore, FX netting, avatars, K8s — all still deferred; they don't serve the loop.

### 12.6 Technical notes
- **Push:** web push works on Android PWAs; on iOS only after "Add to Home Screen" — so launch Android-first or ship a wrapper; add email + WhatsApp-share fallbacks.
- **Scheduling:** per-user time-zone/time job queue (e.g. cron + worker); idempotent notifications; quiet hours.
- **Data model additions:** `Income`, `FixedBill`, `SavingsGoal`, `DailyBudgetSnapshot`, `Transaction(source, merchantId, categoryId, isShared, confidence)`, `MerchantRule(userId, pattern, categoryId)`, `NotificationPref(tone, times, nudges)`.
- **Privacy (DPDP):** explicit consent per data source, on-device parsing where possible, easy disconnect + delete, no selling data, no ads.

### 12.7 Validation before heavy building
Run a 2–3 week pilot with 15–25 people: manual quick-add + scheduled morning/night messages (even semi-manually). Success = ≥ 40% still logging on day 14, ≥ 60% open the nightly verdict, and ≥ 5 people unprompted share it. If they won't log manually, bank sync is the product; if they will, you can ship now and add sync later.

### 12.8 Updated decisions for you
1. Headline: **Daily money coach (with splitting)** or **Splitwise alternative (with budgeting)**?
2. Default tone: Gentle, with Roast as opt-in — agree?
3. Android-first launch (best for auto-capture and push) — acceptable?
4. Will you run the 2–3 week concierge pilot before building statement import?
5. Income input: ask for it in onboarding (sensitive) or let users set a spending target instead?
