'use client';

import React, { useEffect, useRef } from 'react';
import Sheet from '@/components/ui/Sheet';
import ResultMark, { ResultStatus } from './ResultMark';
import CountUp from './CountUp';
import Confetti from './Confetti';
import { formatINR } from '@/lib/utils';
import { Button } from '@mui/material';

export interface ResultReceiptRow {
  label: string;
  value: React.ReactNode;
}

interface ResultSheetProps {
  open: boolean;
  onClose: () => void;
  status: ResultStatus;
  title: string;
  subtitle?: string;
  amount?: number;
  payeeName?: string;
  receiptRows?: ResultReceiptRow[];
  primaryAction?: {
    label: string;
    onClick: () => void;
  };
  secondaryAction?: {
    label: string;
    onClick: () => void;
  };
  tertiaryAction?: {
    label: string;
    onClick: () => void;
  };
  triggerConfetti?: boolean;
}

export default function ResultSheet({
  open,
  onClose,
  status,
  title,
  subtitle,
  amount,
  payeeName,
  receiptRows = [],
  primaryAction,
  secondaryAction,
  tertiaryAction,
  triggerConfetti = false,
}: ResultSheetProps) {
  const headingRef = useRef<HTMLHeadingElement | null>(null);

  useEffect(() => {
    if (open) {
      setTimeout(() => {
        headingRef.current?.focus();
      }, 100);
    }
  }, [open]);

  const isSuccess = status === 'success';
  const isError = status === 'error';
  const isPending = status === 'pending';

  return (
    <>
      {isSuccess && triggerConfetti && <Confetti trigger={open} />}

      <Sheet
        open={open}
        onClose={onClose}
        dragHandle={true}
        snapPoint="auto"
        maxWidth={460}
      >
        <div
          role={isError ? 'alert' : 'status'}
          aria-live="polite"
          className="text-center pt-2 pb-4 flex flex-col items-center select-none"
        >
          {/* Hero Result Mark (96px) */}
          <div className="mb-4">
            <ResultMark status={status} size={92} />
          </div>

          {/* Heading */}
          <h2
            ref={headingRef}
            tabIndex={-1}
            className="text-xl sm:text-2xl font-bold tracking-tight text-white mb-1 focus:outline-none"
          >
            {title}
          </h2>

          {/* Amount Metric (if provided) */}
          {typeof amount === 'number' && (
            <div className="my-2">
              <span className="text-3xl sm:text-4xl font-extrabold font-mono tracking-tight text-slate-100">
                {isSuccess ? <CountUp value={amount} /> : formatINR(amount)}
              </span>
              {payeeName && (
                <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
                  to <span className="font-semibold text-slate-200">{payeeName}</span>
                </p>
              )}
            </div>
          )}

          {/* Subtitle / Explanation */}
          {subtitle && (
            <p className="text-xs sm:text-sm text-slate-400 max-w-xs mx-auto mb-4">
              {subtitle}
            </p>
          )}

          {/* Receipt Breakdown Card */}
          {receiptRows.length > 0 && (
            <div className="w-full my-3 p-3.5 rounded-2xl bg-white/[0.04] border border-white/10 text-left text-xs space-y-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                Transaction Receipt
              </span>
              {receiptRows.map((row, idx) => (
                <div key={idx} className="flex justify-between items-center py-0.5">
                  <span className="text-slate-400">{row.label}</span>
                  <span className="font-medium text-slate-200">{row.value}</span>
                </div>
              ))}
            </div>
          )}

          {/* Actions */}
          <div className="w-full mt-4 flex flex-col gap-2">
            {primaryAction && (
              <Button
                fullWidth
                variant="contained"
                onClick={primaryAction.onClick}
                sx={{
                  py: 1.15,
                  borderRadius: 2,
                  bgcolor: isError ? '#EF4444' : '#10B981',
                  color: '#FFFFFF',
                  fontWeight: 700,
                  fontSize: '0.875rem',
                  textTransform: 'none',
                  borderTop: '1px solid rgba(255,255,255,0.3)',
                  boxShadow: isError
                    ? '0 4px 14px rgba(239,68,68,0.35)'
                    : '0 4px 14px rgba(16,185,129,0.35)',
                  '&:hover': {
                    bgcolor: isError ? '#DC2626' : '#059669',
                  },
                }}
              >
                {primaryAction.label}
              </Button>
            )}

            {secondaryAction && (
              <Button
                fullWidth
                variant="outlined"
                onClick={secondaryAction.onClick}
                sx={{
                  py: 1,
                  borderRadius: 2,
                  borderColor: 'rgba(255,255,255,0.14)',
                  color: 'text.primary',
                  fontWeight: 600,
                  fontSize: '0.85rem',
                  textTransform: 'none',
                  bgcolor: 'rgba(255,255,255,0.03)',
                  '&:hover': {
                    borderColor: 'rgba(255,255,255,0.25)',
                    bgcolor: 'rgba(255,255,255,0.06)',
                  },
                }}
              >
                {secondaryAction.label}
              </Button>
            )}

            {tertiaryAction && (
              <Button
                fullWidth
                variant="text"
                onClick={tertiaryAction.onClick}
                sx={{
                  py: 0.75,
                  color: 'text.secondary',
                  fontWeight: 600,
                  fontSize: '0.8rem',
                  textTransform: 'none',
                  '&:hover': { color: 'text.primary' },
                }}
              >
                {tertiaryAction.label}
              </Button>
            )}
          </div>
        </div>
      </Sheet>
    </>
  );
}

