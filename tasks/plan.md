# Owino FairShare — Flagship Speed, 3D Product Landing, Calibration & Trust Plan

## Baseline Empirical Findings (Measured Before Changes)
1. **Remote DB RTT (`ap-southeast-2` Sydney PostgreSQL via PgBouncer `:6543`, no local Redis):**
   - Cold TCP/TLS + 1st `SELECT 1`: **3,564 ms**
   - Warm pooled `SELECT 1`: **1,419–1,422 ms**
   - Live HTTP endpoints: `GET /api/health` = **1,388–1,665 ms**, `GET /api/groups/public/nonexistent` = **1,391–1,396 ms**.
   - **Root Impact:** Sequential DB roundtrips inside write endpoints (`POST /expenses`, `POST /settlements`) take **5–7 seconds** per action because prerequisite checks + primary write + notification creation + activity logging await sequentially across a 1.4s link. Uncached GET endpoints (`GET /api/users/profile`, `GET /api/expenses`, etc.) also stall UI transitions.
2. **Print / PDF Bug on Dark Document Pages (`/terms` Screenshot):**
   - `DocumentLayout`, `DocumentSection`, `terms/page.tsx`, `privacy/page.tsx`, and `reports/page.tsx` apply explicit light text hex classes (`text-[#F5F5F7]`, `text-[#B4B4BC]`, `text-white`) that override inherited `body { color: #111827 }` under `@media print`, rendering pale gray or invisible white-on-white links (`support@owino.app`, Policy links) on white paper alongside dark unstyled headers.
3. **Frontend Runtime Overhead & Aesthetics Gaps:**
   - `@mui/material` + `@emotion/*` is mounted globally via `ThemeProvider.tsx` (`createTheme` + CSS-in-JS runtime) even though only 5 small utility/auth/motion files still reference MUI.
   - `layout.tsx` blocks on external Google Fonts stylesheet instead of self-hosted `next/font/google`, and `SmoothScroll.tsx` adds Lenis scroll interception.
   - `middleware.ts` emits Next 16 deprecation warning vs `proxy.ts`.
   - Overly rounded containers (`rounded-2xl` / `24px`–`28px`), generic marketing blocks, and loose desktop paddings carried into mobile viewports waste limited 375–390px vertical space.

---

## Protected Boundaries (Strictly Preserved)
- **Zero edits** to the Greedy Debt Simplification DAG math in `server/src/routes/group.routes.ts` or `settlement.service.ts`.
- **Zero destructive Prisma schema mutations** (`db push --force` / dropping columns / unsafe production resets).
- **Zero changes** to NGINX/Docker/K8s port mappings or secrets exposure.

---

## Phase 1: Backend Latency, Local JWKS Auth, Exports & Onboarding/DPDP Storage
- Install `jose` in `server/` for fast local ES256/RS256 Supabase JWKS + HS256 JWT verification without cold HTTPS `getUser` stalls.
- Prewarm Prisma pool connection asynchronously at server boot (`server/src/index.ts` & microservice boots) + add `Server-Timing` header middleware for live route telemetry.
- Upgrade `server/src/lib/cache.ts` with SWR stale-read helper (`getWithSWR`) so hot user reads serve L1 instantaneously when warm and refresh cleanly.
- Add cached `ETag` + L1 cache invalidation on `GET /api/users/profile`, `GET /api/finance/profile`, `GET /api/expenses`, `GET /api/settlements`, `GET /api/budgets`, `GET /api/friends`, `GET /api/recurring`, `GET /api/activities`, `GET /api/notifications`.
- Add cached `/api/health` light probe vs `?deep=1` DB probe so health readiness stays fast without stalling callers.
- Optimize `POST /api/expenses` & `POST /api/settlements` (+ edits/confirms) by running prerequisite lookups with `Promise.all` and deferring non-critical notification/activity/push/cache recomputes via `setImmediate` after sending HTTP response (`201`/`200`).
- Add DPDP Act 2023 consent metadata + first-time user optional onboarding survey persistence on `/api/users/onboarding` (GET/POST/PUT) using existing `UserFinancialProfile` / `Activity` / additive safe fields (`User.name`/`defaultCurrency` + `UserFinancialProfile` + `appCache` + migration-safe raw metadata check or `UserFinancialProfile.onboardingData` / `notes` / structured columns — **verify schema safely with zero destructive risk!**).
- Upgrade `server/src/routes/export.routes.ts`: RFC 4180 CSV + UTF-8 BOM `\uFEFF`, CSV formula-injection neutralization (`'`), structured JSON report export (`schemaVersion`, summary, zero-sum balance proof, line items).
- **Gate 1:** `server` `tsc --noEmit`, `npm test`, and HTTP benchmark comparison table showing reduced latency & ETag `304`/cache behavior.

## Phase 2: Frontend Speed, Print Stylesheet & Calibrated Radii Tokens
- Replace `@mui/material` usage in `CategoryCycleLoader`, `CoinSplitLoader`, `ActionButton`, `ResultSheet`, `AuthPreviewCard`, `design-system/motion/page.tsx` and remove `<MUIThemeProvider>` from `ThemeProvider.tsx`.
- Migrate `client/src/middleware.ts` -> `client/src/proxy.ts`.
- Move Google Fonts to `next/font/google` (`Plus_Jakarta_Sans`, `Inter`, `JetBrains_Mono`) in `layout.tsx`, retire `SmoothScroll.tsx` Lenis hijacking, add `loading.tsx` route skeletons for smooth route streaming.
- Upgrade `QueryProvider.tsx` with user-scoped safe `localStorage` persistence + scrub on sign-out, hover query/route prefetching in `Sidebar.tsx`, and optimistic mutation helpers (`onMutate` + rollback) across expenses, settlements, groups, and budgets.
- Calibrate `tokens.css`, `globals.css`, `card.tsx`, `button.tsx`, `badge.tsx`, `input.tsx`, `Sheet.tsx`, `ListRow.tsx`, `StatStrip.tsx`, `PageHeader.tsx`: `12px` cards, `8px` buttons/inputs/rows, `6px` badges, crisp dark hairline borders, tight mobile-first padding.
- Implement comprehensive `@media print` paper stylesheet in `globals.css` + fix `DocumentLayout.tsx`, `DocumentSection.tsx`, `terms/page.tsx`, `privacy/page.tsx`, `reports/page.tsx` print header/footer/link contrast.
- **Gate 2:** `client` `tsc --noEmit`, `npm run lint`, and headless Playwright `emulateMedia({ media: 'print' })` visual inspection of `/terms` confirming zero white-on-white invisible text.

## Phase 3: Flagship Interactive 3D Product Landing & Content/Docs Ecosystem
- Install `three` and `@types/three` in `client/`.
- Create `components/landing/OwinoWebGLShowcase.tsx` (lazy `ssr: false` WebGL Three.js Obsidian Ledger & Debt-Collapse Topology with Orbit/Pointer parallax, dynamic node-to-UPI transfer rays, WebGL cleanup on unmount, and crisp reduced-motion fallback).
- Rebuild `/` (`app/page.tsx` + `components/landing/*`): crisp Obsidian visual hierarchy, animated interactive **3D + Stepwise Debt Simplification Simulator** (`6 circular IOUs -> 2 direct UPI transfers`), **True Spend vs Total Outflow Waterfall**, **Natural Language Expense Parser & Split Bar**, **Zero-Fee UPI 2.0 QR Modal**, bespoke financial loaders/micro-animations (`∑ = ₹0` proof badge), authentic non-slop copy, and tightened `MarketingLayout` footer.
- Overhaul `/pricing`, `/faq`, `/reviews`, `/features/*`, `/compare/splitwise`, `/case-studies`, `/research`, `/directories`, `/privacy`, `/terms` with aligned `12px`/`8px` geometry, printable formatting, scannable typography, and mobile-first density.
- **Gate 3:** Client build & Playwright screenshots of `/` (`1440x900` + `390x844`), WebGL render & zero console errors.

## Phase 4: Trust-Grade Auth, DPDP Consent, First-Time Survey & Setup Wizard + Guided Tour
- Redesign `/auth/*` (`AuthShell.tsx`, `login`, `signup`, `forgot-password`, `reset-password`, `callback`) for calm fintech authority: explicit granular **Indian DPDP Act 2023** consent checkboxes on signup + post-OAuth DPDP consent gate for first-time Google users, clear non-custodial disclosure, zero blue tint, mobile-first fit.
- Build **First-Time Post-Login Optional Survey** (`components/onboarding/FirstTimeSurveyModal.tsx` / integrated into `/onboarding` + dashboard first-login check): collects optional profile inputs (Primary Use Case: Roommates / Trips / Solo True Spend / Couples; Monthly Income/Target Budget; Optional UPI ID for instant receive QR; Preferred Split Mode) with one-tap "Skip for now", saves cleanly to backend, and flows into the upgraded **Setup Wizard (`/onboarding`)** & fixed **`GuidedTourOverlay`** (`data-tour` attributes guaranteed on both desktop sidebar & mobile dock).
- **Gate 4:** Auth signup/login & DPDP consent Playwright validation + Setup Wizard & Guided Tour walkthrough test.

## Phase 5: Mobile-First Tightening, Bespoke Finance Micro-UI & Import/Export Polish
- Tighten mobile (`375px–390px`), tablet (`768px`), and laptop/desktop (`1280px–1440px`) padding, card heights, single-line icon-first CTAs on mobile, optimistic creates, and standardized Export (RFC 4180 BOM CSV / structured JSON / Print-PDF Statement) across core & secondary app routes (`/dashboard`, `/spending`, `/groups`, `/settlements`, `/expenses`, `/reports`, `/analytics`, `/budgets`, `/recurring`, `/friends`, `/settings/*`).
- **Gate 5:** Zero-horizontal-overflow & mobile visual density Playwright pass across all app routes.

## Phase 6: System Documentation & Final Full-Stack Verification
- Update `AGENTS.md`, `DESIGN_SYSTEM.md`, and author/update `ARCHITECTURE.md` covering complete UI tokens, component standards, Next 16 `proxy.ts`, Query/SWR/ETag caching, Auth/DPDP/Onboarding flow, Three.js landing, and CSV/JSON/Print export contracts.
- Final verification run AFTER final edit:
  - Server: `tsc --noEmit`, `npm test`, live latency verification.
  - Client: `tsc --noEmit`, `npm run lint`, `npm run build`, Playwright E2E + visual screenshots (`landing-desktop`, `landing-mobile`, `terms-print`, `auth`, `onboarding`, `dashboard-mobile`, `reports-print`).
