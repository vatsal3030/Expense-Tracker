'use client';

import React, { useMemo, useState } from 'react';
import {
  Car,
  Check,
  CheckCircle2,
  Home,
  Keyboard,
  Receipt,
  ScanLine,
  ShoppingBag,
  Users,
  Utensils,
} from 'lucide-react';
import { GOA_MEMBERS, formatINR } from './goaDemo';

interface ParsedQuickLine {
  description: string;
  amount: number;
  category: string;
  groupName: string;
  perPerson: number;
}

const LEXICON: Record<string, string> = {
  dinner: 'Food',
  lunch: 'Food',
  breakfast: 'Food',
  chai: 'Food',
  coffee: 'Food',
  biryani: 'Food',
  villa: 'Stay',
  hotel: 'Stay',
  rent: 'Stay',
  scooter: 'Ride',
  scooters: 'Ride',
  cab: 'Ride',
  taxi: 'Ride',
  auto: 'Ride',
  groceries: 'Groceries',
};

const KNOWN_GROUPS = [
  { key: 'goa', label: 'Goa trip' },
  { key: 'flat', label: 'Flat 4B' },
  { key: 'manali', label: 'Manali trip' },
  { key: 'office', label: 'Office lunch' },
] as const;

const SAMPLE_PROMPTS = ['Dinner 3600 Goa', 'Scooters 2400 Goa', 'Chai 240 Goa'] as const;

const SCANNED_ITEMS = [
  { name: 'Grilled kingfish platter', qty: '×2', price: 1600 },
  { name: 'Calamari & mocktails', qty: '×1', price: 1250 },
  { name: 'GST & service', qty: '', price: 750 },
] as const;

function parseOneLineMessage(input: string, fallbackGroup: string): ParsedQuickLine {
  const raw = input.replace(/\s+/g, ' ').trim();
  if (!raw) {
    return {
      description: 'Shared bill',
      amount: 0,
      category: 'General',
      groupName: fallbackGroup,
      perPerson: 0,
    };
  }

  let amount = 0;
  let matchedAmountStr = '';

  const kMatch = raw.match(/\b(\d+(?:\.\d+)?)\s*k\b/i);
  if (kMatch) {
    amount = Math.round(parseFloat(kMatch[1]) * 1000);
    matchedAmountStr = kMatch[0];
  } else {
    const cleanNum = raw.replace(/(\d),(\d)/g, '$1$2');
    const numMatch = cleanNum.match(/(?:₹|rs\.?\s*)?(\d+(?:\.\d{1,2})?)/i);
    if (numMatch) {
      amount = Math.round(parseFloat(numMatch[1]) * 100) / 100;
      matchedAmountStr = numMatch[0];
    }
  }

  const lowerWords = raw.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/);
  let category = 'General';
  for (const w of lowerWords) {
    if (LEXICON[w]) {
      category = LEXICON[w];
      break;
    }
  }

  let groupName = fallbackGroup;
  for (const g of KNOWN_GROUPS) {
    if (lowerWords.includes(g.key)) {
      groupName = g.label;
      break;
    }
  }

  let desc = raw;
  if (matchedAmountStr) desc = desc.replace(matchedAmountStr, ' ');
  for (const g of KNOWN_GROUPS) {
    desc = desc.replace(new RegExp(`\\b${g.key}\\b`, 'gi'), ' ');
  }
  desc = desc
    .replace(/\b(trip|in|for|at|with|rs|inr)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!desc) desc = category;

  return {
    description: desc.charAt(0).toUpperCase() + desc.slice(1),
    amount,
    category,
    groupName,
    perPerson: amount > 0 ? Math.round((amount / 4) * 100) / 100 : 0,
  };
}

function renderCategoryIcon(category: string) {
  const cls = 'h-4 w-4 text-[#3AE0A5] shrink-0';
  if (category === 'Food') return <Utensils className={cls} strokeWidth={1.8} aria-hidden="true" />;
  if (category === 'Stay') return <Home className={cls} strokeWidth={1.8} aria-hidden="true" />;
  if (category === 'Ride') return <Car className={cls} strokeWidth={1.8} aria-hidden="true" />;
  if (category === 'Groceries') {
    return <ShoppingBag className={cls} strokeWidth={1.8} aria-hidden="true" />;
  }
  return <Receipt className={cls} strokeWidth={1.8} aria-hidden="true" />;
}

export default function OneLineAddSection() {
  const [mode, setMode] = useState<'quick' | 'scan'>('quick');
  const [text, setText] = useState('Dinner 3600 Goa');
  const [selectedGroup, setSelectedGroup] = useState('Goa trip');
  const [addedKey, setAddedKey] = useState<string | null>(null);

  const parsed = useMemo(
    () => parseOneLineMessage(text, selectedGroup),
    [text, selectedGroup]
  );

  const activeBill =
    mode === 'scan'
      ? {
          description: 'Beach shack dinner',
          amount: 3600,
          category: 'Food',
          groupName: selectedGroup,
          perPerson: 900,
        }
      : parsed;

  const billSignature = `${mode}:${activeBill.description}:${activeBill.amount}:${activeBill.groupName}`;
  const isLogged = addedKey === billSignature;

  return (
    <section
      id="story-capture"
      aria-labelledby="capture-heading"
      className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 lg:py-24"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
        {/* Copy column first on mobile, right on desktop */}
        <div className="order-1 lg:order-2 lg:col-span-6 space-y-4">
          <div className="inline-flex items-center gap-2 text-[13px] font-semibold text-[#3AE0A5] owino-money">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-[#146348] text-[#F5F1EB] border border-[#3AE0A5]/35 text-[11px]">
              01
            </span>
            <span>Log</span>
          </div>

          <h2
            id="capture-heading"
            className="text-[30px] sm:text-[36px] lg:text-[42px] font-bold leading-[1.08] tracking-[-0.02em] text-[#F5F1EB]"
          >
            Type one line, or scan the bill.
          </h2>

          <p className="text-[16px] sm:text-[17px] leading-[1.55] text-[#C8BEB3] max-w-[46ch]">
            Write a bill the way you text friends, or pull line items from a receipt photo. Pick the group and split with everyone in seconds.
          </p>

          <ul className="space-y-2.5 pt-1 text-[15px] text-[#F5F1EB]">
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="h-5 w-5 text-[#3AE0A5] shrink-0 mt-0.5" strokeWidth={1.9} aria-hidden="true" />
              <span>Spots the amount, category, and group as you type.</span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="h-5 w-5 text-[#3AE0A5] shrink-0 mt-0.5" strokeWidth={1.9} aria-hidden="true" />
              <span>Optional receipt scan extracts items and discards the photo afterward.</span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="h-5 w-5 text-[#3AE0A5] shrink-0 mt-0.5" strokeWidth={1.9} aria-hidden="true" />
              <span>Equal, exact, percentage, or custom shares always stay balanced.</span>
            </li>
          </ul>
        </div>

        {/* Inside-the-app Quick Add + Receipt Scan phone frame */}
        <div className="order-2 lg:order-1 lg:col-span-6 flex justify-center lg:justify-start">
          <div className="owino-phone-frame w-full max-w-[380px] p-3">
            {/* Phone top bar */}
            <div className="flex items-center justify-between px-2.5 pb-2.5 pt-1 text-[12px]">
              <span className="font-semibold text-[#F5F1EB]">New expense</span>
              <span className="rounded-md bg-[#1A1613] border border-[rgba(245,238,228,0.12)] px-2 py-0.5 text-[11px] font-medium text-[#C8BEB3]">
                Example
              </span>
            </div>

            <div className="space-y-3">
              {/* Mode tabs: Quick add / Receipt scan */}
              <div
                role="tablist"
                aria-label="Choose bill entry method"
                className="grid grid-cols-2 gap-1 rounded-[10px] bg-[#1F1B17] p-1 border border-[rgba(245,238,228,0.09)]"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'quick'}
                  onClick={() => setMode('quick')}
                  className={`owino-tap-target inline-flex items-center justify-center gap-1.5 rounded-[8px] text-[13px] font-medium transition-colors cursor-pointer ${
                    mode === 'quick'
                      ? 'bg-[#231E1A] text-[#F5F1EB] border border-[rgba(58,224,165,0.3)]'
                      : 'text-[#9A8E82] hover:text-[#F5F1EB] border border-transparent'
                  }`}
                >
                  <Keyboard className="h-3.5 w-3.5" strokeWidth={1.8} aria-hidden="true" />
                  <span>Quick add</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'scan'}
                  onClick={() => setMode('scan')}
                  className={`owino-tap-target inline-flex items-center justify-center gap-1.5 rounded-[8px] text-[13px] font-medium transition-colors cursor-pointer ${
                    mode === 'scan'
                      ? 'bg-[#231E1A] text-[#F5F1EB] border border-[rgba(58,224,165,0.3)]'
                      : 'text-[#9A8E82] hover:text-[#F5F1EB] border border-transparent'
                  }`}
                >
                  <ScanLine className="h-3.5 w-3.5" strokeWidth={1.8} aria-hidden="true" />
                  <span>Receipt scan</span>
                </button>
              </div>

              {/* Tab body */}
              {mode === 'quick' ? (
                <div className="rounded-[12px] bg-[#1F1B17] border border-[rgba(245,238,228,0.1)] p-3 space-y-2.5">
                  <label htmlFor="landing-one-line-input" className="block text-[12px] font-medium text-[#C8BEB3]">
                    Quick line
                  </label>
                  <input
                    id="landing-one-line-input"
                    type="text"
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    maxLength={60}
                    placeholder="Dinner 3600 Goa"
                    className="w-full owino-tap-target px-3 rounded-lg bg-[#08120F] border border-[rgba(245,238,228,0.16)] text-[15px] text-[#F5F1EB] placeholder:text-[#7E988E] focus:outline-none focus:border-[#3AE0A5] transition-colors"
                  />
                  <div className="flex flex-wrap gap-1.5">
                    {SAMPLE_PROMPTS.map((sample) => {
                      const active = text.trim().toLowerCase() === sample.toLowerCase();
                      return (
                        <button
                          key={sample}
                          type="button"
                          onClick={() => setText(sample)}
                          className={`min-h-[34px] px-2.5 rounded-md text-[12px] font-medium border transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#146348] text-[#F5F1EB] border-[#3AE0A5]/45'
                              : 'bg-[#1A1613] text-[#C8BEB3] border-[rgba(245,238,228,0.1)] hover:border-[rgba(245,238,228,0.24)]'
                          }`}
                        >
                          {sample}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="rounded-[12px] bg-[#1F1B17] border border-[rgba(245,238,228,0.1)] p-3 space-y-2">
                  <div className="flex items-center justify-between text-[12px]">
                    <span className="inline-flex items-center gap-1.5 font-medium text-[#F5F1EB]">
                      <ScanLine className="h-3.5 w-3.5 text-[#3AE0A5]" strokeWidth={1.8} aria-hidden="true" />
                      <span>Detected items (sample preview)</span>
                    </span>
                    <span className="text-[11px] text-[#9A8E82]">3 lines</span>
                  </div>
                  <div className="divide-y divide-[rgba(245,238,228,0.08)] rounded-lg bg-[#08120F] border border-[rgba(245,238,228,0.09)] px-2.5">
                    {SCANNED_ITEMS.map((item) => (
                      <div key={item.name} className="flex items-center justify-between gap-2 py-2 text-[12px]">
                        <span className="text-[#C8BEB3] truncate">
                          {item.name}
                          {item.qty ? <span className="text-[#9A8E82] ml-1">{item.qty}</span> : null}
                        </span>
                        <span className="font-semibold text-[#F5F1EB] owino-money shrink-0">
                          {formatINR(item.price)}
                        </span>
                      </div>
                    ))}
                  </div>
                  <p className="text-[11px] text-[#9A8E82]">
                    Preview only. In the app, confirm scanned totals before saving.
                  </p>
                </div>
              )}

              {/* Group selector & Split with chips */}
              <div className="rounded-[12px] bg-[#1F1B17] border border-[rgba(245,238,228,0.1)] p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2 text-[12px]">
                  <span className="text-[#9A8E82]">Group</span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setSelectedGroup('Goa trip')}
                      className={`min-h-[28px] px-2.5 rounded-md text-[12px] font-medium border transition-colors cursor-pointer ${
                        selectedGroup === 'Goa trip'
                          ? 'bg-[#231E1A] text-[#F5F1EB] border-[#3AE0A5]/40'
                          : 'bg-transparent text-[#9A8E82] border-[rgba(245,238,228,0.1)]'
                      }`}
                    >
                      Goa trip
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedGroup('Flat 4B')}
                      className={`min-h-[28px] px-2.5 rounded-md text-[12px] font-medium border transition-colors cursor-pointer ${
                        selectedGroup === 'Flat 4B'
                          ? 'bg-[#231E1A] text-[#F5F1EB] border-[#3AE0A5]/40'
                          : 'bg-transparent text-[#9A8E82] border-[rgba(245,238,228,0.1)]'
                      }`}
                    >
                      Flat 4B
                    </button>
                  </div>
                </div>

                <div className="pt-2 border-t border-[rgba(245,238,228,0.08)] flex items-center justify-between gap-2 text-[12px]">
                  <span className="inline-flex items-center gap-1.5 text-[#9A8E82] shrink-0">
                    <Users className="h-3.5 w-3.5" strokeWidth={1.8} aria-hidden="true" />
                    <span>Split with</span>
                  </span>
                  <div className="flex items-center flex-wrap justify-end gap-1">
                    {GOA_MEMBERS.map((member) => (
                      <span
                        key={member.id}
                        className="inline-flex items-center gap-1 rounded-full bg-[#26211D] border border-[rgba(245,238,228,0.1)] pl-1 pr-2 py-0.5 text-[11px] font-medium text-[#F5F1EB]"
                      >
                        <span
                          className={`inline-flex h-4 w-4 items-center justify-center rounded-full border text-[9px] font-semibold ${member.chipClass}`}
                        >
                          {member.initial}
                        </span>
                        <span>{member.name}</span>
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {/* Live bill row inside the app */}
              <div
                aria-live="polite"
                className={`rounded-[12px] border p-3 transition-colors ${
                  isLogged
                    ? 'bg-[#143127] border-[#3AE0A5]/45'
                    : 'bg-[#1A1613] border-[rgba(245,238,228,0.12)]'
                }`}
              >
                <div className="flex items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="h-9 w-9 rounded-lg bg-[#1F1B17] border border-[rgba(58,224,165,0.28)] flex items-center justify-center shrink-0">
                      {isLogged ? (
                        <Check className="h-4 w-4 text-[#3AE0A5]" strokeWidth={2.2} aria-hidden="true" />
                      ) : (
                        renderCategoryIcon(activeBill.category)
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="text-[14px] font-semibold text-[#F5F1EB] truncate">
                        {activeBill.description}
                      </p>
                      <p className="text-[12px] text-[#9A8E82] truncate">
                        {isLogged ? 'Added to' : activeBill.category + ' ·'} {activeBill.groupName}
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-[15px] font-bold owino-money text-[#F5F1EB]">
                      {formatINR(activeBill.amount)}
                    </p>
                    <p className="text-[12px] owino-money text-[#3AE0A5] font-medium">
                      {formatINR(activeBill.perPerson)} each
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setAddedKey(billSignature)}
                  className={`mt-2.5 w-full owino-tap-target rounded-[9px] text-[13px] font-semibold cursor-pointer transition-colors ${
                    isLogged
                      ? 'bg-[#1F1B17] text-[#3AE0A5] border border-[#3AE0A5]/35'
                      : 'owino-cta-primary'
                  }`}
                >
                  {isLogged
                    ? `Logged in ${activeBill.groupName}`
                    : mode === 'scan'
                    ? `Use ${formatINR(activeBill.amount)} split`
                    : `Preview bill in ${activeBill.groupName}`}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
