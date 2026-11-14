'use client';

import React, { useEffect, useState, useCallback, useRef, useMemo } from 'react';
import {
  Box,
  Typography,
  Card,
  CardContent,
  Button,
  List,
  ListItem,
  ListItemAvatar,
  ListItemText,
  Avatar,
  Chip,
  Skeleton,
  useTheme,
  useMediaQuery,
  alpha,
  IconButton,
  Divider,
  Tabs,
  Tab,
  Pagination,
  Grid,
} from '@mui/material';
import {
  Check,
  Close,
  ArrowForward,
  Handshake,
  QrCode2,
  AutoAwesome,
  TrendingFlat,
  WhatsApp,
} from '@mui/icons-material';
import AppLayout from '@/components/layout/AppLayout';
import { useAuth } from '@/providers/AuthProvider';
import { settlementApi } from '@/lib/api';
import { formatShortName, formatINR } from '@/lib/utils';
import { useRouter } from 'next/navigation';
import UpiPaymentModal from '@/components/settlement/UpiPaymentModal';

export default function SettlementsPage() {
  const theme = useTheme();
  const isLight = theme.palette.mode === 'light';
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  const router = useRouter();
  const { user, profile, loading: authLoading } = useAuth();
  const [settlements, setSettlements] = useState<any[]>([]);
  const [simplifiedData, setSimplifiedData] = useState<{
    simplifiedDebts: Array<{ from: any; to: any; amount: number }>;
    currentUserBalance: number;
    savingsCount: number;
  } | null>(null);
  const [simplifiedLoading, setSimplifiedLoading] = useState(true);
  const [debtFilter, setDebtFilter] = useState<'me' | 'all'>('me');
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [upiModal, setUpiModal] = useState<{
    open: boolean;
    payeeName: string;
    amount: number;
    settlementId?: string;
  }>({
    open: false,
    payeeName: '',
    amount: 0,
  });

  const hasLoadedSettlementsRef = React.useRef(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('fairshare_cached_settlements');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setSettlements(parsed);
          setLoading(false);
          hasLoadedSettlementsRef.current = true;
        }
      }
    } catch {}
  }, []);

  useEffect(() => {
    if (!authLoading && !user) router.push('/auth/login');
  }, [user?.id, authLoading, router]);

  const isFetchingSettlementsRef = useRef(false);

  const fetchSettlements = useCallback(async () => {
    if (isFetchingSettlementsRef.current) return;
    isFetchingSettlementsRef.current = true;
    try {
      if (!hasLoadedSettlementsRef.current && settlements.length === 0) {
        setLoading(true);
      }
      if (!simplifiedData) {
        setSimplifiedLoading(true);
      }
      const params: Record<string, any> = { page, limit: 50 };

      const [listRes, simplifiedRes] = await Promise.allSettled([
        settlementApi.list(params),
        settlementApi.getSimplified(),
      ]);

      if (listRes.status === 'fulfilled') {
        const data = listRes.value.data?.data || [];
        setSettlements(data);
        setTotalPages(listRes.value.data?.pagination?.totalPages || 1);
        if (typeof window !== 'undefined') {
          try {
            localStorage.setItem('fairshare_cached_settlements', JSON.stringify(data));
          } catch {}
        }
      }
      if (simplifiedRes.status === 'fulfilled') {
        setSimplifiedData(simplifiedRes.value.data?.data || null);
      }
      hasLoadedSettlementsRef.current = true;
    } catch (error) {
      console.error('Fetch settlements error:', error);
    } finally {
      isFetchingSettlementsRef.current = false;
      setLoading(false);
      setSimplifiedLoading(false);
    }
  }, [page, settlements.length]);

  useEffect(() => {
    if (user?.id) fetchSettlements();
  }, [user?.id, fetchSettlements]);

  // Instant 0ms Tab Filtering
  const displayedSettlements = useMemo(() => {
    if (tab === 1) return settlements.filter((s) => s.status === 'PENDING');
    if (tab === 2) return settlements.filter((s) => s.status === 'CONFIRMED');
    return settlements;
  }, [settlements, tab]);

  const allSimplifiedDebts = useMemo(() => simplifiedData?.simplifiedDebts || [], [simplifiedData]);
  const userSimplifiedDebts = useMemo(() => {
    const dbId = profile?.id;
    const sbId = user?.id;
    const myName = (profile?.name || (user?.user_metadata as any)?.name)?.toLowerCase();

    return allSimplifiedDebts.filter((d) => {
      if (dbId && (d.from.id === dbId || d.to.id === dbId)) return true;
      if (sbId && (d.from.id === sbId || d.to.id === sbId)) return true;
      if (d.from.name?.toLowerCase() === 'you' || d.to.name?.toLowerCase() === 'you') return true;
      if (myName && (d.from.name?.toLowerCase() === myName || d.to.name?.toLowerCase() === myName)) return true;
      return false;
    });
  }, [allSimplifiedDebts, profile?.id, profile?.name, user?.id, (user?.user_metadata as any)?.name]);
  const activeDebts = debtFilter === 'me' ? userSimplifiedDebts : allSimplifiedDebts;

  // Fast optimistic confirmation (0ms UI lag)
  const handleConfirm = async (id: string) => {
    const previousSnapshot = [...settlements];
    setSettlements((prev) =>
      prev.map((s) => (s.id === id ? { ...s, status: 'CONFIRMED' } : s))
    );

    try {
      await settlementApi.confirm(id);
    } catch (error) {
      console.error('Confirm error:', error);
      setSettlements(previousSnapshot);
    }
  };

  // Fast optimistic rejection
  const handleReject = async (id: string) => {
    const previousSnapshot = [...settlements];
    setSettlements((prev) =>
      prev.map((s) => (s.id === id ? { ...s, status: 'REJECTED' } : s))
    );

    try {
      await settlementApi.reject(id);
    } catch (error) {
      console.error('Reject error:', error);
      setSettlements(previousSnapshot);
    }
  };

  const formatCurrency = (amount: number) => formatINR(amount);

  const statusConfig: Record<string, { color: 'warning' | 'success' | 'error'; label: string }> = {
    PENDING: { color: 'warning', label: 'Pending' },
    CONFIRMED: { color: 'success', label: 'Confirmed' },
    REJECTED: { color: 'error', label: 'Rejected' },
  };


  return (
    <AppLayout>
      <Box sx={{ pb: { xs: 4, sm: 4 }, width: '100%', maxWidth: '100%', minWidth: 0, overflowX: 'hidden' }}>
        {/* Page Header */}
        <Box sx={{ mb: { xs: 1.25, sm: 1.75 } }}>
          <Typography fontWeight={700} sx={{ letterSpacing: '-0.02em', color: 'text.primary', fontSize: { xs: '1.2rem', sm: '1.45rem', md: '1.65rem' } }}>
            Settlements & Debt Simplification
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25, fontSize: { xs: '0.78rem', sm: '0.85rem' }, display: { xs: 'none', sm: 'block' } }}>
            Verify completed UPI payments and eliminate redundant group transfers
          </Typography>
        </Box>

        {/* Splitwise-style Debt Simplification Spotlight Card */}
        <Card
          className="glass-secondary glass-specular-top glass-emerald-ambient"
          sx={{
            mb: { xs: 1.5, sm: 2 },
            borderRadius: 2.5,
            p: { xs: 1.25, sm: 2 },
            display: (allSimplifiedDebts.length > 0) ? 'block' : { xs: 'none', md: 'block' },
          }}
        >
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.25, flexWrap: 'wrap', gap: 1 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Box
                className="glass-tertiary"
                sx={{
                  width: { xs: 28, sm: 34 },
                  height: { xs: 28, sm: 34 },
                  borderRadius: 1.5,
                  bgcolor: 'rgba(16, 185, 129, 0.15)',
                  border: '1px solid rgba(16, 185, 129, 0.3)',
                  color: '#10B981',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <AutoAwesome sx={{ fontSize: { xs: 16, sm: 18 } }} />
              </Box>
              <Box>
                <Typography variant="subtitle2" fontWeight={750} sx={{ color: 'text.primary', fontSize: { xs: '0.84rem', sm: '0.95rem' } }}>
                  Debt Simplification
                </Typography>
                {simplifiedLoading ? (
                  <Skeleton width={140} height={14} animation="wave" />
                ) : (
                  <Typography variant="caption" sx={{ color: 'text.secondary', display: { xs: 'none', sm: 'block' }, fontSize: '0.72rem' }}>
                    {simplifiedData?.savingsCount || 0} redundant group transfers eliminated
                  </Typography>
                )}
              </Box>
            </Box>

            {/* Filter Toggle: Only User Debts (Default) vs All Group Debts */}
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.6 }}>
              <Chip
                label={`Your Debts (${userSimplifiedDebts.length})`}
                size="small"
                onClick={() => setDebtFilter('me')}
                sx={{
                  height: 24,
                  fontSize: '0.68rem',
                  fontWeight: debtFilter === 'me' ? 750 : 550,
                  cursor: 'pointer',
                  borderRadius: 1.25,
                  bgcolor: debtFilter === 'me' ? 'rgba(16, 185, 129, 0.22)' : 'rgba(255, 255, 255, 0.04)',
                  color: debtFilter === 'me' ? '#34D399' : 'text.secondary',
                  border: `1px solid ${debtFilter === 'me' ? 'rgba(16, 185, 129, 0.4)' : 'rgba(255, 255, 255, 0.08)'}`,
                  transition: 'all 0.15s ease',
                }}
              />
              <Chip
                label={`All (${allSimplifiedDebts.length})`}
                size="small"
                onClick={() => setDebtFilter('all')}
                sx={{
                  height: 24,
                  fontSize: '0.68rem',
                  fontWeight: debtFilter === 'all' ? 750 : 550,
                  cursor: 'pointer',
                  borderRadius: 1.25,
                  bgcolor: debtFilter === 'all' ? 'rgba(16, 185, 129, 0.22)' : 'rgba(255, 255, 255, 0.04)',
                  color: debtFilter === 'all' ? '#34D399' : 'text.secondary',
                  border: `1px solid ${debtFilter === 'all' ? 'rgba(16, 185, 129, 0.4)' : 'rgba(255, 255, 255, 0.08)'}`,
                  transition: 'all 0.15s ease',
                }}
              />
            </Box>
          </Box>

          {simplifiedLoading ? (
            <Grid container spacing={1}>
              {[1, 2, 3, 4].map((i) => (
                <Grid size={{ xs: 12, md: 6 }} key={i}>
                  <Box
                    className="glass-tertiary"
                    sx={{
                      px: 1.25,
                      py: 1,
                      borderRadius: 1.5,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 1,
                      minHeight: 52,
                    }}
                  >
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flex: 1 }}>
                      <Skeleton variant="circular" width={30} height={30} animation="wave" />
                      <Box sx={{ flex: 1 }}>
                        <Skeleton width="50%" height={16} animation="wave" />
                        <Skeleton width="35%" height={12} sx={{ mt: 0.5 }} animation="wave" />
                      </Box>
                    </Box>
                    <Skeleton variant="rounded" width={55} height={20} sx={{ borderRadius: 1 }} animation="wave" />
                  </Box>
                </Grid>
              ))}
            </Grid>
          ) : activeDebts.length > 0 ? (
            <Grid container spacing={1}>
              {activeDebts.map((debt, idx) => {
                const dbId = profile?.id;
                const sbId = user?.id;
                const myName = (profile?.name || (user?.user_metadata as any)?.name)?.toLowerCase();
                const isUserPaying = Boolean(
                  (dbId && debt.from.id === dbId) ||
                  (sbId && debt.from.id === sbId) ||
                  debt.from.name?.toLowerCase() === 'you' ||
                  (myName && debt.from.name?.toLowerCase() === myName)
                );
                const isUserReceiving = Boolean(
                  (dbId && debt.to.id === dbId) ||
                  (sbId && debt.to.id === sbId) ||
                  debt.to.name?.toLowerCase() === 'you' ||
                  (myName && debt.to.name?.toLowerCase() === myName)
                );
                const fromShort = formatShortName(debt.from.name);
                const toShort = formatShortName(debt.to.name);

                return (
                  <Grid size={{ xs: 12, md: 6 }} key={idx}>
                    <Box
                      className="glass-tertiary"
                      sx={{
                        px: { xs: 1, sm: 1.25 },
                        py: { xs: 0.65, sm: 0.85 },
                        borderRadius: 1.5,
                        border: '1px solid',
                        borderColor: isUserPaying ? 'rgba(239, 68, 68, 0.35) !important' : isUserReceiving ? 'rgba(16, 185, 129, 0.35) !important' : 'rgba(255, 255, 255, 0.08) !important',
                        bgcolor: isUserPaying ? 'rgba(239, 68, 68, 0.06)' : isUserReceiving ? 'rgba(16, 185, 129, 0.06)' : 'rgba(255, 255, 255, 0.02)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 1,
                        minHeight: { xs: 42, sm: 46 },
                      }}
                    >
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0, flex: 1 }}>
                        <Avatar
                          sx={{
                            width: 26,
                            height: 26,
                            bgcolor: isUserPaying ? 'rgba(239, 68, 68, 0.2)' : isUserReceiving ? 'rgba(16, 185, 129, 0.2)' : 'rgba(148, 163, 184, 0.15)',
                            color: isUserPaying ? '#EF4444' : isUserReceiving ? '#10B981' : '#94A3B8',
                            fontSize: '0.7rem',
                            fontWeight: 700,
                            flexShrink: 0,
                          }}
                        >
                          {debt.from.name.charAt(0)}
                        </Avatar>
                        <Box sx={{ minWidth: 0, flex: 1 }}>
                          <Typography
                            noWrap
                            variant="body2"
                            fontWeight={650}
                            sx={{ color: 'text.primary', fontSize: { xs: '0.78rem', sm: '0.82rem' }, lineHeight: 1.2 }}
                          >
                            {fromShort} {isUserPaying && '(You)'}
                          </Typography>
                          <Typography
                            noWrap
                            variant="caption"
                            color="text.secondary"
                            sx={{ fontSize: { xs: '0.64rem', sm: '0.68rem' }, display: 'block' }}
                          >
                            {isUserPaying ? 'owe' : 'owes'} {toShort} {isUserReceiving && '(You)'}
                          </Typography>
                        </Box>
                      </Box>

                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, flexShrink: 0 }}>
                        <Typography
                          variant="body2"
                          fontWeight={800}
                          sx={{
                            color: isUserPaying ? '#EF4444' : isUserReceiving ? '#10B981' : 'text.primary',
                            fontSize: { xs: '0.82rem', sm: '0.88rem' },
                            fontVariantNumeric: 'tabular-nums',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {isUserPaying ? `-${formatCurrency(debt.amount)}` : isUserReceiving ? `+${formatCurrency(debt.amount)}` : formatCurrency(debt.amount)}
                        </Typography>
                        {isUserPaying && (
                          <Button
                            size="small"
                            variant="contained"
                            startIcon={<QrCode2 sx={{ fontSize: 12 }} />}
                            onClick={() =>
                              setUpiModal({
                                open: true,
                                payeeName: debt.to.name,
                                amount: debt.amount,
                              })
                            }
                            sx={{
                              bgcolor: isLight ? '#059669' : '#10B981',
                              color: '#FFFFFF',
                              textTransform: 'none',
                              fontSize: '0.66rem',
                              fontWeight: 700,
                              borderRadius: 1.25,
                              py: 0.15,
                              px: 0.75,
                              minHeight: 24,
                              boxShadow: '0 2px 6px rgba(16,185,129,0.3)',
                              '&:hover': { bgcolor: isLight ? '#047857' : '#059669' },
                            }}
                          >
                            Pay
                          </Button>
                        )}
                        {isUserReceiving && (
                          <Button
                            size="small"
                            variant="outlined"
                            startIcon={<WhatsApp sx={{ fontSize: 12, color: '#25D366' }} />}
                            onClick={() => {
                              const shareText = encodeURIComponent(
                                `Hi ${fromShort}, friendly reminder to settle the balance of ₹${debt.amount} on FairShare: ${typeof window !== 'undefined' ? window.location.origin : ''}/settlements`
                              );
                              window.open(`https://wa.me/?text=${shareText}`, '_blank');
                            }}
                            sx={{
                              borderColor: 'rgba(37, 211, 102, 0.4)',
                              color: '#25D366',
                              textTransform: 'none',
                              fontSize: '0.66rem',
                              fontWeight: 600,
                              borderRadius: 1.25,
                              py: 0.15,
                              px: 0.75,
                              minHeight: 24,
                              '&:hover': {
                                bgcolor: 'rgba(37, 211, 102, 0.1)',
                                borderColor: '#25D366',
                              },
                            }}
                          >
                            Remind
                          </Button>
                        )}
                      </Box>
                    </Box>
                  </Grid>
                );
              })}
            </Grid>
          ) : (
            <Box sx={{ py: 1.5, textAlign: 'center' }}>
              <Typography variant="body2" color="text.secondary" sx={{ fontSize: '0.8rem' }}>
                {debtFilter === 'me'
                  ? 'You are completely settled up! No active debts involving you.'
                  : 'All group balances are settled. No simplified debts.'}
              </Typography>
              {debtFilter === 'me' && allSimplifiedDebts.length > 0 && (
                <Button
                  size="small"
                  onClick={() => setDebtFilter('all')}
                  sx={{ mt: 0.5, fontSize: '0.72rem', textTransform: 'none', color: '#10B981' }}
                >
                  View all other group debts ({allSimplifiedDebts.length})
                </Button>
              )}
            </Box>
          )}
        </Card>

        {/* Tab Filter — Single Word Tabs for Perfect Mobile Fit */}
        <Box sx={{ width: '100%', mb: { xs: 1.25, sm: 2 }, display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
          <Box
            className="glass-control-surface"
            sx={{
              borderRadius: 2,
              p: 0.35,
              display: 'inline-flex',
              mx: 'auto',
              width: { xs: '100%', sm: 360 },
              maxWidth: '100%',
              justifyContent: 'center',
            }}
          >
            <Tabs
              value={tab}
              onChange={(_, v) => {
                setTab(v);
                setPage(1);
              }}
              variant="fullWidth"
              sx={{
                minHeight: 34,
                width: '100%',
                '& .MuiTabs-indicator': {
                  height: '100%',
                  borderRadius: 1.5,
                  bgcolor: theme.palette.mode === 'dark' ? 'rgba(16, 185, 129, 0.22)' : 'rgba(14, 98, 69, 0.1)',
                  border: '1px solid rgba(16, 185, 129, 0.4)',
                  zIndex: 0,
                },
                '& .MuiTab-root': {
                  textTransform: 'none',
                  fontWeight: 700,
                  fontSize: { xs: '0.76rem', sm: '0.825rem' },
                  minWidth: 0,
                  px: { xs: 1, sm: 1.5 },
                  minHeight: 32,
                  py: 0.5,
                  zIndex: 1,
                  borderRadius: 1.5,
                  transition: 'all 0.15s ease',
                  color: 'text.secondary',
                  '&.Mui-selected': {
                    color: theme.palette.mode === 'dark' ? '#34D399' : '#059669',
                  },
                },
              }}
            >
              <Tab label="All" />
              <Tab label="Pending" />
              <Tab label="Confirmed" />
            </Tabs>
          </Box>
        </Box>

        {/* Settlements Log */}
        <Card
          className="glass-secondary glass-specular-top"
          sx={{
            borderRadius: 2.5,
            boxShadow: isLight ? '0 4px 16px rgba(0,0,0,0.03)' : '0 12px 30px rgba(0,0,0,0.35)',
            overflow: 'hidden',
          }}
        >
          <CardContent sx={{ p: 0 }}>
            {loading && settlements.length === 0 ? (
              <Box sx={{ p: { xs: 1.5, sm: 2.5 } }}>
                {[1, 2, 3, 4].map((i) => (
                  <Box
                    key={i}
                    sx={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      py: 1.5,
                      px: 1,
                      borderBottom: `1px solid ${theme.palette.divider}`,
                    }}
                  >
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flex: 1 }}>
                      <Skeleton variant="circular" width={34} height={34} animation="wave" />
                      <Box sx={{ flex: 1 }}>
                        <Skeleton width="45%" height={18} animation="wave" />
                        <Skeleton width="30%" height={14} sx={{ mt: 0.5 }} animation="wave" />
                      </Box>
                    </Box>
                    <Skeleton variant="rounded" width={70} height={26} sx={{ borderRadius: 1.5 }} animation="wave" />
                  </Box>
                ))}
              </Box>
            ) : displayedSettlements.length === 0 ? (
              <Box sx={{ textAlign: 'center', py: 6 }}>
                <Handshake sx={{ fontSize: 48, color: 'text.secondary', opacity: 0.3, mb: 1.5 }} />
                <Typography variant="subtitle1" fontWeight={650} color="text.secondary">
                  No settlements found
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  Record payments to balance out group or friend ledgers.
                </Typography>
              </Box>
            ) : (
              <List disablePadding>
                {displayedSettlements.map((s: any, i: number) => {
                  const isPayee = s.payeeId === (profile?.id || user?.id);
                  const isPayer = s.payerId === (profile?.id || user?.id);
                  const canConfirm = isPayee && s.status === 'PENDING';
                  const cfg = statusConfig[s.status] || statusConfig.PENDING;

                  return (
                    <React.Fragment key={s.id}>
                      <ListItem
                        sx={{
                          px: { xs: 1.5, sm: 2.5 },
                          py: { xs: 1.1, sm: 1.35 },
                          display: 'flex',
                          flexDirection: 'row',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: { xs: 1, sm: 1.5 },
                          transition: 'all 0.15s ease',
                          '&:hover': {
                            bgcolor: theme.palette.mode === 'dark' ? 'rgba(255, 255, 255, 0.04)' : 'rgba(0, 0, 0, 0.02)',
                          },
                        }}
                      >
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, minWidth: 0, flex: 1 }}>
                          <ListItemAvatar sx={{ minWidth: { xs: 34, sm: 42 } }}>
                            <Avatar
                              className="glass-tertiary"
                              sx={{
                                width: { xs: 32, sm: 38 },
                                height: { xs: 32, sm: 38 },
                                bgcolor: 'rgba(16, 185, 129, 0.15)',
                                border: '1px solid rgba(16, 185, 129, 0.3)',
                                color: '#10B981',
                              }}
                            >
                              <Handshake sx={{ fontSize: { xs: 16, sm: 19 } }} />
                            </Avatar>
                          </ListItemAvatar>

                          <ListItemText
                            sx={{ m: 0, minWidth: 0 }}
                            disableTypography
                            primary={
                              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, flexWrap: 'nowrap', overflow: 'hidden' }}>
                                <Typography noWrap variant="body2" fontWeight={650} sx={{ fontSize: { xs: '0.8rem', sm: '0.875rem' }, color: 'text.primary' }}>
                                  {isPayer
                                    ? `Paid ${formatShortName(s.payee?.name)}`
                                    : isPayee
                                    ? `Received from ${formatShortName(s.payer?.name)}`
                                    : `${formatShortName(s.payer?.name)} → ${formatShortName(s.payee?.name)}`}
                                </Typography>
                                <Chip
                                  label={cfg.label}
                                  size="small"
                                  sx={{
                                    height: 18,
                                    fontSize: '0.62rem',
                                    fontWeight: 700,
                                    flexShrink: 0,
                                    bgcolor:
                                      s.status === 'CONFIRMED'
                                        ? 'rgba(52, 211, 153, 0.15)'
                                        : s.status === 'PENDING'
                                        ? 'rgba(251, 191, 36, 0.12)'
                                        : 'rgba(251, 113, 133, 0.12)',
                                    color:
                                      s.status === 'CONFIRMED'
                                        ? 'var(--pos, #34d399)'
                                        : s.status === 'PENDING'
                                        ? 'var(--warn, #fbbf24)'
                                        : 'var(--neg, #fb7185)',
                                    border: '1px solid',
                                    borderColor:
                                      s.status === 'CONFIRMED'
                                        ? 'rgba(52, 211, 153, 0.3)'
                                        : s.status === 'PENDING'
                                        ? 'rgba(251, 191, 36, 0.25)'
                                        : 'rgba(251, 113, 133, 0.25)',
                                  }}
                                />
                              </Box>
                            }
                            secondary={
                              <Typography noWrap variant="caption" color="text.secondary" sx={{ fontSize: { xs: '0.68rem', sm: '0.73rem' }, display: 'block', mt: 0.2 }}>
                                {s.group?.name ? `${s.group.name} • ` : ''}
                                {new Date(s.createdAt).toLocaleDateString('en-IN', {
                                  day: 'numeric',
                                  month: 'short',
                                  year: 'numeric',
                                })}
                                {s.notes ? ` • ${s.notes}` : ''}
                              </Typography>
                            }
                          />
                        </Box>

                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexShrink: 0 }}>
                          <Typography
                            variant="body2"
                            fontWeight={750}
                            sx={{
                              color: isPayer ? 'var(--neg, #fb7185)' : isPayee ? 'var(--pos, #34d399)' : 'text.primary',
                              fontSize: { xs: '0.86rem', sm: '0.96rem' },
                              fontVariantNumeric: 'tabular-nums',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {isPayer ? formatINR(-Number(s.amount)) : isPayee ? formatINR(Number(s.amount), { signed: true }) : formatINR(Number(s.amount))}
                          </Typography>

                          {s.status === 'PENDING' && isPayer && (
                            <Button
                              size="small"
                              variant="contained"
                              startIcon={<QrCode2 sx={{ fontSize: 13 }} />}
                              onClick={() =>
                                setUpiModal({
                                  open: true,
                                  payeeName: s.payee?.name || 'Friend',
                                  amount: Number(s.amount),
                                  settlementId: s.id,
                                })
                              }
                              sx={{
                                borderRadius: 1.5,
                                fontWeight: 700,
                                fontSize: '0.7rem',
                                textTransform: 'none',
                                py: 0.25,
                                px: 1,
                                minHeight: 26,
                                bgcolor: isLight ? '#059669' : '#10B981',
                                color: '#ffffff',
                                boxShadow: '0 2px 6px rgba(16, 185, 129, 0.3)',
                                '&:hover': { bgcolor: isLight ? '#047857' : '#059669' },
                              }}
                            >
                              Pay
                            </Button>
                          )}

                          {canConfirm && (
                            <Box sx={{ display: 'flex', gap: 0.5 }}>
                              <IconButton
                                size="small"
                                onClick={() => handleConfirm(s.id)}
                                sx={{
                                  width: 28,
                                  height: 28,
                                  color: isLight ? '#059669' : '#34D399',
                                  bgcolor: isLight ? alpha('#059669', 0.12) : alpha('#10B981', 0.15),
                                }}
                              >
                                <Check sx={{ fontSize: 15 }} />
                              </IconButton>
                              <IconButton
                                size="small"
                                onClick={() => handleReject(s.id)}
                                sx={{
                                  width: 28,
                                  height: 28,
                                  color: '#EF4444',
                                  bgcolor: alpha('#EF4444', 0.1),
                                }}
                              >
                                <Close sx={{ fontSize: 15 }} />
                              </IconButton>
                            </Box>
                          )}
                        </Box>
                      </ListItem>
                      {i < displayedSettlements.length - 1 && <Divider component="li" sx={{ borderColor: theme.palette.divider }} />}
                    </React.Fragment>
                  );
                })}
              </List>
            )}

            {totalPages > 1 && (
              <Box sx={{ display: 'flex', justifyContent: 'center', py: 2, borderTop: `1px solid ${theme.palette.divider}` }}>
                <Pagination count={totalPages} page={page} onChange={(_, p) => setPage(p)} color="primary" shape="rounded" />
              </Box>
            )}
          </CardContent>
        </Card>

        {/* UPI Payment Modal */}
        <UpiPaymentModal
          open={upiModal.open}
          onClose={() => setUpiModal((prev) => ({ ...prev, open: false }))}
          payeeName={upiModal.payeeName}
          amount={upiModal.amount}
          onConfirmSettlement={() => {
            if (upiModal.settlementId) {
              handleConfirm(upiModal.settlementId);
            }
          }}
        />
      </Box>
    </AppLayout>
  );
}
