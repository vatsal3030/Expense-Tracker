# Owino Public Landing Page (`/`): Architecture, Tokens, Motion & Truth Map

This document describes the public landing page implementation at `/` (`client/src/app/page.tsx` and `client/src/components/landing/*`). All app, auth, legal, and backend routes remain isolated from landing-page styling via the `.owino-landing` CSS scope.

---

## 1. File Architecture & Lazy-Loading Strategy

| File | Role | Rendering / Loading Mode |
| :--- | :--- | :--- |
| `client/src/app/page.tsx` | Page shell & section ordering | Server Component; imports `OAuthHashRedirect`, `LandingHeader`, and `HeroSection` statically, and splits Sections 2–10 + `StickyMobileCta` via `next/dynamic` |
| `client/src/components/landing/landing.css` | Scoped design tokens, self-hosted `@font-face`, serrated paper teeth, glass header, `44px` tap helper, reduced motion | Imported only by `client/src/app/page.tsx` |
| `client/src/components/landing/OAuthHashRedirect.tsx` | Preserves EC2 canonical `sslip.io` redirect and legacy root OAuth `#access_token` / `type=recovery` handling | Client component; dynamically imports `@/lib/supabase` only when an OAuth hash is present |
| `client/src/components/landing/LandingHeader.tsx` | Sticky header (`Owino` SVG receipt mark, 3 anchor links `#how-it-works`, `#calculator`, `#questions`, auth-aware actions) | Server Component shell delegating auth CTA to `LandingAuthCta` |
| `client/src/components/landing/LandingAuthCta.tsx` | Auth-aware CTA (`Open dashboard` -> `/dashboard` when signed in via `useAuth()`, `Start splitting free` -> `/auth/signup` + `Sign in` -> `/auth/login` when signed out) | Minimal `'use client'` island reused in header, hero, and footer |
| `client/src/components/landing/TornReceipt.tsx` | Reusable paper receipt container using `.owino-torn-top` and `.owino-torn-bottom` | Server-compatible shared visual primitive |
| `client/src/components/landing/HeroSection.tsx` | Section 1 (`Trip over. Who owes whom?`) with the 3 Goa receipts collapsing into 3 settled payments | Server Component — initial H1, copy, and receipt numbers paint in SSR HTML without waiting for JavaScript |
| `client/src/components/landing/HeroReplayButton.tsx` | On-demand `Replay` trigger for Hero receipt-collapse animation | Client component; dynamically imports `gsap` only on user click |
| `client/src/components/landing/OneLineAddSection.tsx` | Section 2 (`Add it in one line.`, anchor `#how-it-works`): interactive parser turning `"Dinner 3600 Goa"` into a categorized torn receipt row | Dynamic client bundle |
| `client/src/components/landing/UntangleSection.tsx` | Section 3 (`9 IOUs. 3 payments.`): SVG untangling diagram + manual `9 IOUs` / `3 payments` toggle | Dynamic client bundle; `IntersectionObserver` (`rootMargin: '250px 0px'`) defers loading `gsap` + `gsap/ScrollTrigger` until near viewport |
| `client/src/components/landing/RealSpendSection.tsx` | Section 4 (`You paid ₹12,000. You spent ₹4,500.`): split bar separating personal consumption from friend reimbursements + member switcher | Dynamic client bundle; `IntersectionObserver` (`rootMargin: '250px 0px'`) defers loading `gsap` + `gsap/ScrollTrigger` until near viewport |
| `client/src/components/landing/SettleSection.tsx` | Section 5 (`Scan, pay, confirm.`): non-payable demo QR (`OWINO-EXAMPLE-NON-PAYABLE-GOA-TRIP`) + 2-step UPI confirm `"Settled"` flow | Dynamic client bundle; `IntersectionObserver` (`rootMargin: '350px 0px'`) defers `import('qrcode')` until near viewport |
| `client/src/components/landing/SplitCalculatorSection.tsx` | Section 6 (`Try it yourself.`, anchor `#calculator`): equal split calculator (2–8 friends) conserving paise to the exact total | Dynamic client bundle |
| `client/src/components/landing/SwitchingSection.tsx` | Section 7 (`Switching from Splitwise?`): 3-step CSV migration guide linking to `/settings/migration/splitwise` | Server Component (`0` client hydration JS) |
| `client/src/components/landing/TrustSection.tsx` | Section 8 (`Your data, plain and simple.`): plain explanation of collected data, purpose, CSV/JSON export, and deletion | Server Component (`0` client hydration JS) |
| `client/src/components/landing/FaqSection.tsx` | Section 9 (`Questions`, anchor `#questions`): 6 keyboard-accessible (`aria-expanded`) answers | Dynamic client bundle |
| `client/src/components/landing/ClosingFooter.tsx` | Section 10 (`Sort the group bill in seconds.`) + `Privacy`, `Terms`, `Delete account`, `FAQ`, `Support` links with bottom clearance (`pb-24 md:pb-10`) | Server Component shell delegating primary CTA to `LandingAuthCta` |
| `client/src/components/landing/StickyMobileCta.tsx` | Mobile-only bottom sheet CTA appearing after `#hero-section` scrolls past, padded with `env(safe-area-inset-bottom)` | Dynamic client bundle (`IntersectionObserver` on `#hero-section`) |

---

## 2. Page Order & Unified Example ("One trip, sorted")

Every financial example connects to one illustrative Goa trip (`₹18,000`, 4 friends, `₹4,500` each), explicitly labeled as an example in every visual block:
1. **Hero:** Villa `₹12,000` (Aarav), Scooters `₹2,400` (Diya), Dinner `₹3,600` (Kabir), Neha `₹0` -> collapses into 3 transfers to Aarav (Neha `₹4,500`, Diya `₹2,100`, Kabir `₹900`), leaving `+₹7,500` owed back to Aarav.
2. **Add it in one line (`#how-it-works`):** Interactive input prefilled `"Dinner 3600 Goa"` (`parseOneLineMessage`) with sample prompt chips (`"Dinner 3600 Goa"`, `"Scooters 2400 Goa"`, `"Chai 240 Goa"`).
3. **Fewer payments:** SVG graph untangling 9 pairwise IOUs into 3 net edges to Aarav, plus interactive toggle (`9 IOUs` / `3 payments`).
4. **Your real spend:** Proportional split bar comparing paid upfront vs personal `₹4,500` trip share (`Aarav`, `Diya`, `Kabir`, `Neha` switcher).
5. **Settle:** Non-payable QR (`OWINO-EXAMPLE-NON-PAYABLE-GOA-TRIP` — deliberately invalid as a `upi://pay` URI), explicit non-custodial disclosure, `1. Mark paid via UPI`, and `2. Confirm as Aarav` -> `"Settled"` badge.
6. **Try it yourself (`#calculator`):** Equal split only across 2–8 friends (`computeEqualShares`), converting to whole paise (`Math.round(amountRupees * 100)`) and distributing remainder paise across first participants so `sum(shares) === total`.
7. **Switching:** 3-step Splitwise CSV guide (`Export CSV from Splitwise` -> `Match members and preview` -> `Verify totals and import`).
8. **Trust:** Four-row definition table covering collected fields, non-ad purpose, CSV/JSON export, and permanent deletion.
9. **Questions (`#questions`):** Six FAQs (`Is it free?`, `Do you hold my money?`, `Do friends need an account?`, `Can I import?`, `Is my data safe?`, `Does it work offline?`).
10. **Close and footer:** Repeats auth-aware primary button + `Privacy`, `Terms`, `Delete account`, `FAQ`, and `Support` (`mailto:support@owino.app`).

---

## 3. Visual & Design Tokens (`landing.css`)

- **Scope:** `.owino-landing`
- **Palette:**
  - Deep ink green background (`--ow-bg`): `#0B1F1A`
  - Elevated panel (`--ow-panel`): `#102B24`
  - Subtle hairline border (`--ow-border`): `rgba(243, 247, 242, 0.14)`
  - Receipt paper (`--ow-paper` / `--ow-paper-muted`): `#F3F7F2` / `#DBE5DD` with `#0B1F1A` ink and `#3B554D` subtext
  - Primary mint (`--ow-mint`): `#2FD39A` (primary actions and money coming back)
  - Coral (`--ow-coral`): `#FF7A6B` (money owed; `#C43728` on light `#F3F7F2` paper for high contrast)
  - Marigold (`--ow-marigold`): `#FFC247` (non-custodial & guarantee highlights)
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

All scripted transitions animate only `transform` (`x`, `y`, `scale`) and `opacity`, with zero scroll hijacking:
1. **Hero receipts collapsing (`HeroReplayButton.tsx`):** Hero initial render is completely static (`opacity: 1`, settled layout visible immediately in SSR HTML). Clicking **Replay** lazy-imports `gsap` and runs the 3-receipt drop + arrow + summary sequence (`clearProps: 'transform,opacity'`).
   - *Reduced motion:* Early return before importing GSAP; finished state stays visible.
2. **Untangling 9 IOUs (`UntangleSection.tsx`):** `IntersectionObserver` (`rootMargin: '250px 0px'`) lazy-imports `gsap` + `gsap/ScrollTrigger` and fades/scales `.tangledRef` (`0.95 -> 0.08`) while revealing `.cleanRef` (`opacity 0 -> 1`, `y 8 -> 0`, `once: true`).
   - *Reduced motion:* Sets `viewMode` to `'clean'` and skips GSAP, leaving only the 3 mint payment edges visible.
3. **Real-spend bar split (`RealSpendSection.tsx`):** `IntersectionObserver` (`rootMargin: '250px 0px'`) lazy-imports `gsap` + `gsap/ScrollTrigger` and slides `#leftBar` (`x: 14 -> 0`) and `#rightBar` (`x: -16 -> 0`) apart into the consumed share vs coming-back split (`clearProps: 'transform,opacity'`).
   - *Reduced motion:* Leaves both halves fully opaque in finished position.
4. **Global CSS (`landing.css`):** `@media (prefers-reduced-motion: reduce)` collapses transition/animation durations inside `.owino-landing` to `0.01ms`.

---

## 5. Claim-to-Code Verification Map

| Landing Page Claim / Behaviour | Verified Code Implementation |
| :--- | :--- |
| Header/Hero/Footer show `"Start splitting free"` when signed out and `"Open dashboard"` when signed in | `client/src/providers/AuthProvider.tsx` (`useAuth().user`), `client/src/components/landing/LandingAuthCta.tsx` |
| One-line natural input extracts description, amount (`₹`/`k`), category, and group | `client/src/components/expense/SmartQuickAddBar.tsx` (`CATEGORY_LEXICON`, parser logic), `client/src/components/landing/OneLineAddSection.tsx` (`parseOneLineMessage`) |
| 9 bilateral IOUs simplify to minimum payments using greedy balance matching | `server/src/routes/group.routes.ts` and `server/src/routes/settlement.routes.ts` |
| Paid upfront is separated from personal consumption ("True Spend") | `server/src/routes/group.routes.ts` & `server/src/routes/finance.routes.ts`, `client/src/components/landing/RealSpendSection.tsx` |
| Peer-to-peer settlement opens UPI (`GPay`/`PhonePe`/`Paytm`/`BHIM`) via QR/deep-link without holding funds, followed by receiver confirmation | `client/src/components/settlement/UpiPaySheet.tsx` (`UPI_VPA_REGEX`, `upi://pay` link), `server/src/routes/settlement.routes.ts` (`PATCH /:id/confirm`) |
| Equal split shares conserve integer paise so shares always sum to the exact total | `client/src/app/expenses/new/page.tsx`, `server/tests/finance.test.ts`, `client/src/components/landing/SplitCalculatorSection.tsx` (`computeEqualShares`) |
| Switching from Splitwise works via a 3-step CSV importer with friend matching | `client/src/app/settings/migration/splitwise/page.tsx`, `server/src/routes/export.routes.ts` (`POST /import-splitwise`) |
| Users can export ledgers (CSV & `owino.ledger.v1` JSON) and permanently delete accounts when owed debt `<= ₹0.05` | `client/src/lib/exportLedger.ts`, `server/src/routes/export.routes.ts`, `client/src/app/settings/delete/page.tsx`, `server/src/routes/user.routes.ts` (`DELETE /me`) |
| What data is collected & non-ad use | `client/src/app/privacy/page.tsx` |
| Unregistered friends can be added as placeholders before signing up; offline mode is read-cache only | `server/src/routes/group.routes.ts` & `server/src/routes/friend.routes.ts` (`isActive: false` placeholders), `client/public/sw.js` (push-only), `client/src/providers/QueryProvider.tsx` (`localStorage` cache) |

---

## 6. QA & Performance Notes

- **Responsive Playwright QA (`verify_step5_qa.mjs` against production `next start`):** Verified zero horizontal overflow, all tap targets `>= 44px`, zero unexpected all-caps labels, all body copy `>= 16px`, interactive states across Sections 2/5/6, keyboard Tab/Enter traversal, and `prefers-reduced-motion: reduce` visibility at widths `360`, `390`, `768`, `1366`, and `1920`, with zero console or page errors.
- **Mobile Lighthouse Baseline vs Landing:**
  - Landing `/` recorded `Accessibility: 100`, `Best Practices: 100`, `SEO: 100`, `CLS: 0`, `TBT: 440 ms`, `Max Potential FID: 250 ms`, `Speed Index: 2.2 s`, `FCP: 2.0 s`, `LCP: 5.2 s` (`Performance: 68`).
  - Benchmark against untouched `/privacy` (`RootLayout` alone without landing sections/fonts: `Performance: 72`, `LCP: 4.7 s`, `TBT: 440 ms`, `Speed Index: 2.4 s`, `Unused JS: 103 KiB`) confirms that the global root provider tree in `client/src/app/layout.tsx` (`@supabase/supabase-js`, `socket.io-client`, `QueryProvider`, `OnboardingProvider`, `MobileMotionProvider`, `CookieConsentBanner`, `Toaster`, and 3 root fonts — left untouched per landing-only scope) accounts for the `440 ms` TBT / `4.7 s` throttled LCP floor, while unthrottled Chromium `observedLargestContentfulPaint` on `/` measured `452 ms–1,030 ms`.
