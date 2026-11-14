'use client';

import * as React from 'react';
import { GlassPanel } from '@/components/ui/GlassPanel';
import { Button, IconButton } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { StatCard } from '@/components/ui/StatCard';
import { ListRow } from '@/components/ui/ListRow';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';
import { Modal } from '@/components/ui/Modal';
import { formatINR } from '@/lib/utils';
import { ArrowUpRight, ArrowDownRight, Wallet, Users, Receipt, Bell, Shield, CheckCircle } from 'lucide-react';

export default function DesignSystemPage() {
  const [tab, setTab] = React.useState('overview');
  const [modalOpen, setModalOpen] = React.useState(false);

  return (
    <div className="min-h-screen p-6 sm:p-10 max-w-[1280px] mx-auto space-y-10 text-[var(--ink-0)]">
      {/* Header */}
      <div>
        <h1 className="text-[28px] font-semibold tracking-tight">Owino Design System</h1>
        <p className="text-[15px] text-[var(--ink-1)] mt-1">
          Liquid Glass Primitives, Tokens, and Component States
        </p>
      </div>

      {/* Glass Levels */}
      <section className="space-y-4">
        <h2 className="text-[18px] font-semibold text-[var(--ink-1)]">Glass Panels</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <GlassPanel level={1} className="p-6">
            <div className="text-[12px] uppercase tracking-[0.06em] text-[var(--ink-2)]">Level 1 (Default)</div>
            <div className="text-[16px] font-semibold mt-2">Surface Background</div>
            <p className="text-[13px] text-[var(--ink-1)] mt-1">Used for standard content cards and main layouts.</p>
          </GlassPanel>

          <GlassPanel level={2} className="p-6">
            <div className="text-[12px] uppercase tracking-[0.06em] text-[var(--ink-2)]">Level 2 (Raised)</div>
            <div className="text-[16px] font-semibold mt-2">Raised Glass</div>
            <p className="text-[13px] text-[var(--ink-1)] mt-1">Used for sticky headers and elevated summary panels.</p>
          </GlassPanel>

          <GlassPanel level={3} className="p-6">
            <div className="text-[12px] uppercase tracking-[0.06em] text-[var(--ink-2)]">Level 3 (Overlay)</div>
            <div className="text-[16px] font-semibold mt-2">Overlay Glass</div>
            <p className="text-[13px] text-[var(--ink-1)] mt-1">Used for modals, dropdowns, and flyout menus.</p>
          </GlassPanel>
        </div>
      </section>

      {/* Buttons & Chips */}
      <section className="space-y-4">
        <h2 className="text-[18px] font-semibold text-[var(--ink-1)]">Buttons & Badges</h2>
        <GlassPanel level={1} className="p-6 space-y-6">
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="primary">Primary Button</Button>
            <Button variant="secondary">Secondary Glass</Button>
            <Button variant="ghost">Ghost Button</Button>
            <Button variant="destructive">Destructive</Button>
            <Button variant="primary" disabled>Disabled</Button>
            <IconButton aria-label="Notifications" variant="secondary">
              <Bell className="w-4 h-4" />
            </IconButton>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Badge variant="neutral">Neutral Status</Badge>
            <Badge variant="success">Confirmed</Badge>
            <Badge variant="warning">Pending Confirmation</Badge>
            <Badge variant="danger">Declined</Badge>
          </div>
        </GlassPanel>
      </section>

      {/* Segmented Controls & Form Inputs */}
      <section className="space-y-4">
        <h2 className="text-[18px] font-semibold text-[var(--ink-1)]">Navigation & Inputs</h2>
        <GlassPanel level={1} className="p-6 space-y-6">
          <div className="flex items-center gap-4">
            <SegmentedControl
              options={[
                { value: 'overview', label: 'Overview', badge: 12 },
                { value: 'expenses', label: 'Expenses', badge: 5 },
                { value: 'settlements', label: 'Settlements' },
              ]}
              value={tab}
              onChange={setTab}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-xl">
            <Input label="Expense Title" placeholder="e.g. Dinner in Koramangala" />
            <Input label="Amount" placeholder="₹0" error="Amount must be greater than zero" />
          </div>
        </GlassPanel>
      </section>

      {/* Stat Cards */}
      <section className="space-y-4">
        <h2 className="text-[18px] font-semibold text-[var(--ink-1)]">Stat Cards</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
          <StatCard
            label="Net Balance"
            value={formatINR(2450, { signed: true })}
            sentiment="positive"
            delta={<><ArrowUpRight className="w-4 h-4" /> You are owed</>}
            deltaType="positive"
            icon={<Wallet className="w-4 h-4" />}
          />
          <StatCard
            label="Total Owed"
            value={formatINR(-640)}
            sentiment="negative"
            delta={<><ArrowDownRight className="w-4 h-4" /> 1 pending settlement</>}
            deltaType="negative"
            icon={<Receipt className="w-4 h-4" />}
          />
          <StatCard
            label="Active Groups"
            value="3"
            sentiment="neutral"
            delta="12 total members"
            icon={<Users className="w-4 h-4" />}
          />
        </div>
      </section>

      {/* List Rows */}
      <section className="space-y-4">
        <h2 className="text-[18px] font-semibold text-[var(--ink-1)]">List Rows</h2>
        <GlassPanel level={1} className="p-0 overflow-hidden">
          <ListRow
            icon={<Receipt className="w-5 h-5 text-[var(--accent)]" />}
            title="Dinner at Toit"
            meta="Paid by Vatsal V. • 4 shares"
            amount={formatINR(450)}
            caption="you owe"
            amountSentiment="negative"
            onClick={() => {}}
          />
          <ListRow
            icon={<CheckCircle className="w-5 h-5 text-[var(--pos)]" />}
            title="UPI Payment from Prince S."
            meta="Confirmed 2h ago"
            amount={formatINR(1200)}
            caption="received"
            amountSentiment="positive"
            onClick={() => {}}
          />
        </GlassPanel>
      </section>

      {/* Empty State & Skeletons */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <GlassPanel level={1} className="p-6">
          <h3 className="text-[16px] font-semibold mb-4 text-[var(--ink-1)]">Loading Skeletons</h3>
          <div className="space-y-3">
            <Skeleton className="h-6 w-1/3" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-20 w-full" />
          </div>
        </GlassPanel>

        <EmptyState
          icon={<Shield className="w-6 h-6" />}
          title="All Settled Up"
          description="You do not have any pending debts or unsettled transactions."
          actionLabel="Open Modal Preview"
          onAction={() => setModalOpen(true)}
        />
      </section>

      {/* Modal Preview */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Liquid Glass Modal"
        description="This modal utilizes the level 3 glass overlay with subtle backdrop blur."
      >
        <div className="space-y-4 py-2">
          <p className="text-[14px] text-[var(--ink-1)]">
            Every modal in Owino is standard-compliant, handles Escape key presses, and prevents body scroll.
          </p>
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={() => setModalOpen(false)}>
              Confirm Action
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

