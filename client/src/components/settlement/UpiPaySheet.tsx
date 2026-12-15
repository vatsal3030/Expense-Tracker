'use client';

import React, { useState, useEffect, useRef } from 'react';
import QRCode from 'qrcode';
import {
  Smartphone,
  QrCode,
  Copy,
  Check,
  ExternalLink,
  ShieldCheck,
  Pencil,
  AlertCircle,
} from 'lucide-react';
import Sheet from '@/components/ui/Sheet';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import ResultSheet from '@/components/feedback/ResultSheet';
import { ResultStatus } from '@/components/feedback/ResultMark';
import { haptic } from '@/components/feedback/haptic';
import { showToast } from '@/components/feedback/Toast';
import { formatINR } from '@/lib/utils';
import { settlementApi } from '@/lib/api';
import { triggerDataRefresh } from '@/lib/events';
import { invalidateAppQueries } from '@/providers/QueryProvider';

export type PayFlowState =
  | 'idle'
  | 'sheet_open'
  | 'handoff'
  | 'confirming'
  | 'result';

export interface UpiPaySheetProps {
  open: boolean;
  onClose: () => void;
  payeeName: string;
  payeeId?: string;
  payeeUpiId?: string;
  amount: number;
  groupName?: string;
  groupId?: string;
  currency?: string;
  settlementId?: string;
  onSettledSuccess?: () => void | Promise<void>;
  isLastDebt?: boolean;
}

const UPI_VPA_REGEX = /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z0-9.-]{2,64}$/;

function isValidUpiVpa(vpa?: string | null): boolean {
  if (!vpa) return false;
  const trimmed = vpa.trim();
  if (!trimmed) return false;
  return UPI_VPA_REGEX.test(trimmed);
}

export default function UpiPaySheet({
  open,
  onClose,
  payeeName,
  payeeId,
  payeeUpiId,
  amount,
  groupName,
  groupId,
  currency = 'INR',
  settlementId,
  onSettledSuccess,
  isLastDebt: _isLastDebt = false,
}: UpiPaySheetProps) {
  const [state, setState] = useState<PayFlowState>('idle');
  const [resultStatus, setResultStatus] = useState<ResultStatus>('success');
  const [resultTitle, setResultTitle] = useState('Payment sent');
  const [resultSubtitle, setResultSubtitle] = useState('');
  const [recordedStatusLabel, setRecordedStatusLabel] = useState('Pending confirmation');

  const [vpaInput, setVpaInput] = useState('');
  const [editingVpa, setEditingVpa] = useState(false);
  const [showQrCard, setShowQrCard] = useState(false);
  const [qrError, setQrError] = useState(false);
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const hasHandoffRef = useRef(false);
  const handoffTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const qrCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const idempotencyKeyRef = useRef<string>('');

  const normalizedAmount = Math.max(0.01, Math.round(Number(amount || 0) * 100) / 100);
  const trimmedVpa = vpaInput.trim();
  const hasValidUpi = isValidUpiVpa(trimmedVpa);
  const showVpaValidationHint = trimmedVpa.length > 0 && !hasValidUpi;

  // Standard UPI deep link payload (only constructed when a valid VPA is present)
  const upiUri = hasValidUpi
    ? `upi://pay?pa=${encodeURIComponent(trimmedVpa)}&pn=${encodeURIComponent(
        payeeName,
      )}&am=${normalizedAmount.toFixed(2)}&cu=${encodeURIComponent(
        currency,
      )}&tn=${encodeURIComponent(groupName ? `Owino: ${groupName}` : 'Owino settlement')}`
    : '';

  // Initialize sheet state & per-attempt idempotency key when opened
  useEffect(() => {
    if (open) {
      const initialVpa = isValidUpiVpa(payeeUpiId) ? payeeUpiId!.trim() : '';
      setVpaInput(initialVpa);
      setEditingVpa(!initialVpa);
      setShowQrCard(false);
      setQrError(false);
      setCopiedUpi(false);
      setIsSubmitting(false);
      setState('sheet_open');
      hasHandoffRef.current = false;

      const randomSuffix =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      idempotencyKeyRef.current = `settle_${groupId || 'p2p'}_${payeeId || 'manual'}_${randomSuffix}`;
    } else {
      setState('idle');
      if (handoffTimerRef.current) {
        clearTimeout(handoffTimerRef.current);
        handoffTimerRef.current = null;
      }
    }
  }, [open, payeeUpiId, payeeId, groupId, normalizedAmount]);

  // Render crisp Obsidian QR canvas (#09090B dark squares on white) whenever VPA or sheet state updates
  useEffect(() => {
    if (!open || !upiUri || state !== 'sheet_open') return;
    const canvas = qrCanvasRef.current;
    if (!canvas) return;

    let active = true;
    QRCode.toCanvas(canvas, upiUri, {
      width: 208,
      margin: 2,
      color: { dark: '#09090B', light: '#FFFFFF' },
      errorCorrectionLevel: 'M',
    })
      .then(() => {
        if (active) setQrError(false);
      })
      .catch(() => {
        if (active) setQrError(true);
      });

    return () => {
      active = false;
    };
  }, [open, upiUri, showQrCard, state, editingVpa]);

  // Return detection from external UPI app via visibilitychange
  useEffect(() => {
    if (!open) return;

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && hasHandoffRef.current) {
        hasHandoffRef.current = false;
        setState('confirming');
        haptic('light');
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [open]);

  const handleLaunchUpi = () => {
    if (!upiUri) return;
    hasHandoffRef.current = true;
    haptic('medium');
    setState('handoff');

    window.location.href = upiUri;

    if (handoffTimerRef.current) {
      clearTimeout(handoffTimerRef.current);
    }
    handoffTimerRef.current = setTimeout(() => {
      if (hasHandoffRef.current) {
        setState('confirming');
      }
    }, 2500);
  };

  const handleCopyUpiId = () => {
    if (!trimmedVpa) return;
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(trimmedVpa);
      setCopiedUpi(true);
      haptic('light');
      setTimeout(() => setCopiedUpi(false), 2000);
    }
  };

  const handleRecordSettlement = async (userClaimedSuccess: boolean) => {
    if (isSubmitting) return;
    if (!userClaimedSuccess) {
      setResultStatus('error');
      setResultTitle("Payment didn't go through");
      setResultSubtitle(
        'No money was moved. You can retry with UPI or record a manual payment later.',
      );
      setState('result');
      haptic('error');
      return;
    }

    setIsSubmitting(true);
    haptic('light');

    try {
      if (settlementId) {
        setRecordedStatusLabel('Syncing confirmation...');
        setResultStatus('success');
        setResultTitle('Payment sent');
        setResultSubtitle(`Notifying ${payeeName} to confirm receipt.`);
        setState('result');
        haptic('success');

        await settlementApi.confirm(settlementId);
        setRecordedStatusLabel('Pending confirmation');
        setResultSubtitle(`Waiting for ${payeeName} to confirm receipt.`);
        triggerDataRefresh({ type: 'settlement' });
        void invalidateAppQueries();
        showToast(
          `Payment marked sent — awaiting ${payeeName}'s confirmation.`,
          'success',
        );
        if (onSettledSuccess) void onSettledSuccess();
      } else if (payeeId) {
        // Optimistic GPay-style instant confirmation screen; rolls back cleanly if backend rejects
        setRecordedStatusLabel('Syncing ledger...');
        setResultStatus('success');
        setResultTitle('Payment sent');
        setResultSubtitle(`Recording ${formatINR(normalizedAmount)} to ${payeeName}...`);
        setState('result');
        haptic('success');

        const res = await settlementApi.create(
          {
            payeeId,
            amount: normalizedAmount,
            ...(groupId ? { groupId } : {}),
            currency,
            notes: groupName ? `Owino settlement (${groupName})` : 'Owino UPI settlement',
          },
          {
            headers: { 'Idempotency-Key': idempotencyKeyRef.current },
          },
        );

        const serverStatus = res?.data?.data?.status;
        const isConfirmed = serverStatus === 'CONFIRMED';

        setRecordedStatusLabel(isConfirmed ? 'Confirmed' : 'Pending confirmation');
        setResultTitle(isConfirmed ? 'Payment settled' : 'Payment recorded');
        setResultSubtitle(
          isConfirmed
            ? 'Balances updated across your ledger.'
            : `Waiting for ${payeeName} to confirm receipt.`,
        );
        triggerDataRefresh({ type: 'settlement' });
        void invalidateAppQueries();
        showToast(
          isConfirmed
            ? `Settled ${formatINR(normalizedAmount)} with ${payeeName}`
            : `Settlement recorded — awaiting ${payeeName}'s confirmation`,
          'success',
        );
        if (onSettledSuccess) void onSettledSuccess();
      } else {
        setRecordedStatusLabel('Recorded');
        setResultStatus('success');
        setResultTitle('Payment sent');
        setResultSubtitle('Settlement recorded successfully.');
        setState('result');
        haptic('success');
        if (onSettledSuccess) void onSettledSuccess();
        triggerDataRefresh({ type: 'settlement' });
        void invalidateAppQueries();
        showToast(`Payment of ${formatINR(normalizedAmount)} recorded`, 'success');
      }
    } catch (err: any) {
      const errorMsg =
        err?.response?.data?.error ||
        'Please check your connection and retry.';
      showToast(errorMsg, 'error');
      setResultStatus('error');
      setResultTitle('Could not record settlement');
      setResultSubtitle(errorMsg);
      setState('result');
      haptic('error');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!open) return null;

  if (state === 'result') {
    const receiptRows = [
      {
        label: 'Date',
        value: new Date().toLocaleDateString('en-IN', {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        }),
      },
      { label: 'Method', value: hasValidUpi ? 'Instant UPI' : 'Manual Transfer' },
      ...(hasValidUpi ? [{ label: 'UPI ID', value: trimmedVpa }] : []),
      { label: 'Group', value: groupName || 'Bilateral Debt' },
      {
        label: 'Status',
        value: resultStatus === 'success' ? recordedStatusLabel : 'Unconfirmed',
      },
    ];

    return (
      <ResultSheet
        open={open}
        onClose={onClose}
        status={resultStatus}
        title={resultTitle}
        subtitle={resultSubtitle}
        amount={normalizedAmount}
        payeeName={payeeName}
        triggerConfetti={resultStatus === 'success'}
        receiptRows={receiptRows}
        primaryAction={{
          label: resultStatus === 'success' ? 'Done' : 'Try Again',
          onClick: () => {
            if (resultStatus === 'success') {
              onClose();
            } else {
              setState('sheet_open');
            }
          },
        }}
        secondaryAction={
          resultStatus === 'success'
            ? {
                label: 'Share Receipt',
                onClick: () => {
                  const receiptText = `Paid ${formatINR(normalizedAmount)} to ${payeeName} via Owino`;
                  if (typeof navigator !== 'undefined' && navigator.share) {
                    navigator
                      .share({
                        title: 'Owino Settlement Receipt',
                        text: receiptText,
                      })
                      .catch(() => {});
                  } else if (typeof navigator !== 'undefined' && navigator.clipboard) {
                    navigator.clipboard.writeText(receiptText);
                    showToast('Receipt summary copied!', 'success');
                  }
                },
              }
            : {
                label: hasValidUpi ? 'Pay with QR Code' : 'Enter UPI ID',
                onClick: () => {
                  if (hasValidUpi) {
                    setShowQrCard(true);
                  } else {
                    setEditingVpa(true);
                  }
                  setState('sheet_open');
                },
              }
        }
      />
    );
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      dragHandle={true}
      snapPoint="auto"
      maxWidth={720}
    >
      <div className="flex flex-col gap-4 pb-2 select-none">
        {state === 'confirming' ? (
          <div className="p-4 sm:p-5 rounded-xl bg-[#141418] border border-white/[0.09] text-center">
            <h3 className="text-base font-semibold text-[#F5F5F7] mb-1">
              Did your UPI payment go through?
            </h3>
            <p className="text-xs text-[#A1A1AA] mb-4">
              Confirm your transfer of{' '}
              <span className="font-semibold text-[#F5F5F7] tabular-nums">
                {formatINR(normalizedAmount)}
              </span>{' '}
              to {payeeName} so we can update your balance.
            </p>

            <div className="flex flex-col gap-2.5 max-w-sm mx-auto">
              <Button
                variant="primary"
                size="lg"
                loading={isSubmitting}
                onClick={() => handleRecordSettlement(true)}
                className="w-full rounded-full"
              >
                {isSubmitting ? 'Recording…' : 'Yes, I paid'}
              </Button>
              <Button
                variant="secondary"
                size="md"
                disabled={isSubmitting}
                onClick={() => setState('sheet_open')}
                className="w-full"
              >
                Not yet · Back to UPI options
              </Button>
              <Button
                variant="ghost"
                size="sm"
                disabled={isSubmitting}
                onClick={() => handleRecordSettlement(false)}
                className="w-full text-[#FB7185] hover:text-[#FB7185] hover:bg-[#FB7185]/10"
              >
                It failed
              </Button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center p-1 sm:p-2">
            {/* Left Column: Title, Amount, VPA input/bar, Actions */}
            <div className="md:col-span-7 space-y-4">
              <div className="space-y-1">
                <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#71717A] block">
                  {groupName ? `${groupName} · Settlement` : 'Settle Debt'}
                </span>
                <h2 className="text-xl sm:text-2xl font-bold tracking-[-0.02em] text-[#F5F5F7]">
                  Settle with {payeeName}
                </h2>
                <div className="pt-1">
                  <span className="text-3xl sm:text-4xl font-extrabold text-[#F5F5F7] tabular-nums tracking-tight">
                    {formatINR(normalizedAmount)}
                  </span>
                </div>
              </div>

              {state === 'handoff' && (
                <div className="p-3 rounded-xl bg-[#10B981]/10 border border-[#10B981]/30 text-[#34D399] text-xs font-medium text-center flex items-center justify-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-[#34D399] animate-pulse" />
                  <span>Opening your UPI app…</span>
                </div>
              )}

              {/* Recipient UPI VPA entry or verification */}
              <div className="space-y-2">
                {editingVpa || !hasValidUpi ? (
                  <div className="p-3.5 rounded-xl bg-[#141418] border border-white/[0.09] space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="owino-payee-vpa"
                        className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#A1A1AA]"
                      >
                        {payeeName}&apos;s UPI ID (VPA)
                      </label>
                      {hasValidUpi && (
                        <button
                          type="button"
                          onClick={() => setEditingVpa(false)}
                          className="text-[11px] font-semibold text-[#34D399] hover:text-[#6EE7B7] cursor-pointer"
                        >
                          Done
                        </button>
                      )}
                    </div>
                    <Input
                      id="owino-payee-vpa"
                      value={vpaInput}
                      onChange={(e) => setVpaInput(e.target.value)}
                      placeholder="e.g. friend@okhdfcbank"
                      autoComplete="off"
                      spellCheck={false}
                      error={showVpaValidationHint}
                      className="font-mono text-base sm:text-sm"
                    />
                    {showVpaValidationHint ? (
                      <p className="text-[11px] text-[#FB7185] flex items-center gap-1">
                        <AlertCircle className="h-3 w-3 shrink-0" />
                        <span>Enter a valid UPI ID containing @ (e.g. name@okaxis)</span>
                      </p>
                    ) : (
                      <p className="text-[11px] text-[#71717A] leading-relaxed">
                        {hasValidUpi
                          ? 'Live UPI QR and app payment link ready.'
                          : `Enter ${payeeName}'s UPI ID to generate a scannable QR code, or record a manual payment below.`}
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="p-3 rounded-xl bg-[#141418] border border-white/[0.09] flex items-center justify-between gap-2">
                    <div className="overflow-hidden min-w-0">
                      <span className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[#71717A] block">
                        Recipient UPI ID
                      </span>
                      <span className="text-xs font-mono font-semibold text-[#F5F5F7] truncate block">
                        {trimmedVpa}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setEditingVpa(true)}
                        aria-label="Edit UPI ID"
                        className="px-2 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] text-xs font-medium text-[#A1A1AA] hover:text-[#F5F5F7] flex items-center gap-1 transition-colors cursor-pointer"
                      >
                        <Pencil className="w-3 h-3" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleCopyUpiId}
                        className="px-2.5 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.11] active:scale-95 text-xs font-semibold text-[#F5F5F7] flex items-center gap-1.5 transition-all cursor-pointer"
                      >
                        {copiedUpi ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-[#34D399]" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5 text-[#A1A1AA]" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              {hasValidUpi ? (
                <div className="flex flex-col gap-2 pt-0.5">
                  <Button
                    variant="primary"
                    size="lg"
                    onClick={handleLaunchUpi}
                    className="w-full rounded-full md:hidden"
                  >
                    <Smartphone className="w-4 h-4 shrink-0" />
                    <span>Pay with UPI app</span>
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                  </Button>

                  <Button
                    variant="secondary"
                    size="md"
                    onClick={() => setShowQrCard((prev) => !prev)}
                    className="w-full md:hidden"
                  >
                    <QrCode className="w-4 h-4 shrink-0" />
                    <span>{showQrCard ? 'Hide QR code' : 'Show QR code'}</span>
                  </Button>

                  <Button
                    variant="primary"
                    size="lg"
                    loading={isSubmitting}
                    onClick={() => handleRecordSettlement(true)}
                    className="w-full rounded-full hidden md:inline-flex"
                  >
                    <span>
                      {settlementId ? "I've Paid (Done)" : "I've Paid (Record settlement)"}
                    </span>
                  </Button>

                  <Button
                    variant="outline"
                    size="md"
                    loading={isSubmitting}
                    onClick={() => handleRecordSettlement(true)}
                    className="w-full md:hidden"
                  >
                    <span>
                      {settlementId ? "I've Paid (Done)" : "I've Paid (Record settlement)"}
                    </span>
                  </Button>
                </div>
              ) : (
                <div className="space-y-2.5 pt-0.5">
                  <Button
                    variant="primary"
                    size="lg"
                    loading={isSubmitting}
                    onClick={() => handleRecordSettlement(true)}
                    className="w-full rounded-full"
                  >
                    <span>
                      {settlementId ? "I've Paid (Done)" : 'Record manual payment'}
                    </span>
                  </Button>
                </div>
              )}
            </div>

            {/* Right Column: Pure #09090B QR Canvas on White Card */}
            {hasValidUpi && (
              <div
                className={`md:col-span-5 flex-col items-center justify-center p-4 rounded-xl bg-white text-[#09090B] shadow-xl ${
                  showQrCard ? 'flex' : 'hidden md:flex'
                }`}
              >
                {qrError ? (
                  <div className="w-52 h-52 flex items-center justify-center text-xs text-[#FB7185] text-center px-3">
                    Could not render UPI QR code. Check the VPA format and try again.
                  </div>
                ) : (
                  <canvas
                    ref={qrCanvasRef}
                    aria-label={`UPI Payment QR for ${payeeName}`}
                    className="w-52 h-52 rounded-xl block mb-2"
                  />
                )}
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#09090B]">
                  <ShieldCheck className="w-4 h-4 text-[#10B981] shrink-0" />
                  <span>Scan with any UPI app</span>
                </div>
              </div>
            )}

            {/* Non-custodial Disclaimer */}
            <div className="col-span-1 md:col-span-12 pt-3 border-t border-white/[0.08] text-center">
              <p className="text-[11px] text-[#71717A] leading-relaxed">
                Non-custodial peer-to-peer settlement. Owino does not hold funds or intermediate banking rails. Payments execute directly within your UPI app.
              </p>
            </div>
          </div>
        )}
      </div>
    </Sheet>
  );
}
