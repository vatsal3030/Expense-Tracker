# 💸 Owino (FairShare) — Expense Splitting & Personal True Spend

<div align="center">

![Owino Logo](https://img.shields.io/badge/Owino-10B981?style=for-the-badge)

**Group bill splitting, greedy debt simplification, dynamic UPI settlements, and True Spend tracking**

[![Next.js](https://img.shields.io/badge/Next.js-16.5-black?style=flat-square&logo=next.js)](https://nextjs.org)
[![React](https://img.shields.io/badge/React-19-20232A?style=flat-square&logo=react)](https://react.dev)
[![Express](https://img.shields.io/badge/Express-4.x-green?style=flat-square&logo=express)](https://expressjs.com)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-blue?style=flat-square&logo=typescript)](https://typescriptlang.org)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-blue?style=flat-square&logo=postgresql)](https://postgresql.org)
[![Prisma](https://img.shields.io/badge/Prisma-6.x-2D3748?style=flat-square&logo=prisma)](https://prisma.io)
[![Upstash Redis](https://img.shields.io/badge/Upstash-Redis-00E9A3?style=flat-square&logo=redis)](https://upstash.com)
[![Supabase](https://img.shields.io/badge/Supabase-Auth-3ECF8E?style=flat-square&logo=supabase)](https://supabase.com)
[![License](https://img.shields.io/badge/License-MIT-yellow?style=flat-square)](LICENSE)

</div>

---

## 📚 Documentation Hub (`docs/`)

All system architecture, design tokens, product specs, landing architecture, and deployment guides live inside [`docs/`](docs/README.md):

- **[📖 Documentation Index](docs/README.md)**: Master map of all system documents.
- **[🏛️ System & Performance Architecture](docs/ARCHITECTURE.md)**: Next.js `16.5.1` App Router, `PersistentAppShell`, Upstash Serverless Redis L1/L2 caching, local JWKS JWT auth, and dual-mode API topology.
- **[🎨 Obsidian Design System (v3)](docs/DESIGN_SYSTEM.md)**: Neutral `#060608` palette tokens, calibrated geometry, `Chart.js` colors, cartoon avatars, interactive loaders, and print rules.
- **[📄 Public Landing Page Spec](docs/landing.md)**: `.owino-landing` ink-green & receipt paper tokens, GSAP ScrollTrigger motion, and code truth map.
- **[🚀 Deployment Guide](docs/DEPLOYMENT_GUIDE.md)**: Setup and deployment instructions across Vercel, Render, AWS EC2 / App Runner, Supabase, and Upstash.
- **[📑 Product Requirements (PRD)](docs/PRODUCT_REQUIREMENTS_DOCUMENT.md)**: Core functional requirements, debt simplification invariants, and schemas.
- **[🎯 Product Strategy](docs/OWINO_PRODUCT_STRATEGY.md)** & **[🛠️ Implementation Plan](docs/OWINO_IMPLEMENTATION_PLAN.md)**
- **[🏗️ DevOps & Infra Architecture Guide](docs/DEVOPS_ARCHITECTURE_AND_VIVA_GUIDE.md)**: Docker, NGINX gateway, Kubernetes, Terraform, and CI/CD pipelines.

---

## ✨ Key Capabilities

| Feature | Description |
| :--- | :--- |
| **Greedy Debt Minimization (DAG)** | Matches largest debtors and creditors to minimize group transfers while preserving `sum(netBalances) === 0` |
| **Dynamic UPI QR Settlements** | Generates `upi://pay` QR codes for PhonePe, GPay, Paytm, and BHIM without holding funds |
| **True Spend & Safe-to-Spend** | Separates personal consumption from fronted group receivables and fixed bills |
| **Splitwise CSV Import & Standardized Exports** | Imports Splitwise CSV history and exports formula-safe RFC 4180 CSV (`\uFEFF`) and `owino.ledger.v1` JSON |
| **Real-Time Audit & Notifications** | Socket.io activity feeds, budgets, recurring rules, and DPDP consent + guided setup tour |
| **High-Speed Persistence & Caching** | Optimistic React Query mutations, user-scoped `useFormDraft` auto-save, local JWKS verification, and Upstash Serverless Redis L2 caching |

---

## 🏗️ Tech Stack

| Layer | Technology |
| :--- | :--- |
| Frontend | Next.js `16.5.1` (App Router), React `19`, TypeScript `5`, Tailwind CSS v4 |
| Charts & Motion | Chart.js (`OwinoChart`), GSAP + ScrollTrigger (landing), Motion, Lucide React |
| Client State | `@tanstack/react-query` (persisted per-user cache + optimistic rollback), Socket.io client |
| Backend | Node.js, Express `4.x`, TypeScript (`:5000` monolith dev / `:5001–:5004` microservices prod) |
| Database & ORM | PostgreSQL 16 (Supabase + PgBouncer), Prisma ORM `6.x` |
| Cache & Rate Limit | Upstash Serverless Redis (`@upstash/redis`, `@upstash/ratelimit`) + L1 in-memory cache |
| Auth & Validation | Supabase Auth (Email, Google, GitHub), local `jose` JWKS/HS256 verification, Zod |
| Infra & CI/CD | Docker Compose, NGINX Gateway, Kubernetes (`k8s/`), Terraform (`terraform/`), GitHub Actions |

---

## 🚀 Quick Start

### Prerequisites
- Node.js `20+` and npm
- A [Supabase](https://supabase.com) PostgreSQL + Auth project
- An [Upstash](https://upstash.com) Redis database (optional in dev; falls back cleanly to L1 memory cache)

### 1. Clone & Install

```bash
git clone https://github.com/vatsal3030/Expense-Tracker.git
cd Expense-Tracker
npm run postinstall
```

### 2. Configure Environment

**Server** — copy `server/.env.example` to `server/.env`:
```env
DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@db.YOUR_REF.supabase.co:6543/postgres?pgbouncer=true
DIRECT_URL=postgresql://postgres:YOUR_PASSWORD@db.YOUR_REF.supabase.co:5432/postgres
SUPABASE_URL=https://YOUR_REF.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
JWT_SECRET=your-jwt-secret
CLIENT_URL=http://localhost:3000
UPSTASH_REDIS_REST_URL=https://YOUR_DB.upstash.io
UPSTASH_REDIS_REST_TOKEN=your-upstash-rest-token
```

**Client** — copy `client/.env.example` to `client/.env.local`:
```env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_REF.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
NEXT_PUBLIC_API_URL=http://localhost:5000/api
```

### 3. Generate Prisma Client & Run Development

```bash
npm run db:generate
npm run dev
```

- Frontend: `http://localhost:3000`
- Backend: `http://localhost:5000`
- Health check: `http://localhost:5000/api/health`

---

## 📁 Repository Structure

```text
├── AGENTS.md                # AI workspace conventions & protected boundaries
├── README.md                # Project overview & quickstart
├── docs/                    # Single canonical documentation hub
├── client/                  # Next.js 16.5 App Router frontend (:3000)
│   ├── src/
│   │   ├── app/             # App Router pages (landing, workspace, auth, docs)
│   │   ├── components/      # Persistent shell, charts (Chart.js), sheets, loaders
│   │   ├── lib/             # API client, Supabase, cartoonAvatars, form drafts, exports
│   │   ├── providers/       # AuthProvider, QueryProvider, ThemeProvider, OnboardingProvider
│   │   └── styles/          # tokens.css (Obsidian v3) & motion.css
│   ├── tests/               # Playwright smoke & WCAG accessibility suites
│   └── Dockerfile
├── server/                  # Express TypeScript API (:5000 monolith / :5001–:5004 prod)
│   ├── src/
│   │   ├── index.ts         # Monolith entry point
│   │   ├── lib/             # prisma, redis (Upstash), cache (L1/L2), jwtVerify, httpCache
│   │   ├── middleware/      # Local JWKS auth, Zod validate, errorHandler
│   │   ├── routes/          # 15 domain route modules
│   │   └── services/        # Identity, Expense, Settlement, Notification services
│   ├── prisma/              # Schema, migrations, seed & clean scripts
│   ├── tests/               # Financial invariants, route & security tests
│   └── Dockerfile
├── nginx/                   # API Gateway configuration
├── k8s/                     # Kubernetes manifests & HPA
├── terraform/               # Infrastructure as Code
├── .github/workflows/       # CI/CD (lint, typecheck, GitLeaks, Trivy)
├── docker-compose.yml       # Local Docker stack
├── docker-compose.prod.yml  # Production Docker stack (NGINX + Redis + 4 microservices)
└── package.json             # Monorepo scripts
```

---

## 🛡️ Security

- **Local JWT Verification + Auth Protection** — `jose` JWKS/HS256 verification with L1 cache and distributed Upstash fixed-window auth rate limiting in production
- **Authorization & Anti-IDOR** — Strict group/resource membership verification on every read/write route
- **Input Validation & Safety** — Zod schema validation on endpoints, parameterized Prisma ORM queries, Helmet headers, strict CORS allowlist, and formula-safe CSV exports

---

## 📄 License

MIT License — built by [Vatsal](https://github.com/vatsal3030).
