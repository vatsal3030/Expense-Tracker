'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';
import { X } from 'lucide-react';
import { IconButton } from './button';

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl';
}

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  className,
  maxWidth = 'md',
}: ModalProps) {
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && open) {
        onClose();
      }
    };
    if (open) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  const maxWidthClass = {
    sm: 'max-w-sm',
    md: 'max-w-md',
    lg: 'max-w-lg',
    xl: 'max-w-xl',
  }[maxWidth];

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      {/* Backdrop Scrim */}
      <div
        className="fixed inset-0 bg-[#04080a]/55 backdrop-blur-[6px] transition-opacity duration-200"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Glass Overlay Card */}
      <div
        className={cn(
          'relative z-10 w-full glass--overlay p-6 sm:p-7 rounded-[var(--r-xl)] shadow-2xl transition-all duration-200 animate-in fade-in zoom-in-95',
          maxWidthClass,
          className
        )}
      >
        <div className="flex items-start justify-between gap-4 mb-4">
          <div>
            {title && (
              <h2 className="text-[18px] sm:text-[20px] font-semibold text-[var(--ink-0)] leading-tight">
                {title}
              </h2>
            )}
            {description && (
              <p className="text-[13px] text-[var(--ink-1)] mt-1">
                {description}
              </p>
            )}
          </div>
          <IconButton
            variant="ghost"
            onClick={onClose}
            aria-label="Close dialog"
            className="w-8 h-8 rounded-[var(--r-sm)] shrink-0 text-[var(--ink-2)] hover:text-[var(--ink-0)]"
          >
            <X className="w-4 h-4" />
          </IconButton>
        </div>

        <div>{children}</div>
      </div>
    </div>
  );
}

