'use client';

import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  ArrowRight,
  AtSign,
  Check,
  CheckCircle2,
  CloudUpload,
  Mic,
  PieChart,
  QrCode,
  Radio,
  Scale,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Zap,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import FadeInView from '@/components/animation/FadeInView';

const UNOPTIMIZED_TRANSFERS = [
  { from: 'Shadow Ninja', to: 'Pixel Mage', amt: 600, reason: 'Beach Shack Lunch' },
  { from: 'Pixel Mage', to: 'Robo Mecha', amt: 600, reason: 'Cab Ride' },
  { from: 'Robo Mecha', to: 'Astro Pilot', amt: 400, reason: 'Groceries' },
  { from: 'Astro Pilot', to: 'Shadow Ninja', amt: 200, reason: 'Coffee' },
  { from: 'Pixel Mage', to: 'Astro Pilot', amt: 300, reason: 'Snacks' },
];

const OPTIMIZED_TRANSFERS = [
  { from: 'Shadow Ninja', to: 'Robo Mecha', amt: 400, note: 'Direct final settlement' },
  { from: 'Pixel Mage', to: 'Robo Mecha', amt: 500, note: 'Direct final settlement' },
];

const NL_EXAMPLES = [
  'Pizza 1200 Goa Trip',
  'Chai 40',
  'Uber 450 Weekend Outing',
  'Movie 800 @pixel',
  'Groceries 2400 Apartment Rent',
];

const CAPABILITY_CARDS = [
  {
    icon: Scale,
    accent: 'text-[#34D399] bg-[#10B981]/12 border-[#10B981]/30',
    title: 'Greedy Graph Simplification',
    desc: 'Condenses circular multi-party IOUs into direct net transfers, cutting payment count by up to 70% while conserving zero sum.',
  },
  {
    icon: PieChart,
    accent: 'text-[#818CF8] bg-[#818CF8]/12 border-[#818CF8]/30',
    title: 'Multi-Strategy Splitting',
    desc: 'Split equally, by exact amounts, percentages, or weighted shares with deterministic penny balancing.',
  },
  {
    icon: QrCode,
    accent: 'text-[#34D399] bg-[#10B981]/12 border-[#10B981]/30',
    title: 'Dynamic UPI 2.0 QR Codes',
    desc: 'Encode payee VPA, exact INR amount, and transaction reference into NPCI-compliant QR codes with zero intermediary fees.',
  },
  {
    icon: CloudUpload,
    accent: 'text-[#FBBF24] bg-[#FBBF24]/12 border-[#FBBF24]/30',
    title: 'Splitwise CSV Migration',
    desc: 'Import existing group expense CSV exports with member mapping and idempotent deduplication.',
  },
  {
    icon: TrendingUp,
    accent: 'text-[#818CF8] bg-[#818CF8]/12 border-[#818CF8]/30',
    title: 'Category Budgets & True Spend',
    desc: 'Separate personal bank outflow from fronted group reimbursements and track category budget thresholds.',
  },
  {
    icon: ShieldCheck,
    accent: 'text-[#34D399] bg-[#10B981]/12 border-[#10B981]/30',
    title: 'Two-Party Confirmation & Audit',
    desc: 'Settlements track pending and confirmed states with field-level activity audit trails across group ledgers.',
  },
];

export default function CapabilitiesSection() {
  const [debtViewMode, setDebtViewMode] = useState<'optimized' | 'unoptimized' | 'compare'>('optimized');
  const [nlInput, setNlInput] = useState('Pizza 1200 Goa Trip');
  const [isSimulatedListening, setIsSimulatedListening] = useState(false);
  const [qrTab, setQrTab] = useState<'UPI' | 'GROUP' | 'CONNECT'>('UPI');
  const [qrDataUrl, setQrDataUrl] = useState('');

  const parsedNl = useMemo(() => {
    const raw = nlInput.trim();
    if (!raw) return { item: 'Expense', amount: 0, category: 'General', group: 'Personal Expense' };
    const tokens = raw.split(/\s+/);
    let amount = 0;
    let amountIndex = -1;
    for (let i = 0; i < tokens.length; i++) {
      const clean = tokens[i].replace(/[₹$,]/g, '');
      const num = parseFloat(clean);
      if (!Number.isNaN(num) && num > 0) {
        amount = num;
        amountIndex = i;
        break;
      }
    }

    let item = 'Expense';
    let group = 'Personal Expense';
    if (amountIndex !== -1) {
      const itemTokens = tokens.slice(0, amountIndex);
      if (itemTokens.length > 0) item = itemTokens.join(' ');
      const groupTokens = tokens.slice(amountIndex + 1);
      if (groupTokens.length > 0) group = groupTokens.join(' ');
    } else {
      item = raw;
    }

    const lower = item.toLowerCase();
    let category = 'Food & Dining';
    if (/uber|ola|cab|auto|taxi|metro|fuel|train|bus/i.test(lower)) category = 'Transport';
    else if (/movie|cinema|netflix|game|party|drinks/i.test(lower)) category = 'Entertainment';
    else if (/grocery|milk|veggies|ration|supermarket/i.test(lower)) category = 'Groceries';
    else if (/rent|wifi|electricity|maintenance/i.test(lower)) category = 'Utilities';
    else if (/hotel|flight|trip|resort/i.test(lower)) category = 'Travel';

    return { item, amount: amount || 1200, category, group: group || 'Personal Expense' };
  }, [nlInput]);

  const qrPayload = useMemo(() => {
    const baseUrl =
      process.env.NEXT_PUBLIC_APP_URL || 'https://owino-app.vercel.app';
    if (qrTab === 'UPI') {
      return 'upi://pay?pa=owino@okhdfcbank&pn=OwinoDemo&am=1200&cu=INR&tn=Owino%20Bill%20Split';
    }
    if (qrTab === 'GROUP') {
      return `${baseUrl}/groups/join/demo-goa-trip`;
    }
    return `${baseUrl}/friends?invite=owino-demo`;
  }, [qrTab]);

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(qrPayload, {
      width: 360,
      margin: 2,
      color: { dark: '#09090B', light: '#FFFFFF' },
      errorCorrectionLevel: 'M',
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
  }, [qrPayload]);

  return (
    <>
      {/* 1. Greedy Debt Graph Simplification */}
      <section
        id="debt-minimizer"
        className="py-14 sm:py-18 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto border-t border-white/[0.08]"
      >
        <FadeInView duration={0.6}>
          <div className="text-center max-w-3xl mx-auto mb-10">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#10B981]/12 border border-[#10B981]/30 px-3 py-1 text-xs font-bold text-[#34D399] mb-3">
              <Scale className="h-3.5 w-3.5" />
              <span>Greedy Debt Graph Engine</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#F5F5F7]">
              Cut redundant transfers by up to 70%.
            </h2>
            <p className="mt-2.5 text-xs sm:text-sm text-[#A1A1AA] leading-relaxed">
              In multi-person trips and shared flats, circular IOUs pile up quickly. Owino computes each member&apos;s net balance and matches largest debtors with largest creditors while strictly conserving <code className="text-[#34D399] font-mono">sum(netBalances) === 0</code>.
            </p>

            <div className="inline-flex flex-nowrap items-center justify-center p-1 rounded-xl mt-6 gap-1 max-w-full overflow-x-auto bg-[#0D0D10] border border-white/[0.09]">
              {[
                { id: 'unoptimized', label: 'Unoptimized (5)' },
                { id: 'optimized', label: 'Greedy Reduction (2)' },
                { id: 'compare', label: 'Side-by-Side' },
              ].map((tab) => {
                const isActive = debtViewMode === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setDebtViewMode(tab.id as 'optimized' | 'unoptimized' | 'compare')}
                    className={`min-h-[38px] px-3.5 sm:px-4 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                      isActive
                        ? tab.id === 'unoptimized'
                          ? 'bg-[#FB7185]/20 text-[#FDA4AF] border border-[#FB7185]/40'
                          : 'bg-[#10B981] text-[#04110B] font-bold'
                        : 'text-[#A1A1AA] hover:text-[#F5F5F7]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>
        </FadeInView>

        <AnimatePresence mode="wait">
          <motion.div
            key={debtViewMode}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.25 }}
            className={
              debtViewMode === 'compare'
                ? 'grid grid-cols-1 md:grid-cols-2 gap-6 max-w-5xl mx-auto'
                : 'max-w-2xl mx-auto'
            }
          >
            {(debtViewMode === 'unoptimized' || debtViewMode === 'compare') && (
              <div className="rounded-2xl bg-[#0D0D10] border border-[#FB7185]/35 p-5 sm:p-6 shadow-[0_20px_50px_-14px_rgba(0,0,0,0.85)]">
                <div className="flex items-center justify-between gap-3 pb-4 border-b border-white/[0.08] mb-4">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#FB7185]" />
                    <h3 className="font-bold text-sm sm:text-base text-[#F5F5F7]">
                      Without Simplification
                    </h3>
                  </div>
                  <span className="rounded-full bg-[#FB7185]/14 border border-[#FB7185]/30 px-2.5 py-0.5 text-[11px] font-bold text-[#FDA4AF]">
                    5 Separate Transfers
                  </span>
                </div>

                <p className="text-xs text-[#FDA4AF] mb-3.5">
                  Circular obligations force friends to send overlapping payments back and forth.
                </p>

                <div className="space-y-2">
                  {UNOPTIMIZED_TRANSFERS.map((t, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl bg-[#141418] border border-white/[0.08] p-3 flex items-center justify-between text-xs"
                    >
                      <div className="flex items-center gap-2 text-[#F5F5F7] font-medium">
                        <span>{t.from}</span>
                        <ArrowRight className="h-3.5 w-3.5 text-[#FB7185]" />
                        <span>{t.to}</span>
                      </div>
                      <div className="text-right">
                        <span className="font-bold font-mono tabular-nums text-[#FB7185] block">
                          ₹{t.amt}
                        </span>
                        <span className="text-[10px] text-[#8A8A94]">{t.reason}</span>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-4 pt-3 border-t border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-[#A1A1AA]">
                  <span>
                    Total circulated: <strong className="text-[#F5F5F7] font-mono">₹2,100</strong> across 5 UPI transfers
                  </span>
                  {debtViewMode === 'unoptimized' && (
                    <button
                      type="button"
                      onClick={() => setDebtViewMode('optimized')}
                      className="inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-lg bg-[#10B981] hover:bg-[#34D399] text-[#04110B] px-3 text-xs font-bold transition-colors cursor-pointer"
                    >
                      <Zap className="h-3.5 w-3.5" />
                      <span>Simplify to 2 Transfers</span>
                    </button>
                  )}
                </div>
              </div>
            )}

            {(debtViewMode === 'optimized' || debtViewMode === 'compare') && (
              <div className="rounded-2xl bg-[#0D0D10] border border-[#10B981]/40 p-5 sm:p-6 shadow-[0_20px_50px_-14px_rgba(16,185,129,0.18)]">
                <div className="flex items-center justify-between gap-3 pb-4 border-b border-white/[0.08] mb-4">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#10B981]" />
                    <h3 className="font-bold text-sm sm:text-base text-[#F5F5F7]">
                      Owino Greedy DAG Simplified
                    </h3>
                  </div>
                  <span className="rounded-full bg-[#10B981]/14 border border-[#10B981]/30 px-2.5 py-0.5 text-[11px] font-bold text-[#34D399]">
                    2 Direct Payments (60% fewer)
                  </span>
                </div>

                <div className="space-y-2.5">
                  {OPTIMIZED_TRANSFERS.map((t, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl bg-[#141418] border border-white/[0.08] p-3.5 flex items-center justify-between text-sm"
                    >
                      <div className="flex items-center gap-2 font-semibold text-[#F5F5F7]">
                        <span>{t.from}</span>
                        <ArrowRight className="h-4 w-4 text-[#34D399]" />
                        <span>{t.to}</span>
                      </div>
                      <div className="text-right">
                        <span className="font-extrabold font-mono tabular-nums text-[#34D399] block">
                          ₹{t.amt}
                        </span>
                        <span className="text-[10px] text-[#8A8A94]">{t.note}</span>
                      </div>
                    </div>
                  ))}

                  <div className="rounded-xl bg-[#10B981]/[0.08] border border-[#10B981]/25 p-3.5 text-xs">
                    <div className="flex items-center gap-1.5 font-bold text-[#34D399] mb-1">
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                      <span>Zero-Sum Invariant Conserved</span>
                    </div>
                    <p className="text-[#B4B4BC] leading-relaxed">
                      Every participant ends with the exact same net financial balance (+₹900 received, −₹900 paid) while eliminating 3 redundant transfers.
                    </p>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-white/[0.08] flex items-center justify-between text-xs text-[#A1A1AA]">
                  <span>Included free in every Owino group</span>
                  {debtViewMode === 'optimized' && (
                    <button
                      type="button"
                      onClick={() => setDebtViewMode('compare')}
                      className="font-bold text-[#34D399] hover:underline cursor-pointer"
                    >
                      Compare side-by-side →
                    </button>
                  )}
                </div>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </section>

      {/* 2. Natural Language & Voice Quick-Add */}
      <section
        id="quick-add"
        className="py-14 sm:py-18 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto border-t border-white/[0.08]"
      >
        <FadeInView duration={0.6}>
          <div className="text-center max-w-2xl mx-auto mb-10">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#818CF8]/12 border border-[#818CF8]/30 px-3 py-1 text-xs font-bold text-[#818CF8] mb-3">
              <Zap className="h-3.5 w-3.5" />
              <span>Natural Language &amp; Speech Quick-Add</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#F5F5F7]">
              Type or speak shorthand. Log in seconds.
            </h2>
            <p className="mt-2.5 text-xs sm:text-sm text-[#A1A1AA]">
              Write in natural shorthand:{' '}
              <code className="px-2 py-0.5 rounded-md bg-[#141418] border border-white/[0.09] text-[#34D399] font-mono text-xs">
                item amount [group]
              </code>
              . Owino extracts the category, amount, and group automatically.
            </p>
          </div>

          <div className="max-w-3xl mx-auto rounded-2xl bg-[#0D0D10] border border-white/[0.09] p-4 sm:p-6 shadow-[0_20px_50px_-14px_rgba(0,0,0,0.85)]">
            <div className="relative">
              <input
                type="text"
                value={nlInput}
                onChange={(e) => setNlInput(e.target.value)}
                placeholder="e.g. Pizza 1200 Goa Trip, or Chai 40"
                className="h-12 w-full rounded-xl bg-[#141418] border border-white/[0.10] pl-4 pr-14 text-sm sm:text-base font-medium text-[#F5F5F7] placeholder:text-[#71717A] focus:outline-none focus:border-[#10B981]/60 focus:ring-2 focus:ring-[#10B981]/20 transition-colors"
              />
              <button
                type="button"
                onClick={() => {
                  setIsSimulatedListening(true);
                  const next = NL_EXAMPLES[(NL_EXAMPLES.indexOf(nlInput) + 1) % NL_EXAMPLES.length];
                  setTimeout(() => {
                    setNlInput(next);
                    setIsSimulatedListening(false);
                  }, 500);
                }}
                aria-label="Cycle voice quick-add example"
                className={`absolute right-2 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-lg transition-colors cursor-pointer ${
                  isSimulatedListening
                    ? 'bg-[#FB7185] text-[#060608] animate-pulse'
                    : 'bg-[#0D0D10] border border-white/[0.10] text-[#34D399] hover:border-[#10B981]/40'
                }`}
              >
                <Mic className="h-4 w-4" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 mt-4">
              <span className="text-xs font-semibold text-[#8A8A94]">Try examples:</span>
              {NL_EXAMPLES.map((example) => (
                <button
                  key={example}
                  type="button"
                  onClick={() => setNlInput(example)}
                  className={`min-h-[34px] px-3 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                    nlInput === example
                      ? 'bg-[#10B981]/15 border-[#10B981]/40 text-[#34D399] font-semibold'
                      : 'bg-[#141418] border-white/[0.08] text-[#B4B4BC] hover:border-white/[0.16]'
                  }`}
                >
                  {example}
                </button>
              ))}
            </div>

            <div className="mt-5 rounded-xl bg-[#141418] border border-white/[0.08] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#34D399]">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Parsed Preview</span>
                </span>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#A1A1AA]">
                  <Radio className="h-3 w-3 text-[#10B981]" />
                  <span>Real-time Socket.io sync</span>
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-left">
                <div className="rounded-lg bg-[#0D0D10] border border-white/[0.07] p-3">
                  <div className="text-[10px] uppercase font-bold text-[#8A8A94]">Expense Item</div>
                  <div className="font-bold text-sm mt-0.5 text-[#F5F5F7] truncate">{parsedNl.item}</div>
                </div>
                <div className="rounded-lg bg-[#0D0D10] border border-white/[0.07] p-3">
                  <div className="text-[10px] uppercase font-bold text-[#8A8A94]">Amount</div>
                  <div className="font-extrabold font-mono tabular-nums text-sm mt-0.5 text-[#34D399]">
                    ₹{parsedNl.amount.toLocaleString('en-IN')}
                  </div>
                </div>
                <div className="rounded-lg bg-[#0D0D10] border border-white/[0.07] p-3">
                  <div className="text-[10px] uppercase font-bold text-[#8A8A94]">Category</div>
                  <div className="font-bold text-sm mt-0.5 text-[#F5F5F7]">{parsedNl.category}</div>
                </div>
                <div className="rounded-lg bg-[#0D0D10] border border-white/[0.07] p-3">
                  <div className="text-[10px] uppercase font-bold text-[#8A8A94]">Destination</div>
                  <div className="font-bold text-sm mt-0.5 text-[#F5F5F7] truncate">{parsedNl.group}</div>
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 max-w-5xl mx-auto mt-6">
            {[
              { icon: Mic, title: 'Voice Dictation', desc: 'Native browser speech recognition without extra installs.' },
              { icon: Radio, title: 'Live Ledger Sync', desc: 'Balances and notifications update via Socket.io without refreshing.' },
              { icon: ShieldCheck, title: 'Payee Confirmation', desc: 'Two-party settlement verification prevents unconfirmed ledger clears.' },
              { icon: AtSign, title: 'Unique @Usernames', desc: 'Clean member disambiguation when friends share common names.' },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-2xl bg-[#0D0D10] border border-white/[0.09] p-4 text-left"
                >
                  <div className="flex items-center gap-2 mb-1.5">
                    <Icon className="h-4 w-4 text-[#34D399] shrink-0" />
                    <h3 className="text-sm font-bold text-[#F5F5F7]">{item.title}</h3>
                  </div>
                  <p className="text-xs leading-relaxed text-[#A1A1AA]">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </FadeInView>
      </section>

      {/* 3. Universal QR Code Infrastructure */}
      <section
        id="qr-ecosystem"
        className="py-14 sm:py-18 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto border-t border-white/[0.08]"
      >
        <FadeInView duration={0.6}>
          <div className="text-center max-w-2xl mx-auto mb-10">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#10B981]/12 border border-[#10B981]/30 px-3 py-1 text-xs font-bold text-[#34D399] mb-3">
              <QrCode className="h-3.5 w-3.5" />
              <span>Universal QR Infrastructure</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#F5F5F7]">
              Scan and settle directly. Zero typing.
            </h2>
            <p className="mt-2.5 text-xs sm:text-sm text-[#A1A1AA]">
              Every settlement, group invite, and peer connection generates a crisp local QR code readable by camera and UPI apps.
            </p>

            <div className="inline-flex p-1 rounded-xl mt-5 gap-1 bg-[#0D0D10] border border-white/[0.09]">
              {[
                { id: 'UPI', label: 'Instant UPI QR' },
                { id: 'GROUP', label: 'Group Join QR' },
                { id: 'CONNECT', label: 'Friend Connect QR' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setQrTab(t.id as 'UPI' | 'GROUP' | 'CONNECT')}
                  className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    qrTab === t.id
                      ? 'bg-[#10B981] text-[#04110B] font-bold'
                      : 'text-[#A1A1AA] hover:text-[#F5F5F7]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="max-w-4xl mx-auto rounded-2xl bg-[#0D0D10] border border-white/[0.09] p-5 sm:p-7 shadow-[0_24px_60px_-14px_rgba(0,0,0,0.85)]">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
              <div>
                {qrTab === 'UPI' && (
                  <div className="space-y-3">
                    <span className="inline-flex rounded-full bg-[#10B981]/12 border border-[#10B981]/30 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#34D399]">
                      Bank-to-Bank Settlement
                    </span>
                    <h3 className="text-xl sm:text-2xl font-bold text-[#F5F5F7]">
                      UPI 2.0 Deep-Link QR Codes
                    </h3>
                    <p className="text-xs sm:text-sm leading-relaxed text-[#A1A1AA]">
                      Encodes the exact rupee amount, payee VPA, and ledger note so your banking app opens pre-filled.
                    </p>
                    <ul className="space-y-2 text-xs text-[#D4D4D8]">
                      <li className="flex items-center gap-2">
                        <Check className="h-4 w-4 text-[#10B981] shrink-0" />
                        <span>Works with Google Pay, PhonePe, Paytm, and BHIM</span>
                      </li>
                      <li className="flex items-center gap-2">
                        <Check className="h-4 w-4 text-[#10B981] shrink-0" />
                        <span>Zero intermediary fees — direct peer transfer</span>
                      </li>
                      <li className="flex items-center gap-2">
                        <Check className="h-4 w-4 text-[#10B981] shrink-0" />
                        <span>Mutual settlement confirmation tracks cleared state</span>
                      </li>
                    </ul>
                  </div>
                )}

                {qrTab === 'GROUP' && (
                  <div className="space-y-3">
                    <span className="inline-flex rounded-full bg-[#818CF8]/14 border border-[#818CF8]/30 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#818CF8]">
                      Instant Group Onboarding
                    </span>
                    <h3 className="text-xl sm:text-2xl font-bold text-[#F5F5F7]">
                      Join Group Ledgers via Scan
                    </h3>
                    <p className="text-xs sm:text-sm leading-relaxed text-[#A1A1AA]">
                      Open your group QR code at the table so friends join the shared ledger immediately without searching emails.
                    </p>
                    <ul className="space-y-2 text-xs text-[#D4D4D8]">
                      <li className="flex items-center gap-2">
                        <Check className="h-4 w-4 text-[#10B981] shrink-0" />
                        <span>Works directly in any mobile browser</span>
                      </li>
                      <li className="flex items-center gap-2">
                        <Check className="h-4 w-4 text-[#10B981] shrink-0" />
                        <span>Role-based group admin permissions</span>
                      </li>
                      <li className="flex items-center gap-2">
                        <Check className="h-4 w-4 text-[#10B981] shrink-0" />
                        <span>One-tap WhatsApp &amp; link sharing</span>
                      </li>
                    </ul>
                  </div>
                )}

                {qrTab === 'CONNECT' && (
                  <div className="space-y-3">
                    <span className="inline-flex rounded-full bg-[#FBBF24]/14 border border-[#FBBF24]/30 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#FBBF24]">
                      Peer Discovery
                    </span>
                    <h3 className="text-xl sm:text-2xl font-bold text-[#F5F5F7]">
                      Personal Friend Connect QR
                    </h3>
                    <p className="text-xs sm:text-sm leading-relaxed text-[#A1A1AA]">
                      Share your personal connect QR in person to add roommates and travel companions directly.
                    </p>
                    <ul className="space-y-2 text-xs text-[#D4D4D8]">
                      <li className="flex items-center gap-2">
                        <Check className="h-4 w-4 text-[#10B981] shrink-0" />
                        <span>Instant friend request via invite link</span>
                      </li>
                      <li className="flex items-center gap-2">
                        <Check className="h-4 w-4 text-[#10B981] shrink-0" />
                        <span>Linked to your @username handle</span>
                      </li>
                      <li className="flex items-center gap-2">
                        <Check className="h-4 w-4 text-[#10B981] shrink-0" />
                        <span>Downloadable PNG QR card export</span>
                      </li>
                    </ul>
                  </div>
                )}
              </div>

              <div className="rounded-2xl bg-[#141418] border border-white/[0.08] flex flex-col items-center justify-center p-6">
                <div className="p-3 bg-white rounded-2xl shadow-lg border border-white/15 h-44 w-44 flex items-center justify-center">
                  {qrDataUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={qrDataUrl}
                      alt={`${qrTab} QR Code`}
                      className="h-full w-full object-contain rounded-lg"
                    />
                  ) : (
                    <QrCode className="h-12 w-12 text-[#09090B]" />
                  )}
                </div>

                <span className="text-xs font-bold mt-3 text-[#F5F5F7]">
                  {qrTab === 'UPI'
                    ? 'UPI Pay: Shadow Ninja (₹1,200)'
                    : qrTab === 'GROUP'
                    ? 'Join Group: Goa Beach Villa'
                    : 'Connect with: @ninja'}
                </span>
                <span className="text-[11px] text-[#8A8A94] mt-0.5">
                  Generated locally via Owino QR Engine
                </span>
              </div>
            </div>
          </div>
        </FadeInView>
      </section>

      {/* 4. Core Capabilities Grid */}
      <section
        id="features"
        className="py-14 sm:py-18 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto border-t border-white/[0.08]"
      >
        <FadeInView duration={0.6}>
          <div className="text-center max-w-2xl mx-auto mb-10">
            <span className="inline-flex rounded-full bg-[#141418] border border-white/[0.10] px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#B4B4BC]">
              Engineered for Clarity
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight mt-3 text-[#F5F5F7]">
              Every essential tool. Zero bloat.
            </h2>
            <p className="mt-2 text-xs sm:text-sm text-[#A1A1AA]">
              Built from the ground up with deterministic accounting math and zero advertising clutter.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            {CAPABILITY_CARDS.map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.title}
                  className="rounded-2xl bg-[#0D0D10] border border-white/[0.09] hover:border-white/[0.18] p-5 transition-colors"
                >
                  <div
                    className={`w-10 h-10 rounded-xl border flex items-center justify-center mb-3.5 ${card.accent}`}
                  >
                    <Icon className="h-4.5 w-4.5" />
                  </div>
                  <h3 className="text-sm sm:text-base font-bold text-[#F5F5F7] mb-1.5">
                    {card.title}
                  </h3>
                  <p className="text-xs leading-relaxed text-[#A1A1AA]">{card.desc}</p>
                </div>
              );
            })}
          </div>
        </FadeInView>
      </section>
    </>
  );
}
