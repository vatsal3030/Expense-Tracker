'use client';

import React, { useMemo } from 'react';
import {
  ArrowRight,
  MessageCircle,
  QrCode,
  UserPlus,
} from 'lucide-react';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import {
  cleanMemberName,
  formatGroupMoney,
  getMemberInitials,
  isCurrentUserTarget,
  type GroupBalancesData,
  type GroupRecord,
  type SimplifiedDebt,
} from './groupTypes';

export interface GroupSettleRailProps {
  group: GroupRecord;
  balances: GroupBalancesData | null;
  myBalance: number;
  isGroupAdmin: boolean;
  authUser?: { id?: string; email?: string; user_metadata?: Record<string, unknown> } | null;
  profile?: { id?: string; email?: string; name?: string; supabaseId?: string | null } | null;
  onPayDebt: (debt: SimplifiedDebt) => void;
  onRemindDebt: (debt: SimplifiedDebt) => void;
  onOpenBalancesTab: () => void;
  onOpenMembersTab: () => void;
  onOpenInvite: () => void;
}

export function GroupSettleRail({
  group,
  balances,
  myBalance,
  isGroupAdmin,
  authUser,
  profile,
  onPayDebt,
  onRemindDebt,
  onOpenBalancesTab,
  onOpenMembersTab,
  onOpenInvite,
}: GroupSettleRailProps) {
  const currency = group.currency || 'INR';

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

  const myPayDebts = useMemo(
    () =>
      simplifiedDebts.filter((d) =>
        isCurrentUserTarget(d.from, authUser, profile),
      ),
    [simplifiedDebts, authUser, profile],
  );

  const myReceiveDebts = useMemo(
    () =>
      simplifiedDebts.filter((d) =>
        isCurrentUserTarget(d.to, authUser, profile),
      ),
    [simplifiedDebts, authUser, profile],
  );

  const members = group.members ?? [];
  const canInvite = !group.onlyAdminInvite || isGroupAdmin;

  return (
    <aside className="hidden lg:block lg:sticky lg:top-20 space-y-4">
      {/* 1. Net Standing & 1-Click Payouts */}
      <Card variant={myBalance > 0.01 ? 'emerald' : 'default'}>
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.07em] text-[#A1A1AA]">
              Your standing
            </span>
            <Badge
              variant={
                myBalance > 0.01
                  ? 'emerald'
                  : myBalance < -0.01
                    ? 'rose'
                    : 'secondary'
              }
            >
              {myBalance > 0.01
                ? 'Owed to you'
                : myBalance < -0.01
                  ? 'You owe'
                  : 'Settled'}
            </Badge>
          </div>
          <div
            className={cn(
              'text-2xl font-bold tracking-[-0.02em] tabular-nums pt-1',
              myBalance > 0.01
                ? 'text-[#34D399]'
                : myBalance < -0.01
                  ? 'text-[#FB7185]'
                  : 'text-[#F5F5F7]',
            )}
          >
            {Math.abs(myBalance) < 0.01
              ? formatGroupMoney(0, currency)
              : formatGroupMoney(myBalance, currency, { signed: true })}
          </div>
        </CardHeader>

        <CardContent className="space-y-2.5">
          {myPayDebts.length > 0 ? (
            <div className="space-y-2">
              {myPayDebts.slice(0, 3).map((debt, idx) => (
                <div
                  key={`${debt.to?.id}-${idx}`}
                  className="flex items-center justify-between gap-2 rounded-xl bg-[#141418] border border-white/[0.08] px-3 py-2.5"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-[#F5F5F7] truncate">
                      Pay {cleanMemberName(debt.to?.name)}
                    </div>
                    <div className="text-xs font-semibold text-[#FB7185] tabular-nums">
                      {formatGroupMoney(debt.amount, currency)}
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="primary"
                    size="xs"
                    onClick={() => onPayDebt(debt)}
                    className="rounded-full shrink-0"
                  >
                    <QrCode className="h-3 w-3" />
                    <span>Settle</span>
                  </Button>
                </div>
              ))}
            </div>
          ) : myReceiveDebts.length > 0 ? (
            <div className="space-y-2">
              {myReceiveDebts.slice(0, 3).map((debt, idx) => (
                <div
                  key={`${debt.from?.id}-${idx}`}
                  className="flex items-center justify-between gap-2 rounded-xl bg-[#141418] border border-white/[0.08] px-3 py-2.5"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-[#F5F5F7] truncate">
                      {cleanMemberName(debt.from?.name)} owes you
                    </div>
                    <div className="text-xs font-semibold text-[#34D399] tabular-nums">
                      {formatGroupMoney(debt.amount, currency)}
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="emerald-outline"
                    size="xs"
                    onClick={() => onRemindDebt(debt)}
                    className="rounded-full shrink-0"
                  >
                    <MessageCircle className="h-3 w-3" />
                    <span>Remind</span>
                  </Button>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[#71717A]">
              No pending transfers for you in this group.
            </p>
          )}

          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={onOpenBalancesTab}
            className="w-full"
          >
            <span>All balances &amp; payouts</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Button>
        </CardContent>
      </Card>

      {/* 2. Who Owes Whom Preview */}
      <Card>
        <CardHeader className="pb-2 flex-row items-center justify-between space-y-0">
          <CardTitle className="text-sm">Who owes whom</CardTitle>
          <Badge variant="secondary" className="tabular-nums">
            {simplifiedDebts.length}
          </Badge>
        </CardHeader>

        <CardContent className="space-y-2">
          {simplifiedDebts.length === 0 ? (
            <p className="text-xs text-[#71717A]">
              Everyone is squared away.
            </p>
          ) : (
            simplifiedDebts.slice(0, 4).map((d, idx) => {
              const fromMe = isCurrentUserTarget(d.from, authUser, profile);
              const toMe = isCurrentUserTarget(d.to, authUser, profile);
              return (
                <div
                  key={`${d.from?.id}-${d.to?.id}-${idx}`}
                  className="flex items-center justify-between gap-2 text-xs py-1"
                >
                  <div className="flex items-center gap-1.5 min-w-0 text-[#A1A1AA]">
                    <span className="font-medium text-[#F5F5F7] truncate">
                      {fromMe ? 'You' : cleanMemberName(d.from?.name)}
                    </span>
                    <ArrowRight className="h-3 w-3 text-[#71717A] shrink-0" />
                    <span className="font-medium text-[#F5F5F7] truncate">
                      {toMe ? 'you' : cleanMemberName(d.to?.name)}
                    </span>
                  </div>
                  <span
                    className={cn(
                      'font-semibold tabular-nums shrink-0',
                      fromMe
                        ? 'text-[#FB7185]'
                        : toMe
                          ? 'text-[#34D399]'
                          : 'text-[#F5F5F7]',
                    )}
                  >
                    {formatGroupMoney(d.amount, currency)}
                  </span>
                </div>
              );
            })
          )}
        </CardContent>
      </Card>

      {/* 3. Members Preview */}
      <Card>
        <CardHeader className="pb-2 flex-row items-center justify-between space-y-0">
          <CardTitle className="text-sm tabular-nums">
            Members ({members.length})
          </CardTitle>
          {canInvite ? (
            <button
              type="button"
              onClick={onOpenInvite}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#34D399] hover:text-[#10B981] transition-colors cursor-pointer"
            >
              <UserPlus className="h-3.5 w-3.5" />
              <span>Add</span>
            </button>
          ) : null}
        </CardHeader>

        <CardContent className="space-y-2">
          {members.slice(0, 5).map((m, idx) => {
            const isSelf = isCurrentUserTarget(m, authUser, profile);
            return (
              <div
                key={m.userId || m.user?.id || idx}
                className="flex items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#141418] border border-white/[0.10] text-[10px] font-semibold text-[#F5F5F7]">
                    {getMemberInitials(m.user?.name)}
                  </span>
                  <span className="text-xs font-medium text-[#F5F5F7] truncate">
                    {cleanMemberName(m.user?.name)}
                    {isSelf ? ' (You)' : ''}
                  </span>
                </div>
                {m.role === 'ADMIN' ? (
                  <Badge variant="amber" className="text-[10px] px-1.5 py-0">
                    ADMIN
                  </Badge>
                ) : null}
              </div>
            );
          })}

          {members.length > 5 ? (
            <button
              type="button"
              onClick={onOpenMembersTab}
              className="w-full pt-1 text-left text-xs font-medium text-[#A1A1AA] hover:text-[#F5F5F7] transition-colors cursor-pointer"
            >
              View all {members.length} members →
            </button>
          ) : null}
        </CardContent>
      </Card>
    </aside>
  );
}
