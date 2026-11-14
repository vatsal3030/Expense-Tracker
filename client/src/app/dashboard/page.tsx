'use client';

import React, { useEffect, useState, Suspense } from 'react';
import {
  Box,
  Grid,
  Card,
  CardContent,
  Typography,
  Skeleton,
  useTheme,
  alpha,
  Chip,
  Avatar,
  List,
  ListItem,
  ListItemAvatar,
  ListItemText,
  Divider,
  IconButton,
  Tooltip,
  Button,
  LinearProgress,
} from '@mui/material';
import {
  TrendingUp,
  TrendingDown,
  AccountBalanceWallet,
  CallMade,
  CallReceived,
  ArrowForward,
  Receipt,
  Group,
  Handshake,
  EmojiEvents,
  Insights,
  Add as AddIcon,
  CheckCircleOutlined,
  CalendarToday,
} from '@mui/icons-material';
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip,
  ResponsiveContainer, PieChart, Pie, Cell,
} from 'recharts';
import AppLayout from '@/components/layout/AppLayout';
import { useAuth } from '@/providers/AuthProvider';
import { dashboardApi } from '@/lib/api';
import { useRouter, useSearchParams } from 'next/navigation';
import CoinSplitLoader from '@/components/common/CoinSplitLoader';
import Link from 'next/link';
import SmartQuickAddBar from '@/components/expense/SmartQuickAddBar';
import { useDataRefresh } from '@/lib/events';
import { useGamification } from '@/lib/useGamification';
import { formatINR } from '@/lib/utils';

const CATEGORY_COLORS: Record<string, string> = {
  FOOD: '#F59E0B',
  TRANSPORT: '#3B82F6',
  ENTERTAINMENT: '#8B5CF6',
  SHOPPING: '#EC4899',
  UTILITIES: '#EAB308',
  RENT: '#6366F1',
  HEALTH: '#EF4444',
  EDUCATION: '#14B8A6',
  TRAVEL: '#F59E0B',
  GROCERIES: '#22C55E',
  SUBSCRIPTIONS: '#64748B',
  GENERAL: '#94A3B8',
  OTHER: '#CBD5E1',
  INSURANCE: '#D97706',
  GIFTS: '#F43F5E',
  DONATIONS: '#059669',
  INVESTMENTS: '#047857',
  SALARY: '#10B981',
  FREELANCE: '#34D399',
};

interface DashboardData {
  youOwe: number;
  owedToYou: number;
  totalBalance: number;
  thisMonth: { total: number; count: number; change: number };
  categoryBreakdown: Array<{ category: string; amount: number; count: number }>;
  groupsCount: number;
  pendingSettlements: number;
  recentActivities: Array<any>;
}

function DashboardContent() {
  const theme = useTheme();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, profile, loading: authLoading } = useAuth();
  const { fairScore, streakDays, tier } = useGamification();
  const [data, setData] = useState<DashboardData | null>(null);
  const [trendData, setTrendData] = useState<Array<{ month: string; amount: number }>>([]);
  const [loading, setLoading] = useState(true);

  const tabParam = searchParams.get('tab') as 'overview' | 'breakdown' | 'balances' | 'activity' | null;
  const [activeTab, setActiveTab] = useState<'overview' | 'breakdown' | 'balances' | 'activity'>('overview');
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    if (tabParam && ['overview', 'breakdown', 'balances', 'activity'].includes(tabParam)) {
      setActiveTab(tabParam);
    }
  }, [tabParam]);

  const handleTabChange = (tab: 'overview' | 'breakdown' | 'balances' | 'activity') => {
    setActiveTab(tab);
    router.replace(`/dashboard?tab=${tab}`, { scroll: false });
  };

  const isLight = theme.palette.mode === 'light';

  useEffect(() => {
    setMounted(true);
    try {
      const saved = localStorage.getItem('fairshare_cached_summary');
      if (saved) {
        setData(JSON.parse(saved));
        setLoading(false);
      }
      const savedTrend = localStorage.getItem('fairshare_cached_trend');
      if (savedTrend) setTrendData(JSON.parse(savedTrend));
    } catch {}
  }, []);

  const hasLoadedDashboardRef = React.useRef(false);

  useEffect(() => {
    if (!authLoading && !user && !profile) {
      router.push('/auth/login');
    }
  }, [user?.id, profile, authLoading, router]);

  useEffect(() => {
    if ((user?.id || profile?.id) && !hasLoadedDashboardRef.current) {
      hasLoadedDashboardRef.current = true;
      fetchDashboard();
    }
  }, [user?.id, profile?.id]);

  useDataRefresh(React.useCallback((detail?: any) => {
    if (detail?.type === 'expense' && detail?.data) {
      // Optimistically update dashboard total spend and recent activity instantly
      setData((prev: any) => {
        if (!prev) return prev;
        const addedAmount = Number(detail.data.amount) || 0;
        return {
          ...prev,
          totalSpend: (Number(prev.totalSpend) || 0) + addedAmount,
          recentExpenses: [detail.data, ...(prev.recentExpenses || []).slice(0, 4)],
        };
      });
    }
    fetchDashboard(false);
  }, []));

  const fetchDashboard = async (retry = true) => {
    try {
      const [summaryRes, trendRes] = await Promise.allSettled([
        dashboardApi.getSummary(),
        dashboardApi.getSpendingTrend(),
      ]);

      if (summaryRes.status === 'fulfilled' && summaryRes.value.data?.data) {
        setData(summaryRes.value.data.data);
        if (typeof window !== 'undefined') {
          try {
            localStorage.setItem('fairshare_cached_summary', JSON.stringify(summaryRes.value.data.data));
          } catch {}
        }
      }
      if (trendRes.status === 'fulfilled' && trendRes.value.data?.data) {
        setTrendData(trendRes.value.data.data || []);
        if (typeof window !== 'undefined') {
          try {
            localStorage.setItem('fairshare_cached_trend', JSON.stringify(trendRes.value.data.data));
          } catch {}
        }
      }

      if (retry && (summaryRes.status === 'rejected' || trendRes.status === 'rejected')) {
        setTimeout(() => fetchDashboard(false), 800);
      }
    } catch (error) {
      console.error('Dashboard fetch error:', error);
      if (retry) {
        setTimeout(() => fetchDashboard(false), 800);
      }
    } finally {
      setLoading(false);
    }
  };

  const formatCurrency = (amount: number) => {
    return formatINR(amount);
  };


  const totalSpent = data?.categoryBreakdown?.reduce((acc, c) => acc + c.amount, 0) || 1;

  return (
    <AppLayout>
      <Box className="animate-fade-in" sx={{ pb: { xs: 8, sm: 6 }, width: '100%', maxWidth: '100%', minWidth: 0, overflowX: 'hidden' }}>
        {/* Top Header Row */}
        <Box sx={{ mb: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, justifyContent: 'space-between', alignItems: { xs: 'flex-start', sm: 'center' }, gap: 2 }}>
            <div>
              <Typography fontWeight={700} sx={{ letterSpacing: '-0.02em', color: 'var(--ink-0, #f4f7f6)', fontSize: { xs: '1.35rem', sm: '1.65rem' } }}>
                Dashboard
              </Typography>
              <Typography variant="body2" sx={{ color: 'var(--ink-1, rgba(244,247,246,0.74))', mt: 0.25, fontSize: { xs: '0.82rem', sm: '0.9rem' } }}>
                Your balances and recent activity
              </Typography>
            </div>

            {/* Actions */}
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, flexWrap: 'wrap', width: { xs: '100%', sm: 'auto' } }}>
              <Button
                variant="outlined"
                size="small"
                component={Link}
                href="/settlements"
                prefetch={true}
                startIcon={<CheckCircleOutlined fontSize="small" />}
                className="glass"
                sx={{
                  flex: { xs: 1, sm: 'none' },
                  borderRadius: 'var(--r-md, 14px)',
                  borderColor: 'var(--glass-1-border)',
                  color: 'var(--ink-0, #f4f7f6)',
                  fontWeight: 600,
                  textTransform: 'none',
                  px: 2,
                  py: 0.75,
                  fontSize: '0.85rem',
                  '&:hover': {
                    bgcolor: 'rgba(255, 255, 255, 0.06)',
                  },
                }}
              >
                Settle up
              </Button>
              <Button
                variant="contained"
                size="small"
                component={Link}
                href="/expenses/new"
                prefetch={true}
                startIcon={<AddIcon fontSize="small" />}
                sx={{
                  flex: { xs: 1, sm: 'none' },
                  borderRadius: 'var(--r-md, 14px)',
                  bgcolor: 'var(--accent, #34d399)',
                  color: 'var(--on-accent, #04130d)',
                  fontWeight: 600,
                  textTransform: 'none',
                  px: 2.25,
                  py: 0.75,
                  fontSize: '0.85rem',
                  boxShadow: '0 6px 16px -6px rgba(16,185,129,0.5)',
                  '&:hover': {
                    filter: 'brightness(1.05)',
                    bgcolor: 'var(--accent, #34d399)',
                  },
                }}
              >
                Add expense
              </Button>
            </Box>
          </Box>
        </Box>

        {/* Smart Natural Language Quick-Add Bar */}
        <SmartQuickAddBar onExpenseCreated={fetchDashboard} />

        {/* Segmented Control */}
        <Box sx={{ display: 'flex', justifyContent: 'center', mb: { xs: 2, sm: 2.5 } }}>
          <Box
            role="tablist"
            className="glass"
            sx={{
              display: 'inline-flex',
              alignItems: 'center',
              p: 0.5,
              borderRadius: 'var(--r-pill, 999px)',
              gap: 0.5,
              maxWidth: '100%',
              overflowX: 'auto',
            }}
          >
            {(['overview', 'breakdown', 'balances', 'activity'] as const).map((tab) => {
              const active = activeTab === tab;
              return (
                <Button
                  key={tab}
                  size="small"
                  onClick={() => handleTabChange(tab)}
                  sx={{
                    borderRadius: 'var(--r-pill, 999px)',
                    px: { xs: 1.5, sm: 2.5 },
                    py: 0.5,
                    fontSize: { xs: '0.78rem', sm: '0.84rem' },
                    fontWeight: active ? 600 : 500,
                    textTransform: 'capitalize',
                    color: active ? 'var(--ink-0, #f4f7f6)' : 'var(--ink-1, rgba(244,247,246,0.74))',
                    bgcolor: active ? 'rgba(255, 255, 255, 0.10)' : 'transparent',
                    boxShadow: active ? 'var(--highlight-top)' : 'none',
                    border: active ? '1px solid var(--glass-2-border)' : '1px solid transparent',
                    '&:hover': {
                      bgcolor: active ? 'rgba(255, 255, 255, 0.12)' : 'rgba(255, 255, 255, 0.04)',
                      color: 'var(--ink-0, #f4f7f6)',
                    },
                    transition: 'all 0.2s cubic-bezier(0.2, 0.8, 0.2, 1)',
                  }}
                >
                  {tab}
                </Button>
              );
            })}
          </Box>
        </Box>

        {/* Financial Metrics Cards */}
        {(activeTab === 'overview' || activeTab === 'balances') && (
        <Grid container spacing={{ xs: 1.5, sm: 2 }} sx={{ mb: { xs: 2.5, sm: 3 } }}>
          {/* Card 1: Net Balance */}
          <Grid size={{ xs: 6, sm: 6, md: 3 }}>
            <Box
              className="glass p-4 sm:p-5 rounded-[var(--r-lg)] h-full flex flex-col justify-between"
            >
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1 }}>
                <span className="text-[12px] font-semibold uppercase tracking-[0.06em] text-[var(--ink-2)]">
                  Net Balance
                </span>
                <Box
                  sx={{
                    width: 28,
                    height: 28,
                    borderRadius: 'var(--r-sm, 10px)',
                    bgcolor: 'rgba(52, 211, 153, 0.12)',
                    color: 'var(--accent, #34d399)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <AccountBalanceWallet sx={{ fontSize: 16 }} />
                </Box>
              </Box>

              {loading ? (
                <Skeleton width="70%" height={32} />
              ) : (
                <div
                  className={`text-[24px] sm:text-[28px] font-semibold font-mono tabular-nums leading-tight ${
                    (data?.totalBalance ?? 0) >= 0 ? 'text-[var(--pos)]' : 'text-[var(--neg)]'
                  }`}
                >
                  {formatCurrency(data?.totalBalance ?? 0)}
                </div>
              )}

              <span className="text-[12px] text-[var(--ink-2)] mt-2">
                {(data?.totalBalance ?? 0) >= 0 ? 'net positive' : 'settlement needed'}
              </span>
            </Box>
          </Grid>

          {/* Card 2: You Owe */}
          <Grid size={{ xs: 6, sm: 6, md: 3 }}>
            <Box
              className="glass p-4 sm:p-5 rounded-[var(--r-lg)] h-full flex flex-col justify-between"
            >
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1 }}>
                <span className="text-[12px] font-semibold uppercase tracking-[0.06em] text-[var(--ink-2)]">
                  You Owe
                </span>
                <Box
                  sx={{
                    width: 28,
                    height: 28,
                    borderRadius: 'var(--r-sm, 10px)',
                    bgcolor: 'rgba(251, 113, 133, 0.12)',
                    color: 'var(--neg, #fb7185)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <CallMade sx={{ fontSize: 16 }} />
                </Box>
              </Box>

              {loading ? (
                <Skeleton width="60%" height={32} />
              ) : (
                <div className="text-[24px] sm:text-[28px] font-semibold font-mono tabular-nums leading-tight text-[var(--neg)]">
                  {formatCurrency(data?.youOwe ?? 0)}
                </div>
              )}

              <span className="text-[12px] text-[var(--ink-2)] mt-2">
                {data?.youOwe ? 'pending balance' : 'all settled'}
              </span>
            </Box>
          </Grid>

          {/* Card 3: Owed to You */}
          <Grid size={{ xs: 6, sm: 6, md: 3 }}>
            <Box
              className="glass p-4 sm:p-5 rounded-[var(--r-lg)] h-full flex flex-col justify-between"
            >
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1 }}>
                <span className="text-[12px] font-semibold uppercase tracking-[0.06em] text-[var(--ink-2)]">
                  Owed to You
                </span>
                <Box
                  sx={{
                    width: 28,
                    height: 28,
                    borderRadius: 'var(--r-sm, 10px)',
                    bgcolor: 'rgba(52, 211, 153, 0.12)',
                    color: 'var(--pos, #34d399)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <CallReceived sx={{ fontSize: 16 }} />
                </Box>
              </Box>

              {loading ? (
                <Skeleton width="60%" height={32} />
              ) : (
                <div className="text-[24px] sm:text-[28px] font-semibold font-mono tabular-nums leading-tight text-[var(--pos)]">
                  {formatCurrency(data?.owedToYou ?? 0)}
                </div>
              )}

              <span className="text-[12px] text-[var(--ink-2)] mt-2">
                {data?.owedToYou ? 'to collect' : 'no receivables'}
              </span>
            </Box>
          </Grid>

          {/* Card 4: This Month */}
          <Grid size={{ xs: 6, sm: 6, md: 3 }}>
            <Box
              className="glass p-4 sm:p-5 rounded-[var(--r-lg)] h-full flex flex-col justify-between"
            >
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1 }}>
                <span className="text-[12px] font-semibold uppercase tracking-[0.06em] text-[var(--ink-2)]">
                  This Month
                </span>
                <Box
                  sx={{
                    width: 28,
                    height: 28,
                    borderRadius: 'var(--r-sm, 10px)',
                    bgcolor: 'rgba(255, 255, 255, 0.06)',
                    color: 'var(--ink-1)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <CalendarToday sx={{ fontSize: 15 }} />
                </Box>
              </Box>

              {loading ? (
                <Skeleton width="60%" height={32} />
              ) : (
                <div className="text-[24px] sm:text-[28px] font-semibold font-mono tabular-nums leading-tight text-[var(--ink-0)]">
                  {formatCurrency(data?.thisMonth?.total ?? 0)}
                </div>
              )}

              <span className="text-[12px] text-[var(--ink-2)] mt-2">
                {data?.thisMonth?.change !== undefined && (data?.thisMonth?.total ?? 0) > 0
                  ? `${data.thisMonth.change > 0 ? '+' : ''}${data.thisMonth.change}% vs last month`
                  : '—'}
              </span>
            </Box>
          </Grid>
        </Grid>
        )}

        {/* Compact Single FairScore Card */}
        {activeTab === 'overview' && (
          <Box className="glass p-5 rounded-[var(--r-lg)] mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
              <Box
                sx={{
                  width: 44,
                  height: 44,
                  borderRadius: 'var(--r-md, 14px)',
                  bgcolor: 'rgba(52, 211, 153, 0.14)',
                  color: 'var(--accent, #34d399)',
                  border: '1px solid rgba(52, 211, 153, 0.25)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <EmojiEvents sx={{ fontSize: 22 }} />
              </Box>
              <Box>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Typography variant="subtitle1" fontWeight={600} sx={{ color: 'var(--ink-0)', fontSize: '0.95rem' }}>
                    FairScore: {fairScore} / 1000
                  </Typography>
                  <Box
                    sx={{
                      px: 1,
                      py: 0.2,
                      borderRadius: 'var(--r-sm, 10px)',
                      bgcolor: 'rgba(52, 211, 153, 0.14)',
                      color: 'var(--accent, #34d399)',
                      border: '1px solid rgba(52, 211, 153, 0.25)',
                      fontSize: '0.72rem',
                      fontWeight: 600,
                    }}
                  >
                    {tier} Tier
                  </Box>
                </Box>
                <Typography variant="body2" sx={{ color: 'var(--ink-1)', fontSize: '0.82rem', mt: 0.25 }}>
                  Active streak: {streakDays} days
                </Typography>
              </Box>
            </Box>

            <Button
              size="small"
              component={Link}
              href="/fairscore"
              prefetch={true}
              variant="outlined"
              className="glass"
              endIcon={<ArrowForward fontSize="small" />}
              sx={{
                borderRadius: 'var(--r-md, 14px)',
                borderColor: 'var(--glass-1-border)',
                color: 'var(--ink-0)',
                textTransform: 'none',
                fontWeight: 600,
                px: 2,
                py: 0.6,
                fontSize: '0.82rem',
                '&:hover': { bgcolor: 'rgba(255, 255, 255, 0.06)' },
              }}
            >
              View details
            </Button>
          </Box>
        )}

        {/* Charts & Analytics Row (Liquid Glass Chart Containers) */}
        {(activeTab === 'overview' || activeTab === 'breakdown') && (
        <Grid container spacing={{ xs: 1.5, sm: 2.5, md: 3 }} sx={{ mb: 4 }}>
          {/* Spending Trend Chart */}
          <Grid size={{ xs: 12, md: 7 }}>
            <Card
              className="glass-secondary glass-specular-top"
              sx={{
                height: '100%',
                borderRadius: 4,
                border: `1px solid ${isLight ? 'rgba(255, 255, 255, 0.85)' : 'rgba(255, 255, 255, 0.10)'}`,
              }}
            >
              <CardContent sx={{ p: { xs: 2, sm: 2.5, md: 3 } }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
                  <Box>
                    <Typography variant="h6" fontWeight={700} sx={{ letterSpacing: '-0.01em', color: 'var(--ink-0)' }}>
                      Spending Trend
                    </Typography>
                    <Typography variant="caption" sx={{ color: 'var(--ink-1)' }}>
                      Monthly transaction flow & shared obligations
                    </Typography>
                  </Box>
                  <Button
                    size="small"
                    component={Link}
                    href="/analytics"
                    prefetch={true}
                    endIcon={<ArrowForward fontSize="small" />}
                    sx={{ color: 'var(--accent, #34d399)', fontWeight: 600, fontSize: '0.8rem', textTransform: 'none' }}
                  >
                    Insights
                  </Button>
                </Box>

                {loading ? (
                  <Skeleton variant="rectangular" height={280} sx={{ borderRadius: 3 }} animation="wave" />
                ) : trendData.length === 0 ? (
                  <Box sx={{ textAlign: 'center', py: 8, color: 'text.secondary' }}>
                    <Receipt sx={{ fontSize: 48, opacity: 0.3, mb: 1 }} />
                    <Typography variant="body2">No trend data available yet</Typography>
                  </Box>
                ) : mounted ? (
                  <ResponsiveContainer minWidth={100} width="100%" height={280}>
                    <AreaChart data={trendData}>
                      <defs>
                        <linearGradient id="spendingCurve" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor={isLight ? '#059669' : '#10B981'} stopOpacity={0.28} />
                          <stop offset="95%" stopColor={isLight ? '#059669' : '#10B981'} stopOpacity={0.0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke={isLight ? 'rgba(0, 0, 0, 0.05)' : 'rgba(255, 255, 255, 0.06)'} vertical={false} />
                      <XAxis
                        dataKey="month"
                        tick={{ fill: theme.palette.text.secondary, fontSize: 11 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        tick={{ fill: theme.palette.text.secondary, fontSize: 11 }}
                        axisLine={false}
                        tickLine={false}
                        tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`}
                      />
                      <RechartsTooltip
                        contentStyle={{
                          background: isLight ? 'rgba(255, 255, 255, 0.94)' : 'rgba(16, 22, 32, 0.90)',
                          backdropFilter: 'blur(20px)',
                          WebkitBackdropFilter: 'blur(20px)',
                          border: `1px solid ${isLight ? 'rgba(0,0,0,0.08)' : 'rgba(255, 255, 255, 0.12)'}`,
                          borderRadius: 12,
                          boxShadow: '0 8px 32px rgba(0,0,0,0.25)',
                          fontSize: '0.8rem',
                          color: isLight ? '#111827' : '#F3F4F6',
                        }}
                        formatter={(value: any) => [formatCurrency(Number(value) || 0), 'Amount']}
                      />
                      <Area
                        type="monotone"
                        dataKey="amount"
                        stroke={isLight ? '#059669' : '#10B981'}
                        strokeWidth={2.5}
                        fillOpacity={1}
                        fill="url(#spendingCurve)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                ) : (
                  <Skeleton variant="rectangular" height={280} sx={{ borderRadius: 3 }} />
                )}
              </CardContent>
            </Card>
          </Grid>

          {/* Spending Breakdown */}
          <Grid size={{ xs: 12, md: 5 }}>
            <Card
              className="glass-secondary glass-specular-top"
              sx={{
                height: '100%',
                borderRadius: 4,
                border: `1px solid ${isLight ? 'rgba(255, 255, 255, 0.85)' : 'rgba(255, 255, 255, 0.10)'}`,
              }}
            >
              <CardContent sx={{ p: { xs: 2, sm: 2.5, md: 3 } }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                  <Typography variant="h6" fontWeight={700} sx={{ letterSpacing: '-0.01em' }}>
                    Category Breakdown
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    This Month
                  </Typography>
                </Box>

                {loading ? (
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5, py: 2 }}>
                    {[1, 2, 3, 4].map((i) => (
                      <Box key={i}>
                        <Skeleton width="40%" height={20} />
                        <Skeleton width="100%" height={10} sx={{ mt: 1, borderRadius: 2 }} />
                      </Box>
                    ))}
                  </Box>
                ) : data?.categoryBreakdown && data.categoryBreakdown.length > 0 ? (
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1 }}>
                    {data.categoryBreakdown.slice(0, 5).map((cat, i) => {
                      const percentage = Math.round((cat.amount / totalSpent) * 100);
                      const color = CATEGORY_COLORS[cat.category] || (isLight ? '#059669' : '#10B981');
                      return (
                        <Box key={i}>
                          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.75 }}>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                              <Box
                                sx={{
                                  width: 8,
                                  height: 8,
                                  borderRadius: '50%',
                                  bgcolor: color,
                                }}
                              />
                              <Typography variant="body2" sx={{ fontWeight: 600, fontSize: '0.825rem', textTransform: 'capitalize' }}>
                                {cat.category.toLowerCase()}
                              </Typography>
                            </Box>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                              <Typography variant="body2" fontWeight={700} sx={{ fontSize: '0.825rem' }}>
                                {formatCurrency(cat.amount)}
                              </Typography>
                              <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.75rem', minWidth: 32, textAlign: 'right' }}>
                                {percentage}%
                              </Typography>
                            </Box>
                          </Box>
                          <LinearProgress
                            variant="determinate"
                            value={percentage}
                            sx={{
                              height: 6,
                              borderRadius: 3,
                              bgcolor: isLight ? 'rgba(0,0,0,0.06)' : 'rgba(255, 255, 255, 0.08)',
                              '& .MuiLinearProgress-bar': {
                                bgcolor: color,
                                borderRadius: 3,
                              },
                            }}
                          />
                        </Box>
                      );
                    })}
                  </Box>
                ) : (
                  <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
                    <Receipt sx={{ fontSize: 44, opacity: 0.3, mb: 1 }} />
                    <Typography variant="body2">No category expenses yet</Typography>
                  </Box>
                )}
              </CardContent>
            </Card>
          </Grid>
        </Grid>
        )}

        {/* Quick Stats & Recent Activity */}
        {(activeTab === 'overview' || activeTab === 'activity') && (
        <Grid container spacing={{ xs: 1.5, sm: 2.5, md: 3 }}>
          {/* Quick Metrics */}
          {activeTab === 'overview' && (
          <Grid size={{ xs: 12, md: 4 }}>
            <Card
              className="glass-secondary glass-specular-top"
              sx={{
                borderRadius: 4,
                border: `1px solid ${isLight ? 'rgba(255, 255, 255, 0.85)' : 'rgba(255, 255, 255, 0.10)'}`,
                height: '100%',
              }}
            >
              <CardContent sx={{ p: { xs: 2, sm: 2.5, md: 3 } }}>
                <Typography variant="h6" fontWeight={700} sx={{ mb: 2, letterSpacing: '-0.01em' }}>
                  Quick Summary
                </Typography>
                {[
                  { icon: <Receipt fontSize="small" />, label: 'Expenses this month', value: data?.thisMonth?.count ?? 0, color: isLight ? '#059669' : '#10B981' },
                  { icon: <Group fontSize="small" />, label: 'Active groups', value: data?.groupsCount ?? 0, color: '#3B82F6' },
                  { icon: <Handshake fontSize="small" />, label: 'Pending settlements', value: data?.pendingSettlements ?? 0, color: '#F59E0B' },
                ].map((stat, i) => (
                  <Box
                    key={i}
                    sx={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      py: 1.75,
                      borderBottom: i < 2 ? `1px solid ${isLight ? 'rgba(0,0,0,0.06)' : 'rgba(255, 255, 255, 0.08)'}` : 'none',
                    }}
                  >
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                      <Box
                        sx={{
                          width: 36,
                          height: 36,
                          borderRadius: 2.5,
                          bgcolor: alpha(stat.color, 0.12),
                          border: `1px solid ${alpha(stat.color, 0.25)}`,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: stat.color,
                        }}
                      >
                        {stat.icon}
                      </Box>
                      <Typography variant="body2" color="text.secondary" fontWeight={500}>
                        {stat.label}
                      </Typography>
                    </Box>
                    <Typography variant="h6" fontWeight={700}>
                      {loading ? <Skeleton width={28} /> : stat.value}
                    </Typography>
                  </Box>
                ))}
              </CardContent>
            </Card>
          </Grid>
          )}

          {/* Recent Activity */}
          <Grid size={{ xs: 12, md: activeTab === 'activity' ? 12 : 8 }}>
            <Card
              className="glass-secondary glass-specular-top"
              sx={{
                borderRadius: 4,
                border: `1px solid ${isLight ? 'rgba(255, 255, 255, 0.85)' : 'rgba(255, 255, 255, 0.10)'}`,
              }}
            >
              <CardContent sx={{ p: { xs: 2, sm: 2.5, md: 3 } }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                  <Typography variant="h6" fontWeight={700} sx={{ letterSpacing: '-0.01em' }}>
                    Recent Activity
                  </Typography>
                  <Button
                    size="small"
                    component={Link}
                    href="/activity"
                    prefetch={true}
                    endIcon={<ArrowForward fontSize="small" />}
                    sx={{ color: isLight ? '#059669' : '#34D399', fontWeight: 600, fontSize: '0.8rem', textTransform: 'none' }}
                  >
                    View All
                  </Button>
                </Box>

                {loading ? (
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    {[1, 2, 3, 4].map((i) => (
                      <Box key={i} sx={{ display: 'flex', gap: 2, py: 1, alignItems: 'center' }}>
                        <Skeleton variant="circular" width={38} height={38} animation="wave" />
                        <Box sx={{ flex: 1 }}>
                          <Skeleton width="55%" height={20} animation="wave" />
                          <Skeleton width="28%" height={14} sx={{ mt: 0.5 }} animation="wave" />
                        </Box>
                        <Skeleton width={50} height={18} animation="wave" />
                      </Box>
                    ))}
                  </Box>
                ) : data?.recentActivities && data.recentActivities.length > 0 ? (
                  <List disablePadding>
                    {data.recentActivities.map((activity: any, i: number) => (
                      <React.Fragment key={activity.id}>
                        <ListItem disablePadding sx={{ py: 1.25 }}>
                          <ListItemAvatar>
                            <Avatar
                              src={activity.user?.avatarUrl}
                              sx={{
                                width: 36,
                                height: 36,
                                bgcolor: isLight ? 'rgba(5, 150, 105, 0.12)' : 'rgba(16, 185, 129, 0.15)',
                                color: isLight ? '#059669' : '#34D399',
                                border: `1px solid ${isLight ? 'rgba(5, 150, 105, 0.25)' : 'rgba(16, 185, 129, 0.3)'}`,
                                fontSize: '0.8rem',
                                fontWeight: 700,
                              }}
                            >
                              {activity.user?.name?.charAt(0) || '?'}
                            </Avatar>
                          </ListItemAvatar>
                          <ListItemText
                            disableTypography
                            primary={
                              <Typography variant="body2" sx={{ color: 'text.primary' }}>
                                <strong>{activity.user?.name}</strong> {activity.message}
                              </Typography>
                            }
                            secondary={
                              <Typography variant="caption" color="text.secondary">
                                {activity.group?.name ? `in ${activity.group.name} • ` : ''}
                                {new Date(activity.createdAt).toLocaleDateString('en-IN', {
                                  day: 'numeric',
                                  month: 'short',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </Typography>
                            }
                          />
                        </ListItem>
                        {i < data.recentActivities.length - 1 && (
                          <Divider component="li" sx={{ borderColor: isLight ? 'rgba(0,0,0,0.06)' : 'rgba(255, 255, 255, 0.08)' }} />
                        )}
                      </React.Fragment>
                    ))}
                  </List>
                ) : (
                  <Box sx={{ textAlign: 'center', py: 5, color: 'text.secondary' }}>
                    <Typography variant="body2">No recent transactions or activity</Typography>
                    <Typography variant="caption">Start by creating a group or recording an expense</Typography>
                  </Box>
                )}
              </CardContent>
            </Card>
          </Grid>
        </Grid>
        )}
      </Box>
    </AppLayout>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<CoinSplitLoader />}>
      <DashboardContent />
    </Suspense>
  );
}
