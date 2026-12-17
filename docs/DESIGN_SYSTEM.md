# Owino — Graphite & Deep Emerald Design System (v6)

Canonical UI tokens, surface depth, semantic money color rules, 3-font typography scale, receipt paper moments, glass rules, and motion primitives.

> **Unified Identity:** Both the public landing route (`/`) and the authenticated app share the **Graphite & Deep Emerald** visual system — calm charcoal surfaces (`#171A1C`–`#2D3437`), deep emerald actions (`#087F5B`), soft emerald credit (`#34D399`), soft coral debt (`#F87171`), amber pending (`#FBBF24`), and perforated receipt paper (`#F3F7F2`) reserved strictly for moments of record. Landing-specific layout rules remain in [docs/landing.md](landing.md).

---

## 1. Color Tokens (`client/src/styles/tokens.css`)

| Role | Token | Value | Usage |
| :--- | :--- | :--- | :--- |
| Base Canvas | `--canvas` | `#171A1C` | Neutral Graphite page background (`html`, `body`) |
| Chrome / Sidebar | `--surface-sidebar`, `--surface-chrome` | `#202427` | Sidebar, mobile bottom nav, sticky header bars |
| Primary Card Surface | `--surface-1` | `#252B2E` | Cards, ledger containers, panels |
| Nested Surface | `--surface-2` | `#2D3437` | Inputs, selects, nested controls, secondary buttons |
| Hover Surface | `--surface-3` | `#343C40` | Row hover, interactive elevation |
| Active / Elevated Surface | `--surface-highest` | `#3C454A` | Active tab pills, elevated chips |
| Overlay Surface | `--surface-overlay` | `rgba(32, 36, 39, 0.90)` | Floating sheets, modals, popovers |
| Subtle Hairline | `--line-subtle` | `rgba(243, 244, 246, 0.07)` | Dividers, glass nav bottom borders |
| Default Hairline | `--line` | `#394145` | Card and input borders |
| Hover Hairline | `--line-hover` | `#4B555A` | Focused/hovered outlines |
| Primary Ink | `--text-1` | `#F3F4F6` | Headings, hero balances, neutral spend amounts |
| Secondary Ink | `--text-2` | `#A1A9AD` | Subtitles, row metadata, labels |
| Muted Ink | `--text-3` | `#778187` | Captions, hints (floor: 12px badges, 13px mobile meta) |
| Brand Primary CTA | `--brand-primary` | `#087F5B` | Deep Emerald fill CTAs (`--brand-primary-hover`: `#099268`) |
| Brand Text on Primary | `--brand-primary-fg` | `#F3F4F6` | High-contrast ink on Deep Emerald buttons |
| Accent / Focus | `--accent` | `#10B981` | Focus rings, progress indicators, subtle highlights |
| Net Credit | `--money-credit` | `#34D399` | Owed-to-you balances, settled ticks |
| Debt / Outflow | `--money-debt` | `#F87171` | "You owe" balances, destructive errors, over-budget |
| Pending / Caution | `--status-pending` | `#FBBF24` | Awaiting confirmation, 80–100% budget cap, uncertain receipt fields |
| Info / Insights | `--info` / `--accent-2` | `#60A5FA` / `#818CF8` | Informational badges and analytics series |
| Chart Palette | `--chart-1..8` | `#10B981`, `#2DD4BF`, `#60A5FA`, `#818CF8`, `#FBBF24`, `#FB923C`, `#F472B6`, `#A78BFA` | `OwinoChart.tsx` (`Chart.js`) |

User-selectable accent presets live in `client/src/providers/ThemeProvider.tsx`.

---

## 2. Semantic Money Color Rules

| Situation | Color Token | Format |
| :--- | :--- | :--- |
| Net balance positive / "owed to you" | `--money-credit` (`#34D399`) | Prefix with `+` |
| "You owe" / negative balance | `--money-debt` (`#F87171`) | Prefix with `−` |
| Spend, expense total, True Spend | `--text-1` (`#F3F4F6`) | **Neutral** — never green, never red |
| Pending confirmation, budget 80–100%, uncertain scan field | `--status-pending` (`#FBBF24`) | Pair with text label/badge (never color alone) |
| Budget over 100% | `--money-debt` (`#F87171`) | Pair with explicit over-cap label |
| Primary button (one per view) | `--brand-primary` (`#087F5B`) fill, `--brand-primary-fg` (`#F3F4F6`) text | Minimum `44px` height on mobile |
| Secondary button | `--surface-2` (`#2D3437`) fill, `--line` (`#394145`) border | Crisp neutral action |

Active nav item convention: Deep Emerald `--brand-primary` (`#087F5B`) / `--accent` indicator paired with `--surface-2` background.

---

## 3. Receipt Paper Moments

Light paper contrast is reserved strictly for **moments of record** — settlement confirmations (`ResultSheet.tsx`), receipt scan review/verification (`ReceiptScanSheet.tsx`), printable reports (`@media print` & A4 PDFs), and shareable trip/summary cards. Never use paper styling for ordinary list cards.

| Token | Value | Role |
| :--- | :--- | :--- |
| `--paper` | `#F3F4F6` (`#F3F7F2` on landing `TornReceipt`) | Receipt paper background |
| `--paper-muted` | `#E5E7EB` | Subtle paper bands / borders |
| `--paper-ink` | `#171A1C` | Primary dark ink on paper |
| `--paper-sub` | `#4B5563` | Labels and secondary metadata on paper |
| `--paper-debt` | `#DC2626` | AA-contrast coral for warnings/errors/mismatches on paper |

Wrap paper cards with `<ReceiptEdge position="top" />` and `<ReceiptEdge position="bottom" />` (`client/src/components/ui/ReceiptEdge.tsx`) for the signature perforated torn-paper edge.

---

## 4. Background Depth, Cards & Glass Rules (`client/src/app/globals.css`)

- **Flat Graphite Canvas:** Clean `#171A1C` (`--canvas`) background with zero decorative radial blobs or neon glow filters; content cards use opaque `--surface-1` (`#252B2E`) with crisp `--line` (`#394145`) borders so financial numbers stay maximally legible.
- **Restrained Liquid Glass:** Reserved **strictly for floating chrome** (sidebar, sticky header, mobile bottom nav, sheets, modals, command search) with `--surface-overlay` / `--glass-shadow` rims and `backdrop-filter: blur(...)`. Respects `html.fx-lite` and `@media (prefers-reduced-transparency: reduce)`.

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
