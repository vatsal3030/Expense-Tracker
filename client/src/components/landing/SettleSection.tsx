'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Check, RotateCcw } from 'lucide-react';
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
        width: 148,
        margin: 1,
        errorCorrectionLevel: 'M',
        color: {
          dark: '#0B1F1A',
          light: '#F3F7F2',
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
    <section className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-[72px] lg:py-24 border-t border-[#F3F7F2]/10">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
        {/* Left copy */}
        <div className="lg:col-span-5 space-y-3.5">
          <h2 className="text-[28px] sm:text-[36px] font-bold leading-[1.12] tracking-[-0.02em] text-[#F3F7F2]">
            Scan, pay, confirm.
          </h2>
          <p className="text-[16px] sm:text-[18px] leading-[1.55] text-[#CDE0D8]">
            Pay friends directly inside Google Pay, PhonePe, Paytm, or BHIM, then confirm in Owino so both ledgers clear.
          </p>
          <p className="text-[16px] leading-[1.5] text-[#FFC247] font-medium">
            Owino never holds money, never links bank logins, and charges zero transfer fees.
          </p>
        </div>

        {/* Right interactive settlement preview */}
        <div className="lg:col-span-7">
          <div className="rounded-[14px] bg-[#102B24] border border-[#F3F7F2]/14 p-4 sm:p-6">
            <div className="flex items-center justify-between gap-2 mb-4">
              <p className="text-[14px] font-medium text-[#CDE0D8]">
                Example · Neha settles ₹4,500 to Aarav
              </p>
              {step !== 'scan' && (
                <button
                  type="button"
                  onClick={() => setStep('scan')}
                  className="owino-tap-target inline-flex items-center gap-1.5 px-2.5 rounded-[10px] text-[13px] font-medium text-[#2FD39A] hover:bg-[#0B1F1A] transition-colors cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                  <span>Reset</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
              {/* Step 1: Non-payable Demo QR */}
              <div className="rounded-[14px] bg-[#0B1F1A] border border-[#F3F7F2]/12 p-4 flex flex-col items-center text-center gap-2.5">
                <canvas
                  ref={canvasRef}
                  width={148}
                  height={148}
                  aria-label="Non-payable demo QR illustration showing how UPI settlement QR codes appear"
                  className="rounded-[6px] bg-[#F3F7F2]"
                />
                <p className="text-[16px] font-medium text-[#CDE0D8]">
                  Demo QR only · not payable
                </p>
              </div>

              {/* Step 2: Status & Receiver Confirmation Receipt */}
              <div>
                <TornReceipt>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-[13px] text-[#3B554D]">Neha pays Aarav</p>
                        <p className="text-[24px] font-bold owino-money text-[#0B1F1A]">
                          ₹4,500
                        </p>
                      </div>
                      {step === 'settled' && (
                        <span
                          role="status"
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[6px] border-2 border-[#0D6B4A] text-[#0D6B4A] text-[13px] font-bold -rotate-3"
                        >
                          <Check className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                          <span>Settled</span>
                        </span>
                      )}
                    </div>

                    <p className="text-[14px] text-[#3B554D] leading-[1.45]">
                      {step === 'scan' &&
                        'Neha scans Aarav’s UPI QR in her payment app, then marks the transfer sent.'}
                      {step === 'pending' &&
                        'Marked paid by Neha. Waiting for Aarav to tap confirm inside Owino.'}
                      {step === 'settled' &&
                        'Aarav confirmed ₹4,500 received. Remaining owed back to Aarav drops from ₹7,500 to ₹3,000.'}
                    </p>

                    {step === 'scan' && (
                      <button
                        type="button"
                        onClick={() => setStep('pending')}
                        className="w-full owino-tap-target px-4 rounded-[10px] bg-[#2FD39A] text-[#0B1F1A] text-[15px] font-semibold hover:bg-[#49DFAA] active:translate-y-[1px] transition-transform cursor-pointer"
                      >
                        1. Mark paid via UPI
                      </button>
                    )}

                    {step === 'pending' && (
                      <button
                        type="button"
                        onClick={() => setStep('settled')}
                        className="w-full owino-tap-target px-4 rounded-[10px] bg-[#0B1F1A] text-[#2FD39A] text-[15px] font-semibold hover:bg-[#102B24] active:translate-y-[1px] transition-colors cursor-pointer"
                      >
                        2. Confirm ₹4,500 received
                      </button>
                    )}

                    {step === 'settled' && (
                      <div className="pt-2 border-t border-dashed border-[#B7C7BE] flex items-center justify-between text-[13px] font-semibold text-[#0D6B4A]">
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
