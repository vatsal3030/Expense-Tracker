# Implementation Plan: Owino / FairShare UI/UX & Frontend Architecture Overhaul

## Overview
Transform Owino's fragmented, cluttered hybrid UI (conflicting Material UI inline styles, blue-tinted dark surfaces, competing glass utilities, hardcoded mock fallbacks on `/spending`, missing API field normalizers, silent dropped toasts, 3,100-line monolithic pages, and ESLint hook errors) into a cohesive, fault-tolerant, production-grade FinTech SaaS interface anchored around the visual clarity and typography of the Spending page.

## Architecture Decisions
1. **Single Design Token System & Pure Obsidian Surface Hierarchy:**
   - Standardize CSS variables in `client/src/styles/tokens.css` and `client/src/app/globals.css`: Canvas `#060608`, Surface-1 `#0D0D10`, Surface-2 `#141418`, Surface-3 `#1C1C22`. Purge all slate/navy blue dark tints (`#0F172A`, `#0E1420`, `#121620`, `slate-950`, `rgba(30,38,44)`).
   - Uniform 4-side hairline borders (`--line: rgba(255,255,255,0.12)` resting, `rgba(255,255,255,0.22)` hover), calibrated radii (`8px` controls, `12px` rows, `16px` cards), and intentional 30%+ emerald (`#10B981`/`#34D399`) + multi-color semantic/chart accents.
   - Calibrate `client/src/theme/theme.ts` as a thin compatibility layer for any remaining MUI widgets until all pages run on pure Tailwind + Lucide Owino UI primitives.
2. **Fault-Tolerant Data, Error Recovery & Normalization Layer:**
   - Add `@tanstack/react-query` (`QueryProvider`) with automatic retry, deduplication, stale-while-revalidate, user-scoped keys, and full cache clearing on `signOut()`.
   - Add `client/src/lib/normalizers.ts` to normalize inconsistent backend payloads (`/dashboard/overview` vs `/dashboard/summary`, `/dashboard/true-spend`, `/settlements/simplified`, `shortName`, `sortGroups`).
   - Add `FeatureErrorBoundary`, `ErrorState` (with Retry CTA), `EmptyState`, and consistent route/page `Skeletons`.
   - Unify `showToast` in `Toast.tsx` directly onto `sonner` (`<Toaster>`) so every toast and Undo action actually renders reliably, eliminating redundant `Snackbar` wrappers.
3. **One Unified Shell & Iconography Standard:**
   - Use `lucide-react` icons exclusively across navigation and content.
   - Remove the duplicate mobile hamburger drawer button from `Header.tsx` (Bottom Nav Hub sheet owns mobile menu cleanly).
   - Dock `MobileBottomNav` cleanly at 56px + safe-area inset; mobile secondary header CTAs render as icon-only buttons; mobile list rows omit redundant `>` chevrons; confirmed settlements use self-describing green row accent + emerald checkmark.
4. **Vertical Modularization:**
   - Break oversized pages (`groups/[id]`, `settings`, `expenses/new`, `friends`, `page.tsx`, `dashboard`, `reports`) into focused feature components under `client/src/components/<domain>/`.

## Task List

### Phase 1: Core Architecture, Design Tokens, Query/Error Infrastructure & Lint Fixes
- [ ] Task 1.1: Install `@tanstack/react-query` in `client/` and create `QueryProvider` + `clearUserCaches()` wired into `AuthProvider.signOut()`.
- [ ] Task 1.2: Unify `tokens.css`, `globals.css`, and `theme.ts` (zero blue tints, uniform 4-side borders, calibrated radii, clean typography/tabular-nums, reduced-motion support).
- [ ] Task 1.3: Create `client/src/lib/normalizers.ts` & unify `Toast.tsx` onto `sonner` + clean SocketProvider notifications.
- [ ] Task 1.4: Build shared Tailwind/Lucide Owino UI primitives (`components/ui/Card.tsx`, `Button.tsx`, `Badge.tsx`, `Input.tsx`, `Select.tsx`, `SegmentedControl.tsx`, `PageHeader.tsx`, `StatStrip.tsx`, `ListRow.tsx`, `Modal.tsx`, `ErrorState.tsx`, `EmptyState.tsx`, `FeatureErrorBoundary.tsx`, `Skeletons.tsx`, and `app/loading.tsx`).
- [ ] Task 1.5: Fix pre-existing ESLint rule-of-hooks/ref errors in `CoinSplitLoader.tsx`, `SwipeRow.tsx`, and `design-system/motion/page.tsx`.
- [ ] Checkpoint 1: Verify `npx tsc -p client/tsconfig.json --noEmit`, `eslint` error check, and `npm --prefix client run build`.

### Phase 2: Unified App Shell & Core Overlays
- [ ] Task 2.1: Upgrade `AppLayout.tsx`, `Sidebar.tsx`, `Header.tsx`, `MobileBottomNav.tsx`, `MoreSheet.tsx` (single mobile menu model, real Hub stats, centralized `routes.ts`, obsidian overlays).
- [ ] Task 2.2: Upgrade `GlobalSearchModal.tsx` and `AddExpenseSheet.tsx` onto Owino UI primitives, `sortGroups()`, and portal-safe overlays.
- [ ] Checkpoint 2: Verify typecheck + lint + build.

### Phase 3: Primary Core Flows (Parallel Disjoint Workstreams)
- [ ] Task 3A: `/spending`, `/spending/leaks`, `/pulse`, `/pulse/setup` — Wire real API data via normalizers & React Query while preserving gold-standard Spending layout, real category budgets, leak metrics, empty/error states.
- [ ] Task 3B: `/dashboard` & `components/dashboard/*` — Decompose Dashboard into crisp Bento overview matching `/spending` elegance, fix `overview` vs `summary` data mapping bug, upgrade Recharts tooltips/palette.
- [ ] Task 3C: `/settlements` & `UpiPaySheet.tsx` — Fix missing `payeeId`/`groupId`/real VPA check in Pay dialog, List + Summary Rail layout, green self-describing confirmed settlement rows, mobile icon-only CTAs.
- [ ] Task 3D: `/groups`, `/groups/[id]`, `/groups/join/[id]` — Compact <=20%-height mobile Group cards, clean List + Sticky Rail on Group detail, decompose `groups/[id]` into tab modules + remove jargon/IDs.
- [ ] Checkpoint 3: Verify typecheck + lint + build.

### Phase 4: Secondary Core Flows (Parallel Disjoint Workstreams)
- [ ] Task 4A: `/expenses`, `/expenses/new`, `/expenses/[id]`, `/expenses/[id]/edit`, `/expenses/split-bill` — Unified filter bar + mobile filter sheet, 2-column expense composer with collapsed participant picker, real error/empty states.
- [ ] Task 4B: `/friends`, `/activity`, `/notifications` — Purge remaining blue `#3B82F6`/`#60A5FA` tints, decompose Friends, compact daily grouped Activity & 56px Notification rows with instant mark-read/delete.
- [ ] Task 4C: `/reports`, `/analytics`, `/budgets`, `/recurring`, `/currency`, `/fairscore` — Fix `/reports` blank state permanently, cohesive Recharts visualizations, backlit budget bars, Lucide currency/gamification views.
- [ ] Checkpoint 4: Verify typecheck + lint + build.

### Phase 5: Settings, Auth, Landing & Error Surfaces
- [ ] Task 5A: `/settings/**`, `/onboarding`, `/admin` — Decompose Settings into 2-col sticky section nav + sticky dirty Save bar, remove cartoon avatars in favor of initials+color swatches + upload/URL, wire real Splitwise import endpoint cleanly.
- [ ] Task 5B: `/` (Landing), `/auth/*`, `/not-found`, `/error`, `/global-error`, marketing/docs — Decompose Landing into clean sections, pure obsidian cards, fix OAuth LAN/localhost origin + redirect query persistence in `AuthProvider` & `/auth/callback`, unify obsidian 404/error UIs.
- [ ] Checkpoint 5: Verify typecheck + lint + build + server tests.

### Phase 6: QA, Accessibility, Live Viewport Inspection & Fixes
- [ ] Task 6.1: Update `client/tests/smoke.spec.ts` & `client/tests/a11y.spec.ts` to cover real `/auth/login`, `/`, desktop (`1440x900`), tablet (`768x1024`), and mobile (`375x812`) layout invariants (0 horizontal overflow, zero console/page errors, Axe-core WCAG AA checks).
- [ ] Task 6.2: Run final `npm --prefix client run lint`, `npx tsc -p client/tsconfig.json --noEmit`, `npm --prefix client run build`, `npm --prefix server test`, and Playwright E2E/a11y verification + live browser screenshot inspection, fixing any uncovered defects.
