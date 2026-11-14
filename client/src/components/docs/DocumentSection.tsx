'use client';

import React from 'react';
import { Tag } from '@mui/icons-material';

interface DocumentSectionProps {
  id: string;
  title: string;
  children: React.ReactNode;
}

export function DocumentSection({ id, title, children }: DocumentSectionProps) {
  return (
    <section id={id} className="scroll-mt-24 space-y-4 pt-2">
      <div className="group flex items-center gap-2">
        <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
          {title}
        </h2>
        <a
          href={`#${id}`}
          aria-label={`Link to section ${title}`}
          className="opacity-0 group-hover:opacity-100 text-slate-500 hover:text-emerald-400 transition-opacity"
        >
          <Tag sx={{ fontSize: 18 }} />
        </a>
      </div>
      <div className="space-y-4 text-slate-300 leading-relaxed font-normal">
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
      border: 'border-emerald-500/30',
      bg: 'bg-emerald-500/5',
      badgeBg: 'bg-emerald-500/15',
      badgeText: 'text-emerald-300',
      defaultTitle: 'Notice for Data Principals',
    },
    notice: {
      border: 'border-blue-500/30',
      bg: 'bg-blue-500/5',
      badgeBg: 'bg-blue-500/15',
      badgeText: 'text-blue-300',
      defaultTitle: 'Key Obligation',
    },
    warning: {
      border: 'border-amber-500/30',
      bg: 'bg-amber-500/5',
      badgeBg: 'bg-amber-500/15',
      badgeText: 'text-amber-300',
      defaultTitle: 'Important Limitation of Liability',
    },
    grievance: {
      border: 'border-purple-500/30',
      bg: 'bg-purple-500/5',
      badgeBg: 'bg-purple-500/15',
      badgeText: 'text-purple-300',
      defaultTitle: 'Statutory Grievance Redressal',
    },
  }[type];

  return (
    <div className={`p-4 sm:p-5 rounded-xl border ${styles.border} ${styles.bg} my-5 space-y-2 text-sm`}>
      <div className="font-bold text-white flex items-center gap-2">
        <span className={`px-2 py-0.5 rounded text-[11px] font-bold uppercase tracking-wider ${styles.badgeBg} ${styles.badgeText}`}>
          {title || styles.defaultTitle}
        </span>
      </div>
      <div className="text-slate-300 leading-relaxed">
        {children}
      </div>
    </div>
  );
}

