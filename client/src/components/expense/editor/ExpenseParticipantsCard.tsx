'use client';

import React from 'react';
import { Lock, Pencil, User, Users, ChevronDown } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import UserAvatar from '@/components/common/UserAvatar';
import { cn } from '@/lib/utils';
import {
  cleanEditorName,
  type EditorGroup,
  type EditorMember,
} from './expenseEditorTypes';

export interface ExpenseParticipantsCardProps {
  groups: EditorGroup[];
  groupId: string;
  onGroupChange: (groupId: string) => void;
  lockGroup?: boolean;
  lockGroupReason?: string;
  paidById: string;
  onPaidByChange: (userId: string) => void;
  lockPaidBy?: boolean;
  allMembers: EditorMember[];
  activeMembers: EditorMember[];
  selectedMemberIds: string[];
  currentUserId?: string;
  hasAttemptedSubmit?: boolean;
  onOpenParticipantPicker: () => void;
}

export function ExpenseParticipantsCard({
  groups,
  groupId,
  onGroupChange,
  lockGroup = false,
  lockGroupReason,
  paidById,
  onPaidByChange,
  lockPaidBy = false,
  allMembers,
  activeMembers,
  selectedMemberIds,
  currentUserId,
  hasAttemptedSubmit = false,
  onOpenParticipantPicker,
}: ExpenseParticipantsCardProps) {
  return (
    <Card className="p-4 sm:p-5 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#10B981]/14 border border-[#10B981]/30 text-[11px] font-bold text-[#34D399]">
            2
          </span>
          <h2 className="text-xs font-semibold text-[#B6C2BB]">
            Participants &amp; payer
          </h2>
        </div>

        <span className="text-[11px] text-[#71717A] tabular-nums">
          {selectedMemberIds.length} selected
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        {/* Scope: Group or Personal / Friend split */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="expense-group"
              className="block text-xs font-medium text-[#A1A1AA]"
            >
              Shared In
            </label>
            {lockGroup && lockGroupReason ? (
              <span className="inline-flex items-center gap-1 text-[10px] font-medium text-[#71717A]">
                <Lock className="h-2.5 w-2.5" />
                {lockGroupReason}
              </span>
            ) : null}
          </div>
          <div className="relative">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#71717A]">
              {groupId ? (
                <Users className="h-4 w-4 text-[#34D399]" />
              ) : (
                <User className="h-4 w-4" />
              )}
            </span>
            <select
              id="expense-group"
              value={groupId}
              disabled={lockGroup}
              onChange={(e) => onGroupChange(e.target.value)}
              className={cn(
                'h-11 w-full appearance-none rounded-xl bg-[#141418] pl-9 pr-9 text-sm text-[#F5F5F7]',
                'border border-white/[0.10] hover:border-white/[0.18] focus:border-[#10B981]/60 focus:ring-2 focus:ring-[#10B981]/20 focus:outline-none',
                'transition-colors disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer',
              )}
            >
              {groups.map((g) => (
                <option key={g.id} value={g.id} className="bg-[#141418] text-[#F5F5F7]">
                  {g.name}
                  {g.currency && g.currency !== 'INR' ? ` (${g.currency})` : ''}
                </option>
              ))}
              <option value="" className="bg-[#141418] text-[#F5F5F7]">
                Personal / Friends (No Group)
              </option>
            </select>
            <ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#71717A]" />
          </div>
        </div>

        {/* Paid By selector */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="expense-paid-by"
              className="block text-xs font-medium text-[#A1A1AA]"
            >
              Paid By
            </label>
            {lockPaidBy ? (
              <span className="inline-flex items-center gap-1 text-[10px] font-medium text-[#71717A]">
                <Lock className="h-2.5 w-2.5" />
                Locked on edit
              </span>
            ) : null}
          </div>
          <div className="relative">
            <select
              id="expense-paid-by"
              value={paidById}
              disabled={lockPaidBy}
              onChange={(e) => onPaidByChange(e.target.value)}
              className={cn(
                'h-11 w-full appearance-none rounded-xl bg-[#141418] px-3.5 pr-9 text-sm text-[#F5F5F7]',
                'border border-white/[0.10] hover:border-white/[0.18] focus:border-[#10B981]/60 focus:ring-2 focus:ring-[#10B981]/20 focus:outline-none',
                'transition-colors disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer',
              )}
            >
              {allMembers.map((m) => {
                const isYou = m.userId === currentUserId;
                const display = cleanEditorName(m.user?.name, isYou ? 'You' : 'Member');
                return (
                  <option key={m.userId} value={m.userId} className="bg-[#141418] text-[#F5F5F7]">
                    {display}
                    {isYou ? ' (You)' : ''}
                  </option>
                );
              })}
            </select>
            <ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#71717A]" />
          </div>
        </div>
      </div>

      {/* Selected Participants Chips */}
      <div className="pt-1 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-[#A1A1AA]">
            Split With
          </span>
          <button
            type="button"
            onClick={onOpenParticipantPicker}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#34D399] hover:text-[#6EE7B7] transition-colors cursor-pointer"
          >
            <Pencil className="h-3 w-3" />
            <span>
              {selectedMemberIds.length === 0
                ? 'Select members'
                : `Edit (${selectedMemberIds.length})`}
            </span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {selectedMemberIds.length === 0 ? (
            <button
              type="button"
              onClick={onOpenParticipantPicker}
              className="cursor-pointer"
            >
              <Badge variant={hasAttemptedSubmit ? 'rose' : 'secondary'}>
                {hasAttemptedSubmit
                  ? 'Select at least 1 participant'
                  : 'Select participants'}
              </Badge>
            </button>
          ) : selectedMemberIds.length === allMembers.length && allMembers.length > 3 ? (
            <button
              type="button"
              onClick={onOpenParticipantPicker}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#10B981]/14 border border-[#10B981]/30 px-3 py-1 text-xs font-semibold text-[#34D399] hover:bg-[#10B981]/20 transition-colors cursor-pointer"
            >
              <Users className="h-3.5 w-3.5" />
              <span>All Members ({allMembers.length})</span>
            </button>
          ) : (
            <>
              {activeMembers.slice(0, 6).map((m) => {
                const isYou = m.userId === currentUserId;
                const display = cleanEditorName(m.user?.name, isYou ? 'You' : 'Member');
                return (
                  <button
                    key={m.userId}
                    type="button"
                    onClick={onOpenParticipantPicker}
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer',
                      isYou
                        ? 'bg-[#10B981]/12 border-[#10B981]/30 text-[#34D399]'
                        : 'bg-[#141418] border-white/[0.10] text-[#E4E4E7] hover:border-white/[0.20]',
                    )}
                  >
                    <UserAvatar
                      name={m.user?.name || display}
                      avatarUrl={m.user?.avatarUrl}
                      size="xs"
                      tone={isYou ? 'emerald' : 'default'}
                      className="h-4 w-4 text-[9px] border-0"
                    />
                    <span>{isYou ? `${display} (You)` : display}</span>
                  </button>
                );
              })}

              {activeMembers.length > 6 ? (
                <button
                  type="button"
                  onClick={onOpenParticipantPicker}
                  className="inline-flex items-center rounded-full bg-[#141418] border border-white/[0.10] px-2.5 py-1 text-xs font-medium text-[#A1A1AA] hover:text-[#F5F5F7] transition-colors cursor-pointer"
                >
                  +{activeMembers.length - 6} more
                </button>
              ) : null}
            </>
          )}
        </div>
      </div>
    </Card>
  );
}
