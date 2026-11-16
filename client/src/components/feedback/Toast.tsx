'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Button } from '@mui/material';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { haptic } from './haptic';

export interface ToastItem {
  id: string;
  message: string;
  severity?: 'success' | 'error' | 'info' | 'warning';
  onUndo?: () => void;
  undoLabel?: string;
  durationMs?: number;
}

let globalShowToast: ((toast: Omit<ToastItem, 'id'>) => void) | null = null;

export function showToast(toast: Omit<ToastItem, 'id'>): void {
  if (globalShowToast) {
    globalShowToast(toast);
  }
}

export function ToastContainer() {
  const [current, setCurrent] = useState<ToastItem | null>(null);
  const queueRef = useRef<ToastItem[]>([]);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const [dragY, setDragY] = useState(0);

  useEffect(() => {
    globalShowToast = (newToast) => {
      const item: ToastItem = { ...newToast, id: `toast-${Date.now()}-${Math.random()}` };
      if (!current) {
        displayToast(item);
      } else {
        queueRef.current.push(item);
      }
    };
    return () => {
      globalShowToast = null;
    };
  }, [current]);

  const displayToast = (item: ToastItem) => {
    setCurrent(item);
    setDragY(0);
    haptic(item.severity === 'error' ? 'error' : item.severity === 'warning' ? 'warning' : 'light');

    const duration = item.durationMs || (item.onUndo ? 5000 : 4000);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      dismissCurrent();
    }, duration);
  };

  const dismissCurrent = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setCurrent(null);
    setDragY(0);
    // Pop next from queue
    setTimeout(() => {
      if (queueRef.current.length > 0) {
        const next = queueRef.current.shift()!;
        displayToast(next);
      }
    }, 150);
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    const startY = e.clientY;
    const handleMove = (ev: PointerEvent) => {
      const dy = ev.clientY - startY;
      if (dy > 0) setDragY(dy);
    };
    const handleUp = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      if (ev.clientY - startY > 40) {
        dismissCurrent();
      } else {
        setDragY(0);
      }
    };
    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
  };

  if (!current) return null;

  const isSuccess = current.severity === 'success' || !current.severity;
  const isError = current.severity === 'error';
  const isWarning = current.severity === 'warning';

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed left-0 right-0 z-[1300] flex justify-center px-4 pointer-events-none"
      style={{
        bottom: 'calc(var(--tabbar-h, 64px) + var(--safe-bottom, 0px) + 20px)',
      }}
    >
      <div
        onPointerDown={handlePointerDown}
        className="pointer-events-auto max-w-md w-full px-4 py-3 rounded-2xl bg-[#0F1420]/95 backdrop-blur-2xl border border-white/12 shadow-2xl flex items-center justify-between gap-3 text-sm font-medium text-slate-100 transition-all select-none animate-fade-up"
        style={{
          transform: `translateY(${dragY}px)`,
        }}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          {isSuccess && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />}
          {isError && <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />}
          {isWarning && <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />}
          {!isSuccess && !isError && !isWarning && <Info className="w-4 h-4 text-slate-300 shrink-0" />}
          <span className="truncate text-xs sm:text-sm">{current.message}</span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {current.onUndo && (
            <Button
              size="small"
              onClick={() => {
                current.onUndo?.();
                dismissCurrent();
              }}
              sx={{
                color: '#34D399',
                fontSize: '0.75rem',
                fontWeight: 750,
                textTransform: 'none',
                minWidth: 'auto',
                px: 1,
                py: 0.25,
                '&:hover': { bgcolor: 'rgba(52, 211, 153, 0.12)' },
              }}
            >
              {current.undoLabel || 'Undo'}
            </Button>
          )}
          <button
            onClick={dismissCurrent}
            className="p-1 rounded-md text-slate-400 hover:text-white transition-colors"
            aria-label="Dismiss toast"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}

