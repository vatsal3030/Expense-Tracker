import React from 'react';
import Link from 'next/link';
import LandingAuthCta from './LandingAuthCta';

export default function ClosingFooter() {
  return (
    <footer className="border-t border-[rgba(243,246,241,0.1)] bg-[#091310]">
      {/* Final close band */}
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div className="space-y-2 max-w-[42ch]">
          <h2 className="text-[28px] sm:text-[36px] font-bold leading-[1.12] tracking-[-0.02em] text-[#F3F6F1]">
            Sort the group bill in seconds.
          </h2>
          <p className="text-[16px] sm:text-[17px] text-[#C8DBD3]">
            Track what you paid, see what you actually spent, and settle directly by UPI.
          </p>
        </div>

        <LandingAuthCta variant="footer" />
      </div>

      {/* Links + bottom padding so StickyMobileCta never covers footer links */}
      <div className="border-t border-[rgba(243,246,241,0.08)] max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-24 md:pb-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-[14px] text-[#C8DBD3]">
        <div className="space-y-1">
          <p className="owino-heading font-bold text-[16px] text-[#F3F6F1]">Owino</p>
          <p className="text-[#93AFA3]">
            Expense splitting and spend ledger. Owino does not hold funds or process bank transfers. Support:{' '}
            <a href="mailto:vatsalvadgama06@gmail.com" className="text-[#C8DBD3] hover:text-[#3AE0A5] underline underline-offset-2">
              vatsalvadgama06@gmail.com
            </a>
          </p>
        </div>

        <nav aria-label="Footer links" className="flex flex-wrap items-center gap-x-5 gap-y-1">
          <Link href="/privacy" prefetch={false} className="owino-tap-target inline-flex items-center hover:text-[#3AE0A5] transition-colors">
            Privacy
          </Link>
          <Link href="/terms" prefetch={false} className="owino-tap-target inline-flex items-center hover:text-[#3AE0A5] transition-colors">
            Terms
          </Link>
          <Link href="/faq" prefetch={false} className="owino-tap-target inline-flex items-center hover:text-[#3AE0A5] transition-colors">
            FAQ
          </Link>
          <a href="mailto:vatsalvadgama06@gmail.com" className="owino-tap-target inline-flex items-center hover:text-[#3AE0A5] transition-colors">
            Support
          </a>
        </nav>
      </div>
    </footer>
  );
}
