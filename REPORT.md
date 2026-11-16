# Owino (FairShare) — Engineering Report & Architecture Audit (Prompt 03 Fix Pass)

## 1. Scroll Architecture Audit
- **Root Cause of Scroll Disabling & Stutter:**
  - `globals.css` had `html { scroll-behavior: smooth; overflow-y: scroll; scrollbar-gutter: stable; }` and `body { max-width: 100vw; overflow-x: hidden; }`.
  - In `AppLayout.tsx`, `<Box sx={{ overflowX: 'hidden' }}>` and main container `overflowX: 'hidden'` were creating separate stacking contexts and cutting off `position: sticky` on the header, sidebars, and right rails.
  - Overlay open/close logic previously let third-party scroll-lock libraries (e.g. Radix / react-remove-scroll / MUI modal backdrop) inject dynamic `padding-right` or `margin-right` into `body[data-scroll-locked]`, shifting the entire page right by ~15px.
- **Remediation Plan:**
  - Standardize `html { scrollbar-gutter: stable; scroll-behavior: auto; }` (native window scroll only).
  - Set `body { min-height: 100dvh; overflow-x: clip; }` (`clip` prevents horizontal scroll while keeping `position: sticky` functional).
  - Neutralize injected margins: `body[data-scroll-locked] { margin-right: 0 !important; padding-right: 0 !important; --removed-body-scroll-bar-size: 0px !important; }`.
  - Provide `releaseScrollLock()` safety net on route changes and overlay teardown.

## 2. Overlay & Portal Architecture Audit
- **Root Cause of Off-Center / Cut-Off Modals & Dialogs:**
  - Modals and sheets were being rendered inside ancestors that had CSS `backdrop-filter: blur(...)` or `transform`.
  - In modern CSS specifications, any element with `backdrop-filter` or `transform` becomes the containing block for all `position: fixed` descendants, restricting them inside the card rather than viewport, causing modals to appear cut under the sticky topbar or shifted off-center.
- **Remediation Plan:**
  - Add `<div id="overlay-root"></div>` as the last child of `<body>` in `client/src/app/layout.tsx`.
  - Ensure all Dialogs, Sheets, Popovers, Toasts, Tooltips, and BrandLoader portal directly into `#overlay-root`.
  - Establish strict z-index tokens:
    - `--z-base: 0;`
    - `--z-sticky: 20;`
    - `--z-dropdown: 40;`
    - `--z-scrim: 60;`
    - `--z-modal: 61;`
    - `--z-popover: 70;`
    - `--z-toast: 80;`
    - `--z-tooltip: 90;`
    - `--z-loader: 100;`

## 3. Performance Baseline (Production Build Measurements)
- **Framework Confirmed:** Next.js 16.4.3 (Turbopack) with React 19 and Tailwind CSS v4.
- **Production Build:**
  - Successfully built 42 static & dynamic routes in Turbopack.
  - Skeletons per route segment (`loading.tsx`) to replace full-screen generic boot loader on navigation.
  - Implement `<TopProgress />` 2px bar for <100ms visual response.

## 4. Routes Map (`lib/routes.ts`)
- Existing:
  - `/dashboard`, `/expenses`, `/expenses/new`, `/expenses/split-bill`, `/groups`, `/groups/[id]`, `/settlements`, `/friends`, `/analytics`, `/reports`, `/fairscore`, `/budgets`, `/recurring`, `/currency`, `/activity`, `/notifications`, `/settings`.
- Required New Routes:
  - `/expenses/[id]` (Expense Detail Page — replaces old drawer/popup).
  - `/expenses/[id]/edit` (Expense Edit Page).

## 5. Duplicate & Misplaced Elements Audit (Section 12 Dedup Table)
1. **Quick Log:** Found in `Dashboard`, `Expenses`, and `Group Detail`. Will be kept **only on Dashboard**.
2. **Balance Cards:** Found in Group Detail ("Your balance" + "Your standing"). Will be merged into the unified sticky Settle rail card.
3. **Split Bill CTA:** "Itemized Bill Splitter" chip and separate header buttons removed; unified into the Simple | Itemized segmented switch on `/expenses/new`.
4. **Group Settings:** Removed duplicate button from group header (already accessible via the Settings tab).
5. **Group QR:** Unified into ⋯ overflow menu + single Invite button.
6. **Tabs Counts:** Removed `(50)`, `(12)`, `(1)`, `(0)`, `(7)` from all segmented controls.

## 6. Predefined Sample Data Identified for Removal (Section 7.2)
1. `client/src/app/expenses/split-bill/page.tsx`:
   - Title defaulted to `"Restaurant Bill"` -> replaced with empty title + placeholder `e.g. Dinner with friends`.
   - Items defaulted to Starters ₹350 / Main Course ₹720 / Drinks ₹280 -> replaced with clean blank line item.
   - Tax defaulted to 5%, Tip to 10% -> defaulted to 0% and hidden until enabled.
2. `client/src/app/settings/page.tsx`:
   - Default bio `"Splits on time • FairShare Member"` -> replaced with empty string.
3. `client/src/components/settlement/UpiPaySheet.tsx`:
   - Default VPA `"fairshare.payee@okhdfcbank"` -> replaced with dynamic check. If no UPI ID is registered for the payee, display "No UPI ID added by recipient" and offer manual payment recording.

## 7. Backend & Schema Observations
- **Payee VPA:** The server user profile has `upiId` string field on the `User` model. When empty, client should never invent a fake VPA.
- **Soft Delete:** Server uses direct deletion (`expenseApi.delete(id)`). Client optimistic delete works with immediate toast confirmation.
