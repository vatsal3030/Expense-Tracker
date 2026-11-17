'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Box, Typography, IconButton } from '@mui/material';
import { Close } from '@mui/icons-material';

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

  useEffect(() => {
    setMounted(true);
  }, []);

  // Android hardware back button handling via popstate
  useEffect(() => {
    if (!open) return;

    // Push state into history so back button dismisses sheet
    if (typeof window !== 'undefined') {
      window.history.pushState({ owinoSheetOpen: true }, '');
      historyPushedRef.current = true;

      const handlePopState = (e: PopStateEvent) => {
        historyPushedRef.current = false;
        onClose();
      };

      window.addEventListener('popstate', handlePopState);

      return () => {
        window.removeEventListener('popstate', handlePopState);
        if (historyPushedRef.current) {
          historyPushedRef.current = false;
          // Clean up pushed state if sheet closed by UI action
          if (window.history.state?.owinoSheetOpen) {
            window.history.back();
          }
        }
      };
    }
  }, [open, onClose]);

  // Esc key closes
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  // Pointer drag listeners for touch & mouse
  const handlePointerDown = (e: React.PointerEvent) => {
    setIsDragging(true);
    startYRef.current = e.clientY;
    lastYRef.current = e.clientY;
    lastTimeRef.current = performance.now();
    velocityRef.current = 0;
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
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

    // Rubber-band resistance if dragging upward past sheet top
    if (deltaY < 0) {
      setDragY(deltaY * 0.2);
    } else {
      setDragY(deltaY);
    }
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (!isDragging) return;
    setIsDragging(false);

    const sheetHeight = sheetRef.current?.offsetHeight || 300;
    const draggedPct = dragY / sheetHeight;
    const isFastFlickDown = velocityRef.current > 0.6;

    if (draggedPct > 0.35 || isFastFlickDown) {
      onClose();
    } else {
      // Snap back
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
      className="fixed inset-0 z-[var(--z-modal)] flex flex-col justify-end md:justify-center items-center p-0 md:p-4"
      style={{ touchAction: 'none' }}
    >
      {/* Scrim */}
      <div
        className="fixed inset-0 bg-[#04080a]/65 transition-opacity duration-200"
        onClick={onClose}
        style={{
          opacity: Math.max(0, 1 - dragY / 300),
        }}
      />

      {/* Sheet / Dialog Container (GlassyUI Deep Glass Slab 28px Bevel) */}
      <div
        ref={sheetRef}
        className={`relative w-full mx-auto rounded-t-[28px] md:rounded-[28px] bg-gradient-to-b from-[#121A2A]/96 to-[#0A0E17]/96 backdrop-blur-3xl border-t border-x md:border-b border-white/12 border-t-white/35 shadow-[0_32px_84px_-12px_rgba(0,0,0,0.85),inset_0_1.5px_1px_0_rgba(255,255,255,0.32)] flex flex-col overflow-hidden text-slate-100 ${className}`}
        style={{
          maxWidth,
          maxHeight: maxHeightStyle,
          transform: `translateY(${Math.max(0, dragY)}px)`,
          transition: isDragging ? 'none' : 'transform 260ms cubic-bezier(0.2, 0.8, 0.2, 1)',
        }}
      >
        {/* Drag Handle Bar (Mobile Only) */}
        {dragHandle && (
          <div
            className="w-full pt-3 pb-2 flex md:hidden justify-center cursor-grab active:cursor-grabbing select-none"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
          >
            <div className="w-10 h-1 rounded-full bg-white/35 shadow-[0_1px_2px_rgba(0,0,0,0.4)]" />
          </div>
        )}

        {/* Optional Header */}
        {(title || subtitle) && (
          <div className="px-5 py-2.5 flex items-center justify-between border-b border-white/6 shrink-0">
            <div>
              {typeof title === 'string' ? (
                <Typography variant="subtitle1" fontWeight={750} sx={{ letterSpacing: '-0.01em' }}>
                  {title}
                </Typography>
              ) : (
                title
              )}
              {subtitle && (
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.25 }}>
                  {subtitle}
                </Typography>
              )}
            </div>
            <IconButton size="small" onClick={onClose} sx={{ color: 'text.secondary' }}>
              <Close fontSize="small" />
            </IconButton>
          </div>
        )}

        {/* Scrollable Content */}
        <div
          className="flex-1 overflow-y-auto px-5 py-4 scroll-y overscroll-contain"
          style={{
            WebkitOverflowScrolling: 'touch',
          }}
        >
          {children}
        </div>

        {/* Sticky Footer */}
        {footer && (
          <div
            className="px-5 py-3 border-t border-white/8 shrink-0 bg-[#0E1420]/80 backdrop-blur-md"
            style={{
              paddingBottom: 'calc(var(--safe-bottom, 0px) + 12px)',
            }}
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

