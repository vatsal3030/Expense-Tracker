'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import {
  ArrowBack,
  Print,
  Share,
  Check,
  MenuBook,
  KeyboardArrowDown,
  KeyboardArrowUp,
  Shield,
  Gavel,
  HelpOutlined,
} from '@mui/icons-material';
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

  // ScrollSpy to track active heading in view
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
    if (typeof window !== 'undefined') {
      navigator.clipboard.writeText(window.location.href);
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
    <div className="min-h-screen bg-[#0A0D14] text-slate-100 flex flex-col font-sans selection:bg-emerald-500/30 selection:text-emerald-200">
      <SmoothScroll />
      {/* Top Utility Nav */}
      <header className="sticky top-0 z-40 bg-[#0A0D14]/90 backdrop-blur-md border-b border-slate-800/80 px-4 sm:px-8 py-3 print:hidden">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-white transition-colors bg-white/5 hover:bg-white/10 px-3 py-1.5 rounded-lg border border-white/5"
            >
              <ArrowBack sx={{ fontSize: 15 }} />
              <span>Back to Dashboard</span>
            </Link>

            <div className="h-4 w-px bg-slate-800 hidden sm:block" />

            {/* Document Switcher Tabs */}
            <nav className="hidden sm:flex items-center gap-1 text-xs">
              <Link
                href="/privacy"
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium transition-all ${
                  activeDocument === 'privacy'
                    ? 'bg-emerald-500/15 text-emerald-300 font-semibold border border-emerald-500/30'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
                }`}
              >
                <Shield sx={{ fontSize: 14 }} />
                <span>Privacy Policy</span>
              </Link>
              <Link
                href="/terms"
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium transition-all ${
                  activeDocument === 'terms'
                    ? 'bg-emerald-500/15 text-emerald-300 font-semibold border border-emerald-500/30'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
                }`}
              >
                <Gavel sx={{ fontSize: 14 }} />
                <span>Terms of Service</span>
              </Link>
              <Link
                href="/faq"
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium transition-all ${
                  activeDocument === 'faq'
                    ? 'bg-emerald-500/15 text-emerald-300 font-semibold border border-emerald-500/30'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
                }`}
              >
                <HelpOutlined sx={{ fontSize: 14 }} />
                <span>Help & FAQ</span>
              </Link>
            </nav>
          </div>

          {/* Quick Document Actions */}
          <div className="flex items-center gap-2">
            <button
              onClick={handleCopyLink}
              title="Copy link to document"
              className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-white px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/5 transition-all"
            >
              {copied ? <Check sx={{ fontSize: 14, color: '#10B981' }} /> : <Share sx={{ fontSize: 14 }} />}
              <span className="hidden md:inline">{copied ? 'Link Copied' : 'Share'}</span>
            </button>
            <button
              onClick={handlePrint}
              title="Print document or save as PDF"
              className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-white px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/5 transition-all"
            >
              <Print sx={{ fontSize: 14 }} />
              <span className="hidden md:inline">Print / PDF</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Document Body */}
      <div className="max-w-7xl mx-auto w-full px-4 sm:px-8 py-8 sm:py-12 flex-1">
        {/* Document Header */}
        <div className="mb-10 sm:mb-14 border-b border-slate-800 pb-8">
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-md bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-xs font-semibold uppercase tracking-wider mb-3">
            <MenuBook sx={{ fontSize: 14 }} />
            <span>{documentCategory}</span>
          </div>

          <h1 className="text-2xl sm:text-3xl md:text-4xl font-extrabold tracking-tight text-white mb-3">
            {title}
          </h1>

          <p className="text-sm sm:text-base text-slate-400 max-w-3xl leading-relaxed mb-5">
            {description}
          </p>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-mono text-slate-500">
            <div>
              <span className="text-slate-600">Effective:</span>{' '}
              <span className="text-slate-400 font-semibold">{effectiveDate}</span>
            </div>
            <div>
              <span className="text-slate-600">Last Reviewed:</span>{' '}
              <span className="text-slate-400 font-semibold">{lastUpdated}</span>
            </div>
            <div>
              <span className="text-slate-600">Document Version:</span>{' '}
              <span className="text-slate-400 font-semibold">v{version}</span>
            </div>
            <div>
              <span className="text-slate-600">Jurisdiction:</span>{' '}
              <span className="text-slate-400 font-semibold">Bengaluru, Karnataka, India</span>
            </div>
          </div>
        </div>

        {/* Mobile Collapsible TOC */}
        <div className="lg:hidden mb-8 print:hidden">
          <button
            onClick={() => setMobileTocOpen(!mobileTocOpen)}
            className="w-full flex items-center justify-between px-4 py-3 bg-[#121620] border border-slate-800 rounded-xl text-xs font-bold text-slate-300"
          >
            <span className="flex items-center gap-2">
              <MenuBook sx={{ fontSize: 16, color: '#10B981' }} />
              <span>On This Page ({toc.length} sections)</span>
            </span>
            {mobileTocOpen ? <KeyboardArrowUp sx={{ fontSize: 18 }} /> : <KeyboardArrowDown sx={{ fontSize: 18 }} />}
          </button>

          {mobileTocOpen && (
            <div className="mt-2 p-3 bg-[#121620] border border-slate-800 rounded-xl max-h-72 overflow-y-auto space-y-1">
              {toc.map((item) => (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  onClick={(e) => handleTocClick(e, item.id)}
                  className={`block text-xs py-1.5 px-2.5 rounded-lg transition-colors ${
                    activeSection === item.id
                      ? 'bg-emerald-500/15 text-emerald-300 font-semibold'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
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
          {/* Left Column: Sticky Table of Contents (Desktop) */}
          <aside className="hidden lg:block lg:col-span-4 sticky top-20 max-h-[calc(100vh-6rem)] overflow-y-auto pr-4 scrollbar-thin scrollbar-thumb-slate-800 print:hidden">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3 px-3">
              Table of Contents
            </div>
            <nav className="space-y-0.5 border-l border-slate-800/80 pl-2">
              {toc.map((item) => {
                const isActive = activeSection === item.id;
                return (
                  <a
                    key={item.id}
                    href={`#${item.id}`}
                    onClick={(e) => handleTocClick(e, item.id)}
                    className={`block text-xs py-1.5 px-3 rounded-md transition-all leading-normal ${
                      isActive
                        ? 'text-emerald-400 font-bold bg-emerald-500/10 border-l-2 -ml-2.5 border-emerald-500'
                        : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
                    }`}
                  >
                    {item.title}
                  </a>
                );
              })}
            </nav>

            {/* Related Policies Box */}
            <div className="mt-8 p-3.5 bg-[#121620]/60 border border-slate-800 rounded-xl text-xs space-y-2.5">
              <div className="font-bold text-slate-300">Related Legal Docs</div>
              <ul className="space-y-1.5 text-slate-400 text-[11.5px]">
                <li>
                  <Link href="/privacy" className="hover:text-emerald-400 transition-colors flex items-center gap-1.5">
                    <span>→</span> Privacy Policy (DPDP Act)
                  </Link>
                </li>
                <li>
                  <Link href="/terms" className="hover:text-emerald-400 transition-colors flex items-center gap-1.5">
                    <span>→</span> Terms of Service
                  </Link>
                </li>
                <li>
                  <Link href="/faq" className="hover:text-emerald-400 transition-colors flex items-center gap-1.5">
                    <span>→</span> Security & Trust FAQs
                  </Link>
                </li>
              </ul>
            </div>
          </aside>

          {/* Right Column: Main Reading Document */}
          <main className="lg:col-span-8 max-w-[760px] w-full text-slate-300 leading-relaxed space-y-10 text-[15.5px] print:text-black print:max-w-none">
            {children}
          </main>
        </div>
      </div>

      {/* Document Footer */}
      <footer className="border-t border-slate-800/80 bg-[#07090E] px-4 sm:px-8 py-10 mt-16 print:border-black">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6 text-xs text-slate-500">
          <div className="space-y-1 text-center md:text-left">
            <p className="font-bold text-slate-400">Owino FairShare Technologies Private Limited</p>
            <p>Corporate Identity & Ledger Transparency • FinTech Innovation Center, Bengaluru 560034</p>
            <p>
              Statutory Grievance & Legal Inquiries:{' '}
              <a href="mailto:support@fairshare.io" className="text-emerald-500 hover:underline">
                support@fairshare.io
              </a>
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-4 text-xs font-medium">
            <Link href="/privacy" className="hover:text-emerald-400 transition-colors">
              Privacy Policy
            </Link>
            <span>•</span>
            <Link href="/terms" className="hover:text-emerald-400 transition-colors">
              Terms of Service
            </Link>
            <span>•</span>
            <Link href="/faq" className="hover:text-emerald-400 transition-colors">
              FAQ
            </Link>
            <span>•</span>
            <Link href="/dashboard" className="text-emerald-400 font-bold hover:underline">
              Return to App
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
