'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Calendar, Check, ChevronDown, ReceiptText } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import CategoryIcon from '@/components/common/CategoryIcon';
import { cn } from '@/lib/utils';
import {
  EXPENSE_CATEGORIES,
  formatCategoryName,
  getCategoryIconStyle,
} from './expenseEditorTypes';

export interface ExpenseDetailsCardProps {
  description: string;
  onDescriptionChange: (value: string) => void;
  amount: string;
  onAmountChange: (value: string) => void;
  category: string;
  onCategoryChange: (value: string) => void;
  date: string;
  onDateChange: (value: string) => void;
  currencySymbol?: string;
  onSwitchToItemized?: () => void;
}

export function ExpenseDetailsCard({
  description,
  onDescriptionChange,
  amount,
  onAmountChange,
  category,
  onCategoryChange,
  date,
  onDateChange,
  currencySymbol = '₹',
  onSwitchToItemized,
}: ExpenseDetailsCardProps) {
  const [catOpen, setCatOpen] = useState(false);
  const catRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!catOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (catRef.current && !catRef.current.contains(e.target as Node)) {
        setCatOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setCatOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleEscape);
    };
  }, [catOpen]);

  return (
    <Card className="p-4 sm:p-5 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#10B981]/14 border border-[#10B981]/30 text-[11px] font-bold text-[#34D399]">
            1
          </span>
          <h2 className="text-xs font-semibold uppercase tracking-[0.06em] text-[#A1A1AA]">
            Expense Details
          </h2>
        </div>

        {onSwitchToItemized ? (
          <div className="inline-flex items-center p-0.5 rounded-full bg-[#141418] border border-white/[0.09]">
            <span className="px-3 py-1 rounded-full bg-[#10B981] text-[#04110B] text-[11px] font-semibold">
              Simple
            </span>
            <button
              type="button"
              onClick={onSwitchToItemized}
              className="px-3 py-1 rounded-full text-[11px] font-medium text-[#A1A1AA] hover:text-[#F5F5F7] transition-colors cursor-pointer"
            >
              Itemized
            </button>
          </div>
        ) : null}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5">
        <div className="sm:col-span-8 space-y-1.5">
          <label
            htmlFor="expense-description"
            className="block text-xs font-medium text-[#A1A1AA]"
          >
            Description <span className="text-[#FB7185]">*</span>
          </label>
          <Input
            id="expense-description"
            value={description}
            onChange={(e) => onDescriptionChange(e.target.value)}
            placeholder="e.g. Dinner, Grocery Haul, Flight"
            maxLength={150}
            required
            leadingIcon={<ReceiptText className="h-4 w-4" />}
          />
        </div>

        <div className="sm:col-span-4 space-y-1.5">
          <label
            htmlFor="expense-amount"
            className="block text-xs font-medium text-[#A1A1AA]"
          >
            Total Amount <span className="text-[#FB7185]">*</span>
          </label>
          <Input
            id="expense-amount"
            type="number"
            inputMode="decimal"
            step="any"
            min="0.01"
            max="10000000"
            placeholder="0.00"
            value={amount}
            onChange={(e) => onAmountChange(e.target.value)}
            required
            leadingIcon={
              <span className="text-sm font-bold text-[#34D399] tabular-nums">
                {currencySymbol}
              </span>
            }
            className="font-semibold tabular-nums"
          />
        </div>

        <div className="sm:col-span-6 space-y-1.5" ref={catRef}>
          <span className="block text-xs font-medium text-[#A1A1AA]">
            Category
          </span>
          <div className="relative">
            <button
              type="button"
              onClick={() => setCatOpen((prev) => !prev)}
              aria-expanded={catOpen}
              aria-haspopup="listbox"
              className="flex h-11 w-full items-center justify-between gap-2 rounded-xl bg-[#141418] px-3 text-sm text-[#F5F5F7] border border-white/[0.10] hover:border-white/[0.18] focus:border-[#10B981]/60 focus:outline-none transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <span
                  className={cn(
                    'flex h-7 w-7 items-center justify-center rounded-lg border shrink-0',
                    getCategoryIconStyle(category),
                  )}
                >
                  <CategoryIcon category={category} size={14} />
                </span>
                <span className="truncate font-medium">
                  {formatCategoryName(category)}
                </span>
              </span>
              <ChevronDown
                className={cn(
                  'h-4 w-4 text-[#71717A] transition-transform shrink-0',
                  catOpen && 'rotate-180',
                )}
              />
            </button>

            {catOpen ? (
              <div
                role="listbox"
                aria-label="Select category"
                className="absolute left-0 right-0 top-full mt-1.5 z-40 max-h-64 overflow-y-auto rounded-xl bg-[#111115] border border-white/[0.12] p-1.5 shadow-[0_20px_48px_-10px_rgba(0,0,0,0.9)]"
              >
                <div className="grid grid-cols-1 gap-0.5">
                  {EXPENSE_CATEGORIES.map((cat) => {
                    const active = cat === category;
                    return (
                      <button
                        key={cat}
                        type="button"
                        role="option"
                        aria-selected={active}
                        onClick={() => {
                          onCategoryChange(cat);
                          setCatOpen(false);
                        }}
                        className={cn(
                          'flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer text-left',
                          active
                            ? 'bg-[#10B981]/14 text-[#34D399]'
                            : 'text-[#E4E4E7] hover:bg-white/[0.06]',
                        )}
                      >
                        <span className="flex items-center gap-2.5">
                          <span
                            className={cn(
                              'flex h-6 w-6 items-center justify-center rounded-md border shrink-0',
                              getCategoryIconStyle(cat),
                            )}
                          >
                            <CategoryIcon category={cat} size={13} />
                          </span>
                          <span>{formatCategoryName(cat)}</span>
                        </span>
                        {active ? <Check className="h-3.5 w-3.5 shrink-0" /> : null}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}
          </div>
        </div>

        <div className="sm:col-span-6 space-y-1.5">
          <label
            htmlFor="expense-date"
            className="block text-xs font-medium text-[#A1A1AA]"
          >
            Expense Date
          </label>
          <Input
            id="expense-date"
            type="date"
            value={date}
            onChange={(e) => onDateChange(e.target.value)}
            leadingIcon={<Calendar className="h-4 w-4" />}
          />
        </div>
      </div>
    </Card>
  );
}
