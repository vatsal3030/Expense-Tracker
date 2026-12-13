# 📑 Owino (FairShare) — Product Requirements Document (PRD)

**Product Name:** Owino (Powered by FairShare™ Debt Engine)  
**Document Version:** 2.4.0 (Production Release & Design System Baseline)  
**Document Owner:** Product & Engineering Team  
**Target Platforms:** Web (Next.js 16 App Router, Responsive Desktop/Tablet), Mobile PWA (iOS / Android), Native Responsive Web  
**Primary Region & Currency:** India (Primary: `INR ₹`, Multi-Currency: `USD`, `EUR`, `GBP`, `AED`)  
**Status:** Approved & Implemented Baseline  

---

## 1. Executive Summary & Product Vision

### 1.1 The Problem
Shared financial expenses among roommates, travel companions, friends, and project teams invariably generate a complex web of bilateral liabilities. When five people share multiple meals, cabs, groceries, and lodging:
1. **Bilateral Explosion:** The number of debts grows quadratically ($O(N^2)$), requiring up to $N(N-1)/2$ separate payments. For 10 friends, that could mean 45 individual transactions.
2. **Mental Overhead & Social Friction:** Participants hesitate to ask for small amounts, reminders feel awkward, and calculating who owes whom across multiple groups causes confusion and disputes.
3. **Legacy Tool Degeneracy (The Splitwise Dilemma):** Market incumbents have introduced hostile dark patterns:
   - Forced 10-second countdown timers before adding expenses.
   - Aggressive full-screen and banner ad tracking.
   - Core algorithmic features (like debt simplification and charts) paywalled behind $39/year subscriptions.
   - Disconnected payment rails in emerging markets like India (users must manually type UPI IDs or account numbers).

### 1.2 The Owino Solution
**Owino** is a cloud-native, microservices-backed expense sharing and debt minimization FinTech SaaS platform. It pairs modern optical **Liquid Glassmorphism** design with a provably fair, greedy algorithmic debt simplification engine:
- **Greedy Graph Minimization:** Slashes redundant multi-party transfers by up to **70%–80%** using a Directed Acyclic Graph (DAG) debt minimization algorithm.
- **Native Dynamic Bharat UPI Integration:** Eliminates manual VPA typing by generating instant NPCI-compliant dynamic UPI QR codes and deep links.
- **100% Free & Frictionless:** Zero countdown timers, zero advertisements, zero paywalled math.
- **1-Click Splitwise Migration:** Instantly imports legacy groups, expenses, and historical settlements with 100% cryptographic balance parity.
- **Obsidian Liquid Glass Design System:** Apple HIG and Material 3-compliant interface featuring deep obsidian void surfaces (`#05070B`), optical refraction bevels, and high-contrast typography.

---

## 2. User Personas & Target Audience

```mermaid
flowchart TD
    subgraph Personas["Target User Personas"]
        P1["🏠 Roommates & Co-Living<br><b>Vatsal & Jaydev</b><br>Recurring rent, wifi, groceries, cook bills"]
        P2["✈️ Vacation Groups<br><b>Goa Trip Crew (12 Members)</b><br>Irregular splits, high volume, multi-payer bills"]
        P3["🍱 Office & Dining Peers<br><b>Bawarchi Lunch Group</b><br>Daily quick splits, instant UPI settlement, zero friction"]
        P4["⚡ Power Migrators<br><b>Ex-Splitwise Users</b><br>Importing 1,000+ historical bills with zero balance drift"]
    end
```

### 2.1 Persona Details

| Persona | Core Needs | Pain Points with Existing Solutions | How Owino Solves It |
| :--- | :--- | :--- | :--- |
| **Co-Living Roommates** | Monthly rent, utilities, household groceries, maid salaries | Forgetting monthly recurring bills; manual tracking on spreadsheets | **Automated Recurring Expenses** with automatic monthly split execution and category budget caps. |
| **Vacation & Travel Groups** | Unequal splits (e.g. non-drinkers skipping bar bills), large totals, instant settling | Having to make 40 different small payments after a trip | **Min-Cut Greedy Debt Simplification** collapses the entire vacation ledger into 2 or 3 direct UPI payments. |
| **Office Dining Peers** | Rapid daily additions, splitting ₹400 chai/lunch bills in under 5 seconds | 10-second countdown ads in Splitwise making lunch checkout painful | **Sub-15ms ⌘K Quick Add**, instant Bharat UPI QR codes, and 1-tap WhatsApp reminders. |
| **Splitwise Power Migrators** | Preserving years of financial history without manual re-entry | Locked-in data, fear of losing historical balances | **1-Click CSV/JSON Importer** that reconciles thousands of bills in seconds with zero net discrepancy ($\sum = 0$). |

---

## 3. Core Algorithmic Architecture: Greedy Debt Simplification

The technical cornerstone of Owino is its **Directed Acyclic Graph (DAG) Greedy Debt Minimization Engine** located in `server/src/routes/group.routes.ts` (mounted via `settlement.service.ts` on port 5003).

### 3.1 Mathematical Foundation & Conservation Law
For any financial group $G$ containing $N$ members $\{u_1, u_2, \dots, u_N\}$:
$$\text{Net Balance}(u_i) = \sum \text{Credits}(u_i) - \sum \text{Debits}(u_i)$$

**Fundamental Invariant (Zero-Sum Conservation):**
$$\sum_{i=1}^N \text{Net Balance}(u_i) \equiv 0.00$$

Every rupee paid out by a creditor is mathematically owed by one or more debtors.

### 3.2 Greedy Minimization Algorithm

```mermaid
flowchart LR
    A["Raw Transaction Web<br>N(N-1)/2 Bilateral Debts<br>10 Transfers between 5 Friends"] --> B["Compute Net Balance<br>For each user u_i:<br>Net = Paid - Share"]
    B --> C["Separate into Two Lists<br>Debtors (Net < 0)<br>Creditors (Net > 0)"]
    C --> D["Greedy Pairing Loop<br>Match Max Debtor with Max Creditor<br>Settle min(|D|, C)"]
    D --> E["Optimized Settlement DAG<br>At Most N - 1 Transfers<br>Just 2 Direct Transfers (70% Reduction)"]
```

1. **Partitioning:**
   - Sort **Debtors** in ascending order of net balance: $D = \{d_1, d_2, \dots\}$ where $\text{Balance} < 0$.
   - Sort **Creditors** in descending order of net balance: $C = \{c_1, c_2, \dots\}$ where $\text{Balance} > 0$.
2. **Greedy Elimination Loop:**
   - Take the largest debtor $d$ (owes $|B_d|$) and largest creditor $c$ (is owed $B_c$).
   - Compute settlement amount: $S = \min(|B_d|, B_c)$.
   - Generate a single direct settlement transfer: $d \xrightarrow{S} c$.
   - Update balances: $B_d \leftarrow B_d + S$, $B_c \leftarrow B_c - S$.
   - If $B_d = 0$, remove $d$; if $B_c = 0$, remove $c$.
   - Repeat until all balances reach $0.00$.
3. **Complexity Reduction:**
   - Unoptimized network: Up to $\frac{N(N-1)}{2}$ transactions ($O(N^2)$).
   - Owino optimized network: At most $N - 1$ transactions ($O(N)$).
   - Real-world efficiency: In a 12-person group with 1,949 bills, **104 redundant transfers are eliminated**, slashing transaction volume by **72%**.

---

## 4. Complete Feature Specifications

### Module 1: Authentication, Onboarding & Security
- **Authentication Providers:**
  - Supabase Auth: Email & Password, Google OAuth, GitHub OAuth.
  - Session Persistence: High-speed L1 In-Memory Token Cache (0.00ms lookup) + L2 Redis cache.
  - In-flight request deduplication prevents parallel client requests from overwhelming auth rails.
- **3-Step FinTech Onboarding (`/onboarding`):**
  1. *Step 1: Profile & Identity:* Full name, profile avatar (custom or FinTech glyph), mobile number verification (`+91`).
  2. *Step 2: Payment Rail Binding:* Link primary UPI Virtual Payment Address (VPA) e.g., `user@okaxis` or `user@oksbi` with instant NPCI format regex verification.
  3. *Step 3: First Group Setup:* Create or join via camera QR scan (`🏠 Roommates`, `✈️ Vacation`, `🍱 Office`).

### Module 2: Group Management & Membership
- **Group Types:** `TRIP`, `HOME` (Co-living), `COUPLE`, `OTHER`.
- **Role-Based Access Control (RBAC):**
  - `ADMIN`: Edit group settings, manage members, promote/demote admins, delete group, archive group.
  - `MEMBER`: Add expenses, view ledgers, trigger settlements, export data.
- **Anti-IDOR Authorization:** Every API endpoint verifies `req.user.id` is an active member of `GroupMember`.
- **Dynamic Group Invites:**
  - Universal deep-link format: `https://owino.app/groups/join/[inviteId]`.
  - Cryptographic join QR code rendered dynamically for table/roommate scanning.

### Module 3: Expense Ledger & Advanced Split Engines
- **Currencies & Precision:** Stored as `Decimal(12, 2)` to eliminate floating-point arithmetic errors.
- **5 Split Method Algorithms:**
  1. **Equal (`EQUAL`):** Divides total equally among $M$ participants. Remainder pennies ($\Delta \le ₹0.02$) are algorithmically assigned to the payer to conserve exact balance.
  2. **Exact Amounts (`EXACT`):** User assigns specific amounts to each member. UI verifies $\sum \text{Shares} \equiv \text{Total Amount}$.
  3. **Percentages (`PERCENTAGE`):** User assigns percentage weights. System calculates rupee share and verifies $\sum \% \equiv 100.00\%$.
  4. **Shares / Units (`SHARES`):** Proportional assignment (e.g. 2 shares for couple, 1 for single).
  5. **Adjustment / Unequal Offset:** Add positive or negative offsets to equal baseline.
- **Smart Bill Input:**
  - Hero tabular currency input (`₹0.00`).
  - Bill Receipt Camera OCR: Extract bill total, date, and vendor from uploaded images.
  - Standalone Full-Page Expense Details (`/expenses/[id]`): Detailed breakdown, payer identity, participant shares table, receipt zoom, and activity audit log.

### Module 4: Settlements & Instant Bharat UPI Integration
- **Dynamic UPI Payment Generation:**
  - Standardized NPCI UPI URI Specification:
    $$\text{upi://pay?pa=VPA\&pn=NAME\&am=AMOUNT\&cu=INR\&tn=Owino-Settlement}$$
  - Renders a high-contrast Bharat UPI QR code on a pure white container (`min 220×220px`) readable by all mobile cameras and UPI apps.
  - 1-Click Deep Links: Dedicated launch triggers for **Google Pay**, **PhonePe**, **Paytm**, **BHIM**, and **CRED**.
- **Settlement Verification Lifecycle:**
  - Status progression: `PENDING` $\to$ `CONFIRMED` or `REJECTED`.
  - Reversible Actions: 8-second client-side Undo window on settlement submissions.
  - 1-Tap WhatsApp Reminders: Pre-formatted WhatsApp share message containing amount, group context, and direct UPI pay link.

### Module 5: 1-on-1 Direct Friendships & Non-Group Ledger
- **Bilateral Relationships:** Independent of groups (`Friendship` model).
- **Direct Expense Ledger (`/friends`):** Shows consolidated direct balance between two users across all shared interactions.
- **Friend Requests:** `PENDING`, `ACCEPTED`, `BLOCKED`.

### Module 6: Financial Intelligence, Budgets & Recurring Rules
- **Category Spending Caps (`/budgets`):**
  - Monthly spending limits across categories: `FOOD`, `TRANSPORT`, `UTILITIES`, `ENTERTAINMENT`, `SHOPPING`, `OTHER`.
  - Threshold alerts: Warning pill at 80% (`⚠️ Threshold Reached`), lock indicator at 100% (`🛑 Cap Reached`).
  - Visual high-contrast emerald/amber/rose progress rails.
- **Automated Recurring Expenses (`/recurring`):**
  - Frequency: `DAILY`, `WEEKLY`, `MONTHLY`, `YEARLY`.
  - Auto-scheduler generates group expense transactions on due dates (e.g. 1st of month rent).

### Module 7: FairScore™ Peer Trust Index
- **Algorithmic Trust Rating (0 to 900):**
  - Evaluates individual financial reliability within groups.
  - Weightings:
    - On-Time Settlement Velocity (50%): Median time elapsed from expense creation to UPI settlement.
    - Ledger Dispute Rate (30%): Frequency of edited/contested bills.
    - Reciprocity Index (20%): Balance between paying for others and being paid for.
  - Badges: `Prime Tier (800+)`, `Standard (650–799)`, `Needs Attention (<650)`.

### Module 8: Splitwise 1-Click Migration Pipeline
- **Zero-Loss Data Importer (`/settings` $\to$ Import):**
  - Ingests standard Splitwise CSV or JSON data exports.
  - 4-Step Pipeline:
    1. *Upload:* Parse file structure.
    2. *Member Mapping:* Map Splitwise email/names to existing Owino users or create placeholder entries.
    3. *Audit & Netting:* Calculate historical sums and verify $\sum = 0$.
    4. *Sync:* Ingest historical bills and past settlements in a single database transaction.

### Module 9: Keyboard-First ⌘K Command Palette
- **Sub-15ms Quick Actions (`/command-palette`):**
  - Keyboard shortcuts: `⌘K` / `Ctrl+K` to open, `ESC` to dismiss, `↑`/`↓` to navigate, `↵` to execute.
  - Direct actions: `+ New Expense` (`N`), `⚡ Settle Up` (`S`), `+ New Group` (`G`), `Copy UPI VPA` (`C`).
  - Instant fuzzy search across groups, friends, and expenses.

---

## 5. Technology Stack & Dual-Mode Runtime Parity

```mermaid
graph TD
    subgraph Client["Frontend Architecture (Next.js 16)"]
        AppRouter["Next.js App Router (18+ Routes)"]
        UI["Obsidian FinTech Design System<br>Tailwind CSS v4 + Lucide + Chart.js"]
        State["Axios + React Hooks + Socket.io Client"]
    end

    subgraph Gateway["Reverse Proxy & Gateway"]
        NGINX["NGINX Gateway (:80)<br>Path Prefix Routing & SSL"]
    end

    subgraph Backend["Backend Paradigms (Express + TypeScript)"]
        DevMono["Development Monolith (:5000)<br>Single Express Instance"]
        
        subgraph ProdServices["Production Microservices (Decoupled)"]
            S1["Identity Service (:5001)<br>/api/auth, /api/users, /api/friends"]
            S2["Expense Service (:5002)<br>/api/groups, /api/expenses, /api/budgets"]
            S3["Settlement Service (:5003)<br>/api/settlements, /api/dashboard, /api/export"]
            S4["Notification Service (:5004)<br>/api/notifications, /api/activity, /socket.io"]
        end
    end

    subgraph Data["Persistence & Cache"]
        Redis["Redis Cache (L2)<br>Sessions & Netting PubSub"]
        PgBouncer["PgBouncer Pooler (:6543)"]
        Postgres["PostgreSQL (Supabase Sydney)<br>Prisma ORM 6.1.0"]
    end

    Client --> NGINX
    NGINX -->|/api/* (Dev)| DevMono
    NGINX -->|/api/auth/*| S1
    NGINX -->|/api/groups/*| S2
    NGINX -->|/api/settlements/*| S3
    NGINX -->|/api/notifications/*| S4
    DevMono --> PgBouncer
    ProdServices --> Redis
    ProdServices --> PgBouncer
    PgBouncer --> Postgres
```

### 5.1 Technology Inventory

| Layer | Component | Specification |
| :--- | :--- | :--- |
| **Frontend Framework** | Next.js 16 (React 19) | App Router, Server & Client Components, TypeScript 5.x |
| **Styling & Design System** | Tailwind CSS v4 + Obsidian v3 | Obsidian design tokens (`tokens.css`), CSS Variables, Lucide React icons |
| **State & Networking** | Axios + Socket.io-client | Interceptors, Bearer JWT, WebSocket live audit stream |
| **Monolith Server** | Node.js + Express | `server/src/index.ts` listening on port `5000` |
| **Production Services** | 4 Microservices | Identity (`:5001`), Expense (`:5002`), Settlement (`:5003`), Notification (`:5004`) |
| **API Gateway** | NGINX | Reverse proxy routing prefixes to respective microservices and client (:3000) |
| **ORM & Database** | Prisma ORM 6.1.0 | PostgreSQL 16 hosted on Supabase Sydney (`ap-southeast-2`) |
| **Database Connection** | PgBouncer Pooling | Port `6543` for runtime queries; Direct port `5432` for migrations |
| **Caching Tier** | L1 Memory + L2 Redis | In-memory token cache (0.00ms) + Redis user session caching |
| **Validation** | Zod | Runtime payload validation middleware (`server/src/middleware/validate.ts`) |

---

## 6. Relational Database Schema & Entities

The entity model is maintained in `server/prisma/schema.prisma`:

```mermaid
erDiagram
    User ||--o{ Friendship : initiates
    User ||--o{ Friendship : receives
    User ||--o{ GroupMember : joins
    User ||--o{ Expense : pays
    User ||--o{ Expense : creates
    User ||--o{ ExpenseShare : owes
    User ||--o{ Settlement : pays
    User ||--o{ Settlement : receives
    User ||--o{ Budget : configures
    User ||--o{ RecurringExpense : schedules
    User ||--o{ Notification : receives
    User ||--o{ Activity : logs

    Group ||--o{ GroupMember : contains
    Group ||--o{ Expense : logs
    Group ||--o{ Settlement : simplifies
    Group ||--o{ Activity : tracks

    Expense ||--o{ ExpenseShare : divides
    Expense ||--o{ Activity : generates
    RecurringExpense ||--o{ Expense : spawns
```

### 6.1 Key Relational Models

1. **`User`**: Account identity, `supabaseId` binding, email, mobile phone, `defaultCurrency` (`INR`), `timezone`.
2. **`Friendship`**: Bilateral connections with `status` (`PENDING`, `ACCEPTED`, `BLOCKED`).
3. **`Group` & `GroupMember`**: Collective containers with roles (`ADMIN`, `MEMBER`), group currency, and soft-delete support.
4. **`Expense`**: Primary financial transaction with `amount` (`Decimal(12, 2)`), `splitType` (`EQUAL`, `EXACT`, `PERCENTAGE`, `SHARES`), category, and optional `receiptUrl`.
5. **`ExpenseShare`**: Individual debtor obligations for an expense. Enforces $\sum \text{shares} \equiv \text{expense.amount}$.
6. **`Settlement`**: Bilateral payments between `payerId` and `payeeId` with statuses (`PENDING`, `CONFIRMED`, `REJECTED`).
7. **`Budget`**: Category spending caps per period (`MONTHLY`, `WEEKLY`) with configurable `alertAt` percentages.
8. **`RecurringExpense`**: Automated rule templates with recurrence frequencies (`MONTHLY`, `WEEKLY`) and `nextDueDate` trackers.
9. **`Activity` & `Notification`**: Immutable cryptographic audit logs and user alerts.

---

## 7. Owino Liquid Glass FinTech Design System

The active visual design system is defined in [`docs/DESIGN_SYSTEM.md`](DESIGN_SYSTEM.md) and `client/src/styles/tokens.css`:

### 7.1 Visual Tokens & Color Hierarchy
- **Canvas Base Void:** `#05070B` (Deep atmospheric black)
- **Layer 1 Glass Slab (E1):** `#0C1019` with `rgba(255, 255, 255, 0.08)` hairline border and `backdrop-blur-xl`
- **Layer 2 Floating Control Surface (E2):** `#141822` with specular rim highlight
- **Primary Text:** `#FFFFFF` (Pure crisp white)
- **Secondary Text:** `#94A3B8` (Muted slate)
- **Monetary Stance (Semantic Isolation):**
  - **Receivables / Credit (`+₹`):** Emerald `#10B981` (Used strictly for positive stances and verified checkmarks)
  - **Liabilities / Debt (`−₹`):** Rose `#F43F5E` (Used strictly for what you owe and errors)
  - **Settled / Neutral:** Slate `#94A3B8` (`Settled ₹0.00`)
  - **Alert / Threshold:** Amber `#F59E0B` (`80% Budget Warning`, Pending settlements)

### 7.2 Ergonomic & Accessibility Standards (WCAG 2.1/2.2 AA)
1. **Touch Targets:** All interactive triggers (buttons, chips, dock tabs, icons) maintain a **minimum 44×44px hit bounds**.
2. **Single Primary CTA Rule:** Every screen features **exactly ONE** prominent solid white pill button with dark `#05070B` text. Secondary actions use glass borders.
3. **Mobile Bottom Dock Ergonomics:** Fixed 5-tab bar (`Home`, `Expenses`, `[+] Add` center elevated jewel, `Groups`, `Settings`) with zero conflicting floating action buttons (FABs).
4. **Tabular Numerals:** All financial figures enforce monospace or tabular lining (`font-mono` / `font-feature-settings: 'tnum'`).

---

## 8. Non-Functional Requirements (NFRs)

### 8.1 Performance & Latency
- **Client Render Speed:** First Contentful Paint (FCP) $< 1.0$s; Largest Contentful Paint (LCP) $< 2.2$s on 4G mobile networks.
- **API Latency:** Read endpoints $< 50$ms (served via Redis L2 cache); Write endpoints $< 120$ms.
- **Fuzzy Search:** Command palette (`⌘K`) query results rendered in $< 15$ms.

### 8.2 Security & Financial Integrity
- **Zero Secret Exposure:** Zero hardcoded secrets, `.pem` certificates, or API keys in repository.
- **Anti-IDOR Enforcement:** Strict tenant and member validation on all private groups, expenses, and settlements.
- **Data Encryption:** 256-bit AES encryption at rest in PostgreSQL; TLS 1.3 in transit.
- **Zero Balance Discrepancy:** Cryptographic verification that every group ledger conserves zero ($\sum = 0$).

---

## 9. Complete Route Map & Sitemap

```text
/ (Public Landing Page & Interactive Debt Simulator)
├── /login (Auth & 3-Step Onboarding Suite)
├── /onboarding (Onboarding Wizard: Profile, UPI, First Group)
├── /dashboard (Desktop Command Center & Mobile Dashboard)
├── /groups (Group Hub & Ledger)
│   ├── /groups/[id] (Group Details, Expenses, DAG Debt Engine, Balances, Settings)
│   └── /groups/join/[id] (Dynamic QR & Link Group Join)
├── /expenses (Global Ledger Feed)
│   ├── /expenses/new (Mobile & Desktop Add Expense Splitter)
│   ├── /expenses/split-bill (Itemized Bill Splitter)
│   └── /expenses/[id] (Standalone Full-Page Expense Details)
├── /settlements (Settlements & Debt Minimization Hub)
├── /friends (Friends Hub & 1-on-1 Bilateral Ledger)
├── /budgets (Financial Intelligence, Budgets & Recurring Rules)
├── /fairscore (FairScore™ Peer Trust Index)
├── /currency (Multi-Currency & FX Mid-Market Netting)
├── /activity (Real-Time Cryptographic Activity Feed & Audit Trail)
├── /command-palette (Global ⌘K Keyboard Search & Palette)
└── /settings (Account Settings, Linked VPAs, Splitwise Migration Wizard)
```

---

## 10. Release Roadmap & Product Milestones

```mermaid
gantt
    title Owino Product Engineering Roadmap
    dateFormat  YYYY-MM-DD
    section Phase 1: Core Engine
    Monolith Express & Prisma PostgreSQL       :done, 2026-09-01, 2026-10-01
    Greedy DAG Debt Minimization Algorithm    :done, 2026-10-01, 2026-10-20
    Splitwise 1-Click Migration Pipeline       :done, 2026-10-20, 2026-11-01
    section Phase 2: Design Overhaul
    Obsidian Liquid Glass Design Tokens        :done, 2026-11-05, 2026-11-12
    Stitch 5-Batch Generation (20+ Screens)    :done, 2026-11-12, 2026-11-16
    Component Placement & Ergonomics Fixes     :done, 2026-11-16, 2026-11-17
    section Phase 3: Frontend Parity
    Next.js CSS Tokens & Primitives Migration  :active, 2026-11-18, 2026-11-30
    Page-by-Page Screen Handoff (Batches 1-5)  :2026-12-01, 2026-12-20
    section Phase 4: Production Scale
    Microservices Cluster Deployment (K8s)     :2026-12-20, 2027-01-15
    NPCI Direct Auto-Reconciliation Webhooks   :2027-01-15, 2027-02-15
```

---

## 11. Appendix: Terminology Glossary
- **DAG (Directed Acyclic Graph):** Mathematical model where participants are vertices and financial obligations are directed weighted edges.
- **Min-Cut Greedy Minimization:** Algorithmic cycle cancellation matching largest debtors with largest creditors to minimize total transactions.
- **NPCI (National Payments Corporation of India):** Regulatory umbrella organization operating retail payments and the Unified Payments Interface (UPI) system in India.
- **VPA (Virtual Payment Address):** Standard identifier for UPI payments (e.g. `username@bank`).
- **Liquid Glassmorphism:** UI design language combining optical refraction, frosted backdrop blur, and high-contrast specular borders.
