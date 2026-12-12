'use client';

import React, { useState, useRef, useEffect } from 'react';
import { Button, CircularProgress } from '@mui/material';
import { Check, ErrorOutlined } from '@mui/icons-material';
import { haptic } from './haptic';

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
  sx?: any;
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
  sx = {},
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

  const handleClick = async (_e: React.MouseEvent<HTMLButtonElement>) => {
    if (state === 'pending' || disabled) return;

    setState('pending');
    setShowSpinner(false);
    haptic('light');

    // Delay spinner appearance by 150ms so fast actions don't flicker
    const spinnerTimer = setTimeout(() => {
      setShowSpinner(true);
    }, 150);

    try {
      const res = await onAction();
      clearTimeout(spinnerTimer);
      setShowSpinner(false);

      if (res === false) {
        // Explicit failure returned
        handleError();
      } else {
        handleSuccess();
      }
    } catch {
      clearTimeout(spinnerTimer);
      setShowSpinner(false);
      handleError();
    }
  };

  const handleSuccess = () => {
    setState('success');
    haptic('success');
    timerRef.current = setTimeout(() => {
      setState('idle');
    }, 1200);
  };

  const handleError = () => {
    setState('error');
    haptic('error');
    timerRef.current = setTimeout(() => {
      setState('idle');
    }, 1600);
  };

  const isPending = state === 'pending';
  const isSuccess = state === 'success';
  const isError = state === 'error';

  return (
    <Button
      type={type}
      variant={variant}
      color={isError ? 'error' : color}
      fullWidth={fullWidth}
      disabled={disabled || isPending}
      onClick={handleClick}
      className={`${className} ${isError ? 'animate-shake' : ''}`}
      sx={{
        minWidth,
        position: 'relative',
        transition: 'all 0.2s cubic-bezier(0.2, 0.8, 0.2, 1)',
        bgcolor: isSuccess
          ? '#FFFFFF !important'
          : isError
          ? '#EF4444 !important'
          : undefined,
        color: isSuccess ? '#050505 !important' : isError ? '#FFFFFF !important' : undefined,
        borderTop: isSuccess || isError ? '1px solid rgba(255,255,255,0.3)' : undefined,
        ...sx,
      }}
    >
      <span
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '6px',
          opacity: isPending && !showSpinner ? 0.7 : 1,
          transition: 'opacity 120ms ease-out',
        }}
      >
        {isPending && showSpinner && (
          <CircularProgress size={16} color="inherit" sx={{ mr: 0.5 }} />
        )}
        {isSuccess && <Check sx={{ fontSize: 18 }} />}
        {isError && <ErrorOutlined sx={{ fontSize: 18 }} />}

        {isSuccess ? successLabel : isError ? errorLabel : children}
      </span>
    </Button>
  );
}
