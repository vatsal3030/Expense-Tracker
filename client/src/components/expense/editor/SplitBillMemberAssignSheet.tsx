'use client';

import React from 'react';
import { Check } from 'lucide-react';
import Sheet from '@/components/ui/Sheet';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { cleanEditorName } from './expenseEditorTypes';

export interface SplitBillMemberOption {
  id: string;
  name: string;
  avatarUrl?: string;
}

export interface SplitBillMemberAssignSheetProps {
  open: boolean;
  onClose: () => void;
  itemName: string;
  itemAmount: number;
  currencySymbol: string;
  members: SplitBillMemberOption[];
  assignedMemberIds: string[];
  onToggleMember: (memberId: string) => void;
  onSelectAll: () => void;
  onClearToFirst: () => void;
}

export function SplitBillMemberAssignSheet({
  open,
  onClose,
  itemName,
  itemAmount,
  currencySymbol,
  members,
  assignedMemberIds,
  onToggleMember,
  onSelectAll,
  onClearToFirst,
}: SplitBillMemberAssignSheetProps) {
  const perMember =
    assignedMemberIds.length > 0 ? itemAmount / assignedMemberIds.length : 0;

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={itemName ? `Assign "${itemName}"` : 'Assign Item'}
      subtitle={`${assignedMemberIds.length} of ${members.length} sharing · ${currencySymbol}${itemAmount.toFixed(2)}`}
      maxWidth={440}
      footer={
        <Button
          variant="primary"
          size="lg"
          onClick={onClose}
          className="w-full rounded-full"
        >
          Done
        </Button>
      }
    >
      <div className="space-y-3">
        <div className="flex items-center justify-between text-xs">
          <button
            type="button"
            onClick={onSelectAll}
            className="font-semibold text-[#34D399] hover:text-[#6EE7B7] transition-colors cursor-pointer"
          >
            Select Everyone ({members.length})
          </button>
          <button
            type="button"
            onClick={onClearToFirst}
            className="font-medium text-[#A1A1AA] hover:text-[#F5F5F7] transition-colors cursor-pointer"
          >
            Only First Person
          </button>
        </div>

        <div className="space-y-1.5 max-h-[46vh] overflow-y-auto pr-0.5">
          {members.map((m) => {
            const checked = assignedMemberIds.includes(m.id);
            const display = cleanEditorName(m.name);

            return (
              <button
                key={m.id}
                type="button"
                onClick={() => onToggleMember(m.id)}
                className={cn(
                  'w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl border text-left transition-colors cursor-pointer',
                  checked
                    ? 'bg-[#10B981]/12 border-[#10B981]/35 text-[#F5F5F7]'
                    : 'bg-[#141418] border-white/[0.08] text-[#A1A1AA] hover:text-[#F5F5F7] hover:border-white/[0.16]',
                )}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={cn(
                      'flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold border shrink-0',
                      checked
                        ? 'bg-[#10B981]/20 border-[#10B981]/40 text-[#34D399]'
                        : 'bg-white/[0.06] border-white/[0.12] text-[#F5F5F7]',
                    )}
                  >
                    {display.charAt(0).toUpperCase()}
                  </span>
                  <span className="text-sm font-medium truncate">{display}</span>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  {checked && itemAmount > 0 ? (
                    <span className="text-xs font-semibold text-[#34D399] tabular-nums">
                      {currencySymbol}
                      {perMember.toFixed(2)}
                    </span>
                  ) : null}
                  <span
                    className={cn(
                      'flex h-5 w-5 items-center justify-center rounded-md border transition-colors',
                      checked
                        ? 'bg-[#10B981] border-[#10B981] text-[#04110B]'
                        : 'border-white/[0.20] bg-transparent',
                    )}
                  >
                    {checked ? <Check className="h-3.5 w-3.5 stroke-[2.75]" /> : null}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </Sheet>
  );
}
