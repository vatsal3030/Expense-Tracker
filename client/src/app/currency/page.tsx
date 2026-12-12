'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeftRight,
  ArrowRight,
  Check,
  Coins,
  Globe,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import AppLayout from '@/components/layout/AppLayout';
import { PageHeader, HeaderActionButton } from '@/components/ui/PageHeader';
import { ListRow } from '@/components/ui/ListRow';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import {
  PageHeaderSkeleton,
  ChartPanelSkeleton,
  ListRowsSkeleton,
} from '@/components/ui/Skeletons';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { showToast } from '@/components/feedback/Toast';
import { useAuth } from '@/providers/AuthProvider';
import { fxApi } from '@/lib/api';
import { cn } from '@/lib/utils';

interface FxRatesData {
  base: string;
  date: string;
  rates: Record<string, number>;
  currencies?: string[];
  symbols?: Record<string, string>;
  stale?: boolean;
}

interface FxConvertData {
  from: string;
  to: string;
  amount: number;
  converted: number;
  rate: number;
  fromSymbol?: string;
  toSymbol?: string;
}

const POPULAR_PAIRS: ReadonlyArray<{ from: string; to: string }> = [
  { from: 'USD', to: 'INR' },
  { from: 'EUR', to: 'INR' },
  { from: 'GBP', to: 'INR' },
  { from: 'AED', to: 'INR' },
  { from: 'THB', to: 'INR' },
  { from: 'JPY', to: 'INR' },
  { from: 'SGD', to: 'INR' },
  { from: 'USD', to: 'EUR' },
];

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
  AED: 'UAE Dirham',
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

const DEFAULT_SYMBOLS: Record<string, string> = {
  INR: '₹',
  USD: '$',
  EUR: '€',
  GBP: '£',
  AED: 'د.إ',
  THB: '฿',
  JPY: '¥',
  SGD: 'S$',
  AUD: 'A$',
  CAD: 'C$',
  CHF: 'CHF',
  CNY: '¥',
  HKD: 'HK$',
  KRW: '₩',
  MYR: 'RM',
  NZD: 'NZ$',
  PHP: '₱',
  SEK: 'kr',
  TWD: 'NT$',
  ZAR: 'R',
};

const PRESET_AMOUNTS = ['50', '100', '250', '500', '1000'] as const;

function formatRate(rate: number): string {
  if (!Number.isFinite(rate) || rate <= 0) return '—';
  if (rate >= 100) return rate.toFixed(2);
  if (rate >= 1) return rate.toFixed(4);
  return rate.toFixed(6);
}

function CurrencyCodeBadge({
  code,
  active = false,
}: {
  code: string;
  active?: boolean;
}) {
  return (
    <span
      className={cn(
        'inline-flex h-7 min-w-[42px] items-center justify-center rounded-lg border px-1.5 font-mono text-[11px] font-bold tracking-wider shrink-0',
        active
          ? 'bg-[#10B981]/15 border-[#10B981]/35 text-[#34D399]'
          : 'bg-[#141418] border-white/[0.12] text-[#F5F5F7]',
      )}
    >
      {code}
    </span>
  );
}

export default function CurrencyPage() {
  const { user, profile } = useAuth();
  const userKey = profile?.id ?? user?.id ?? null;

  const [fromCurrency, setFromCurrency] = useState<string>('USD');
  const [toCurrency, setToCurrency] = useState<string>('INR');
  const [amount, setAmount] = useState<string>('100');
  const [debouncedAmount, setDebouncedAmount] = useState<number>(100);
  const [searchQuery, setSearchQuery] = useState<string>('');

  useEffect(() => {
    const parsed = parseFloat(amount);
    const timer = setTimeout(() => {
      if (!Number.isNaN(parsed) && parsed > 0) {
        setDebouncedAmount(parsed);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [amount]);

  const ratesQuery = useQuery<FxRatesData>({
    queryKey: ['fx', 'rates', 'USD', userKey],
    enabled: Boolean(userKey),
    staleTime: 10 * 60_000,
    queryFn: async () => {
      const res = await fxApi.getRates('USD');
      return res.data?.data as FxRatesData;
    },
  });

  const convertQuery = useQuery<FxConvertData>({
    queryKey: ['fx', 'convert', fromCurrency, toCurrency, debouncedAmount, userKey],
    enabled: Boolean(userKey) && debouncedAmount > 0,
    staleTime: 60_000,
    queryFn: async () => {
      const res = await fxApi.convert(fromCurrency, toCurrency, debouncedAmount);
      return res.data?.data as FxConvertData;
    },
  });

  const rates = ratesQuery.data;

  const symbols = useMemo(
    () => ({ ...DEFAULT_SYMBOLS, ...(rates?.symbols ?? {}) }),
    [rates],
  );

  const currencies = useMemo(() => {
    if (rates?.currencies?.length) return rates.currencies;
    if (rates?.rates) return Object.keys(rates.rates).sort();
    return Object.keys(DEFAULT_SYMBOLS);
  }, [rates]);

  // Instant fallback cross-calculation from loaded rates while live convert query settles
  const displayConversion = useMemo(() => {
    const numericAmount = parseFloat(amount);
    if (Number.isNaN(numericAmount) || numericAmount <= 0) return null;

    if (
      convertQuery.data &&
      convertQuery.data.from === fromCurrency &&
      convertQuery.data.to === toCurrency &&
      convertQuery.data.amount === numericAmount
    ) {
      return {
        amount: convertQuery.data.amount,
        converted: convertQuery.data.converted,
        rate: convertQuery.data.rate,
        fromSymbol: convertQuery.data.fromSymbol || symbols[fromCurrency] || fromCurrency,
        toSymbol: convertQuery.data.toSymbol || symbols[toCurrency] || toCurrency,
      };
    }

    if (rates?.rates) {
      const fromRate = fromCurrency === 'USD' ? 1 : rates.rates[fromCurrency];
      const toRate = toCurrency === 'USD' ? 1 : rates.rates[toCurrency];
      if (fromRate && toRate) {
        const crossRate = toRate / fromRate;
        return {
          amount: numericAmount,
          converted: Math.round(numericAmount * crossRate * 100) / 100,
          rate: crossRate,
          fromSymbol: symbols[fromCurrency] || fromCurrency,
          toSymbol: symbols[toCurrency] || toCurrency,
        };
      }
    }

    return null;
  }, [amount, convertQuery.data, fromCurrency, toCurrency, rates, symbols]);

  const allCurrenciesList = useMemo(() => {
    if (!rates?.rates) return [];
    const ratesMap = rates.rates;
    const baseRate = fromCurrency === 'USD' ? 1 : ratesMap[fromCurrency] || 1;
    const q = searchQuery.trim().toLowerCase();

    return Object.keys(ratesMap)
      .map((code) => {
        const targetRate = code === 'USD' ? 1 : ratesMap[code];
        const rateAgainstBase = targetRate / baseRate;
        const inverseRate = rateAgainstBase > 0 ? 1 / rateAgainstBase : 0;
        const name = CURRENCY_NAMES[code] || code;
        return {
          code,
          name,
          symbol: symbols[code] || code,
          rateAgainstBase,
          inverseRate,
        };
      })
      .filter((item) => {
        if (!q) return true;
        return (
          item.code.toLowerCase().includes(q) ||
          item.name.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.code.localeCompare(b.code));
  }, [rates, fromCurrency, symbols, searchQuery]);

  const handleSwap = () => {
    setFromCurrency(toCurrency);
    setToCurrency(fromCurrency);
  };

  const handleRefresh = async () => {
    const res = await ratesQuery.refetch();
    if (!res.isError) {
      showToast('Exchange rates refreshed.', 'success');
    }
  };

  if (ratesQuery.isLoading && !rates) {
    return (
      <AppLayout>
        <div className="space-y-4 sm:space-y-5">
          <PageHeaderSkeleton />
          <ChartPanelSkeleton heightClass="h-48" />
          <ListRowsSkeleton rows={5} />
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="space-y-4 sm:space-y-5">
        <PageHeader
          title="Currency Exchange"
          subtitle="Live European Central Bank reference rates & multi-currency conversion"
          badge={
            rates ? (
              <Badge variant={rates.stale ? 'amber' : 'emerald'}>
                <Globe className="h-3 w-3" />
                <span>{rates.stale ? 'Cached Feed' : `ECB ${rates.date}`}</span>
              </Badge>
            ) : undefined
          }
          actions={
            <HeaderActionButton
              icon={RefreshCw}
              label="Refresh Rates"
              variant="secondary"
              hideLabelOnMobile
              disabled={ratesQuery.isFetching}
              onClick={() => void handleRefresh()}
            />
          }
        />

        {ratesQuery.isError && !rates ? (
          <ErrorState
            title="Unable to load exchange rates"
            message="The FX reference feed is temporarily unavailable. Please try again."
            onRetry={() => void ratesQuery.refetch()}
            retrying={ratesQuery.isRefetching}
          />
        ) : (
          <>
            {/* Interactive Converter Card */}
            <Card className="p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#10B981]/12 border border-[#10B981]/30 text-[#34D399]">
                    <Coins className="h-4 w-4" />
                  </div>
                  <div>
                    <h2 className="text-sm sm:text-base font-semibold text-[#F5F5F7]">
                      Convert Currency
                    </h2>
                    <p className="text-xs text-[#71717A]">
                      Instant mid-market conversion
                    </p>
                  </div>
                </div>

                {/* Preset Amounts */}
                <div className="flex items-center gap-1.5 flex-wrap">
                  {PRESET_AMOUNTS.map((preset) => {
                    const active = amount === preset;
                    return (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setAmount(preset)}
                        className={cn(
                          'h-7 px-2.5 rounded-full text-xs font-medium tabular-nums border transition-colors cursor-pointer',
                          active
                            ? 'bg-[#10B981]/15 border-[#10B981]/40 text-[#34D399]'
                            : 'bg-[#141418] border-white/[0.09] text-[#A1A1AA] hover:text-[#F5F5F7] hover:border-white/[0.18]',
                        )}
                      >
                        {symbols[fromCurrency] || ''}
                        {preset}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Converter Controls */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                <div className="md:col-span-4 space-y-1">
                  <label
                    htmlFor="fx-amount"
                    className="block text-[11px] font-medium uppercase tracking-[0.06em] text-[#71717A]"
                  >
                    Amount
                  </label>
                  <Input
                    id="fx-amount"
                    type="number"
                    min={0}
                    step="any"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="100"
                    className="tabular-nums"
                  />
                </div>

                <div className="md:col-span-3 space-y-1">
                  <label
                    htmlFor="fx-from"
                    className="block text-[11px] font-medium uppercase tracking-[0.06em] text-[#71717A]"
                  >
                    From
                  </label>
                  <select
                    id="fx-from"
                    value={fromCurrency}
                    onChange={(e) => setFromCurrency(e.target.value)}
                    className="h-11 w-full rounded-xl bg-[#141418] border border-white/[0.10] hover:border-white/[0.18] focus:border-[#10B981]/60 focus:outline-none px-3.5 text-sm font-medium text-[#F5F5F7]"
                  >
                    {currencies.map((code) => (
                      <option key={code} value={code}>
                        {code} — {CURRENCY_NAMES[code] || code}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-2 flex justify-center">
                  <Button
                    type="button"
                    variant="secondary"
                    size="md"
                    onClick={handleSwap}
                    aria-label="Swap currencies"
                    className="w-full md:w-11 h-11 rounded-xl"
                  >
                    <ArrowLeftRight className="h-4 w-4 text-[#34D399]" />
                    <span className="md:hidden">Swap</span>
                  </Button>
                </div>

                <div className="md:col-span-3 space-y-1">
                  <label
                    htmlFor="fx-to"
                    className="block text-[11px] font-medium uppercase tracking-[0.06em] text-[#71717A]"
                  >
                    To
                  </label>
                  <select
                    id="fx-to"
                    value={toCurrency}
                    onChange={(e) => setToCurrency(e.target.value)}
                    className="h-11 w-full rounded-xl bg-[#141418] border border-white/[0.10] hover:border-white/[0.18] focus:border-[#10B981]/60 focus:outline-none px-3.5 text-sm font-medium text-[#F5F5F7]"
                  >
                    {currencies.map((code) => (
                      <option key={code} value={code}>
                        {code} — {CURRENCY_NAMES[code] || code}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Live Conversion Readout */}
              {displayConversion ? (
                <div className="rounded-xl bg-[#141418] border border-white/[0.09] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="text-xs text-[#A1A1AA] tabular-nums">
                      {displayConversion.fromSymbol}
                      {displayConversion.amount.toLocaleString('en-IN')}{' '}
                      <span className="font-mono font-semibold text-[#F5F5F7]">
                        {fromCurrency}
                      </span>{' '}
                      equals
                    </div>
                    <div className="mt-1 flex items-baseline gap-2">
                      <span className="text-2xl sm:text-3xl font-bold tracking-[-0.025em] text-[#34D399] tabular-nums">
                        {displayConversion.toSymbol}
                        {displayConversion.converted.toLocaleString('en-IN', {
                          maximumFractionDigits: 2,
                        })}
                      </span>
                      <CurrencyCodeBadge code={toCurrency} active />
                    </div>
                  </div>

                  <div className="text-xs text-[#A1A1AA] space-y-1 sm:text-right tabular-nums">
                    <div>
                      1 {fromCurrency} ={' '}
                      <span className="font-semibold text-[#F5F5F7]">
                        {formatRate(displayConversion.rate)} {toCurrency}
                      </span>
                    </div>
                    <div className="text-[#71717A]">
                      1 {toCurrency} ={' '}
                      {formatRate(
                        displayConversion.rate > 0 ? 1 / displayConversion.rate : 0,
                      )}{' '}
                      {fromCurrency}
                    </div>
                  </div>
                </div>
              ) : null}
            </Card>

            {/* Popular Cross Rates */}
            {rates?.rates ? (
              <div className="space-y-3">
                <h2 className="text-sm font-semibold text-[#F5F5F7]">
                  Popular Cross Rates
                </h2>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {POPULAR_PAIRS.map((pair) => {
                    const ratesMap = rates.rates;
                    const fromRate = pair.from === 'USD' ? 1 : ratesMap[pair.from];
                    const toRate = pair.to === 'USD' ? 1 : ratesMap[pair.to];
                    const crossRate = fromRate && toRate ? toRate / fromRate : null;
                    const active =
                      fromCurrency === pair.from && toCurrency === pair.to;

                    return (
                      <Card
                        key={`${pair.from}-${pair.to}`}
                        variant="interactive"
                        onClick={() => {
                          setFromCurrency(pair.from);
                          setToCurrency(pair.to);
                        }}
                        className={cn(
                          'p-3.5 space-y-2',
                          active && 'border-[#10B981]/45 bg-[#10B981]/[0.06]',
                        )}
                      >
                        <div className="flex items-center gap-1.5">
                          <CurrencyCodeBadge code={pair.from} active={active} />
                          <ArrowRight className="h-3 w-3 text-[#71717A]" />
                          <CurrencyCodeBadge code={pair.to} active={active} />
                        </div>
                        <div className="text-base font-bold text-[#F5F5F7] tabular-nums">
                          {crossRate ? formatRate(crossRate) : '—'}
                        </div>
                      </Card>
                    );
                  })}
                </div>
              </div>
            ) : null}

            {/* Live FX Rate Table */}
            <Card className="overflow-hidden">
              <CardHeader className="pb-3 flex-col sm:flex-row sm:items-center justify-between gap-3 space-y-0">
                <div>
                  <CardTitle>Global FX Rate Board</CardTitle>
                  <CardDescription className="mt-0.5">
                    Direct &amp; inverse exchange rates against 1 {fromCurrency} (
                    {CURRENCY_NAMES[fromCurrency] || fromCurrency})
                  </CardDescription>
                </div>

                <div className="w-full sm:w-64">
                  <Input
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search code or currency..."
                    aria-label="Search currency"
                    leadingIcon={<Search className="h-4 w-4" />}
                    trailingElement={
                      searchQuery ? (
                        <button
                          type="button"
                          onClick={() => setSearchQuery('')}
                          aria-label="Clear search"
                          className="p-1 text-[#71717A] hover:text-[#F5F5F7] cursor-pointer"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      ) : null
                    }
                  />
                </div>
              </CardHeader>

              <CardContent className="p-0 border-t border-white/[0.07]">
                {allCurrenciesList.length === 0 ? (
                  <div className="p-4">
                    <EmptyState
                      compact
                      tone="neutral"
                      icon={Search}
                      title="No matching currencies"
                      description="Try searching by 3-letter ISO code like INR, USD, EUR, or GBP."
                      actionLabel="Clear Search"
                      onAction={() => setSearchQuery('')}
                    />
                  </div>
                ) : (
                  <>
                    {/* Mobile Compact Rows */}
                    <div className="sm:hidden divide-y divide-white/[0.07]">
                      {allCurrenciesList.map((item) => {
                        const isSelected = item.code === toCurrency;
                        return (
                          <ListRow
                            key={item.code}
                            onClick={() => setToCurrency(item.code)}
                            accent={isSelected ? 'emerald' : 'default'}
                            leading={
                              <CurrencyCodeBadge code={item.code} active={isSelected} />
                            }
                            title={item.name}
                            subtitle={`1 ${item.code} = ${formatRate(item.inverseRate)} ${fromCurrency}`}
                            amount={`${formatRate(item.rateAgainstBase)} ${item.symbol}`}
                            amountTone={isSelected ? 'emerald' : 'default'}
                          />
                        );
                      })}
                    </div>

                    {/* Desktop Rate Table */}
                    <div className="hidden sm:block max-h-[500px] overflow-y-auto">
                      <table className="w-full text-left border-collapse">
                        <thead className="sticky top-0 bg-[#141418] border-b border-white/[0.08] text-[11px] font-semibold uppercase tracking-[0.06em] text-[#71717A]">
                          <tr>
                            <th className="py-3 px-4">Currency</th>
                            <th className="py-3 px-4">Name</th>
                            <th className="py-3 px-4 text-right">
                              1 {fromCurrency} Equals
                            </th>
                            <th className="py-3 px-4 text-right">
                              Inverse ({fromCurrency})
                            </th>
                            <th className="py-3 px-4 text-right">Select</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/[0.06] text-[13px]">
                          {allCurrenciesList.map((item) => {
                            const isSelected = item.code === toCurrency;
                            return (
                              <tr
                                key={item.code}
                                className={cn(
                                  'transition-colors hover:bg-white/[0.03]',
                                  isSelected && 'bg-[#10B981]/[0.06]',
                                )}
                              >
                                <td className="py-2.5 px-4">
                                  <CurrencyCodeBadge code={item.code} active={isSelected} />
                                </td>
                                <td className="py-2.5 px-4 text-[#A1A1AA]">
                                  {item.name}
                                </td>
                                <td className="py-2.5 px-4 text-right font-semibold text-[#F5F5F7] tabular-nums">
                                  {formatRate(item.rateAgainstBase)} {item.symbol}
                                </td>
                                <td className="py-2.5 px-4 text-right text-xs text-[#71717A] tabular-nums">
                                  {formatRate(item.inverseRate)}{' '}
                                  {symbols[fromCurrency] || fromCurrency}
                                </td>
                                <td className="py-2.5 px-4 text-right">
                                  <Button
                                    variant={isSelected ? 'emerald-outline' : 'secondary'}
                                    size="xs"
                                    onClick={() => {
                                      setToCurrency(item.code);
                                      window.scrollTo({ top: 0, behavior: 'smooth' });
                                    }}
                                  >
                                    {isSelected ? (
                                      <>
                                        <Check className="h-3 w-3" />
                                        <span>Active</span>
                                      </>
                                    ) : (
                                      <span>Use</span>
                                    )}
                                  </Button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </AppLayout>
  );
}
