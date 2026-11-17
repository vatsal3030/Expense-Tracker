-- CreateEnum
CREATE TYPE "ExpenseSource" AS ENUM ('MANUAL', 'STATEMENT_IMPORT', 'SETTLEMENT_AUTO', 'RECURRING_CRON');

-- CreateEnum
CREATE TYPE "BudgetTone" AS ENUM ('GENTLE', 'STRAIGHT', 'ROAST');

-- AlterTable
ALTER TABLE "expenses" ADD COLUMN     "external_ref" TEXT,
ADD COLUMN     "fixed_bill_id" TEXT,
ADD COLUMN     "is_shared" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "merchant" TEXT,
ADD COLUMN     "source" "ExpenseSource" NOT NULL DEFAULT 'MANUAL';

-- Critical Backfill: ensure all existing group expenses are marked as shared
UPDATE "expenses" SET "is_shared" = true WHERE "group_id" IS NOT NULL;

-- CreateTable
CREATE TABLE "user_financial_profiles" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "monthly_income" DECIMAL(12,2) NOT NULL,
    "savings_goal_rate" INTEGER NOT NULL DEFAULT 20,
    "budget_cycle_day" INTEGER NOT NULL DEFAULT 1,
    "budget_tone" "BudgetTone" NOT NULL DEFAULT 'GENTLE',
    "tone_paused_until" TIMESTAMP(3),
    "morning_brief_time" TEXT NOT NULL DEFAULT '08:30',
    "nightly_verdict_time" TEXT NOT NULL DEFAULT '21:30',
    "push_enabled" BOOLEAN NOT NULL DEFAULT true,
    "email_enabled" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "user_financial_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fixed_bills" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "due_day" INTEGER NOT NULL,
    "category" "ExpenseCategory" NOT NULL DEFAULT 'GENERAL',
    "is_auto_paid" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "fixed_bills_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "merchant_rules" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "pattern" TEXT NOT NULL,
    "category" "ExpenseCategory" NOT NULL,
    "is_shared" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "merchant_rules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "daily_pulse_snapshots" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "allowance" DECIMAL(12,2) NOT NULL,
    "spent_today" DECIMAL(12,2) NOT NULL,
    "remaining_today" DECIMAL(12,2) NOT NULL,
    "pool_remaining" DECIMAL(12,2) NOT NULL,
    "top_category" TEXT,
    "verdict_copy" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "daily_pulse_snapshots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "push_subscriptions" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "endpoint" TEXT NOT NULL,
    "p256dh" TEXT NOT NULL,
    "auth" TEXT NOT NULL,
    "user_agent" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "push_subscriptions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "user_financial_profiles_user_id_key" ON "user_financial_profiles"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "merchant_rules_user_id_pattern_key" ON "merchant_rules"("user_id", "pattern");

-- CreateIndex
CREATE UNIQUE INDEX "daily_pulse_snapshots_user_id_date_key" ON "daily_pulse_snapshots"("user_id", "date");

-- CreateIndex
CREATE UNIQUE INDEX "push_subscriptions_endpoint_key" ON "push_subscriptions"("endpoint");

-- CreateIndex
CREATE INDEX "expenses_paid_by_id_is_shared_date_idx" ON "expenses"("paid_by_id", "is_shared", "date");

-- CreateIndex
CREATE UNIQUE INDEX "expenses_paid_by_id_external_ref_key" ON "expenses"("paid_by_id", "external_ref");

-- AddForeignKey
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_fixed_bill_id_fkey" FOREIGN KEY ("fixed_bill_id") REFERENCES "fixed_bills"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_financial_profiles" ADD CONSTRAINT "user_financial_profiles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fixed_bills" ADD CONSTRAINT "fixed_bills_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "merchant_rules" ADD CONSTRAINT "merchant_rules_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "daily_pulse_snapshots" ADD CONSTRAINT "daily_pulse_snapshots_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "push_subscriptions" ADD CONSTRAINT "push_subscriptions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
