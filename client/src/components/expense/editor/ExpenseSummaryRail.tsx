'use client';

import React, { useState } from 'react';
import {
  AlertCircle,
  Check,
  ChevronDown,
  RotateCcw,
  Trash2,
  Users,
} from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import CategoryIcon from '@/components/common/CategoryIcon';
import { cn } from '@/lib/utils';
import {
  cleanEditorName,
  computeMemberShare,
  formatCategoryName,
  type EditorMember,
  type SplitMetrics,
  type SplitType,
} from './expenseEditorTypes';

export interface ExpenseSummaryRailProps {
  numericTotal: number;
  currencySymbol?: string;
  category: string;
  payerDisplayName: string;
  myNetStanding: number;
  splitType: SplitType;
  splitMetrics: SplitMetrics;
  activeMembers: EditorMember[];
  currentUserId?: string;
  exactAmounts: Record<string, string>;
  percentages: Record<string, string>;
  shares: Record<string, string>;
  adjustments: Record<string, string>;
  submitting: boolean;
  canSubmit: boolean;
  disabledReason?: string;
  isEditMode: boolean;
  onClearForm: () => void;
  onCancel: () => void;
}

const SPLIT_BADGE_LABELS: Record<SplitType, string> = {
  EQUAL: 'Equal',
  EXACT: 'Exact',
  PERCENTAGE: 'Percent',
  SHARES: 'Shares',
  ADJUSTMENT: 'Adjusted',
};

export function ExpenseSummaryRail({
  numericTotal,
  currencySymbol = '₹',
  category,
  payerDisplayName,
  myNetStanding,
  splitType,
  splitMetrics,
  activeMembers,
  currentUserId,
  exactAmounts,
  percentages,
  shares,
  adjustments,
  submitting,
  canSubmit,
  disabledReason,
  isEditMode,
  onClearForm,
  onCancel,
}: ExpenseSummaryRailProps) {
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  const netLabel =
    myNetStanding > 0.005
      ? `+${currencySymbol}${myNetStanding.toFixed(2)}`
      : myNetStanding < -0.005
        ? `−${currencySymbol}${Math.abs(myNetStanding).toFixed(2)}`
        : `${currencySymbol}0.00`;

  const netToneClass =
    myNetStanding > 0.005
      ? 'text-[#34D399]'
      : myNetStanding < -0.005
        ? 'text-[#FB7185]'
        : 'text-[#F5F5F7]';

  const netBoxClass =
    myNetStanding > 0.005
      ? 'bg-[#10B981]/10 border-[#10B981]/30'
      : myNetStanding < -0.005
        ? 'bg-[#FB7185]/10 border-[#FB7185]/30'
        : 'bg-[#0A0A0D] border-white/[0.08]';

  return (
    <>
      {/* Desktop Sticky Right Rail */}
      <div className="hidden lg:block lg:sticky lg:top-20 space-y-4">
        <Card
          className={cn(
            'p-5 space-y-4',
            !splitMetrics.isValid && numericTotal > 0
              ? 'border-[#FB7185]/40'
              : 'border-white/[0.09]',
          )}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-[#10B981] shadow-[0_0_8px_#10B981]" />
              <span className="text-xs font-semibold text-[#B6C2BB]">
                Live split summary
              </span>
            </div>
            <Badge variant="secondary">{SPLIT_BADGE_LABELS[splitType]}</Badge>
          </div>

          {/* Total Bill Hero */}
          <div>
            <span className="text-xs text-[#71717A]">Total Bill Amount</span>
            <div className="mt-1 flex items-center justify-between gap-2">
              <span className="text-3xl font-bold tracking-[-0.025em] text-[#F5F5F7] tabular-nums">
                {currencySymbol}
                {numericTotal.toFixed(2)}
              </span>
              <Badge variant="outline" className="gap-1.5">
                <CategoryIcon category={category} size={12} />
                <span>{formatCategoryName(category)}</span>
              </Badge>
            </div>
            <p className="mt-1 text-xs text-[#A1A1AA]">
              Paid by <strong className="text-[#F5F5F7]">{payerDisplayName}</strong>
            </p>
          </div>

          {/* Personal Net Impact */}
          <div className={cn('rounded-xl border p-3.5 space-y-0.5', netBoxClass)}>
            <span className="text-xs font-medium text-[#B6C2BB]">
              Your net impact
            </span>
            <p className={cn('text-xl font-bold tabular-nums', netToneClass)}>
              {netLabel}
            </p>
            <p className="text-[11px] text-[#A1A1AA]">
              {myNetStanding > 0.005
                ? 'Others owe you this amount.'
                : myNetStanding < -0.005
                  ? 'You owe this amount to the payer.'
                  : 'Settled or not involved in this split.'}
            </p>
          </div>

          {/* Math & Readiness Status — never show green Ready on an empty/invalid form */}
          <div className="flex items-center gap-2 text-xs">
            {activeMembers.length === 0 ? (
              <>
                <AlertCircle className="h-4 w-4 text-[#8A978F] shrink-0" />
                <span className="font-medium text-[#8A978F]">
                  Select at least 1 participant
                </span>
              </>
            ) : numericTotal <= 0 ? (
              <>
                <AlertCircle className="h-4 w-4 text-[#8A978F] shrink-0" />
                <span className="font-medium text-[#8A978F]">
                  Enter an amount to calculate splits
                </span>
              </>
            ) : !payerDisplayName || payerDisplayName === 'Selected Payer' ? (
              <>
                <AlertCircle className="h-4 w-4 text-[#FFC247] shrink-0" />
                <span className="font-medium text-[#FFC247]">
                  Choose who paid
                </span>
              </>
            ) : splitMetrics.isValid ? (
              <>
                <Check className="h-4 w-4 text-[var(--credit)] shrink-0" />
                <span className="font-medium text-[var(--credit)]">
                  Totals match (100%)
                </span>
              </>
            ) : (
              <>
                <AlertCircle className="h-4 w-4 text-[var(--debt)] shrink-0" />
                <span className="font-medium text-[var(--debt)]">{splitMetrics.message}</span>
              </>
            )}
          </div>

          {/* Participant Allocations List */}
          <div className="border-t border-white/[0.08] pt-3.5 space-y-2.5">
            <span className="block text-xs font-semibold text-[#8A978F]">
              Participant shares ({activeMembers.length})
            </span>

            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
              {activeMembers.map((m, idx) => {
                const isYou = m.userId === currentUserId;
                const display = isYou ? 'You' : cleanEditorName(m.user?.name);
                const shareAmt = computeMemberShare({
                  uid: m.userId,
                  index: idx,
                  splitType,
                  numericTotal,
                  activeMembers,
                  exactAmounts,
                  percentages,
                  shares,
                  adjustments,
                });
                const pct =
                  numericTotal > 0 ? Math.round((shareAmt / numericTotal) * 100) : 0;

                return (
                  <div
                    key={m.userId}
                    className="flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={cn(
                          'flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-bold border shrink-0',
                          isYou
                            ? 'bg-[#10B981]/16 border-[#10B981]/35 text-[#34D399]'
                            : 'bg-white/[0.06] border-white/[0.10] text-[#F5F5F7]',
                        )}
                      >
                        {display.charAt(0).toUpperCase()}
                      </span>
                      <span
                        className={cn(
                          'truncate',
                          isYou ? 'font-semibold text-[#F5F5F7]' : 'text-[#A1A1AA]',
                        )}
                      >
                        {display}
                      </span>
                    </div>

                    <div className="text-right shrink-0 tabular-nums">
                      <span
                        className={cn(
                          'font-semibold',
                          isYou ? 'text-[#34D399]' : 'text-[#F5F5F7]',
                        )}
                      >
                        {currencySymbol}
                        {shareAmt.toFixed(2)}
                      </span>
                      <span className="ml-1.5 text-[10px] text-[#71717A]">
                        {pct}%
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Primary Submit CTA */}
          <div className="pt-1 space-y-2">
            <Button
              type="submit"
              variant="primary"
              size="lg"
              loading={submitting}
              disabled={!canSubmit || submitting}
              className={cn(
                'w-full rounded-full font-semibold transition-all',
                canSubmit && !submitting
                  ? 'bg-[#2FD39A] text-[#04130D] hover:bg-[#4BE0AC] opacity-100 shadow-[0_0_20px_-6px_rgba(47,211,154,0.6)]'
                  : 'opacity-50 cursor-not-allowed',
              )}
            >
              {!submitting ? <Check className="h-4 w-4" /> : null}
              <span>
                {submitting
                  ? 'Saving...'
                  : isEditMode
                    ? 'Update Expense'
                    : 'Save Expense'}
              </span>
            </Button>
            {!canSubmit && disabledReason ? (
              <p className="text-center text-xs text-[#8A978F]">{disabledReason}</p>
            ) : null}

            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                onClick={onClearForm}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#FB7185] hover:text-[#FDA4AF] transition-colors cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Clear Form</span>
              </button>
              <button
                type="button"
                onClick={onCancel}
                className="text-xs font-medium text-[#A1A1AA] hover:text-[#F5F5F7] transition-colors cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </Card>
      </div>

      {/* Mobile Collapsible Participant Drawer + Action Stack */}
      <div className="lg:hidden space-y-3">
        <Card className="overflow-hidden">
          <button
            type="button"
            onClick={() => setMobileDrawerOpen((prev) => !prev)}
            aria-expanded={mobileDrawerOpen}
            className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-white/[0.03] transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#10B981]/14 border border-[#10B981]/30 text-[#34D399] shrink-0">
                <Users className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#F5F5F7]">
                  Participant Shares · {activeMembers.length}{' '}
                  {activeMembers.length === 1 ? 'person' : 'people'}
                </p>
                <p className="text-[11px] text-[#A1A1AA] truncate">
                  Paid by {payerDisplayName} · {SPLIT_BADGE_LABELS[splitType]}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <span className={cn('text-xs font-bold tabular-nums', netToneClass)}>
                {netLabel}
              </span>
              <ChevronDown
                className={cn(
                  'h-4 w-4 text-[#71717A] transition-transform',
                  mobileDrawerOpen && 'rotate-180',
                )}
              />
            </div>
          </button>

          {mobileDrawerOpen ? (
            <div className="px-4 pb-4 pt-2 border-t border-white/[0.08] space-y-3">
              <div className={cn('rounded-xl border p-3 flex items-center justify-between', netBoxClass)}>
                <span className="text-xs text-[#A1A1AA]">Your net impact</span>
                <span className={cn('text-sm font-bold tabular-nums', netToneClass)}>
                  {netLabel}
                </span>
              </div>

              <div className="space-y-2">
                {activeMembers.map((m, idx) => {
                  const isYou = m.userId === currentUserId;
                  const display = isYou ? 'You' : cleanEditorName(m.user?.name);
                  const shareAmt = computeMemberShare({
                    uid: m.userId,
                    index: idx,
                    splitType,
                    numericTotal,
                    activeMembers,
                    exactAmounts,
                    percentages,
                    shares,
                    adjustments,
                  });
                  const pct =
                    numericTotal > 0 ? Math.round((shareAmt / numericTotal) * 100) : 0;

                  return (
                    <div
                      key={m.userId}
                      className="flex items-center justify-between text-xs py-1"
                    >
                      <span className={isYou ? 'font-semibold text-[#F5F5F7]' : 'text-[#A1A1AA]'}>
                        {display}
                      </span>
                      <span className="font-semibold text-[#F5F5F7] tabular-nums">
                        {currencySymbol}
                        {shareAmt.toFixed(2)}{' '}
                        <span className="text-[10px] text-[#71717A] font-normal">
                          ({pct}%)
                        </span>
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}
        </Card>

        <div className="space-y-2">
          <Button
            type="submit"
            variant="primary"
            size="lg"
            loading={submitting}
            disabled={!canSubmit || submitting}
            className={cn(
              'w-full rounded-full font-semibold transition-all',
              canSubmit && !submitting
                ? 'bg-[#2FD39A] text-[#04130D] hover:bg-[#4BE0AC] opacity-100 shadow-[0_0_20px_-6px_rgba(47,211,154,0.6)]'
                : 'opacity-50 cursor-not-allowed',
            )}
          >
            {!submitting ? <Check className="h-4 w-4" /> : null}
            <span>
              {submitting
                ? 'Saving...'
                : isEditMode
                  ? 'Update Expense'
                  : 'Save Expense'}
            </span>
          </Button>
          {!canSubmit && disabledReason ? (
            <p className="text-center text-xs text-[#8A978F]">{disabledReason}</p>
          ) : null}

          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              variant="secondary"
              size="md"
              onClick={onCancel}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="md"
              onClick={onClearForm}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Clear</span>
            </Button>
          </div>
        </div>
      </div>
    </>
  );
}
