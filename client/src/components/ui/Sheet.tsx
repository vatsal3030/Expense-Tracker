'use client';

import React, { useEffect, useId, useRef, useState } from 'react';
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
  closeOnBackdrop?: boolean;
  pushHistory?: boolean;
}

// Module-level LIFO stack + scroll-lock counter + history-pop suppression.
// Root cause fixed: closing a child Sheet programmatically called history.back()
// asynchronously AFTER the child popped off openSheetStack, so the resulting popstate
// hit the parent Sheet and closed Add Expense too.
let nextSheetSeq = 1;
const openSheetStack: number[] = [];
let suppressPopStateCount = 0;

let scrollLockCount = 0;
let prevBodyOverflow = '';
let prevBodyPaddingRight = '';

function lockBodyScroll() {
  if (typeof document === 'undefined') return;
  if (scrollLockCount === 0) {
    prevBodyOverflow = document.body.style.overflow;
    prevBodyPaddingRight = document.body.style.paddingRight;
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;
    document.body.style.overflow = 'hidden';
    if (scrollbarWidth > 0) {
      document.body.style.paddingRight = `${scrollbarWidth}px`;
    }
  }
  scrollLockCount += 1;
}

function unlockBodyScroll() {
  if (typeof document === 'undefined') return;
  scrollLockCount = Math.max(0, scrollLockCount - 1);
  if (scrollLockCount === 0) {
    document.body.style.overflow = prevBodyOverflow;
    document.body.style.paddingRight = prevBodyPaddingRight;
  }
}

export function getOpenSheetCount(): number {
  return openSheetStack.length;
}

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
  closeOnBackdrop = true,
  pushHistory = true,
}: SheetProps) {
  const titleId = useId();
  const [dragY, setDragY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [stackDepth, setStackDepth] = useState(0);

  const startYRef = useRef(0);
  const lastYRef = useRef(0);
  const lastTimeRef = useRef(0);
  const velocityRef = useRef(0);
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const historyPushedRef = useRef(false);
  const pushedUrlRef = useRef('');
  const sheetIdRef = useRef<number | null>(null);
  const prevFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Reset drag offset whenever sheet closes or re-opens
  useEffect(() => {
    if (!open) {
      setDragY(0);
      setIsDragging(false);
    }
  }, [open]);

  // Independent LIFO overlay stack, body scroll lock, focus restoration, and
  // Android hardware-back history entry keyed strictly on [open].
  useEffect(() => {
    if (!open || typeof window === 'undefined') return;

    const sheetId = nextSheetSeq++;
    sheetIdRef.current = sheetId;
    openSheetStack.push(sheetId);
    setStackDepth(openSheetStack.length - 1);

    prevFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    lockBodyScroll();

    if (pushHistory) {
      const prevState =
        window.history.state && typeof window.history.state === 'object'
          ? window.history.state
          : {};
      pushedUrlRef.current = window.location.href;
      window.history.pushState(
        { ...prevState, owinoSheetOpen: true, owinoSheetId: sheetId },
        '',
      );
      historyPushedRef.current = true;
    }

    const handlePopState = () => {
      if (suppressPopStateCount > 0) {
        suppressPopStateCount -= 1;
        return;
      }
      if (openSheetStack[openSheetStack.length - 1] !== sheetId) return;
      openSheetStack.pop();
      historyPushedRef.current = false;
      onCloseRef.current();
    };

    if (pushHistory) {
      window.addEventListener('popstate', handlePopState);
    }
    return () => {
      if (pushHistory) {
        window.removeEventListener('popstate', handlePopState);
      }
      const idx = openSheetStack.indexOf(sheetId);
      if (idx !== -1) openSheetStack.splice(idx, 1);

      if (historyPushedRef.current) {
        historyPushedRef.current = false;
        // Only pop our synthetic history entry if the user has NOT already navigated away
        if (
          window.history.state?.owinoSheetId === sheetId &&
          window.location.href === pushedUrlRef.current
        ) {
          suppressPopStateCount += 1;
          window.history.back();
        }
      }

      unlockBodyScroll();
      const prevEl = prevFocusRef.current;
      prevFocusRef.current = null;
      if (prevEl && typeof prevEl.focus === 'function' && document.contains(prevEl)) {
        window.requestAnimationFrame(() => {
          try {
            prevEl.focus({ preventScroll: true });
          } catch {
            // Focus restore ignored
          }
        });
      }

      sheetIdRef.current = null;
    };
  }, [open, pushHistory]);

  // Escape closes ONLY the topmost open sheet
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (openSheetStack[openSheetStack.length - 1] !== sheetIdRef.current) return;
      e.stopPropagation();
      e.preventDefault();
      onCloseRef.current();
    };
    window.addEventListener('keydown', handleKeyDown, { capture: true });
    return () => window.removeEventListener('keydown', handleKeyDown, { capture: true });
  }, [open]);

  const handleClose = (e?: React.MouseEvent) => {
    if (e) {
      e.stopPropagation();
    }
    onCloseRef.current();
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    e.stopPropagation();
    setIsDragging(true);
    startYRef.current = e.clientY;
    lastYRef.current = e.clientY;
    lastTimeRef.current = performance.now();
    velocityRef.current = 0;
    try {
      (e.target as HTMLElement).setPointerCapture(e.pointerId);
    } catch {
      // Ignore pointer capture errors
    }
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

    if (draggedPct > 0.4 || isFastFlickDown) {
      onCloseRef.current();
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
      aria-labelledby={title ? titleId : undefined}
      onClick={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      className="fixed inset-0 flex flex-col justify-end md:justify-center items-center p-0 md:p-4"
      style={{
        zIndex: `calc(var(--z-modal) + ${stackDepth * 4})`,
      }}
    >
      {/* Backdrop Scrim */}
      <div
        className="owino-scrim-enter fixed inset-0 bg-[#040605]/75 transition-opacity duration-200"
        onClick={(e) => {
          e.stopPropagation();
          if (closeOnBackdrop) handleClose(e);
        }}
        style={{ opacity: Math.max(0, 1 - dragY / 300) }}
      />

      {/* Sheet / Dialog Panel */}
      <div
        ref={sheetRef}
        onClick={(e) => e.stopPropagation()}
        onMouseDown={(e) => e.stopPropagation()}
        className={`owino-sheet-enter relative w-full mx-auto rounded-t-xl md:rounded-xl bg-[var(--surface-1,#0B110E)]/98 backdrop-blur-xl border-t border-x md:border-b border-[var(--line,rgba(232,245,238,0.12))] border-t-[rgba(232,245,238,0.2)] shadow-[0_24px_64px_-12px_rgba(0,0,0,0.9)] flex flex-col overflow-hidden text-[var(--text-1,#F2F7F4)] ${className}`}
        style={{
          maxWidth,
          maxHeight: maxHeightStyle,
          transform: `translateY(${Math.max(0, dragY)}px)`,
          transition: isDragging ? 'none' : 'transform 220ms cubic-bezier(0.16, 1, 0.3, 1)',
        }}
      >
        {dragHandle && (
          <div
            className="w-full pt-2.5 pb-1.5 flex md:hidden justify-center cursor-grab active:cursor-grabbing select-none touch-none"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
          >
            <div className="w-9 h-1 rounded-full bg-white/30" />
          </div>
        )}

        {(title || subtitle) && (
          <div className="px-5 py-3 flex items-center justify-between border-b border-[var(--line-subtle,rgba(232,245,238,0.08))] shrink-0">
            <div className="min-w-0">
              {typeof title === 'string' ? (
                <h2
                  id={titleId}
                  className="text-[15px] font-semibold text-[var(--text-1,#F2F7F4)] tracking-tight truncate"
                >
                  {title}
                </h2>
              ) : (
                <div id={titleId}>{title}</div>
              )}
              {subtitle && (
                <p className="text-xs text-[var(--text-3,#8A978F)] mt-0.5 truncate">
                  {subtitle}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={handleClose}
              aria-label="Close panel"
              className="w-9 h-9 rounded-full flex items-center justify-center text-[var(--text-2,#B6C2BB)] hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer shrink-0"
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
            className="px-5 py-3 border-t border-[var(--line-subtle,rgba(232,245,238,0.08))] shrink-0 bg-[var(--surface-1,#0B110E)]"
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
