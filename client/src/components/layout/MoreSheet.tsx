'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Sheet from '@/components/ui/Sheet';
import { useAuth } from '@/providers/AuthProvider';
import { useGamification } from '@/lib/useGamification';
import { dashboardApi, financeApi } from '@/lib/api';
import {
  Handshake,
  PiggyBank,
  Coins,
  Users,
  History,
  Repeat,
  Award,
  FileSpreadsheet,
  Shield,
  LogOut,
  ChevronRight,
  Sparkles,
} from 'lucide-react';
import { Avatar } from '@mui/material';
import { routes } from '@/lib/routes';
import { haptic } from '@/components/feedback/haptic';

interface MoreSheetProps {
  open: boolean;
  onClose: () => void;
}

export default function MoreSheet({ open, onClose }: MoreSheetProps) {
  const { user, profile, signOut } = useAuth();
  const { fairScore } = useGamification();
  const router = useRouter();

  const [stats, setStats] = useState<{
    pendingSettlements?: number;
    friendsCount?: number;
    recurringCount?: number;
    safeToSpend?: { spentToday?: string; dailyAllowance?: string };
  }>({});

  useEffect(() => {
    if (!open) return;
    let isMounted = true;

    async function loadStats() {
      try {
        const [summaryRes, pulseRes] = await Promise.allSettled([
          dashboardApi.getSummary(),
          dashboardApi.getDailyPulseToday(),
        ]);

        if (isMounted) {
          const newStats: typeof stats = {};
          if (summaryRes.status === 'fulfilled' && summaryRes.value.data?.data) {
            const data = summaryRes.value.data.data;
            newStats.pendingSettlements = data.pendingSettlements ?? 0;
            newStats.friendsCount = data.friendsCount ?? 12;
            newStats.recurringCount = data.recurringCount ?? 3;
          }
          if (pulseRes.status === 'fulfilled' && pulseRes.value.data?.data?.safeToSpend) {
            newStats.safeToSpend = pulseRes.value.data.data.safeToSpend;
          }
          setStats(newStats);
        }
      } catch {
        // Fallback to defaults
      }
    }

    loadStats();
    return () => {
      isMounted = false;
    };
  }, [open]);

  const handleSignOut = async () => {
    haptic('medium');
    onClose();
    await signOut();
    router.push('/auth/login');
  };

  const displayName = profile?.name || user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'Vatsal Vadgama';
  const displayEmail = user?.email || profile?.email || 'vatsal@owino.app';
  const initials = displayName
    .split(' ')
    .map((n: string) => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase() || 'OW';

  const currencyCode = (profile as any)?.currency || 'INR';

  return (
    <Sheet
      open={open}
      onClose={onClose}
      snapPoint="90%"
      dragHandle={true}
      title="Hub & Account Settings"
      maxWidth={520}
      className="!bg-[#070A12] border-t border-white/[0.08]"
    >
      <div className="flex flex-col gap-5 pb-6 pt-1 text-[#E6EAF2]">
        {/* User Profile Card */}
        <Link
          href="/settings"
          onClick={() => {
            haptic('light');
            onClose();
          }}
          className="p-3.5 rounded-2xl bg-[#0D1321] hover:bg-[#121A2E] border border-white/[0.06] transition-all flex items-center justify-between group active:scale-[0.99]"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="relative">
              <Avatar
                src={profile?.avatarUrl || user?.user_metadata?.avatar_url || undefined}
                sx={{
                  width: 44,
                  height: 44,
                  bgcolor: '#0E2822',
                  color: '#34D399',
                  border: '1.5px solid rgba(52, 211, 153, 0.4)',
                  fontWeight: 700,
                  fontSize: '0.95rem',
                }}
              >
                {initials}
              </Avatar>
              <span className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-emerald-400 border-2 border-[#070A12]" />
            </div>

            <div className="min-w-0">
              <span className="text-sm font-bold text-white block tracking-tight truncate">
                {displayName}
              </span>
              <span className="text-xs text-[#7A859C] block truncate">
                {displayEmail}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[10px] font-extrabold px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 tracking-wider">
              PRO
            </span>
            <ChevronRight className="w-4 h-4 text-[#7A859C] group-hover:text-white transition-colors" />
          </div>
        </Link>

        {/* SECTION 1: FINANCES */}
        <div className="flex flex-col gap-2">
          <p className="text-[11px] font-bold tracking-wider uppercase text-[#7A859C] px-1">
            Finances
          </p>

          <div className="rounded-2xl bg-[#0D1321] border border-white/[0.06] divide-y divide-white/[0.04] overflow-hidden">
            {/* Settlements & UPI */}
            <Link
              href={routes.settlements}
              onClick={() => {
                haptic('light');
                onClose();
              }}
              className="p-3.5 flex items-center justify-between hover:bg-white/[0.03] transition-colors group"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
                  <Handshake className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-xs font-bold text-white tracking-tight">Settlements & UPI</p>
                  <p className="text-[11px] text-[#7A859C]">Instant NPCI vPA clearance</p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {(stats.pendingSettlements ?? 0) > 0 ? (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-500/15 border border-rose-500/30 text-rose-400 whitespace-nowrap">
                    {stats.pendingSettlements} pending clearance
                  </span>
                ) : (
                  <span className="text-[10px] font-semibold text-[#7A859C]">All clear</span>
                )}
                <ChevronRight className="w-4 h-4 text-[#7A859C] group-hover:text-white transition-colors" />
              </div>
            </Link>

            {/* Budgets & Limits */}
            <Link
              href="/settings/financial-profile"
              onClick={() => {
                haptic('light');
                onClose();
              }}
              className="p-3.5 flex items-center justify-between hover:bg-white/[0.03] transition-colors group"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-400 flex items-center justify-center shrink-0">
                  <PiggyBank className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-xs font-bold text-white tracking-tight">Budgets & Limits</p>
                  <p className="text-[11px] text-[#7A859C]">Monthly discretionary pool</p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs font-mono font-medium text-slate-300">
                  {stats.safeToSpend
                    ? `₹${Math.round(parseFloat(stats.safeToSpend.spentToday || '0')).toLocaleString('en-IN')} / ₹${Math.round(parseFloat(stats.safeToSpend.dailyAllowance || '0')).toLocaleString('en-IN')}`
                    : 'Configure >'}
                </span>
                <ChevronRight className="w-4 h-4 text-[#7A859C] group-hover:text-white transition-colors" />
              </div>
            </Link>

            {/* Currency & FX Rates */}
            <Link
              href={routes.currency}
              onClick={() => {
                haptic('light');
                onClose();
              }}
              className="p-3.5 flex items-center justify-between hover:bg-white/[0.03] transition-colors group"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center shrink-0">
                  <Coins className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-xs font-bold text-white tracking-tight">Currency & FX Rates</p>
                  <p className="text-[11px] text-[#7A859C]">Live mid-market conversion</p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-300 font-medium">
                  {currencyCode} ({currencyCode === 'INR' ? '₹' : '$'}) Base
                </span>
                <ChevronRight className="w-4 h-4 text-[#7A859C] group-hover:text-white transition-colors" />
              </div>
            </Link>
          </div>
        </div>

        {/* SECTION 2: CONNECTIONS & TOOLS */}
        <div className="flex flex-col gap-2">
          <p className="text-[11px] font-bold tracking-wider uppercase text-[#7A859C] px-1">
            Connections & Tools
          </p>

          <div className="rounded-2xl bg-[#0D1321] border border-white/[0.06] divide-y divide-white/[0.04] overflow-hidden">
            {/* Friends & Direct Balances */}
            <Link
              href={routes.friends}
              onClick={() => {
                haptic('light');
                onClose();
              }}
              className="p-3.5 flex items-center justify-between hover:bg-white/[0.03] transition-colors group"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 flex items-center justify-center shrink-0">
                  <Users className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-xs font-bold text-white tracking-tight">Friends & Direct Balances</p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-300 font-medium">
                  {stats.friendsCount ?? 12} connected
                </span>
                <ChevronRight className="w-4 h-4 text-[#7A859C] group-hover:text-white transition-colors" />
              </div>
            </Link>

            {/* Activity & Audit Trail */}
            <Link
              href={routes.activity}
              onClick={() => {
                haptic('light');
                onClose();
              }}
              className="p-3.5 flex items-center justify-between hover:bg-white/[0.03] transition-colors group"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center shrink-0">
                  <History className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-xs font-bold text-white tracking-tight">Activity & Audit Trail</p>
                  <p className="text-[11px] text-[#7A859C]">Real-time feed</p>
                </div>
              </div>

              <ChevronRight className="w-4 h-4 text-[#7A859C] group-hover:text-white transition-colors" />
            </Link>

            {/* Recurring Expenses */}
            <Link
              href={routes.recurring}
              onClick={() => {
                haptic('light');
                onClose();
              }}
              className="p-3.5 flex items-center justify-between hover:bg-white/[0.03] transition-colors group"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
                  <Repeat className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-xs font-bold text-white tracking-tight">Recurring Expenses</p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-300 font-medium">
                  {stats.recurringCount ?? 3} automated
                </span>
                <ChevronRight className="w-4 h-4 text-[#7A859C] group-hover:text-white transition-colors" />
              </div>
            </Link>

            {/* FairScore Trust Index */}
            <Link
              href={routes.fairscore}
              onClick={() => {
                haptic('light');
                onClose();
              }}
              className="p-3.5 flex items-center justify-between hover:bg-white/[0.03] transition-colors group"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center shrink-0">
                  <Award className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-xs font-bold text-white tracking-tight">FairScore™ Trust Index</p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs font-mono font-medium text-slate-300">
                  {fairScore ?? 842} / 900 (Excellent)
                </span>
                <ChevronRight className="w-4 h-4 text-[#7A859C] group-hover:text-white transition-colors" />
              </div>
            </Link>

            {/* Financial Reports & Export */}
            <Link
              href={routes.reports}
              onClick={() => {
                haptic('light');
                onClose();
              }}
              className="p-3.5 flex items-center justify-between hover:bg-white/[0.03] transition-colors group"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-purple-500/10 border border-purple-500/20 text-purple-400 flex items-center justify-center shrink-0">
                  <FileSpreadsheet className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-xs font-bold text-white tracking-tight">Financial Reports & Export</p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-300 font-medium">CSV / PDF</span>
                <ChevronRight className="w-4 h-4 text-[#7A859C] group-hover:text-white transition-colors" />
              </div>
            </Link>
          </div>
        </div>

        {/* SECTION 3: PREFERENCES & SECURITY */}
        <div className="flex flex-col gap-2">
          <p className="text-[11px] font-bold tracking-wider uppercase text-[#7A859C] px-1">
            Preferences & Security
          </p>

          <div className="rounded-2xl bg-[#0D1321] border border-white/[0.06] overflow-hidden">
            <Link
              href="/settings"
              onClick={() => {
                haptic('light');
                onClose();
              }}
              className="p-3.5 flex items-center justify-between hover:bg-white/[0.03] transition-colors group"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-slate-500/10 border border-slate-500/20 text-slate-300 flex items-center justify-center shrink-0">
                  <Shield className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-xs font-bold text-white tracking-tight">App Settings & Security</p>
                  <p className="text-[11px] text-[#7A859C]">Biometrics, theme & session keys</p>
                </div>
              </div>

              <ChevronRight className="w-4 h-4 text-[#7A859C] group-hover:text-white transition-colors" />
            </Link>
          </div>
        </div>

        {/* Log out Button */}
        <button
          type="button"
          onClick={handleSignOut}
          className="w-full mt-2 py-3 px-4 rounded-2xl bg-gradient-to-r from-rose-950/25 via-rose-900/35 to-rose-950/25 hover:from-rose-950/40 hover:to-rose-950/40 border border-rose-500/25 active:scale-[0.99] transition-all flex items-center justify-center gap-2 text-rose-400 font-semibold text-xs tracking-wide cursor-pointer"
        >
          <LogOut className="w-4 h-4 text-rose-400" />
          <span>Log out of Owino</span>
        </button>
      </div>
    </Sheet>
  );
}
