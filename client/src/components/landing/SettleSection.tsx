'use client';

import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, CheckCircle2, QrCode, RotateCcw } from 'lucide-react';
import TornReceipt from './TornReceipt';

type SettleStep = 'scan' | 'pending' | 'settled';

export default function SettleSection() {
  const [step, setStep] = useState<SettleStep>('scan');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let cancelled = false;
    let drawn = false;
    let observer: IntersectionObserver | null = null;

    const renderQr = async () => {
      if (drawn || cancelled) return;
      drawn = true;
      const { default: QRCode } = await import('qrcode');
      if (cancelled) return;
      // Deliberately non-payable informational string so scanning cannot initiate a UPI debit
      await QRCode.toCanvas(canvas, 'OWINO-EXAMPLE-NON-PAYABLE-GOA-TRIP', {
        width: 140,
        margin: 1,
        errorCorrectionLevel: 'M',
        color: {
          dark: '#0D1B17',
          light: '#F3F6F1',
        },
      });
    };

    if (typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) {
            observer?.disconnect();
            void renderQr();
          }
        },
        { rootMargin: '350px 0px' }
      );
      observer.observe(canvas);
    } else {
      void renderQr();
    }

    return () => {
      cancelled = true;
      observer?.disconnect();
    };
  }, []);

  return (
    <section
      id="story-settle"
      aria-labelledby="settle-heading"
      className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 lg:py-24 border-t border-[rgba(243,246,241,0.08)]"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
        {/* Left copy */}
        <div className="lg:col-span-5 space-y-4">
          <div className="inline-flex items-center gap-2 text-[13px] font-semibold text-[#3AE0A5] owino-money">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-[#146348] text-[#F3F6F1] border border-[#3AE0A5]/35 text-[11px]">
              04
            </span>
            <span>Settle</span>
          </div>

          <h2
            id="settle-heading"
            className="text-[30px] sm:text-[36px] lg:text-[42px] font-bold leading-[1.08] tracking-[-0.02em] text-[#F3F6F1]"
          >
            Scan, pay, confirm.
          </h2>

          <p className="text-[16px] sm:text-[17px] leading-[1.55] text-[#C8DBD3]">
            Pay friends directly inside Google Pay, PhonePe, Paytm, or BHIM, then confirm in Owino so both ledgers update with a clean receipt.
          </p>

          <p className="text-[15px] leading-[1.5] text-[#F6C453] font-medium">
            Owino never holds money, never links bank logins, and charges zero transfer fees.
          </p>

          <ul className="space-y-2.5 pt-1 text-[15px] text-[#F3F6F1]">
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="h-5 w-5 text-[#3AE0A5] shrink-0 mt-0.5" strokeWidth={1.9} aria-hidden="true" />
              <span>Pre-fills the payee UPI ID and exact rupee amount inside your app.</span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="h-5 w-5 text-[#3AE0A5] shrink-0 mt-0.5" strokeWidth={1.9} aria-hidden="true" />
              <span>Confirmed payments leave a dated Settled mark on both accounts.</span>
            </li>
          </ul>
        </div>

        {/* Right inside-the-app Settlements phone + Demo QR sheet + Paper Receipt */}
        <div className="lg:col-span-7 flex justify-center lg:justify-end">
          <div className="owino-phone-frame w-full max-w-[520px] p-3.5 sm:p-4">
            <div className="flex items-center justify-between gap-2 px-1.5 pb-3 pt-0.5 text-[12px]">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#F3F6F1]">
                <QrCode className="h-3.5 w-3.5 text-[#3AE0A5]" strokeWidth={1.9} aria-hidden="true" />
                <span>Settlements · Goa trip</span>
              </span>
              <div className="flex items-center gap-2">
                {step !== 'scan' && (
                  <button
                    type="button"
                    onClick={() => setStep('scan')}
                    className="min-h-[32px] inline-flex items-center gap-1 px-2.5 rounded-md bg-[#132620] border border-[rgba(243,246,241,0.12)] text-[11px] font-medium text-[#3AE0A5] hover:bg-[#19322A] transition-colors cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3" strokeWidth={1.9} aria-hidden="true" />
                    <span>Reset</span>
                  </button>
                )}
                <span className="rounded-md bg-[#132620] border border-[rgba(243,246,241,0.12)] px-2 py-0.5 text-[11px] font-medium text-[#C8DBD3]">
                  Example
                </span>
              </div>
            </div>

            {/* Settlement row header */}
            <div className="rounded-[12px] bg-[#0F201B] border border-[rgba(243,246,241,0.1)] px-3 py-2.5 mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[13px] min-w-0">
                <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border bg-[#FF7A6B]/16 text-[#FF9B90] border-[#FF7A6B]/30 text-[10px] font-semibold">
                  N
                </span>
                <span className="font-medium text-[#F3F6F1] truncate">Neha</span>
                <ArrowRight className="h-3.5 w-3.5 text-[#93AFA3] shrink-0" strokeWidth={1.8} aria-hidden="true" />
                <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border bg-[#3AE0A5]/18 text-[#3AE0A5] border-[#3AE0A5]/35 text-[10px] font-semibold">
                  A
                </span>
                <span className="font-medium text-[#F3F6F1] truncate">Aarav</span>
              </div>
              <span
                className={`text-[14px] font-bold owino-money shrink-0 ${
                  step === 'settled' ? 'text-[#3AE0A5]' : 'text-[#FF7A6B]'
                }`}
              >
                {step === 'settled' ? '₹0 due' : '₹4,500'}
              </span>
            </div>

            {/* Two-pane: Demo UPI QR sheet + Paper Receipt */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 items-center">
              <div className="rounded-[14px] bg-[#0F201B] border border-[rgba(243,246,241,0.1)] p-4 flex flex-col items-center text-center gap-2.5">
                <div className="rounded-lg bg-[#F3F6F1] p-1.5">
                  <canvas
                    ref={canvasRef}
                    width={140}
                    height={140}
                    aria-label="Non-payable demo QR illustration showing how UPI settlement QR codes appear"
                    className="rounded-[4px] bg-[#F3F6F1] block"
                  />
                </div>
                <p className="text-[12px] font-medium text-[#C8DBD3]">
                  Demo QR only · not payable
                </p>
              </div>

              <div aria-live="polite">
                <TornReceipt>
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-[12px] text-[#3A544B]">Neha pays Aarav</p>
                        <p className="text-[24px] font-bold owino-money text-[#0D1B17]">
                          ₹4,500
                        </p>
                      </div>
                      {step === 'settled' && (
                        <span
                          role="status"
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[6px] border-2 border-[#146348] text-[#146348] text-[12px] font-bold -rotate-3"
                        >
                          <Check className="h-3.5 w-3.5" strokeWidth={2.2} aria-hidden="true" />
                          <span>Settled</span>
                        </span>
                      )}
                    </div>

                    <p className="text-[13px] text-[#3A544B] leading-[1.45]">
                      {step === 'scan' &&
                        'Neha scans Aarav’s UPI QR in her payment app, then marks the transfer sent.'}
                      {step === 'pending' &&
                        'Marked paid by Neha. Waiting for Aarav to tap confirm inside Owino.'}
                      {step === 'settled' &&
                        'Aarav confirmed ₹4,500 received. Remaining owed back drops from ₹7,500 to ₹3,000.'}
                    </p>

                    {step === 'scan' && (
                      <button
                        type="button"
                        onClick={() => setStep('pending')}
                        className="owino-cta-primary w-full owino-tap-target px-3 rounded-[9px] text-[14px] font-semibold cursor-pointer"
                      >
                        1. Mark paid via UPI
                      </button>
                    )}

                    {step === 'pending' && (
                      <button
                        type="button"
                        onClick={() => setStep('settled')}
                        className="w-full owino-tap-target px-3 rounded-[9px] bg-[#0D1B17] text-[#3AE0A5] text-[14px] font-semibold hover:bg-[#132620] active:translate-y-[1px] transition-colors cursor-pointer"
                      >
                        2. Confirm ₹4,500 received
                      </button>
                    )}

                    {step === 'settled' && (
                      <div className="pt-2 border-t border-dashed border-[#B2C2B9] flex items-center justify-between gap-2 text-[12px] font-semibold text-[#146348]">
                        <span>Goa balance updated</span>
                        <span className="owino-money">Neha ₹0 owed</span>
                      </div>
                    )}
                  </div>
                </TornReceipt>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
