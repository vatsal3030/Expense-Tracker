'use client';

import React, { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  CheckCircle2,
  FileText,
  Sparkles,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import AppLayout from '@/components/layout/AppLayout';
import { PageHeader, HeaderActionButton } from '@/components/ui/PageHeader';
import { StatStrip } from '@/components/ui/StatStrip';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { ListRowsSkeleton } from '@/components/ui/Skeletons';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import CategoryIcon from '@/components/common/CategoryIcon';
import { showToast } from '@/components/feedback/Toast';
import { haptic } from '@/components/feedback/haptic';
import { importApi } from '@/lib/api';
import { triggerDataRefresh } from '@/lib/events';
import { createIdempotencyKey, idempotencyConfig } from '@/lib/optimistic';
import { routes } from '@/lib/routes';
import { cn, formatINR } from '@/lib/utils';
import { useAuth } from '@/providers/AuthProvider';
import { invalidateAppQueries } from '@/providers/QueryProvider';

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

interface MerchantRule {
  id: string;
  pattern: string;
  category: string;
  isShared?: boolean;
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
  'SUBSCRIPTIONS',
  'GENERAL',
] as const;

function parseStatementLine(line: string, delimiter: ',' | '\t'): string[] {
  if (delimiter === '\t') {
    return line.split('\t').map((cell) => cell.replace(/^"|"$/g, '').trim());
  }
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function parseCSVText(text: string) {
  const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) return [];

  const headerLine = lines[0];
  const delimiter: ',' | '\t' = headerLine.includes('\t') ? '\t' : ',';
  const header = headerLine.toLowerCase();
  const isPhonePe =
    header.includes('transaction id') || header.includes('payment to');
  const isGPay =
    header.includes('google transaction id') || header.includes('description');

  const rows: Array<{
    date: string;
    amount: number;
    description: string;
    merchant?: string;
  }> = [];

  for (let i = 1; i < lines.length; i++) {
    const cols = parseStatementLine(lines[i], delimiter);
    if (cols.length < 3) continue;

    let dateStr = '';
    let amount = 0;
    let desc = '';

    if (isPhonePe) {
      dateStr = cols[0] || new Date().toISOString();
      desc = cols[1] || 'PhonePe Payment';
      amount = Math.abs(parseFloat(cols[2]?.replace(/[₹,\s]/g, '') || '0'));
    } else if (isGPay) {
      dateStr = cols[0] || new Date().toISOString();
      desc = cols[1] || 'GPay Payment';
      amount = Math.abs(parseFloat(cols[2]?.replace(/[₹,\s]/g, '') || '0'));
    } else {
      dateStr = cols[0] || new Date().toISOString();
      desc = cols[1] || cols[2] || 'Transaction';
      const rawAmt = cols[cols.length - 1] || cols[2] || '0';
      amount = Math.abs(parseFloat(rawAmt.replace(/[₹,\s]/g, '') || '0'));
    }

    if (amount > 0) {
      const parsedDate = new Date(dateStr);
      rows.push({
        date: Number.isNaN(parsedDate.getTime())
          ? new Date().toISOString()
          : parsedDate.toISOString(),
        amount,
        description: desc,
        merchant: desc,
      });
    }
  }

  return rows;
}

export default function StatementImportPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [step, setStep] = useState<'upload' | 'review' | 'success'>('upload');
  const [dragOver, setDragOver] = useState(false);
  const [rawText, setRawText] = useState('');
  const [transactions, setTransactions] = useState<ParsedTransaction[]>([]);
  const [importSummary, setImportSummary] = useState<{
    total: number;
    duplicates: number;
    newCount: number;
  } | null>(null);
  const [committedCount, setCommittedCount] = useState(0);
  const [parseError, setParseError] = useState<string | null>(null);

  const rulesQuery = useQuery<MerchantRule[]>({
    queryKey: ['import', 'rules'],
    enabled: Boolean(user),
    queryFn: async () => {
      const res = await importApi.getRules();
      return Array.isArray(res.data?.data) ? res.data.data : [];
    },
  });

  const parseMutation = useMutation({
    mutationFn: async (content: string) => {
      const parsedRows = parseCSVText(content);
      if (parsedRows.length === 0) {
        throw new Error(
          'No valid transaction rows found. Ensure your CSV has Date, Description, and Amount columns.',
        );
      }
      const res = await importApi.parse(parsedRows);
      if (!res.data?.success || !res.data?.data) {
        throw new Error(res.data?.error || 'Failed to parse statement.');
      }
      return res.data.data as {
        transactions: ParsedTransaction[];
        totalParsed: number;
        duplicateCount: number;
        newCount: number;
      };
    },
    onSuccess: (data) => {
      setParseError(null);
      setImportSummary({
        total: data.totalParsed,
        duplicates: data.duplicateCount,
        newCount: data.newCount,
      });
      setTransactions(
        data.transactions.map((it) => ({
          ...it,
          selected: !it.isDuplicate,
        })),
      );
      setStep('review');
    },
    onError: (err: unknown) => {
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data
          ?.error ||
        (err instanceof Error ? err.message : 'Failed to analyze statement.');
      setParseError(msg);
      showToast(msg, 'error');
    },
  });

  const commitMutation = useMutation({
    mutationFn: async (vars: {
      items: ParsedTransaction[];
      idempotencyKey: string;
    }) => {
      const res = await importApi.commit(
        vars.items,
        true,
        idempotencyConfig(vars.idempotencyKey),
      );
      if (!res.data?.success) {
        throw new Error(res.data?.error || 'Failed to commit transactions.');
      }
      return (res.data?.count as number) ?? vars.items.length;
    },
    onSuccess: async (count) => {
      setCommittedCount(count);
      setStep('success');
      haptic('success');
      await invalidateAppQueries([
        ['spending'],
        ['dashboard'],
        ['expenses'],
        ['budgets'],
        ['import'],
      ]);
      triggerDataRefresh({ type: 'all' });
      showToast(`Imported ${count} transactions to your ledger.`, 'success');
    },
    onError: (err: unknown, vars) => {
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data
          ?.error ||
        (err instanceof Error
          ? err.message
          : 'Failed to commit transactions.');
      haptic('error');
      toast.error(msg, {
        duration: 6000,
        action: {
          label: 'Retry',
          onClick: () => commitMutation.mutate(vars),
        },
      });
    },
  });

  const deleteRuleMutation = useMutation({
    mutationFn: async (vars: { id: string; idempotencyKey: string }) =>
      importApi.deleteRule(vars.id, idempotencyConfig(vars.idempotencyKey)),
    onMutate: async ({ id }) => {
      await queryClient.cancelQueries({ queryKey: ['import', 'rules'] });
      const prev = queryClient.getQueryData<any[]>(['import', 'rules']);
      queryClient.setQueryData<any[]>(['import', 'rules'], (old = []) =>
        old.filter((r) => r.id !== id),
      );
      return { prev };
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['import', 'rules'] });
      showToast('Learned merchant rule removed.', 'info');
    },
    onError: (_err, vars, context) => {
      if (context?.prev) {
        queryClient.setQueryData(['import', 'rules'], context.prev);
      }
      const msg = 'Failed to remove merchant rule — restored.';
      haptic('error');
      toast.error(msg, {
        duration: 6000,
        action: {
          label: 'Retry',
          onClick: () => deleteRuleMutation.mutate(vars),
        },
      });
    },
  });

  const handleFileUpload = (file: File) => {
    haptic('light');
    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result;
      if (typeof content === 'string') {
        setRawText(content);
        parseMutation.mutate(content);
      }
    };
    reader.readAsText(file);
  };

  const toggleSelect = (index: number) => {
    haptic('tick');
    setTransactions((prev) =>
      prev.map((t, i) => (i === index ? { ...t, selected: !t.selected } : t)),
    );
  };

  const updateCategory = (index: number, newCategory: string) => {
    haptic('light');
    setTransactions((prev) =>
      prev.map((t, i) => (i === index ? { ...t, category: newCategory } : t)),
    );
  };

  const selectedItems = useMemo(
    () => transactions.filter((t) => t.selected),
    [transactions],
  );

  const selectedTotalAmount = useMemo(
    () => selectedItems.reduce((sum, item) => sum + item.amount, 0),
    [selectedItems],
  );

  const handleToggleAllNew = () => {
    const nonDupes = transactions.filter((t) => !t.isDuplicate);
    const allSelected =
      nonDupes.length > 0 && nonDupes.every((t) => Boolean(t.selected));
    setTransactions((prev) =>
      prev.map((t) =>
        t.isDuplicate ? t : { ...t, selected: !allSelected },
      ),
    );
  };

  return (
    <AppLayout>
      <div className="max-w-4xl mx-auto space-y-5 pb-12">
        <PageHeader
          backHref="/settings"
          backLabel="Settings"
          title="Import Bank & UPI Statement"
          subtitle="Upload PhonePe, Google Pay, Paytm, or bank CSV exports. Merchants are auto-classified and duplicates skipped."
          actions={
            <HeaderActionButton
              icon={FileText}
              label="Spending"
              href={routes.spending}
              variant="secondary"
            />
          }
        />

        {parseError ? (
          <ErrorState
            compact
            title="Statement Parse Error"
            message={parseError}
            onRetry={() => setParseError(null)}
          />
        ) : null}

        {/* STEP 1: UPLOAD */}
        {step === 'upload' && (
          <div className="space-y-5">
            <div
              role="button"
              tabIndex={0}
              onClick={() => fileInputRef.current?.click()}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                const dropped = e.dataTransfer.files?.[0];
                if (dropped) handleFileUpload(dropped);
              }}
              className={cn(
                'rounded-xl border-2 border-dashed p-6 sm:p-8 text-center transition-colors cursor-pointer',
                dragOver
                  ? 'border-[#10B981] bg-[#10B981]/10'
                  : 'border-white/[0.14] bg-[#0D0D10] hover:border-white/[0.26] hover:bg-[#141418]',
              )}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,.txt,.tsv"
                className="hidden"
                disabled={parseMutation.isPending}
                onChange={(e) => {
                  const chosen = e.target.files?.[0];
                  if (chosen) handleFileUpload(chosen);
                }}
              />
              <div className="mx-auto mb-3.5 flex h-12 w-12 sm:h-14 sm:w-14 items-center justify-center rounded-xl bg-[#10B981]/14 border border-[#10B981]/30 text-[#34D399]">
                <UploadCloud className="h-6 w-6" />
              </div>
              <p className="text-sm font-semibold text-[#F5F5F7]">
                {parseMutation.isPending
                  ? 'Analyzing statement rows...'
                  : 'Drop statement CSV here or click to browse'}
              </p>
              <p className="mt-1 text-xs text-[#71717A]">
                Supports PhonePe, Google Pay, Paytm, HDFC, ICICI, and SBI exports
              </p>
            </div>

            <Card>
              <CardHeader>
                <CardTitle>Or Paste Raw CSV / TSV Data</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <textarea
                  value={rawText}
                  onChange={(e) => setRawText(e.target.value)}
                  placeholder={`Date, Description, Amount\n2026-11-15, Swiggy Bangalore, 340.00\n2026-11-16, Uber Trip, 185.00`}
                  className="w-full h-36 rounded-xl bg-[#141418] border border-white/[0.10] p-3.5 text-base sm:text-xs font-mono text-[#F5F5F7] placeholder:text-[#71717A] focus:outline-none focus:border-[#10B981]/60 focus:ring-2 focus:ring-[#10B981]/20"
                />
                <div className="flex justify-end">
                  <Button
                    type="button"
                    variant="primary"
                    loading={parseMutation.isPending}
                    disabled={!rawText.trim() || parseMutation.isPending}
                    onClick={() => parseMutation.mutate(rawText)}
                  >
                    <Sparkles className="h-4 w-4" />
                    <span>
                      {parseMutation.isPending
                        ? 'Analyzing Transactions...'
                        : 'Parse & Audit Statement'}
                    </span>
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Learned Merchant Rules */}
            <Card>
              <CardHeader>
                <CardTitle>Learned Merchant Rules</CardTitle>
              </CardHeader>
              <CardContent>
                {rulesQuery.isLoading ? (
                  <ListRowsSkeleton rows={2} />
                ) : rulesQuery.isError ? (
                  <ErrorState
                    compact
                    title="Could not load learned rules"
                    onRetry={() => void rulesQuery.refetch()}
                  />
                ) : (rulesQuery.data?.length ?? 0) === 0 ? (
                  <EmptyState
                    compact
                    tone="neutral"
                    icon={Sparkles}
                    title="No merchant rules learned yet"
                    description="When you commit imported transactions, Owino remembers merchant categories for future statements."
                  />
                ) : (
                  <div className="rounded-xl bg-[#0A0A0D] border border-white/[0.08] divide-y divide-white/[0.06] overflow-hidden">
                    {rulesQuery.data?.map((rule) => (
                      <div
                        key={rule.id}
                        className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#141418] border border-white/[0.08] text-[#34D399]">
                            <CategoryIcon category={rule.category} size={15} />
                          </span>
                          <div className="min-w-0">
                            <div className="font-medium text-[#F5F5F7] truncate">
                              {rule.pattern}
                            </div>
                            <div className="text-[11px] text-[#71717A]">
                              Auto-maps to {rule.category}
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            deleteRuleMutation.mutate({
                              id: rule.id,
                              idempotencyKey: createIdempotencyKey('import-rule-delete'),
                            })
                          }
                          aria-label={`Delete rule ${rule.pattern}`}
                          className="p-1.5 rounded-lg text-[#71717A] hover:text-[#FB7185] hover:bg-[#FB7185]/10 transition-colors cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        )}

        {/* STEP 2: REVIEW */}
        {step === 'review' && importSummary && (
          <div className="space-y-5">
            <StatStrip
              columns={4}
              items={[
                { label: 'Total Found', value: importSummary.total },
                {
                  label: 'New Entries',
                  value: importSummary.newCount,
                  tone: 'emerald',
                  highlight: true,
                },
                {
                  label: 'Duplicates Skipped',
                  value: importSummary.duplicates,
                  tone: 'muted',
                },
                {
                  label: 'Selected Total',
                  value: formatINR(selectedTotalAmount),
                  hint: `${selectedItems.length} selected`,
                  tone: 'emerald',
                },
              ]}
            />

            <Card className="overflow-hidden">
              <div className="px-4 py-3.5 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={handleToggleAllNew}
                  >
                    Toggle All New
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setStep('upload')}
                  >
                    Back
                  </Button>
                </div>

                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  loading={commitMutation.isPending}
                  disabled={
                    selectedItems.length === 0 || commitMutation.isPending
                  }
                  onClick={() => {
                    haptic('medium');
                    commitMutation.mutate({
                      items: selectedItems,
                      idempotencyKey: createIdempotencyKey('import-commit'),
                    });
                  }}
                >
                  <span>
                    {commitMutation.isPending
                      ? 'Committing...'
                      : `Commit ${selectedItems.length} to Ledger`}
                  </span>
                </Button>
              </div>

              <div className="divide-y divide-white/[0.07]">
                {transactions.map((t, idx) => (
                  <div
                    key={t.externalRef || idx}
                    className={cn(
                      'px-4 py-3 flex items-center justify-between gap-3 transition-colors',
                      t.isDuplicate
                        ? 'opacity-45 bg-black/25'
                        : 'hover:bg-white/[0.025]',
                    )}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <input
                        type="checkbox"
                        checked={Boolean(t.selected)}
                        disabled={t.isDuplicate}
                        onChange={() => toggleSelect(idx)}
                        aria-label={`Select ${t.description}`}
                        className="h-4 w-4 accent-[#10B981] rounded cursor-pointer shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="text-xs sm:text-sm font-medium text-[#F5F5F7] truncate">
                          {t.description}
                        </div>
                        <div className="text-[11px] text-[#71717A]">
                          {new Date(t.date).toLocaleDateString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      <select
                        value={t.category}
                        disabled={t.isDuplicate}
                        aria-label={`Category for ${t.description}`}
                        onChange={(e) => updateCategory(idx, e.target.value)}
                        className="h-8 rounded-lg bg-[#141418] border border-white/[0.10] px-2 text-[11px] font-medium text-[#F5F5F7] focus:border-[#10B981]/60 focus:outline-none"
                      >
                        {CATEGORIES.map((cat) => (
                          <option
                            key={cat}
                            value={cat}
                            className="bg-[#141418]"
                          >
                            {cat}
                          </option>
                        ))}
                      </select>

                      {t.isDuplicate ? (
                        <Badge variant="secondary">Duplicate</Badge>
                      ) : (
                        <span className="text-xs sm:text-sm font-semibold text-[#F5F5F7] tabular-nums">
                          {formatINR(t.amount)}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        )}

        {/* STEP 3: SUCCESS */}
        {step === 'success' && (
          <Card variant="emerald" className="p-8 text-center space-y-4">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-xl bg-[#10B981]/18 border border-[#10B981]/40 text-[#34D399]">
              <CheckCircle2 className="h-7 w-7" />
            </div>

            <div className="space-y-1">
              <h2 className="text-xl font-bold text-[#F5F5F7]">
                Import Complete
              </h2>
              <p className="text-xs text-[#A1A1AA] max-w-md mx-auto">
                Recorded{' '}
                <strong className="text-[#F5F5F7] tabular-nums">
                  {committedCount}
                </strong>{' '}
                transactions into your personal ledger and updated learned merchant rules.
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <Link
                href={routes.spending}
                className="inline-flex h-10 items-center justify-center rounded-xl bg-[#10B981] px-5 text-xs font-semibold text-[#04110B] hover:bg-[#34D399] transition-colors"
              >
                Open Spending
              </Link>
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setStep('upload');
                  setRawText('');
                  setTransactions([]);
                  setImportSummary(null);
                }}
              >
                Import Another Statement
              </Button>
            </div>
          </Card>
        )}
      </div>
    </AppLayout>
  );
}
