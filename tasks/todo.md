# Owino FairShare — Execution Checklist

## Phase 1: Backend Latency, Local JWKS Auth, Exports & Onboarding/DPDP Storage
- [x] Inspect remaining write/read route bottlenecks (`expense`, `settlement`, `group`, `budget`, `friend`, `activity`, `notification`, `recurring`, `finance`, `export`)
- [x] Install `jose` in `server/` and upgrade `server/src/middleware/auth.ts` (JWKS + HS256 local verify + short TTL L1 user cache)
- [x] Add Prisma connection warmup + `Server-Timing` telemetry + SWR cache helpers (`cache.ts`, `httpCache.ts`, `health.routes.ts`)
- [x] Optimize `POST`/`PUT`/`DELETE` in `expense.routes.ts`, `settlement.routes.ts`, `friend.routes.ts` (`Promise.all` prereqs + `runAfterResponse` `setImmediate` async notifications/activity/recompute) without touching protected `simplifyDebts` math
- [x] Add `ETag` + `appCache` / invalidation across `/users/profile`, `/finance/*`, `/expenses`, `/settlements`, `/budgets`, `/friends`, `/recurring`, `/activities`
- [x] Add DPDP consent + first-time optional onboarding survey endpoints (`GET/POST /api/users/onboarding`, `POST /api/users/consent`)
- [x] Upgrade `export.routes.ts` & `exportFormatters.ts` (UTF-8 BOM `\uFEFF`, RFC 4180 + formula-injection sanitization, `owino.ledger.v1` JSON ledger summary)
- [x] Verify server `tsc --noEmit` & `npm test`

## Phase 2: Frontend Speed, Print Stylesheet & Calibrated Radii Tokens
- [x] Audit & remove remaining `@mui/material` / `@emotion` imports across UI components and `ThemeProvider.tsx`
- [x] Migrate `middleware.ts` -> `proxy.ts` and self-host fonts via `next/font/google` in `layout.tsx`; retire Lenis `SmoothScroll` overhead
- [x] Add `loading.tsx` skeletons + user-scoped persisted Query cache (`QueryProvider.tsx`) + sidebar hover prefetch (`Sidebar.tsx`)
- [x] Add optimistic updates across expense (`AddExpenseSheet`), group (`CreateGroupSheet`), and settlement (`settlements/page.tsx`) mutations
- [x] Calibrate `tokens.css`, `globals.css`, and `components/ui/*` (`12px` cards, `8px` controls, `6px` badges, tight mobile paddings)
- [x] Fix `@media print` across `globals.css`, `DocumentLayout.tsx`, `DocumentSection.tsx`, `terms`, `privacy`, `reports` (`#print-report-container`)
- [x] Verify client `tsc --noEmit`, `npm run lint`, and Playwright `/terms` print-mode PDF screenshot

## Phase 3: Flagship Interactive 3D Product Landing & Content/Docs Ecosystem
- [x] Install `three` and `@types/three` in `client/`
- [x] Build lazy `OwinoWebGLShowcase.tsx` (interactive 3D obsidian network / debt-collapse mesh + instant SVG topology underlay & reduced-motion fallback)
- [x] Rebuild `HeroSection`, `InteractiveSplitPreview`, `TrueSpendFlowDemo`, `CapabilitiesSection`, `ComparisonSection`, `ClosingCtaSection`, `app/page.tsx`
- [x] Upgrade `MarketingLayout`, `DocumentLayout`, `/pricing`, `/faq`, `/reviews`, `/features/*`, `/compare/splitwise`, `/case-studies`, `/research`, `/directories`, `/privacy`, `/terms`
- [x] Verify Playwright desktop + mobile screenshots of `/` and zero console errors

## Phase 4: Trust-Grade Auth, DPDP Consent, First-Time Survey & Setup Wizard + Guided Tour
- [x] Redesign `/auth/*` (`AuthShell`, `login`, `signup`, `forgot-password`, `reset-password`, `callback`) with explicit Indian DPDP Act 2023 consent & post-OAuth consent completion
- [x] Build `FirstTimeWelcomeModal` (optional post-login survey + OAuth DPDP gate) + Setup Wizard (`/onboarding`) persistence + fixed `GuidedTourOverlay` (`fairscore-badge` & `data-tour` targets synced across desktop & mobile)
- [x] Verify auth + DPDP routes via Playwright (`390x844` & `1440x900`)

## Phase 5: Mobile-First Tightening, Bespoke Finance Micro-UI & Import/Export Polish
- [x] Propagate calibrated radii, compact mobile/tablet/desktop spacing, icon-first mobile header/row actions (`hideLabelOnMobile`), zero-sum ledger cues, and shared formula-safe CSV/JSON/Print export helpers (`exportLedger.ts`) across core & secondary routes
- [x] Verify mobile `390x844`, tablet `768x1024`, desktop `1440x900` zero horizontal overflow

## Phase 6: System Documentation & Final Verification
- [x] Update `AGENTS.md`, `DESIGN_SYSTEM.md`, and write `ARCHITECTURE.md`
- [x] Run final full verification suite (`server tsc`, `server test`, `server finance.test`, `server build`, `client tsc`, `client lint`, `client build`, final Playwright screenshots & checks)
