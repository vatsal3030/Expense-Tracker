'use client';

import React from 'react';
import Link from 'next/link';
import { Lock } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import UserAvatar from '@/components/common/UserAvatar';
import { routes } from '@/lib/routes';
import { cn } from '@/lib/utils';
import {
  GROUP_TYPE_CONFIG,
  type GroupRecord,
  formatGroupMoney,
  cleanMemberName,
} from './groupTypes';

export interface GroupCardProps {
  group: GroupRecord;
}

export function GroupCard({ group }: GroupCardProps) {
  const typeKey = (group.type || 'OTHER').toUpperCase();
  const cfg = GROUP_TYPE_CONFIG[typeKey] || GROUP_TYPE_CONFIG.OTHER;
  const TypeIcon = cfg.icon;

  const members = group.members ?? [];
  const memberCount = group._count?.members ?? members.length;
  const visibleMembers = members.slice(0, 4);
  const extraMembers = Math.max(0, memberCount - visibleMembers.length);

  const net = Number(group.userNetBalance || 0);
  const currency = group.currency || 'INR';

  const isOwed = net > 0.01;
  const isOwe = net < -0.01;

  return (
    <Link
      href={routes.groupDetail(group.id)}
      className="block group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#10B981]/60 rounded-xl"
    >
      <Card
        variant="interactive"
        className="min-h-[104px] sm:min-h-[128px] p-3 sm:p-4 flex flex-col justify-between gap-2"
      >
        {/* Top Row: Category Badge + Signed Personal Balance Pill */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <span
              className={cn(
                'inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap',
                cfg.badgeClass,
              )}
            >
              <TypeIcon className="h-3 w-3 shrink-0" />
              <span>{cfg.label}</span>
            </span>

            {(group.isPasswordProtected || group.requireAdminApproval) && (
              <span
                title={
                  group.isPasswordProtected
                    ? 'Passcode protected'
                    : 'Approval required'
                }
                className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-white/[0.06] border border-white/[0.10] text-[#A1A1AA] shrink-0"
              >
                <Lock className="h-2.5 w-2.5" />
              </span>
            )}
          </div>

          {isOwed ? (
            <Badge variant="emerald" className="tabular-nums font-semibold shrink-0">
              {formatGroupMoney(net, currency, { signed: true })} owed
            </Badge>
          ) : isOwe ? (
            <Badge variant="rose" className="tabular-nums font-semibold shrink-0">
              {formatGroupMoney(net, currency)} owe
            </Badge>
          ) : (
            <Badge variant="secondary" className="shrink-0">
              Settled
            </Badge>
          )}
        </div>

        {/* Middle Row: Concise Group Title */}
        <h2 className="text-[15px] sm:text-base font-semibold tracking-[-0.015em] text-[#F5F5F7] group-hover:text-white truncate">
          {group.name}
        </h2>

        {/* Bottom Row: Stacked Initial Chips & Member Count */}
        <div className="flex items-center justify-between gap-2 pt-0.5">
          <div className="flex items-center gap-2 min-w-0">
            {visibleMembers.length > 0 ? (
              <div className="flex items-center -space-x-1.5 shrink-0">
                {visibleMembers.map((member, index) => {
                  const rawName = member.user?.name;
                  return (
                    <span
                      key={member.userId || member.user?.id || index}
                      title={cleanMemberName(rawName)}
                      className="inline-flex rounded-full ring-1 ring-[#0D0D10]"
                    >
                      <UserAvatar
                        name={rawName}
                        avatarUrl={member.user?.avatarUrl}
                        size="xs"
                        className="h-6 w-6 text-[10px]"
                      />
                    </span>
                  );
                })}
                {extraMembers > 0 && (
                  <span className="inline-flex h-6 px-1.5 items-center justify-center rounded-full bg-[#141418] border border-[#0D0D10] ring-1 ring-white/[0.12] text-[10px] font-medium text-[#A1A1AA] tabular-nums">
                    +{extraMembers}
                  </span>
                )}
              </div>
            ) : null}

            <span className="text-xs text-[#A1A1AA] tabular-nums truncate">
              {memberCount} {memberCount === 1 ? 'member' : 'members'}
            </span>
          </div>

          <span className="text-[11px] font-medium text-[#71717A] tabular-nums shrink-0">
            {group._count?.expenses ?? group.expensesCount ?? 0} bills
          </span>
        </div>
      </Card>
    </Link>
  );
}
