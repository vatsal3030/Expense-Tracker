# Owino (FairShare) — System & Performance Architecture

This document records the active runtime architecture across Next.js App Router frontend, Express TypeScript API monolith/microservices, PostgreSQL/Supabase persistence, DPDP Act 2023 compliance, and standardized data interchange formats.

---

## 1. Frontend Runtime (`client/`)

- **Framework:** Next.js 16.4 App Router (`React 19`, TypeScript, Tailwind CSS v4), zero `@mui/material` / `@emotion` CSS-in-JS runtime overhead.
- **Route Protection:** `client/src/proxy.ts` inspects Supabase session cookies on SSR navigation and redirects unauthenticated requests from protected workspaces to `/auth/login?redirect=...`.
- **Client Cache & Optimistic UX (`client/src/providers/QueryProvider.tsx`):**
  - Scopes persisted React Query cache snapshots to the authenticated user (`owino_active_uid` + `owino_qcache_v1:${uid}`) and scrubs on sign-out in `AuthProvider.tsx`.
  - Hover/focus prefetching (`prefetchRouteData`) warms dashboard, expenses, groups, settlements, spending, and reports data before click navigation.
  - Optimistic cache updates execute immediately for expense creation (`AddExpenseSheet.tsx`), group creation (`CreateGroupSheet.tsx`), and settlement confirmation/cancellation (`settlements/page.tsx`) with automatic rollback on API failure.
- **Interactive 3D Product Showcase:** `client/src/components/landing/OwinoWebGLShowcase.tsx` renders an interactive Three.js 3D debt-collapse graph paired with a zero-latency inline SVG topology underlay (for instant first paint and `prefers-reduced-motion` fallback), IntersectionObserver offscreen pause, and full WebGL resource disposal.

---

## 2. Backend API & Latency Engineering (`server/`)

- **Dual-Mode Parity:** Runs either as a monolith (`server/src/index.ts`, port `5000`) or 4 decoupled services (`identity :5001`, `expense :5002`, `settlement :5003`, `notification :5004`).
- **Warmup & Telemetry (`server/src/lib/prisma.ts`, `server/src/lib/httpCache.ts`):**
  - `warmPrismaConnection()` establishes Supabase PgBouncer (`:6543`) connectivity on server boot so first user requests skip cold TLS/pooler handshake latency.
  - `serverTimingMiddleware` emits `Server-Timing: app;dur=...` across API routes.
  - `checkAndSetVersionETag` pairs per-user cache versions (`getUserVersion` / `bumpUserVersion`) with HTTP `ETag` + `304 Not Modified`.
- **Local JWKS & HS256 JWT Verification (`server/src/lib/jwtVerify.ts`, `server/src/middleware/auth.ts`):**
  - Verifies Supabase access tokens locally via `jose` (HS256 secret or cached `${SUPABASE_URL}/auth/v1/.well-known/jwks.json` JWKS) with L1 memory token cache and in-flight deduplication (`inFlightAuth`), avoiding redundant remote round-trips.
- **Non-Blocking Post-Write Pipeline (`runAfterResponse`):**
  - Latency-critical mutations (`POST/PUT/DELETE /api/expenses`, `POST / & PATCH /:id/confirm /api/settlements`, friend requests) commit core PostgreSQL rows in parallelized validation/single nested Prisma queries, respond immediately, and defer notifications, activity logs, Socket.io emissions, balance cache recomputation, and version bumps into `runAfterResponse` (`setImmediate`).

---

## 3. Protected Algorithmic Core

- **Greedy Debt Simplification:** Implemented in `server/src/routes/group.routes.ts`, `settlement.routes.ts`, and `settlement.service.ts` (`while (i < debtors.length && j < creditors.length)`). Strictly preserves zero-sum net conservation (`sum(netBalances) === 0`) and reduces multi-party edges by up to 70%.

---

## 4. Onboarding, Indian DPDP Act 2023 Compliance & Guided Tour

- **Explicit Statutory Consent:**
  - Captured upfront on `/auth/signup` (`client/src/app/auth/signup/page.tsx`) with an expandable data notice and synced on sign-in via `POST /api/users/consent`.
  - Captured in-app for first-time OAuth / unconsented accounts inside `FirstTimeWelcomeModal` (`client/src/components/onboarding/FirstTimeWelcomeModal.tsx`).
- **Optional Welcome Survey & Setup Wizard:**
  - `GET /api/users/onboarding` and `POST /api/users/onboarding` (`server/src/routes/user.routes.ts`) store optional survey choices (primary use case, monthly budget cap, default split rule, UPI VPA) across `User.defaultCurrency`, `UserFinancialProfile`, and Supabase `user_metadata`, flowing cleanly into `/onboarding` and `GuidedTourOverlay` (`fairscore-badge`, `settle-up-btn`, `financial-overview`, `quick-add-bar`, `sidebar-nav`).

---

## 5. Standardized Data Exports (`exportFormatters.ts` / `exportLedger.ts`)

- **CSV Exports:** Prepend UTF-8 BOM (`\uFEFF`), neutralize Excel DDE/formula triggers (`=`, `+`, `-`, `@`, `\t`, `\r`), and follow RFC 4180 CSV quoting.
- **JSON Ledger Exports:** Wrap records, scope, period, and category summaries in versioned `schemaVersion: 'owino.ledger.v1'` payloads (`/api/export/report`, `/expenses`, `/reports`).
- **Printable Statements:** `/reports`, `/terms`, and `/privacy` share light-paper `@media print` CSS rules (`#FFFFFF` background, high-contrast charcoal text, tabular columns).
