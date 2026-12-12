'use client';

import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, Download, MessageCircle, Share2 } from 'lucide-react';
import Sheet from '@/components/ui/Sheet';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { showToast } from '@/components/feedback/Toast';

export interface GroupQrSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  value: string;
  downloadFileName?: string;
}

export function GroupQrSheet({
  open,
  onClose,
  title,
  subtitle = 'Scan with any camera to open the group invite link.',
  value,
  downloadFileName = 'owino-group-qr.png',
}: GroupQrSheetProps) {
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open || !value) return;
    let active = true;
    QRCode.toDataURL(value, {
      width: 480,
      margin: 2,
      color: { dark: '#060608', light: '#FFFFFF' },
      errorCorrectionLevel: 'H',
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });

    return () => {
      active = false;
    };
  }, [open, value]);

  const handleCopy = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(value);
      setCopied(true);
      showToast('Invite link copied', 'success');
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleShare = async () => {
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title,
          text: `Join ${title} on Owino`,
          url: value,
        });
        return;
      } catch (err: unknown) {
        if ((err as { name?: string })?.name === 'AbortError') return;
      }
    }
    handleCopy();
  };

  const handleWhatsApp = () => {
    const text = `Join "${title}" on Owino to split expenses: ${value}`;
    window.open(
      `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`,
      '_blank',
    );
  };

  const handleDownload = () => {
    if (!qrDataUrl) return;
    const anchor = document.createElement('a');
    anchor.href = qrDataUrl;
    anchor.download = downloadFileName.endsWith('.png')
      ? downloadFileName
      : `${downloadFileName}.png`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    showToast('QR code saved', 'success');
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={title}
      subtitle={subtitle}
      maxWidth={480}
    >
      <div className="flex flex-col items-center gap-4 pb-1">
        <Badge variant="emerald">Instant Group Invite</Badge>

        <div className="rounded-2xl bg-white p-3.5 shadow-[0_12px_32px_rgba(0,0,0,0.45)]">
          {qrDataUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={qrDataUrl}
              alt={`${title} invite QR code`}
              className="w-48 h-48 sm:w-52 sm:h-52 rounded-lg block"
            />
          ) : (
            <div className="w-48 h-48 sm:w-52 sm:h-52 rounded-lg bg-black/5 flex items-center justify-center text-xs text-black/60">
              Generating QR…
            </div>
          )}
        </div>

        <div className="w-full rounded-xl bg-[#141418] border border-white/[0.09] px-3 py-2 flex items-center justify-between gap-2">
          <span className="text-xs font-mono text-[#A1A1AA] truncate">
            {value}
          </span>
          <Button
            type="button"
            variant="subtle"
            size="xs"
            onClick={handleCopy}
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-[#34D399]" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </Button>
        </div>

        <div className="w-full grid grid-cols-3 gap-2">
          <Button variant="primary" size="sm" onClick={handleShare}>
            <Share2 className="h-3.5 w-3.5" />
            <span>Share</span>
          </Button>
          <Button variant="secondary" size="sm" onClick={handleWhatsApp}>
            <MessageCircle className="h-3.5 w-3.5 text-[#34D399]" />
            <span>WhatsApp</span>
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={handleDownload}
            disabled={!qrDataUrl}
          >
            <Download className="h-3.5 w-3.5" />
            <span>Save</span>
          </Button>
        </div>
      </div>
    </Sheet>
  );
}
