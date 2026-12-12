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
  const [rowWidth, setRowWidth] = useState(360);
  const startXRef = useRef(0);
  const startYRef = useRef(0);
  const rowWidthRef = useRef(360);
  const isCapturedRef = useRef(false);
  const hasTriggeredTickRef = useRef(false);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled) return;
    startXRef.current = e.clientX;
    startYRef.current = e.clientY;
    const width = e.currentTarget.offsetWidth || 360;
    rowWidthRef.current = width;
    setRowWidth(width);
    isCapturedRef.current = false;
    hasTriggeredTickRef.current = false;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled) return;
    const dx = e.clientX - startXRef.current;
    const dy = e.clientY - startYRef.current;

    if (!isCapturedRef.current) {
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

    if ((dx > 0 && !onEdit) || (dx < 0 && !onDelete)) {
      setTranslateX(dx * 0.15);
      return;
    }

    const ratio = Math.abs(dx) / rowWidthRef.current;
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

    const ratio = Math.abs(translateX) / rowWidthRef.current;
    if (ratio >= 0.65) {
      if (translateX < 0 && onDelete) {
        haptic('medium');
        onDelete();
      } else if (translateX > 0 && onEdit) {
        haptic('light');
        onEdit();
      }
    }

    setTranslateX(0);
  };

  const ratio = Math.abs(translateX) / Math.max(rowWidth, 1);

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
            backgroundColor: 'rgba(16, 185, 129, 0.16)',
            borderRight: '1px solid rgba(16, 185, 129, 0.28)',
            zIndex: 0,
            opacity: Math.min(1, Math.max(0, (translateX - 20) / 40)),
          }}
        >
          <div
            className="flex flex-col items-center gap-1 transition-transform"
            style={{ transform: `scale(${ratio > 0.4 ? 1.12 : 1})` }}
          >
            <Edit className="w-5 h-5 text-emerald-400" />
            <span className="text-[10px] font-semibold text-emerald-300">Edit</span>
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
            backgroundColor: 'rgba(225, 29, 72, 0.22)',
            borderLeft: '1px solid rgba(251, 113, 133, 0.30)',
            zIndex: 0,
            opacity: Math.min(1, Math.max(0, (-translateX - 20) / 40)),
          }}
        >
          <div
            className="flex flex-col items-center gap-1 transition-transform"
            style={{ transform: `scale(${ratio > 0.4 ? 1.12 : 1})` }}
          >
            <Trash2 className="w-5 h-5 text-rose-400" />
            <span className="text-[10px] font-semibold text-rose-200">Delete</span>
          </div>
        </div>
      )}

      <div
        style={{
          position: 'relative',
          zIndex: 1,
          width: '100%',
          transform: `translateX(${translateX}px)`,
          transition: isSwiping ? 'none' : 'transform 220ms cubic-bezier(0.16, 1, 0.3, 1)',
        }}
      >
        {children}
      </div>
    </div>
  );
}
