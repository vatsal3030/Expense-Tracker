'use client';

import React, { useMemo, useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import TornReceipt from './TornReceipt';

const PRESET_AMOUNTS = [1000, 3600, 18000] as const;

function computeEqualShares(amountRupees: number, count: number): number[] {
  const safeCount = Math.max(2, Math.min(8, Math.round(count)));
  const totalPaise = Math.max(0, Math.round(amountRupees * 100));
  const basePaise = Math.floor(totalPaise / safeCount);
  const remainderPaise = totalPaise % safeCount;

  const shares: number[] = [];
  for (let i = 0; i < safeCount; i++) {
    const sharePaise = basePaise + (i < remainderPaise ? 1 : 0);
    shares.push(sharePaise / 100);
  }
  return shares;
}

function formatINRDecimal(value: number): string {
  const hasDecimals = Math.round(value * 100) % 100 !== 0;
  return `₹${value.toLocaleString('en-IN', {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  })}`;
}

export default function SplitCalculatorSection() {
  const [rawAmount, setRawAmount] = useState<string>('18000');
  const [friendsCount, setFriendsCount] = useState<number>(4);

  const numericAmount = useMemo(() => {
    const parsed = parseFloat(rawAmount);
    if (!Number.isFinite(parsed) || parsed < 0) return 0;
    return Math.min(1000000, Math.round(parsed * 100) / 100);
  }, [rawAmount]);

  const shares = useMemo(
    () => computeEqualShares(numericAmount, friendsCount),
    [numericAmount, friendsCount]
  );

  const sumShares = useMemo(
    () => Math.round(shares.reduce((acc, s) => acc + Math.round(s * 100), 0)) / 100,
    [shares]
  );

  return (
    <section
      id="calculator"
      className="max-w-[960px] mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-[72px] lg:py-24 border-t border-[#F3F7F2]/10"
    >
      <div className="space-y-2.5 max-w-[46ch] mb-6 sm:mb-8">
        <h2 className="text-[28px] sm:text-[36px] font-bold leading-[1.12] tracking-[-0.02em] text-[#F3F7F2]">
          Try it yourself.
        </h2>
        <p className="text-[16px] sm:text-[18px] text-[#CDE0D8]">
          Change the bill total and number of friends. Equal splits account for every single rupee cleanly.
        </p>
      </div>

      <div className="rounded-[14px] bg-[#102B24] border border-[#F3F7F2]/14 p-4 sm:p-6">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
          {/* Controls */}
          <div className="md:col-span-6 space-y-4">
            <div>
              <label htmlFor="calc-bill-amount" className="block text-[14px] font-medium text-[#CDE0D8] mb-2">
                Bill amount (₹)
              </label>
              <input
                id="calc-bill-amount"
                type="number"
                inputMode="decimal"
                min={0}
                max={1000000}
                step="any"
                value={rawAmount}
                onChange={(e) => setRawAmount(e.target.value)}
                className="w-full owino-tap-target px-3.5 rounded-[6px] bg-[#0B1F1A] border border-[#F3F7F2]/25 text-[18px] font-semibold owino-money text-[#F3F7F2] focus:outline-none focus:border-[#2FD39A]"
              />
              <div className="mt-2 flex flex-wrap gap-2">
                {PRESET_AMOUNTS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setRawAmount(String(preset))}
                    className={`owino-tap-target px-3 rounded-[10px] text-[13px] font-medium border owino-money cursor-pointer transition-colors ${
                      numericAmount === preset
                        ? 'bg-[#2FD39A] text-[#0B1F1A] border-[#2FD39A] font-semibold'
                        : 'text-[#CDE0D8] border-[#F3F7F2]/20 hover:border-[#F3F7F2]/40'
                    }`}
                  >
                    ₹{preset.toLocaleString('en-IN')}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span id="calc-friends-label" className="block text-[14px] font-medium text-[#CDE0D8] mb-2">
                Friends splitting equally
              </span>
              <div className="inline-flex items-center gap-3">
                <button
                  type="button"
                  aria-label="Fewer friends"
                  disabled={friendsCount <= 2}
                  onClick={() => setFriendsCount((c) => Math.max(2, c - 1))}
                  className="h-11 w-11 inline-flex items-center justify-center rounded-[10px] bg-[#0B1F1A] border border-[#F3F7F2]/20 text-[#F3F7F2] disabled:opacity-40 cursor-pointer hover:border-[#2FD39A] transition-colors"
                >
                  <Minus className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                </button>
                <span
                  aria-labelledby="calc-friends-label"
                  className="w-12 text-center text-[20px] font-bold owino-money text-[#F3F7F2]"
                >
                  {friendsCount}
                </span>
                <button
                  type="button"
                  aria-label="More friends"
                  disabled={friendsCount >= 8}
                  onClick={() => setFriendsCount((c) => Math.min(8, c + 1))}
                  className="h-11 w-11 inline-flex items-center justify-center rounded-[10px] bg-[#0B1F1A] border border-[#F3F7F2]/20 text-[#F3F7F2] disabled:opacity-40 cursor-pointer hover:border-[#2FD39A] transition-colors"
                >
                  <Plus className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>

          {/* Instant Output */}
          <div className="md:col-span-6" aria-live="polite">
            <TornReceipt>
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-dashed border-[#B7C7BE]">
                  <span className="text-[14px] font-bold text-[#0B1F1A]">
                    Equal split ({friendsCount} friends)
                  </span>
                  <span className="text-[14px] font-bold owino-money text-[#0D6B4A]">
                    {formatINRDecimal(shares[0] ?? 0)} / person
                  </span>
                </div>

                <ul className="divide-y divide-[#D7E2DB]">
                  {shares.map((share, idx) => (
                    <li
                      key={idx}
                      className="py-1 flex items-center justify-between text-[14px]"
                    >
                      <span className="text-[#3B554D]">
                        {idx === 0 ? 'Person 1 (You)' : `Friend ${idx + 1}`}
                      </span>
                      <span className="font-semibold owino-money text-[#0B1F1A]">
                        {formatINRDecimal(share)}
                      </span>
                    </li>
                  ))}
                </ul>

                <div className="pt-1.5 border-t border-dashed border-[#B7C7BE] flex items-center justify-between text-[13px] font-semibold text-[#0B1F1A]">
                  <span>Shares always add up</span>
                  <span className="owino-money text-[#0D6B4A]">
                    Total {formatINRDecimal(sumShares)}
                  </span>
                </div>
              </div>
            </TornReceipt>
          </div>
        </div>
      </div>
    </section>
  );
}
