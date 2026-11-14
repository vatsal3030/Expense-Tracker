'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';
import { AlertCircle } from 'lucide-react';

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, label, error, id, ...props }, ref) => {
    const generatedId = React.useId();
    const inputId = id || generatedId;

    return (
      <div className="flex flex-col gap-1.5 w-full">
        {label && (
          <label
            htmlFor={inputId}
            className="text-[13px] font-medium text-[var(--ink-1)]"
          >
            {label}
          </label>
        )}
        <div className="relative">
          <input
            id={inputId}
            type={type}
            ref={ref}
            className={cn(
              'flex h-11 w-full rounded-[var(--r-sm)] border border-[var(--hairline)] bg-white/[0.05] px-3.5 py-2 text-[15px] text-[var(--ink-0)] placeholder:text-[var(--ink-2)] hover:border-white/16 transition-colors focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50',
              error && 'border-[var(--neg)]/60 focus-visible:border-[var(--neg)] focus-visible:shadow-[0_0_0_3px_rgba(251,113,133,0.18)]',
              className
            )}
            {...props}
          />
        </div>
        {error && (
          <div className="flex items-center gap-1 text-[12px] text-[var(--neg)] font-medium mt-0.5">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </div>
    );
  }
);
Input.displayName = 'Input';

export { Input };
