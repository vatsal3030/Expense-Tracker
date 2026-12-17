'use client';

import React, { useEffect, useRef } from 'react';
import Sheet from '@/components/ui/Sheet';
import { Button } from '@/components/ui/button';
import ResultMark, { ResultStatus } from './ResultMark';
import CountUp from './CountUp';
import Confetti from './Confetti';
import { ReceiptEdge } from '@/components/ui/ReceiptEdge';
import { SuccessStamp } from '@/components/feedback/SuccessStamp';
import { formatINR } from '@/lib/utils';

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
      const t = setTimeout(() => headingRef.current?.focus(), 100);
      return () => clearTimeout(t);
    }
  }, [open]);

  const isSuccess = status === 'success';
  const isError = status === 'error';

  return (
    <>
      {isSuccess && triggerConfetti && <Confetti trigger={open} />}

      <Sheet
        open={open}
        onClose={onClose}
        dragHandle={true}
        snapPoint="auto"
        maxWidth={440}
      >
        <div
          role={isError ? 'alert' : 'status'}
          aria-live="polite"
          className="text-center pt-1 pb-3 flex flex-col items-center select-none"
        >
          <div className="mb-3.5">
            {isSuccess ? (
              <SuccessStamp label="Settled" size={80} tone="dark" />
            ) : (
              <ResultMark status={status} size={88} />
            )}
          </div>

          <h2
            ref={headingRef}
            tabIndex={-1}
            className="text-lg sm:text-xl font-bold tracking-tight text-[#F5F5F7] mb-1 focus:outline-none"
          >
            {title}
          </h2>

          {typeof amount === 'number' && (
            <div className="my-1.5">
              <span className="text-3xl sm:text-4xl font-extrabold font-mono tabular-nums tracking-tight text-[#F5F5F7]">
                {isSuccess ? <CountUp value={amount} /> : formatINR(amount)}
              </span>
              {payeeName && (
                <p className="text-xs text-[#A1A1AA] mt-0.5">
                  to <span className="font-semibold text-[#F5F5F7]">{payeeName}</span>
                </p>
              )}
            </div>
          )}

          {subtitle && (
            <p className="text-xs sm:text-[13px] text-[#A1A1AA] max-w-xs mx-auto mb-3.5 leading-relaxed">
              {subtitle}
            </p>
          )}

          {receiptRows.length > 0 && (
            isSuccess ? (
              <div className="w-full my-2.5 drop-shadow-[0_12px_28px_rgba(0,0,0,0.45)]">
                <ReceiptEdge position="top" />
                <div className="bg-[var(--paper,#F3F7F2)] text-[var(--paper-ink,#12100E)] px-4 py-3 text-left text-xs space-y-1.5 relative">
                  <div className="flex items-center justify-between gap-2 pb-1.5 mb-1 border-b border-dashed border-[#12100E]/20">
                    <span className="text-[11px] font-bold tracking-tight text-[#3B554D]">
                      Transaction Receipt
                    </span>
                    <span className="inline-block -rotate-3 rounded border border-[#0B6E4F]/50 bg-[#2FD39A]/20 px-2 py-0.5 text-[11px] font-bold text-[#065F46]">
                      Settled
                    </span>
                  </div>
                  {receiptRows.map((row, idx) => (
                    <div key={idx} className="flex justify-between items-center py-0.5 gap-2">
                      <span className="text-[#3B554D]">{row.label}</span>
                      <span className="font-semibold text-[#12100E] text-right tabular-nums">{row.value}</span>
                    </div>
                  ))}
                </div>
                <ReceiptEdge position="bottom" />
              </div>
            ) : (
              <div className="w-full my-2.5 p-3 rounded-lg bg-[#141418] border border-white/[0.09] text-left text-xs space-y-1.5">
                <span className="text-[11px] font-semibold text-[#8A978F] block mb-1">
                  Transaction Details
                </span>
                {receiptRows.map((row, idx) => (
                  <div key={idx} className="flex justify-between items-center py-0.5 gap-2">
                    <span className="text-[#8A978F]">{row.label}</span>
                    <span className="font-medium text-[#F2F7F4] text-right">{row.value}</span>
                  </div>
                ))}
              </div>
            )
          )}

          <div className="w-full mt-3.5 flex flex-col gap-2">
            {primaryAction && (
              <Button
                type="button"
                variant={isError ? 'destructive' : 'primary'}
                size="lg"
                onClick={primaryAction.onClick}
                className="w-full"
              >
                {primaryAction.label}
              </Button>
            )}

            {secondaryAction && (
              <Button
                type="button"
                variant="secondary"
                size="md"
                onClick={secondaryAction.onClick}
                className="w-full"
              >
                {secondaryAction.label}
              </Button>
            )}

            {tertiaryAction && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={tertiaryAction.onClick}
                className="w-full"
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
