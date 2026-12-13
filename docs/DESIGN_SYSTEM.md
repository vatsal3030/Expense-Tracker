# Owino (FairShare) — Obsidian FinTech Design System (v3)

Canonical UI tokens, geometry scale, typography, semantic color roles, charts, loaders, and responsive conventions.

> **Landing Page Scope Note:** Public marketing route `/` uses an isolated paper-and-ink-green visual scope (`.owino-landing` in `client/src/components/landing/landing.css`) documented separately in [docs/landing.md](landing.md). Everything in this specification governs the authenticated app workspace, auth flows, legal docs, and reports.

---

## 1. Color System (`client/src/styles/tokens.css`)

Strict neutral Obsidian dark palette with **zero blue tint** in surfaces or hairline borders:

| Role | Token / Value | Usage |
| :--- | :--- | :--- |
| Base Canvas | `--canvas: #060608` | Page background (`html`, `body`, `PersistentAppShell`) |
| Elevated Card | `--surface-1: #0D0D10` | Primary cards, ledger containers, panels |
| Nested Surface | `--surface-2: #141418` | Inputs, selects, nested tiles, secondary controls |
| Hover / Active Surface | `--surface-3: #1B1B21` / `--surface-highest: #23232A` | Interactive row hover, active pills |
| Hairline Border | `--line-subtle` (`rgba(255,255,255,0.08)`) / `--line` (`0.13`) | Uniform 4-side borders |
| Primary Ink | `--text-1: #F5F5F7` | Headings, balances, primary labels |
| Secondary / Muted Ink | `--text-2: #B4B4BC` / `--text-3: #8A8A94` | Subtitles, timestamps, captions |
| Brand Primary (30%+ weight) | `--brand-primary: #10B981` (`--money-credit: #34D399`) | Primary CTAs, active tabs, positive balance / settled ticks |
| Debtor / Outflow | `--money-debt: #FB7185` (`--negative-600: #E11D48`) | "You owe", debits, destructive warnings |
| Warning / Pending | `--status-pending: #FBBF24` | Pending confirmations, approaching budget caps |
| Secondary Accent | `--accent-2: #818CF8` | Insights, analytics, secondary comparisons |
| Chart Series Palette | `--chart-1..8` (`#10B981`, `#2DD4BF`, `#818CF8`, `#FB923C`, `#F472B6`, `#FBBF24`, `#38BDF8`, `#A78BFA`) | `OwinoChart.tsx` (`Chart.js`) multi-series & category charts |

User-selectable accent presets (`emerald`, `violet`, `teal`, `amber`, `rose`, `mono`) live in `client/src/providers/ThemeProvider.tsx`.

---

## 2. Calibrated Geometry Scale (`client/src/styles/tokens.css`)

Avoid oversized rounded bubbles on rectangular containers:

- `--radius-slab` / `--radius-dialog` (`12px` / `rounded-xl`): Cards, dialogs, sheets, auth frames.
- `--radius-lg` (`10px`): Medium panels and primary touch controls.
- `--radius-md` (`8px` / `rounded-lg`): Buttons, inputs, select dropdowns, tab triggers, ledger rows, segmented controls.
- `--radius-sm` (`6px` / `rounded-md`): Status badges, category tags, metric pills.
- `--radius-pill` (`9999px` / `rounded-full`): Reserved strictly for circular user avatars, live status dots, and switches.

---

## 3. Typography & Tabular Numerals

Fonts are offline-bundled via `next/font/local` (`@fontsource-variable/inter`, `@fontsource-variable/plus-jakarta-sans`, `@fontsource-variable/jetbrains-mono`, plus landing fonts in `landing.css`) with zero external network font blocking:

- **UI Sans:** `Plus Jakarta Sans` (`--font-jakarta`) / `Inter` (`--font-inter`).
- **Monetary & Code Mono:** `JetBrains Mono` (`--font-jetbrains`).
- All currency amounts, transaction counts, dates, and balances MUST apply `tabular-nums` (or `.num`).

---

## 4. App Components, Loaders & Avatars

- **Charts:** `client/src/components/charts/OwinoChart.tsx` wraps **Chart.js** with responsive resize gradients and Obsidian tooltip styling.
- **Branded Loading:** `OwinoInteractiveLoader.tsx` (`BrandLoader.tsx` / `RouteLoadingShell.tsx`) replaces plain skeletons on route transitions and heavy submissions with interactive ledger sync stages and tips.
- **Preset Cartoon Avatars:** `client/src/lib/cartoonAvatars.ts` (`CARTOON_AVATARS`: owl, cat, fox, etc.) provides selectable SVG cartoon identities (`preset:*`) alongside initial monograms via `UserAvatar.tsx` & `AvatarMonogramPicker.tsx`.
- **Icons:** Exclusively `lucide-react` inside the app workspace — no emoji icons in UI controls.

---

## 5. Mobile-First Layout & Print Stylesheet (`@media print`)

- **Header CTAs:** Use `<HeaderActionButton hideLabelOnMobile ... />` on secondary/multi-action pages so mobile (`< 640px`) displays compact icon-only triggers (`+`, gear, cloud import) without title clipping.
- **Row Actions:** Keep mobile settlement/transfer actions square (`h-8 w-8 rounded-lg`) using intuitive icons (`QrCode` Pay, `MessageCircle` Remind, `Check` Confirm) and reveal labels at `sm:inline`.
- **Compact Cards & Viewport Fit:** Group cards (`GroupCard`) enforce compact height (`min-h-[104px] sm:min-h-[128px]`) and zero horizontal overflow (`overflow-x: clip` + `scrollbar-gutter: stable`).
- **Print & PDF Paper Stylesheet (`client/src/app/globals.css`):** `@page { size: A4; margin: 14mm 12mm; }` forces crisp `#FFFFFF` paper background, high-contrast charcoal headings/ink, `#065F46` underlined links, and `#D1D5DB` borders on `.owino-doc-root` and `#print-report-container` while hiding `.no-print`, navigation rails, cookie banners, and toasts.
