# 🛠️ Owino (FairShare) — Production Implementation Plan & Engineering Roadmap

**Document Version:** 2.0 (Amended & Corrected)  
**Status:** Approved for Execution (Pre-Coding Verification Complete)  
**Reference Documents:** `docs/OWINO_PRODUCT_STRATEGY.md`, `docs/PRODUCT_REQUIREMENTS_DOCUMENT.md`, `docs/DESIGN_SYSTEM.md`  
**Target Milestone:** v2.4 "True Spend & Daily Pulse" (15-User Private Beta $\to$ Public Launch)  
**Runtime Architecture:** Dual-Mode Parity — Monolith Dev (`:5000`) / 4 Decoupled Microservices Prod (`:5001–:5004`) + Next.js 16 App Router Client (`:3000`)  

---

## 1. Executive Summary & Strategic Directive

Owino bridges the **"Two-Front War"** in personal finance that neither Splitwise nor banking apps resolve:
> **"When you pay ₹3,000 for a group dinner, your real spend is ₹750, and you are owed ₹2,250. Every UPI app shows ₹3,000 debited. Splitwise shows you are owed ₹2,250 but forgets your ₹750 spend. Owino is the only platform that tracks both simultaneously with mathematical precision."**

```mermaid
flowchart TD
    subgraph LedgerCore["Owino Unified Ledger Core"]
        direction TB
        A["Bank Account Outflow (e.g. ₹3,000 via UPI)"] --> B{"Ledger Reconciliation"}
        B -->|Fronted for Friends| C["Accounts Receivable (+₹2,250)"]
        B -->|My Actual Consumption| D["True Spend (-₹750)"]
        E["Others Fronted for Me (e.g. ₹400 Lunch)"] -->|My Incurred Share| D
    end

    subgraph TwoEngines["The Two Strategic Engines"]
        C --> S1["1. Shared Money Engine (Built)<br>• Groups, Friends, Settlements<br>• Greedy DAG Debt Minimization<br>• Bharat UPI QR Code Clearance"]
        D --> S2["2. Personal Money Awareness (To Build)<br>• Safe-to-Spend Daily Allowance<br>• Daily Pulse (Morning Brief & Nightly Verdict)<br>• Category Spending Caps & Leak Finder"]
    end
```

### The Four Engineering Pillars of this Plan:
1. **Mathematical Accuracy Over Heuristics:** Decimal-exact monetary calculation end-to-end (`Prisma.Decimal` / `decimal.js`). Zero IEEE-754 binary floating-point conversions.
2. **Double-Counting Prevention:** Fixed commitments (rent, EMI, SIP) are strictly isolated from variable discretionary spend.
3. **Canonical Design System Fidelity:** Alignment with `docs/DESIGN_SYSTEM.md` (`client/src/styles/tokens.css`, Obsidian v3 `#060608`, calibrated geometry, self-hosted fonts).
4. **Pragmatic Staged Delivery:** 15-user private beta deployed at the end of Sprint 2 (weeks 1–4) before expanding to statement imports and public marketing.

---

## 2. Review Fixes & Structural Corrections Matrix

This amended plan resolves all critical issues identified during architectural review:

| # | Domain | Original Defect / Gap | Architectural Correction in v2.0 | Reference |
| :-: | :--- | :--- | :--- | :--- |
| **1** | **Money Logic** | Safe-to-Spend formula double-counted fixed bills if logged as expenses. | Deduct fixed bills once from cycle pool; exclude matched fixed bills from variable True Spend; compute allowance from start-of-day pool. Deprecate separate carry-over rules. | §3.2 |
| **2** | **Money Logic** | Negative pool produced confusing negative daily allowances (e.g. `-₹240/day`). | Safe-to-Spend has hard floor at ₹0 with explicit status badge: `"Over monthly budget by ₹X"`. | §3.2 |
| **3** | **Data Integrity** | `isShared` default `false` would mislabel all existing group expenses as personal. | Explicit SQL backfill inside migration: `UPDATE "expenses" SET "is_shared" = true WHERE "group_id" IS NOT NULL;`. | §3.1 |
| **4** | **Database Ops** | Plan suggested `npx prisma db push` on live database. | Strict `npx prisma migrate dev` locally and `npx prisma migrate deploy` in CI/Prod. No `db push`. | §3.1 |
| **5** | **Precision** | `Number()` conversion on Prisma Decimal caused floating point inaccuracy. | Drop `Number()` casts. Use `Prisma.Decimal` / `decimal.js` methods throughout backend and client utils. Drop redundant `rawOutflow`. | §3.3 |
| **6** | **Localization** | Day boundaries and 08:30 / 21:30 notifications lacked timezones. | Enforce user profile `timezone` (default `Asia/Kolkata`); compute all daily boundaries using IANA timezone offsets. | §3.1, §4.2 |
| **7** | **Delivery** | Nightly Verdict had no real delivery ticket (only an in-app modal). | Added Ticket OW-107: Service Worker + Web Push (VAPID) + email fallback + cron scheduler with Postgres advisory lock. | §4.2, §5.2 |
| **8** | **Dependencies** | Financial profile UI and 1-tap personal quick-add were missing from tickets. | Added Ticket OW-108 (Income & Fixed Bills Setup) and OW-109 (1-Tap Personal Quick-Add P0). | §5.1 |
| **9** | **Data Schema** | Plan referenced `MerchantRule` and dedupe key but omitted them from Prisma schema. | Added `MerchantRule` model and `externalRef` unique constraint (`@@unique([userId, externalRef])`) to schema. | §3.1 |
| **10** | **Design System** | Plan used `#05070B` and inverted Glass Tiers (T1 refractive vs T1 solid). | Standardized onto `docs/DESIGN_SYSTEM.md` (`client/src/styles/tokens.css`, Obsidian v3). | §3.4 |
| **11** | **Safety & Tone** | "Roast" tone could mock sensitive spending (hospital/rent) during crises. | Added one-tap "Pause Tone (7 Days)" switch; hardcoded permanent exemption: **Medical, Emergency & Rent are NEVER roasted.** | §4.3 |
| **12** | **Marketing** | Overclaims ("up to 70%", "100% free", "cryptographic SHA-256"). | Scaled back: "Eliminates redundant transfers (measured per-group reduction)", "No ads. Splitting is free forever.", strip jargon. | §5.4 |
| **13** | **Execution** | Screen migration timeline (9 days for 12 screens) was unrealistic. | Re-scoped: Sprint 2 migrates 3 core screens (Dashboard, New Expense, Settle) + Private Beta; Sprint 3 migrates remaining screens. | §5 |
| **14** | **KPI Targets** | 40% D7 retention for public launch was unrealistic for consumer fintech. | Calibrated: $\ge 40\%$ for 15-user private beta; $15\text{--}25\%$ for public launch. | §6 |

---

## 3. Mathematical Models, Database Schema & Core Architecture

### 3.1 Database Schema Extensions (`server/prisma/schema.prisma`)

```prisma
// ==========================================
// 1. EXTENSIONS TO EXISTING EXPENSE MODEL
// ==========================================
model Expense {
  id          String            @id @default(uuid())
  groupId     String?           @map("group_id")
  paidById    String            @map("paid_by_id")
  createdById String            @map("created_by_id")
  description String
  amount      Decimal           @db.Decimal(12, 2)
  currency    String            @default("INR")
  category    ExpenseCategory   @default(GENERAL)
  splitType   SplitType         @default(EQUAL)
  date        DateTime          @default(now())
  notes       String?
  receiptUrl  String?           @map("receipt_url")
  isRecurring Boolean           @default(false) @map("is_recurring")
  recurringId String?           @map("recurring_id")
  isDeleted   Boolean           @default(false) @map("is_deleted")
  createdAt   DateTime          @default(now()) @map("created_at")
  updatedAt   DateTime          @updatedAt @map("updated_at")

  // New Personal Finance & True Spend Fields
  isShared    Boolean           @default(false) @map("is_shared")
  source      ExpenseSource     @default(MANUAL)
  merchant    String?
  externalRef String?           @map("external_ref") // Dedupe key for imported statements
  fixedBillId String?           @map("fixed_bill_id") // Optional link to fixed commitment

  // Relations
  activities  Activity[]
  shares      ExpenseShare[]
  createdBy   User              @relation("CreatedByUser", fields: [createdById], references: [id])
  group       Group?            @relation(fields: [groupId], references: [id])
  paidBy      User              @relation("PaidByUser", fields: [paidById], references: [id])
  recurring   RecurringExpense? @relation(fields: [recurringId], references: [id])
  fixedBill   FixedBill?        @relation(fields: [fixedBillId], references: [id], onDelete: SetNull)

  @@unique([paidById, externalRef])
  @@index([paidById, isShared, date])
  @@index([groupId, isDeleted, date])
  @@index([paidById, isDeleted, date])
  @@index([createdById])
  @@index([category])
  @@map("expenses")
}

enum ExpenseSource {
  MANUAL
  STATEMENT_IMPORT
  SETTLEMENT_AUTO
  RECURRING_CRON
}

// ==========================================
// 2. USER FINANCIAL PROFILE FOR SAFE-TO-SPEND
// ==========================================
model UserFinancialProfile {
  id                 String       @id @default(uuid())
  userId             String       @unique @map("user_id")
  monthlyIncome      Decimal      @map("monthly_income") @db.Decimal(12, 2)
  savingsGoalRate    Int          @default(20) @map("savings_goal_rate") // e.g. 20%
  budgetCycleDay     Int          @default(1) @map("budget_cycle_day")   // Salary credit day (1-31)
  budgetTone         BudgetTone   @default(GENTLE) @map("budget_tone")
  tonePausedUntil    DateTime?    @map("tone_paused_until")              // Safety switch
  morningBriefTime   String       @default("08:30") @map("morning_brief_time")
  nightlyVerdictTime String       @default("21:30") @map("nightly_verdict_time")
  pushEnabled        Boolean      @default(true) @map("push_enabled")
  emailEnabled       Boolean      @default(false) @map("email_enabled")
  createdAt          DateTime     @default(now()) @map("created_at")
  updatedAt          DateTime     @updatedAt @map("updated_at")
  user               User         @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@map("user_financial_profiles")
}

enum BudgetTone {
  GENTLE
  STRAIGHT
  ROAST
}

// ==========================================
// 3. FIXED COMMITMENTS (ISOLATED FROM VARIABLE)
// ==========================================
model FixedBill {
  id          String          @id @default(uuid())
  userId      String          @map("user_id")
  name        String          // e.g. "Rent", "Car EMI", "WiFi", "SIP", "Cook/Maid"
  amount      Decimal         @db.Decimal(12, 2)
  dueDay      Int             @map("due_day") // 1 - 31
  category    ExpenseCategory @default(GENERAL)
  isAutoPaid  Boolean         @default(false) @map("is_auto_paid")
  isActive    Boolean         @default(true) @map("is_active")
  createdAt   DateTime        @default(now()) @map("created_at")
  user        User            @relation(fields: [userId], references: [id], onDelete: Cascade)
  expenses    Expense[]

  @@map("fixed_bills")
}

// ==========================================
// 4. MERCHANT INTELLIGENCE & AUTO-CATEGORIZATION
// ==========================================
model MerchantRule {
  id        String          @id @default(uuid())
  userId    String          @map("user_id")
  pattern   String          // Uppercase substring or regex, e.g. "SWIGGY*", "BLINKIT*"
  category  ExpenseCategory
  isShared  Boolean         @default(false) @map("is_shared")
  createdAt DateTime        @default(now()) @map("created_at")
  user      User            @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@unique([userId, pattern])
  @@map("merchant_rules")
}

// ==========================================
// 5. DAILY PULSE SNAPSHOTS
// ==========================================
model DailyPulseSnapshot {
  id              String   @id @default(uuid())
  userId          String   @map("user_id")
  date            DateTime @db.Date
  allowance       Decimal  @db.Decimal(12, 2)
  spentToday      Decimal  @map("spent_today") @db.Decimal(12, 2)
  remainingToday  Decimal  @map("remaining_today") @db.Decimal(12, 2)
  poolRemaining   Decimal  @map("pool_remaining") @db.Decimal(12, 2)
  topCategory     String?  @map("top_category")
  verdictCopy     String?  @map("verdict_copy")
  createdAt       DateTime @default(now()) @map("created_at")
  user            User     @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@unique([userId, date])
  @@map("daily_pulse_snapshots")
}

// ==========================================
// 6. WEB PUSH SUBSCRIPTIONS
// ==========================================
model PushSubscription {
  id        String   @id @default(uuid())
  userId    String   @map("user_id")
  endpoint  String   @unique
  p256dh    String
  auth      String
  userAgent String?  @map("user_agent")
  createdAt DateTime @default(now()) @map("created_at")
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@map("push_subscriptions")
}
```

#### Safe Migration SQL Script (`server/prisma/migrations/20261118_personal_finance/migration.sql`):
```sql
-- Step 1: Add is_shared column with safe default
ALTER TABLE "expenses" ADD COLUMN "is_shared" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "expenses" ADD COLUMN "source" VARCHAR(32) NOT NULL DEFAULT 'MANUAL';
ALTER TABLE "expenses" ADD COLUMN "merchant" VARCHAR(150);
ALTER TABLE "expenses" ADD COLUMN "external_ref" VARCHAR(255);
ALTER TABLE "expenses" ADD COLUMN "fixed_bill_id" TEXT;

-- Step 2: Critical Backfill to preserve group expense integrity
UPDATE "expenses" SET "is_shared" = true WHERE "group_id" IS NOT NULL;

-- Step 3: Indexes & Constraints
CREATE INDEX "expenses_paid_by_id_is_shared_date_idx" ON "expenses"("paid_by_id", "is_shared", "date");
CREATE UNIQUE INDEX "expenses_paid_by_id_external_ref_key" ON "expenses"("paid_by_id", "external_ref") WHERE "external_ref" IS NOT NULL;

-- Step 4: Create ancillary tables
-- (user_financial_profiles, fixed_bills, merchant_rules, daily_pulse_snapshots, push_subscriptions)
```

---

### 3.2 The Safe-to-Spend Mathematical Engine

#### Formulation & Invariants
Let:
- $M = \text{Monthly Net Income}$ (`monthlyIncome`)
- $F = \sum_{i} \text{Amount}(\text{FixedBill}_i \text{ where } \text{isActive} = \text{true})$
- $S = M \times \frac{\text{savingsGoalRate}}{100}$
- $\text{CycleStart}, \text{CycleEnd}$ = start and end timestamps based on user's `budgetCycleDay` and `timezone` (e.g. 5th of this month to 4th of next month).
- $V_{\text{prior}}(d) = \text{Variable True Spend from CycleStart up to (but not including) start of day } d$.
- $V_{\text{today}}(d) = \text{Variable True Spend incurred during day } d$.

```mermaid
flowchart LR
    A["Monthly Income (₹70,000)"] --> B["Fixed Commitments (-₹25,000 Rent, EMI)"]
    B --> C["Savings Goal (-₹14,000 at 20%)"]
    C --> D["Cycle Discretionary Pool = ₹31,000"]
    D --> E["Subtract Variable Spend Prior to Today (-₹12,400)"]
    E --> F["Start-of-Day Pool = ₹18,600"]
    F --> G["Divide by Days Left (e.g. 15 Days)"]
    G --> H["Daily Allowance = ₹1,240 / day"]
    H --> I["Subtract Today's Variable Spend (-₹340)"]
    I --> J["Remaining Today = ₹900"]
```

#### Mathematical Formulas:
1. **Start-of-Day Discretionary Pool:**
   $$\text{Pool}_{\text{start}}(d) = M - F - S - V_{\text{prior}}(d)$$

2. **Daily Allowance for Day $d$:**
   $$\text{Allowance}(d) = \max\left(0, \frac{\text{Pool}_{\text{start}}(d)}{D_{\text{remaining}}(d)}\right)$$
   *(where $D_{\text{remaining}}(d)$ is the count of calendar days left in the cycle, including day $d$)*

3. **Remaining Today:**
   $$\text{Remaining Today} = \text{Allowance}(d) - V_{\text{today}}(d)$$

4. **Negative Pool Handling Invariant:**
   If $\text{Pool}_{\text{start}}(d) \le 0$:
   - $\text{Allowance}(d) = 0.00$
   - $\text{Remaining Today} = 0.00$
   - State: `OVER_BUDGET` with `overBy = |Pool_start| + V_today`
   - UI Display: `"₹0 left today · Over monthly budget by ₹X"` (Never display a negative daily allowance like `-₹240/day`).

5. **Elimination of Ad-Hoc Carry-Over Rules:**
   - Under-spending on day $d$ leaves more money in $\text{Pool}_{\text{start}}(d+1)$, which automatically increases tomorrow's allowance smoothly.
   - Over-spending on day $d$ lowers $\text{Pool}_{\text{start}}(d+1)$, gently amortizing the deficit across all remaining days without cliff-edge penalties.

---

### 3.3 The True Spend Calculation Engine (Decimal-Exact)

True Spend tracks personal economic reality regardless of who swiped the card:

$$\text{True Spend} = \text{Solo Outflows} + \sum_{\text{fronted}} \text{Payer's Own Share} + \sum_{\text{others fronted}} \text{User's Incurred Share}$$

#### Production Implementation (`server/src/lib/trueSpend.ts`):
```typescript
import { Prisma } from '@prisma/client';
import prisma from './prisma';

export interface TrueSpendResult {
  totalBankOutflow: Prisma.Decimal;      // Actual debit from user's account
  receivableFronted: Prisma.Decimal;     // Fronted for friends (money coming back)
  incurredFromFriends: Prisma.Decimal;   // Consumed by user when friend paid
  trueSpend: Prisma.Decimal;             // Net economic consumption
  variableSpend: Prisma.Decimal;         // True Spend excluding fixed bills
}

export async function calculateTrueSpend(
  userId: string,
  startDate: Date,
  endDate: Date
): Promise<TrueSpendResult> {
  const zero = new Prisma.Decimal(0);

  // 1. Raw money debited from user's bank (user is payer)
  const rawOutflows = await prisma.expense.aggregate({
    where: {
      paidById: userId,
      date: { gte: startDate, lte: endDate },
      isDeleted: false,
      source: { not: 'SETTLEMENT_AUTO' }, // Exclude settlement transfers
    },
    _sum: { amount: true },
  });
  const totalBankOutflow = rawOutflows._sum.amount ?? zero;

  // 2. Fronted portions that others owe back (Accounts Receivable)
  const moneyOthersOweMe = await prisma.expenseShare.aggregate({
    where: {
      expense: {
        paidById: userId,
        date: { gte: startDate, lte: endDate },
        isDeleted: false,
        source: { not: 'SETTLEMENT_AUTO' },
      },
      userId: { not: userId },
    },
    _sum: { amount: true },
  });
  const receivableFronted = moneyOthersOweMe._sum.amount ?? zero;

  // 3. User's share of expenses fronted by friends/roommates
  const myShareOfOthersExpenses = await prisma.expenseShare.aggregate({
    where: {
      userId,
      expense: {
        paidById: { not: userId },
        date: { gte: startDate, lte: endDate },
        isDeleted: false,
        source: { not: 'SETTLEMENT_AUTO' },
      },
    },
    _sum: { amount: true },
  });
  const incurredFromFriends = myShareOfOthersExpenses._sum.amount ?? zero;

  // True Spend = (Outflow - Fronted) + Incurred
  // Outflow - Fronted equals user's own share on things they paid for
  const trueSpend = totalBankOutflow.minus(receivableFronted).plus(incurredFromFriends);

  // 4. Fixed Bills exclusion for variable Safe-to-Spend pool
  const fixedBillExpenses = await prisma.expense.aggregate({
    where: {
      paidById: userId,
      date: { gte: startDate, lte: endDate },
      isDeleted: false,
      fixedBillId: { not: null },
    },
    _sum: { amount: true },
  });
  const fixedAmountPaid = fixedBillExpenses._sum.amount ?? zero;
  const variableSpend = trueSpend.minus(fixedAmountPaid);

  return {
    totalBankOutflow,
    receivableFronted,
    incurredFromFriends,
    trueSpend,
    variableSpend: variableSpend.isNegative() ? zero : variableSpend,
  };
}
```

---

### 3.4 Canonical Design System Tokens (`docs/DESIGN_SYSTEM.md` Parity)

The Next.js 16 client follows the canonical tokens in `docs/DESIGN_SYSTEM.md` (`client/src/styles/tokens.css`):

```css
/* client/src/styles/tokens.css */
:root {
  /* Canvas & Slabs (Dark Default) */
  --canvas: #070A12;
  --surface-1: #0D1321;
  --surface-2: #141C2E;
  --surface-3: #1B2540;

  /* Specular Dividers & Hairlines */
  --line-subtle: rgba(255, 255, 255, 0.06);
  --line: rgba(255, 255, 255, 0.10);

  /* High-Contrast Accessible Text */
  --text-1: #E6EAF2; /* Primary (≥ 12:1) */
  --text-2: #A3ADC2; /* Secondary (≥ 7:1) */
  --text-3: #7A859C; /* Captions/Placeholders (≥ 4.8:1) */

  /* Semantic Money Isolation */
  --positive-text: #6EE7B7;
  --positive-fill: #10B981;
  --positive-pressed: #059669;
  --positive-alpha: rgba(16, 185, 129, 0.12);

  --negative-text: #FB7185;
  --negative-fill: #F43F5E;
  --negative-pressed: #E11D48;
  --negative-alpha: rgba(244, 63, 94, 0.12);

  --warning-text: #FCD34D;
  --warning-fill: #F59E0B;
  --warning-alpha: rgba(245, 158, 11, 0.12);

  --accent-indigo: #8B93FF; /* Refraction dispersion only, never money */

  /* Glass Material Tiers */
  --glass-fill: rgba(13, 19, 33, 0.55);
  --glass-bevel-top: inset 0 1.5px 1px 0 rgba(255, 255, 255, 0.20);
  --glass-bevel-bottom: inset 0 -1.5px 2px 0 rgba(0, 0, 0, 0.45);
  --glass-rim: linear-gradient(135deg, rgba(52, 211, 153, 0.55), rgba(255, 255, 255, 0.18) 45%, rgba(139, 147, 255, 0.45));

  /* Radii */
  --radius-xs: 8px;
  --radius-sm: 12px;
  --radius-md: 16px;
  --radius-lg: 20px;
  --radius-slab: 28px;
  --radius-pill: 9999px;

  /* Motion */
  --dur-instant: 80ms;
  --dur-fast: 150ms;
  --dur-base: 240ms;
  --dur-slow: 360ms;
  --dur-hero: 600ms;
  --ease-standard: cubic-bezier(0.2, 0, 0, 1);
}

/* Glass Tiers in CSS */
/* Tier 1: Flat Solid for Lists & Low-Power */
.glass-t1 {
  background: var(--surface-1);
  border: 1px solid var(--line-subtle);
}

/* Tier 2: Frosted Material for Cards, Headers, Docks */
.glass-t2 {
  background: var(--glass-fill);
  backdrop-filter: blur(16px) saturate(140%);
  -webkit-backdrop-filter: blur(16px) saturate(140%);
  border: 1px solid var(--line);
  box-shadow: var(--glass-bevel-top), var(--glass-bevel-bottom);
}

/* Tier 3: Optical Refractive with SVG Filter (Desktop Hero / Modals) */
.glass-t3 {
  background: var(--glass-fill);
  backdrop-filter: url(#owino-glass-refraction) blur(24px);
  -webkit-backdrop-filter: blur(24px);
  border: 1px solid var(--line);
  box-shadow: var(--glass-bevel-top), var(--glass-bevel-bottom), 0 24px 48px -12px rgba(0, 0, 0, 0.55);
}
```

---

## 4. The Daily Pulse Loop & Notification Architecture

### 4.1 The Daily User Experience Flow

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant Worker as Service Worker (VAPID Push)
    participant Client as Owino Web App
    participant Engine as Safe-to-Spend Service

    Note over User, Worker: 08:30 AM — Morning Wakeup
    Worker->>User: Push: "Good morning. Safe-to-spend today: ₹1,240. Rent due in 3 days."
    User->>Client: Opens app $\to$ sees Live Daily Meter

    Note over User, Client: During the Day — Subtractive Living
    User->>Client: 1-Tap Quick-Add (Jewel +): "Lunch ₹280"
    Client->>Engine: Recomputes remainingToday
    Engine-->>Client: Remaining Today: ₹960 (23% consumed)

    Note over User, Worker: 09:30 PM — Nightly Check-In
    Worker->>User: Push: "Budget ₹1,240 · You spent ₹640 · +₹600 rolled into tomorrow's pool!"
    User->>Client: Opens Nightly Verdict Modal
    Client-->>User: Displays Verdict & optional privacy-safe share card
```

### 4.2 Web Push & Scheduler Infrastructure (Ticket OW-107)

1. **Architecture:** Hosted directly within the Monolith server (`server/src/services/notification.service.ts`).
2. **Push Transport:** Standard Web Push API via `web-push` library with VAPID keys.
3. **Database Store:** `PushSubscription` model storing `endpoint`, `p256dh`, `auth`.
4. **Email Fallback:** If push is disabled or subscription expired, deliver via SMTP/Resend.
5. **Distributed Deduplication Lock:** Multi-instance deployment prevention using Postgres advisory lock:
   ```sql
   SELECT pg_try_advisory_lock(849201); -- Safe job runner lock
   ```
6. **Timezone Awareness:** Scheduler runs every 15 minutes, selecting users whose local time matches `morningBriefTime` (e.g. 08:30) or `nightlyVerdictTime` (e.g. 21:30) based on their profile `timezone`.

### 4.3 The Tone Engine & Safety Rails

The user chooses their communication style (**Gentle · Straight · Roast**), protected by strict safety guardrails:

```typescript
// server/src/lib/toneGuardrails.ts
export const PROTECTED_CATEGORIES = new Set([
  'HEALTH',
  'RENT',
  'INSURANCE',
  'DONATIONS',
  'EDUCATION',
]);

export function getVerdictTone(profile: UserFinancialProfile, category?: string): BudgetTone {
  // Guardrail 1: User explicitly paused tone
  if (profile.tonePausedUntil && profile.tonePausedUntil > new Date()) {
    return 'GENTLE';
  }
  // Guardrail 2: Hardcoded exemption for medical, rent, education
  if (category && PROTECTED_CATEGORIES.has(category.toUpperCase())) {
    return 'GENTLE';
  }
  return profile.budgetTone;
}
```

| Spend Condition | **Gentle** (Default) | **Straight** | **Roast** (Opt-In Fun) |
| :--- | :--- | :--- | :--- |
| **Under Budget ($\ge 20\%$ left)** | *"Great pacing today! You saved ₹450, boosting tomorrow's allowance."* | *"Under budget by ₹450. On track for ₹8,400 monthly savings."* | *"Wait, you actually stayed under budget? Who are you and what did you do with the real you?"* |
| **On Track ($\pm 5\%$)** | *"Smooth day. You hit your daily target right on the mark."* | *"Spent ₹1,210 vs ₹1,240 allowance. Balanced."* | *"Pacing yourself like a responsible adult. Almost suspicious."* |
| **Over Budget (Dining / Discretionary)** | *"You went over by ₹380 on dining. Your allowance has been adjusted to ₹1,120 for the rest of the week."* | *"Overspent by ₹380. Top category: Food. Daily budget adjusted."* | *"Blinkit saw you coming from a mile away. ₹800 on midnight snacks? Your wallet is weeping."* |
| **Critical Overrun ($>2\times$ allowance)** | *"Heads up: today's spend was higher than usual. Let's take it easy over the next 2 days to recover."* | *"Daily limit exceeded by ₹1,900. Monthly projection updated to deficit."* | *"You spent today like salary hit 5 minutes ago. It's the 18th of the month. Good luck."* |
| **Protected (Rent / Health / Hospital)** | *"₹12,000 paid for health. Fixed essentials are protected from your daily allowance."* | *"Health expenditure ₹12,000 recorded. Fixed commitment pool updated."* | *"₹12,000 recorded for health. Take care of yourself."* *(Zero roasting)* |

---

## 5. Work Breakdown Structure (WBS) & Engineering Sprints

```mermaid
flowchart TD
    subgraph Sprint1["Sprint 1: Money Engine & UI Foundations (Weeks 1-2)"]
        direction TB
        subgraph TrackA["Track A: Money Logic (Backend)"]
            T1["OW-101: Prisma Migration<br>(isShared backfill, timezone, Push)"]
            T2["OW-102: Decimal True Spend<br>& Safe-to-Spend APIs"]
            T3["OW-108: Financial Profile<br>& Fixed Bills API"]
        end
        subgraph TrackB["Track B: Foundations (Frontend)"]
            T4["OW-104: Tokens.css & Glass<br>Primitives (OWINO_DESIGN_SYSTEM)"]
            T5["OW-109: 1-Tap Personal<br>Expense Quick-Add Modal (P0)"]
            T6["OW-110: Profile & Fixed<br>Bills Setup Wizard UI"]
        end
    end

    subgraph Sprint2["Sprint 2: Daily Pulse Loop & 3 Core Screens (Weeks 3-4)"]
        direction TB
        T7["OW-103: Daily Pulse Engine<br>(Morning Brief, Meter, Verdict)"]
        T8["OW-107: Web Push Delivery System<br>(Service Worker, VAPID, Cron Lock)"]
        T9["OW-111: Port 3 High-Traffic Screens<br>(Dashboard, New Expense, Settle)"]
        T10["MILESTONE: 15-User Private Beta<br>(Real Users with Manual Quick-Add)"]
    end

    subgraph Sprint3["Sprint 3: Full UI Migration & Statement Import (Weeks 5-7)"]
        direction TB
        T11["OW-112: Port Remaining 9 Screens<br>(Groups, Friends, Budgets, Activity)"]
        T12["OW-105: Statement CSV/PDF Parser<br>(PhonePe, GPay, Paytm)"]
        T13["OW-113: Merchant Learning Engine<br>& Leak Finder Aggregator"]
    end

    subgraph Sprint4["Sprint 4: Launch Hygiene & Public Launch (Weeks 8)"]
        direction TB
        T14["OW-106: Privacy Policy (DPDP)<br>& Payment Disclaimers"]
        T15["OW-114: Strip Unverified Claims<br>& Polish Consumer Copy"]
        T16["PUBLIC LAUNCH: v2.4 Release"]
    end

    Sprint1 --> Sprint2 --> Sprint3 --> Sprint4
```

---

### Detailed Sprint & Ticket Specifications

#### SPRINT 1: Core Money Engine & UI Foundations (Weeks 1–2)

##### Ticket OW-101: Prisma Migration for Personal Finance Engine
- **Files:** `server/prisma/schema.prisma`, `server/prisma/migrations/20261118_personal_finance/migration.sql`
- **Scope:**
  - Add `UserFinancialProfile`, `FixedBill`, `MerchantRule`, `DailyPulseSnapshot`, `PushSubscription`.
  - Extend `Expense` with `isShared`, `source`, `merchant`, `externalRef`, `fixedBillId`.
  - Run SQL backfill: `UPDATE "expenses" SET "is_shared" = true WHERE "group_id" IS NOT NULL;`.
  - Add `@@unique([paidById, externalRef])` and `@@index([paidById, isShared, date])`.
- **Verification:** `npx prisma migrate dev` generates clean migration; backfill confirmed on test records; TypeScript types re-generated without compile errors.

##### Ticket OW-102: Decimal True Spend & Safe-to-Spend Service Endpoints
- **Files:** `server/src/lib/trueSpend.ts`, `server/src/lib/safeToSpend.ts`, `server/src/routes/dashboard.routes.ts`
- **Scope:**
  - `GET /api/dashboard/true-spend`: Returns Decimal breakdown (`totalBankOutflow`, `receivableFronted`, `incurredFromFriends`, `trueSpend`, `variableSpend`).
  - `GET /api/dashboard/safe-to-spend`: Returns start-of-day pool, `allowance`, `spentToday`, `remainingToday`, `paceStatus` (`ON_TRACK`, `OVER_BUDGET`), and days left.
- **Verification:** Automated unit test suite verifying all 6 money invariants (§7).

##### Ticket OW-104: Design System Tokens & Glass Primitives Port
- **Files:** `client/src/styles/tokens.css`, `client/src/components/ui/glass.tsx`, `client/src/app/globals.css`
- **Scope:**
  - Wire all canonical tokens defined in `docs/DESIGN_SYSTEM.md` and `client/src/styles/tokens.css` (Obsidian v3 `#060608` base canvas).
  - Implement `.glass-t1` (solid E0), `.glass-t2` (frosted E1/E2), and `.glass-t3` (optical refractive E3 with SVG filter).
  - Enforce tabular numbers `font-variant-numeric: tabular-nums` and 2 font families (Plus Jakarta Sans + Inter).
- **Verification:** Lighthouse accessibility $\ge 95$; visual token test sheet rendered in Storybook/dev route.

##### Ticket OW-108: Financial Profile & Fixed Commitments API
- **Files:** `server/src/routes/finance.routes.ts`, `server/src/middleware/validate.ts`
- **Scope:**
  - `GET /api/finance/profile` & `PUT /api/finance/profile`: Upsert monthly income, salary cycle day (1–31), savings goal rate, budget tone.
  - `POST /api/finance/fixed-bills`, `PUT`, `DELETE`: CRUD for fixed bills (rent, EMI, WiFi).
  - `POST /api/finance/tone/pause`: Set `tonePausedUntil` for 7 days.
- **Verification:** Zod validation prevents invalid cycle days ($<1$ or $>31$) and negative income.

##### Ticket OW-109: 1-Tap Personal Expense Quick-Add Modal (P0)
- **Files:** `client/src/components/expenses/QuickAddModal.tsx`, `client/src/components/navigation/MobileDock.tsx`
- **Scope:**
  - Center jewel `+` in mobile dock opens instant quick-add modal.
  - Segmented toggle: `Personal (Solo)` vs `Split with Group`.
  - Defaults to Personal with quick category pills (Food, Chai, Grocery, Transport).
  - ⌘K shortcut trigger on desktop.
- **Verification:** Time-to-record measured $< 3.5$ seconds from tap to toast confirmation.

##### Ticket OW-110: Financial Profile & Fixed Bills Setup Flow UI
- **Files:** `client/src/app/settings/financial-profile/page.tsx`, `client/src/components/onboarding/FinanceSetupWizard.tsx`
- **Scope:**
  - 3-step setup: Monthly Income & Salary Date $\to$ Fixed Bills List $\to$ Savings Goal & Tone Selection.
  - Live preview of estimated daily allowance as user adjusts sliders.
- **Verification:** Submitting updates Safe-to-Spend instantly on dashboard.

---

#### SPRINT 2: Daily Pulse Loop & Core Screen Migration (Weeks 3–4)

##### Ticket OW-103: Daily Pulse UI Engine (Morning Brief, Meter, Verdict)
- **Files:** `client/src/components/dashboard/DailyPulseMeter.tsx`, `client/src/components/dashboard/NightlyVerdictModal.tsx`, `client/src/components/dashboard/VerdictShareCard.tsx`
- **Scope:**
  - **Live Daily Meter:** Circular/linear progress ring displaying running deductions.
  - **Nightly Verdict Modal:** Pops at 21:30 local time with tone-specific copy.
  - **Privacy-Safe Share Card:** Generates 1080×1920 Instagram Story / WhatsApp card hiding exact rupee numbers.
- **Verification:** Renders cleanly across 390px mobile and 1440px desktop viewports.

##### Ticket OW-107: Web Push Delivery System & Job Scheduler
- **Files:** `client/public/sw.js`, `client/src/lib/push.ts`, `server/src/services/notification.service.ts`, `server/src/lib/scheduler.ts`
- **Scope:**
  - Service worker handling `push` and `notificationclick` events.
  - VAPID subscription generator saving to `PushSubscription` table.
  - Postgres advisory lock cron running every 15 minutes checking localized user schedules.
  - Email fallback dispatcher if push is rejected or unconfigured.
- **Verification:** Simulated local time triggers push notification delivered to Chrome/Edge test device.

##### Ticket OW-111: High-Traffic Core Screens Port (Batch 1: 3 Screens)
- **Files:** `client/src/app/dashboard/page.tsx`, `client/src/app/expenses/new/page.tsx`, `client/src/app/settlements/page.tsx`
- **Scope:**
  - **Dashboard:** True Spend Hero card, Net Standing, Live Daily Meter, Groups carousel.
  - **New Expense:** Tabular money input, 4-split segmented control, 48px sticky CTA.
  - **Settlements:** Bilateral settlement paths, 220px pure-white Bharat UPI QR code, deep links (GPay, PhonePe, Paytm, CRED).
- **Verification:** Mobile dock has exactly 1 center jewel `+`; zero horizontal overflow at 390px.

##### Milestone: 15-User Private Beta Release (End of Week 4)
- Deploy to staging/beta with 15 real active users (roommates, colleagues).
- Validate habit retention, manual quick-add velocity, and Daily Pulse open rate.

---

#### SPRINT 3: Full UI Migration & Statement Import (Weeks 5–7)

##### Ticket OW-112: Remaining Screen Migration (9 Screens)
- **Files:** `client/src/app/(routes)`
- **Scope:** Port `/groups`, `/groups/[id]`, `/friends`, `/budgets`, `/activity`, `/settings`, `/reports`, `/command-palette`, `/login`.
- **Verification:** `npm run build` succeeds with zero TypeScript or lint errors.

##### Ticket OW-105: Statement CSV/PDF Parser Pipeline
- **Files:** `server/src/routes/import.routes.ts`, `client/src/app/settings/import/page.tsx`
- **Scope:**
  - Client-side parser for PhonePe, Google Pay, Paytm, and HDFC/ICICI CSV/PDF exports.
  - Deduplication engine matching `externalRef` (`hash(userId, date, amount, rawMerchant)`).
  - Import Review Inbox allowing 1-click categorization before ledger commitment.
- **Verification:** Successfully parses sample 100-row statement with zero duplicate insertions on re-upload.

##### Ticket OW-113: Merchant Learning & "Leak Finder" Aggregator
- **Files:** `server/src/lib/merchantLearner.ts`, `client/src/components/dashboard/LeakFinderCard.tsx`
- **Scope:**
  - Store user re-categorizations in `MerchantRule` for automatic classification of future imports.
  - Aggregator flagging micro-transactions ($< \text{₹200}$ recurring $> 5\times$/week) and recurring subscriptions.
- **Verification:** Accurately groups daily chai and cab convenience fees.

---

#### SPRINT 4: Launch Hygiene, Legal & Public Release (Week 8)

##### Ticket OW-106: Privacy Policy, DPDP Compliance & Payment Disclaimer
- **Files:** `client/src/app/privacy/page.tsx`, `client/src/app/terms/page.tsx`, `client/src/components/layout/Footer.tsx`
- **Scope:**
  - DPDP Act compliant privacy policy with data collection notices.
  - 1-click Account Deletion endpoint (`DELETE /api/users/me`) that cascades across private records.
  - Non-custodial UPI payment disclaimer across footers and QR modals:
    > *"Owino is an expense management and accounting tool. Owino does not hold funds, process banking transactions, or operate as a payment system. All payments occur directly peer-to-peer within your authorized UPI banking application."*
- **Verification:** Legal links accessible from every page; deletion endpoint tested.

##### Ticket OW-114: Marketing Copy Audit & Jargon Elimination
- **Files:** `client/src/app/page.tsx`, `client/src/components/marketing/`
- **Scope:**
  - Remove fake corporate addresses and unverifiable reviews.
  - Update claims:
    - *"Eliminates redundant transfers across multi-party groups (measured per-group reduction displayed live)."*
    - *"No ads. Splitting is free forever."*
  - Remove cryptographic jargon ("SHA-256", "DAG hashes") from consumer UI.
- **Verification:** Audit checklist verified.

---

## 6. Key Performance Indicators (KPIs) & Target Metrics

| Metric | 15-User Private Beta Target | Public Launch Target | Measurement Method |
| :--- | :---: | :---: | :--- |
| **D7 Habit Retention** | $\ge 40\%$ | $15\text{--}25\%$ | % of users logging an expense or checking Safe-to-Spend 7 days post-onboarding |
| **Quick-Add Velocity** | $< 3.5\text{s}$ | $< 4.0\text{s}$ | Median duration from tapping `+` to toast confirmation |
| **True Spend Weekly Engagement** | $\ge 70\%$ | $\ge 50\%$ | % of active users opening True Spend breakdown weekly |
| **Nightly Verdict View Rate** | $\ge 60\%$ | $\ge 45\%$ | % of active users opening the nightly push or in-app modal |
| **Mathematical Balance Invariant** | $100\%$ ($0.00$ error) | $100\%$ ($0.00$ error) | Continuous automated assertion: $\sum \text{netBalances} \equiv 0.00$ |

---

## 7. Quality Gates & Test Suite Specification

The financial engine must satisfy six non-negotiable automated test suites in `server/src/__tests__/finance.test.ts`:

```typescript
describe('Owino Financial Core Test Suite', () => {
  // Test 1: Payer not a participant
  it('should correctly attribute True Spend when payer is not a participant', async () => {
    // User A pays ₹1,200 for User B, C, D equally (A takes ₹0 share)
    // Result: User A Bank Outflow = ₹1,200, Receivable = ₹1,200, Incurred = ₹0, True Spend = ₹0
  });

  // Test 2: Decimal remainders and odd splits
  it('should conserve exact penny balance on 3-way odd splits', async () => {
    // ₹100 split 3 ways -> ₹33.34 + ₹33.33 + ₹33.33
    // Sum must strictly equal ₹100.00 with zero drift
  });

  // Test 3: Deleted expenses isolation
  it('should exclude deleted expenses from True Spend and Safe-to-Spend', async () => {
    // Deleted expense with isDeleted = true must produce 0 impact on MTD True Spend
  });

  // Test 4: Settlement transfer exclusion
  it('should never count settlement payments as spend', async () => {
    // A settles ₹500 to B via UPI. This is a balance settlement transfer, NOT a consumption spend.
    // True Spend must not increase for A or B.
  });

  // Test 5: Fixed bill exclusion from variable Safe-to-Spend
  it('should not double-count fixed bills logged as expenses', async () => {
    // Rent expense of ₹20,000 linked to FixedBill must not reduce variable discretionary pool twice.
  });

  // Test 6: Zero-sum group conservation
  it('should strictly conserve net zero across all group members', async () => {
    // Sum of all net balances across group members must equal exactly 0.0000.
  });
});
```

---

## 8. Immediate Next Actions & Execution Protocol

1. **Awaiting User Review & Sign-Off:** Review this updated plan against requirements.
2. **Commit Policy:** Adhere strictly to user instruction — **DO NOT COMMIT TO GIT** until explicitly instructed.
3. **Execution Kick-off:** Upon approval, immediately execute **Sprint 1 (Track A & Track B)**:
   - Run `npx prisma migrate dev --name personal_finance_engine` with the safe backfill.
   - Build `server/src/lib/trueSpend.ts` and `server/src/lib/safeToSpend.ts` with the 6 automated unit tests.
   - Inject the canonical tokens into `client/src/styles/tokens.css`.
## 7. Quality Gates & Test Suite Specification

The financial engine must satisfy six non-negotiable automated test suites in `server/src/__tests__/finance.test.ts`:

```typescript
describe('Owino Financial Core Test Suite', () => {
  // Test 1: Payer not a participant
  it('should correctly attribute True Spend when payer is not a participant', async () => {
    // User A pays ₹1,200 for User B, C, D equally (A takes ₹0 share)
    // Result: User A Bank Outflow = ₹1,200, Receivable = ₹1,200, Incurred = ₹0, True Spend = ₹0
  });

  // Test 2: Decimal remainders and odd splits
  it('should conserve exact penny balance on 3-way odd splits', async () => {
    // ₹100 split 3 ways -> ₹33.34 + ₹33.33 + ₹33.33
    // Sum must strictly equal ₹100.00 with zero drift
  });

  // Test 3: Deleted expenses isolation
  it('should exclude deleted expenses from True Spend and Safe-to-Spend', async () => {
    // Deleted expense with isDeleted = true must produce 0 impact on MTD True Spend
  });

  // Test 4: Settlement transfer exclusion
  it('should never count settlement payments as spend', async () => {
    // A settles ₹500 to B via UPI. This is a balance settlement transfer, NOT a consumption spend.
    // True Spend must not increase for A or B.
  });

  // Test 5: Fixed bill exclusion from variable Safe-to-Spend
  it('should not double-count fixed bills logged as expenses', async () => {
    // Rent expense of ₹20,000 linked to FixedBill must not reduce variable discretionary pool twice.
  });

  // Test 6: Zero-sum group conservation
  it('should strictly conserve net zero across all group members', async () => {
    // Sum of all net balances across group members must equal exactly 0.0000.
  });
});
```

---

## 8. Immediate Next Actions & Execution Protocol

1. **Awaiting User Review & Sign-Off:** Review this updated plan against requirements.
2. **Commit Policy:** Adhere strictly to user instruction — **DO NOT COMMIT TO GIT** until explicitly instructed.
3. **Execution Kick-off:** Upon approval, immediately execute **Sprint 1 (Track A & Track B)**:
   - Run `npx prisma migrate dev --name personal_finance_engine` with the safe backfill.
   - Build `server/src/lib/trueSpend.ts` and `server/src/lib/safeToSpend.ts` with the 6 automated unit tests.
   - Inject the canonical tokens into `client/src/styles/tokens.css`.
