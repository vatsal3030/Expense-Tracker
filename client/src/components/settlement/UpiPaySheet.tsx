'use client';

import React, { useState, useEffect, useRef } from 'react';
import Sheet from '@/components/ui/Sheet';
import ResultSheet from '@/components/feedback/ResultSheet';
import { ResultStatus } from '@/components/feedback/ResultMark';
import { haptic } from '@/components/feedback/haptic';
import { showToast } from '@/components/feedback/Toast';
import { formatINR } from '@/lib/utils';
import { settlementApi } from '@/lib/api';
import { triggerDataRefresh } from '@/lib/events';
import QRCode from 'qrcode';
import { Button, CircularProgress } from '@mui/material';
import { Smartphone, QrCode, Copy, Check, ExternalLink, ShieldCheck } from 'lucide-react';

export type PayFlowState =
  | 'idle'
  | 'sheet_open'
  | 'handoff'
  | 'confirming'
  | 'result';

interface UpiPaySheetProps {
  open: boolean;
  onClose: () => void;
  payeeName: string;
  payeeId?: string;
  payeeUpiId?: string;
  amount: number;
  groupName?: string;
  groupId?: string;
  currency?: string;
  onSettledSuccess?: () => void;
  isLastDebt?: boolean;
}

export default function UpiPaySheet({
  open,
  onClose,
  payeeName,
  payeeId,
  payeeUpiId = 'fairshare.payee@okhdfcbank',
  amount,
  groupName,
  groupId,
  currency = 'INR',
  onSettledSuccess,
  isLastDebt = false,
}: UpiPaySheetProps) {
  const [state, setState] = useState<PayFlowState>('idle');
  const [resultStatus, setResultStatus] = useState<ResultStatus>('success');
  const [resultTitle, setResultTitle] = useState('Payment sent');
  const [resultSubtitle, setResultSubtitle] = useState('');
  const [showQrCard, setShowQrCard] = useState(false);
  const [qrCodeDataUrl, setQrCodeDataUrl] = useState('');
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const hasHandoffRef = useRef(false);

  // Check if receiver has a valid UPI ID (not placeholder)
  const hasRealUpi = Boolean(
    payeeUpiId &&
    payeeUpiId !== 'fairshare.payee@okhdfcbank' &&
    payeeUpiId.includes('@')
  );

  // Standard UPI deep link payload
  const upiUri = hasRealUpi
    ? `upi://pay?pa=${encodeURIComponent(payeeUpiId)}&pn=${encodeURIComponent(
        payeeName
      )}&am=${amount.toFixed(2)}&cu=${currency}&tn=${encodeURIComponent('Owino settlement')}`
    : '';

  // Generate QR code data URL
  useEffect(() => {
    if (open && upiUri) {
      QRCode.toDataURL(upiUri, {
        width: 320,
        margin: 2,
        color: { dark: '#0F172A', light: '#FFFFFF' },
        errorCorrectionLevel: 'M',
      })
        .then((url) => setQrCodeDataUrl(url))
        .catch(() => {});
      setState('sheet_open');
      setShowQrCard(false);
      hasHandoffRef.current = false;
    } else {
      setState('idle');
    }
  }, [open, upiUri]);

  // Return detection from external UPI app via visibilitychange
  useEffect(() => {
    if (!open) return;

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && hasHandoffRef.current) {
        hasHandoffRef.current = false;
        // User returned to browser from UPI app! Show confirmation panel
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
    hasHandoffRef.current = true;
    haptic('medium');
    setState('handoff');

    // Trigger native UPI intent
    window.location.href = upiUri;

    // Fallback: If visibility doesn't change after 2.5s, offer manual confirm
    setTimeout(() => {
      if (hasHandoffRef.current) {
        setState('confirming');
      }
    }, 2500);
  };

  const handleCopyUpiId = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(payeeUpiId);
      setCopiedUpi(true);
      haptic('light');
      setTimeout(() => setCopiedUpi(false), 2000);
    }
  };

  const handleRecordSettlement = async (userClaimedSuccess: boolean) => {
    if (!userClaimedSuccess) {
      // User tapped "It failed"
      setResultStatus('error');
      setResultTitle("Payment didn't go through");
      setResultSubtitle('No money was moved. You can try again or select another payment method.');
      setState('result');
      haptic('error');
      return;
    }

    setIsSubmitting(true);
    haptic('light');

    try {
      if (payeeId) {
        const idempotencyKey = `settle_${groupId || 'p2p'}_${payeeId}_${Date.now()}`;
        await settlementApi.create(
          {
            payeeId,
            amount,
            groupId,
            notes: 'Owino settlement',
          },
          {
            headers: { 'idempotency-key': idempotencyKey },
          }
        );
      }

      setIsSubmitting(false);
      triggerDataRefresh();
      if (onSettledSuccess) onSettledSuccess();

      setResultStatus('success');
      setResultTitle('Payment sent');
      setResultSubtitle('Settlement recorded successfully.');
      setState('result');
      haptic('success');
    } catch (err: any) {
      setIsSubmitting(false);
      setResultStatus('error');
      setResultTitle('Could not record settlement');
      setResultSubtitle(err?.response?.data?.error || 'Please check your connection and retry.');
      setState('result');
      haptic('error');
    }
  };

  if (!open) return null;

  // If in Result State, display the ResultSheet choreography
  if (state === 'result') {
    return (
      <ResultSheet
        open={open}
        onClose={onClose}
        status={resultStatus}
        title={resultTitle}
        subtitle={resultSubtitle}
        amount={amount}
        payeeName={payeeName}
        triggerConfetti={resultStatus === 'success' && isLastDebt}
        receiptRows={[
          { label: 'Date', value: new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) },
          { label: 'Method', value: 'Instant UPI' },
          { label: 'Group', value: groupName || 'Bilateral Debt' },
          { label: 'Status', value: resultStatus === 'success' ? 'Confirmed' : 'Unconfirmed' },
        ]}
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
                  if (navigator.share) {
                    navigator.share({
                      title: 'Owino Settlement Receipt',
                      text: `Paid ₹${amount.toLocaleString('en-IN')} to ${payeeName} via Owino UPI`,
                    }).catch(() => {});
                  } else {
                    showToast({ message: 'Receipt summary copied!', severity: 'success' });
                  }
                },
              }
            : {
                label: 'Pay with QR Code',
                onClick: () => {
                  setShowQrCard(true);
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
        {/* 6A.1 Handoff / Return Confirming State */}
        {state === 'confirming' ? (
          <div className="p-4 rounded-2xl bg-white/[0.04] border border-white/10 text-center animate-fade-up">
            <h3 className="text-base font-bold text-slate-100 mb-1">
              Did your UPI payment go through?
            </h3>
            <p className="text-xs text-slate-400 mb-4">
              Confirm your transfer so we can update the debt balance.
            </p>

            <div className="flex flex-col gap-2 max-w-sm mx-auto">
              <Button
                fullWidth
                variant="contained"
                disabled={isSubmitting}
                onClick={() => handleRecordSettlement(true)}
                sx={{
                  py: 1.25,
                  borderRadius: 2,
                  bgcolor: '#10B981',
                  color: '#FFFFFF',
                  fontWeight: 750,
                  fontSize: '0.875rem',
                  textTransform: 'none',
                  '&:hover': { bgcolor: '#059669' },
                }}
              >
                {isSubmitting ? <CircularProgress size={20} color="inherit" /> : 'Yes, I paid'}
              </Button>
              <Button
                fullWidth
                variant="outlined"
                disabled={isSubmitting}
                onClick={() => setState('sheet_open')}
                sx={{
                  py: 1,
                  borderRadius: 2,
                  borderColor: 'rgba(255,255,255,0.14)',
                  color: 'text.primary',
                  fontWeight: 600,
                  fontSize: '0.85rem',
                  textTransform: 'none',
                }}
              >
                Not yet • Open UPI again
              </Button>
              <Button
                fullWidth
                variant="text"
                disabled={isSubmitting}
                onClick={() => handleRecordSettlement(false)}
                sx={{
                  py: 0.75,
                  color: '#F43F5E',
                  fontWeight: 600,
                  fontSize: '0.8rem',
                  textTransform: 'none',
                }}
              >
                It failed
              </Button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center p-2">
            {/* Left Column (55% on desktop): Title, Amount, Actions */}
            <div className="md:col-span-7 space-y-3">
              <div className="space-y-1">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400 block">
                  {groupName ? `${groupName} • Settlement` : 'Settle Debt'}
                </span>
                <h2 className="text-xl sm:text-2xl font-bold text-white">
                  Settle with {payeeName}
                </h2>
                <div className="pt-1">
                  <span className="text-3xl sm:text-4xl font-extrabold text-emerald-400 num tracking-tight">
                    {formatINR(amount)}
                  </span>
                </div>
              </div>

              {/* Handoff Message if opening app */}
              {state === 'handoff' && (
                <div className="p-3 rounded-xl bg-emerald-950/60 border border-emerald-500/30 text-emerald-300 text-xs font-semibold text-center flex items-center justify-center gap-2 animate-fade-up">
                  <CircularProgress size={14} color="inherit" />
                  <span>Opening your UPI app…</span>
                </div>
              )}

              {hasRealUpi ? (
                <>
                  {/* Action Buttons */}
                  <div className="flex flex-col gap-2 pt-1">
                    <Button
                      fullWidth
                      variant="contained"
                      onClick={handleLaunchUpi}
                      startIcon={<Smartphone className="w-4 h-4" />}
                      endIcon={<ExternalLink className="w-4 h-4" />}
                      className="md:hidden"
                      sx={{
                        py: 1.25,
                        borderRadius: 2,
                        bgcolor: '#10B981',
                        color: '#FFFFFF',
                        fontWeight: 750,
                        fontSize: '0.9rem',
                        textTransform: 'none',
                        boxShadow: '0 4px 14px rgba(16, 185, 129, 0.35)',
                        '&:hover': { bgcolor: '#059669' },
                      }}
                    >
                      Pay with UPI app
                    </Button>

                    <Button
                      fullWidth
                      variant="outlined"
                      onClick={() => setShowQrCard(!showQrCard)}
                      startIcon={<QrCode className="w-4 h-4" />}
                      className="md:hidden"
                      sx={{
                        py: 1,
                        borderRadius: 2,
                        borderColor: 'rgba(255,255,255,0.14)',
                        color: 'text.primary',
                        fontWeight: 650,
                        fontSize: '0.85rem',
                        textTransform: 'none',
                        bgcolor: 'rgba(255,255,255,0.03)',
                      }}
                    >
                      {showQrCard ? 'Hide QR Code' : 'Show QR code'}
                    </Button>

                    <Button
                      fullWidth
                      variant="outlined"
                      onClick={() => handleRecordSettlement(true)}
                      sx={{
                        py: 1.1,
                        borderRadius: 2,
                        borderColor: 'rgba(255,255,255,0.18)',
                        color: '#FFFFFF',
                        fontWeight: 700,
                        fontSize: '0.85rem',
                        textTransform: 'none',
                        bgcolor: 'rgba(255,255,255,0.04)',
                        '&:hover': { bgcolor: 'rgba(255,255,255,0.08)' },
                      }}
                    >
                      I&apos;ve paid (Record settlement)
                    </Button>
                  </div>

                  {/* UPI ID Copy Bar */}
                  <div className="p-3 rounded-xl bg-white/[0.04] border border-white/8 flex items-center justify-between gap-2">
                    <div className="overflow-hidden min-w-0">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                        UPI ID (VPA)
                      </span>
                      <span className="text-xs font-mono font-semibold text-slate-200 truncate block">
                        {payeeUpiId}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={handleCopyUpiId}
                      className="px-2.5 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.1] active:scale-95 text-xs font-semibold text-slate-200 flex items-center gap-1.5 transition-all shrink-0"
                    >
                      {copiedUpi ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5 text-slate-400" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  </div>
                </>
              ) : (
                <div className="space-y-3 pt-1">
                  <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-300 text-xs font-medium">
                    {payeeName} hasn&apos;t added a UPI ID yet. You can transfer directly and record payment here.
                  </div>
                  <Button
                    fullWidth
                    variant="contained"
                    onClick={() => handleRecordSettlement(true)}
                    sx={{
                      py: 1.25,
                      borderRadius: 2,
                      bgcolor: '#10B981',
                      color: '#FFFFFF',
                      fontWeight: 750,
                      fontSize: '0.875rem',
                      textTransform: 'none',
                      '&:hover': { bgcolor: '#059669' },
                    }}
                  >
                    Record payment manually
                  </Button>
                </div>
              )}
            </div>

            {/* Right Column (45% on desktop): Clean 240px QR on White Card */}
            {hasRealUpi && qrCodeDataUrl && (
              <div className={`md:col-span-5 flex-col items-center justify-center p-4 rounded-2xl bg-white text-slate-900 shadow-xl ${showQrCard ? 'flex' : 'hidden md:flex'}`}>
                <img
                  src={qrCodeDataUrl}
                  alt="UPI Payment QR"
                  className="w-52 h-52 rounded-xl block mb-2"
                />
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  <span>Scan with any UPI app</span>
                </div>
              </div>
            )}

            {/* Non-custodial Disclaimer (Ticket OW-106) */}
            <div className="col-span-1 md:col-span-12 pt-2 border-t border-white/[0.06] text-center">
              <p className="text-[10px] text-[#7A859C]">
                Non-custodial peer-to-peer settlement. Owino does not hold funds or intermediate banking rails. Payments execute directly within your banking app.
              </p>
            </div>
          </div>
        )}
      </div>
    </Sheet>
  );
}

