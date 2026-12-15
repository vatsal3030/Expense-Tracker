'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  leadingIcon?: React.ReactNode;
  trailingElement?: React.ReactNode;
  error?: boolean;
  containerClassName?: string;
}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type = 'text', leadingIcon, trailingElement, error, containerClassName, ...props }, ref) => {
    if (!leadingIcon && !trailingElement) {
      return (
        <input
          ref={ref}
          type={type}
          className={cn(
            'flex h-11 sm:h-11 w-full rounded-lg bg-[#141418] px-3 text-base sm:text-sm text-[#F5F5F7] placeholder:text-[#71717A]',
            'border transition-colors duration-150',
            error
              ? 'border-[#FB7185]/60 focus:border-[#FB7185] focus:ring-2 focus:ring-[#FB7185]/20'
              : 'border-white/[0.10] hover:border-white/[0.18] focus:border-[#10B981]/60 focus:ring-2 focus:ring-[#10B981]/20',
            'focus:outline-none focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50',
            className,
          )}
          {...props}
        />
      );
    }

    return (
      <div
        className={cn(
          'flex h-11 sm:h-11 w-full items-center gap-2 rounded-lg bg-[#141418] px-3',
          'border transition-colors duration-150',
          error
            ? 'border-[#FB7185]/60 focus-within:border-[#FB7185] focus-within:ring-2 focus-within:ring-[#FB7185]/20'
            : 'border-white/[0.10] hover:border-white/[0.18] focus-within:border-[#10B981]/60 focus-within:ring-2 focus-within:ring-[#10B981]/20',
          containerClassName,
        )}
      >
        {leadingIcon ? <span className="text-[#71717A] shrink-0">{leadingIcon}</span> : null}
        <input
          ref={ref}
          type={type}
          className={cn(
            'h-full w-full min-w-0 bg-transparent text-base sm:text-sm text-[#F5F5F7] placeholder:text-[#71717A] focus:outline-none focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50',
            className,
          )}
          {...props}
        />
        {trailingElement ? <span className="shrink-0">{trailingElement}</span> : null}
      </div>
    );
  },
);
Input.displayName = 'Input';

export { Input };
