'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import QRCode from 'qrcode';
import {
  ArrowRight,
  Check,
  Copy,
  Download,
  Equal,
  GitFork,
  Loader2,
  Percent,
  PieChart,
  QrCode,
  Scale,
  SlidersHorizontal,
  Sparkles,
  Wallet,
} from 'lucide-react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import Sheet from '@/components/ui/Sheet';
import { showToast } from '@/components/feedback/Toast';
import { cn } from '@/lib/utils';
import {
  CURRENCY_OPTIONS,
  TIMEZONE_OPTIONS,
  type DefaultSplitType,
  type ProfileFormState,
  type UserPreferencesState,
} from './settingsTypes';

export interface FinancialUpiTabProps {
  form: ProfileFormState;
  preferences: UserPreferencesState;
  onFormChange: (patch: Partial<ProfileFormState>) => void;
  onPreferencesChange: (patch: Partial<UserPreferencesState>) => void;
}

const SPLIT_OPTIONS: Array<{
  val: DefaultSplitType;
  title: string;
  desc: string;
  icon: React.ElementType;
}> = [
  {
    val: 'EQUAL',
    title: 'Split Equally',
    desc: 'Even division among members with penny balancing.',
    icon: Equal,
  },
  {
    val: 'EXACT',
    title: 'Exact Amounts',
    desc: 'Itemized manual allocations per member.',
    icon: Scale,
  },
  {
    val: 'PERCENTAGE',
    title: 'By Percentage',
    desc: 'Custom percentage shares totaling 100%.',
    icon: Percent,
  },
  {
    val: 'SHARES',
    title: 'By Shares',
    desc: 'Weighted integer ratios (e.g. 2 shares vs 1).',
    icon: PieChart,
  },
  {
    val: 'ADJUSTMENT',
    title: 'Adjustment',
    desc: 'Base equal split with individual offset tweaks.',
    icon: SlidersHorizontal,
  },
];

function SettingSwitch({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn(
        'w-11 h-6 rounded-full transition-colors relative shrink-0 cursor-pointer',
        checked ? 'bg-[#10B981]' : 'bg-white/[0.14]',
      )}
    >
      <span
        className={cn(
          'block w-5 h-5 rounded-full bg-[#060608] transition-transform',
          checked ? 'translate-x-[22px]' : 'translate-x-0.5',
        )}
      />
    </button>
  );
}

export function FinancialUpiTab({
  form,
  preferences,
  onFormChange,
  onPreferencesChange,
}: FinancialUpiTabProps) {
  const [qrSheetOpen, setQrSheetOpen] = useState(false);
  const [qrCodeUrl, setQrCodeUrl] = useState('');
  const [generatingQr, setGeneratingQr] = useState(false);
  const [copiedUpi, setCopiedUpi] = useState(false);

  const upiVpa = preferences.upiId.trim() || 'fairshare@okhdfcbank';
  const upiUri = `upi://pay?pa=${encodeURIComponent(upiVpa)}&pn=${encodeURIComponent(
    form.name.trim() || 'Owino User',
  )}&cu=${form.defaultCurrency}&tn=${encodeURIComponent('Owino Settlement')}`;

  useEffect(() => {
    if (!qrSheetOpen) return;
    let active = true;
    setGeneratingQr(true);

    QRCode.toDataURL(upiUri, {
      width: 440,
      margin: 2,
      color: { dark: '#060608', light: '#FFFFFF' },
      errorCorrectionLevel: 'M',
    })
      .then((url) => {
        if (active) {
          setQrCodeUrl(url);
          setGeneratingQr(false);
        }
      })
      .catch(() => {
        if (active) {
          setQrCodeUrl('');
          setGeneratingQr(false);
        }
      });

    return () => {
      active = false;
    };
  }, [qrSheetOpen, upiUri]);

  const handleCopyUpi = () => {
    if (!preferences.upiId.trim()) {
      showToast('Enter a UPI VPA first to copy it.', 'info');
      return;
    }
    navigator.clipboard?.writeText(preferences.upiId.trim());
    setCopiedUpi(true);
    showToast('UPI ID copied to clipboard.', 'success');
    setTimeout(() => setCopiedUpi(false), 2000);
  };

  const handleDownloadQr = () => {
    if (!qrCodeUrl) return;
    const a = document.createElement('a');
    a.href = qrCodeUrl;
    a.download = `owino-upi-${upiVpa.replace(/[^a-zA-Z0-9]/g, '_')}.png`;
    a.click();
    showToast('UPI QR downloaded.', 'success');
  };

  return (
    <>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: UPI Configuration & Split Defaults */}
        <Card className="lg:col-span-8">
          <CardHeader>
            <CardTitle>Settlement &amp; UPI Rails</CardTitle>
            <CardDescription>
              Configure your UPI VPA for instant QR payouts and default split math
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-6">
            {/* UPI VPA Input */}
            <div className="space-y-2">
              <label
                htmlFor="settings-upi-vpa"
                className="block text-xs font-medium text-[#A1A1AA]"
              >
                Personal UPI ID (VPA) for Receiving Money
              </label>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <Input
                  id="settings-upi-vpa"
                  value={preferences.upiId}
                  onChange={(e) =>
                    onPreferencesChange({ upiId: e.target.value })
                  }
                  placeholder="yourname@okhdfcbank or 9876543210@paytm"
                  leadingIcon={<Wallet className="h-4 w-4 text-[#34D399]" />}
                  className="font-mono"
                />
                <Button
                  type="button"
                  variant="emerald-outline"
                  size="lg"
                  onClick={() => setQrSheetOpen(true)}
                  className="shrink-0"
                >
                  <QrCode className="h-4 w-4" />
                  <span>Preview QR</span>
                </Button>
              </div>
              <p className="text-[11px] text-[#71717A]">
                Friends can scan your dynamic QR code or launch GPay, PhonePe, or Paytm directly from Settlements.
              </p>
            </div>

            <div className="border-t border-white/[0.08] pt-5 space-y-3">
              <div>
                <h4 className="text-sm font-semibold text-[#F5F5F7]">
                  Default Expense Split Strategy
                </h4>
                <p className="text-xs text-[#71717A] mt-0.5">
                  Pre-selected method when opening a new shared bill
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {SPLIT_OPTIONS.map((item) => {
                  const Icon = item.icon;
                  const active = preferences.defaultSplitType === item.val;
                  return (
                    <button
                      key={item.val}
                      type="button"
                      onClick={() =>
                        onPreferencesChange({ defaultSplitType: item.val })
                      }
                      className={cn(
                        'flex items-start gap-3 rounded-xl border p-3.5 text-left transition-colors cursor-pointer',
                        active
                          ? 'bg-[#10B981]/12 border-[#10B981]/45'
                          : 'bg-[#141418] border-white/[0.09] hover:border-white/[0.18]',
                      )}
                    >
                      <span
                        className={cn(
                          'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border mt-0.5',
                          active
                            ? 'bg-[#10B981]/18 border-[#10B981]/40 text-[#34D399]'
                            : 'bg-[#0D0D10] border-white/[0.08] text-[#A1A1AA]',
                        )}
                      >
                        <Icon className="h-4 w-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[#F5F5F7]">
                            {item.title}
                          </span>
                          {active ? (
                            <Check className="h-3.5 w-3.5 text-[#34D399] shrink-0" />
                          ) : null}
                        </div>
                        <p className="text-[11px] text-[#71717A] mt-0.5 leading-snug">
                          {item.desc}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="border-t border-white/[0.08] pt-5 flex items-center justify-between gap-4">
              <div className="flex items-start gap-3 min-w-0">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#10B981]/12 border border-[#10B981]/30 text-[#34D399]">
                  <GitFork className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-medium text-[#F5F5F7]">
                    Auto-Debt Simplification (DAG Reduction)
                  </div>
                  <p className="text-xs text-[#71717A] mt-0.5">
                    Minimizes total transfers across groups (if A owes B and B owes C, A pays C directly).
                  </p>
                </div>
              </div>
              <SettingSwitch
                checked={preferences.autoSimplifyDebts}
                onChange={(next) =>
                  onPreferencesChange({ autoSimplifyDebts: next })
                }
                label="Toggle auto-debt simplification"
              />
            </div>
          </CardContent>
        </Card>

        {/* Right: Currency, Timezone & Safe-to-Spend Profile Link */}
        <div className="lg:col-span-4 space-y-5">
          <Card>
            <CardHeader>
              <CardTitle>Currency &amp; Format</CardTitle>
              <CardDescription>
                Default ledger currency and regional formatting
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="settings-currency"
                  className="block text-xs font-medium text-[#A1A1AA]"
                >
                  Default Currency
                </label>
                <select
                  id="settings-currency"
                  value={form.defaultCurrency}
                  onChange={(e) =>
                    onFormChange({ defaultCurrency: e.target.value })
                  }
                  className="flex h-11 w-full rounded-xl bg-[#141418] px-3.5 text-sm text-[#F5F5F7] border border-white/[0.10] hover:border-white/[0.18] focus:border-[#10B981]/60 focus:ring-2 focus:ring-[#10B981]/20 focus:outline-none"
                >
                  {CURRENCY_OPTIONS.map((c) => (
                    <option
                      key={c.code}
                      value={c.code}
                      className="bg-[#141418] text-[#F5F5F7]"
                    >
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="settings-timezone"
                  className="block text-xs font-medium text-[#A1A1AA]"
                >
                  Timezone
                </label>
                <select
                  id="settings-timezone"
                  value={form.timezone}
                  onChange={(e) => onFormChange({ timezone: e.target.value })}
                  className="flex h-11 w-full rounded-xl bg-[#141418] px-3.5 text-sm text-[#F5F5F7] border border-white/[0.10] hover:border-white/[0.18] focus:border-[#10B981]/60 focus:ring-2 focus:ring-[#10B981]/20 focus:outline-none"
                >
                  {TIMEZONE_OPTIONS.map((tz) => (
                    <option
                      key={tz.value}
                      value={tz.value}
                      className="bg-[#141418] text-[#F5F5F7]"
                    >
                      {tz.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="border-t border-white/[0.08] pt-4 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[#F5F5F7]">
                    Indian Number System
                  </div>
                  <div className="text-[11px] text-[#71717A] mt-0.5 tabular-nums">
                    Format as ₹1,50,000 instead of ₹150,000
                  </div>
                </div>
                <SettingSwitch
                  checked={preferences.lakhsFormatting}
                  onChange={(next) =>
                    onPreferencesChange({ lakhsFormatting: next })
                  }
                  label="Toggle Indian numbering format"
                />
              </div>
            </CardContent>
          </Card>

          <Card variant="emerald">
            <CardContent className="pt-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#34D399]">
                  <Sparkles className="h-4 w-4" />
                  <span>Safe-to-Spend Profile</span>
                </div>
                <Badge variant="emerald">Pulse Engine</Badge>
              </div>
              <p className="text-xs text-[#A1A1AA] leading-relaxed">
                Configure monthly take-home income, fixed bills (rent, Wi-Fi, EMIs), savings rate, and Daily Pulse verdict tone.
              </p>
              <Link
                href="/settings/financial-profile"
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#10B981] text-[#04110B] text-xs font-semibold hover:bg-[#34D399] transition-colors"
              >
                <span>Manage Financial Profile</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* UPI QR Preview Sheet */}
      <Sheet
        open={qrSheetOpen}
        onClose={() => setQrSheetOpen(false)}
        title="UPI QR Code Preview"
        subtitle="Scan with GPay, PhonePe, Paytm, or BHIM to pay directly"
        maxWidth={440}
      >
        <div className="flex flex-col items-center gap-4 text-center">
          <div className="h-52 w-52 rounded-2xl bg-white p-3 border border-white/15 shadow-[0_14px_34px_rgba(0,0,0,0.55)] flex items-center justify-center">
            {generatingQr || !qrCodeUrl ? (
              <Loader2 className="h-7 w-7 animate-spin text-[#060608]" />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={qrCodeUrl}
                alt="Personal UPI QR Code"
                className="h-full w-full block rounded-lg"
              />
            )}
          </div>

          <div className="w-full rounded-xl bg-[#141418] border border-white/[0.09] px-3.5 py-2.5 flex items-center justify-between gap-2">
            <span className="text-xs font-mono font-semibold text-[#34D399] truncate">
              {preferences.upiId.trim() || 'No UPI VPA entered (sample preview)'}
            </span>
            <Button
              type="button"
              variant={copiedUpi ? 'emerald-outline' : 'subtle'}
              size="xs"
              onClick={handleCopyUpi}
            >
              {copiedUpi ? (
                <Check className="h-3.5 w-3.5 text-[#34D399]" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              <span>{copiedUpi ? 'Copied' : 'Copy'}</span>
            </Button>
          </div>

          <div className="grid grid-cols-2 gap-2.5 w-full">
            <Button
              type="button"
              variant="secondary"
              onClick={handleDownloadQr}
              disabled={!qrCodeUrl || generatingQr}
            >
              <Download className="h-4 w-4" />
              <span>Save QR</span>
            </Button>
            <Button
              type="button"
              variant="primary"
              onClick={() => setQrSheetOpen(false)}
            >
              Done
            </Button>
          </div>
        </div>
      </Sheet>
    </>
  );
}
