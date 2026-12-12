'use client';

import React, { useMemo, useState } from 'react';
import { Check, Search, X } from 'lucide-react';
import Sheet from '@/components/ui/Sheet';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { cleanEditorName, type EditorMember } from './expenseEditorTypes';

export interface ParticipantPickerSheetProps {
  open: boolean;
  onClose: () => void;
  members: EditorMember[];
  selectedMemberIds: string[];
  currentUserId?: string;
  onToggleMember: (userId: string) => void;
  onSelectAll: () => void;
  onResetToSelf: () => void;
}

export function ParticipantPickerSheet({
  open,
  onClose,
  members,
  selectedMemberIds,
  currentUserId,
  onToggleMember,
  onSelectAll,
  onResetToSelf,
}: ParticipantPickerSheetProps) {
  const [search, setSearch] = useState('');

  const filteredMembers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return members;
    return members.filter((m) => {
      const name = (m.user?.name || '').toLowerCase();
      const handle = (m.user?.username || m.user?.email || '').toLowerCase();
      return name.includes(q) || handle.includes(q);
    });
  }, [members, search]);

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Select Participants"
      subtitle={`${selectedMemberIds.length} of ${members.length} selected`}
      maxWidth={480}
      footer={
        <Button
          variant="primary"
          size="lg"
          onClick={onClose}
          className="w-full rounded-full"
        >
          Done ({selectedMemberIds.length} selected)
        </Button>
      }
    >
      <div className="space-y-3.5">
        <Input
          placeholder="Search members..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          leadingIcon={<Search className="h-4 w-4" />}
          trailingElement={
            search ? (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Clear participant search"
                className="p-1 text-[#71717A] hover:text-[#F5F5F7] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            ) : null
          }
        />

        <div className="flex items-center justify-between text-xs">
          <button
            type="button"
            onClick={onSelectAll}
            className="font-semibold text-[#34D399] hover:text-[#6EE7B7] transition-colors cursor-pointer"
          >
            Select All ({members.length})
          </button>
          <button
            type="button"
            onClick={onResetToSelf}
            className="font-medium text-[#A1A1AA] hover:text-[#F5F5F7] transition-colors cursor-pointer"
          >
            Only Me
          </button>
        </div>

        <div className="space-y-1.5 max-h-[45vh] overflow-y-auto pr-0.5">
          {filteredMembers.length === 0 ? (
            <p className="py-6 text-center text-xs text-[#71717A]">
              No matching members found.
            </p>
          ) : (
            filteredMembers.map((m) => {
              const selected = selectedMemberIds.includes(m.userId);
              const isYou = m.userId === currentUserId;
              const display = cleanEditorName(m.user?.name, isYou ? 'You' : 'Member');

              return (
                <button
                  key={m.userId}
                  type="button"
                  onClick={() => onToggleMember(m.userId)}
                  className={cn(
                    'w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl border transition-colors text-left cursor-pointer',
                    selected
                      ? 'bg-[#10B981]/12 border-[#10B981]/35 text-[#F5F5F7]'
                      : 'bg-[#141418] border-white/[0.08] text-[#A1A1AA] hover:text-[#F5F5F7] hover:border-white/[0.16]',
                  )}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={cn(
                        'flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold border shrink-0',
                        selected
                          ? 'bg-[#10B981]/20 border-[#10B981]/40 text-[#34D399]'
                          : 'bg-white/[0.06] border-white/[0.12] text-[#F5F5F7]',
                      )}
                    >
                      {display.charAt(0).toUpperCase()}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">
                        {display} {isYou ? '(You)' : ''}
                      </p>
                      {m.user?.username ? (
                        <p className="text-[11px] text-[#71717A] truncate">
                          @{m.user.username}
                        </p>
                      ) : null}
                    </div>
                  </div>

                  <span
                    className={cn(
                      'flex h-5 w-5 items-center justify-center rounded-md border shrink-0 transition-colors',
                      selected
                        ? 'bg-[#10B981] border-[#10B981] text-[#04110B]'
                        : 'border-white/[0.20] bg-transparent',
                    )}
                  >
                    {selected ? <Check className="h-3.5 w-3.5 stroke-[2.75]" /> : null}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>
    </Sheet>
  );
}
