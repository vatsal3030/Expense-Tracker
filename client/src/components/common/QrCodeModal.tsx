'use client';

import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  Check,
  Copy,
  Download,
  Loader2,
  MessageCircle,
  QrCode,
  Share2,
} from 'lucide-react';
import Sheet from '@/components/ui/Sheet';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { showToast } from '@/components/feedback/Toast';

export interface QrCodeModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  value: string;
  badgeText?: string;
  downloadFileName?: string;
}

export default function QrCodeModal({
  open,
  onClose,
  title,
  subtitle = 'Scan using any camera or Owino app to connect instantly.',
  value,
  badgeText = 'Instant QR Code',
  downloadFileName = 'fairshare_qr.png',
}: QrCodeModalProps) {
  const [copied, setCopied] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [generating, setGenerating] = useState(true);

  useEffect(() => {
    if (!open || !value) return;

    let active = true;
    setGenerating(true);

    QRCode.toDataURL(value, {
      width: 520,
      margin: 2,
      color: {
        dark: '#09090B',
        light: '#FFFFFF',
      },
      errorCorrectionLevel: 'H',
    })
      .then((url) => {
        if (active) {
          setQrDataUrl(url);
          setGenerating(false);
        }
      })
      .catch((err) => {
        console.error('Failed to generate local QR code:', err);
        if (active) {
          setQrDataUrl('');
          setGenerating(false);
        }
      });

    return () => {
      active = false;
    };
  }, [open, value]);

  const handleCopy = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard && value) {
      navigator.clipboard.writeText(value);
      setCopied(true);
      showToast('Link copied to clipboard.', 'success');
      setTimeout(() => setCopied(false), 2200);
    }
  };

  const handleNativeShare = async () => {
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title,
          text: `${title}: ${value}`,
          url: value,
        });
        return;
      } catch (err: unknown) {
        if ((err as { name?: string })?.name === 'AbortError') return;
      }
    }
    handleCopy();
  };

  const handleWhatsAppShare = () => {
    const text = `Hey! Connect with me on Owino so we can easily split bills and track shared expenses: ${value}`;
    window.open(
      `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`,
      '_blank',
      'noopener,noreferrer',
    );
  };

  const handleDownload = () => {
    if (!qrDataUrl) return;
    try {
      const anchor = document.createElement('a');
      anchor.href = qrDataUrl;
      anchor.download = downloadFileName.endsWith('.png')
        ? downloadFileName
        : `${downloadFileName}.png`;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      showToast('QR code saved.', 'success');
    } catch {
      showToast('Failed to download QR image.', 'error');
    }
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      maxWidth={580}
      title={
        <div className="flex items-center gap-2 min-w-0">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#10B981]/15 border border-[#10B981]/30 text-[#34D399]">
            <QrCode className="h-3.5 w-3.5" />
          </span>
          <Badge variant="emerald">{badgeText}</Badge>
        </div>
      }
    >
      <div className="flex flex-col sm:flex-row items-center sm:items-stretch gap-5 pb-1">
        {/* Left: Crisp #09090B QR on Pure White Frame */}
        <div className="shrink-0 flex flex-col items-center justify-center">
          <div className="h-48 w-48 sm:h-44 sm:w-44 rounded-2xl bg-white p-3 border border-white/15 shadow-[0_14px_34px_rgba(0,0,0,0.55)] flex items-center justify-center">
            {generating ? (
              <div className="flex flex-col items-center gap-2 text-[#71717A]">
                <Loader2 className="h-6 w-6 animate-spin text-[#09090B]" />
                <span className="text-[11px] font-medium text-[#52525B]">
                  Generating QR…
                </span>
              </div>
            ) : qrDataUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={qrDataUrl}
                alt={`${title} QR Code`}
                className="h-full w-full block rounded-lg"
              />
            ) : (
              <span className="text-xs font-medium text-[#E11D48] text-center px-2">
                Failed to generate QR.
              </span>
            )}
          </div>
        </div>

        {/* Right: Metadata, Copyable Link Bar & Actions */}
        <div className="flex-1 min-w-0 w-full flex flex-col justify-between gap-4 text-center sm:text-left">
          <div className="space-y-1.5">
            <h3 className="text-base sm:text-lg font-bold tracking-[-0.02em] text-[#F5F5F7]">
              {title}
            </h3>
            {subtitle ? (
              <p className="text-xs text-[#A1A1AA] leading-relaxed">
                {subtitle}
              </p>
            ) : null}
          </div>

          <div className="space-y-3">
            <div className="w-full rounded-xl bg-[#141418] border border-white/[0.09] px-3 py-2 flex items-center justify-between gap-2">
              <span className="text-xs font-mono text-[#A1A1AA] truncate">
                {value}
              </span>
              <Button
                type="button"
                variant={copied ? 'emerald-outline' : 'subtle'}
                size="xs"
                onClick={handleCopy}
                aria-label="Copy link"
                className="shrink-0"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-[#34D399]" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </Button>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={handleNativeShare}
              >
                <Share2 className="h-3.5 w-3.5 shrink-0" />
                <span>Share</span>
              </Button>
              <Button
                type="button"
                variant="emerald-outline"
                size="sm"
                onClick={handleWhatsAppShare}
                aria-label="Share on WhatsApp"
              >
                <MessageCircle className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden xs:inline sm:inline">WhatsApp</span>
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={handleDownload}
                disabled={!qrDataUrl || generating}
              >
                <Download className="h-3.5 w-3.5 shrink-0" />
                <span>Save</span>
              </Button>
            </div>
          </div>
        </div>
      </div>
    </Sheet>
  );
}
