# Owino (FairShare) — Documentation Hub

This directory (`docs/`) is the **single source of truth** for system architecture, UI/design tokens, product requirements, landing page specs, DevOps, and deployment across **Owino**.

---

## Document Index

| Document | Purpose & Scope | Update When You Change... |
| :--- | :--- | :--- |
| [ARCHITECTURE.md](ARCHITECTURE.md) | Runtime architecture across `client/` (`Next.js 16.5`, `PersistentAppShell`, `Chart.js`, optimistic cache & `useFormDraft`) and `server/` (monolith/microservices, `Upstash Redis`, O(1) versioned keys, local JWKS auth, DPDP consent, exports) | Backend routes, caching/Redis logic, auth flow, data exports, client providers, or core infrastructure |
| [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md) | Canonical Obsidian FinTech v3 tokens (`client/src/styles/tokens.css`), calibrated radii, typography, cartoon avatars, interactive loaders, `Chart.js` palette, and `@media print` paper stylesheet | Global CSS tokens, UI primitives, typography, chart colors, print rules, or responsive guidelines |
| [landing.md](landing.md) | Public landing page (`/`) architecture, `.owino-landing` tokens, GSAP/ScrollTrigger motion budget, Goa example consistency, and copy truth map | Landing sections (`client/src/components/landing/*`), `/` performance/lazy-loading, or landing copy |
| [DEPLOYMENT_GUIDE.md](DEPLOYMENT_GUIDE.md) | Production deployment guide for Vercel (`client/`), AWS EC2 / App Runner, Render (`render.yaml`), Supabase PostgreSQL, and Upstash Serverless Redis | Environment variables, build/start commands, Dockerfiles, or hosting topology |
| [PRODUCT_REQUIREMENTS_DOCUMENT.md](PRODUCT_REQUIREMENTS_DOCUMENT.md) | Core functional requirements, debt graph rules, personal spend & ledger specs | Product requirements, domain rules, or core feature scope |
| [OWINO_PRODUCT_STRATEGY.md](OWINO_PRODUCT_STRATEGY.md) | Positioning, product strategy ("Two-Front War": True Spend + Shared Ledger), and prioritization | Strategic positioning, pricing tiers, or product roadmap |
| [OWINO_IMPLEMENTATION_PLAN.md](OWINO_IMPLEMENTATION_PLAN.md) | Phased engineering execution plan, invariants, and schema migration milestones | Engineering phases, financial formulas, or schema roadmap |
| [DEVOPS_ARCHITECTURE_AND_VIVA_GUIDE.md](DEVOPS_ARCHITECTURE_AND_VIVA_GUIDE.md) | Full-stack containerization, NGINX reverse proxy, Kubernetes (`k8s/`), Terraform (`terraform/`), and CI/CD (`.github/workflows/ci.yml`) architecture guide | Docker Compose, NGINX routing, K8s manifests, Terraform IaC, or CI security pipelines |

---

## Documentation Conventions

1. **One Documentation Home:** Keep all system specs, architecture notes, design guidelines, and operational runbooks inside `docs/` — avoid loose markdown reports or prompt dumps at the repository root. Root keeps only [README.md](../README.md) (project entrypoint) and [AGENTS.md](../AGENTS.md) (AI agent workspace rules & protected boundaries).
2. **Code-Verified Accuracy:** Only document file paths, symbols, commands, and limits verified directly in the repository.
3. **Sync on Change:** Whenever adding environment variables, caching layers, UI tokens, or services, update the corresponding document in `docs/` in the same pass.
