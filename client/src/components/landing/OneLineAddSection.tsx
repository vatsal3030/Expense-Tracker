'use client';

import React, { useMemo, useState } from 'react';
import { Car, Coffee, Home, Receipt, ShoppingBag, Utensils } from 'lucide-react';
import TornReceipt from './TornReceipt';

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

const KNOWN_GROUPS = ['goa', 'flat', 'manali', 'office'] as const;

const SAMPLE_PROMPTS = [
  'Dinner 3600 Goa',
  'Scooters 2400 Goa',
  'Chai 240 Goa',
] as const;

function parseOneLineMessage(input: string): ParsedQuickLine {
  const raw = input.replace(/\s+/g, ' ').trim();
  if (!raw) {
    return {
      description: 'Shared bill',
      amount: 0,
      category: 'General',
      groupName: 'Goa trip',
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

  let groupName = 'Goa trip';
  for (const g of KNOWN_GROUPS) {
    if (lowerWords.includes(g)) {
      groupName = `${g.charAt(0).toUpperCase()}${g.slice(1)} trip`;
      break;
    }
  }

  let desc = raw;
  if (matchedAmountStr) desc = desc.replace(matchedAmountStr, ' ');
  for (const g of KNOWN_GROUPS) {
    desc = desc.replace(new RegExp(`\\b${g}\\b`, 'gi'), ' ');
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
  const cls = 'h-4 w-4 text-[#0B1F1A] shrink-0';
  if (category === 'Food') return <Utensils className={cls} strokeWidth={1.75} aria-hidden="true" />;
  if (category === 'Stay') return <Home className={cls} strokeWidth={1.75} aria-hidden="true" />;
  if (category === 'Ride') return <Car className={cls} strokeWidth={1.75} aria-hidden="true" />;
  if (category === 'Groceries') {
    return <ShoppingBag className={cls} strokeWidth={1.75} aria-hidden="true" />;
  }
  if (category === 'Coffee') return <Coffee className={cls} strokeWidth={1.75} aria-hidden="true" />;
  return <Receipt className={cls} strokeWidth={1.75} aria-hidden="true" />;
}

function formatRupees(n: number): string {
  return `₹${n.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
}

export default function OneLineAddSection() {
  const [text, setText] = useState('Dinner 3600 Goa');
  const parsed = useMemo(() => parseOneLineMessage(text), [text]);

  return (
    <section
      id="how-it-works"
      className="max-w-[760px] mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-[72px] lg:py-24"
    >
      <div className="space-y-3 text-left sm:text-center">
        <h2 className="text-[28px] sm:text-[36px] font-bold leading-[1.12] tracking-[-0.02em] text-[#F3F7F2]">
          Add it in one line.
        </h2>
        <p className="text-[16px] sm:text-[18px] text-[#CDE0D8] max-w-[44ch] sm:mx-auto">
          Type it like a message. Owino spots the amount, category, and group before you even tap save.
        </p>
      </div>

      <div className="mt-7 space-y-4">
        <div>
          <label htmlFor="landing-one-line-input" className="block text-[14px] font-medium text-[#CDE0D8] mb-2">
            Type an expense (for example, &ldquo;Dinner 3600 Goa&rdquo;)
          </label>
          <input
            id="landing-one-line-input"
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={60}
            placeholder="Dinner 3600 Goa"
            className="w-full owino-tap-target px-4 py-2.5 rounded-[6px] bg-[#102B24] border border-[#F3F7F2]/25 text-[16px] text-[#F3F7F2] placeholder:text-[#84A196] focus:outline-none focus:border-[#2FD39A] transition-colors"
          />
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <span className="text-[13px] text-[#9BB7AC]">Try:</span>
            {SAMPLE_PROMPTS.map((sample) => (
              <button
                key={sample}
                type="button"
                onClick={() => setText(sample)}
                className={`owino-tap-target px-3 rounded-[10px] text-[13px] font-medium border transition-colors cursor-pointer ${
                  text.trim().toLowerCase() === sample.toLowerCase()
                    ? 'bg-[#2FD39A] text-[#0B1F1A] border-[#2FD39A] font-semibold'
                    : 'bg-transparent text-[#CDE0D8] border-[#F3F7F2]/20 hover:border-[#F3F7F2]/40'
                }`}
              >
                {sample}
              </button>
            ))}
          </div>
        </div>

        {/* Parsed output rendered as a live torn-paper receipt row */}
        <div aria-live="polite">
          <TornReceipt>
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <span className="h-9 w-9 rounded-[6px] bg-[#2FD39A]/30 flex items-center justify-center shrink-0">
                  {renderCategoryIcon(parsed.category)}
                </span>
                <div className="min-w-0">
                  <p className="text-[16px] font-semibold text-[#0B1F1A] truncate">
                    {parsed.description}
                  </p>
                  <p className="text-[13px] text-[#3B554D] truncate">
                    {parsed.category} · {parsed.groupName} · Example split (4 friends)
                  </p>
                </div>
              </div>

              <div className="text-right shrink-0">
                <p className="text-[17px] font-bold owino-money text-[#0B1F1A]">
                  {formatRupees(parsed.amount)}
                </p>
                <p className="text-[13px] owino-money text-[#0D6B4A] font-medium">
                  {formatRupees(parsed.perPerson)} each
                </p>
              </div>
            </div>
          </TornReceipt>
        </div>
      </div>
    </section>
  );
}
