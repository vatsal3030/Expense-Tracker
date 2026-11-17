'use client';

import React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Sheet from '@/components/ui/Sheet';
import { useAuth } from '@/providers/AuthProvider';
import {
  Handshake,
  Users,
  BarChart3,
  FileSpreadsheet,
  Award,
  PiggyBank,
  Repeat,
  Coins,
  History,
  Settings,
  LogOut,
  ChevronRight,
} from 'lucide-react';
import { Avatar, Button } from '@mui/material';

import { routes } from '@/lib/routes';

interface MoreSheetProps {
  open: boolean;
  onClose: () => void;
}

const MORE_LINKS = [
  // Money family = Emerald
  { label: 'Settlements', icon: Handshake, path: routes.settlements, color: '#10B981' },
  { label: 'Budgets', icon: PiggyBank, path: routes.budgets, color: '#10B981' },
  { label: 'Currency', icon: Coins, path: routes.currency, color: '#10B981' },
  // People & insight family = Indigo
  { label: 'Friends', icon: Users, path: routes.friends, color: '#8B93FF' },
  { label: 'Analytics', icon: BarChart3, path: routes.analytics, color: '#8B93FF' },
  { label: 'Reports', icon: FileSpreadsheet, path: routes.reports, color: '#8B93FF' },
  { label: 'FairScore', icon: Award, path: routes.fairscore, color: '#8B93FF' },
  // Time family = Amber
  { label: 'Recurring', icon: Repeat, path: routes.recurring, color: '#F59E0B' },
  { label: 'Activity', icon: History, path: routes.activity, color: '#F59E0B' },
  // System = Neutral
  { label: 'Settings', icon: Settings, path: routes.settings(), color: '#94A3B8' },
];

export default function MoreSheet({ open, onClose }: MoreSheetProps) {
  const { user, profile, signOut } = useAuth();
  const router = useRouter();

  const handleSignOut = async () => {
    onClose();
    await signOut();
    router.push('/auth/login');
  };

  const displayName = profile?.name || user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'User';
  const displayEmail = user?.email || profile?.email || '';

  return (
    <Sheet
      open={open}
      onClose={onClose}
      snapPoint="90%"
      dragHandle={true}
      title="All Features & Settings"
      maxWidth={500}
    >
      <div className="flex flex-col gap-4 pb-2">
        {/* Profile Card */}
        <div className="p-3.5 rounded-2xl bg-white/[0.05] border border-white/10 border-t-white/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.20),0_4px_16px_rgba(0,0,0,0.3)] backdrop-blur-md flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Avatar
              src={profile?.avatarUrl || user?.user_metadata?.avatar_url || undefined}
              sx={{
                width: 44,
                height: 44,
                bgcolor: 'rgba(16, 185, 129, 0.2)',
                color: '#34D399',
                border: '1.5px solid rgba(52, 211, 153, 0.45)',
                fontWeight: 700,
                fontSize: '1rem',
              }}
            >
              {displayName.charAt(0).toUpperCase()}
            </Avatar>
            <div>
              <span className="text-sm font-bold text-slate-100 block">{displayName}</span>
              <span className="text-xs text-slate-400 block truncate max-w-[200px]">{displayEmail}</span>
            </div>
          </div>
          <Link
            href="/settings"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white transition-colors"
          >
            <ChevronRight className="w-5 h-5" />
          </Link>
        </div>

        {/* 3-Column Navigation Grid (GlassyUI Controls) */}
        <div className="grid grid-cols-3 gap-2.5 py-1">
          {MORE_LINKS.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.label}
                href={item.path}
                prefetch={true}
                onClick={onClose}
                className="flex flex-col items-center justify-center p-3 rounded-2xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/10 border-t-white/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_2px_8px_rgba(0,0,0,0.25)] backdrop-blur-md active:scale-95 transition-all text-center group"
              >
                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center mb-1.5 transition-transform group-hover:scale-105"
                  style={{
                    backgroundColor: `${item.color}18`,
                    border: `1px solid ${item.color}35`,
                    color: item.color,
                  }}
                >
                  <Icon className="w-5 h-5" />
                </div>
                <span className="text-[11px] font-semibold text-slate-200">{item.label}</span>
              </Link>
            );
          })}
        </div>

        {/* Sign Out Ghost Button */}
        <div className="pt-2">
          <Button
            fullWidth
            variant="text"
            startIcon={<LogOut className="w-4 h-4 text-rose-400" />}
            onClick={handleSignOut}
            sx={{
              color: '#F43F5E',
              fontWeight: 650,
              fontSize: '0.825rem',
              py: 1,
              borderRadius: 2,
              textTransform: 'none',
              '&:hover': { bgcolor: 'rgba(244, 63, 94, 0.08)' },
            }}
          >
            Sign out of Owino
          </Button>
        </div>
      </div>
    </Sheet>
  );
}

