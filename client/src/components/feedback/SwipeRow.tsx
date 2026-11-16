'use client';

import React, { useState, useRef } from 'react';
import { Trash2, Edit } from 'lucide-react';
import { haptic } from './haptic';

interface SwipeRowProps {
  children: React.ReactNode;
  onDelete?: () => void;
  onEdit?: () => void;
  className?: string;
  disabled?: boolean;
}

export default function SwipeRow({
  children,
  onDelete,
  onEdit,
  className = '',
  disabled = false,
}: SwipeRowProps) {
  const [translateX, setTranslateX] = useState(0);
  const [isSwiping, setIsSwiping] = useState(false);
  const startXRef = useRef(0);
  const startYRef = useRef(0);
  const rowWidthRef = useRef(360);
  const isCapturedRef = useRef(false);
  const hasTriggeredTickRef = useRef(false);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled) return;
    startXRef.current = e.clientX;
    startYRef.current = e.clientY;
    rowWidthRef.current = e.currentTarget.offsetWidth || 360;
    isCapturedRef.current = false;
    hasTriggeredTickRef.current = false;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled) return;
    const dx = e.clientX - startXRef.current;
    const dy = e.clientY - startYRef.current;

    if (!isCapturedRef.current) {
      // Must be a distinct horizontal drag to capture
      if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) {
        isCapturedRef.current = true;
        setIsSwiping(true);
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {}
      } else {
        return;
      }
    }

    // Constrain swipe: if no onEdit, no right swipe; if no onDelete, no left swipe
    if ((dx > 0 && !onEdit) || (dx < 0 && !onDelete)) {
      setTranslateX(dx * 0.15); // resistance
      return;
    }

    const width = rowWidthRef.current;
    const ratio = Math.abs(dx) / width;

    if (ratio > 0.4 && !hasTriggeredTickRef.current) {
      haptic('tick');
      hasTriggeredTickRef.current = true;
    } else if (ratio <= 0.4) {
      hasTriggeredTickRef.current = false;
    }

    setTranslateX(dx);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isCapturedRef.current) return;
    isCapturedRef.current = false;
    setIsSwiping(false);
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {}

    const width = rowWidthRef.current;
    const ratio = Math.abs(translateX) / width;

    if (ratio >= 0.65) {
      if (translateX < 0 && onDelete) {
        haptic('medium');
        onDelete();
      } else if (translateX > 0 && onEdit) {
        haptic('light');
        onEdit();
      }
    }

    // Snap back
    setTranslateX(0);
  };

  return (
    <div
      className={`select-none ${className}`}
      style={{
        position: 'relative',
        overflow: 'hidden',
        borderRadius: 12,
        touchAction: 'pan-y',
        width: '100%',
      }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={() => {
        setIsSwiping(false);
        setTranslateX(0);
      }}
    >
      {/* Background Action Underlays */}
      {onEdit && (
        <div
          style={{
            position: 'absolute',
            top: 0,
            bottom: 0,
            left: 0,
            width: 96,
            display: translateX > 20 ? 'flex' : 'none',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: 'rgba(30, 41, 59, 0.85)',
            borderRight: '1px solid rgba(255, 255, 255, 0.1)',
            zIndex: 0,
            opacity: Math.min(1, Math.max(0, (translateX - 20) / 40)),
          }}
        >
          <div
            className="flex flex-col items-center gap-1 transition-transform"
            style={{
              transform: `scale(${Math.abs(translateX) / rowWidthRef.current > 0.4 ? 1.15 : 1})`,
            }}
          >
            <Edit className="w-5 h-5 text-emerald-400" />
            <span className="text-[10px] font-semibold text-white">Edit</span>
          </div>
        </div>
      )}

      {onDelete && (
        <div
          style={{
            position: 'absolute',
            top: 0,
            bottom: 0,
            right: 0,
            width: 96,
            display: translateX < -20 ? 'flex' : 'none',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: 'rgba(76, 5, 25, 0.85)',
            borderLeft: '1px solid rgba(244, 63, 94, 0.3)',
            zIndex: 0,
            opacity: Math.min(1, Math.max(0, (-translateX - 20) / 40)),
          }}
        >
          <div
            className="flex flex-col items-center gap-1 transition-transform"
            style={{
              transform: `scale(${Math.abs(translateX) / rowWidthRef.current > 0.4 ? 1.15 : 1})`,
            }}
          >
            <Trash2 className="w-5 h-5 text-rose-400" />
            <span className="text-[10px] font-semibold text-rose-200">Delete</span>
          </div>
        </div>
      )}

      {/* Main Row Content */}
      <div
        style={{
          position: 'relative',
          zIndex: 1,
          width: '100%',
          transform: `translateX(${translateX}px)`,
          transition: isSwiping ? 'none' : 'transform 240ms cubic-bezier(0.34, 1.56, 0.64, 1)',
        }}
      >
        {children}
      </div>
    </div>
  );
}
