'use client';

import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

interface SheetProps {
  open: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  snapPoint?: 'auto' | '50%' | '90%' | '100%';
  dragHandle?: boolean;
  children: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
  maxWidth?: string | number;
}

// Module-level LIFO stack so nested Sheets (e.g. Add Expense -> Choose Group)
// only pop and close the topmost sheet on mobile Back gesture / Escape.
let nextSheetSeq = 1;
const openSheetStack: number[] = [];

export default function Sheet({
  open,
  onClose,
  title,
  subtitle,
  snapPoint = 'auto',
  dragHandle = true,
  children,
  footer,
  className = '',
  maxWidth = 540,
}: SheetProps) {
  const [dragY, setDragY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [mounted, setMounted] = useState(false);
  const startYRef = useRef(0);
  const lastYRef = useRef(0);
  const lastTimeRef = useRef(0);
  const velocityRef = useRef(0);
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const historyPushedRef = useRef(false);
  const sheetIdRef = useRef<number | null>(null);
  const [stackDepth, setStackDepth] = useState(0);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Android hardware back button handling via LIFO popstate stack — keyed only on [open]
  // so typing inside Sheet inputs never tears down/re-pushes history, and nested pickers
  // only close the topmost sheet on Back instead of dismissing parent sheets.
  useEffect(() => {
    if (!open || typeof window === 'undefined') return;
    const sheetId = nextSheetSeq++;
    sheetIdRef.current = sheetId;
    openSheetStack.push(sheetId);
    setStackDepth(openSheetStack.length - 1);

    const prevState =
      window.history.state && typeof window.history.state === 'object'
        ? window.history.state
        : {};
    window.history.pushState({ ...prevState, owinoSheetOpen: true, owinoSheetId: sheetId }, '');
    historyPushedRef.current = true;

    const handlePopState = () => {
      if (openSheetStack[openSheetStack.length - 1] !== sheetId) return;
      openSheetStack.pop();
      historyPushedRef.current = false;
      onCloseRef.current();
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
      const idx = openSheetStack.indexOf(sheetId);
      if (idx !== -1) openSheetStack.splice(idx, 1);
      if (historyPushedRef.current) {
        historyPushedRef.current = false;
        if (window.history.state?.owinoSheetId === sheetId) {
          window.history.back();
        }
      }
      sheetIdRef.current = null;
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (openSheetStack[openSheetStack.length - 1] !== sheetIdRef.current) return;
      onCloseRef.current();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open]);

  const handlePointerDown = (e: React.PointerEvent) => {
    setIsDragging(true);
    startYRef.current = e.clientY;
    lastYRef.current = e.clientY;
    lastTimeRef.current = performance.now();
    velocityRef.current = 0;
    try {
      (e.target as HTMLElement).setPointerCapture(e.pointerId);
    } catch {}
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDragging) return;
    const deltaY = e.clientY - startYRef.current;
    const now = performance.now();
    const dt = now - lastTimeRef.current;

    if (dt > 0) {
      velocityRef.current = (e.clientY - lastYRef.current) / dt;
    }
    lastYRef.current = e.clientY;
    lastTimeRef.current = now;
    setDragY(deltaY < 0 ? deltaY * 0.2 : deltaY);
  };

  const handlePointerUp = () => {
    if (!isDragging) return;
    setIsDragging(false);

    const sheetHeight = sheetRef.current?.offsetHeight || 300;
    const draggedPct = dragY / sheetHeight;
    const isFastFlickDown = velocityRef.current > 0.78;

    if (draggedPct > 0.40 || isFastFlickDown) {
      onClose();
    } else {
      setDragY(0);
    }
  };

  if (!open || !mounted) return null;

  const maxHeightStyle =
    snapPoint === '100%'
      ? 'calc(100dvh - var(--safe-top, 0px))'
      : snapPoint === '90%'
      ? 'calc(90dvh - var(--safe-top, 0px))'
      : snapPoint === '50%'
      ? '50dvh'
      : 'calc(100dvh - var(--safe-top, 0px) - 24px)';

  const content = (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 flex flex-col justify-end md:justify-center items-center p-0 md:p-4"
      style={{
        touchAction: 'none',
        zIndex: `calc(var(--z-modal) + ${stackDepth * 4})`,
      }}
    >
      {/* Pure Obsidian Backdrop Scrim */}
      <div
        className="fixed inset-0 bg-[#040406]/75 transition-opacity duration-200"
        onClick={onClose}
        style={{ opacity: Math.max(0, 1 - dragY / 300) }}
      />

      {/* Sheet / Dialog Panel — Pure Obsidian, Zero Blue Tint */}
      <div
        ref={sheetRef}
        className={`relative w-full mx-auto rounded-t-xl md:rounded-xl bg-[#0D0D11]/98 backdrop-blur-xl border-t border-x md:border-b border-white/[0.14] border-t-white/20 shadow-[0_24px_64px_-12px_rgba(0,0,0,0.9)] flex flex-col overflow-hidden text-[#F5F5F7] ${className}`}
        style={{
          maxWidth,
          maxHeight: maxHeightStyle,
          transform: `translateY(${Math.max(0, dragY)}px)`,
          transition: isDragging ? 'none' : 'transform 220ms cubic-bezier(0.16, 1, 0.3, 1)',
        }}
      >
        {dragHandle && (
          <div
            className="w-full pt-2.5 pb-1.5 flex md:hidden justify-center cursor-grab active:cursor-grabbing select-none"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
          >
            <div className="w-9 h-1 rounded-full bg-white/30" />
          </div>
        )}

        {(title || subtitle) && (
          <div className="px-5 py-3 flex items-center justify-between border-b border-white/[0.08] shrink-0">
            <div className="min-w-0">
              {typeof title === 'string' ? (
                <h2 className="text-[15px] font-semibold text-[#F5F5F7] tracking-tight truncate">
                  {title}
                </h2>
              ) : (
                title
              )}
              {subtitle && (
                <p className="text-xs text-[#8A8A94] mt-0.5 truncate">
                  {subtitle}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close panel"
              className="w-8 h-8 rounded-full flex items-center justify-center text-[#B4B4BC] hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        <div
          className="flex-1 overflow-y-auto px-5 py-4 scroll-y overscroll-contain"
          style={{ WebkitOverflowScrolling: 'touch' }}
        >
          {children}
        </div>

        {footer && (
          <div
            className="px-5 py-3 border-t border-white/[0.08] shrink-0 bg-[#0D0D10]"
            style={{ paddingBottom: 'calc(var(--safe-bottom, 0px) + 12px)' }}
          >
            {footer}
          </div>
        )}
      </div>
    </div>
  );

  const target = document.getElementById('overlay-root') || document.body;
  return createPortal(content, target);
}
