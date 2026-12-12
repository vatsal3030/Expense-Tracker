# Owino — Performance + Polish Master Prompt (for the coding agent)

> Paste **Section A (kickoff)** into the agent first. Then feed it **one phase at a time** (B → C → D → E). Do not give it everything at once: a smaller model follows ordered, verifiable steps far better than one giant brief.

---

## What the logs actually say (my diagnosis — the agent must verify, not assume)
| Evidence in your logs | What it means |
|---|---|
| `GET /groups 200 in 115ms`, `GET /spending 200 in 109ms` | **Page navigation itself is fast.** Next.js serves routes in ~100 ms. The delay you feel is the screen waiting for API data. |
| `GET /api/dashboard/daily-pulse/today 304 21967 ms`, `/api/groups 14710 ms`, `/api/auth/me 12138 ms`, `/api/dashboard/summary 11192 ms` | **The backend is the bottleneck: 2–22 s per request.** |
| Almost every response is **304** yet still takes seconds | The server does *all the work first* and only then compares the ETag. A 304 saves bandwidth, not time. |
| Times form a staircase: 2.1 → 2.2 → 2.6 → 4.2 → 8.4 → 9.4 → 11 → 12 → 14 → 22 s | Requests are **queueing** behind something with little capacity (database connection pool, or every request re-doing the same slow auth/user lookup). |
| `/api/auth/me` = 12,138 ms first, then **1.3 ms** | First call is cold and slow; once cached it is instant. Other requests waited on that same cold path (no request de-duplication). |
| Dashboard fires ≥ 11 calls at once; `auth/me` twice, `friends` ×3, `true-spend` for two date ranges | Too many parallel calls, many duplicated, each paying the auth + DB cost. |
| `Add expense` takes ~10 s to update the UI | The POST probably waits for notifications, activity log, cache, push and socket work before replying, then the client refetches *everything*. |
| Running `next dev` + `tsx watch` | Dev mode is slower and noisy, but **not 20 s slow**. Always benchmark a production build too. |
**Ranked hypotheses (confirm with measurements in Phase B):** (1) auth verified over the network on every request + user upsert on every request; (2) database far from the server (each query pays a long round-trip, and routes run 10–30 queries one after another); (3) tiny DB connection pool so concurrent requests serialise; (4) no real caching, so heavy aggregates (true-spend, summary, pulse, groups) recompute on every request; (5) missing indexes / N+1 queries; (6) writes doing side-effects before responding; (7) frontend has no shared data cache, so each page refetches and shows blank.
I cannot see your server code, so these are informed guesses. **Phase B exists to prove which ones are true.**

### 3 quick checks you can do now (5 minutes)
1. `npm run build` then `npm run start` (in client) and run the server without `watch`. Compare timings with dev.
2. Look at your `DATABASE_URL` host/region (Supabase project region) vs where the server runs. Far apart = slow every query. Use the pooled connection string (port 6543, `pgbouncer=true`).
3. Check the server log for "Redis connected". If it says disconnected/fallback, your L2 cache is not active.

---

## A. Kickoff prompt (paste first)
```
You are optimising Owino (Next.js 16 client + Express/Prisma server + Supabase + optional Redis).
GOAL: lightning-fast UX. User time is priority one.
HARD TARGETS (production build, mobile Lighthouse, warm cache):
- Route change shows content or skeleton in < 100 ms; real data < 300 ms when cached.
- "Add expense" submit -> UI updated in < 500 ms.
- API p95 < 300 ms warm, < 800 ms cold. No endpoint over 1 s.
- Dashboard makes <= 2 API calls on load (today ~11).
- Lighthouse mobile Performance >= 85, LCP < 2.5 s, INP < 200 ms, CLS < 0.05.
RULES:
1. MEASURE FIRST. Do not change code in Phase B except instrumentation. Report a table before fixing anything.
2. One change at a time. After each change re-measure and record before/after.
3. Do NOT change business logic or money math (True Spend, Safe-to-Spend, splits, debt simplification). Existing tests must pass; add tests for anything you touch.
4. Keep all features working. No commits unless I say so.
5. If unsure, STOP and ask. Show evidence (numbers, command output), not claims.
6. Work in the phases I send. Finish a phase, report, wait.
```

---

## B. Phase 1 — Measure (instrumentation only)
Tell the agent to do exactly this and report the tables.
1. **Server timing middleware** (behind `PERF_DEBUG=1`): for every request log `route | total ms | auth ms | #prisma queries | prisma ms | cache hit/miss`. Also send a `Server-Timing` header.
2. **Prisma query log**: enable `log: [{ emit: 'event', level: 'query' }]`, print `duration` and query count per request; flag any request with > 8 queries or any query > 100 ms.
3. **DB round-trip test**: run `SELECT 1` 20 times sequentially, print min/avg/max. Print the DB host (mask password) and the server's region/location. Do the same via the pooled and direct URLs.
4. **Auth timing**: time the token verification step and the "find/create user" step separately.
5. **Redis**: print connected/disconnected, hit ratio per cache key prefix.
6. **Client**: count API calls per page on first load (Network tab or an axios interceptor log). List duplicates. Run `next build` and capture the route table sizes (`First Load JS`).
7. **Lighthouse** (mobile) on `next build && next start` for `/dashboard`, `/groups`, `/groups/[id]`, `/expenses/new`, `/spending`.
**Output:** (a) endpoint table `endpoint | total | auth | queries(count/ms) | cached?`; (b) DB RTT; (c) duplicate-call list; (d) Lighthouse scores; (e) **the agent's ranked conclusion about the real bottleneck**. Stop and wait.

---

## C. Phase 2 — Backend fixes (in this order; re-measure after each)
**C1. Auth: stop calling the network per request.**
- Verify the Supabase JWT **locally** (`jose`: `createRemoteJWKSet` for asymmetric keys, or the JWT secret for HS256 — use what the project is configured with). No `supabase.auth.getUser()` per request.
- Cache the resolved internal user in an in-memory LRU (60 s TTL) keyed by `sub`. Do **not** upsert the user on every request; only on first login/profile change.
- **Single-flight**: concurrent requests for the same user share one in-flight promise.
```ts
const inflight = new Map<string, Promise<unknown>>();
export function singleFlight<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const p = inflight.get(key) as Promise<T> | undefined;
  if (p) return p;
  const created = fn().finally(() => inflight.delete(key));
  inflight.set(key, created);
  return created;
}
```
- Target: auth overhead < 5 ms warm.

**C2. Database connection + queries.**
- One Prisma client singleton. Use the **pooled** connection string with a sensible `connection_limit` (≥ 5; follow Supabase pooler guidance). Confirm the pool is not size 1.
- Co-locate: server and DB in the same region (for production, run the API in the same cloud region as the Supabase project). Report the numbers.
- Replace sequential awaits with `Promise.all` where queries are independent.
- Remove N+1: use `groupBy`/aggregates/`select` (never `include` everything). Select only fields the UI shows.
- Add indexes where `EXPLAIN ANALYZE` shows scans. Candidates: `Expense(paidById, date)`, `Expense(groupId, date)`, `ExpenseShare(userId, expenseId)`, `Settlement(groupId, status)`, `Notification(userId, createdAt)`, `GroupMember(userId)`, friendship pair columns. Add via a Prisma migration (not `db push`).

**C3. Make 304 actually fast (version-based ETags).**
Keep a per-user **data version** (Redis `INCR ver:{userId}`; in-memory fallback). Compute ETag from `{route, params, version}` and answer `304` **before running any query**.
```ts
const v = await getUserVersion(userId);
const etag = `W/"${routeKey}-${v}-${hash(req.query)}"`;
if (req.headers['if-none-match'] === etag) return res.status(304).end();
// ...compute, then res.set('ETag', etag).set('Cache-Control','private, max-age=0, must-revalidate').json(data)
```
Bump the version of **every affected user** on writes (expense create/update/delete, settlement, import, member change — for group writes bump all members). Result: unchanged data returns in ~2 ms.

**C4. Redis/L1 caching only where it pays.**
Cache: dashboard summary, true-spend, safe-to-spend/pulse, spending-trend, leaks, groups list (light), notifications unread count. Key: `u:{userId}:v{version}:{name}:{paramsHash}`; TTL 60–300 s; single-flight on miss; never scan/delete by pattern (versioned keys expire on their own). **Do not** cache auth, settlement confirmations or anything where stale money data could mislead; those recompute on invalidate.

**C5. Consolidate endpoints.** Add `GET /api/dashboard/overview` returning `{ summary, trueSpend, dailyPulse, trend, leaks, unreadCount }` computed in parallel and cached as one object. Keep old endpoints working; the client switches to the new one. Same idea for group detail (`/api/groups/:id/overview`).

**C6. Fast writes.** `POST /expenses` (and settlements, imports): do validation + DB transaction, **respond immediately** with the created record and the changed balances, then run activity log, notifications, push, socket emit and cache-version bump **after the response** (`setImmediate`/queue; BullMQ if Redis is present). Return `201` in < 300 ms.

**C7. Pagination & payload.** Group expenses: cursor pagination (30 per page), server-side search/filters, `select` minimal fields. Remove "Load all 1949" as a default; keep as an explicit export only. Enable response compression (gzip/brotli).

**Report after C:** the same endpoint table, now with before/after columns.

---

## D. Phase 3 — Frontend speed
**D1. One data layer.** Add TanStack Query (or SWR) at the layout level. A single query-key factory. Defaults: `staleTime 30–60 s`, `gcTime 10 min`, `refetchOnWindowFocus false`, `placeholderData: keepPreviousData`, `retry 1`. All screens read through hooks; no raw `useEffect` fetches. Persist the cache (IndexedDB via `persistQueryClient`) so reopening the app paints instantly from the last data and refreshes in the background.
**D2. Navigation feels instant.** Keep sidebar/top bar/dock in the root layout so they never remount. Add `loading.tsx` with shape-matched skeletons per route. Prefetch on `pointerenter`/`touchstart` and when links enter the viewport (`<Link prefetch>` **plus** `queryClient.prefetchQuery` for that page's data). Do not block page render on `/auth/me`: render the shell from the cached session and hydrate the user in the background.
**D3. Optimistic UI.** Add expense: navigate immediately, insert into the lists optimistically, roll back with a toast on failure, invalidate only the keys that changed (dashboard overview, that group, that friend). Same for settle, delete, edit.
**D4. Fewer, lighter renders.** Virtualise lists over ~50 rows (`@tanstack/react-virtual`/`react-virtuoso`), memoise row components, debounce search (200 ms), throttle socket-driven updates, split large page components.
**D5. Bundle.** `@next/bundle-analyzer`; dynamic-import heavy, below-the-fold or interaction-only code (charts, QR, PDF/CSV export, command palette, receipts, animation libraries); `experimental.optimizePackageImports` for MUI icons, lucide, recharts; load fonts via `next/font` with `display: swap`; use `next/image`; convert big client pages to server components where possible. Target ≤ 200 KB gzip first-load JS per route.
**D6. Rendering cost.** `backdrop-filter` only on dock/top bar/sheets (E2) — rows and cards use flat surfaces; reduce blur radius on mobile; avoid animating anything except `transform`/`opacity`.
**Report after D:** per-route first-load JS before/after, Lighthouse before/after, and a screen recording or timing of: dashboard → groups → spending → add expense → submit.

---

## E. Phase 4 — UI polish (colour, spacing, readability)
### E1. Why it looks "1900s black and white" (and the fix)
The all-monochrome direction removes the cues that make a finance UI scannable and pleasant. **Revision (supersedes the "no colour" rule in DESIGN.md §0, §2, §7):** keep the neutral dark base, add **one accent colour driven by a single variable**, soft semantic tints, and a small category palette.
```css
:root {
  /* change ONE line to re-theme the whole app */
  --accent-h: 252; --accent-s: 90%; --accent-l: 68%;           /* default: iris/violet */
  --accent: hsl(var(--accent-h) var(--accent-s) var(--accent-l));
  --accent-strong: hsl(var(--accent-h) var(--accent-s) 58%);
  --accent-soft:   hsl(var(--accent-h) var(--accent-s) var(--accent-l) / .14);
  --on-accent: #0A0A0A;                                          /* test contrast >= 4.5:1 */
  --bg: #0A0A0B; --surface: #111113; --surface-2: #17171A; --surface-3: #1F1F23;  /* neutral zinc, NO blue tint */
  --line: rgba(255,255,255,.08); --text: #F4F4F5; --text-2: #B4B4BC; --text-3: #8A8A93;
  --credit: #4ADE80; --credit-soft: rgba(74,222,128,.14);
  --debt:   #FB7185; --debt-soft:   rgba(251,113,133,.14);
  --pending:#FBBF24; --pending-soft:rgba(251,191,36,.14);
  /* categories (charts, icons, dots) */
  --cat-1:#8B8CFF; --cat-2:#34D399; --cat-3:#F59E0B; --cat-4:#F472B6; --cat-5:#38BDF8; --cat-6:#A3E635; --cat-7:#FB923C; --cat-8:#94A3B8;
}
/* Presets: violet 252/90%/68% · teal 172/66%/50% · amber 38/92%/56% · rose 350/89%/66% — swap the 3 numbers only. */
```
Rules: **Primary button** = `--accent` fill + `--on-accent` text. **Secondary** = neutral glass. Active nav item, focus ring, selected chip, progress fills, links use accent. Money amounts get **soft pills** (`--credit-soft` / `--debt-soft`) with coloured text, sign and label. Category icons/dots/charts use `--cat-*`. Nothing hard-codes a hex; everything reads variables. Add a tiny theme switcher in dev to preview presets.

### E2. Visible bugs in your screenshots (fix list)
| Where | Problem | Fix |
|---|---|---|
| Friends → invite bar | "Copy" button is a blank white block (text invisible) | Primary text colour must be `--on-accent`; add a Storybook/visual test for every button variant on every surface |
| Landing hero | Blank white square instead of logo/icon in the simulator card | Render the real icon with correct fill |
| Bottom-left **"1 Insight ✕"** orange pill | Floats over the sidebar user area on every page | Remove as an overlay. Show insights as a dismissible card on Home or inside the bell menu |
| Page header + subtitle | Large title + long grey sentence on every page | Title only (22–24px); subtitle only where it adds information; header ≤ 64px |
| Stat cards (Home, Group, Groups) | ~165px tall, ~28px radius, huge padding | Height 84–96px, padding 14–16px, radius 14–16px, number 24–28px |
| Top bar | Boxed 80px bar with big radius and margin | Flush sticky bar 56px, radius 0, bottom hairline |
| Sidebar | Items ~50px tall, big gaps | 40px items, 4px gaps, 20px group gaps; collapsible; user chip pinned bottom |
| Group ledger rows | ~85px tall, date block + icon + text spread out | 56–60px rows: date · icon · title/meta · amount; "Load next 30" (not "Load all 1949") |
| Empty states (Friends) | 430px tall card for one sentence | ≤ 220px; one line + one action |
| Groups sidebar | Promo cards ("Debt Simplification Hub", "Switching from Splitwise?") eat the fold | Move to one dismissible card or the "⋯" menu |
| Tabs (This Month / Budgets / Timeline / Insights) | Unclear purpose | Keep only tabs with distinct content; use clear labels ("Overview", "Budgets", "All expenses", "Insights") |
| Copy | "Exact mathematical splits with zero calculation errors", "Personal spend telemetry", "DPDP privacy sovereignty", "Greedy DAG Engine Active", "Permanent Container" | Plain words: "Split exactly", "Your spending, clearly", "Your data stays yours", "Fewer payments", "Personal expenses" |
| Reports | No category filter; row has no link to detail | Add category/group/payer filters; whole row opens the expense; dense 44px table |

### E3. Spacing system (apply everywhere)
4-pt scale. Page padding **12 mobile / 20 desktop** (not 32–40). Section gap **16** (not 24–32). Card padding **12–16**. Card gap **8–12**. List row **56** (desktop) / **60** (mobile touch). Button heights **36 (sm) / 40 (md) / 48 (primary mobile)**; icon-only buttons 36–40. Radius: chips 8 · inputs 10–12 · rows/cards 14–16 · sheets 20–24 (never 28+ on small cards). Content max-width **1280**; use 2 columns (8:4) on ≥ 1024. **Rule of thumb: any day-to-day task (add, settle, check balance) must be reachable without scrolling on a 390×844 screen.**

### E4. Accessibility & delight (cheap wins)
Min text 13px (12px only for captions); contrast ≥ 4.5:1; every icon-only button has `aria-label` + tooltip; focus ring visible; no hover-scale; `sonner` toasts; success/error micro-interactions per the motion spec; skeletons instead of spinners; keyboard shortcuts (⌘K, N for new, Esc back).

---

## F. Verification checklist (agent must attach evidence)
- [ ] Endpoint table before/after; no endpoint > 1 s; dashboard ≤ 2 calls.
- [ ] 304 path returns in < 20 ms (shown by log).
- [ ] Add expense: submit → UI update < 500 ms (screen recording or timing log).
- [ ] Lighthouse mobile ≥ 85 on 5 key routes; first-load JS ≤ 200 KB gz.
- [ ] Money totals identical before/after (run existing tests + compare 3 sample users' dashboard JSON).
- [ ] Every button variant readable on every surface; accent changes by editing one line.
- [ ] 390×844: Home, Add expense, Settle fit the main task above the fold.
- [ ] No commits made.
