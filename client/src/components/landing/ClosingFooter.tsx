import React from 'react';
import Link from 'next/link';
import LandingAuthCta from './LandingAuthCta';

export default function ClosingFooter() {
  return (
    <footer className="border-t border-[#F3F7F2]/12 bg-[#081713]">
      {/* Final close band */}
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-[72px] lg:py-24 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div className="space-y-2 max-w-[42ch]">
          <h2 className="text-[28px] sm:text-[36px] font-bold leading-[1.12] tracking-[-0.02em] text-[#F3F7F2]">
            Sort the group bill in seconds.
          </h2>
          <p className="text-[16px] sm:text-[18px] text-[#CDE0D8]">
            Keep track of what you paid, what you spent, and settle peer-to-peer with UPI.
          </p>
        </div>

        <LandingAuthCta variant="footer" />
      </div>

      {/* Links + bottom padding so StickyMobileCta never covers footer links */}
      <div className="border-t border-[#F3F7F2]/10 max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-24 md:pb-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-[14px] text-[#CDE0D8]">
        <div className="space-y-1">
          <p className="owino-heading font-bold text-[16px] text-[#F3F7F2]">Owino</p>
          <p className="text-[#9BB7AC]">
            Expense splitting and spend ledger. Owino does not hold funds or process bank transfers.
          </p>
        </div>

        <nav aria-label="Footer links" className="flex flex-wrap items-center gap-x-5 gap-y-1">
          <Link href="/privacy" prefetch={false} className="owino-tap-target inline-flex items-center hover:text-[#2FD39A]">
            Privacy
          </Link>
          <Link href="/terms" prefetch={false} className="owino-tap-target inline-flex items-center hover:text-[#2FD39A]">
            Terms
          </Link>
          <Link href="/settings/delete" prefetch={false} className="owino-tap-target inline-flex items-center hover:text-[#2FD39A]">
            Delete account
          </Link>
          <Link href="/faq" prefetch={false} className="owino-tap-target inline-flex items-center hover:text-[#2FD39A]">
            FAQ
          </Link>
          <a href="mailto:support@owino.app" className="owino-tap-target inline-flex items-center hover:text-[#2FD39A]">
            Support
          </a>
        </nav>
      </div>
    </footer>
  );
}
