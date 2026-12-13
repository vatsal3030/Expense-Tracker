'use client';

import React, { useState, useEffect } from 'react';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import { haptic } from '@/components/feedback/haptic';
import { cn } from '@/lib/utils';

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export interface MonthSelectorProps {
  selectedDate: Date;
  onChange: (nextDate: Date) => void;
  className?: string;
}

export function MonthSelector({ selectedDate, onChange, className }: MonthSelectorProps) {
  const [open, setOpen] = useState(false);
  const [pickerYear, setPickerYear] = useState(() => selectedDate.getFullYear());

  useEffect(() => {
    setPickerYear(selectedDate.getFullYear());
  }, [selectedDate]);

  const fullMonthLabel = selectedDate.toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
  });
  const compactMonthLabel = selectedDate.toLocaleDateString('en-IN', {
    month: 'short',
    year: '2-digit',
  });

  const handlePrevMonth = () => {
    haptic('tick');
    onChange(new Date(selectedDate.getFullYear(), selectedDate.getMonth() - 1, 1));
  };

  const handleNextMonth = () => {
    haptic('tick');
    onChange(new Date(selectedDate.getFullYear(), selectedDate.getMonth() + 1, 1));
  };

  return (
    <div className={cn('relative inline-flex', className)}>
      <div className="inline-flex items-center gap-0.5 rounded-xl bg-[#0D0D10] border border-white/[0.10] p-0.5">
        <button
          type="button"
          onClick={handlePrevMonth}
          className="h-7 w-7 rounded-lg flex items-center justify-center text-[#A1A1AA] hover:text-[#F5F5F7] hover:bg-white/[0.06] active:scale-95 transition-all cursor-pointer"
          aria-label="Previous month"
          title="Previous month"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={() => {
            haptic('tick');
            setOpen((prev) => !prev);
          }}
          aria-expanded={open}
          aria-label={`Select month, currently ${fullMonthLabel}`}
          className="h-7 px-2 sm:px-2.5 rounded-lg hover:bg-white/[0.06] active:scale-[0.98] transition-all inline-flex items-center gap-1.5 text-xs font-medium text-[#F5F5F7] whitespace-nowrap cursor-pointer"
        >
          <Calendar className="h-3.5 w-3.5 text-[#34D399] shrink-0" />
          <span className="hidden sm:inline">{fullMonthLabel}</span>
          <span className="sm:hidden">{compactMonthLabel}</span>
        </button>

        <button
          type="button"
          onClick={handleNextMonth}
          className="h-7 w-7 rounded-lg flex items-center justify-center text-[#A1A1AA] hover:text-[#F5F5F7] hover:bg-white/[0.06] active:scale-95 transition-all cursor-pointer"
          aria-label="Next month"
          title="Next month"
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>

      {open ? (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={() => setOpen(false)}
            aria-hidden="true"
          />
          <div className="absolute left-0 top-full mt-2 z-50 w-64 max-w-[calc(100vw-24px)] p-3 rounded-xl bg-[#0D0D10] border border-white/[0.12] shadow-[0_20px_48px_-12px_rgba(0,0,0,0.85)]">
            <div className="flex items-center justify-between mb-3 px-1">
              <button
                type="button"
                onClick={() => setPickerYear((y) => y - 1)}
                className="h-7 w-7 rounded-lg flex items-center justify-center text-[#A1A1AA] hover:text-[#F5F5F7] hover:bg-white/[0.06] transition-colors cursor-pointer"
                aria-label="Previous year"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="text-sm font-semibold text-[#F5F5F7] tabular-nums">{pickerYear}</span>
              <button
                type="button"
                onClick={() => setPickerYear((y) => y + 1)}
                className="h-7 w-7 rounded-lg flex items-center justify-center text-[#A1A1AA] hover:text-[#F5F5F7] hover:bg-white/[0.06] transition-colors cursor-pointer"
                aria-label="Next year"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-1.5 mb-2">
              {MONTH_NAMES.map((name, idx) => {
                const isSelected =
                  selectedDate.getFullYear() === pickerYear && selectedDate.getMonth() === idx;
                return (
                  <button
                    key={name}
                    type="button"
                    onClick={() => {
                      onChange(new Date(pickerYear, idx, 1));
                      setOpen(false);
                    }}
                    className={cn(
                      'py-1.5 px-2 rounded-xl text-xs font-medium transition-colors cursor-pointer',
                      isSelected
                        ? 'bg-[#10B981] text-[#04110B] font-semibold'
                        : 'text-[#A1A1AA] hover:text-[#F5F5F7] hover:bg-white/[0.06]',
                    )}
                  >
                    {name}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => {
                const now = new Date();
                onChange(new Date(now.getFullYear(), now.getMonth(), 1));
                setOpen(false);
              }}
              className="w-full mt-1 pt-2 py-1 rounded-lg text-[11px] font-medium text-center text-[#A1A1AA] hover:text-[#F5F5F7] hover:bg-white/[0.04] transition-colors border-t border-white/[0.08] cursor-pointer"
            >
              Reset to Current Month
            </button>
          </div>
        </>
      ) : null}
    </div>
  );
}
