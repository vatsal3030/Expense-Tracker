'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  CheckCircle2,
  CloudUpload,
  MessageSquarePlus,
  QrCode,
  Scale,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import MarketingLayout from '@/components/layout/MarketingLayout';

interface FeedbackNote {
  id: string;
  author: string;
  category: string;
  comment: string;
  submittedAt: string;
}

const VERIFIED_CAPABILITIES = [
  {
    title: 'Greedy DAG Debt Simplification',
    category: 'Math Engine',
    detail:
      'Matches largest debtors with largest creditors to reduce redundant group transfers by up to 70% while conserving zero sum.',
    icon: Scale,
  },
  {
    title: 'Direct NPCI UPI 2.0 QR Settlements',
    category: 'Settlements',
    detail:
      'Generates local UPI deep-link QR codes encoding payee VPA and exact net balance with zero platform fees.',
    icon: QrCode,
  },
  {
    title: '1-Click Splitwise CSV Importer',
    category: 'Migration',
    detail:
      'Parses exported Splitwise CSV ledgers, maps members, and imports historical expenses without artificial daily entry caps.',
    icon: CloudUpload,
  },
  {
    title: 'Non-Custodial & DPDP 2023 Aligned',
    category: 'Security & Privacy',
    detail:
      'Owino never holds funds or deploys third-party ad trackers. Row-level membership checks protect every group ledger.',
    icon: ShieldCheck,
  },
];

export default function ReviewsPage() {
  const [modalOpen, setModalOpen] = useState(false);
  const [authorName, setAuthorName] = useState('');
  const [category, setCategory] = useState('Roommates');
  const [comment, setComment] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [sessionNotes, setSessionNotes] = useState<FeedbackNote[]>([]);

  const handleFeedbackSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!authorName.trim() || !comment.trim()) return;

    const note: FeedbackNote = {
      id: Date.now().toString(),
      author: authorName.trim(),
      category,
      comment: comment.trim(),
      submittedAt: 'Saved in current session',
    };

    setSessionNotes((prev) => [note, ...prev]);
    setSubmitted(true);
    setTimeout(() => {
      setSubmitted(false);
      setModalOpen(false);
      setAuthorName('');
      setComment('');
    }, 1500);
  };

  return (
    <MarketingLayout>
      <div className="space-y-8 sm:space-y-10 max-w-4xl mx-auto">
        <div className="text-center space-y-3 pt-1">
          <div className="inline-flex items-center gap-2 rounded-md bg-[#10B981]/12 border border-[#10B981]/30 px-3 py-1 text-xs font-semibold text-[#34D399]">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Verified Capabilities &amp; Community Feedback</span>
          </div>

          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-[#F5F5F7]">
            Built on Measurable Guarantees.
            <br />
            <span className="text-[#A1A1AA]">Honest Engineering, Zero Hype.</span>
          </h1>

          <p className="text-sm sm:text-base text-[#A1A1AA] leading-relaxed max-w-2xl mx-auto">
            We do not publish synthetic star ratings or invented user counts. Explore Owino’s core architectural guarantees below or share feedback directly with the team.
          </p>

          <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#10B981] hover:bg-[#34D399] text-[#04110B] px-5 text-xs font-bold shadow-[0_0_20px_-4px_rgba(16,185,129,0.45)] transition-colors cursor-pointer"
            >
              <MessageSquarePlus className="h-4 w-4" />
              <span>Share Product Feedback</span>
            </button>
            <a
              href="mailto:support@owino.app?subject=Owino%20Product%20Feedback"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#141418] hover:bg-[#1B1B21] border border-white/[0.12] px-5 text-xs font-semibold text-[#F5F5F7] transition-colors"
            >
              <span>Email support@owino.app</span>
            </a>
          </div>
        </div>

        {/* Verified Guarantees Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {VERIFIED_CAPABILITIES.map((cap) => {
            const Icon = cap.icon;
            return (
              <div
                key={cap.title}
                className="rounded-xl bg-[#0D0D10] border border-white/[0.09] p-5 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#10B981]/12 border border-[#10B981]/30 text-[#34D399]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className="rounded-full bg-[#141418] border border-white/[0.09] px-2.5 py-0.5 text-[10px] font-semibold text-[#B4B4BC]">
                    {cap.category}
                  </span>
                </div>
                <h2 className="text-base font-bold text-[#F5F5F7]">{cap.title}</h2>
                <p className="text-xs sm:text-sm text-[#A1A1AA] leading-relaxed">{cap.detail}</p>
              </div>
            );
          })}
        </div>

        {/* Session Feedback Notes (only shown when user submits one) */}
        {sessionNotes.length > 0 && (
          <div className="space-y-4">
            <h3 className="text-base font-bold text-[#F5F5F7]">Your Submitted Notes</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {sessionNotes.map((note) => (
                <div
                  key={note.id}
                  className="rounded-xl bg-[#0D0D10] border border-[#10B981]/30 p-4 sm:p-5 space-y-3"
                >
                  <p className="text-xs sm:text-sm text-[#D4D4D8] leading-relaxed">
                    &ldquo;{note.comment}&rdquo;
                  </p>
                  <div className="flex items-center justify-between pt-3 border-t border-white/[0.08] text-xs">
                    <div>
                      <div className="font-bold text-[#F5F5F7]">{note.author}</div>
                      <div className="text-[11px] text-[#8A8A94]">{note.submittedAt}</div>
                    </div>
                    <span className="rounded-full bg-[#141418] border border-white/[0.09] px-2.5 py-0.5 text-[10px] font-semibold text-[#34D399]">
                      {note.category}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="text-center">
          <Link
            href="/auth/signup"
            className="inline-flex h-11 items-center gap-2 rounded-lg bg-[#10B981] hover:bg-[#34D399] text-[#04110B] px-6 text-sm font-bold transition-colors"
          >
            <span>Try Owino Free</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {/* Feedback Modal */}
        {modalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
            <div className="w-full max-w-md rounded-xl p-5 bg-[#0D0D10] border border-white/[0.12] shadow-2xl space-y-4">
              <h3 className="text-base sm:text-lg font-bold text-[#F5F5F7]">Share Your Owino Feedback</h3>
              {submitted ? (
                <div className="p-3.5 rounded-lg bg-[#10B981]/12 border border-[#10B981]/30 text-[#34D399] text-xs font-semibold text-center flex items-center justify-center gap-2">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Thank you! Your feedback note was added below.</span>
                </div>
              ) : (
                <form onSubmit={handleFeedbackSubmit} className="space-y-3.5 text-xs">
                  <div>
                    <label htmlFor="fb-name" className="block text-[#B4B4BC] mb-1.5 font-semibold">
                      Your Name
                    </label>
                    <input
                      id="fb-name"
                      type="text"
                      required
                      value={authorName}
                      onChange={(e) => setAuthorName(e.target.value)}
                      placeholder="e.g. Aarav M."
                      className="h-10 w-full px-3 rounded-lg bg-[#141418] border border-white/[0.10] text-sm text-[#F5F5F7] placeholder:text-[#71717A] focus:outline-none focus:border-[#10B981]/60 focus:ring-2 focus:ring-[#10B981]/20"
                    />
                  </div>

                  <div>
                    <label htmlFor="fb-cat" className="block text-[#B4B4BC] mb-1.5 font-semibold">
                      Use Case
                    </label>
                    <select
                      id="fb-cat"
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      className="h-10 w-full px-3 rounded-lg bg-[#141418] border border-white/[0.10] text-sm text-[#F5F5F7] focus:outline-none focus:border-[#10B981]/60"
                    >
                      <option value="Roommates">Roommates</option>
                      <option value="Trips">Trips</option>
                      <option value="Personal Spending">Personal Spending</option>
                      <option value="Teams">Teams</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="fb-comment" className="block text-[#B4B4BC] mb-1.5 font-semibold">
                      Feedback
                    </label>
                    <textarea
                      id="fb-comment"
                      required
                      rows={4}
                      value={comment}
                      onChange={(e) => setComment(e.target.value)}
                      placeholder="What worked well or what should we improve?"
                      className="w-full p-3 rounded-lg bg-[#141418] border border-white/[0.10] text-sm text-[#F5F5F7] placeholder:text-[#71717A] focus:outline-none focus:border-[#10B981]/60 focus:ring-2 focus:ring-[#10B981]/20"
                    />
                  </div>

                  <div className="flex gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => setModalOpen(false)}
                      className="flex-1 min-h-[40px] rounded-lg bg-[#141418] text-[#B4B4BC] font-semibold hover:bg-[#1B1B21] border border-white/[0.10] cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="flex-1 min-h-[40px] rounded-lg bg-[#10B981] hover:bg-[#34D399] text-[#04110B] font-bold cursor-pointer"
                    >
                      Save Feedback
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        )}
      </div>
    </MarketingLayout>
  );
}
