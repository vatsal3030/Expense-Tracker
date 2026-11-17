'use client';

import React, { useEffect, useState, useCallback, useMemo } from 'react';
import {
  Box, Typography, Card, CardContent, Grid, TextField, MenuItem,
  useTheme, alpha, Skeleton, Chip, IconButton, Tooltip, Button,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  InputAdornment, CircularProgress,
} from '@mui/material';
import {
  CurrencyExchange, SwapHoriz, TrendingUp, Public, Refresh,
  Search, ArrowForward, Check,
} from '@mui/icons-material';
import AppLayout from '@/components/layout/AppLayout';
import { useAuth } from '@/providers/AuthProvider';
import { fxApi } from '@/lib/api';
import { useRouter } from 'next/navigation';

const POPULAR_PAIRS = [
  { from: 'USD', to: 'INR' },
  { from: 'EUR', to: 'INR' },
  { from: 'GBP', to: 'INR' },
  { from: 'AED', to: 'INR' },
  { from: 'THB', to: 'INR' },
  { from: 'JPY', to: 'INR' },
  { from: 'SGD', to: 'INR' },
  { from: 'USD', to: 'EUR' },
];

const FLAG_EMOJI: Record<string, string> = {
  INR: '🇮🇳', USD: '🇺🇸', EUR: '🇪🇺', GBP: '🇬🇧', AED: '🇦🇪', THB: '🇹🇭',
  JPY: '🇯🇵', SGD: '🇸🇬', AUD: '🇦🇺', CAD: '🇨🇦', CHF: '🇨🇭', CNY: '🇨🇳',
  HKD: '🇭🇰', KRW: '🇰🇷', MYR: '🇲🇾', NZD: '🇳🇿', PHP: '🇵🇭', SEK: '🇸🇪',
  TWD: '🇹🇼', ZAR: '🇿🇦', NOK: '🇳🇴', DKK: '🇩🇰', PLN: '🇵🇱', MXN: '🇲🇽',
  BRL: '🇧🇷', IDR: '🇮🇩', TRY: '🇹🇷', CZK: '🇨🇿', HUF: '🇭🇺', ILS: '🇮🇱',
  CLP: '🇨🇱',
};

const CURRENCY_NAMES: Record<string, string> = {
  USD: 'United States Dollar',
  EUR: 'Euro',
  GBP: 'British Pound Sterling',
  INR: 'Indian Rupee',
  JPY: 'Japanese Yen',
  CAD: 'Canadian Dollar',
  AUD: 'Australian Dollar',
  CHF: 'Swiss Franc',
  CNY: 'Chinese Yuan Renminbi',
  AED: 'United Arab Emirates Dirham',
  SGD: 'Singapore Dollar',
  HKD: 'Hong Kong Dollar',
  NZD: 'New Zealand Dollar',
  KRW: 'South Korean Won',
  THB: 'Thai Baht',
  SEK: 'Swedish Krona',
  NOK: 'Norwegian Krone',
  DKK: 'Danish Krone',
  PLN: 'Polish Zloty',
  MXN: 'Mexican Peso',
  BRL: 'Brazilian Real',
  ZAR: 'South African Rand',
  PHP: 'Philippine Peso',
  IDR: 'Indonesian Rupiah',
  MYR: 'Malaysian Ringgit',
  TRY: 'Turkish Lira',
  CZK: 'Czech Koruna',
  HUF: 'Hungarian Forint',
  ILS: 'Israeli New Shekel',
  CLP: 'Chilean Peso',
  TWD: 'New Taiwan Dollar',
};

const PRESET_AMOUNTS = ['50', '100', '250', '500', '1000'];

export default function CurrencyPage() {
  const theme = useTheme();
  const isLight = theme.palette.mode === 'light';
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const [rates, setRates] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [converting, setConverting] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Converter state
  const [fromCurrency, setFromCurrency] = useState('USD');
  const [toCurrency, setToCurrency] = useState('INR');
  const [amount, setAmount] = useState('100');
  const [result, setResult] = useState<any>(null);

  useEffect(() => {
    if (!authLoading && !user) router.push('/auth/login');
  }, [user?.id, authLoading, router]);

  const fetchRates = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fxApi.getRates('USD');
      setRates(res.data.data);
    } catch (error) {
      console.error('Fetch rates error:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user?.id) fetchRates();
  }, [user?.id, fetchRates]);

  const handleConvert = async () => {
    const amt = parseFloat(amount);
    if (isNaN(amt) || amt <= 0) return;

    setConverting(true);
    try {
      const res = await fxApi.convert(fromCurrency, toCurrency, amt);
      setResult(res.data.data);
    } catch (error) {
      console.error('Convert error:', error);
    } finally {
      setConverting(false);
    }
  };

  const handleSwap = () => {
    setFromCurrency(toCurrency);
    setToCurrency(fromCurrency);
    setResult(null);
  };

  // Auto-convert on change
  useEffect(() => {
    const timer = setTimeout(() => {
      if (amount && parseFloat(amount) > 0) handleConvert();
    }, 400);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fromCurrency, toCurrency, amount]);

  const currencies: string[] = rates?.currencies?.length
    ? rates.currencies
    : Object.keys(FLAG_EMOJI);
  const symbols: Record<string, string> = rates?.symbols || {
    USD: '$', INR: '₹', EUR: '€', GBP: '£', AED: 'د.إ', CAD: 'C$', JPY: '¥', AUD: 'A$', SGD: 'S$'
  };

  const formatRate = (rate: number) => {
    if (rate >= 100) return rate.toFixed(2);
    if (rate >= 1) return rate.toFixed(4);
    return rate.toFixed(6);
  };

  // Filtered currency rates list for the comprehensive board
  const allCurrenciesList = useMemo(() => {
    if (!rates?.rates) return [];
    const ratesMap = rates.rates;
    const baseRate = ratesMap[fromCurrency] || 1;

    return Object.keys(ratesMap)
      .map((code) => {
        const rateAgainstBase = ratesMap[code] / baseRate;
        const inverseRate = 1 / rateAgainstBase;
        const name = CURRENCY_NAMES[code] || code;
        return {
          code,
          name,
          flag: FLAG_EMOJI[code] || '🌐',
          symbol: symbols[code] || code,
          rateAgainstBase,
          inverseRate,
        };
      })
      .filter((item) => {
        if (!searchQuery) return true;
        const q = searchQuery.toLowerCase();
        return (
          item.code.toLowerCase().includes(q) ||
          item.name.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.code.localeCompare(b.code));
  }, [rates, fromCurrency, symbols, searchQuery]);

  if (loading && !rates) {
    return (
      <AppLayout>
        <Box sx={{ display: 'grid', placeItems: 'center', minHeight: '65vh', px: 2 }}>
          <Box
            className="glass-slab glass-specular-top"
            sx={{
              p: { xs: 3.5, sm: 4.5 },
              borderRadius: { xs: 3.5, sm: 4 },
              textAlign: 'center',
              maxWidth: 380,
              width: '100%',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
            }}
          >
            <Box
              sx={{
                width: 56,
                height: 56,
                borderRadius: '50%',
                bgcolor: 'rgba(16, 185, 129, 0.12)',
                border: '1.5px solid rgba(52, 211, 153, 0.35)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                mb: 2,
                boxShadow: '0 8px 24px rgba(16, 185, 129, 0.25)',
              }}
            >
              <CircularProgress size={28} sx={{ color: '#10B981' }} thickness={4.5} />
            </Box>
            <Typography variant="h6" fontWeight={800} sx={{ letterSpacing: '-0.02em', fontSize: '1.1rem' }}>
              Loading Currency Board
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.75, fontSize: '0.825rem', lineHeight: 1.5 }}>
              Connecting to European Central Bank FX feed & calculating real-time cross rates…
            </Typography>
          </Box>
        </Box>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <Box sx={{ pb: { xs: 8, sm: 8 }, width: '100%', maxWidth: '100%', minWidth: 0, overflowX: 'clip' }}>
        {/* Header */}
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: { xs: 1.5, sm: 2 }, flexWrap: 'wrap', gap: 1.5 }}>
          <Box>
            <Typography variant="h4" fontWeight={800} sx={{ fontSize: { xs: '1.35rem', sm: '1.65rem', md: '1.85rem' } }}>
              Currency Exchange
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25, fontSize: { xs: '0.78rem', sm: '0.85rem' } }}>
              Real-time FX rates & conversions — European Central Bank reference feed
            </Typography>
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Tooltip title="Refresh Rates">
              <IconButton onClick={fetchRates} size="small" sx={{ bgcolor: isLight ? 'rgba(0,0,0,0.04)' : 'rgba(255,255,255,0.06)', border: `1px solid ${theme.palette.divider}` }}>
                <Refresh fontSize="small" />
              </IconButton>
            </Tooltip>
          </Box>
        </Box>

        {/* Converter Card */}
        <Card
          className="glass-secondary glass-specular-top"
          sx={{
            borderRadius: { xs: 2.5, sm: 3 }, mb: { xs: 2, sm: 2.5 },
            boxShadow: isLight ? '0 4px 16px rgba(0,0,0,0.04)' : '0 12px 30px rgba(0,0,0,0.35)',
          }}
        >
          <CardContent sx={{ p: { xs: 1.5, sm: 2.5 }, '&:last-child': { pb: { xs: 1.5, sm: 2.5 } } }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: { xs: 1.5, sm: 2 } }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <CurrencyExchange sx={{ color: isLight ? '#059669' : '#34D399', fontSize: { xs: 20, sm: 24 } }} />
                <Typography variant="h6" fontWeight={800} sx={{ fontSize: { xs: '0.95rem', sm: '1.1rem' } }}>Convert Currency</Typography>
              </Box>

              {/* Fast Presets */}
              <Box sx={{ display: { xs: 'none', sm: 'flex' }, alignItems: 'center', gap: 0.75 }}>
                <Typography variant="caption" color="text.secondary" sx={{ mr: 0.5 }}>Presets:</Typography>
                {PRESET_AMOUNTS.map((amt) => (
                  <Chip
                    key={amt}
                    label={`${symbols[fromCurrency] || ''}${amt}`}
                    size="small"
                    clickable
                    onClick={() => setAmount(amt)}
                    sx={{
                      fontSize: '0.72rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                      bgcolor: amount === amt ? (isLight ? 'rgba(5, 150, 105, 0.12)' : 'rgba(52, 211, 153, 0.15)') : 'transparent',
                      borderColor: amount === amt ? (isLight ? '#059669' : '#34D399') : theme.palette.divider,
                      borderWidth: '1px',
                      borderStyle: 'solid',
                    }}
                  />
                ))}
              </Box>
            </Box>

            <Grid container spacing={{ xs: 1, sm: 1.75 }} sx={{ alignItems: 'center' }}>
              <Grid size={{ xs: 12, sm: 4 }}>
                <TextField
                  fullWidth size="small" label="Amount" type="number"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  slotProps={{ htmlInput: { min: 0, step: 'any' } }}
                />
              </Grid>
              <Grid size={{ xs: 5, sm: 3 }}>
                <TextField
                  fullWidth size="small" select label="From"
                  value={fromCurrency}
                  onChange={(e) => setFromCurrency(e.target.value)}
                >
                  {currencies.map((c: string) => (
                    <MenuItem key={c} value={c}>{FLAG_EMOJI[c] || '🌐'} {c}</MenuItem>
                  ))}
                </TextField>
              </Grid>
              <Grid size={{ xs: 2, sm: 1 }} sx={{ display: 'flex', justifyContent: 'center' }}>
                <IconButton
                  size="small"
                  onClick={handleSwap}
                  sx={{
                    bgcolor: isLight ? 'rgba(5, 150, 105, 0.08)' : 'rgba(16, 185, 129, 0.12)',
                    border: `1px solid ${isLight ? 'rgba(5, 150, 105, 0.2)' : 'rgba(16, 185, 129, 0.3)'}`,
                    '&:hover': { bgcolor: isLight ? 'rgba(5, 150, 105, 0.15)' : 'rgba(16, 185, 129, 0.2)' },
                  }}
                >
                  <SwapHoriz fontSize="small" sx={{ color: isLight ? '#059669' : '#34D399' }} />
                </IconButton>
              </Grid>
              <Grid size={{ xs: 5, sm: 3 }}>
                <TextField
                  fullWidth size="small" select label="To"
                  value={toCurrency}
                  onChange={(e) => setToCurrency(e.target.value)}
                >
                  {currencies.map((c: string) => (
                    <MenuItem key={c} value={c}>{FLAG_EMOJI[c] || '🌐'} {c}</MenuItem>
                  ))}
                </TextField>
              </Grid>
            </Grid>

            {/* Result */}
            {result && (
              <Box sx={{
                mt: { xs: 1.5, sm: 2 }, p: { xs: 1.5, sm: 2 }, borderRadius: { xs: 2, sm: 2.5 },
                bgcolor: isLight ? 'rgba(5, 150, 105, 0.04)' : 'rgba(16, 185, 129, 0.06)',
                border: `1px solid ${isLight ? 'rgba(5, 150, 105, 0.12)' : 'rgba(16, 185, 129, 0.15)'}`,
              }}>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 0.25, fontSize: { xs: '0.72rem', sm: '0.78rem' } }}>
                  {FLAG_EMOJI[result.from]} {result.fromSymbol}{Number(result.amount).toLocaleString('en-IN')} {result.from}
                </Typography>
                <Typography variant="h5" fontWeight={900} sx={{ color: isLight ? '#059669' : '#34D399', lineHeight: 1.2, fontSize: { xs: '1.25rem', sm: '1.65rem' } }}>
                  {FLAG_EMOJI[result.to]} {result.toSymbol}{Number(result.converted).toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                  <Typography component="span" variant="body2" fontWeight={600} sx={{ ml: 1, color: 'text.secondary', fontSize: { xs: '0.78rem', sm: '0.875rem' } }}>
                    {result.to}
                  </Typography>
                </Typography>
                <Typography variant="caption" color="text.secondary" sx={{ mt: 0.25, display: 'block', fontSize: { xs: '0.7rem', sm: '0.72rem' } }}>
                  Rate: 1 {result.from} = {formatRate(result.rate)} {result.to} · Inverse: 1 {result.to} = {formatRate(1 / (result.rate || 1))} {result.from}
                </Typography>
              </Box>
            )}
          </CardContent>
        </Card>

        {/* Popular Rates Grid */}
        <Typography variant="h6" fontWeight={800} sx={{ mb: { xs: 1.25, sm: 1.75 }, fontSize: { xs: '1rem', sm: '1.2rem' } }}>Popular Cross Rates</Typography>
        {loading ? (
          <Grid container spacing={{ xs: 1.25, sm: 2 }} sx={{ mb: 3 }}>
            {[1, 2, 3, 4].map((i) => (
              <Grid size={{ xs: 6, sm: 3 }} key={i}>
                <Card className="glass-secondary" sx={{ borderRadius: { xs: 2.5, sm: 3 }, p: { xs: 1.25, sm: 2 } }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
                    <Skeleton variant="circular" width={22} height={22} animation="wave" />
                    <Skeleton variant="text" width={14} animation="wave" />
                    <Skeleton variant="circular" width={22} height={22} animation="wave" />
                  </Box>
                  <Skeleton variant="text" width="60%" height={16} animation="wave" />
                  <Skeleton variant="text" width="80%" height={26} animation="wave" sx={{ mt: 0.5 }} />
                </Card>
              </Grid>
            ))}
          </Grid>
        ) : rates ? (
          <Grid container spacing={{ xs: 1.25, sm: 2 }} sx={{ mb: 3 }}>
            {POPULAR_PAIRS.map((pair) => {
              const ratesMap = rates.rates || {};
              // Calculate cross rate via USD base
              const fromRate = pair.from === 'USD' ? 1 : ratesMap[pair.from];
              const toRate = pair.to === 'USD' ? 1 : ratesMap[pair.to];
              const crossRate = fromRate && toRate ? toRate / fromRate : null;

              return (
                <Grid size={{ xs: 6, sm: 3 }} key={`${pair.from}-${pair.to}`}>
                  <Card
                    className="glass-secondary"
                    sx={{
                      borderRadius: { xs: 2.5, sm: 3 }, cursor: 'pointer',
                      border: `1px solid ${theme.palette.divider}`,
                      boxShadow: isLight ? '0 2px 8px rgba(0,0,0,0.03)' : '0 4px 16px rgba(0,0,0,0.3)',
                      transition: 'all 0.2s ease',
                      '&:hover': { borderColor: isLight ? '#059669' : '#34D399', transform: 'translateY(-2px)' },
                    }}
                    onClick={() => {
                      setFromCurrency(pair.from);
                      setToCurrency(pair.to);
                    }}
                  >
                    <CardContent sx={{ p: { xs: 1.25, sm: 2 }, '&:last-child': { pb: { xs: 1.25, sm: 2 } } }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mb: 0.5 }}>
                        <Typography sx={{ fontSize: { xs: '0.95rem', sm: '1.1rem' } }}>{FLAG_EMOJI[pair.from]}</Typography>
                        <Typography variant="caption" fontWeight={700} color="text.secondary">→</Typography>
                        <Typography sx={{ fontSize: { xs: '0.95rem', sm: '1.1rem' } }}>{FLAG_EMOJI[pair.to]}</Typography>
                      </Box>
                      <Typography variant="body2" fontWeight={600} sx={{ fontSize: { xs: '0.75rem', sm: '0.8rem' }, color: 'text.secondary' }}>
                        {pair.from}/{pair.to}
                      </Typography>
                      <Typography variant="body1" fontWeight={800} sx={{ color: isLight ? '#059669' : '#34D399', fontSize: { xs: '0.925rem', sm: '1rem' } }}>
                        {crossRate ? formatRate(crossRate) : '—'}
                      </Typography>
                    </CardContent>
                  </Card>
                </Grid>
              );
            })}
          </Grid>
        ) : (
          <Typography color="text.secondary" sx={{ mb: 3 }}>Unable to load rates. Please try again.</Typography>
        )}

        {/* Global FX Rates Board (Comprehensive World Currencies) */}
        <Box sx={{ mt: 3, mb: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1.5 }}>
          <Box>
            <Typography variant="h6" fontWeight={800} sx={{ fontSize: { xs: '1rem', sm: '1.2rem' } }}>
              Global FX Rate Board
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Direct and inverse exchange rates against 1 {fromCurrency} ({CURRENCY_NAMES[fromCurrency] || fromCurrency})
            </Typography>
          </Box>
          <TextField
            size="small"
            placeholder="Search currency or country..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            slotProps={{
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <Search sx={{ fontSize: 18, color: 'text.secondary' }} />
                  </InputAdornment>
                ),
              },
            }}
            sx={{ width: { xs: '100%', sm: 260 } }}
          />
        </Box>

        <Card
          className="glass-secondary glass-specular-top"
          sx={{
            borderRadius: { xs: 2.5, sm: 3 },
            overflow: 'hidden',
            border: `1px solid ${theme.palette.divider}`,
          }}
        >
          <TableContainer sx={{ maxHeight: 520, overflowY: 'auto' }}>
            <Table size="small" stickyHeader>
              <TableHead>
                <TableRow>
                  <TableCell sx={{ fontWeight: 700, fontSize: '0.78rem', bgcolor: isLight ? '#F1F5F9' : '#0E131F' }}>Currency</TableCell>
                  <TableCell sx={{ fontWeight: 700, fontSize: '0.78rem', bgcolor: isLight ? '#F1F5F9' : '#0E131F' }}>Name</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700, fontSize: '0.78rem', bgcolor: isLight ? '#F1F5F9' : '#0E131F' }}>
                    1 {fromCurrency} Equals
                  </TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700, fontSize: '0.78rem', bgcolor: isLight ? '#F1F5F9' : '#0E131F' }}>
                    Inverse (in {fromCurrency})
                  </TableCell>
                  <TableCell align="center" sx={{ fontWeight: 700, fontSize: '0.78rem', bgcolor: isLight ? '#F1F5F9' : '#0E131F', width: 90 }}>
                    Action
                  </TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {allCurrenciesList.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} align="center" sx={{ py: 4, color: 'text.secondary' }}>
                      {loading ? 'Loading global exchange rates...' : 'No matching currencies found.'}
                    </TableCell>
                  </TableRow>
                ) : (
                  allCurrenciesList.map((item) => {
                    const isSelected = item.code === toCurrency;
                    return (
                      <TableRow
                        key={item.code}
                        hover
                        sx={{
                          bgcolor: isSelected ? (isLight ? 'rgba(5, 150, 105, 0.05)' : 'rgba(52, 211, 153, 0.06)') : 'inherit',
                          transition: 'background-color 0.15s ease',
                        }}
                      >
                        <TableCell sx={{ py: 1 }}>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                            <Typography sx={{ fontSize: '1.1rem' }}>{item.flag}</Typography>
                            <Typography variant="body2" fontWeight={750} sx={{ color: 'text.primary' }}>
                              {item.code}
                            </Typography>
                          </Box>
                        </TableCell>
                        <TableCell sx={{ py: 1 }}>
                          <Typography variant="body2" color="text.secondary" sx={{ fontSize: '0.78rem' }}>
                            {item.name}
                          </Typography>
                        </TableCell>
                        <TableCell align="right" sx={{ py: 1 }}>
                          <Typography className="num" variant="body2" fontWeight={700} sx={{ color: isLight ? '#059669' : '#34D399' }}>
                            {formatRate(item.rateAgainstBase)} {item.symbol}
                          </Typography>
                        </TableCell>
                        <TableCell align="right" sx={{ py: 1 }}>
                          <Typography className="num" variant="caption" color="text.secondary">
                            {formatRate(item.inverseRate)} {symbols[fromCurrency] || fromCurrency}
                          </Typography>
                        </TableCell>
                        <TableCell align="center" sx={{ py: 1 }}>
                          <Button
                            size="small"
                            variant={isSelected ? 'contained' : 'outlined'}
                            onClick={() => {
                              setToCurrency(item.code);
                              window.scrollTo({ top: 0, behavior: 'smooth' });
                            }}
                            sx={{
                              fontSize: '0.7rem',
                              py: 0.25,
                              px: 1,
                              minWidth: 'auto',
                              borderRadius: 1.5,
                              borderColor: theme.palette.divider,
                            }}
                          >
                            {isSelected ? 'Active' : 'Convert'}
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </Card>

        {/* Rate table info */}
        {rates && (
          <Box sx={{ mt: 2.5, display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
            <Chip
              icon={<Public sx={{ fontSize: 14 }} />}
              label={`Source: European Central Bank reference feed (${rates.date})`}
              size="small"
              sx={{ fontSize: '0.72rem', bgcolor: alpha(theme.palette.text.secondary, 0.08) }}
            />
            {rates.stale && (
              <Chip label="Cached rates (offline)" size="small" color="warning" sx={{ fontSize: '0.72rem' }} />
            )}
          </Box>
        )}
      </Box>
    </AppLayout>
  );
}
