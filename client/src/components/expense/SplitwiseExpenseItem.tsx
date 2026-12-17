'use client';

import React from 'react';
import { Copy, Pencil, Trash2 } from 'lucide-react';
import CategoryIcon from '@/components/common/CategoryIcon';
import { Badge } from '@/components/ui/badge';
import { cn, shortName } from '@/lib/utils';
import {
  formatExpenseMoney,
  getCategoryIconStyle,
  isSelfUser,
} from './editor/expenseEditorTypes';

export interface SplitwiseExpenseItemProps {
  expense: any;
  currentUserId?: string;
  currentSupabaseId?: string;
  currentUserEmail?: string;
  currency?: string;
  showGroupTag?: boolean;
  canEdit?: boolean;
  canDelete?: boolean;
  onClick?: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
  onClone?: () => void;
}

export default function SplitwiseExpenseItem({
  expense,
  currentUserId,
  currentSupabaseId,
  currentUserEmail,
  currency = 'INR',
  showGroupTag = true,
  canEdit = false,
  canDelete = false,
  onClick,
  onEdit,
  onDelete,
  onClone,
}: SplitwiseExpenseItemProps) {
  const effectiveCurrency = currency || expense?.currency || 'INR';
  const dateObj = expense?.date ? new Date(expense.date) : new Date();
  const validDate = Number.isNaN(dateObj.getTime()) ? new Date() : dateObj;
  const monthShort = validDate
    .toLocaleDateString('en-US', { month: 'short' })
    .toUpperCase();
  const dayNum = validDate.getDate();

  const totalAmount = Number(expense?.amount || 0);
  const hasIdentity = Boolean(currentUserId || currentSupabaseId || currentUserEmail);

  const isPayer =
    hasIdentity &&
    isSelfUser(
      expense?.paidBy ?? expense?.paidById,
      currentUserId,
      currentSupabaseId,
      currentUserEmail,
    );

  const myShare = expense?.shares?.find((s: any) =>
    isSelfUser(s?.user ?? s?.userId, currentUserId, currentSupabaseId, currentUserEmail),
  );
  const myShareAmount = myShare ? Number(myShare.amount || 0) : 0;

  let stanceLabel = 'not involved';
  let stanceToneClass = 'text-[#778187]';
  let stanceDisplayAmount = '';

  if (isPayer) {
    const othersOwed = Math.max(0, totalAmount - myShareAmount);
    if (othersOwed > 0.01) {
      stanceLabel = 'you lent';
      stanceToneClass = 'text-[#34D399]';
      stanceDisplayAmount = formatExpenseMoney(othersOwed, effectiveCurrency, {
        signed: true,
      });
    } else {
      stanceLabel = 'you paid';
      stanceToneClass = 'text-[#FB7185]';
      stanceDisplayAmount = formatExpenseMoney(-totalAmount, effectiveCurrency);
    }
  } else if (myShareAmount > 0.01) {
    stanceLabel = 'you owe';
    stanceToneClass = 'text-[#FB7185]';
    stanceDisplayAmount = formatExpenseMoney(-myShareAmount, effectiveCurrency);
  }

  const payerName = isPayer
    ? 'You'
    : shortName(expense?.paidBy?.name || 'Someone') || 'Someone';
  const payerSubtitle = `${payerName} paid ${formatExpenseMoney(totalAmount, effectiveCurrency)}`;
  const sharesCount = Array.isArray(expense?.shares) ? expense.shares.length : 0;
  const hasActions = Boolean(onClone || (canEdit && onEdit) || (canDelete && onDelete));

  const mainContent = (
    <>
      <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
        {/* Compact Date Column */}
        <div className="flex flex-col items-center justify-center w-7 sm:w-9 shrink-0 select-none">
          <span className="text-[9px] sm:text-[10px] font-semibold uppercase tracking-[0.04em] text-[#778187] leading-none">
            {monthShort}
          </span>
          <span className="mt-0.5 text-sm sm:text-[15px] font-bold text-[#F3F4F6] leading-none tabular-nums">
            {dayNum}
          </span>
        </div>

        {/* Category Badge */}
        <div
          className={cn(
            'flex h-9 w-9 items-center justify-center rounded-xl border shrink-0',
            getCategoryIconStyle(expense?.category),
          )}
        >
          <CategoryIcon category={expense?.category || 'GENERAL'} size={16} />
        </div>

        {/* Title, Group Badge & Payer Meta */}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-[13.5px] sm:text-sm font-medium text-[#F3F4F6] truncate">
              {expense?.description || 'Untitled expense'}
            </span>
            {showGroupTag && expense?.group?.name ? (
              <Badge variant="secondary" className="hidden md:inline-flex shrink-0">
                {expense.group.name}
              </Badge>
            ) : null}
          </div>

          <div className="mt-0.5 flex items-center gap-1.5 text-xs text-[#778187] truncate">
            <span className="truncate">{payerSubtitle}</span>
            {sharesCount > 1 ? (
              <span className="hidden sm:inline shrink-0 tabular-nums">
                · {sharesCount} shares
              </span>
            ) : null}
          </div>
        </div>
      </div>

      {/* Right Stance & Amount (NO chevron on mobile < sm) */}
      <div className="text-right shrink-0">
        <div
          className={cn(
            'text-[13.5px] sm:text-sm font-semibold tabular-nums whitespace-nowrap',
            stanceToneClass,
          )}
        >
          {stanceDisplayAmount || '—'}
        </div>
        <div className="mt-0.5 text-[11px] text-[#778187] whitespace-nowrap">
          {stanceLabel}
        </div>
      </div>
    </>
  );

  return (
    <div
      className={cn(
        'group flex items-center justify-between gap-2 sm:gap-3 px-3.5 py-3 sm:px-4 sm:py-3.5 transition-colors duration-150',
        onClick && 'hover:bg-white/[0.035] active:bg-white/[0.05]',
      )}
    >
      {onClick ? (
        <button
          type="button"
          onClick={onClick}
          className="flex flex-1 min-w-0 items-center justify-between gap-3 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#10B981]/50 rounded-lg"
        >
          {mainContent}
        </button>
      ) : (
        <div className="flex flex-1 min-w-0 items-center justify-between gap-3">
          {mainContent}
        </div>
      )}

      {/* Desktop Quick Actions */}
      {hasActions ? (
        <div className="hidden sm:flex items-center gap-1 shrink-0 opacity-75 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
          {onClone ? (
            <button
              type="button"
              onClick={onClone}
              title="Clone Expense"
              aria-label={`Clone ${expense?.description || 'expense'}`}
              className="h-7 w-7 rounded-lg flex items-center justify-center text-[#778187] hover:text-[#818CF8] hover:bg-[#818CF8]/12 transition-colors cursor-pointer"
            >
              <Copy className="h-3.5 w-3.5" />
            </button>
          ) : null}
          {canEdit && onEdit ? (
            <button
              type="button"
              onClick={onEdit}
              title="Edit Expense"
              aria-label={`Edit ${expense?.description || 'expense'}`}
              className="h-7 w-7 rounded-lg flex items-center justify-center text-[#778187] hover:text-[#F3F4F6] hover:bg-white/[0.08] transition-colors cursor-pointer"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
          ) : null}
          {canDelete && onDelete ? (
            <button
              type="button"
              onClick={onDelete}
              title="Delete Expense"
              aria-label={`Delete ${expense?.description || 'expense'}`}
              className="h-7 w-7 rounded-lg flex items-center justify-center text-[#778187] hover:text-[#FB7185] hover:bg-[#FB7185]/12 transition-colors cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
