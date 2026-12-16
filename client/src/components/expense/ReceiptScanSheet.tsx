'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  FileWarning,
  RotateCcw,
  ScanLine,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import Sheet from '@/components/ui/Sheet';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { haptic } from '@/components/feedback/haptic';
import { prepareReceiptImage } from '@/lib/receiptImage';
import { receiptApi } from '@/lib/api';
import { formatINR, cn } from '@/lib/utils';

export interface ScannedReceiptLineItem {
  name: string;
  quantity: number;
  unitPrice: number | null;
  totalPrice: number;
  confidence: 'HIGH' | 'MEDIUM' | 'LOW';
}

export interface ScannedReceiptData {
  isReceipt: boolean;
  overallConfidence: 'HIGH' | 'MEDIUM' | 'LOW';
  merchantName: string | null;
  date: string | null;
  currency: string;
  category: string;
  subtotal: number | null;
  taxTotal: number | null;
  tipOrServiceCharge: number | null;
  discount: number | null;
  grandTotal: number;
  lineItems: ScannedReceiptLineItem[];
  taxPercent: number;
  tipPercent: number;
  mathVerified: boolean;
  verifiedAt: string;
}

type ScanState =
  | { kind: 'idle' }
  | { kind: 'scanning'; previewUrl: string }
  | { kind: 'verified'; previewUrl: string; data: ScannedReceiptData }
  | { kind: 'denied'; previewUrl?: string; title: string; reasons: string[]; tips: string[] }
  | { kind: 'unconfigured'; message: string };

interface ReceiptScanSheetProps {
  open: boolean;
  onClose: () => void;
  onApply: (receipt: ScannedReceiptData) => void;
}

const DEFAULT_TIPS = [
  'Place the bill flat in bright, even light.',
  'Frame the merchant header, every item line, tax lines, and final total.',
  'Avoid tilted angles, shadows, glare, or cropped corners.',
];

export default function ReceiptScanSheet({
  open,
  onClose,
  onApply,
}: ReceiptScanSheetProps) {
  const [state, setState] = useState<ScanState>({ kind: 'idle' });
  const [dragActive, setDragActive] = useState(false);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) {
      setState({ kind: 'idle' });
      setDragActive(false);
    }
  }, [open]);

  const handleFile = async (file?: File | null) => {
    if (!file) return;
    haptic('light');

    let prepared: Awaited<ReturnType<typeof prepareReceiptImage>>;
    try {
      prepared = await prepareReceiptImage(file);
    } catch (err) {
      haptic('error');
      setState({
        kind: 'denied',
        title: 'Cannot scan this photo',
        reasons: [err instanceof Error ? err.message : 'Invalid image file.'],
        tips: DEFAULT_TIPS,
      });
      return;
    }

    setState({ kind: 'scanning', previewUrl: prepared.previewUrl });

    try {
      const res = await receiptApi.scan({
        imageBase64: prepared.base64,
        mimeType: prepared.mimeType,
      });

      const data = res.data?.data as ScannedReceiptData | undefined;
      if (!res.data?.success || !data || !data.mathVerified) {
        haptic('error');
        setState({
          kind: 'denied',
          previewUrl: prepared.previewUrl,
          title: 'Receipt could not be verified',
          reasons: ['The extracted figures did not pass verification. No fields were changed.'],
          tips: DEFAULT_TIPS,
        });
        return;
      }

      haptic('success');
      setState({ kind: 'verified', previewUrl: prepared.previewUrl, data });
    } catch (err: unknown) {
      const axiosErr = err as {
        response?: {
          status?: number;
          data?: { code?: string; error?: string; reasons?: string[]; tips?: string[] };
        };
      };
      const status = axiosErr?.response?.status;
      const payload = axiosErr?.response?.data;

      if (status === 503 || payload?.code === 'RECEIPT_SCAN_NOT_CONFIGURED') {
        setState({
          kind: 'unconfigured',
          message:
            payload?.error ||
            'Receipt scanning requires GEMINI_API_KEY in server/.env. You can still enter your expense manually.',
        });
        return;
      }

      haptic('error');
      setState({
        kind: 'denied',
        previewUrl: prepared.previewUrl,
        title:
          status === 422
            ? 'Refused to guess — receipt unclear'
            : 'Scan failed',
        reasons:
          Array.isArray(payload?.reasons) && payload.reasons.length > 0
            ? payload.reasons
            : [
                payload?.error ||
                  'Could not read this receipt reliably. Please retake a clearer photo or enter manually.',
              ],
        tips:
          Array.isArray(payload?.tips) && payload.tips.length > 0
            ? payload.tips
            : DEFAULT_TIPS,
      });
    } finally {
      if (cameraInputRef.current) cameraInputRef.current.value = '';
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const reset = () => {
    setState({ kind: 'idle' });
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Scan Receipt"
      subtitle="Zero-guess verification · refuses blurry or mismatched bills"
      maxWidth={500}
    >
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => void handleFile(e.target.files?.[0])}
      />
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => void handleFile(e.target.files?.[0])}
      />

      {state.kind === 'idle' ? (
        <div className="space-y-4">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragActive(false);
              void handleFile(e.dataTransfer.files?.[0]);
            }}
            className={cn(
              'rounded-xl border border-dashed p-6 text-center transition-colors',
              dragActive
                ? 'border-[var(--brand-primary)] bg-[var(--accent-soft)]'
                : 'border-white/[0.16] bg-[#141418]',
            )}
          >
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--accent-soft)] border border-[var(--brand-primary)]/35 text-[var(--brand-primary)]">
              <ScanLine className="h-6 w-6" />
            </div>
            <p className="text-sm font-semibold text-[#F5F5F7]">
              Snap or drop a receipt photo
            </p>
            <p className="mt-1 text-xs text-[#A1A1AA] max-w-xs mx-auto leading-relaxed">
              Extracts merchant, date, taxes, items, and total with math reconciliation. Blurry or unreadable bills are rejected instead of guessed.
            </p>

            <div className="mt-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5">
              <Button
                type="button"
                variant="primary"
                size="md"
                onClick={() => cameraInputRef.current?.click()}
                className="flex-1"
              >
                <Camera className="h-4 w-4" />
                <span>Take Photo</span>
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="md"
                onClick={() => fileInputRef.current?.click()}
                className="flex-1"
              >
                <Upload className="h-4 w-4" />
                <span>Upload Image</span>
              </Button>
            </div>
          </div>

          <div className="rounded-xl bg-[#0D0D10] border border-white/[0.08] p-3.5 space-y-1.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#F5F5F7]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#34D399]" />
              <span>Privacy &amp; Accuracy Guarantee</span>
            </div>
            <p className="text-[11px] text-[#8A8A94] leading-relaxed">
              Photos are compressed on your device, verified against printed totals, and discarded immediately after extraction — never stored on our servers.
            </p>
          </div>
        </div>
      ) : null}

      {state.kind === 'scanning' ? (
        <div className="space-y-4 text-center">
          <div className="relative mx-auto max-h-64 w-full overflow-hidden rounded-xl border border-[var(--brand-primary)]/40 bg-[#0D0D10]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={state.previewUrl}
              alt="Receipt being scanned"
              className="mx-auto max-h-64 w-auto object-contain opacity-80"
            />
            <div className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-[var(--brand-primary)] shadow-[0_0_18px_var(--brand-primary)] animate-pulse" />
          </div>
          <div>
            <p className="text-sm font-semibold text-[#F5F5F7]">
              Reading &amp; verifying receipt math…
            </p>
            <p className="mt-0.5 text-xs text-[#A1A1AA]">
              Checking clarity, line items, GST, and grand total.
            </p>
          </div>
        </div>
      ) : null}

      {state.kind === 'unconfigured' ? (
        <div className="space-y-4">
          <div className="rounded-xl bg-[#FBBF24]/10 border border-[#FBBF24]/30 p-4 space-y-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#FBBF24]">
              <FileWarning className="h-4 w-4 shrink-0" />
              <span>Receipt Scanner Setup Needed</span>
            </div>
            <p className="text-xs text-[#E4E4E7] leading-relaxed">
              {state.message}
            </p>
            <p className="text-[11px] text-[#A1A1AA] font-mono bg-[#0D0D10] border border-white/[0.08] rounded-lg px-2.5 py-2">
              GEMINI_API_KEY=your_google_ai_studio_key
            </p>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" size="md" onClick={onClose}>
              Enter Manually
            </Button>
          </div>
        </div>
      ) : null}

      {state.kind === 'denied' ? (
        <div className="space-y-4">
          <div className="rounded-xl bg-[#FB7185]/10 border border-[#FB7185]/35 p-4 space-y-2.5">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#FB7185]">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{state.title}</span>
            </div>
            <ul className="space-y-1 text-xs text-[#FDA4AF] list-disc pl-4">
              {state.reasons.map((r, i) => (
                <li key={i}>{r}</li>
              ))}
            </ul>
          </div>

          <div className="rounded-xl bg-[#141418] border border-white/[0.08] p-3.5 space-y-1.5">
            <p className="text-xs font-semibold text-[#F5F5F7]">Quick tips for an accurate scan</p>
            <ul className="space-y-1 text-[11px] text-[#A1A1AA] list-disc pl-4">
              {state.tips.map((t, i) => (
                <li key={i}>{t}</li>
              ))}
            </ul>
          </div>

          <div className="flex items-center gap-2.5">
            <Button
              type="button"
              variant="secondary"
              size="md"
              onClick={onClose}
              className="flex-1"
            >
              Enter Manually
            </Button>
            <Button
              type="button"
              variant="primary"
              size="md"
              onClick={reset}
              className="flex-1"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Retake Photo</span>
            </Button>
          </div>
        </div>
      ) : null}

      {state.kind === 'verified' ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2 rounded-xl bg-[#10B981]/12 border border-[#10B981]/35 px-3.5 py-2.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#34D399]">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>Verified — Ready to autofill</span>
            </div>
            <Badge variant="emerald">Math Verified</Badge>
          </div>

          <div className="rounded-xl bg-[#141418] border border-white/[0.09] p-3.5 space-y-2.5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#F5F5F7] truncate">
                  {state.data.merchantName || 'Scanned Receipt'}
                </p>
                <p className="text-xs text-[#A1A1AA] mt-0.5">
                  {state.data.date || 'Date not printed'} · {state.data.category}
                </p>
              </div>
              <p className="text-lg font-extrabold text-[#34D399] tabular-nums shrink-0">
                {state.data.currency === 'INR'
                  ? formatINR(state.data.grandTotal)
                  : `${state.data.currency} ${state.data.grandTotal.toFixed(2)}`}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-white/[0.08] text-[11px] tabular-nums">
              <div>
                <span className="text-[#71717A] block">Subtotal</span>
                <span className="text-[#F5F5F7] font-semibold">
                  {state.data.subtotal !== null ? state.data.subtotal.toFixed(2) : '—'}
                </span>
              </div>
              <div>
                <span className="text-[#71717A] block">
                  Tax {state.data.taxPercent > 0 ? `(${state.data.taxPercent}%)` : ''}
                </span>
                <span className="text-[#F5F5F7] font-semibold">
                  {(state.data.taxTotal ?? 0).toFixed(2)}
                </span>
              </div>
              <div>
                <span className="text-[#71717A] block">
                  Tip/Disc
                </span>
                <span className="text-[#F5F5F7] font-semibold">
                  {(state.data.tipOrServiceCharge ?? 0) > 0
                    ? `+${(state.data.tipOrServiceCharge ?? 0).toFixed(2)}`
                    : (state.data.discount ?? 0) > 0
                      ? `-${(state.data.discount ?? 0).toFixed(2)}`
                      : '0.00'}
                </span>
              </div>
            </div>

            {state.data.lineItems.length > 0 ? (
              <div className="pt-2 border-t border-white/[0.08] space-y-1 max-h-36 overflow-y-auto">
                <p className="text-[11px] font-medium text-[#A1A1AA] mb-1">
                  {state.data.lineItems.length} verified line item
                  {state.data.lineItems.length === 1 ? '' : 's'}
                </p>
                {state.data.lineItems.map((it, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="text-[#E4E4E7] truncate">
                      {it.quantity !== 1 ? `${it.quantity}× ` : ''}
                      {it.name}
                    </span>
                    <span className="text-[#A1A1AA] tabular-nums shrink-0">
                      {it.totalPrice.toFixed(2)}
                    </span>
                  </div>
                ))}
              </div>
            ) : null}
          </div>

          <div className="flex items-center gap-2.5">
            <Button
              type="button"
              variant="secondary"
              size="md"
              onClick={reset}
              className="flex-1"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Rescan</span>
            </Button>
            <Button
              type="button"
              variant="primary"
              size="md"
              onClick={() => {
                onApply(state.data);
                onClose();
              }}
              className="flex-1"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>Use Receipt Values</span>
            </Button>
          </div>
        </div>
      ) : null}
    </Sheet>
  );
}
