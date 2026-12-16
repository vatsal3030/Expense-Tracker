# Owino (FairShare) — Ink & Ledger Design System (v4)

Canonical UI tokens, surface depth, semantic money color rules, 3-font typography scale, receipt paper moments, glass rules, and motion primitives.

> **Unified Identity:** Both the public landing route (`/`) and the authenticated app share the **Ink & Ledger** aesthetic — deep ink-green surfaces, mint credit, coral debt, marigold pending, and perforated receipt paper reserved strictly for moments of record. Landing-specific layout rules remain in [docs/landing.md](landing.md).

---

## 1. Color Tokens (`client/src/styles/tokens.css`)

| Role | Token | Value | Usage |
| :--- | :--- | :--- | :--- |
| Base Canvas | `--canvas` | `#060A08` | Deep ink-green page background (`html`, `body`) |
| Primary Card Surface | `--surface-1` | `#0B110E` | Cards, ledger containers, panels |
| Nested Surface | `--surface-2` | `#111915` | Inputs, selects, nested controls, secondary buttons |
| Hover Surface | `--surface-3` | `#18221D` | Row hover, interactive elevation |
| Active / Elevated Surface | `--surface-highest` | `#1F2B25` | Active tab pills, elevated chips |
| Overlay Surface | `--surface-overlay` | `rgba(11, 17, 14, 0.88)` | Floating sheets, modals, popovers |
| Subtle Hairline | `--line-subtle` | `rgba(232, 245, 238, 0.07)` | Dividers, glass nav bottom borders |
| Default Hairline | `--line` | `rgba(232, 245, 238, 0.12)` | Card and input borders |
| Hover Hairline | `--line-hover` | `rgba(232, 245, 238, 0.22)` | Focused/hovered outlines |
| Primary Ink | `--text-1` | `#F2F7F4` | Headings, hero balances, neutral spend amounts |
| Secondary Ink | `--text-2` | `#B6C2BB` | Subtitles, row metadata, labels |
| Muted Ink | `--text-3` | `#8A978F` | Captions, hints (floor: 12px badges, 13px mobile meta) |
| Brand Primary / Credit | `--brand-primary` / `--money-credit` | `#2FD39A` | Mint fill CTAs, owed-to-you balances, settled ticks |
| Brand Text on Mint | `--brand-primary-fg` | `#04130D` | High-contrast ink on mint buttons |
| Debt / Outflow | `--money-debt` | `#FF7A6B` | "You owe" balances, destructive errors, over-budget |
| Pending / Caution | `--status-pending` | `#FFC247` | Awaiting confirmation, 80–100% budget cap, uncertain receipt fields |
| Insights / Analytics | `--accent-2` | `#818CF8` | Analytics & informational series only |
| Chart Palette | `--chart-1..8` | `#2FD39A`, `#5EEAD4`, `#818CF8`, `#FB923C`, `#F472B6`, `#FFC247`, `#38BDF8`, `#A78BFA` | `OwinoChart.tsx` (`Chart.js`) |

User-selectable accent presets live in `client/src/providers/ThemeProvider.tsx`.

---

## 2. Semantic Money Color Rules

| Situation | Color Token | Format |
| :--- | :--- | :--- |
| Net balance positive / "owed to you" | `--money-credit` (`#2FD39A`) | Prefix with `+` |
| "You owe" / negative balance | `--money-debt` (`#FF7A6B`) | Prefix with `−` |
| Spend, expense total, True Spend | `--text-1` (`#F2F7F4`) | **Neutral** — never green, never red |
| Pending confirmation, budget 80–100%, uncertain scan field | `--status-pending` (`#FFC247`) | Pair with text label/badge (never color alone) |
| Budget over 100% | `--money-debt` (`#FF7A6B`) | Pair with explicit over-cap label |
| Primary button (one per view) | `--brand-primary` fill, `--brand-primary-fg` text | Minimum `44px` height on mobile |
| Secondary button | `--surface-2` fill, `--line` border | Crisp neutral action |

Active nav item convention: `2px` left bar in `--money-credit` paired with `--surface-2` background.

---

## 3. Receipt Paper Moments

Light paper contrast is reserved strictly for **moments of record** — settlement confirmations (`ResultSheet.tsx`), receipt scan review/verification (`ReceiptScanSheet.tsx`), printable reports (`@media print`), and shareable trip/summary cards. Never use paper styling for ordinary list cards.

| Token | Value | Role |
| :--- | :--- | :--- |
| `--paper` | `#F3F7F2` | Receipt paper background |
| `--paper-muted` | `#DBE5DD` | Subtle paper bands / borders |
| `--paper-ink` | `#0B1F1A` | Primary dark ink on paper |
| `--paper-sub` | `#3B554D` | Labels and secondary metadata on paper |
| `--paper-debt` | `#C43728` | AA-contrast coral for warnings/errors/mismatches on paper |

Wrap paper cards with `<ReceiptEdge position="top" />` and `<ReceiptEdge position="bottom" />` (`client/src/components/ui/ReceiptEdge.tsx`) for the signature perforated torn-paper edge.

---

## 4. Background Depth, Cards & Glass Rules (`client/src/app/globals.css`)

- **Ambient Ink Canvas:** Fixed dual radial gradients (`rgba(47, 211, 154, 0.10)` top-left, `rgba(129, 140, 248, 0.05)` top-right) over `--canvas`.
- **Grain Overlay:** Ultra-subtle `3%` inline SVG `feTurbulence` data URI on `body::before` (`pointer-events: none; position: fixed; inset: 0; z-index: 0; opacity: 0.03;`). Suppressed in `@media print`.
- **Gradient-Border Card (`.card`):** Opaque `--surface-1` padding-box with `rgba(232, 245, 238, 0.16 → 0.04)` vertical border-box hairline and subtle inset top highlight. Content cards stay opaque so financial numbers stay crisp.
- **Hero Money Card (`.card-hero`):** One per view — soft top-left mint wash over `--surface-1` with `--radius-hero` (`14px`).
- **Glass (`.glass`):** Reserved **strictly for floating layers** (header, bottom nav, sheets, modals) using `rgba(11, 17, 14, 0.72)` and `backdrop-filter: blur(14px) saturate(140%)`. Always falls back to solid `var(--surface-1)` inside `@supports not (backdrop-filter: blur(1px))` and respects `html.fx-lite` / `prefers-reduced-transparency: reduce`.

---

## 5. Calibrated Geometry Scale (`client/src/styles/tokens.css`)

| Token | Value | Usage |
| :--- | :--- | :--- |
| `--radius-hero` | `14px` | Hero balance card (shared with landing) |
| `--radius-slab` / `--radius-dialog` | `12px` | Standard cards, dialogs, sheets |
| `--radius-lg` | `10px` | Medium panels, grouped containers |
| `--radius-md` | `8px` | Buttons, inputs, rows, segmented tabs |
| `--radius-sm` | `6px` | Badges, status chips, category tags |
| `--radius-xs` | `4px` | Subtle inline indicators |
| `--radius-pill` | `9999px` | Strictly reserved for avatars, status dots, switches |

---

## 6. Three-Font Typography Scale (`client/src/app/layout.tsx`)

All fonts are self-hosted via `next/font/local` (`@fontsource-variable/*`) with zero external font blocking. Only three families are loaded:

| Role | Font Family | CSS Variable | Usage |
| :--- | :--- | :--- | :--- |
| Display | `Bricolage Grotesque Variable` | `--font-bricolage` | Page titles, hero balances, empty-state headlines |
| UI & Body | `Figtree Variable` | `--font-figtree` | Body copy, controls, money values (`tabular-nums lining-nums`) |
| Code & IDs | `JetBrains Mono` | `--font-jetbrains` | Transaction IDs, UPI VPAs, code snippets only |

### Responsive Type Scale (Desktop → Mobile)

| Token | Desktop | Mobile | Notes |
| :--- | :--- | :--- | :--- |
| `display` | `44 / 48` | `36 / 40` | Hero balance (`font-heading`, Bricolage 700) |
| `h1` | `30 / 36` | `26 / 32` | Page title |
| `h2` | `20 / 28` | `20 / 28` | Card titles |
| `body` | `15 / 24` | `16 / 24` | Default copy |
| `secondary` | `14 / 20` | `14 / 20` | Row subtitles |
| `caption` | `13 / 18` | `13 / 18` | Timestamps, helper hints |
| `label` | `12 / 16` | `12 / 16` | Sentence case, `--text-2` (uppercase reserved for sidebar section heads only) |

Rules:
- Inputs enforce `font-size: 16px` on `< 640px` (`max(16px, 1em)`) to prevent iOS Safari zoom-on-focus.
- Touch targets are minimum `44 × 44px` on interactive controls.
- Use CSS truncation (`min-w-0 truncate`) rather than truncating strings in JS.
- Icons use `lucide-react` exclusively inside the workspace.

---

## 7. Motion Primitives (`client/src/lib/motion.ts`)

In-app motion uses **Motion for React** (`motion/react`) for stateful/layout/spring transitions and plain CSS for hover/press. GSAP stays strictly on the public landing page.

| Primitive | Path | Purpose |
| :--- | :--- | :--- |
| `SPRING_SNAPPY` / `SPRING_SOFT` / `EASE_OUT` / `MOTION_DURATION` | `client/src/lib/motion.ts` | Shared physics (`stiffness: 500, damping: 38` snappy pill spring; micro `140ms`, base `240ms`, celebrate `700ms`, reduced `100ms`) |
| `useMotionOk()` | `client/src/lib/motion.ts` | Wraps `useReducedMotion()`; degrades movement to short opacity fades |
| `triggerHaptic('light' \| 'success' \| 'error')` | `client/src/lib/motion.ts` | Safe `navigator.vibrate?.(...)` wrapper honoring `owino:haptics=off` and `prefers-reduced-motion` |
| `<AnimatedTabs />` | `client/src/components/ui/AnimatedTabs.tsx` | Shared `layoutId` sliding tab pill, keyboard arrows, `44px` min target |
| `<SuccessStamp />` | `client/src/components/feedback/SuccessStamp.tsx` | Circular SVG check draw (`450ms`) + tilted `-4°` `"Settled"` stamp with soft spring bounce |
| `toastWithUndo(message, onUndo, opts?)` | `client/src/lib/toast.ts` | Sonner toast wrapper with a default `5000ms` Undo action and optional haptic |
| `<ReceiptEdge />` | `client/src/components/ui/ReceiptEdge.tsx` | Perforated torn-paper top/bottom edge for moments of record |

Motion rules: animate `transform`/`opacity` only, never block user input during animations, and apply optimistic UI immediately while animation confirms the state change.

---

## 8. Print & PDF Stylesheet (`client/src/app/globals.css`)

`@page { size: A4; margin: 14mm 12mm; }` forces crisp `#FFFFFF` paper background, `#111827` / `#1F2937` charcoal ink, `#065F46` underlined links, and `#D1D5DB` borders on `.owino-doc-root` and `#print-report-container` while hiding `body::before`, navigation chrome, cookie banners, `.no-print`, and Sonner toasts.
