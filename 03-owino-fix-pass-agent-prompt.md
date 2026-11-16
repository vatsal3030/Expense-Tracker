# OWINO — FIX PASS: LOADER, SCROLL, OVERLAYS, SPEED, LAYOUT, EXPENSE DETAIL PAGE (Companion 03)

> Paste into Antigravity (Gemini 3 Flash High). Apply on top of the **current state of the code**, after prompts 01 and 02 (even if they are only partly done; do not redo finished work, just make it conform to this file). **Where this file conflicts with 01 or 02, this file wins.**

---

## 0. ROLE, MISSION, HARD RULES

You are a senior product designer + frontend/performance engineer. The app already has the Liquid Glass direction, but it still feels inconsistent, laggy, overlapped and partly unstyled. Make it **predictable, fast, compact and consistent** on desktop (landscape) and mobile (portrait).

**Hard rules**
1. **No business-logic changes**: API contracts, DB, calculations, auth, UPI payload generation stay as they are. Presentation, structure, routing of pages, caching and performance are in scope.
2. **No new dependencies** unless already installed (dev tools like a bundle analyzer are allowed only as devDependencies and must not ship).
3. **Single source of truth** for colors, radii, spacing, z-index, motion (CSS variables from 01 + deltas below). No hard-coded values in components.
4. **Never show fake/predefined data** (Section 7.2).
5. Work in phases **R0–R8** (Section 14). After each: lint + typecheck + build, commit `fix phase N: <name>`, 3 lines in `PROGRESS.md`. Put anything ambiguous or backend-related in `REPORT.md`; do not guess-fix logic.
6. After every phase, do the **Layout-shift check** (Section 3.4) and **Scroll health check** (Section 3.1). A phase that breaks either is not done.

**Overrides to 01/02 (read carefully)**
| Topic | Old | NEW (use this) |
|---|---|---|
| Amount/number font | Geist Mono | **Same sans as UI (Geist Sans) with `tabular-nums`, weight 600.** Mono only for IDs, UPI IDs, invite codes |
| Density | roomy | **Compact** (Section 4.2) |
| Control sizes | 40/44 everywhere | Desktop 36 (buttons) / 40 (inputs); Mobile 44 |
| Page title | 28px | 24px desktop / 20px mobile |
| Glass | 01 tokens | **Glass v2** (Section 4.4), more transparent + stronger reflection |
| Colors | 1 accent | Emerald + **third color Indigo** (Section 4.3) |
| Desktop dialogs | n/a | **Centered glass dialog** (never bottom-anchored on desktop) |
| Tab labels | with counts | **No numeric counts** on tabs/filters |
| Scroll | mixed | **Document (window) scroll only** (Section 3.1) |

---

## 1. WHAT IS WRONG (observed in screenshots) → WHAT TO DO

| # | Observation | Fix |
|---|---|---|
| 1 | Loader ("Calculating fair splits… FairShare • Debt Simplification Engine") is small, near the top, not centered, generic | Branded boot loader, truly centered (Section 8) |
| 2 | Scrolling feels disabled on some screens; page jumps right ~15px when any popup/dropdown opens | Scroll architecture + `scrollbar-gutter` + scroll-lock cleanup (Section 3.1, 3.4) |
| 3 | Pay/QR dialog is off-center and its top is **cut under the navbar**; the page scrim does not cover the topbar | Portal all overlays to `#overlay-root` + z-index scale (Section 3.2). Root cause: `backdrop-filter`/`transform` ancestors turn `position:fixed` into ancestor-relative |
| 4 | Navigation between screens feels slow/laggy | Navigation performance plan (Section 5). Test in **production build**, not `next dev` |
| 5 | Expense details open in a popup | Separate **Expense Detail page** + Edit page (Section 9.4) |
| 6 | Non-group ("Personal") expenses appear first in group lists/selects | Always **last** (Section 7.3) |
| 7 | Member chips show full names **and internal IDs** like `(guest_sumee_thakkar_mvseiste_lk90)`; all 12 members always listed with ₹0.00 / 0% rows | `shortName()`; never show IDs; show only selected participants (Section 7.1, 9.3) |
| 8 | Predefined data: "Restaurant Bill", Starters ₹350 / Main ₹720 / Drinks ₹280, tax 5%, tip 10%, quick dishes with prices, preset prices on Fast Presets, bio "Splits on time • FairShare Member", payee VPA `fairshare.payee@okhdfcbank` | Remove all (Section 7.2) |
| 9 | Tabs show counts: Expenses (50), Balances (12), Members (12), All (1), Friends (0), Your Debts (7), All (11) | Remove numbers everywhere (Section 7.4) |
| 10 | Group tab bar is clipped on mobile ("S" cut off) | Scrollable segmented with fade edge, shorter labels (Section 6.4) |
| 11 | Header labels lose spaces: "InvitePeople", "AddExpense", "GroupQR" | Find the split `<span>`s / negative letter-spacing and fix (Section 7.5) |
| 12 | Duplicate/misplaced CTAs and cards (Quick Log on Dashboard + Expenses + Group; "Your balance" + "Your standing"; Settings button + Settings tab; "Split Bill" + "Itemized Bill Splitter" chip; Export on Analytics + Reports; hamburger + More) | Dedup table (Section 12) |
| 13 | Many screens still old style (flat dark cards, green outlines, red-bordered panel, bright-green member chips, flat filter pills) | Full glass migration audit (Section 11) |
| 14 | Inconsistent sizes: big/small cards, rows, text; mono vs sans numbers | Density + type scale (Section 4.2) |
| 15 | Wide screens: components stretched vertically, large empty side space (Notifications, Activity, Settings, Group) | Page templates + container queries (Section 6) |
| 16 | More sheet links don't go to correct pages; rainbow icon tiles | Central route map + 3-family icon colors (Section 10) |
| 17 | Notification card oversized | Compact notification row (Section 9.7) |
| 18 | Group page jargon: "Greedy cash-flow active", "9 Pending Review →", "BILATERAL SETTLEMENT" | Plain English (Section 7.5) |
| 19 | Red error styling shown on an untouched form ("₹0.00 per person" with red icon, red panel border) | Validation only after interaction/submit |
| 20 | Payee VPA looks like a placeholder | Report in REPORT.md; hide if no real receiver VPA (Section 9.5) |

---

## 2. TOOLING NOTE (read once)
- The app appears to be **Next.js** (dev overlay "1 Issue", `/auth/login?redirect=`). Confirm in R0. If it is not Next.js, translate Next-specific advice to the equivalent.
- Screenshots were taken on `localhost:3000` (**dev mode**). Dev mode compiles routes on demand, which alone makes navigation feel slow. **Always measure with `npm run build && npm run start`.**

---

## 3. FOUNDATION FIXES (do these FIRST — R0/R1)

### 3.1 Scroll architecture (fix "scrolling disabled" + smoothness)

**Decision (single strategy): the document (window) is the only page scroller.** Inner scrollers exist only for: dialogs/sheets/popovers, code-like blocks, tables with `overflow-x`.

**Audit (R0) — search the codebase and list every hit in `REPORT.md`:**
`overflow-hidden` / `overflow: hidden` on `html`, `body`, root layout, `main`; `h-screen`, `100vh`, `height: 100%` chains on layout wrappers; `overscroll`; `touch-action`; `preventDefault` inside `wheel`/`touchmove` handlers; `body.style.overflow`; `data-scroll-locked`; `react-remove-scroll`; `lenis` / `locomotive` / any smooth-scroll lib; `pointer-events: none` left on `body`.

**Fix pattern**
```css
html { scrollbar-gutter: stable; scroll-behavior: auto; }          /* NO global smooth */
body { min-height: 100dvh; overflow-x: clip; }                      /* clip, NOT hidden: keeps position:sticky working */
* { scrollbar-width: thin; scrollbar-color: rgba(255,255,255,.22) transparent; }
.app { display:grid; grid-template-columns: var(--sidebar-w) minmax(0,1fr); gap:12px; padding:12px; align-items:start; }
.sidebar { position: sticky; top: 12px; height: calc(100dvh - 24px); overflow-y: auto; }   /* sidebar scrolls itself only if it must */
.topbar  { position: sticky; top: 12px; z-index: var(--z-sticky); }
```
- Remove any `h-screen overflow-hidden` + inner `main { overflow-y:auto }` pattern. Page content flows in the document.
- Remove JS smooth-scroll libraries. Smooth scrolling = native only: `window.scrollTo({ top: 0, behavior: 'smooth' })` for explicit "scroll to top" and in-page anchors, guarded by `prefers-reduced-motion`.
- **Scroll-lock safety net:** when the last overlay unmounts and on every route change, run:
```ts
export function releaseScrollLock(){
  const b = document.body, h = document.documentElement;
  b.style.removeProperty('overflow'); b.style.removeProperty('padding-right'); b.style.removeProperty('margin-right');
  b.style.removeProperty('pointer-events'); b.removeAttribute('data-scroll-locked'); h.style.removeProperty('overflow');
}
```
- **Scroll health check (dev-only, runs after route change):** if `getComputedStyle(document.body).overflow === 'hidden'` or `pointer-events === 'none'` while no overlay is open → `console.warn('scroll lock leaked')` and call `releaseScrollLock()`.
- Smooth, light scrolling rules: no scroll-linked JS; passive listeners; `content-visibility:auto; contain-intrinsic-size: auto 72px` on long list sections; list virtualization (Section 5); no `backdrop-filter` on scrolling list rows; sticky headers via CSS only.

### 3.2 Overlay architecture (fix overlap, z-index, off-center, cut-off QR)

**Root cause:** an ancestor with `backdrop-filter`, `transform`, `filter` or `contain` becomes the containing block for `position: fixed` children and creates its own stacking context. A modal rendered inside a glass card gets clipped/offset and can sit under the topbar.

**Rules**
1. Add `<div id="overlay-root"></div>` as the last child of `<body>`. **Every** dialog, sheet, popover, dropdown, tooltip, toast, command palette and the loader renders through a **portal** into it. No exceptions.
2. Z-index scale (tokens; no raw numbers in components):
```css
:root{
  --z-base:0; --z-sticky:20; --z-dropdown:40;
  --z-scrim:60; --z-modal:61; --z-popover:70;   /* popover inside a modal sits above it */
  --z-toast:80; --z-tooltip:90; --z-loader:100;
}
```
3. Scrim covers the **entire viewport including topbar/sidebar/tab bar**: `position:fixed; inset:0; background: rgba(4,8,10,.55)`; only its **opacity** animates.
4. **Desktop (≥768px) dialog = centered**:
```css
.dialog{ position:fixed; inset:0; z-index:var(--z-modal); display:grid; place-items:center; padding:16px; }
.dialog__panel{ width:min(100%, var(--dialog-w,440px)); max-height:min(90dvh,760px); overflow:auto; border-radius:var(--r-xl); }
```
   **Mobile (<768px) = bottom sheet** (from 02). Popovers/dropdowns on desktop use collision-aware positioning (flip/shift) with the library already in the repo (Radix/Floating UI); on mobile they become sheets.
5. Dialog sizes: confirm 400, pay/QR 760 (landscape 2-column), forms 560, command palette 640.
6. Focus trap, `Esc` closes topmost only, focus returns to trigger, `aria-modal`. Locking scroll must not shift layout (3.4).

### 3.3 Visual stacking hygiene
Remove ad-hoc `z-10/z-50/z-[999]` classes. Remove `isolation:isolate`/`transform` on large layout wrappers unless needed. Sticky topbar uses `--z-sticky`; sidebar `--z-sticky`; page content `auto`.

### 3.4 No layout shift when overlays open (the "UI moves right" bug)
**Cause:** opening a dialog/dropdown locks body scroll → the page scrollbar disappears → viewport gets wider (~15px) → everything shifts. **Fix:** `html { scrollbar-gutter: stable; }` (3.1) so the gutter is always reserved. If the overlay library also injects `padding-right`/`margin-right` compensation (Radix `react-remove-scroll`), neutralize it:
```css
body[data-scroll-locked]{ margin-right:0 !important; padding-right:0 !important; --removed-body-scroll-bar-size:0px !important; }
```
**Verify (every phase):** in DevTools console on a long page:
```js
const el=document.querySelector('header, .topbar'); const a=el.getBoundingClientRect(); window.__a=[a.left,a.right];
// now open a dialog and a dropdown, then:
const b=el.getBoundingClientRect(); console.log('shift px:', b.right-window.__a[1], b.left-window.__a[0]); // must be 0
```
Also test: modal opened from a dropdown, closing with Esc, closing via backdrop, route change while open.

---

## 4. DESIGN SYSTEM v1.1 (deltas to 01 tokens)

### 4.1 Principles
Compact, calm, predictable: one place for each thing, same size for the same role, hierarchy through size/weight/opacity (not boxes), eye-focus area first (balance/amount), everything else quiet.

### 4.2 Density and type scale (apply app-wide; delete other sizes)
| Role | Desktop | Mobile |
|---|---|---|
| Page title | 24/600 | 20/600 |
| Card/section title | 15/600 | 15/600 |
| Body / row title | 14/500–600 | 14 |
| Row meta | 12.5/400 `--ink-1` | 12.5 |
| Caption / label | 11.5/500 `--ink-2` (uppercase **only** for sidebar section labels) | 11.5 |
| Metric L (hero amount) | 36/600 | 32/600 |
| Metric M (stat strip) | 22/600 | 20/600 |
| Button text | 14/600 | 14/600 |
| Spacing | page padding 24, card padding 16 (hero 20), gap 12 (16 between sections) | page padding 12, card padding 14, gap 10 |
| Row height | **56** (lists, settlements, notifications) / 44 (tables) | **52** |
| Controls | button 36, input 40, icon button 36 | 44 hit target (visual may be smaller, extend with `::after`) |
| Radius | controls 10, rows 12, cards 16, hero/dialog 24 | same |

Numbers: `.num { font-variant-numeric: tabular-nums; font-weight:600; letter-spacing:0 }`. Same font as text. Use the shared `formatINR` everywhere: show paise only when non-zero (`₹488.10`, `₹2,700`) and make that consistent across all pages (Settlements currently mixes `₹488` and `₹488.10`).
Letter-spacing reset: headings `-0.005em` max, everything else `0` (fix cramped titles).

### 4.3 Color roles (third color added)
```css
:root{
  --accent:#34d399;        /* emerald: primary actions, positive money, active nav */
  --accent-2:#8b93ff;      /* indigo: info, insight, links, secondary emphasis, chart series 2 */
  --accent-2-soft:rgba(139,147,255,.16);
  --warn:#fbbf24;          /* pending, budget warnings */
  --neg:#fb7185;           /* owe/negative/destructive */
}
```
Roles: **emerald** = do / money-in; **indigo** = learn / navigate / insight ("View", "Review", analytics, selected non-money items); **amber** = waiting; **rose** = owe/destructive; everything else neutral. Icon tiles/colored chips may use **only** these families (money = emerald, people & insight = indigo, time/pending = amber, system = neutral). No other hues except chart palette.

### 4.4 Glass v2 (more transparent, stronger reflection/refraction)
Replaces glass tokens in 01 §3. Keep blur moderate (refraction look comes from saturation, brightness, edge light and thickness, not huge blur).
```css
:root{
  --glass-underlay: rgba(8,12,14,.30);       /* keeps text contrast ≥ 4.5:1 over bright orbs */
  --glass-1-bg: linear-gradient(180deg, rgba(255,255,255,.055), rgba(255,255,255,.02));
  --glass-1-blur: blur(16px) saturate(190%) brightness(1.06);
  --glass-2-bg: linear-gradient(180deg, rgba(255,255,255,.085), rgba(255,255,255,.03));
  --glass-2-blur: blur(22px) saturate(200%) brightness(1.08);
  --glass-3-bg: linear-gradient(180deg, rgba(30,38,44,.62), rgba(16,22,26,.74));
  --glass-3-blur: blur(34px) saturate(190%) brightness(1.05);

  --edge-light: inset 0 1px 0 rgba(255,255,255,.38), inset 1px 0 0 rgba(255,255,255,.12);
  --edge-dark:  inset 0 -1px 0 rgba(0,0,0,.35);
  --thickness:  inset 0 14px 22px -16px rgba(255,255,255,.16), inset 0 -14px 22px -18px rgba(0,0,0,.35);
}
.glass{
  background-color: var(--glass-underlay);
  background-image: var(--glass-1-bg);
  -webkit-backdrop-filter: var(--glass-1-blur); backdrop-filter: var(--glass-1-blur);
  box-shadow: var(--edge-light), var(--edge-dark), var(--thickness), var(--shadow-1);
}
.glass::before{ /* specular rim: strong top-left, softer bottom-right */
  background: linear-gradient(140deg, rgba(255,255,255,.55), rgba(255,255,255,0) 28%, rgba(255,255,255,0) 62%, rgba(255,255,255,.22));
}
.glass::after{ /* soft sheen */
  content:""; position:absolute; inset:0; border-radius:inherit; pointer-events:none;
  background: radial-gradient(120% 80% at 0% 0%, rgba(255,255,255,.10), transparent 55%);
}
```
**Ambient v2** (so refraction is visible): 4 orbs — emerald top-left (.34), indigo top-right (.26), teal bottom-right (.22), violet bottom-left (.20) — static, in the fixed `.ambient` layer; no noise on mobile.

**Effects level setting** (Settings → Appearance & UI): `Rich | Balanced | Lite`, stored in localStorage, applied as `html.fx-rich|fx-balanced|fx-lite`. Defaults: desktop = Balanced; mobile low-end/`perf-lite` = Lite.
- **Lite:** no backdrop-filter, solid translucent fills.
- **Balanced:** Glass v2 as above (mobile blur radii 12/16/24 from 02).
- **Rich (desktop only, Chromium, `hover:hover`):** adds SVG refraction (01 Phase 7 filter) on topbar + centered dialogs only, and a cursor-following specular highlight (`--mx/--my` updated with `requestAnimationFrame` on the **single hovered hero panel/dialog only**). Auto-disables if frame time > 20ms.

---

## 5. NAVIGATION & RENDER PERFORMANCE (fix "lazy / laggy" — R2)

**R0 baseline:** build + start production; record in `PROGRESS.md` (Chrome Performance panel, 4× CPU throttle): sidebar click → first visual response, → skeleton, → data ready, INP, long tasks (>50ms) per route (Dashboard, Expenses, Groups, Group detail, Settlements, Analytics).

**Fixes (in this order)**
1. **Instant feedback:** on `pointerdown` of any nav item set the active state optimistically (local state / `useTransition`) and start the **top progress bar** (Section 8.3). Visual response must be < 100ms.
2. **Use real links everywhere:** `<Link href>` for navigation (sidebar, tab bar, More sheet, rows, buttons that navigate). No `router.push` inside `onClick` for plain links. Ensure prefetch is on (default in production). Also prefetch on hover/focus for sidebar items and on `touchstart` for rows.
3. **Persistent shell:** sidebar/topbar/providers live in `layout`, never remount per route, never refetch user/groups/profile on every navigation. Check for `template.tsx`, keys on layouts, or auth checks that re-run per page.
4. **Route-level skeletons:** add `loading.tsx` (or Suspense fallbacks) per route segment rendering a **page skeleton matching the final layout** inside the shell. The full-screen brand loader is for first boot only.
5. **Data layer:** use the existing cache library (React Query/SWR/Next cache). If none exists, add a tiny module-level cache with TTL 30–60s + stale-while-revalidate (no new dependency). Show cached data instantly, revalidate in background. Share data across pages (groups, balances, friends, profile) instead of refetching. Prefetch the likely next route's data on nav-item hover.
6. **Kill waterfalls:** replace sequential `await`/chained `useEffect` fetches with `Promise.all`; fetch on the server/loader where possible; avoid fetch-in-effect cascades.
7. **Debt simplification / "Calculating fair splits…":** this suggests heavy work on the main thread (1,949 expenses). Do not recompute on every navigation: memoize by group id + last-updated/hash, compute lazily, move heavy loops to a Web Worker or `requestIdleCallback` chunks, and cache the result. Never block rendering with it; show skeleton rows for debts and fill when ready. Do not change the algorithm itself.
8. **Bundle:** dynamic-import (`next/dynamic`, `ssr:false` where appropriate) charts, QR generator, command palette, emoji/avatar assets, export libs. Check the build output table for routes > 200 kB first-load and fix the worst offenders.
9. **Rendering:** virtualize/paginate lists > 50 rows (fixed row height); `React.memo` for rows; stable keys and callbacks; split context values (no single giant context that re-renders the world); debounce search 200ms + `useDeferredValue`; avoid inline object/array props in hot lists.
10. **CSS cost:** enforce the blur budget (≤ 8 visible backdrop-filter elements desktop, ≤ 4 mobile); rows are flat; `content-visibility:auto` on below-fold sections; no animating blur/shadows/layout.
11. **Fonts:** one family via the framework font loader, `display:swap`, latin subset only, preloaded.
12. **Hygiene:** remove `console.log`, fix the Next dev "1 Issue" (hydration/key warnings), no infinite render loops.

**Targets (production build, 4× CPU throttle):** nav click → visual response < 100ms; skeleton visible < 150ms; cached data < 400ms; INP < 200ms; no long task > 50ms during route change; scrolling at 60fps on the Expenses list.

---

## 6. LAYOUT SYSTEM (desktop landscape / mobile portrait — R4)

### 6.1 Rule
**Use width before height.** If there is horizontal room, place secondary content **beside** the primary content in a right rail instead of stacking and stretching. If the viewport is portrait/narrow, one column in priority order. Most-used data/actions must be visible without scrolling at 1440×900 and 390×844.

### 6.2 Breakpoints & containers
- Mobile < 768; Tablet 768–1023 (single column + 2-col grids inside); Desktop ≥ 1024; Wide ≥ 1280; XL ≥ 1536.
- Content max-widths: dashboards/analytics/groups **1440**, forms **1120**, reading/lists-only **960**, settings **1120**.
- Use **container queries** (`container-type: inline-size`) on cards/panels so components adapt to their own width (stat strip, rows, avatar stacks), not only the viewport.
- Phone in **landscape** (`max-height: 500px`): replace the bottom tab bar with a 64px left icon rail and use 2-column layouts.

### 6.3 Page templates (every page uses one)
1. **Dashboard template** (≥1024): stat strip (full width) → row A: chart (8 cols) + category donut/legend (4) → row B: recent activity (7) + debts/upcoming (5).
2. **List + Rail template** (Expenses, Settlements, Activity, Notifications, Group detail): main list (fluid) + sticky right rail 320–360px (summary, filters, quick actions). ≥1280 rail on; 1024–1279 rail collapses under the header as a compact strip; mobile rail content moves into sheets/filters.
3. **Form template** (Add expense, Split bill, Edit expense): form 7 cols + sticky live summary 5 cols; mobile = stepper/stacked with sticky bottom summary bar.
4. **Settings template**: vertical section nav 240px (sticky) + content in a 2-column field grid (field max-width 480; **never stretch inputs to 800px**); mobile = section list → section page.
5. **Detail template** (Expense detail): hero + sections (8) + sticky side panel (4); mobile stacked with sticky bottom action bar.

### 6.4 Tabs / filters
Segmented control with **no counts**; on overflow it scrolls horizontally with a fade mask on the clipped edge and auto-scrolls the active tab into view; labels shortened (Expenses · Balances · Members · Settings). On mobile show icons only when the icon is self-explanatory.

### 6.5 Stats presentation
Do **not** make a big card per number. Use a **Stat strip**: one glass panel, 3–4 stats separated by hairlines, each = caption (11.5) + value (Metric M) + optional one-line delta; desktop height ~72, mobile ~64 (single row; scroll-snap if > 3). Color encodes meaning (rose owe / emerald owed / neutral spend). The primary stat (net balance) is larger (Metric L) and left-aligned as the eye-focus anchor.

---

## 7. SHARED UX RULES

### 7.1 Names and identity (never show IDs)
```ts
export function shortName(full: string, taken?: Set<string>): string {
  const clean = full.replace(/\(.*?\)/g,'').replace(/guest_[\w-]+/gi,'').replace(/\s+/g,' ').trim();
  const [first = '', ...rest] = clean.split(' ');
  const last = rest[rest.length-1];
  let s = last ? `${first} ${last[0].toUpperCase()}.` : first;
  if (taken?.has(s) && last) s = `${first} ${last.slice(0,2)}.`;          // disambiguate
  if (taken?.has(s)) s = clean;                                            // last resort: full name
  return s.length > 16 ? s.slice(0,15) + '…' : s;
}
```
- Chips, rows, summaries use `shortName`; full name in `title`/tooltip and in the detail page. Members who left show muted "Left" tag, not "(removed)".
- **Anything matching `guest_*` or raw UUIDs is never rendered.** Avatar = initials (1–2 letters) on a deterministic neutral-tint glass chip; photo if available.

### 7.2 Remove predefined / prefilled data
Delete: default title "Restaurant Bill"; default items (Starters 350 / Main Course 720 / Drinks 280); Quick dishes with prices; default tax 5% and tip 10% (start empty/0 and hidden until "Add tax/tip"); price labels on Fast Presets (presets become **the user's own recent descriptions** from real history, or are removed); default bio "Splits on time • FairShare Member"; cartoon avatar presets (replace with initials/color options + upload/URL); placeholder UPI ID (9.5); any sample numbers shown as real. Placeholders (`e.g. Dinner`) in input placeholder text only. If the backend **requires** a value (e.g. category), default to the app's existing default value but render it muted until the user picks.

### 7.3 Ordering: non-group expenses last
```ts
export function sortGroups<T extends {id:string; isPersonal?:boolean; lastActivityAt?:string; name:string}>(g:T[]){
  return [...g].sort((a,b)=> (+!!a.isPersonal)-(+!!b.isPersonal)
    || (new Date(b.lastActivityAt??0).getTime()-new Date(a.lastActivityAt??0).getTime())
    || a.name.localeCompare(b.name));
}
```
Apply to: Groups page, every group select/picker (Add expense, Split bill, Reports scope, Analytics, Expenses filters, Settlements), command palette. Personal/non-group is always the **last** option, separated by a hairline and labeled "Personal (no group)". Default selected scope = the most recently active **group** or the group of the current context; Reports default = All.

### 7.4 No numeric counts on tabs/filters
Remove `(50)`, `(12)`, `(1)`, `(0)`, `(7)`, `(11)` from every segmented/tab/filter label. Allowed: a **6px dot** for unread/pending, and counts inside content headers where they carry information ("50 expenses" inside the list header).

### 7.5 Copy and text fixes
- Fix collapsed labels: find split spans / `gap` without spaces / negative `word-spacing` (e.g. "InvitePeople", "AddExpense"). Labels: "Invite people", "Add expense", "Group QR". Sentence case everywhere.
- Plain language: "Greedy cash-flow active" → remove; "9 Pending · Review →" → "9 transfers to settle"; "BILATERAL SETTLEMENT" → "Settle with"; "Syntax: item amount [group]" gone; "Live split breakdown" → "Summary".
- Icon-only when self-explanatory (search, bell, copy, share, delete, close, more); always `aria-label` + tooltip on desktop. Keep text labels for ambiguous actions and for primary buttons.
- Validation messages appear after blur/submit, never on a pristine form.

### 7.6 Keyboard navigation (desktop)
| Scope | Keys |
|---|---|
| Global | `⌘/Ctrl+K` command palette; `/` focus search; `?` shortcuts sheet; `n` new expense; `g` then `d`/`e`/`g`/`s`/`a`/`n` → Dashboard/Expenses/Groups/Settlements/Analytics/Notifications (sequence window 800ms) |
| Lists | `↑/↓` (or `j/k`) move focus (roving tabindex), `Enter` open, `e` edit, `Space` select |
| Tabs/segmented | `←/→`, `Home/End` |
| Menus/popovers | `↑/↓`, `Home/End`, typeahead, `Esc` |
| Dialogs | focus trap, `Esc` closes topmost, `Enter` triggers primary unless in a textarea |
| Forms | autofocus amount on `/expenses/new`; `Ctrl/⌘+Enter` submits; `Enter` on last field submits |
| Expense detail | `e` edit, `Delete` → confirm, `Esc` back |
Disable single-key shortcuts while typing in inputs/contenteditable. Add a visible **skip-to-content** link, a consistent `:focus-visible` ring (2px accent + 2px offset), and `kbd` hints inside tooltips and the palette (hidden on touch).

---

## 8. BRANDED LOADER + TOP PROGRESS (R5)

### 8.1 `<BrandLoader />` (first boot / auth / hard reload only)
Fixes the current loader being top-aligned and generic. Renders through the portal, `z-index: var(--z-loader)`, uses the same `.ambient` background so the handoff to the app is seamless.
```
container: position:fixed; inset:0; display:grid; place-items:center; min-height:100dvh;
stack (gap 20, align center):
  [ Lens 112px ]            glass level 2 circle, specular rim, soft sheen sweep every 2.4s
     ├ Owino logomark 48px  (existing mark)
     └ SVG ring r=54        track rgba(255,255,255,.08), arc gradient emerald → indigo (third color)
  "Owino"                   20/600
  Status line               13/400 --ink-1, cross-fades between REAL phases
  Progress bar              180×3px, fill via transform:scaleX (determinate by phase)
  Secure line               🔒-icon (Lucide Lock) + "Secure connection"  — render ONLY if window.isSecureContext
```
- **Phases are real**, driven by a tiny store updated by the actual boot steps: `session` → "Checking your session" (33%), `groups` → "Loading your groups" (66%), `balances` → "Calculating balances" (100%). Each phase shows ≥ 500ms for readability but never delays real completion beyond that. No fake progress.
- Don't mount the loader at all if boot finishes < 250ms. Once shown, keep ≥ 600ms (no flash). Exit: fade + scale .98, 220ms.
- Stall: after 8s, status becomes "Taking longer than usual…" and a **Retry** ghost button appears. Failure: ring/arc turn `--neg`, text "Couldn't load your data", buttons **Retry** and **Sign out**.
- Motion: ring arc rotates (`transform: rotate`, 1.4s linear) — spinners are allowed; lens sheen via `transform: translateX`; no other loops. Reduced motion: static ring at current progress + bar only.
```css
.loader-ring{ animation: spin 1.4s linear infinite; transform-origin:50% 50%; }
.loader-sheen{ position:absolute; inset:0; border-radius:inherit; overflow:hidden; }
.loader-sheen::after{ content:""; position:absolute; top:-20%; bottom:-20%; width:40%;
  background:linear-gradient(100deg, transparent, rgba(255,255,255,.22), transparent); animation: sweep 2.4s ease-in-out infinite; }
@media (prefers-reduced-motion: reduce){ .loader-ring,.loader-sheen::after{ animation:none } }
```
Replace the current "Calculating fair splits… FairShare • Debt Simplification Engine" screen entirely.

### 8.2 Page skeletons for route changes
Never show the full-screen loader on navigation. Show the shell + skeleton of the target page (rows/cards/chart placeholders at final dimensions, shimmer 1.4s) so there is zero layout shift on arrival.

### 8.3 `<TopProgress />`
2px bar fixed under the safe-area top, emerald→indigo gradient, `z-index: var(--z-loader)`; starts on nav-item `pointerdown`/link click (width eases to ~70% quickly then crawls), completes on route commit (100% then fade 200ms). Own implementation (~40 lines), transform-based, disabled under reduced motion (shows static brief bar).

---

## 9. PAGE SPECS

### 9.1 Group detail ("the bhikharis") — List + Rail template
- **Header (compact, 56):** back icon; group name (24); **avatar stack** (4 + "+8"); right: **Add expense** (primary), **Invite** (icon+label secondary), **⋯** menu (Group QR, Group settings, Export). Remove the separate "Settings" button (it's a tab) and the "Friends" chip.
- **Stat strip:** *Your balance* (primary, rose/emerald), *Group spend*, *To settle* ("9 transfers"). "50 bills across 12 members" becomes a caption.
- **Tabs:** Expenses · Balances · Members · Settings (no counts, scrollable on small screens).
- **Expenses tab (main):** filter row (search, Category, Person, Date) + "Involving me" toggle; month sticky headers; rows 56px: category icon chip, title, `Sumee T. paid ₹620 · 4 people`, right amount + `you owe`/`you lent`; rows where you're not involved render at 55% opacity with no amount and a small "Not involved" tag (not "—").
- **Right rail (≥1280, sticky):** one **Settle** card (merges "Your balance" and "Your standing"): your net, primary row "Pay Sumee T. ₹640 [Settle]" (opens Pay dialog), "All balances" link; then **Simplified debts** (top 5 + "View all"). On <1280 the rail becomes a collapsible strip above the list.
- **Remove from this page:** Quick Log + presets, duplicate balance cards, jargon.
- **Members tab:** rows with avatar + `shortName` + role chip (Admin) + overflow menu; admin actions in menu; never show guest IDs.

### 9.2 Expenses page
Header: title + one primary **Add expense** (desktop) — on mobile the FAB/tab-bar ＋ only. No Quick Log here. Export in the ⋯ menu. Filters in one compact glass bar (search · Category · Group · Date · Sort); mobile = chips opening sheets. Group filter uses `sortGroups` (personal last). Rows → `<Link href="/expenses/[id]">`.

### 9.3 Add expense page (`/expenses/new`) — Form template, fully redesigned
```
Desktop (7 | 5)                                              Mobile (stacked)
┌ New expense      [Simple | Itemized]  ───────────┐         Amount (big, autofocus, ₹)
│ [Title __________________] [₹ Amount ____ ]      │         Title
│ [Category ▾] [Date ▾] [Group ▾] [Paid by You ▾]  │         chips: Category · Date · Group · Paid by
│ Split  [Equal|Percent|Shares|Exact]              │         Split segmented
│ With   (A)(B)(C)(D)(+8)  Everyone · [Edit]       │         With: avatar stack · [Edit]
│ [Notes / receipt  (collapsed, “Add note”)]       │         sticky bar: summary + Save
└──────────────────────────────────────────────────┘
Summary rail (sticky): ₹ total · “₹X each · N people” · your impact · [Save]  (Ctrl+Enter)
```
- **Participants:** show **only selected** people as compact avatar+`shortName` chips (max 6 visible + "+N"), "Everyone" label when all selected; `Edit` opens a picker (popover desktop / sheet mobile) with search, Select all / Clear and checkboxes (full list lives only here). Unselected people are never shown on the page.
- **Allocations:** Equal split → one line "₹104 each · 12 people" (no 12 rows). Percent/Shares/Exact → rows for selected people only, short names, inline inputs, running total with remaining amount.
- **Defaults:** empty title/amount, payer = you, participants = existing default behavior (all members) shown collapsed; no red errors until touched/submitted; no prefilled sample values (7.2).
- Mode switch **Simple | Itemized** routes between `/expenses/new` and the itemized page, preserving the draft in `sessionStorage`; remove the separate "Itemized Bill Splitter" chip and the extra "Split Bill" button elsewhere.
- Save uses `ActionButton` (02), shows success per 02 §6B.

### 9.4 Expense Detail page (NEW — replaces the popup) `/expenses/[id]`, Edit `/expenses/[id]/edit`
Remove the popup/modal entirely. Row/list items link to the page (prefetch). Preserve list filters in URL params and restore scroll on back.
```
Desktop (8 | 4)                                                 Mobile
← Expenses / the bhikharis                [Edit] [⋯]           ← back · title · ⋯
┌ Hero (glass raised) ──────────────────────────┐              Hero: amount (32), title, chips
│ [cat icon] Dinner 26-10      ₹120   (36/600)  │              Your share (colored)
│ 27 Oct 2026 · the bhikharis · Equal           │              Split list (involved only)
│ Paid by (A) Manan S.   Your share ₹120 · owe  │              Notes / receipt (if any)
└───────────────────────────────────────────────┘              Activity (if any)
┌ Split · 4 people ─────────────────────────────┐              Sticky bottom bar: [Edit] [⋯]
│ (A) Manan S.   ₹120   Paid                    │
│ (V) You        ₹120   Owes ₹120  [Settle]     │              Right column (sticky):
└───────────────────────────────────────────────┘              Your impact · Settlement status
┌ Notes / Receipt  (only if present) ───────────┐              Actions: Duplicate · Copy breakdown · Delete
┌ History  (only if data exists) ───────────────┘              Info: created by · created · short ID (copy)
```
- Rows only for **involved** participants (not all 12). Status chips: Paid / Owes / Settled (use real status; unknown → omit).
- **Delete** → confirm dialog (centered; sheet on mobile), then navigate back with a toast. Keyboard: `e`, `Delete`, `Esc`.
- States: skeleton, not found (glass empty state + "Back to expenses"), no permission, error with Retry.
- **Edit** reuses the Add-expense composer prefilled; same layout; Save returns to the detail page.

### 9.5 Settlements + Pay dialog
- Page: List + Rail. Left: debts you owe and are owed (rows 56: avatar, name, direction, amount, action). Segmented **Your debts | All** (no counts). History below with status chips. Right rail ≥1280: summary (You owe / Owed to you), "Settle all" when ≥2 debts. No jargon header; "104 redundant transfers eliminated" stays only if computed.
- **Pay dialog (restyle the existing one; it is good):** **centered desktop dialog**, glass level 3, `--dialog-w: 760px`, **landscape 2 columns**; mobile = portrait bottom sheet.
```
Desktop: [ left 55%: “Settle with”, Sumee T., ₹2,700 (36/600), details, actions ]  [ right 45%: QR on white rounded card 240px, “Scan with any UPI app” ]
Mobile : handle · title · amount · [Pay with UPI app] primary · [Show QR] secondary · UPI ID row · [I've paid]
```
  - Desktop: QR visible by default, **no "Pay with UPI app" button** (deep links don't work on desktop); Mobile (`pointer:coarse`): deep link primary, QR secondary (reuse the **existing** UPI payload string).
  - "Already paid? Record settlement directly" becomes a ghost button **I've paid**. After it: the 02 §6A confirm/result flow.
  - Copy button uses the check-morph (02). QR card never clipped (portal + z-scale).
  - **Payee VPA:** the shown `fairshare.payee@okhdfcbank` looks like a placeholder. Show a UPI ID only if the receiver actually has one on file; otherwise show "Sumee hasn't added a UPI ID" with **Record payment manually**. Log this in `REPORT.md`.

### 9.6 Dashboard
Dashboard template. **Stat strip** (Net balance primary, You owe, Owed to you, This month — "—" when no baseline). Actions in header: Settle up (secondary), Add expense (primary; hidden on mobile). Quick Log lives **only here** (compact, presets = user's recents). FairScore becomes one compact card in the right column (ring 56px + score + "View"). Remove fabricated stats (01). Row B: Recent activity (compact rows) + Debts/upcoming.

### 9.7 Notifications (compact)
- Header: "Notifications" (24) + `Mark all read` (ghost icon + label) + ⋯ (Clear all → confirm dialog). No red "Clear all" button.
- Filters: segmented **All · Unread · Requests · Settlements · Groups** (no counts; unread dot allowed).
- Row **56px**: 32px icon chip, title 14/600 + one-line detail 12.5 (ellipsis), right: relative time (12, `--ink-2`; absolute date in tooltip), unread = 6px accent dot at the far left. Primary action inline as a compact button (e.g. **View**), delete = icon button on hover (desktop) / swipe (mobile). Card padding 0 12px; list divided by hairlines inside one glass panel; no per-item card boxes.
- Layout: list max-width 960; on ≥1280 add a small right rail card "Notification settings" (links to Settings → Alerts & Rules). Empty state compact.

### 9.8 Activity feed
Group by day with sticky day headers; rows 52px: icon chip (neutral glass tinted by type family), sentence with the actor in 600 weight, group chip, time; amounts right-aligned **adjacent to content max-width 960** (don't stretch to full width). Filters: segmented on top (no counts) or left rail on ≥1280. Use virtualization.

### 9.9 Settings
Settings template: left vertical nav (Profile & identity · Payments & splits · Alerts & rules · Appearance & UI · Security & data), content 2-column field grid, field max-width 480. **Sticky save bar** appears only when the form is dirty (Discard · Save). Identity card compact (avatar 48 + name + email + handle); remove default bio; replace cartoon avatar presets with initials+color swatches, Google photo, upload/URL. Appearance & UI includes **Effects: Rich/Balanced/Lite**, Haptics toggle, Reduce motion override.

### 9.10 Other pages
Groups list (cards → compact rows with avatar stack, last activity, your balance; personal last), Reports, Analytics, FairScore, Budgets, Recurring, Currency, Friends: apply templates (6.3), stat strip (6.5), no counts, no duplicate CTAs, glass migration (Section 11). Remove Export from Analytics (Reports owns export).

---

## 10. NAVIGATION & ROUTES

- Create `lib/routes.ts` (single map: dashboard, expenses, expenseNew, expenseDetail(id), expenseEdit(id), splitBill, groups, groupDetail(id), settlements, friends, analytics, reports, fairscore, budgets, recurring, currency, activity, notifications, settings). **Read the actual route files** to set the real paths; don't guess.
- Sidebar, tab bar, **More sheet**, command palette, avatar menu and notification links **all import from this map**. Fix every More-sheet item to its correct page, close the sheet on navigate, show active state. Profile row → Settings (Profile & identity).
- **Mobile More sheet:** remove the hamburger (More lives only in the tab bar). Tiles: 3 columns, icon + short label, icon colors from the 3 families (money = emerald: Settlements, Budgets, Currency; people & insight = indigo: Friends, Analytics, Reports, FairScore; time = amber: Recurring, Activity; Settings = neutral). Sign out as the last ghost row with safe-area padding (not cut off).
- Mobile top bar: title/logo left; search, bell, avatar right (3 icon buttons max).
- Link audit script (dev): iterate `routes.ts` and verify every nav href resolves (no 404) — list failures in `REPORT.md`.

---

## 11. GLASS MIGRATION AUDIT (R3 + R6)
Search and replace old styling with `GlassPanel`/primitives: `bg-[#`, `bg-black`, `bg-zinc-*`, `bg-slate-*`, `border-green-*`, `border-emerald-*`, `ring-emerald-*`, `shadow-[`, custom `rounded-[`, inline `style={{ background`, raw hex/rgba in components. Known offenders to convert: Activity filter pills, Notification card, Settings cards/tabs/identity card, Group stat cards and rails, New-expense panels and member chips (bright green chips → neutral glass chips with accent ring only when selected), Settlements rows (remove green outlines), debt rows, Friends cards, More-sheet tiles, loader, tooltips, popovers, toasts. Panels never use a red border except an **actual** error state.

---

## 12. DEDUP / MISPLACEMENT TABLE (apply)
| Element | Keep only in | Remove from |
|---|---|---|
| Quick Log + presets | Dashboard | Expenses, Group detail |
| Balance summary | Group Settle card (rail) | duplicate "Your balance"/"Your standing" cards |
| Add expense CTA | Desktop page header; mobile tab-bar ＋ | duplicate header buttons on mobile, extra in rails |
| Group settings | Group "Settings" tab | header Settings button |
| Group QR / Invite | Invite button + ⋯ menu | multiple duplicate QR buttons |
| Itemized splitting entry | Mode switch in Add expense | "Split Bill" header button, "Itemized Bill Splitter" chip |
| Export | Reports, Expenses ⋯ | Analytics |
| Settle up | Dashboard, Settlements, Group Settle card | stray settle buttons in unrelated pages |
| More/menu entry (mobile) | Tab-bar More | hamburger |
| Notifications | Bell + Notifications page | any secondary duplicate list |
| FairScore | FairScore page + 1 compact dashboard card | topbar chips, second dashboard card |

---

## 13. ACCESSIBILITY & QUALITY BAR
Contrast ≥ 4.5:1 on the brightest orb area (Glass v2 underlay exists for this); `:focus-visible` everywhere; targets ≥ 44px on touch; icon buttons have `aria-label`; dialogs `aria-modal` + focus trap; reduced motion/transparency respected; no layout shift on overlay open (3.4); no horizontal page scroll at any width; keyboard-only walkthrough of Add expense → Save → Detail → Edit → Delete works.

---

## 14. EXECUTION PHASES (commit after each)

**R0 — Recon & baseline (no UI changes).** Confirm framework; production-build baseline metrics (Section 5); scroll audit list (3.1); z-index/`fixed` audit; route map; glass migration grep list; fill `REPORT.md` sections: *Scroll*, *Overlays*, *Performance baseline*, *Routes*, *Duplicates*, *Backend questions*.

**R1 — Foundations.** Scroll architecture, scroll-lock cleanup, `scrollbar-gutter`, `#overlay-root` + portals for all overlay primitives, z-index tokens, centered desktop dialog + mobile sheet, layout-shift verification (3.4).

**R2 — Navigation performance.** Items 1–12 of Section 5, `TopProgress`, `loading.tsx` skeletons, caching, debt-simplification memoization, bundle splitting, virtualization. Re-measure and record before/after in `PROGRESS.md`.

**R3 — Design system v1.1.** Density/type scale, number typography, color roles + `--accent-2`, Glass v2 + ambient v2, fx levels, shortName, sortGroups, segmented without counts, stat strip, list row, compact notification row primitives, kbd/keyboard layer (7.6), glass migration of primitives.

**R4 — Layout system.** Page templates, container queries, sticky sidebar/topbar, phone-landscape rail, width rules.

**R5 — Loader & states.** `BrandLoader`, skeletons per route, error/empty states, `TopProgress` wired.

**R6 — Pages (in order):** Group detail → Add expense → Split bill (Itemized) → **Expense detail + edit pages (new routes)** → Settlements + Pay dialog → Notifications → Activity → Settings → Dashboard → Groups list → Expenses → Reports/Analytics/FairScore/Budgets/Recurring/Currency → Friends → Auth/Landing → Mobile More sheet + nav + routes (Section 10).

**R7 — Dedup & data cleanup.** Section 12 table, predefined data removal (7.2), copy fixes (7.5), counts removal (7.4), group ordering everywhere (7.3).

**R8 — QA.** Viewports: 1440×900, 1280×720, 1024×768, 768×1024, 430×932, 390×844, 360×640, phone landscape 844×390. Checks: no horizontal scroll; layout-shift = 0 px on every overlay; scroll works on every page (mouse wheel, touch, keyboard, after closing dialogs); keyboard-only pass; production-build perf targets (Section 5) recorded; Lighthouse desktop Perf ≥ 85 / A11y ≥ 95, mobile Perf ≥ 80; no console errors; every nav link resolves; every overlay is centered/unclipped; no `guest_` or UUID text in the DOM (search the DOM); no predefined values anywhere (fresh account walkthrough).

---

## 15. FORBIDDEN LIST (adds to 01 and 02)
Full-screen loader on route changes; fake progress; modals rendered inside glass parents (no portal); raw z-index numbers; `overflow:hidden` on `html`/`body`/layout roots; JS smooth-scroll libraries; `100vh`; counts on tabs; mono font for amounts; internal IDs or `guest_*` strings in UI; predefined sample values; stretching inputs/cards to full width on wide screens; a card per single number; red borders on pristine forms; separate popup for expense details; duplicate CTAs listed in Section 12; business-logic changes.

---

## 16. DEFINITION OF DONE
- [ ] Branded centered loader replaces the old one; route changes use skeletons + top progress.
- [ ] Window scroll works everywhere, including after closing any overlay; no JS smooth-scroll lib; scroll health check silent.
- [ ] Opening any dialog/dropdown/sheet shifts the layout by **0px**.
- [ ] All overlays portal to `#overlay-root`, use the z-scale, are centered on desktop (landscape layouts) and sheets on mobile; QR/Pay dialog fully visible above the topbar.
- [ ] Production-build navigation meets Section 5 targets (before/after in `PROGRESS.md`).
- [ ] Expense Detail and Edit are real pages; popup removed.
- [ ] Non-group expenses last in every group list/select; short names only; no IDs; no predefined data; no tab counts.
- [ ] Every page uses a template, density scale and Glass v2; no leftover old-style cards.
- [ ] Dedup table fully applied; More sheet links all correct and from `routes.ts`.
- [ ] Keyboard navigation (7.6) implemented; Effects level setting works.
- [ ] `lint`, `typecheck`, `build` pass; `REPORT.md` complete (backend/VPA/pagination questions listed).

**Final response (max 30 lines):** per-phase summary, before/after perf numbers, files created, the scroll and overlay root causes you actually found, `REPORT.md` items needing my decision, anything skipped and why.

Start with **R0 now**. Do not ask questions unless a phase is blocked.
