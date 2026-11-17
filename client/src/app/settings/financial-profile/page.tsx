'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Wallet,
  ShieldCheck,
  Flame,
  Plus,
  Trash2,
  Calendar,
  Sparkles,
  Info,
  Check,
  PauseCircle,
  PlayCircle,
  Coffee,
  HeartPulse,
} from 'lucide-react';
import { financeApi } from '@/lib/api';
import { showToast } from '@/components/feedback/Toast';
import { haptic } from '@/components/feedback/haptic';

interface FixedBill {
  id: string;
  name: string;
  amount: string;
  dueDay: number;
  category: string;
  isAutoPaid: boolean;
}

export default function FinancialProfilePage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Profile Form States
  const [monthlyIncome, setMonthlyIncome] = useState<string>('60000');
  const [budgetCycleDay, setBudgetCycleDay] = useState<number>(1);
  const [savingsGoalRate, setSavingsGoalRate] = useState<number>(20);
  const [budgetTone, setBudgetTone] = useState<'GENTLE' | 'STRAIGHT' | 'ROAST'>('GENTLE');
  const [tonePausedUntil, setTonePausedUntil] = useState<string | null>(null);
  const [morningBriefTime, setMorningBriefTime] = useState<string>('08:30');
  const [nightlyVerdictTime, setNightlyVerdictTime] = useState<string>('21:30');

  // Fixed Bills
  const [fixedBills, setFixedBills] = useState<FixedBill[]>([]);
  const [newBillName, setNewBillName] = useState('');
  const [newBillAmount, setNewBillAmount] = useState('');
  const [newBillDueDay, setNewBillDueDay] = useState(1);
  const [newBillCategory, setNewBillCategory] = useState('RENT');
  const [addingBill, setAddingBill] = useState(false);

  useEffect(() => {
    fetchProfile();
  }, []);

  const fetchProfile = async () => {
    try {
      setLoading(true);
      const res = await financeApi.getProfile();
      const data = res.data?.data;
      if (data?.profile) {
        setMonthlyIncome(data.profile.monthlyIncome || '60000');
        setBudgetCycleDay(data.profile.budgetCycleDay || 1);
        setSavingsGoalRate(data.profile.savingsGoalRate ?? 20);
        setBudgetTone(data.profile.budgetTone || 'GENTLE');
        setTonePausedUntil(data.profile.tonePausedUntil || null);
        setMorningBriefTime(data.profile.morningBriefTime || '08:30');
        setNightlyVerdictTime(data.profile.nightlyVerdictTime || '21:30');
      }
      if (data?.fixedBills) {
        setFixedBills(data.fixedBills);
      }
    } catch (err) {
      console.error('Failed to load financial profile:', err);
    } finally {
      setLoading(false);
    }
  };

  // Calculations for live preview
  const parsedIncome = parseFloat(monthlyIncome) || 0;
  const totalFixed = useMemo(() => {
    return fixedBills.reduce((acc, curr) => acc + (parseFloat(curr.amount) || 0), 0);
  }, [fixedBills]);
  const savingsAmount = (parsedIncome * savingsGoalRate) / 100;
  const discretionaryPool = Math.max(0, parsedIncome - totalFixed - savingsAmount);
  const estimatedDaily = Math.round(discretionaryPool / 30);

  const isTonePaused = tonePausedUntil && new Date(tonePausedUntil) > new Date();

  const handleSaveProfile = async () => {
    haptic('tick');
    setSaving(true);
    try {
      await financeApi.updateProfile({
        monthlyIncome: parsedIncome,
        budgetCycleDay,
        savingsGoalRate,
        budgetTone,
        morningBriefTime,
        nightlyVerdictTime,
      });
      showToast({
        message: 'Financial profile & Safe-to-Spend allowance updated.',
        severity: 'success',
      });
      router.refresh();
    } catch (err: any) {
      showToast({
        message: err?.response?.data?.error || 'Failed to update profile.',
        severity: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleAddFixedBill = async () => {
    const amt = parseFloat(newBillAmount);
    if (!newBillName.trim() || isNaN(amt) || amt <= 0) {
      showToast({ message: 'Please enter valid bill name and amount.', severity: 'error' });
      return;
    }

    try {
      setAddingBill(true);
      const res = await financeApi.createFixedBill({
        name: newBillName.trim(),
        amount: amt,
        dueDay: newBillDueDay,
        category: newBillCategory,
      });
      if (res.data?.data) {
        setFixedBills((prev) => [...prev, res.data.data]);
        setNewBillName('');
        setNewBillAmount('');
        showToast({ message: `Added ${newBillName.trim()} to fixed commitments.`, severity: 'success' });
      }
    } catch (err: any) {
      showToast({ message: err?.response?.data?.error || 'Failed to add bill.', severity: 'error' });
    } finally {
      setAddingBill(false);
    }
  };

  const handleDeleteFixedBill = async (id: string, name: string) => {
    haptic('light');
    try {
      await financeApi.deleteFixedBill(id);
      setFixedBills((prev) => prev.filter((b) => b.id !== id));
      showToast({ message: `Removed ${name} from fixed commitments.`, severity: 'info' });
    } catch (err) {
      showToast({ message: 'Failed to remove bill.', severity: 'error' });
    }
  };

  const handleTogglePauseTone = async () => {
    haptic('tick');
    try {
      if (isTonePaused) {
        await financeApi.resumeTone();
        setTonePausedUntil(null);
        showToast({ message: 'Tone resumed to your active selection.', severity: 'success' });
      } else {
        const res = await financeApi.pauseTone();
        setTonePausedUntil(res.data?.data?.tonePausedUntil || new Date(Date.now() + 7 * 86400000).toISOString());
        showToast({ message: 'Tone paused for 7 days. Gentle tone active.', severity: 'info' });
      }
    } catch (err) {
      showToast({ message: 'Failed to toggle tone pause.', severity: 'error' });
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#070A12] text-[#E6EAF2] flex items-center justify-center">
        <div className="w-8 h-8 rounded-full border-2 border-emerald-500 border-t-transparent animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#070A12] text-[#E6EAF2] pb-24">
      {/* Top Header */}
      <header className="sticky top-0 z-30 bg-[#070A12]/85 backdrop-blur-xl border-b border-white/[0.08] px-4 py-3.5 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link
            href="/settings"
            className="p-2 -ml-2 rounded-xl text-[#A3ADC2] hover:text-white hover:bg-white/[0.06] transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div>
            <h1 className="text-base font-bold text-white tracking-tight">Financial Profile & Budget</h1>
            <p className="text-[11px] text-[#A3ADC2]">Safe-to-Spend Engine & Commitments</p>
          </div>
        </div>

        <button
          onClick={handleSaveProfile}
          disabled={saving}
          className="px-4 py-1.5 rounded-full bg-emerald-500 hover:bg-emerald-400 text-[#070A12] text-xs font-bold transition-all shadow-[0_2px_12px_rgba(16,185,129,0.35)] active:scale-95 disabled:opacity-50"
        >
          {saving ? 'Saving…' : 'Save Changes'}
        </button>
      </header>

      <main className="max-w-2xl mx-auto px-4 py-6 flex flex-col gap-6">
        {/* Live Estimator Hero Card (Tier 2 Glass) */}
        <div className="glass-t2 p-5 rounded-3xl relative overflow-hidden">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-emerald-400 uppercase tracking-wider flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" /> Live Safe-to-Spend Estimator
            </span>
            <span className="text-[11px] text-[#A3ADC2]">30-Day Normalized Projection</span>
          </div>

          <div className="flex items-baseline gap-2 mb-4">
            <span className="text-3xl sm:text-4xl font-extrabold font-mono tracking-tight text-white">
              ₹{estimatedDaily.toLocaleString('en-IN')}
            </span>
            <span className="text-sm font-medium text-[#A3ADC2]">/ day</span>
          </div>

          <div className="grid grid-cols-3 gap-2.5 pt-3 border-t border-white/[0.08] text-xs">
            <div>
              <p className="text-[#7A859C]">Monthly Income</p>
              <p className="font-mono font-semibold text-[#E6EAF2]">₹{parsedIncome.toLocaleString('en-IN')}</p>
            </div>
            <div>
              <p className="text-[#7A859C]">Fixed Bills ({fixedBills.length})</p>
              <p className="font-mono font-semibold text-rose-400">−₹{totalFixed.toLocaleString('en-IN')}</p>
            </div>
            <div>
              <p className="text-[#7A859C]">Savings Goal ({savingsGoalRate}%)</p>
              <p className="font-mono font-semibold text-indigo-300">−₹{Math.round(savingsAmount).toLocaleString('en-IN')}</p>
            </div>
          </div>
        </div>

        {/* Section 1: Income & Cycle Day */}
        <section className="glass-t1 p-5 rounded-3xl flex flex-col gap-4">
          <div className="flex items-center gap-2">
            <Wallet className="w-4 h-4 text-emerald-400" />
            <h2 className="text-sm font-bold text-white uppercase tracking-wider">1. Monthly Income & Cycle</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-medium text-[#A3ADC2] mb-1.5 block">
                Net Monthly Income (Take-home)
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-[#7A859C] font-mono">₹</span>
                <input
                  type="number"
                  value={monthlyIncome}
                  onChange={(e) => setMonthlyIncome(e.target.value)}
                  placeholder="60000"
                  className="w-full bg-[#141C2E] border border-white/[0.10] rounded-xl pl-8 pr-3.5 py-2.5 text-sm font-mono text-white focus:outline-none focus:border-emerald-500 transition-colors"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-medium text-[#A3ADC2] mb-1.5 block flex items-center justify-between">
                <span>Salary Cycle Start Day</span>
                <span className="text-[11px] text-emerald-400">{budgetCycleDay}th of each month</span>
              </label>
              <select
                value={budgetCycleDay}
                onChange={(e) => setBudgetCycleDay(parseInt(e.target.value, 10))}
                className="w-full bg-[#141C2E] border border-white/[0.10] rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500 transition-colors"
              >
                {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
                  <option key={d} value={d}>
                    {d}st/th of month (e.g. {d} Nov – {d === 1 ? '30 Nov' : `${d - 1} Dec`})
                  </option>
                ))}
              </select>
            </div>
          </div>
        </section>

        {/* Section 2: Savings Goal Rate */}
        <section className="glass-t1 p-5 rounded-3xl flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-indigo-400" />
              <h2 className="text-sm font-bold text-white uppercase tracking-wider">2. Monthly Savings Goal</h2>
            </div>
            <span className="text-xs font-bold font-mono text-indigo-300 px-2.5 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/20">
              {savingsGoalRate}% (₹{Math.round(savingsAmount).toLocaleString('en-IN')})
            </span>
          </div>

          <p className="text-xs text-[#A3ADC2]">
            This portion is ring-fenced from your monthly income before calculating daily allowances, so you hit savings goals automatically.
          </p>

          <input
            type="range"
            min="0"
            max="60"
            step="5"
            value={savingsGoalRate}
            onChange={(e) => setSavingsGoalRate(parseInt(e.target.value, 10))}
            className="w-full accent-indigo-500 cursor-pointer"
          />

          <div className="flex justify-between text-[11px] text-[#7A859C] font-mono">
            <span>0% (No buffer)</span>
            <span>20% (Recommended)</span>
            <span>40% (Aggressive)</span>
            <span>60% (Frugal)</span>
          </div>
        </section>

        {/* Section 3: Fixed Commitments (Rent, EMI, WiFi, SIP) */}
        <section className="glass-t1 p-5 rounded-3xl flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-rose-400" />
              <h2 className="text-sm font-bold text-white uppercase tracking-wider">3. Fixed Commitments</h2>
            </div>
            <span className="text-xs text-[#A3ADC2] font-mono">Total: ₹{totalFixed.toLocaleString('en-IN')}</span>
          </div>

          <p className="text-xs text-[#A3ADC2]">
            Fixed bills are isolated from variable spend. When you pay rent or EMI, it won't deplete your daily allowance twice.
          </p>

          {/* List of existing fixed bills */}
          <div className="flex flex-col gap-2">
            {fixedBills.length === 0 ? (
              <p className="text-xs text-[#7A859C] py-2 text-center">No fixed bills configured yet.</p>
            ) : (
              fixedBills.map((bill) => (
                <div
                  key={bill.id}
                  className="flex items-center justify-between p-3 rounded-2xl bg-[#141C2E] border border-white/[0.08]"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="w-8 h-8 rounded-xl bg-white/[0.06] flex items-center justify-center text-xs">
                      {bill.category === 'RENT' ? '🏠' : bill.category === 'UTILITIES' ? '⚡' : '💳'}
                    </span>
                    <div>
                      <p className="text-xs font-semibold text-white">{bill.name}</p>
                      <p className="text-[10px] text-[#7A859C]">Due {bill.dueDay}th of month • {bill.category}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="text-xs font-mono font-bold text-rose-400">
                      ₹{parseFloat(bill.amount).toLocaleString('en-IN')}
                    </span>
                    <button
                      onClick={() => handleDeleteFixedBill(bill.id, bill.name)}
                      className="p-1.5 text-[#7A859C] hover:text-rose-400 transition-colors"
                      title="Remove bill"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Add New Fixed Bill Form */}
          <div className="pt-2 border-t border-white/[0.08] flex flex-col gap-3">
            <span className="text-xs font-semibold text-[#E6EAF2]">Add Fixed Commitment</span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <input
                type="text"
                placeholder="e.g. Rent, WiFi, EMI"
                value={newBillName}
                onChange={(e) => setNewBillName(e.target.value)}
                className="bg-[#141C2E] border border-white/[0.10] rounded-xl px-3 py-2 text-xs text-white col-span-2 sm:col-span-1 focus:outline-none focus:border-emerald-500"
              />
              <div className="relative">
                <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-[#7A859C]">₹</span>
                <input
                  type="number"
                  placeholder="Amount"
                  value={newBillAmount}
                  onChange={(e) => setNewBillAmount(e.target.value)}
                  className="w-full bg-[#141C2E] border border-white/[0.10] rounded-xl pl-6 pr-2.5 py-2 text-xs font-mono text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
              <select
                value={newBillCategory}
                onChange={(e) => setNewBillCategory(e.target.value)}
                className="bg-[#141C2E] border border-white/[0.10] rounded-xl px-2.5 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
              >
                <option value="RENT">Rent / Housing</option>
                <option value="UTILITIES">Utilities / WiFi</option>
                <option value="INVESTMENTS">SIP / Investments</option>
                <option value="INSURANCE">Insurance</option>
                <option value="SUBSCRIPTIONS">Subscriptions</option>
                <option value="GENERAL">General Fixed</option>
              </select>
              <button
                onClick={handleAddFixedBill}
                disabled={addingBill}
                className="px-3 py-2 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] text-xs font-semibold text-white flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50"
              >
                <Plus className="w-3.5 h-3.5" /> Add Bill
              </button>
            </div>
          </div>
        </section>

        {/* Section 4: Daily Pulse & Tone Engine */}
        <section className="glass-t1 p-5 rounded-3xl flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Flame className="w-4 h-4 text-amber-400" />
              <h2 className="text-sm font-bold text-white uppercase tracking-wider">4. Daily Pulse & Tone Selection</h2>
            </div>
            {budgetTone === 'ROAST' && (
              <button
                onClick={handleTogglePauseTone}
                className="flex items-center gap-1.5 text-xs text-amber-300 hover:underline"
              >
                {isTonePaused ? (
                  <>
                    <PlayCircle className="w-3.5 h-3.5" /> Resume Tone
                  </>
                ) : (
                  <>
                    <PauseCircle className="w-3.5 h-3.5" /> Pause Tone (7 Days)
                  </>
                )}
              </button>
            )}
          </div>

          <p className="text-xs text-[#A3ADC2]">
            Personalizes how Owino delivers your morning brief and nightly check-in verdict.
          </p>

          {/* Tone Selector Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {/* Gentle */}
            <div
              onClick={() => setBudgetTone('GENTLE')}
              className={`p-3.5 rounded-2xl border cursor-pointer transition-all ${
                budgetTone === 'GENTLE'
                  ? 'bg-emerald-500/10 border-emerald-500/40 text-white'
                  : 'bg-[#141C2E] border-white/[0.08] text-[#A3ADC2] hover:border-white/20'
              }`}
            >
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-bold text-white">Gentle (Default)</span>
                {budgetTone === 'GENTLE' && <Check className="w-3.5 h-3.5 text-emerald-400" />}
              </div>
              <p className="text-[11px] leading-relaxed">
                Encouraging, supportive phrasing with smooth carry-over guidance.
              </p>
            </div>

            {/* Straight */}
            <div
              onClick={() => setBudgetTone('STRAIGHT')}
              className={`p-3.5 rounded-2xl border cursor-pointer transition-all ${
                budgetTone === 'STRAIGHT'
                  ? 'bg-indigo-500/10 border-indigo-500/40 text-white'
                  : 'bg-[#141C2E] border-white/[0.08] text-[#A3ADC2] hover:border-white/20'
              }`}
            >
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-bold text-white">Straight</span>
                {budgetTone === 'STRAIGHT' && <Check className="w-3.5 h-3.5 text-indigo-400" />}
              </div>
              <p className="text-[11px] leading-relaxed">
                Objective financial numbers without emotional commentary.
              </p>
            </div>

            {/* Roast */}
            <div
              onClick={() => setBudgetTone('ROAST')}
              className={`p-3.5 rounded-2xl border cursor-pointer transition-all ${
                budgetTone === 'ROAST'
                  ? 'bg-amber-500/10 border-amber-500/40 text-white'
                  : 'bg-[#141C2E] border-white/[0.08] text-[#A3ADC2] hover:border-white/20'
              }`}
            >
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-bold text-white">Roast (Opt-In)</span>
                {budgetTone === 'ROAST' && <Check className="w-3.5 h-3.5 text-amber-400" />}
              </div>
              <p className="text-[11px] leading-relaxed">
                Witty, playful feedback on midnight snacking & coffee splurges.
              </p>
            </div>
          </div>

          {/* Hardcoded Safety Exemption Notice */}
          <div className="p-3 rounded-2xl bg-white/[0.03] border border-white/[0.06] flex items-start gap-2.5 text-xs text-[#A3ADC2]">
            <HeartPulse className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <p className="text-[11px] leading-relaxed">
              <strong className="text-white">Safety Guarantee:</strong> Medical, healthcare, rent, and emergency expenditures are strictly exempt from humorous roasting across all tone profiles.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
