# Owino (FairShare) — System & Performance Architecture

This document records the active runtime architecture across the Next.js 16.5 App Router frontend, Express TypeScript API (monolith & 4 microservices), Upstash Serverless Redis L2 + local L1 caching, PostgreSQL/Supabase persistence, DPDP Act 2023 consent flow, and standardized exports.

---

## 1. Frontend Runtime (`client/`)

- **Framework:** Next.js `16.5.1` App Router (`React 19`, TypeScript, Tailwind CSS v4) with zero `@mui/material` / `@emotion` CSS-in-JS runtime overhead.
- **Persistent App Shell (`client/src/components/layout/PersistentAppShell.tsx`):** Keeps the sidebar (`Sidebar.tsx`), top bar (`Header.tsx`), mobile bottom navigation (`MobileBottomNav.tsx`), error boundary (`FeatureErrorBoundary.tsx`), and welcome survey modal mounted continuously across authenticated workspace transitions so navigation swaps only the main route outlet instead of remounting chrome.
- **Route Protection (`client/src/proxy.ts`):** Inspects Supabase session cookies on SSR navigation and redirects unauthenticated requests from protected routes to `/auth/login?redirect=...`.
- **Client Cache, Optimistic UX & Form Drafts (`client/src/providers/QueryProvider.tsx`, `client/src/lib/useFormDraft.ts`):**
  - Persists user-scoped React Query snapshots (`owino_active_uid` + `owino_qcache_v1:${uid}`) and clears them cleanly on sign-out in `AuthProvider.tsx`.
  - Hover/focus prefetching (`prefetchRouteData`) warms dashboard, expenses, groups, settlements, spending, and reports queries ahead of navigation.
  - Optimistic updates execute immediately on mutations (expense creation, group creation, recurring toggles, settlement confirm/cancel) with automatic rollback on failure.
  - `useFormDraft.ts` persists in-progress form drafts scoped by user (`owino_draft_${scope}_${userKey}`) with a 7-day TTL so accidental reloads do not discard input state.
- **Data Visualization & Motion:**
  - App charts (`dashboard`, `analytics`, `spending`) render on **Chart.js** via `client/src/components/charts/OwinoChart.tsx`.
  - Branded route loading (`OwinoInteractiveLoader.tsx` & `RouteLoadingShell.tsx`) displays live ledger sync stages and tips; profile avatars support instant preset SVG cartoon selection (`client/src/lib/cartoonAvatars.ts`, `UserAvatar.tsx`).
  - Public landing page (`/`) uses lazy-loaded **GSAP + ScrollTrigger** with inline SVG diagrams scoped under `.owino-landing` (see [docs/landing.md](landing.md)).

---

## 2. Backend API, Caching & Latency Engineering (`server/`)

- **Dual-Mode Parity:**
  - **Development Monolith:** `server/src/index.ts` (port `5000`) mounting all routers under `/api/*` alongside Socket.io.
  - **Production Decoupled Microservices:** `identity.service.ts` (`:5001`), `expense.service.ts` (`:5002`), `settlement.service.ts` (`:5003`), `notification.service.ts` (`:5004`) via `base.service.ts`, fronted by `nginx/nginx.conf`.
  - **Boot Env Ordering:** `import 'dotenv/config'` runs at line 1 of `redis.ts`, `index.ts`, and `base.service.ts` so `.env` credentials load before module-level cache initialization.
- **Upstash Serverless Redis & Quota-Disciplined L1/L2 Caching (`server/src/lib/redis.ts`, `server/src/lib/cache.ts`):**
  - Connects to the `"Owino"` Upstash Redis REST database (`UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN`, fallback `KV_REST_API_*` or `REDIS_URL` `ioredis`).
  - **Zero `KEYS` Scans:** Cache keys embed per-user (`:v${ver}`) and per-group (`:gv${gVer}`) versions instead of scanning/deleting patterns (`invalidatePrefix` clears L1 only on Upstash).
  - **Write & Poll Discipline (`500k cmds/month` free tier):** `VERSION_L1_FRESH_MS = 10_000` cuts redundant version reads on burst calls; `bumpUserVersionAsync(userIds, groupId)` pipelines version increments in one batch; health polls (`health.routes.ts`), FX tables (`fx.routes.ts`), and reminder flags (`recurring.routes.ts`) use L1-only `appCache.setLocal()` (`0` Upstash commands).
  - **Distributed Auth Rate Limiting (`auth.routes.ts`, `redis.ts`):** `distributedAuthRateLimit` (`Ratelimit.fixedWindow(15, '15 m')`, `analytics: false`, `ephemeralCache: new Map()`, prefix `'owino:rl:auth'`) guards `/login`, `/signup`, and `/reset-password` in production (`NODE_ENV === 'production'`), skipping Upstash writes in dev/tests.
- **Warmup, Telemetry & HTTP Caching (`server/src/lib/prisma.ts`, `server/src/lib/httpCache.ts`):**
  - `warmPrismaConnection()` establishes Supabase PgBouncer (`:6543`) connectivity on server startup.
  - `serverTimingMiddleware` emits `Server-Timing: app;dur=...`.
  - `checkAndSetVersionETag` pairs cache versions with HTTP `ETag` / `304 Not Modified`.
- **Local JWKS & HS256 JWT Verification (`server/src/lib/jwtVerify.ts`, `server/src/middleware/auth.ts`):**
  - Verifies Supabase JWTs locally via `jose` (HS256 secret or cached JWKS) with L1 memory token cache and in-flight deduplication (`inFlightAuth`).
- **Non-Blocking Post-Write Pipeline (`runAfterResponse`):**
  - Latency-critical writes (`expenses`, `settlements`, `friends`) respond immediately after DB commit and defer notifications, activity logs, Socket.io emissions, balance recomputes, and version bumps into `setImmediate`.

---

## 3. Protected Algorithmic Core

- **Greedy Debt Simplification (`server/src/routes/group.routes.ts`, `settlement.routes.ts`, `settlement.service.ts`):**
  - Computes exact net balances (`Credits - Debits`) per participant and matches the largest debtor with the largest creditor (`while (i < debtors.length && j < creditors.length)`), preserving zero-sum conservation (`sum(netBalances) === 0`) and eliminating redundant transfers.

---

## 4. Onboarding, Indian DPDP Act 2023 Consent & Guided Tour

- **Explicit Statutory Consent:**
  - Captured upfront on `/auth/signup` (`client/src/app/auth/signup/page.tsx`) with an expandable data notice synced via `POST /api/users/consent`.
  - Captured in-app for first-time OAuth / unconsented accounts inside `FirstTimeWelcomeModal` (`client/src/components/onboarding/FirstTimeWelcomeModal.tsx`).
- **Onboarding Survey vs Interactive Guided Tour:**
  - `GET/POST /api/users/onboarding` (`server/src/routes/user.routes.ts`) stores optional initial setup preferences (`User.defaultCurrency`, `UserFinancialProfile`, Supabase `user_metadata`).
  - `GuidedTourOverlay` (`fairscore-badge`, `settle-up-btn`, `financial-overview`, `quick-add-bar`, `sidebar-nav`) walks users through live UI actions with per-step and full-tour skip controls.

---

## 5. Standardized Data Exports (`exportFormatters.ts` / `exportLedger.ts`)

- **CSV Exports:** Prepend UTF-8 BOM (`\uFEFF`), neutralize Excel DDE/formula triggers (`=`, `+`, `-`, `@`, `\t`, `\r`), and escape per RFC 4180.
- **JSON Ledger Exports:** Wrap records, scope, period, and category summaries in versioned `schemaVersion: 'owino.ledger.v1'` payloads (`/api/export/report`, `/expenses`, `/reports`).
- **Printable Statements:** `/reports`, `/terms`, and `/privacy` share light-paper `@media print` CSS rules (`#FFFFFF` paper, crisp dark ink, tabular figures).
