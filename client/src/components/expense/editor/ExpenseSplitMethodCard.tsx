'use client';

import React from 'react';
import {
  AlertCircle,
  Calculator,
  Check,
  Divide,
  Equal,
  Percent,
  RefreshCw,
  Scale,
  SlidersHorizontal,
  Sparkles,
  UtensilsCrossed,
  Zap,
} from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import UserAvatar from '@/components/common/UserAvatar';
import { cn } from '@/lib/utils';
import {
  cleanEditorName,
  computeMemberShare,
  type EditorMember,
  type SplitMetrics,
  type SplitType,
} from './expenseEditorTypes';

const SPLIT_OPTIONS: Array<{ value: SplitType; label: string; icon: React.ReactNode }> = [
  { value: 'EQUAL', label: 'Equal', icon: <Equal className="h-3.5 w-3.5" /> },
  { value: 'EXACT', label: 'Exact', icon: <SlidersHorizontal className="h-3.5 w-3.5" /> },
  { value: 'PERCENTAGE', label: 'Percent', icon: <Percent className="h-3.5 w-3.5" /> },
  { value: 'SHARES', label: 'Shares', icon: <Divide className="h-3.5 w-3.5" /> },
  { value: 'ADJUSTMENT', label: 'Adjust', icon: <Sparkles className="h-3.5 w-3.5" /> },
];

export interface ExpenseSplitMethodCardProps {
  splitType: SplitType;
  onSplitTypeChange: (value: SplitType) => void;
  numericTotal: number;
  currencySymbol?: string;
  allMembersCount: number;
  activeMembers: EditorMember[];
  selectedMemberIds: string[];
  paidById: string;
  currentUserId?: string;
  exactAmounts: Record<string, string>;
  onExactAmountChange: (userId: string, val: string) => void;
  percentages: Record<string, string>;
  onPercentageChange: (userId: string, val: string) => void;
  shares: Record<string, string>;
  onSharesChange: (userId: string, val: string) => void;
  adjustments: Record<string, string>;
  onAdjustmentChange: (userId: string, val: string) => void;
  splitMetrics: SplitMetrics;
  onPresetEqualAll: () => void;
  onPresetYouPaidTheyOwe: () => void;
  onPresetTheyPaidYouOwe: () => void;
  onAutoDistributeExact: () => void;
  onAutoDistributePercentages: () => void;
  onResetShares: () => void;
  onResetAdjustments: () => void;
  onOpenItemizedModal?: () => void;
  notes: string;
  onNotesChange: (val: string) => void;
}

export function ExpenseSplitMethodCard({
  splitType,
  onSplitTypeChange,
  numericTotal,
  currencySymbol = '₹',
  allMembersCount,
  activeMembers,
  selectedMemberIds,
  paidById,
  currentUserId,
  exactAmounts,
  onExactAmountChange,
  percentages,
  onPercentageChange,
  shares,
  onSharesChange,
  adjustments,
  onAdjustmentChange,
  splitMetrics,
  onPresetEqualAll,
  onPresetYouPaidTheyOwe,
  onPresetTheyPaidYouOwe,
  onAutoDistributeExact,
  onAutoDistributePercentages,
  onResetShares,
  onResetAdjustments,
  onOpenItemizedModal,
  notes,
  onNotesChange,
}: ExpenseSplitMethodCardProps) {
  const isPristine = Boolean(splitMetrics.isPristine) || numericTotal <= 0;

  return (
    <div className="space-y-4">
      <Card className="p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#10B981]/14 border border-[#10B981]/30 text-[11px] font-bold text-[#34D399]">
              3
            </span>
            <h2 className="text-xs font-semibold text-[#B6C2BB]">
              Split method &amp; allocation
            </h2>
          </div>

          {onOpenItemizedModal ? (
            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={onOpenItemizedModal}
              className="text-[#B6C2BB] hover:text-[#F2F7F4] border border-white/[0.10] hover:bg-white/[0.06]"
            >
              <UtensilsCrossed className="h-3.5 w-3.5" />
              <span>Split by dish</span>
            </Button>
          ) : null}
        </div>

        {/* Fast Split Presets */}
        <div className="rounded-xl bg-[#0A0A0D] border border-dashed border-white/[0.12] p-3 space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[#B6C2BB]">
            <Zap className="h-3.5 w-3.5 text-[#34D399]" />
            <span>Quick presets</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={onPresetEqualAll}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors cursor-pointer',
                splitType === 'EQUAL' && selectedMemberIds.length === allMembersCount
                  ? 'bg-[#10B981]/16 border-[#10B981]/40 text-[#34D399] font-semibold'
                  : 'bg-[#141418] border-white/[0.09] text-[#A1A1AA] hover:text-[#F5F5F7] hover:border-white/[0.18]',
              )}
            >
              <Check className="h-3 w-3" />
              <span>Split Equally (All)</span>
            </button>
            <button
              type="button"
              onClick={onPresetYouPaidTheyOwe}
              className="inline-flex items-center rounded-full border border-white/[0.09] bg-[#141418] px-3 py-1 text-xs font-medium text-[#A1A1AA] hover:text-[#F5F5F7] hover:border-white/[0.18] transition-colors cursor-pointer"
            >
              You Paid, They Owe 100%
            </button>
            <button
              type="button"
              onClick={onPresetTheyPaidYouOwe}
              className="inline-flex items-center rounded-full border border-white/[0.09] bg-[#141418] px-3 py-1 text-xs font-medium text-[#A1A1AA] hover:text-[#F5F5F7] hover:border-white/[0.18] transition-colors cursor-pointer"
            >
              They Paid, You Owe 100%
            </button>
          </div>
        </div>

        {/* Split Type Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {SPLIT_OPTIONS.map((opt) => {
            const active = splitType === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => onSplitTypeChange(opt.value)}
                className={cn(
                  'inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl border text-xs whitespace-nowrap transition-all cursor-pointer shrink-0',
                  active
                    ? 'bg-[#10B981] border-[#10B981] text-[#04110B] font-semibold shadow-[0_0_16px_-4px_rgba(16,185,129,0.45)]'
                    : 'bg-[#141418] border-white/[0.09] text-[#A1A1AA] font-medium hover:text-[#F5F5F7] hover:border-white/[0.18]',
                )}
              >
                {opt.icon}
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>

        {/* Status & Auto-Distribute Banner */}
        <div
          className={cn(
            'rounded-xl border p-3.5 flex flex-wrap items-center justify-between gap-2.5',
            isPristine
              ? 'bg-[#141418]/70 border-white/[0.08]'
              : splitMetrics.isValid
                ? 'bg-[#10B981]/[0.08] border-[#10B981]/30'
                : 'bg-[#FB7185]/[0.08] border-[#FB7185]/35',
          )}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            {isPristine ? (
              <Scale className="h-4 w-4 text-[#A1A1AA] shrink-0" />
            ) : splitMetrics.isValid ? (
              <Check className="h-4 w-4 text-[#34D399] shrink-0" />
            ) : (
              <AlertCircle className="h-4 w-4 text-[#FB7185] shrink-0" />
            )}
            <div className="min-w-0">
              <p
                className={cn(
                  'text-xs font-semibold',
                  isPristine
                    ? 'text-[#F5F5F7]'
                    : splitMetrics.isValid
                      ? 'text-[#34D399]'
                      : 'text-[#FB7185]',
                )}
              >
                {splitMetrics.message}
              </p>
              {numericTotal > 0 ? (
                <p className="text-[11px] text-[#A1A1AA] tabular-nums mt-0.5">
                  Bill {currencySymbol}
                  {numericTotal.toFixed(2)} · Allocated {currencySymbol}
                  {splitMetrics.totalAllocated.toFixed(2)}
                </p>
              ) : null}
            </div>
          </div>

          {splitType === 'EXACT' ? (
            <Button
              type="button"
              variant="secondary"
              size="xs"
              onClick={onAutoDistributeExact}
            >
              <Calculator className="h-3.5 w-3.5" />
              <span>Distribute Remaining</span>
            </Button>
          ) : null}
          {splitType === 'PERCENTAGE' ? (
            <Button
              type="button"
              variant="secondary"
              size="xs"
              onClick={onAutoDistributePercentages}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Split % Equally</span>
            </Button>
          ) : null}
          {splitType === 'SHARES' ? (
            <Button
              type="button"
              variant="secondary"
              size="xs"
              onClick={onResetShares}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Reset 1 Share Each</span>
            </Button>
          ) : null}
          {splitType === 'ADJUSTMENT' ? (
            <Button
              type="button"
              variant="secondary"
              size="xs"
              onClick={onResetAdjustments}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Clear Adjustments</span>
            </Button>
          ) : null}
        </div>

        {/* Equal summary or Individual Allocation Inputs */}
        {splitType === 'EQUAL' ? (
          <div className="rounded-xl bg-[#0A0A0D] border border-white/[0.08] p-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-sm font-semibold text-[#F5F5F7] tabular-nums">
                <span className="text-lg font-bold text-[#34D399]">
                  {currencySymbol}
                  {(splitMetrics.perPerson ?? 0).toFixed(2)}
                </span>{' '}
                each · {activeMembers.length}{' '}
                {activeMembers.length === 1 ? 'person' : 'people'}
              </p>
              <p className="text-xs text-[#71717A] mt-0.5">
                Total split equally among selected participants
              </p>
            </div>
            <Badge variant="emerald">Equal Split</Badge>
          </div>
        ) : (
          <div className="space-y-2">
            {activeMembers.map((m, index) => {
              const uid = m.userId;
              const isPayer = uid === paidById;
              const isYou = uid === currentUserId;
              const display = cleanEditorName(m.user?.name, isYou ? 'You' : 'Member');
              const computed = computeMemberShare({
                uid,
                index,
                splitType,
                numericTotal,
                activeMembers,
                exactAmounts,
                percentages,
                shares,
                adjustments,
              });

              return (
                <div
                  key={uid}
                  className="rounded-xl bg-[#141418] border border-white/[0.08] hover:border-white/[0.15] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <UserAvatar
                      name={m.user?.name || display}
                      avatarUrl={m.user?.avatarUrl}
                      size="sm"
                      tone={isYou ? 'emerald' : 'default'}
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm font-medium text-[#F5F5F7] truncate">
                          {display} {isYou ? '(You)' : ''}
                        </span>
                        {isPayer ? <Badge variant="emerald">Paid</Badge> : null}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-3">
                    {splitType === 'EXACT' ? (
                      <Input
                        type="number"
                        inputMode="decimal"
                        step="any"
                        min="0"
                        placeholder="0.00"
                        value={exactAmounts[uid] || ''}
                        onChange={(e) => onExactAmountChange(uid, e.target.value)}
                        leadingIcon={
                          <span className="text-xs font-bold text-[#A1A1AA]">
                            {currencySymbol}
                          </span>
                        }
                        containerClassName="h-10 sm:h-9 w-36"
                        className="text-base sm:text-xs font-semibold tabular-nums"
                      />
                    ) : null}

                    {splitType === 'PERCENTAGE' ? (
                      <>
                        <Input
                          type="number"
                          inputMode="decimal"
                          step="any"
                          min="0"
                          max="100"
                          placeholder="0"
                          value={percentages[uid] || ''}
                          onChange={(e) => onPercentageChange(uid, e.target.value)}
                          trailingElement={
                            <span className="text-xs font-semibold text-[#A1A1AA]">%</span>
                          }
                          containerClassName="h-10 sm:h-9 w-28"
                          className="text-base sm:text-xs font-semibold tabular-nums"
                        />
                        <span className="text-xs font-semibold text-[#A1A1AA] tabular-nums min-w-[72px] text-right">
                          = {currencySymbol}
                          {computed.toFixed(2)}
                        </span>
                      </>
                    ) : null}

                    {splitType === 'SHARES' ? (
                      <>
                        <Input
                          type="number"
                          inputMode="decimal"
                          step="any"
                          min="1"
                          max="1000"
                          placeholder="1"
                          value={shares[uid] ?? '1'}
                          onChange={(e) => onSharesChange(uid, e.target.value)}
                          trailingElement={
                            <span className="text-[11px] font-medium text-[#71717A]">
                              sh
                            </span>
                          }
                          containerClassName="h-10 sm:h-9 w-28"
                          className="text-base sm:text-xs font-semibold tabular-nums"
                        />
                        <span className="text-xs font-semibold text-[#A1A1AA] tabular-nums min-w-[72px] text-right">
                          = {currencySymbol}
                          {computed.toFixed(2)}
                        </span>
                      </>
                    ) : null}

                    {splitType === 'ADJUSTMENT' ? (
                      <>
                        <Input
                          type="number"
                          inputMode="decimal"
                          step="any"
                          placeholder="±0.00"
                          value={adjustments[uid] || ''}
                          onChange={(e) => onAdjustmentChange(uid, e.target.value)}
                          leadingIcon={
                            <span className="text-xs font-semibold text-[#A1A1AA]">
                              ±{currencySymbol}
                            </span>
                          }
                          containerClassName="h-10 sm:h-9 w-32"
                          className="text-base sm:text-xs font-semibold tabular-nums"
                        />
                        <span className="text-xs font-semibold text-[#A1A1AA] tabular-nums min-w-[72px] text-right">
                          = {currencySymbol}
                          {computed.toFixed(2)}
                        </span>
                      </>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* Notes & Memo Card */}
      <Card className="p-4 sm:p-5 space-y-2.5">
        <div className="flex items-center gap-2">
          <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-white/[0.06] border border-white/[0.10] text-[11px] font-bold text-[#A1A1AA]">
            4
          </span>
          <label
            htmlFor="expense-notes"
            className="text-xs font-semibold text-[#B6C2BB]"
          >
            Notes &amp; memo (optional)
          </label>
        </div>
        <textarea
          id="expense-notes"
          rows={2}
          maxLength={500}
          value={notes}
          onChange={(e) => onNotesChange(e.target.value)}
          placeholder="Add receipt notes, UPI reference, or context..."
          className="w-full rounded-xl bg-[#141418] px-3.5 py-2.5 text-sm text-[#F5F5F7] placeholder:text-[#71717A] border border-white/[0.10] hover:border-white/[0.18] focus:border-[#10B981]/60 focus:ring-2 focus:ring-[#10B981]/20 focus:outline-none transition-colors resize-none"
        />
      </Card>
    </div>
  );
}
