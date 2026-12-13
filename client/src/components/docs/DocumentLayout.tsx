'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  HelpCircle,
  Printer,
  Scale,
  Share2,
  Shield,
} from 'lucide-react';
import SmoothScroll from '@/components/animation/SmoothScroll';

export interface TocItem {
  id: string;
  title: string;
  level?: 1 | 2;
}

export interface DocumentLayoutProps {
  title: string;
  description: string;
  effectiveDate?: string;
  lastUpdated?: string;
  version?: string;
  documentCategory: string;
  toc: TocItem[];
  activeDocument: 'privacy' | 'terms' | 'faq';
  children: React.ReactNode;
}

export default function DocumentLayout({
  title,
  description,
  effectiveDate = 'October 2026',
  lastUpdated = 'November 2026',
  version = '2.4',
  documentCategory,
  toc,
  activeDocument,
  children,
}: DocumentLayoutProps) {
  const [activeSection, setActiveSection] = useState<string>(toc[0]?.id || '');
  const [copied, setCopied] = useState(false);
  const [mobileTocOpen, setMobileTocOpen] = useState(false);
  const isScrollingRef = useRef(false);

  useEffect(() => {
    const handleScroll = () => {
      if (isScrollingRef.current) return;
      const scrollPosition = window.scrollY + 140;

      for (let i = toc.length - 1; i >= 0; i--) {
        const el = document.getElementById(toc[i].id);
        if (el && el.offsetTop <= scrollPosition) {
          setActiveSection(toc[i].id);
          break;
        }
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, [toc]);

  const handleTocClick = (e: React.MouseEvent<HTMLAnchorElement>, id: string) => {
    e.preventDefault();
    setActiveSection(id);
    setMobileTocOpen(false);

    const el = document.getElementById(id);
    if (el) {
      isScrollingRef.current = true;
      const yOffset = -90;
      const y = el.getBoundingClientRect().top + window.pageYOffset + yOffset;
      window.scrollTo({ top: y, behavior: 'smooth' });
      history.replaceState(null, '', `#${id}`);
      setTimeout(() => {
        isScrollingRef.current = false;
      }, 700);
    }
  };

  const handleCopyLink = () => {
    if (typeof window !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(window.location.href).catch(() => {});
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handlePrint = () => {
    if (typeof window !== 'undefined') {
      window.print();
    }
  };

  return (
    <div className="owino-doc-root min-h-screen bg-[#060608] text-[#F5F5F7] flex flex-col font-sans print:bg-white print:text-[#111827]">
      <SmoothScroll />

      {/* Print-only formal corporate header */}
      <div className="hidden print:flex items-center justify-between border-b-2 border-[#111827] pb-3 mb-5">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#065F46]">
            Owino FairShare Official Document
          </p>
          <p className="text-xs text-[#4B5563]">
            Owino FairShare Technologies Private Limited · Bengaluru, Karnataka, India
          </p>
        </div>
        <div className="text-right text-[10px] font-mono text-[#4B5563]">
          <p>v{version} · Reviewed {lastUpdated}</p>
          <p>owino-app.vercel.app</p>
        </div>
      </div>

      {/* Top Utility Nav */}
      <header className="sticky top-0 z-40 bg-[#060608]/90 backdrop-blur-xl border-b border-white/[0.08] px-4 sm:px-8 py-3 print:hidden">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              href="/dashboard"
              className="inline-flex min-h-[38px] items-center gap-1.5 text-xs font-semibold text-[#A1A1AA] hover:text-[#F5F5F7] transition-colors bg-[#141418] hover:bg-[#1B1B21] px-3 py-1.5 rounded-lg border border-white/[0.09]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to Dashboard</span>
            </Link>

            <div className="h-4 w-px bg-white/[0.10] hidden sm:block" />

            <nav className="hidden sm:flex items-center gap-1.5 text-xs">
              <Link
                href="/privacy"
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-medium transition-colors ${
                  activeDocument === 'privacy'
                    ? 'bg-[#10B981]/14 text-[#34D399] font-semibold border border-[#10B981]/30'
                    : 'text-[#A1A1AA] hover:text-[#F5F5F7] hover:bg-white/[0.05]'
                }`}
              >
                <Shield className="h-3.5 w-3.5" />
                <span>Privacy Policy</span>
              </Link>
              <Link
                href="/terms"
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-medium transition-colors ${
                  activeDocument === 'terms'
                    ? 'bg-[#10B981]/14 text-[#34D399] font-semibold border border-[#10B981]/30'
                    : 'text-[#A1A1AA] hover:text-[#F5F5F7] hover:bg-white/[0.05]'
                }`}
              >
                <Scale className="h-3.5 w-3.5" />
                <span>Terms of Service</span>
              </Link>
              <Link
                href="/faq"
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-medium transition-colors ${
                  activeDocument === 'faq'
                    ? 'bg-[#10B981]/14 text-[#34D399] font-semibold border border-[#10B981]/30'
                    : 'text-[#A1A1AA] hover:text-[#F5F5F7] hover:bg-white/[0.05]'
                }`}
              >
                <HelpCircle className="h-3.5 w-3.5" />
                <span>Help &amp; FAQ</span>
              </Link>
            </nav>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyLink}
              title="Copy link to document"
              className="inline-flex min-h-[38px] items-center gap-1.5 text-xs text-[#A1A1AA] hover:text-[#F5F5F7] px-3 py-1.5 rounded-xl bg-[#141418] hover:bg-[#1B1B21] border border-white/[0.09] transition-colors cursor-pointer"
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-[#34D399]" />
              ) : (
                <Share2 className="h-3.5 w-3.5" />
              )}
              <span className="hidden md:inline">{copied ? 'Link Copied' : 'Share'}</span>
            </button>
            <button
              type="button"
              onClick={handlePrint}
              title="Print document or save as PDF"
              className="inline-flex min-h-[38px] items-center gap-1.5 text-xs text-[#A1A1AA] hover:text-[#F5F5F7] px-3 py-1.5 rounded-xl bg-[#141418] hover:bg-[#1B1B21] border border-white/[0.09] transition-colors cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Print / PDF</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Document Body */}
      <div className="max-w-7xl mx-auto w-full px-4 sm:px-8 py-6 sm:py-10 print:p-0 print:max-w-none flex-1">
        <div className="mb-8 sm:mb-10 border-b border-white/[0.09] print:border-[#D1D5DB] pb-6 sm:pb-8 print:mb-6 print:pb-4">
          <div className="owino-doc-badge inline-flex items-center gap-2 px-3 py-1 rounded-md bg-[#10B981]/12 text-[#34D399] border border-[#10B981]/30 text-xs font-semibold uppercase tracking-wider mb-3">
            <BookOpen className="h-3.5 w-3.5" />
            <span>{documentCategory}</span>
          </div>

          <h1 className="text-2xl sm:text-3xl md:text-4xl font-extrabold tracking-tight text-[#F5F5F7] print:text-[#111827] mb-3 font-heading">
            {title}
          </h1>

          <p className="text-sm sm:text-base text-[#B4B4BC] print:text-[#374151] max-w-3xl leading-relaxed mb-5">
            {description}
          </p>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-mono text-[#8A8A94] print:text-[#4B5563]">
            <div>
              <span className="text-[#71717A] print:text-[#6B7280]">Effective:</span>{' '}
              <span className="text-[#D4D4D8] print:text-[#111827] font-semibold">{effectiveDate}</span>
            </div>
            <div>
              <span className="text-[#71717A] print:text-[#6B7280]">Last Reviewed:</span>{' '}
              <span className="text-[#D4D4D8] print:text-[#111827] font-semibold">{lastUpdated}</span>
            </div>
            <div>
              <span className="text-[#71717A] print:text-[#6B7280]">Document Version:</span>{' '}
              <span className="text-[#D4D4D8] print:text-[#111827] font-semibold">v{version}</span>
            </div>
            <div>
              <span className="text-[#71717A] print:text-[#6B7280]">Jurisdiction:</span>{' '}
              <span className="text-[#D4D4D8] print:text-[#111827] font-semibold">Bengaluru, Karnataka, India</span>
            </div>
          </div>
        </div>

        {/* Mobile Collapsible TOC */}
        <div className="lg:hidden mb-8 print:hidden">
          <button
            type="button"
            onClick={() => setMobileTocOpen((prev) => !prev)}
            className="w-full min-h-[44px] flex items-center justify-between px-4 py-3 bg-[#0D0D10] border border-white/[0.09] rounded-xl text-xs font-bold text-[#F5F5F7] cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-[#34D399]" />
              <span>On This Page ({toc.length} sections)</span>
            </span>
            {mobileTocOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>

          {mobileTocOpen && (
            <div className="mt-2 p-3 bg-[#0D0D10] border border-white/[0.09] rounded-xl max-h-72 overflow-y-auto space-y-1">
              {toc.map((item) => (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  onClick={(e) => handleTocClick(e, item.id)}
                  className={`block text-xs py-2 px-3 rounded-lg transition-colors ${
                    activeSection === item.id
                      ? 'bg-[#10B981]/14 text-[#34D399] font-semibold'
                      : 'text-[#A1A1AA] hover:text-[#F5F5F7] hover:bg-white/[0.05]'
                  }`}
                >
                  {item.title}
                </a>
              ))}
            </div>
          )}
        </div>

        {/* Two-Column Grid: TOC + Reading Column */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          <aside className="hidden lg:block lg:col-span-4 sticky top-20 max-h-[calc(100vh-6rem)] overflow-y-auto pr-4 print:hidden">
            <div className="text-xs font-bold uppercase tracking-wider text-[#8A8A94] mb-3 px-3 font-heading">
              Table of Contents
            </div>
            <nav className="space-y-0.5 border-l border-white/[0.09] pl-2">
              {toc.map((item) => {
                const isActive = activeSection === item.id;
                return (
                  <a
                    key={item.id}
                    href={`#${item.id}`}
                    onClick={(e) => handleTocClick(e, item.id)}
                    className={`block text-xs py-1.5 px-3 rounded-lg transition-colors leading-normal ${
                      isActive
                        ? 'text-[#34D399] font-bold bg-[#10B981]/10 border-l-2 -ml-2.5 border-[#10B981]'
                        : 'text-[#A1A1AA] hover:text-[#F5F5F7] hover:bg-white/[0.04]'
                    }`}
                  >
                    {item.title}
                  </a>
                );
              })}
            </nav>

            <div className="mt-8 p-4 bg-[#0D0D10] border border-white/[0.09] rounded-xl text-xs space-y-2.5">
              <div className="font-bold text-[#F5F5F7] font-heading">Related Legal Docs</div>
              <ul className="space-y-2 text-[#A1A1AA] text-xs">
                <li>
                  <Link href="/privacy" className="hover:text-[#34D399] transition-colors flex items-center gap-1.5">
                    <span>→</span> Privacy Policy (DPDP Act)
                  </Link>
                </li>
                <li>
                  <Link href="/terms" className="hover:text-[#34D399] transition-colors flex items-center gap-1.5">
                    <span>→</span> Terms of Service
                  </Link>
                </li>
                <li>
                  <Link href="/faq" className="hover:text-[#34D399] transition-colors flex items-center gap-1.5">
                    <span>→</span> Security &amp; Trust FAQs
                  </Link>
                </li>
              </ul>
            </div>
          </aside>

          <main className="lg:col-span-8 max-w-[760px] w-full text-[#B4B4BC] leading-relaxed space-y-8 text-[15px] print:col-span-12 print:text-[#1F2937] print:max-w-none print:space-y-6">
            {children}
          </main>
        </div>
      </div>

      {/* Document Footer */}
      <footer className="border-t border-white/[0.08] bg-[#0D0D10] px-4 sm:px-8 py-8 mt-12 print:bg-white print:border-[#D1D5DB] print:px-0 print:py-4 print:mt-8">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6 text-xs text-[#8A8A94] print:text-[#4B5563]">
          <div className="space-y-1 text-center md:text-left">
            <p className="font-bold text-[#F5F5F7] print:text-[#111827]">Owino Technologies Private Limited</p>
            <p>Corporate Identity &amp; Ledger Transparency • FinTech Innovation Center, Bengaluru 560034</p>
            <p>
              Statutory Grievance &amp; Legal Inquiries:{' '}
              <a href="mailto:support@owino.app" className="text-[#34D399] print:text-[#065F46] hover:underline">
                support@owino.app
              </a>
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-4 text-xs font-medium print:hidden">
            <Link href="/privacy" className="hover:text-[#F5F5F7] transition-colors">
              Privacy Policy
            </Link>
            <span>•</span>
            <Link href="/terms" className="hover:text-[#F5F5F7] transition-colors">
              Terms of Service
            </Link>
            <span>•</span>
            <Link href="/faq" className="hover:text-[#F5F5F7] transition-colors">
              FAQ
            </Link>
            <span>•</span>
            <Link href="/dashboard" className="text-[#34D399] font-bold hover:underline">
              Return to App
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
