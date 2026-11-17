'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import AppLayout from '@/components/layout/AppLayout';
import {
  Upload,
  FileText,
  CheckCircle,
  AlertCircle,
  Copy,
  ChevronRight,
  ArrowLeft,
  Filter,
  Check,
  RefreshCw,
} from 'lucide-react';
import { importApi } from '@/lib/api';
import { triggerDataRefresh } from '@/lib/events';
import { haptic } from '@/components/feedback/haptic';

interface ParsedTransaction {
  date: string;
  amount: number;
  description: string;
  merchant: string;
  category: string;
  isShared: boolean;
  externalRef: string;
  isDuplicate: boolean;
  selected?: boolean;
}

const CATEGORIES = [
  'FOOD',
  'TRANSPORT',
  'GROCERIES',
  'ENTERTAINMENT',
  'SHOPPING',
  'UTILITIES',
  'RENT',
  'HEALTH',
  'EDUCATION',
  'GENERAL',
];

export default function StatementImportPage() {
  const router = useRouter();
  const [step, setStep] = useState<'upload' | 'review' | 'success'>('upload');
  const [loading, setLoading] = useState(false);
  const [rawText, setRawText] = useState('');
  const [transactions, setTransactions] = useState<ParsedTransaction[]>([]);
  const [importSummary, setImportSummary] = useState<{ total: number; duplicates: number; newCount: number } | null>(null);
  const [committing, setCommitting] = useState(false);
  const [committedCount, setCommittedCount] = useState(0);

  // Client-side CSV / TSV parser supporting PhonePe, GPay, Paytm, Bank exports
  const parseCSVText = (text: string) => {
    const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
    if (lines.length < 2) return [];

    const header = lines[0].toLowerCase();
    const isPhonePe = header.includes('transaction id') || header.includes('payment to');
    const isGPay = header.includes('google transaction id') || header.includes('description');
    const isPaytm = header.includes('order id') || header.includes('activity');

    const rows: Array<{ date: string; amount: number; description: string; merchant?: string }> = [];

    for (let i = 1; i < lines.length; i++) {
      const line = lines[i];
      // Split on comma or tab, taking quotes into account
      const cols = line.split(/,(?=(?:(?:[^"]*"){2})*[^"]*$)/).map((c) => c.replace(/^"|"$/g, '').trim());
      if (cols.length < 3) continue;

      let date = '';
      let amount = 0;
      let desc = '';

      if (isPhonePe) {
        // PhonePe: Date, Transaction Details, Amount, Type
        date = cols[0] || new Date().toISOString();
        desc = cols[1] || 'PhonePe Payment';
        amount = Math.abs(parseFloat(cols[2]?.replace(/[₹,\s]/g, '') || '0'));
      } else if (isGPay) {
        // GPay: Date, Description, Amount
        date = cols[0] || new Date().toISOString();
        desc = cols[1] || 'GPay Payment';
        amount = Math.abs(parseFloat(cols[2]?.replace(/[₹,\s]/g, '') || '0'));
      } else {
        // Generic: Date, Description, Amount
        date = cols[0] || new Date().toISOString();
        desc = cols[1] || cols[2] || 'Transaction';
        const rawAmt = cols[cols.length - 1] || cols[2] || '0';
        amount = Math.abs(parseFloat(rawAmt.replace(/[₹,\s]/g, '') || '0'));
      }

      if (amount > 0) {
        rows.push({
          date: new Date(date).toString() === 'Invalid Date' ? new Date().toISOString() : new Date(date).toISOString(),
          amount,
          description: desc,
          merchant: desc,
        });
      }
    }

    return rows;
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      setRawText(content);
      processParse(content);
    };
    reader.readAsText(file);
  };

  const processParse = async (content: string) => {
    try {
      setLoading(true);
      haptic('light');

      const parsedRows = parseCSVText(content);
      if (parsedRows.length === 0) {
        alert('Could not find valid transaction rows. Please ensure your CSV has Date, Description, and Amount columns.');
        setLoading(false);
        return;
      }

      const res = await importApi.parse(parsedRows);
      if (res.data?.data) {
        const { transactions: items, totalParsed, duplicateCount, newCount } = res.data.data;
        setImportSummary({ total: totalParsed, duplicates: duplicateCount, newCount });
        // Default select non-duplicates
        setTransactions(
          items.map((it: any) => ({
            ...it,
            selected: !it.isDuplicate,
          }))
        );
        setStep('review');
      }
    } catch (err: any) {
      console.error('Import parse error:', err);
      alert('Failed to analyze statement. Check server connection.');
    } finally {
      setLoading(false);
    }
  };

  const toggleSelect = (index: number) => {
    haptic('tick');
    setTransactions((prev) =>
      prev.map((t, i) => (i === index ? { ...t, selected: !t.selected } : t))
    );
  };

  const updateCategory = (index: number, newCategory: string) => {
    haptic('light');
    setTransactions((prev) =>
      prev.map((t, i) => (i === index ? { ...t, category: newCategory } : t))
    );
  };

  const handleCommit = async () => {
    const selectedItems = transactions.filter((t) => t.selected);
    if (selectedItems.length === 0) {
      alert('Please select at least one transaction to import.');
      return;
    }

    try {
      setCommitting(true);
      haptic('medium');

      const res = await importApi.commit(selectedItems, true);
      setCommittedCount(res.data?.count || selectedItems.length);
      triggerDataRefresh({ type: 'expense' });
      setStep('success');
      haptic('success');
    } catch (err: any) {
      console.error('Commit error:', err);
      alert('Failed to commit transactions. Please retry.');
    } finally {
      setCommitting(false);
    }
  };

  return (
    <AppLayout>
      <div className="max-w-4xl mx-auto pb-12 pt-2 px-2 sm:px-4">
        {/* Back Link */}
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#7A859C] hover:text-white mb-4 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Dashboard
        </Link>

        {/* STEP 1: UPLOAD */}
        {step === 'upload' && (
          <div className="flex flex-col gap-6">
            <div>
              <h1 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
                Import Bank & UPI Statement
              </h1>
              <p className="text-xs sm:text-sm text-[#A3ADC2] mt-1">
                Upload your PhonePe, Google Pay, Paytm, or Bank CSV export. Owino automatically classifies merchants and strips duplicates.
              </p>
            </div>

            {/* Drag & Drop Upload Zone */}
            <div className="glass-t2 p-8 rounded-3xl border border-dashed border-white/20 hover:border-emerald-500/40 transition-colors flex flex-col items-center justify-center text-center gap-3">
              <div className="w-14 h-14 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-center text-emerald-400">
                <Upload className="w-7 h-7" />
              </div>

              <div>
                <p className="text-sm font-bold text-white">Upload statement CSV</p>
                <p className="text-xs text-[#7A859C] mt-0.5">Supports PhonePe, GPay, Paytm, HDFC, ICICI, SBI</p>
              </div>

              <label className="mt-2 px-5 py-2.5 rounded-full bg-emerald-500 hover:bg-emerald-400 text-[#070A12] text-xs font-bold transition-all shadow-[0_2px_14px_rgba(16,185,129,0.35)] cursor-pointer active:scale-95">
                Choose CSV File
                <input
                  type="file"
                  accept=".csv,.txt"
                  className="hidden"
                  onChange={handleFileUpload}
                  disabled={loading}
                />
              </label>
            </div>

            {/* Or Paste Raw Text */}
            <div className="glass-t2 p-5 rounded-3xl border border-white/[0.06] flex flex-col gap-3">
              <h3 className="text-xs font-bold text-white uppercase tracking-wider">
                Or Paste Statement CSV Data
              </h3>
              <textarea
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                placeholder="Date, Description, Amount&#10;2026-11-15, Swiggy Bangalore, 340.00&#10;2026-11-16, Uber Trip, 185.00"
                className="w-full h-32 p-3 rounded-2xl bg-[#070A12] border border-white/10 text-xs text-white font-mono placeholder:text-slate-600 focus:outline-none focus:border-emerald-500"
              />

              <button
                type="button"
                onClick={() => processParse(rawText)}
                disabled={loading || !rawText.trim()}
                className="self-end px-5 py-2 rounded-xl bg-white/[0.08] hover:bg-white/[0.15] disabled:opacity-40 text-xs font-bold text-white transition-all cursor-pointer"
              >
                {loading ? 'Analyzing Transactions…' : 'Parse & Audit Statement'}
              </button>
            </div>
          </div>
        )}

        {/* STEP 2: REVIEW INBOX */}
        {step === 'review' && importSummary && (
          <div className="flex flex-col gap-5">
            {/* Summary Bar */}
            <div className="glass-t2 p-5 rounded-3xl border border-white/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-white">Review Statement Transactions</h2>
                <div className="flex items-center gap-3 text-xs text-[#A3ADC2] mt-1">
                  <span>{importSummary.total} Total Found</span>
                  <span>•</span>
                  <span className="text-emerald-400 font-bold">{importSummary.newCount} Ready to Import</span>
                  <span>•</span>
                  <span className="text-slate-400">{importSummary.duplicates} Duplicates Ignored</span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleCommit}
                disabled={committing}
                className="px-6 py-2.5 rounded-full bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-[#070A12] text-xs font-bold transition-all shadow-[0_2px_14px_rgba(16,185,129,0.35)] cursor-pointer"
              >
                {committing ? 'Committing…' : `Commit ${transactions.filter((t) => t.selected).length} to Ledger`}
              </button>
            </div>

            {/* Transaction List */}
            <div className="rounded-3xl bg-[#0D1321] border border-white/[0.06] divide-y divide-white/[0.04] overflow-hidden">
              {transactions.map((t, idx) => (
                <div
                  key={t.externalRef || idx}
                  className={`p-3.5 flex items-center justify-between gap-3 transition-colors ${
                    t.isDuplicate ? 'opacity-45 bg-black/20' : 'hover:bg-white/[0.02]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <input
                      type="checkbox"
                      checked={Boolean(t.selected)}
                      disabled={t.isDuplicate}
                      onChange={() => toggleSelect(idx)}
                      className="w-4 h-4 rounded text-emerald-500 focus:ring-0 bg-white/10 border-white/20 cursor-pointer"
                    />

                    <div className="min-w-0">
                      <p className="text-xs font-bold text-white truncate">{t.description}</p>
                      <p className="text-[10px] text-[#7A859C]">
                        {new Date(t.date).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    {/* Category Selector */}
                    <select
                      value={t.category}
                      onChange={(e) => updateCategory(idx, e.target.value)}
                      disabled={t.isDuplicate}
                      className="text-[11px] font-semibold bg-[#141C2E] border border-white/10 rounded-lg px-2 py-1 text-slate-200 focus:outline-none"
                    >
                      {CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>

                    {/* Duplicate Status */}
                    {t.isDuplicate ? (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/[0.06] text-slate-400">
                        Duplicate
                      </span>
                    ) : (
                      <span className="text-xs font-mono font-bold text-emerald-400">
                        ₹{t.amount.toLocaleString('en-IN')}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* STEP 3: SUCCESS */}
        {step === 'success' && (
          <div className="glass-t2 p-8 rounded-3xl border border-emerald-500/20 text-center flex flex-col items-center gap-4">
            <div className="w-16 h-16 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center">
              <CheckCircle className="w-8 h-8" />
            </div>

            <div>
              <h2 className="text-xl font-extrabold text-white">Import Complete!</h2>
              <p className="text-xs text-[#A3ADC2] mt-1">
                Successfully recorded {committedCount} transactions into your Owino personal ledger. Merchant rules have been updated.
              </p>
            </div>

            <div className="flex items-center gap-3 mt-2">
              <Link
                href="/dashboard"
                className="px-5 py-2.5 rounded-full bg-emerald-500 hover:bg-emerald-400 text-[#070A12] text-xs font-bold transition-all shadow-[0_2px_14px_rgba(16,185,129,0.35)]"
              >
                Go to Dashboard
              </Link>
              <button
                type="button"
                onClick={() => {
                  setStep('upload');
                  setRawText('');
                  setTransactions([]);
                }}
                className="px-5 py-2.5 rounded-full bg-white/[0.08] hover:bg-white/[0.15] text-xs font-bold text-white transition-all cursor-pointer"
              >
                Import Another Statement
              </button>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
