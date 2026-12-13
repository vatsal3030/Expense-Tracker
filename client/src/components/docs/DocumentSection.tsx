'use client';

import React from 'react';
import { Hash } from 'lucide-react';

interface DocumentSectionProps {
  id: string;
  title: string;
  children: React.ReactNode;
}

export function DocumentSection({ id, title, children }: DocumentSectionProps) {
  return (
    <section id={id} className="owino-doc-section scroll-mt-24 space-y-4 pt-2 print:space-y-2.5">
      <div className="group flex items-center gap-2">
        <h2 className="text-xl sm:text-2xl font-bold text-[#F5F5F7] print:text-[#111827] tracking-tight">
          {title}
        </h2>
        <a
          href={`#${id}`}
          aria-label={`Link to section ${title}`}
          className="opacity-0 group-hover:opacity-100 text-[#8A8A94] hover:text-[#34D399] transition-opacity print:hidden"
        >
          <Hash className="h-4 w-4" />
        </a>
      </div>
      <div className="space-y-4 text-[#B4B4BC] print:text-[#1F2937] leading-relaxed font-normal">
        {children}
      </div>
    </section>
  );
}

interface DocumentCalloutProps {
  type?: 'info' | 'notice' | 'warning' | 'grievance';
  title?: string;
  children: React.ReactNode;
}

export function DocumentCallout({ type = 'info', title, children }: DocumentCalloutProps) {
  const styles = {
    info: {
      border: 'border-[#10B981]/30',
      bg: 'bg-[#10B981]/[0.06]',
      badgeBg: 'bg-[#10B981]/15',
      badgeText: 'text-[#34D399]',
      defaultTitle: 'Notice for Data Principals',
    },
    notice: {
      border: 'border-[#818CF8]/30',
      bg: 'bg-[#818CF8]/[0.06]',
      badgeBg: 'bg-[#818CF8]/15',
      badgeText: 'text-[#818CF8]',
      defaultTitle: 'Key Obligation',
    },
    warning: {
      border: 'border-[#FBBF24]/30',
      bg: 'bg-[#FBBF24]/[0.06]',
      badgeBg: 'bg-[#FBBF24]/15',
      badgeText: 'text-[#FBBF24]',
      defaultTitle: 'Important Limitation of Liability',
    },
    grievance: {
      border: 'border-[#FB7185]/30',
      bg: 'bg-[#FB7185]/[0.06]',
      badgeBg: 'bg-[#FB7185]/15',
      badgeText: 'text-[#FDA4AF]',
      defaultTitle: 'Statutory Grievance Redressal',
    },
  }[type];

  return (
    <div className={`owino-doc-callout p-4 sm:p-5 rounded-xl border ${styles.border} ${styles.bg} my-5 space-y-2 text-sm print:rounded-lg print:p-3.5`}>
      <div className="font-bold text-[#F5F5F7] print:text-[#111827] flex items-center gap-2">
        <span className={`owino-doc-badge px-2.5 py-0.5 rounded-md text-[11px] font-bold uppercase tracking-wider ${styles.badgeBg} ${styles.badgeText}`}>
          {title || styles.defaultTitle}
        </span>
      </div>
      <div className="text-[#D4D4D8] print:text-[#1F2937] leading-relaxed">
        {children}
      </div>
    </div>
  );
}
