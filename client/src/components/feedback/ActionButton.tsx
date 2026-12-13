'use client';

import React, { useState, useRef, useEffect } from 'react';
import { Check, AlertCircle, Loader2 } from 'lucide-react';
import { haptic } from './haptic';
import { cn } from '@/lib/utils';

export type ActionState = 'idle' | 'pending' | 'success' | 'error';

interface ActionButtonProps {
  onAction: () => Promise<boolean | void> | boolean | void;
  children: React.ReactNode;
  successLabel?: React.ReactNode;
  errorLabel?: React.ReactNode;
  variant?: 'contained' | 'outlined' | 'text';
  color?: 'primary' | 'secondary' | 'error' | 'inherit';
  fullWidth?: boolean;
  disabled?: boolean;
  className?: string;
  minWidth?: number | string;
  type?: 'button' | 'submit';
}

export default function ActionButton({
  onAction,
  children,
  successLabel = 'Saved',
  errorLabel = 'Failed',
  variant = 'contained',
  color = 'primary',
  fullWidth = false,
  disabled = false,
  className = '',
  minWidth = 140,
  type = 'button',
}: ActionButtonProps) {
  const [state, setState] = useState<ActionState>('idle');
  const [showSpinner, setShowSpinner] = useState(false);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const handleClick = async () => {
    if (state === 'pending' || disabled) return;

    setState('pending');
    setShowSpinner(false);
    haptic('light');

    const spinnerTimer = setTimeout(() => setShowSpinner(true), 150);

    try {
      const res = await onAction();
      clearTimeout(spinnerTimer);
      setShowSpinner(false);

      if (res === false) {
        setState('error');
        haptic('error');
        timerRef.current = setTimeout(() => setState('idle'), 1600);
      } else {
        setState('success');
        haptic('success');
        timerRef.current = setTimeout(() => setState('idle'), 1200);
      }
    } catch {
      clearTimeout(spinnerTimer);
      setShowSpinner(false);
      setState('error');
      haptic('error');
      timerRef.current = setTimeout(() => setState('idle'), 1600);
    }
  };

  const isPending = state === 'pending';
  const isSuccess = state === 'success';
  const isError = state === 'error';

  const variantClasses = isSuccess
    ? 'bg-[#10B981] text-[#04110B] border-[#10B981]'
    : isError || color === 'error'
    ? 'bg-[#FB7185] text-[#050505] border-[#FB7185]'
    : variant === 'outlined'
    ? 'bg-transparent text-[#F5F5F7] border-white/[0.16] hover:bg-white/[0.06]'
    : variant === 'text'
    ? 'bg-transparent text-[#A1A1AA] border-transparent hover:text-[#F5F5F7] hover:bg-white/[0.05]'
    : 'bg-[#10B981] text-[#04110B] border-[#10B981] hover:bg-[#34D399]';

  return (
    <button
      type={type}
      disabled={disabled || isPending}
      onClick={handleClick}
      style={{ minWidth }}
      className={cn(
        'relative inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border px-4 text-xs font-bold transition-all duration-150 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed active:scale-[0.98]',
        fullWidth && 'w-full',
        variantClasses,
        isError && 'animate-shake',
        className
      )}
    >
      {isPending && showSpinner && <Loader2 className="h-4 w-4 animate-spin shrink-0" />}
      {isSuccess && <Check className="h-4 w-4 shrink-0" />}
      {isError && <AlertCircle className="h-4 w-4 shrink-0" />}
      <span>{isSuccess ? successLabel : isError ? errorLabel : children}</span>
    </button>
  );
}
