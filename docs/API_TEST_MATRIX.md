# API Test Matrix

Complete inventory of all **103 routes** across all **18 router files** in `server/src/routes/*.ts`.

- **Monolith (`server/src/index.ts`):** mounts all routers on port `5000`.
- **Microservices (`server/src/services/*.ts`):**
  - `identity-service` (`5001`): `/api/auth`, `/api/users`, `/api/friends`
  - `expense-service` (`5002`): `/api/groups`, `/api/expenses`, `/api/budgets`, `/api/recurring`, `/api/fx`, `/api/finance`, `/api/import`, `/api/receipts`
  - `settlement-service` (`5003`): `/api/settlements`, `/api/dashboard`, `/api/export`
  - `notification-service` (`5004`): `/api/notifications`, `/api/activities`, `/api/admin`
- **Known production gateway gap (R1):** `nginx/nginx.conf` does **not** yet proxy `location /api/receipts` to `expense-service:5002` (microservice mode returns `404` on `/api/receipts/*` until added).

---

## `activity.routes.ts` — `/api/activities` (`notification-service:5004`)

| Method | Full Mounted Path | Auth Middleware | Zod Validator | Test Coverage |
|---|---|---|---|---|
| GET | `/api/activities/` | `authenticate` | None | None |

## `admin.routes.ts` — `/api/admin` (`notification-service:5004`)

| Method | Full Mounted Path | Auth Middleware | Zod Validator | Test Coverage |
|---|---|---|---|---|
| GET | `/api/admin/overview` | `authenticate` + admin email check | None | `security.test.ts` (401) |
| GET | `/api/admin/users` | `authenticate` + admin email check | None | None (`routes.test.ts` hits `/metrics` 401) |
| GET | `/api/admin/activity` | `authenticate` + admin email check | None | None |
| PATCH | `/api/admin/users/:id/toggle-status` | `authenticate` + admin email check | None | None |

## `auth.routes.ts` — `/api/auth` (`identity-service:5001`)

| Method | Full Mounted Path | Auth Middleware | Zod Validator | Test Coverage |
|---|---|---|---|---|
| POST | `/api/auth/signup` | Public (`distributedAuthRateLimit` + `authRateLimiter`) | `signupSchema` | `security.test.ts` (400) |
| POST | `/api/auth/login` | Public (`distributedAuthRateLimit` + `authRateLimiter`) | `loginSchema` | `security.test.ts` (400) |
| POST | `/api/auth/refresh` | Public | None (inline) | None |
| GET | `/api/auth/me` | `authenticate` | None | None |
| POST | `/api/auth/logout` | `authenticate` | None | None |

## `budget.routes.ts` — `/api/budgets` (`expense-service:5002`)

| Method | Full Mounted Path | Auth Middleware | Zod Validator | Test Coverage |
|---|---|---|---|---|
| POST | `/api/budgets/` | `authenticate` | `createBudgetSchema` | None |
| GET | `/api/budgets/` | `authenticate` | None (pure helpers tested) | `debt-and-bugs.test.ts` (`getPeriodDateRange`, `computeCategorySpendFromExpenses`) |
| PUT | `/api/budgets/:id` | `authenticate` | `updateBudgetSchema` | None |
| DELETE | `/api/budgets/:id` | `authenticate` | None | None |
| GET | `/api/budgets/burn-rate` | `authenticate` | None (pure helpers tested) | `debt-and-bugs.test.ts` (`getPeriodDateRange`, `computeCategorySpendFromExpenses`) |

## `dashboard.routes.ts` — `/api/dashboard` (`settlement-service:5003`)

| Method | Full Mounted Path | Auth Middleware | Zod Validator | Test Coverage |
|---|---|---|---|---|
| GET | `/api/dashboard/overview` | `authenticate` | None | `debt-and-bugs.test.ts` (balance helper unit coverage) |
| GET | `/api/dashboard/summary` | `authenticate` | None | `debt-and-bugs.test.ts` (balance helper unit coverage) |
| GET | `/api/dashboard/spending-trend` | `authenticate` | None | None |
| GET | `/api/dashboard/analytics` | `authenticate` | None | `debt-and-bugs.test.ts` (`buildDailyTrendsBuckets`) |
| GET | `/api/dashboard/gamification` | `authenticate` | None | None |
| GET | `/api/dashboard/true-spend` | `authenticate` | None | `finance.test.ts` (`calculateTrueSpend`) |
| GET | `/api/dashboard/safe-to-spend` | `authenticate` | None | `finance.test.ts` (`calculateSafeToSpend`) |
| GET | `/api/dashboard/daily-pulse/today` | `authenticate` | None | None |
| POST | `/api/dashboard/daily-pulse/snapshot` | `authenticate` | None | None |

## `expense.routes.ts` — `/api/expenses` (`expense-service:5002`)

| Method | Full Mounted Path | Auth Middleware | Zod Validator | Test Coverage |
|---|---|---|---|---|
| POST | `/api/expenses/` | `authenticate` | `createExpenseSchema` | `api-validation.test.ts` (401) |
| GET | `/api/expenses/` | `authenticate` | None | None |
| GET | `/api/expenses/:id` | `authenticate` (`validateUuidParam('id')`) | None | None |
| PUT | `/api/expenses/:id` | `authenticate` (`validateUuidParam('id')`) | `updateExpenseSchema` | None |
| DELETE | `/api/expenses/:id` | `authenticate` (`validateUuidParam('id')`) | None | None |
| GET | `/api/expenses/:id/audit-trail` | `authenticate` (`validateUuidParam('id')`) | None | None |

## `export.routes.ts` — `/api/export` (`settlement-service:5003`)

| Method | Full Mounted Path | Auth Middleware | Zod Validator | Test Coverage |
|---|---|---|---|---|
| GET | `/api/export/group/:groupId` | `authenticate` | None | None |
| GET | `/api/export/personal` | `authenticate` | None | `routes.test.ts` (`buildCsvDocument`, `sanitizeCsvCell`) |
| GET | `/api/export/report` | `authenticate` | None | None |
| POST | `/api/export/import-splitwise` | `authenticate` | `importSplitwiseSchema` | `routes.test.ts` (401), `api-validation.test.ts` (401) |

## `finance.routes.ts` — `/api/finance` (`expense-service:5002`)

| Method | Full Mounted Path | Auth Middleware | Zod Validator | Test Coverage |
|---|---|---|---|---|
| GET | `/api/finance/profile` | `authenticate` | None | None |
| PUT | `/api/finance/profile` | `authenticate` | `profileSchema` | None |
| POST | `/api/finance/fixed-bills` | `authenticate` | `fixedBillSchema` | None |
| PUT | `/api/finance/fixed-bills/:id` | `authenticate` | `fixedBillSchema.partial()` | None |
| DELETE | `/api/finance/fixed-bills/:id` | `authenticate` | None | None |
| POST | `/api/finance/tone/pause` | `authenticate` | None | None |
| POST | `/api/finance/tone/resume` | `authenticate` | None | None |

## `friend.routes.ts` — `/api/friends` (`identity-service:5001`)

| Method | Full Mounted Path | Auth Middleware | Zod Validator | Test Coverage |
|---|---|---|---|---|
| GET | `/api/friends/invite-link` | `authenticate` | None | None |
| POST | `/api/friends/request` | `authenticate` | `friendRequestSchema` | None |
| GET | `/api/friends/` | `authenticate` | None | None |
| GET | `/api/friends/pending` | `authenticate` | None | None |
| GET | `/api/friends/sent` | `authenticate` | None | None |
| PATCH | `/api/friends/:id/accept` | `authenticate` | None | None |
| DELETE | `/api/friends/:id` | `authenticate` | None | None |

## `fx.routes.ts` — `/api/fx` (`expense-service:5002`)

| Method | Full Mounted Path | Auth Middleware | Zod Validator | Test Coverage |
|---|---|---|---|---|
| GET | `/api/fx/rates` | `authenticate` | None | `routes.test.ts` (401) |
| GET | `/api/fx/convert` | `authenticate` | None | `api-validation.test.ts` (401) |
| GET | `/api/fx/currencies` | `authenticate` | None | None |

## `group.routes.ts` — `/api/groups` (`expense-service:5002`)

| Method | Full Mounted Path | Auth Middleware | Zod Validator | Test Coverage |
|---|---|---|---|---|
| GET | `/api/groups/public/:id` | `optionalAuth` (`validateUuidParam('id')`) | None | `security.test.ts` (404), `api-validation.test.ts` (400 invalid UUID) |
| POST | `/api/groups/` | `authenticate` | `createGroupSchema` | None |
| GET | `/api/groups/` | `authenticate` | None | `security.test.ts` (401) |
| GET | `/api/groups/:id/expenses` | `authenticate` (`validateUuidParam('id')`) | None | None |
| GET | `/api/groups/:id` | `authenticate` (`validateUuidParam('id')`) | None | None |
| PUT | `/api/groups/:id` | `authenticate` (`validateUuidParam('id')`) | `updateGroupSchema` | None |
| DELETE | `/api/groups/:id` | `authenticate` (`validateUuidParam('id')`) | None | None |
| POST | `/api/groups/:id/leave` | `authenticate` (`validateUuidParam('id')`) | None | None |
| GET | `/api/groups/:id/export` | `authenticate` (`validateUuidParam('id')`) | None | None |
| GET | `/api/groups/:id/invite` | `authenticate` (`validateUuidParam('id')`) | None | None |
| POST | `/api/groups/:id/join` | `authenticate` (`validateUuidParam('id')`) | `joinGroupSchema` | None |
| POST | `/api/groups/:id/members` | `authenticate` (`validateUuidParam('id')`) | `addMemberSchema` | None |
| DELETE | `/api/groups/:id/members/:userId` | `authenticate` (`validateUuidParam('id')`) | None | None |
| PATCH | `/api/groups/:id/members/:userId/role` | `authenticate` (`validateUuidParam('id')`) | None (inline enum check) | None |
| GET | `/api/groups/:id/balances` | `authenticate` (`validateUuidParam('id')`) | None | `api-validation.test.ts` (401), `debt-and-bugs.test.ts` (`runGreedySimplification` property test) |

## `health.routes.ts` — `/api/health` (monolith & nginx static)

| Method | Full Mounted Path | Auth Middleware | Zod Validator | Test Coverage |
|---|---|---|---|---|
| GET | `/api/health/` | Public | None | `routes.test.ts` (200) |

## `import.routes.ts` — `/api/import` (`expense-service:5002`)

| Method | Full Mounted Path | Auth Middleware | Zod Validator | Test Coverage |
|---|---|---|---|---|
| POST | `/api/import/parse` | `authenticate` | None | None |
| POST | `/api/import/commit` | `authenticate` | `commitImportSchema` | `api-validation.test.ts` (401) |
| GET | `/api/import/leaks` | `authenticate` | None | None |
| GET | `/api/import/rules` | `authenticate` | None | None |
| DELETE | `/api/import/rules/:id` | `authenticate` | None | None |

## `notification.routes.ts` — `/api/notifications` (`notification-service:5004`)

| Method | Full Mounted Path | Auth Middleware | Zod Validator | Test Coverage |
|---|---|---|---|---|
| GET | `/api/notifications/` | `authenticate` | None | None |
| PATCH | `/api/notifications/:id/read` | `authenticate` | None | None |
| POST | `/api/notifications/mark-all-read` | `authenticate` | None | None |
| DELETE | `/api/notifications/` | `authenticate` | None | None |
| DELETE | `/api/notifications/:id` | `authenticate` | None | None |
| GET | `/api/notifications/push/vapid-public-key` | `authenticate` | None | None |
| POST | `/api/notifications/push/subscribe` | `authenticate` | None (inline SSRF check via `isSafePushEndpoint`) | `api-validation.test.ts` (401 + `isSafePushEndpoint`) |
| POST | `/api/notifications/push/unsubscribe` | `authenticate` | None | None |

## `receipt.routes.ts` — `/api/receipts` (`expense-service:5002` — missing in `nginx/nginx.conf`)

| Method | Full Mounted Path | Auth Middleware | Zod Validator | Test Coverage |
|---|---|---|---|---|
| GET | `/api/receipts/status` | `authenticate` | None | `receipt-scanner.test.ts` (401) |
| POST | `/api/receipts/scan` | `authenticate` (Upstash/in-memory 15/10m rate limit) | `scanReceiptSchema` + `RawReceiptExtractionSchema` | `receipt-scanner.test.ts` (401 + magic bytes + verification), `debt-and-bugs.test.ts` (R2 draft + R4 roundOff tolerance) |

## `recurring.routes.ts` — `/api/recurring` (`expense-service:5002`)

| Method | Full Mounted Path | Auth Middleware | Zod Validator | Test Coverage |
|---|---|---|---|---|
| GET | `/api/recurring/` | `authenticate` | None | `routes.test.ts` (401) |
| GET | `/api/recurring/:id` | `authenticate` (`validateUuidParam('id')`) | None | None |
| POST | `/api/recurring/` | `authenticate` | `createRecurringSchema` | None |
| PUT | `/api/recurring/:id` | `authenticate` (`validateUuidParam('id')`) | `updateRecurringSchema` | None |
| DELETE | `/api/recurring/:id` | `authenticate` (`validateUuidParam('id')`) | None | None |
| POST | `/api/recurring/process` | `authenticate` + `CRON_SECRET` (`x-cron-secret`) or admin email | None | `security.test.ts` (401) |

## `settlement.routes.ts` — `/api/settlements` (`settlement-service:5003`)

| Method | Full Mounted Path | Auth Middleware | Zod Validator | Test Coverage |
|---|---|---|---|---|
| POST | `/api/settlements/` | `authenticate` | `createSettlementSchema` | None |
| GET | `/api/settlements/simplified` | `authenticate` | None | `debt-and-bugs.test.ts` (`computeLedgerBalanceMap`, `runGreedySimplification`) |
| GET | `/api/settlements/` | `authenticate` | None | `security.test.ts` (401) |
| PATCH | `/api/settlements/:id/confirm` | `authenticate` (`validateUuidParam('id')`) | None | None |
| PATCH | `/api/settlements/:id/reject` | `authenticate` (`validateUuidParam('id')`) | None | None |
| DELETE | `/api/settlements/:id` | `authenticate` (`validateUuidParam('id')`) | None | None |

## `user.routes.ts` — `/api/users` (`identity-service:5001`)

| Method | Full Mounted Path | Auth Middleware | Zod Validator | Test Coverage |
|---|---|---|---|---|
| GET | `/api/users/profile` | `authenticate` | None | None |
| GET | `/api/users/check-username` | `authenticate` | None | None |
| PUT | `/api/users/profile` | `authenticate` | `updateProfileSchema` | None |
| GET | `/api/users/onboarding` | `authenticate` | None | None |
| POST | `/api/users/consent` | `authenticate` | `consentSchema` | None |
| POST | `/api/users/onboarding` | `authenticate` | `onboardingSchema` | None |
| GET | `/api/users/search` | `authenticate` | None | None |
| GET | `/api/users/:id/public-profile` | `authenticate` | None | None |
| DELETE | `/api/users/me` | `authenticate` | None | None |

---

## Summary & Follow-up Test Gaps

- **Total routers:** 18
- **Total routes:** 103
- **Priority write-route integration gaps:** authenticated IDOR, boundary amounts (`0`, `0.001`, `1e9`, negative), paise splitting (`₹100/3`), `Idempotency-Key` replay, non-member group rejection, and concurrent confirm/reject tests across `/api/expenses`, `/api/settlements`, `/api/groups`, `/api/budgets`, `/api/recurring`, and `/api/import`.
- **Gateway gap:** add `location /api/receipts` proxying to `expense_service` (`5002`) in `nginx/nginx.conf` (protected boundary — requires approval).
