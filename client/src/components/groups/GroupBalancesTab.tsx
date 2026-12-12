'use client';

import React, { useMemo } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  MessageCircle,
  QrCode,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/EmptyState';
import { cn } from '@/lib/utils';
import {
  cleanMemberName,
  formatGroupMoney,
  getMemberInitials,
  isCurrentUserTarget,
  type GroupBalancesData,
  type SimplifiedDebt,
} from './groupTypes';

export interface GroupBalancesTabProps {
  balances: GroupBalancesData | null;
  currency?: string;
  authUser?: { id?: string; email?: string; user_metadata?: Record<string, unknown> } | null;
  profile?: { id?: string; email?: string; name?: string; supabaseId?: string | null } | null;
  onPayDebt: (debt: SimplifiedDebt) => void;
  onRemindDebt: (debt: SimplifiedDebt) => void;
}

export function GroupBalancesTab({
  balances,
  currency = 'INR',
  authUser,
  profile,
  onPayDebt,
  onRemindDebt,
}: GroupBalancesTabProps) {
  const simplifiedDebts = useMemo(() => {
    const list = balances?.simplifiedDebts ?? [];
    return [...list].sort((a, b) => {
      const aMine =
        isCurrentUserTarget(a.from, authUser, profile) ||
        isCurrentUserTarget(a.to, authUser, profile);
      const bMine =
        isCurrentUserTarget(b.from, authUser, profile) ||
        isCurrentUserTarget(b.to, authUser, profile);
      if (aMine && !bMine) return -1;
      if (!aMine && bMine) return 1;
      return (b.amount || 0) - (a.amount || 0);
    });
  }, [balances?.simplifiedDebts, authUser, profile]);

  const memberBalances = balances?.balances ?? [];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
      {/* Primary Column: Who owes whom */}
      <Card className="lg:col-span-7 overflow-hidden">
        <CardHeader className="border-b border-white/[0.07]">
          <CardTitle>Who owes whom</CardTitle>
          <CardDescription>
            Minimum payments needed to settle all group balances
          </CardDescription>
        </CardHeader>

        <CardContent className="p-0">
          {simplifiedDebts.length === 0 ? (
            <div className="p-4">
              <EmptyState
                icon={CheckCircle2}
                title="All settled up"
                description={
                  balances?.simplifyDebtsEnabled === false
                    ? 'Automatic debt simplification is disabled in group settings.'
                    : 'No pending payments in this group right now.'
                }
                compact
              />
            </div>
          ) : (
            <div className="divide-y divide-white/[0.07]">
              {simplifiedDebts.map((debt, idx) => {
                const isFromMe = isCurrentUserTarget(
                  debt.from,
                  authUser,
                  profile,
                );
                const isToMe = isCurrentUserTarget(debt.to, authUser, profile);
                const fromLabel = isFromMe
                  ? 'You'
                  : cleanMemberName(debt.from?.name);
                const toLabel = isToMe
                  ? 'you'
                  : cleanMemberName(debt.to?.name);

                return (
                  <div
                    key={`${debt.from?.id}-${debt.to?.id}-${idx}`}
                    className={cn(
                      'flex items-center justify-between gap-3 px-4 py-3.5',
                      isFromMe && 'bg-[#FB7185]/[0.04]',
                      isToMe && 'bg-[#10B981]/[0.04]',
                    )}
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#1B1B21] border border-white/[0.12] text-xs font-semibold text-[#F5F5F7]">
                        {getMemberInitials(debt.from?.name)}
                      </span>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 text-sm font-medium text-[#F5F5F7] truncate">
                          <span className="truncate">{fromLabel}</span>
                          <ArrowRight className="h-3.5 w-3.5 text-[#71717A] shrink-0" />
                          <span className="truncate">{toLabel}</span>
                        </div>
                        <div className="text-xs text-[#71717A] mt-0.5">
                          {isFromMe
                            ? `You owe ${cleanMemberName(debt.to?.name)}`
                            : isToMe
                              ? `${cleanMemberName(debt.from?.name)} owes you`
                              : `${fromLabel} owes ${toLabel}`}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      <span
                        className={cn(
                          'text-sm font-semibold tabular-nums whitespace-nowrap',
                          isFromMe
                            ? 'text-[#FB7185]'
                            : isToMe
                              ? 'text-[#34D399]'
                              : 'text-[#F5F5F7]',
                        )}
                      >
                        {formatGroupMoney(debt.amount, currency)}
                      </span>

                      {isFromMe ? (
                        <Button
                          type="button"
                          variant="primary"
                          size="xs"
                          onClick={() => onPayDebt(debt)}
                          aria-label={`Settle with ${cleanMemberName(debt.to?.name)}`}
                          title={`Settle with ${cleanMemberName(debt.to?.name)}`}
                          className="h-8 w-8 px-0 sm:h-8 sm:w-auto sm:px-3 rounded-full"
                        >
                          <QrCode className="h-3.5 w-3.5 shrink-0" />
                          <span className="hidden sm:inline">Settle</span>
                        </Button>
                      ) : isToMe ? (
                        <Button
                          type="button"
                          variant="emerald-outline"
                          size="xs"
                          onClick={() => onRemindDebt(debt)}
                          aria-label={`Remind ${cleanMemberName(debt.from?.name)} on WhatsApp`}
                          title={`Remind ${cleanMemberName(debt.from?.name)} on WhatsApp`}
                          className="h-8 w-8 px-0 sm:h-8 sm:w-auto sm:px-3 rounded-full"
                        >
                          <MessageCircle className="h-3.5 w-3.5 shrink-0" />
                          <span className="hidden sm:inline">Remind</span>
                        </Button>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Secondary Column: Individual Net Balances */}
      <Card className="lg:col-span-5 overflow-hidden">
        <CardHeader className="border-b border-white/[0.07]">
          <CardTitle>Member balances</CardTitle>
          <CardDescription>Net position across all bills</CardDescription>
        </CardHeader>

        <CardContent className="p-0">
          {memberBalances.length === 0 ? (
            <div className="px-4 py-8 text-center text-xs text-[#71717A]">
              No member balances yet.
            </div>
          ) : (
            <div className="divide-y divide-white/[0.07]">
              {memberBalances.map((item) => {
                const isSelf = isCurrentUserTarget(
                  item.user,
                  authUser,
                  profile,
                );
                const val = Number(item.balance || 0);
                const isZero = Math.abs(val) < 0.01;
                const isPositive = val > 0.01;

                return (
                  <div
                    key={item.user.id}
                    className="flex items-center justify-between gap-3 px-4 py-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#141418] border border-white/[0.10] text-xs font-semibold text-[#F5F5F7]">
                        {getMemberInitials(item.user?.name)}
                      </span>
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-[#F5F5F7] truncate">
                          {cleanMemberName(item.user?.name)}
                          {isSelf ? ' (You)' : ''}
                        </div>
                        <div className="text-xs text-[#71717A]">
                          {isZero
                            ? 'Settled up'
                            : isPositive
                              ? 'Gets back'
                              : 'Owes group'}
                        </div>
                      </div>
                    </div>

                    <span
                      className={cn(
                        'text-sm font-semibold tabular-nums whitespace-nowrap',
                        isZero
                          ? 'text-[#71717A]'
                          : isPositive
                            ? 'text-[#34D399]'
                            : 'text-[#FB7185]',
                      )}
                    >
                      {isZero
                        ? formatGroupMoney(0, currency)
                        : formatGroupMoney(val, currency, { signed: true })}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
