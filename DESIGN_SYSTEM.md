# Owino (FairShare) — Obsidian FinTech Design System

Canonical UI tokens, geometry rules, typography, semantic color roles, and responsive conventions.

---

## 1. Color System (Zero Blue Tint in Dark Glass)

| Role | Token / Value | Usage |
|------|---------------|-------|
| Base Canvas | `#060608` | Page background (`html`, `body`, `AppLayout`) |
| Elevated Card | `#0D0D10` (`--bg-elev-1`) | Primary cards, ledger containers, panels |
| Nested Surface | `#141418` (`--bg-elev-2`) | Inputs, selects, nested tiles, secondary controls |
| Hairline Border | `rgba(255, 255, 255, 0.09)` | Default neutral border (no blue/slate undertone) |
| Primary Text | `#F5F5F7` | Headings, balances, primary labels |
| Secondary Text | `#A1A1AA` | Subtitles, table metadata, helper copy |
| Muted Text | `#71717A` | Captions, timestamps, inactive labels |
| Brand / Creditor | `#10B981` / `#34D399` | Primary CTA, "You are owed", settled checks, active tabs |
| Debtor / Outflow | `#FB7185` / `#F43F5E` | "You owe", expense debits, destructive warnings |
| Warning / Pending | `#FBBF24` | Pending confirmations, approaching budget limits |
| Analytical Indigo | `#818CF8` | Secondary chart series & comparative metrics |

---

## 2. Calibrated Geometry Scale (`client/src/styles/tokens.css`)

Avoid oversized rounded bubbles (`rounded-2xl` / `rounded-3xl` on rectangular cards) that create an "AI-generated" look:

- **`--radius-slab` / `--radius-dialog` (`12px` / `rounded-xl`):** Cards, dialogs, sheets, auth frames, hero showcase containers.
- **`--radius-md` (`8px` / `rounded-lg`):** Buttons, inputs, select dropdowns, tab buttons, ledger list rows, segmented toggles.
- **`--radius-sm` (`6px` / `rounded-md`):** Status badges, category tags, metric pills.
- **`rounded-full`:** Reserved strictly for circular user avatars, live status dots, and binary toggle switches.

---

## 3. Typography & Tabular Numerals

Fonts are offline-bundled via `next/font/local` and `@fontsource-variable/*` in `client/src/app/layout.tsx` (zero external network fetches or render-blocking CSS `@import` rules):
- **UI Sans:** `Plus Jakarta Sans` (`--font-jakarta`) / `Inter` (`--font-inter`).
- **Monetary & Code Mono:** `JetBrains Mono` (`--font-jetbrains`).
- All currency amounts, transaction counts, dates, and balances MUST apply `tabular-nums` (or `.num`).

---

## 4. Mobile-First Layout & Information Density (`390px+`)

- **Header CTAs:** Use `<HeaderActionButton hideLabelOnMobile ... />` on secondary/multi-action pages so mobile (`< 640px`) displays crisp icon-only buttons without wrapping titles.
- **Row Actions:** Keep mobile transfer/settlement buttons square (`h-8 w-8 rounded-lg`) using intuitive icons (`QrCode` Pay, `MessageCircle` Remind, `Check` Confirm) and reveal labels at `sm:inline`.
- **Card Padding:** Prefer `p-3.5 sm:p-4` on mobile cards and compact heights (`min-h-[104px] sm:min-h-[128px]` for `GroupCard`) so users see multiple items above the fold without wasted whitespace.
- **No horizontal overflow:** Root shells use `overflow-x: clip` (never `overflow-x: hidden` on sticky ancestors).

---

## 5. Print & PDF Paper Stylesheet (`@media print`)

Defined in `client/src/app/globals.css` (`@page { size: A4; margin: 14mm 12mm; }`):
- Both documentation routes (`.owino-doc-root` used on `/terms`, `/privacy`) and financial reports (`#print-report-container` on `/reports`) automatically switch to crisp `#FFFFFF` paper background, `#111827` headings, `#1F2937` body/table ink, `#065F46` underlined links, and `#D1D5DB` hairline table borders while hiding `.no-print`, nav rails, cookie banners, and interactive chrome.
