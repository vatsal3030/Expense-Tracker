# Owino Public Landing Page (`/`): Architecture, Tokens, Motion & Truth Map

This document describes the public landing page implementation at `/` (`client/src/app/page.tsx` and `client/src/components/landing/*`). All app, auth, legal, and backend routes remain isolated from landing-page styling via the `.owino-landing` CSS scope.

---

## 1. File Architecture & Lazy-Loading Strategy

| File | Role | Rendering / Loading Mode |
| :--- | :--- | :--- |
| `client/src/app/page.tsx` | Page shell & 5-chapter product walkthrough ordering | Server Component; imports `OAuthHashRedirect`, `LandingHeader`, `HeroSection`, and `StoryRail` statically, and splits interactive story sections (`01`–`05`) + calculator/switching/trust/FAQ/footer + `StickyMobileCta` via `next/dynamic` |
| `client/src/components/landing/landing.css` | Scoped Graphite & Deep Emerald tokens, self-hosted `@font-face`, serrated paper teeth, sticky rail & header glass, `44px` tap helper, reduced motion | Imported only by `client/src/app/page.tsx` |
| `client/src/components/landing/OAuthHashRedirect.tsx` | Preserves EC2 canonical `sslip.io` redirect and legacy root OAuth `#access_token` / `type=recovery` handling | Client component; dynamically imports `@/lib/supabase` only when an OAuth hash is present |
| `client/src/components/landing/LandingHeader.tsx` | Sticky header (`Owino` SVG receipt mark, anchor links `#story-group`, `#calculator`, `#questions`, auth-aware actions) | Server Component shell delegating auth CTA to `LandingAuthCta` |
| `client/src/components/landing/LandingAuthCta.tsx` | Auth-aware CTA (`Open dashboard` -> `/dashboard` when signed in via `useAuth()`, `Start splitting free` -> `/auth/signup` + `Sign in` -> `/auth/login` when signed out) | Minimal `'use client'` island reused in header, hero, and footer |
| `client/src/components/landing/TornReceipt.tsx` | Reusable paper receipt container (`#F3F7F2` / `#171A1C`) using `.owino-torn-top` and `.owino-torn-bottom` | Server-compatible shared visual primitive |
| `client/src/components/landing/HeroSection.tsx` | Hero (`Trip over. Know who owes whom.`) with the live Goa example phone summary (`₹+7,500`, `₹12,000 paid`, `₹4,500 real spend`, 3 incoming payments) | Server Component — initial H1, copy, and preview render immediately in SSR HTML |
| `client/src/components/landing/StoryRail.tsx` | Sticky 5-chapter progress rail (`01 Log`, `02 Group`, `03 Real Spend`, `04 Settle`, `05 Plan & Export`) backed by `IntersectionObserver` | Dynamic/interactive client rail |
| `client/src/components/landing/OneLineAddSection.tsx` | Chapter `01 Log` (`Type one line, or scan the bill.`, anchor `#story-capture`): interactive parser + scanned-item preview | Dynamic client bundle |
| `client/src/components/landing/AppPreviewSection.tsx` | Chapter `02 Group` (`What it looks like inside the app`, anchor `#story-group`): inside-the-app mobile preview for Aarav's Goa trip | Server/dynamic section |
| `client/src/components/landing/RealSpendSection.tsx` | Chapter `03 Real Spend` (anchor `#story-real-spend`): proportional split bar comparing paid upfront vs personal `₹4,500` trip share (`Aarav`, `Diya`, `Kabir`, `Neha` switcher) | Dynamic client bundle |
| `client/src/components/landing/SettleSection.tsx` | Chapter `04 Settle` (`Scan, pay, confirm.`, anchor `#story-settle`): non-payable demo QR (`OWINO-EXAMPLE-NON-PAYABLE-GOA-TRIP`) + 2-step UPI confirm `"Settled"` paper receipt flow | Dynamic client bundle; `IntersectionObserver` defers `import('qrcode')` until near viewport |
| `client/src/components/landing/BudgetAndReportsSection.tsx` | Chapter `05 Plan & Export` (`Stay on budget, export real statements.`, anchor `#story-plan-export`): category cap meters + Goa Trip `A4 PDF`, formula-safe `CSV`, and `owino.ledger.v1` `JSON` preview card | Dynamic client bundle |
| `client/src/components/landing/SplitCalculatorSection.tsx` | Interactive calculator (`Try it yourself.`, anchor `#calculator`): equal split (2–8 friends) conserving paise to the exact total | Dynamic client bundle |
| `client/src/components/landing/SwitchingSection.tsx` | `Switching from Splitwise?`: 3-step CSV migration guide linking to `/settings/migration/splitwise` | Server Component (`0` client hydration JS) |
| `client/src/components/landing/TrustSection.tsx` | `Your data, plain and simple.`: plain explanation of collected data, purpose, CSV/JSON export, and deletion | Server Component (`0` client hydration JS) |
| `client/src/components/landing/FaqSection.tsx` | `Questions` (anchor `#questions`): keyboard-accessible (`aria-expanded`) answers | Dynamic client bundle |
| `client/src/components/landing/ClosingFooter.tsx` | Closing CTA (`Sort the group bill in seconds.`) + `Privacy`, `Terms`, `FAQ`, `Support` (`mailto:vatsalvadgama06@gmail.com`) with bottom clearance (`pb-24 md:pb-10`) | Server Component shell delegating primary CTA to `LandingAuthCta` |
| `client/src/components/landing/StickyMobileCta.tsx` | Mobile-only bottom sheet CTA appearing after `#hero-section` scrolls past, padded with `env(safe-area-inset-bottom)` | Dynamic client bundle (`IntersectionObserver` on `#hero-section`) |

---

## 2. Page Order & Unified Example ("One trip, sorted")

Every financial example connects to one illustrative Goa trip (`₹18,000`, 4 friends, `₹4,500` each), explicitly labeled as an example in every visual block:
1. **Hero:** Villa `₹12,000` (Aarav), Scooters `₹2,400` (Diya), Dinner `₹3,600` (Kabir), Neha `₹0` -> 3 net transfers to Aarav (Neha `₹4,500`, Diya `₹2,100`, Kabir `₹900`), leaving `+₹7,500` owed back to Aarav.
2. **Chapter 01 — Log (`#story-capture`):** Interactive quick-line input + receipt scan item preview with category and group tags.
3. **Chapter 02 — Group (`#story-group`):** Mobile ledger frame showing Aarav's net balance, outgoing transfers, and itemized group bills (`What it looks like inside the app`).
4. **Chapter 03 — Real Spend (`#story-real-spend`):** Proportional split bar comparing paid upfront vs personal `₹4,500` trip share (`Aarav`, `Diya`, `Kabir`, `Neha` switcher).
5. **Chapter 04 — Settle (`#story-settle`):** Non-payable QR (`OWINO-EXAMPLE-NON-PAYABLE-GOA-TRIP` — deliberately invalid as a `upi://pay` URI), explicit non-custodial disclosure, `1. Mark paid via UPI`, and `2. Confirm ₹4,500 received` -> `"Settled"` paper receipt.
6. **Chapter 05 — Plan & Export (`#story-plan-export`):** Category budget caps (`Food & Dining 75%`, `Trips & Stay 80%`) paired with an A4 PDF statement mockup and `A4 PDF | Formula-Safe CSV | v1 JSON Backup` badges.
7. **Try it yourself (`#calculator`):** Equal split across 2–8 friends (`computeEqualShares`), converting to whole paise (`Math.round(amountRupees * 100)`) and distributing remainder paise across first participants so `sum(shares) === total`.
8. **Switching:** 3-step Splitwise CSV guide (`Export CSV from Splitwise` -> `Match members and preview` -> `Verify totals and import`).
9. **Trust:** Four-row definition table covering collected fields, non-ad purpose, CSV/JSON export, and permanent deletion.
10. **Questions (`#questions`):** Six FAQs (`Is it free?`, `Do you hold my money?`, `Do friends need an account?`, `Can I import?`, `Is my data safe?`, `Does it work offline?`).
11. **Close and footer:** Repeats auth-aware primary button + `Privacy`, `Terms`, `FAQ`, and `Support` (`mailto:vatsalvadgama06@gmail.com`).

---

## 3. Visual & Design Tokens (`landing.css`)

- **Scope:** `.owino-landing`
- **Palette (Graphite & Deep Emerald):**
  - Neutral Graphite background (`--ow-bg` / `--ow-bg-deep`): `#171A1C`
  - Elevated panel (`--ow-panel`): `#252B2E` (`--ow-panel-nested`: `#2D3437`)
  - Neutral Graphite border (`--ow-border`): `#394145` (`--ow-border-strong`: `rgba(243, 244, 246, 0.18)`)
  - Receipt paper (`--ow-paper` / `--ow-paper-ink` / `--ow-paper-sub`): `#F3F7F2` with `#171A1C` ink and `#3B554D` subtext
  - Primary CTA (`--ow-cta` / `--ow-cta-hover`): Deep Emerald `#087F5B` / `#099268` with `#F3F4F6` label
  - Semantics: Mint `#10B981` (`--ow-mint`), Coral `#F87171` (`--ow-coral`), Amber `#FBBF24` (`--ow-amber`)
- **Typography (Self-Hosted Variable WOFF2 with `U+20B9` `₹`):**
  - Headings (`h1`, `h2`, `h3`, `.owino-heading`): `'Bricolage Grotesque Variable'` (`@fontsource-variable/bricolage-grotesque`, `latin` + `latin-ext` subsets, `font-weight: 200 800`, `font-display: swap`)
  - Body: `'Figtree Variable'` (`@fontsource-variable/figtree`, `latin` + `latin-ext` subsets covering `U+20AD-20C0` including `U+20B9 ₹`, `font-weight: 300 900`, `font-display: swap`)
  - Numerals (`.owino-money`): `font-variant-numeric: tabular-nums lining-nums; font-feature-settings: 'tnum' 1;`
  - Body text minimum: `16px` across copy; tap target minimum: `min-height: 44px` (`.owino-tap-target`).
- **Radii & Paper Edges:**
  - Inputs: `rounded-[6px]` (`6px`)
  - Buttons: `rounded-[10px]` (`10px`)
  - Panels: `rounded-[14px]` (`14px`)
  - Receipts (`TornReceipt`): square paper edges with uniform repeating `10px x 7px` serrated teeth (`.owino-torn-top`, `.owino-torn-bottom`).
  - Glass effect (`.owino-header-glass`, `backdrop-filter: blur(12px)`): applied only on `LandingHeader` and `StickyMobileCta`.
- **Icons:** Single set (`lucide-react`), uniform `strokeWidth={1.75}` (plus `2` on compact badge checkmark); custom vector Owino receipt brand mark (`28x28` inline SVG in header).

---

## 4. Motion & Reduced-Motion Behavior

All landing motion animates `transform` and `opacity` only, with zero scroll hijacking:
1. **Hero Entrance (`HeroSection.tsx`, `landing.css`):** Copy and mobile preview render immediately in SSR HTML with crisp CSS entrance transitions.
2. **Chapter Rail (`StoryRail.tsx`):** `IntersectionObserver` highlights active chapters (`01`–`05`) smoothly as sections scroll through the viewport.
3. **Budget & Export Reveal (`BudgetAndReportsSection.tsx`):** `IntersectionObserver` (`threshold: 0.2`) reveals budget meters and the A4 PDF report card once in view.
4. **Global Reduced Motion (`landing.css` & React):** `@media (prefers-reduced-motion: reduce)` collapses transition/animation durations inside `.owino-landing` to `0.01ms` and leaves `BudgetAndReportsSection` immediately visible (`opacity: 1`).

---

## 5. Claim-to-Code Verification Map

| Landing Page Claim / Behaviour | Verified Code Implementation |
| :--- | :--- |
| Header/Hero/Footer show `"Start splitting free"` when signed out and `"Open dashboard"` when signed in | `client/src/providers/AuthProvider.tsx` (`useAuth().user`), `client/src/components/landing/LandingAuthCta.tsx` |
| One-line natural input extracts description, amount (`₹`/`k`), category, and group | `client/src/components/expense/SmartQuickAddBar.tsx` (`CATEGORY_LEXICON`, parser logic), `client/src/components/landing/OneLineAddSection.tsx` (`parseOneLineMessage`) |
| Group ledger combines overlapping IOUs into minimal direct payments | `server/src/routes/group.routes.ts` and `server/src/routes/settlement.routes.ts` (`runGreedySimplification`) |
| Paid upfront is separated from personal consumption ("True Spend") | `server/src/routes/group.routes.ts` & `server/src/routes/finance.routes.ts`, `client/src/components/landing/RealSpendSection.tsx` |
| Peer-to-peer settlement opens UPI (`GPay`/`PhonePe`/`Paytm`/`BHIM`) via QR/deep-link without holding funds, followed by receiver confirmation | `client/src/components/settlement/UpiPaySheet.tsx` (`UPI_VPA_REGEX`, `upi://pay` link), `server/src/routes/settlement.routes.ts` (`PATCH /:id/confirm`) |
| Monthly category budget pacing & pure-Node A4 PDF / formula-safe CSV / `owino.ledger.v1` JSON exports | `client/src/app/budgets/page.tsx`, `server/src/lib/pdf/templates.ts`, `server/src/routes/export.routes.ts`, `client/src/components/landing/BudgetAndReportsSection.tsx` |
| Equal split shares conserve integer paise so shares always sum to the exact total | `client/src/app/expenses/new/page.tsx`, `server/tests/finance.test.ts`, `client/src/components/landing/SplitCalculatorSection.tsx` (`computeEqualShares`) |
| Switching from Splitwise works via a 3-step CSV importer with friend matching | `client/src/app/settings/migration/splitwise/page.tsx`, `server/src/routes/export.routes.ts` (`POST /import-splitwise`) |
| Users can export ledgers (PDF, CSV, JSON) and permanently delete accounts when owed debt `<= ₹0.05` | `client/src/lib/exportLedger.ts`, `server/src/routes/export.routes.ts`, `client/src/app/settings/delete/page.tsx`, `server/src/routes/user.routes.ts` (`DELETE /me`) |
| What data is collected & Gemini receipt-scan disclosure | `client/src/app/privacy/page.tsx` |
| Unregistered friends can be added as placeholders before signing up; offline mode is read-cache only | `server/src/routes/group.routes.ts` & `server/src/routes/friend.routes.ts` (`isActive: false` placeholders), `client/public/sw.js` (push-only), `client/src/providers/QueryProvider.tsx` (`localStorage` cache) |
