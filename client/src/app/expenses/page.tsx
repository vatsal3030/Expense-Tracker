'use client';

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ChevronLeft,
  ChevronRight,
  Code2,
  Download,
  FileDown,
  FileSpreadsheet,
  FileText,
  Filter,
  Loader2,
  Plus,
  Receipt,
  Search,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import AppLayout from '@/components/layout/AppLayout';
import { HeaderActionButton, PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { ListRowsSkeleton, PageHeaderSkeleton } from '@/components/ui/Skeletons';
import Sheet from '@/components/ui/Sheet';
import SplitwiseExpenseItem from '@/components/expense/SplitwiseExpenseItem';
import AddExpenseSheet from '@/components/expense/AddExpenseSheet';
import {
  EXPENSE_CATEGORIES,
  formatCategoryName,
  formatExpenseMoney,
  type EditorGroup,
} from '@/components/expense/editor/expenseEditorTypes';
import { showToast } from '@/components/feedback/Toast';
import { useAuth } from '@/providers/AuthProvider';
import { invalidateAppQueries } from '@/providers/QueryProvider';
import { applyOptimisticQueries } from '@/lib/optimistic';
import { haptic } from '@/components/feedback/haptic';
import { expenseApi, exportApi, groupApi } from '@/lib/api';
import { triggerDataRefresh, useDataRefresh } from '@/lib/events';
import { routes } from '@/lib/routes';
import {
  buildCsvDocument,
  buildLedgerJsonExport,
  extractBlobErrorMessage,
  saveBlobFromResponse,
  triggerBlobDownload,
} from '@/lib/exportLedger';
import {
  loadPageFilters,
  readUrlEnumParam,
  readUrlIntParam,
  savePageFilters,
  updateUrlParams,
} from '@/lib/useUrlState';
import { cn, sortGroups } from '@/lib/utils';

type DatePreset = 'all' | 'today' | 'week' | 'month';

const EXPENSES_URL_DEFAULTS = { page: '1' };

function toLocalDateStr(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function readExpensesUrlState(params: { get: (key: string) => string | null }) {
  return {
    page: readUrlIntParam(params, 'page', 1, 1, 10000),
    search: params.get('search') || '',
    category: readUrlEnumParam(params, 'category', EXPENSE_CATEGORIES, ''),
    groupId: params.get('groupId') || '',
  };
}

function ExpensesContent() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const searchParams = useSearchParams();
  const { user, profile } = useAuth();
  const userKey = profile?.id || user?.id || null;

  const initialUrl = readExpensesUrlState(searchParams);
  const [page, setPage] = useState(initialUrl.page);
  const [searchQuery, setSearchQuery] = useState(initialUrl.search);
  const [debouncedSearch, setDebouncedSearch] = useState(initialUrl.search.trim());
  const [filterCategory, setFilterCategory] = useState<string>(initialUrl.category);
  const [filterGroup, setFilterGroup] = useState(initialUrl.groupId);
  const [filterSplitType, setFilterSplitType] = useState('');
  const [filterDatePreset, setFilterDatePreset] = useState<DatePreset>('all');
  const [sortBy, setSortBy] = useState('date_desc');
  const [minAmount, setMinAmount] = useState('');
  const [maxAmount, setMaxAmount] = useState('');

  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
  const [exportSheetOpen, setExportSheetOpen] = useState(false);
  const [exporting, setExporting] = useState<{
    pdf: boolean;
    csv: boolean;
    json: boolean;
    txt: boolean;
  }>({ pdf: false, csv: false, json: false, txt: false });
  const exportingRef = useRef({ pdf: false, csv: false, json: false, txt: false });
  const [addSheetOpen, setAddSheetOpen] = useState(
    () => searchParams.get('new') === 'true',
  );
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);
  const [deleting, setDeleting] = useState(false);
  const lastSyncedSearchRef = useRef(searchParams.toString());
  const restoredSavedRef = useRef(false);

  const syncExpensesUrl = useCallback(
    (
      updates: Record<string, string | number | null | undefined>,
      mode: 'push' | 'replace',
    ) => {
      updateUrlParams(updates, { mode, defaults: EXPENSES_URL_DEFAULTS });
      if (typeof window !== 'undefined') {
        lastSyncedSearchRef.current = window.location.search.replace(/^\?/, '');
      }
    },
    [],
  );

  // Restore last-used filters on return visit when URL carries no explicit filter params
  useEffect(() => {
    if (!userKey || restoredSavedRef.current) return;
    restoredSavedRef.current = true;
    const hasExplicit =
      searchParams.has('category') ||
      searchParams.has('groupId') ||
      searchParams.has('search') ||
      searchParams.has('page');
    if (hasExplicit) return;
    const saved = loadPageFilters<{
      category?: string;
      splitType?: string;
      datePreset?: DatePreset;
      sortBy?: string;
    }>('expenses', userKey);
    if (!saved) return;
    if (saved.category && (EXPENSE_CATEGORIES as readonly string[]).includes(saved.category)) {
      setFilterCategory(saved.category);
      syncExpensesUrl({ category: saved.category }, 'replace');
    }
    if (typeof saved.splitType === 'string') setFilterSplitType(saved.splitType);
    if (
      saved.datePreset &&
      (['all', 'today', 'week', 'month'] as readonly string[]).includes(saved.datePreset)
    ) {
      setFilterDatePreset(saved.datePreset);
    }
    if (typeof saved.sortBy === 'string' && saved.sortBy) setSortBy(saved.sortBy);
  }, [userKey, searchParams, syncExpensesUrl]);

  useEffect(() => {
    if (!userKey || !restoredSavedRef.current) return;
    savePageFilters('expenses', userKey, {
      category: filterCategory,
      splitType: filterSplitType,
      datePreset: filterDatePreset,
      sortBy,
    });
  }, [userKey, filterCategory, filterSplitType, filterDatePreset, sortBy]);

  useEffect(() => {
    const nextStr = searchParams.toString();
    if (nextStr === lastSyncedSearchRef.current) return;
    lastSyncedSearchRef.current = nextStr;
    const next = readExpensesUrlState(searchParams);
    setPage(next.page);
    setSearchQuery(next.search);
    setDebouncedSearch(next.search.trim());
    setFilterCategory(next.category);
    setFilterGroup(next.groupId);
  }, [searchParams]);

  useEffect(() => {
    const onPopState = () => {
      const params = new URLSearchParams(window.location.search);
      lastSyncedSearchRef.current = params.toString();
      const next = readExpensesUrlState(params);
      setPage(next.page);
      setSearchQuery(next.search);
      setDebouncedSearch(next.search.trim());
      setFilterCategory(next.category);
      setFilterGroup(next.groupId);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Debounce search input for server queries while preserving 0ms local filtering
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchQuery.trim()), 250);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Keep search and pagination query parameters synchronized cleanly via replaceState
  useEffect(() => {
    syncExpensesUrl(
      {
        page,
        search: debouncedSearch || null,
      },
      'replace',
    );
  }, [page, debouncedSearch, syncExpensesUrl]);

  const groupsQuery = useQuery<EditorGroup[]>({
    queryKey: ['groups', userKey],
    enabled: Boolean(userKey),
    queryFn: async () => {
      const res = await groupApi.list();
      const raw: EditorGroup[] = Array.isArray(res.data?.data) ? res.data.data : [];
      const normalized = raw.map((g) => ({
        ...g,
        isPersonal:
          g.isPersonal ??
          (g.type === 'PERSONAL' || g.name?.toLowerCase() === 'personal'),
        lastActivityAt: g.lastActivityAt ?? g.updatedAt ?? g.createdAt,
      }));
      return sortGroups(normalized);
    },
  });

  const expensesQuery = useQuery({
    queryKey: [
      'expenses',
      userKey,
      {
        page,
        search: debouncedSearch,
        category: filterCategory,
        group: filterGroup,
        splitType: filterSplitType,
        datePreset: filterDatePreset,
        sortBy,
        minAmount,
        maxAmount,
      },
    ],
    enabled: Boolean(userKey),
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const params: Record<string, any> = {
        page,
        limit: 25,
        sortBy,
      };
      if (debouncedSearch) params.search = debouncedSearch;
      if (filterCategory) params.category = filterCategory;
      if (filterGroup) params.groupId = filterGroup;
      if (filterSplitType) params.splitType = filterSplitType;
      if (minAmount) params.minAmount = minAmount;
      if (maxAmount) params.maxAmount = maxAmount;

      if (filterDatePreset !== 'all') {
        const now = new Date();
        if (filterDatePreset === 'today') {
          const start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
          params.startDate = start.toISOString();
        } else if (filterDatePreset === 'week') {
          const start = new Date();
          start.setDate(now.getDate() - 7);
          params.startDate = start.toISOString();
        } else if (filterDatePreset === 'month') {
          const start = new Date(now.getFullYear(), now.getMonth(), 1);
          params.startDate = start.toISOString();
        }
      }

      const res = await expenseApi.list(params);
      const items: any[] = Array.isArray(res.data?.data) ? res.data.data : [];
      const totalPages = Number(res.data?.pagination?.totalPages || 1);
      const totalCount = Number(res.data?.pagination?.total ?? items.length);
      return { items, totalPages, totalCount };
    },
  });

  useDataRefresh(
    useCallback((detail) => {
      if (
        !detail?.type ||
        detail.type === 'expense' ||
        detail.type === 'settlement' ||
        detail.type === 'group' ||
        detail.type === 'all'
      ) {
        void invalidateAppQueries([['expenses'], ['groups'], ['dashboard']]);
      }
    }, []),
  );

  const groups = useMemo(() => groupsQuery.data ?? [], [groupsQuery.data]);
  const expenses = useMemo(
    () => expensesQuery.data?.items ?? [],
    [expensesQuery.data?.items],
  );
  const totalPages = expensesQuery.data?.totalPages ?? 1;
  const totalCount = expensesQuery.data?.totalCount ?? expenses.length;

  // Instant client-side filtering while debounced server query catches up
  const filteredExpenses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return expenses.filter((exp) => {
      if (filterCategory && exp.category !== filterCategory) return false;
      if (filterGroup) {
        if (filterGroup === 'personal' || filterGroup === 'non-group') {
          if (exp.groupId) return false;
        } else if (exp.groupId !== filterGroup) {
          return false;
        }
      }
      if (filterSplitType && exp.splitType !== filterSplitType) return false;
      if (q) {
        const matchesDesc = exp.description?.toLowerCase().includes(q);
        const matchesNotes = exp.notes?.toLowerCase().includes(q);
        const matchesPayer = exp.paidBy?.name?.toLowerCase().includes(q);
        const matchesCategory = exp.category?.toLowerCase().includes(q);
        if (!matchesDesc && !matchesNotes && !matchesPayer && !matchesCategory) {
          return false;
        }
      }
      if (minAmount && Number(exp.amount) < Number(minAmount)) return false;
      if (maxAmount && Number(exp.amount) > Number(maxAmount)) return false;
      return true;
    });
  }, [
    expenses,
    filterCategory,
    filterGroup,
    filterSplitType,
    searchQuery,
    minAmount,
    maxAmount,
  ]);

  const groupedExpenses = useMemo(() => {
    const map: Record<string, any[]> = {};
    filteredExpenses.forEach((exp) => {
      const d = exp.date ? new Date(exp.date) : new Date();
      const valid = Number.isNaN(d.getTime()) ? new Date() : d;
      const monthKey = valid.toLocaleDateString('en-US', {
        month: 'long',
        year: 'numeric',
      });
      if (!map[monthKey]) map[monthKey] = [];
      map[monthKey].push(exp);
    });
    return Object.entries(map);
  }, [filteredExpenses]);

  const activeFilterCount = [
    filterCategory,
    filterGroup,
    filterSplitType,
    filterDatePreset !== 'all' ? filterDatePreset : '',
    minAmount,
    maxAmount,
  ].filter(Boolean).length;

  const hasActiveFilters = Boolean(searchQuery.trim() || activeFilterCount > 0);

  const clearAllFilters = () => {
    setSearchQuery('');
    setDebouncedSearch('');
    setFilterCategory('');
    setFilterGroup('');
    setFilterSplitType('');
    setFilterDatePreset('all');
    setMinAmount('');
    setMaxAmount('');
    setSortBy('date_desc');
    setPage(1);
    syncExpensesUrl(
      { page: 1, search: null, category: null, groupId: null },
      'push',
    );
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setDeleting(true);
    setDeleteTarget(null);
    haptic('light');

    const rollback = await applyOptimisticQueries<{
      items: any[];
      totalPages: number;
      totalCount: number;
    }>(queryClient, ['expenses'], (old) => {
      if (!old) return old;
      const nextItems = old.items.filter((item) => item.id !== target.id);
      return {
        ...old,
        items: nextItems,
        totalCount: Math.max(0, old.totalCount - (old.items.length - nextItems.length)),
      };
    });

    showToast(
      target.description ? `Deleted "${target.description}"` : 'Expense deleted',
      'info',
    );

    try {
      await expenseApi.delete(target.id);
      triggerDataRefresh({ type: 'expense' });
      void invalidateAppQueries([
        ['expenses'],
        ['groups'],
        ['group'],
        ['group-balances'],
        ['dashboard'],
        ['spending'],
        ['settlements'],
      ]);
    } catch (error: any) {
      rollback();
      showToast(
        error?.response?.data?.error || 'Could not delete expense — restored.',
        'error',
      );
    } finally {
      setDeleting(false);
    }
  };

  // Export handlers (independent per-format loading guards)
  const handleExportCSV = () => {
    if (exportingRef.current.csv || filteredExpenses.length === 0) return;
    exportingRef.current.csv = true;
    setExporting((prev) => ({ ...prev, csv: true }));
    try {
      const headers = [
        'Description',
        'Category',
        'Amount',
        'Currency',
        'Paid By',
        'Group',
        'Split Type',
        'Date',
      ];
      const rows = filteredExpenses.map((e) => [
        e.description || '',
        e.category || 'GENERAL',
        Number(e.amount || 0).toFixed(2),
        e.currency || 'INR',
        e.paidBy?.name || 'Unknown',
        e.group?.name || 'Personal',
        e.splitType || 'EQUAL',
        new Date(e.date).toISOString().split('T')[0],
      ]);
      const csvContent = buildCsvDocument(headers, rows);
      triggerBlobDownload(
        csvContent,
        'text/csv;charset=utf-8;',
        `owino_expenses_${new Date().toISOString().split('T')[0]}.csv`,
      );
      setExportSheetOpen(false);
      showToast('Exported CSV statement', 'success');
    } catch {
      showToast('Failed to export CSV statement', 'error');
    } finally {
      exportingRef.current.csv = false;
      setExporting((prev) => ({ ...prev, csv: false }));
    }
  };

  const handleExportJSON = () => {
    if (exportingRef.current.json || filteredExpenses.length === 0) return;
    exportingRef.current.json = true;
    setExporting((prev) => ({ ...prev, json: true }));
    try {
      const totalSum = filteredExpenses.reduce(
        (sum, e) => sum + Number(e.amount || 0),
        0,
      );
      const exportData = buildLedgerJsonExport({
        scopeLabel: 'Filtered Expenses',
        summary: {
          totalAmount: Number(totalSum.toFixed(2)),
          recordCount: filteredExpenses.length,
        },
        records: filteredExpenses.map((e) => ({
          id: e.id,
          description: e.description,
          amount: Number(e.amount),
          currency: e.currency || 'INR',
          category: e.category,
          splitType: e.splitType,
          date: e.date,
          notes: e.notes,
          paidBy: e.paidBy ? { id: e.paidBy.id, name: e.paidBy.name } : null,
          group: e.group ? { id: e.group.id, name: e.group.name } : null,
          shares: (e.shares || []).map((s: any) => ({
            userId: s.userId,
            amount: Number(s.amount),
            userName: s.user?.name,
          })),
        })),
      });
      triggerBlobDownload(
        JSON.stringify(exportData, null, 2),
        'application/json',
        `owino_expenses_${new Date().toISOString().split('T')[0]}.json`,
      );
      setExportSheetOpen(false);
      showToast('Exported JSON ledger', 'success');
    } catch {
      showToast('Failed to export JSON ledger', 'error');
    } finally {
      exportingRef.current.json = false;
      setExporting((prev) => ({ ...prev, json: false }));
    }
  };

  const handleExportTXT = () => {
    if (exportingRef.current.txt || filteredExpenses.length === 0) return;
    exportingRef.current.txt = true;
    setExporting((prev) => ({ ...prev, txt: true }));
    try {
      const totalSum = filteredExpenses.reduce(
        (sum, e) => sum + Number(e.amount || 0),
        0,
      );
      const header = `====================================================\nOWINO EXPENSE STATEMENT\nGenerated: ${new Date().toLocaleString()}\nTotal Records: ${filteredExpenses.length} | Total Value: ₹${totalSum.toFixed(2)}\n====================================================\n\n`;
      const lines = filteredExpenses
        .map((e, idx) => {
          const d = new Date(e.date).toLocaleDateString();
          const paid = e.paidBy?.name || 'Unknown';
          const grp = e.group?.name || 'Personal';
          return `${idx + 1}. [${d}] ${(e.description || '').padEnd(25)} | ₹${Number(e.amount).toFixed(2).padStart(9)} | ${(e.category || 'GENERAL').padEnd(12)} | Paid: ${paid} | Group: ${grp}`;
        })
        .join('\n');
      const footer = `\n\n====================================================\nEnd of Statement\n====================================================`;
      triggerBlobDownload(
        header + lines + footer,
        'text/plain;charset=utf-8;',
        `owino_statement_${new Date().toISOString().split('T')[0]}.txt`,
      );
      setExportSheetOpen(false);
      showToast('Exported text statement', 'success');
    } catch {
      showToast('Failed to export text statement', 'error');
    } finally {
      exportingRef.current.txt = false;
      setExporting((prev) => ({ ...prev, txt: false }));
    }
  };

  const handleExportPDF = async () => {
    if (exportingRef.current.pdf) return;
    exportingRef.current.pdf = true;
    setExporting((prev) => ({ ...prev, pdf: true }));
    try {
      const params: {
        from?: string;
        to?: string;
        groupId?: string;
        category?: string;
        search?: string;
        sortBy?: string;
      } = {};
      if (filterDatePreset !== 'all') {
        const now = new Date();
        params.to = toLocalDateStr(now);
        if (filterDatePreset === 'today') {
          params.from = toLocalDateStr(now);
        } else if (filterDatePreset === 'week') {
          const start = new Date(now);
          start.setDate(now.getDate() - 7);
          params.from = toLocalDateStr(start);
        } else if (filterDatePreset === 'month') {
          params.from = toLocalDateStr(new Date(now.getFullYear(), now.getMonth(), 1));
        }
      }
      if (filterGroup) params.groupId = filterGroup;
      if (filterCategory) params.category = filterCategory;
      if (debouncedSearch) params.search = debouncedSearch;
      if (sortBy) params.sortBy = sortBy;

      const res = await exportApi.expensesPdf(params);
      await saveBlobFromResponse(
        res.data,
        `owino_expenses_${toLocalDateStr(new Date())}.pdf`,
        res.headers?.['content-disposition'],
        'application/pdf',
      );
      setExportSheetOpen(false);
      showToast('Exported PDF statement', 'success');
    } catch (err: unknown) {
      const message = await extractBlobErrorMessage(err, 'Failed to export PDF statement.');
      showToast(message, 'error');
    } finally {
      exportingRef.current.pdf = false;
      setExporting((prev) => ({ ...prev, pdf: false }));
    }
  };

  const selectClass =
    'h-10 w-full appearance-none rounded-lg bg-[#2D3437] px-3 text-xs font-medium text-[#F3F4F6] border border-[#394145] hover:border-white/[0.18] focus:border-[#10B981]/60 focus:outline-none transition-colors cursor-pointer';

  return (
    <AppLayout>
      <div className="space-y-4 sm:space-y-5">
        <PageHeader
          title="Expenses"
          subtitle={`Manage bills, shared splits & personal logs (${totalCount} ${totalCount === 1 ? 'expense' : 'expenses'})`}
          actions={
            <>
              <HeaderActionButton
                icon={Download}
                label="Export"
                variant="secondary"
                hideLabelOnMobile
                onClick={() => setExportSheetOpen(true)}
              />
              <HeaderActionButton
                icon={UtensilsCrossed}
                label="Split Bill"
                variant="secondary"
                href={routes.splitBill}
                hideLabelOnMobile
              />
              <HeaderActionButton
                icon={Plus}
                label="Expense"
                variant="primary"
                href={routes.expenseNew}
                hideLabelOnMobile
              />
            </>
          }
        />

        {/* Search & Filters */}
        <Card className="p-3.5 sm:p-4 space-y-3">
          <div className="flex items-center gap-2">
            <Input
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Search description, payer, or notes..."
              aria-label="Search expenses"
              leadingIcon={<Search className="h-4 w-4" />}
              containerClassName="h-10 flex-1"
              trailingElement={
                searchQuery ? (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setPage(1);
                    }}
                    aria-label="Clear search"
                    className="p-1 text-[#778187] hover:text-[#F3F4F6] cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                ) : null
              }
            />

            {/* Mobile Filter Sheet Trigger */}
            <Button
              type="button"
              variant={activeFilterCount > 0 ? 'emerald-outline' : 'secondary'}
              size="md"
              onClick={() => setMobileFilterOpen(true)}
              className="sm:hidden h-10 px-3 shrink-0"
              aria-label="Open filters"
            >
              <Filter className="h-4 w-4" />
              {activeFilterCount > 0 ? (
                <span className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#087F5B] px-1 text-[10px] font-bold text-[#F3F4F6] tabular-nums">
                  {activeFilterCount}
                </span>
              ) : null}
            </Button>
          </div>

          {/* Desktop Filter Bar */}
          <div className="hidden sm:grid sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            <select
              aria-label="Filter by category"
              value={filterCategory}
              onChange={(e) => {
                const nextCategory = e.target.value;
                setFilterCategory(nextCategory);
                setPage(1);
                syncExpensesUrl(
                  { category: nextCategory || null, page: 1 },
                  'push',
                );
              }}
              className={selectClass}
            >
              <option value="" className="bg-[#2D3437]">
                All Categories
              </option>
              {EXPENSE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat} className="bg-[#2D3437]">
                  {formatCategoryName(cat)}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by group"
              value={filterGroup}
              onChange={(e) => {
                const nextGroup = e.target.value;
                setFilterGroup(nextGroup);
                setPage(1);
                syncExpensesUrl(
                  { groupId: nextGroup || null, page: 1 },
                  'push',
                );
              }}
              className={selectClass}
            >
              <option value="" className="bg-[#2D3437]">
                All Groups
              </option>
              <option value="personal" className="bg-[#2D3437]">
                Personal (No Group)
              </option>
              {groups.map((g) => (
                <option key={g.id} value={g.id} className="bg-[#2D3437]">
                  {g.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by date range"
              value={filterDatePreset}
              onChange={(e) => {
                setFilterDatePreset(e.target.value as DatePreset);
                setPage(1);
              }}
              className={selectClass}
            >
              <option value="all" className="bg-[#2D3437]">
                All Time
              </option>
              <option value="today" className="bg-[#2D3437]">
                Today
              </option>
              <option value="week" className="bg-[#2D3437]">
                Past 7 Days
              </option>
              <option value="month" className="bg-[#2D3437]">
                This Month
              </option>
            </select>

            <select
              aria-label="Sort expenses"
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value);
                setPage(1);
              }}
              className={selectClass}
            >
              <option value="date_desc" className="bg-[#2D3437]">
                Newest First
              </option>
              <option value="date_asc" className="bg-[#2D3437]">
                Oldest First
              </option>
              <option value="amount_desc" className="bg-[#2D3437]">
                Amount: High to Low
              </option>
              <option value="amount_asc" className="bg-[#2D3437]">
                Amount: Low to High
              </option>
              <option value="desc_asc" className="bg-[#2D3437]">
                Title: A to Z
              </option>
            </select>
          </div>

          {/* Active Filters Strip */}
          {hasActiveFilters ? (
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              {searchQuery.trim() ? (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="cursor-pointer"
                >
                  <Badge variant="secondary" className="gap-1">
                    <span>Search: &ldquo;{searchQuery.trim()}&rdquo;</span>
                    <X className="h-3 w-3" />
                  </Badge>
                </button>
              ) : null}
              {filterCategory ? (
                <button
                  type="button"
                  onClick={() => {
                    setFilterCategory('');
                    setPage(1);
                    syncExpensesUrl(
                      { category: null, page: 1 },
                      'push',
                    );
                  }}
                  className="cursor-pointer"
                >
                  <Badge variant="emerald" className="gap-1">
                    <span>{formatCategoryName(filterCategory)}</span>
                    <X className="h-3 w-3" />
                  </Badge>
                </button>
              ) : null}
              {filterGroup ? (
                <button
                  type="button"
                  onClick={() => {
                    setFilterGroup('');
                    setPage(1);
                    syncExpensesUrl(
                      { groupId: null, page: 1 },
                      'push',
                    );
                  }}
                  className="cursor-pointer"
                >
                  <Badge variant="emerald" className="gap-1">
                    <span>
                      {filterGroup === 'personal'
                        ? 'Personal'
                        : groups.find((g) => g.id === filterGroup)?.name || 'Group'}
                    </span>
                    <X className="h-3 w-3" />
                  </Badge>
                </button>
              ) : null}
              {filterDatePreset !== 'all' ? (
                <button
                  type="button"
                  onClick={() => setFilterDatePreset('all')}
                  className="cursor-pointer"
                >
                  <Badge variant="indigo" className="gap-1">
                    <span>{filterDatePreset}</span>
                    <X className="h-3 w-3" />
                  </Badge>
                </button>
              ) : null}
              {filterSplitType ? (
                <button
                  type="button"
                  onClick={() => setFilterSplitType('')}
                  className="cursor-pointer"
                >
                  <Badge variant="amber" className="gap-1">
                    <span>Split: {filterSplitType}</span>
                    <X className="h-3 w-3" />
                  </Badge>
                </button>
              ) : null}
              {(minAmount || maxAmount) ? (
                <button
                  type="button"
                  onClick={() => {
                    setMinAmount('');
                    setMaxAmount('');
                  }}
                  className="cursor-pointer"
                >
                  <Badge variant="secondary" className="gap-1 tabular-nums">
                    <span>
                      {minAmount ? `₹${minAmount}` : '₹0'} –{' '}
                      {maxAmount ? `₹${maxAmount}` : 'Any'}
                    </span>
                    <X className="h-3 w-3" />
                  </Badge>
                </button>
              ) : null}
              <button
                type="button"
                onClick={clearAllFilters}
                className="ml-auto text-xs font-semibold text-[#FB7185] hover:text-[#FDA4AF] transition-colors cursor-pointer"
              >
                Clear all
              </button>
            </div>
          ) : null}
        </Card>

        {/* Expenses List */}
        {expensesQuery.isLoading && expenses.length === 0 ? (
          <ListRowsSkeleton rows={6} />
        ) : expensesQuery.isError && expenses.length === 0 ? (
          <ErrorState
            title="Unable to load expenses"
            message="We couldn't fetch your expenses right now. Please try again."
            onRetry={() => void expensesQuery.refetch()}
            retrying={expensesQuery.isFetching}
          />
        ) : filteredExpenses.length === 0 ? (
          <EmptyState
            icon={Receipt}
            title={hasActiveFilters ? 'No matching expenses' : 'No expenses recorded yet'}
            description={
              hasActiveFilters
                ? 'Try adjusting your search keywords or resetting active filters.'
                : 'Log your first personal or shared bill to track spending and settle up cleanly.'
            }
            actionLabel={hasActiveFilters ? 'Reset Filters' : 'Add Expense'}
            actionHref={hasActiveFilters ? undefined : routes.expenseNew}
            onAction={hasActiveFilters ? clearAllFilters : undefined}
            secondaryLabel={hasActiveFilters ? undefined : 'Split Itemized Bill'}
            secondaryHref={hasActiveFilters ? undefined : routes.splitBill}
          />
        ) : (
          <Card className="overflow-hidden">
            {groupedExpenses.map(([monthKey, monthItems]) => (
              <div key={monthKey}>
                <div className="flex items-center justify-between gap-2 px-4 py-2.5 bg-[#2D3437]/70 border-y border-white/[0.07] first:border-t-0">
                  <span className="text-[12px] font-medium text-[#A1A9AD]">
                    {monthKey}
                  </span>
                  <span className="text-[11px] text-[#778187] tabular-nums">
                    {monthItems.length}{' '}
                    {monthItems.length === 1 ? 'expense' : 'expenses'}
                  </span>
                </div>

                <div className="divide-y divide-white/[0.07]">
                  {monthItems.map((expense) => {
                    const actorId = profile?.id || user?.id;
                    const canEdit =
                      expense.createdById === actorId ||
                      expense.createdById === user?.id ||
                      expense.paidById === actorId ||
                      expense.paidById === user?.id ||
                      Boolean(profile?.isAdmin);
                    const canDelete =
                      expense.createdById === actorId ||
                      expense.createdById === user?.id ||
                      expense.paidById === actorId ||
                      expense.paidById === user?.id ||
                      Boolean(profile?.isAdmin);

                    return (
                      <SplitwiseExpenseItem
                        key={expense.id}
                        expense={expense}
                        currentUserId={profile?.id || user?.id}
                        currentSupabaseId={user?.id}
                        currentUserEmail={profile?.email || user?.email || undefined}
                        currency={expense.currency || expense.group?.currency || 'INR'}
                        showGroupTag={true}
                        canEdit={canEdit}
                        canDelete={canDelete}
                        onClick={() => router.push(routes.expenseDetail(expense.id))}
                        onEdit={() =>
                          router.push(
                            routes.expenseEdit(expense.id, expense.groupId || undefined),
                          )
                        }
                        onDelete={() => setDeleteTarget(expense)}
                        onClone={() => {
                          const cloneUrl = expense.groupId
                            ? `${routes.expenseNew}?clone=${expense.id}&groupId=${expense.groupId}`
                            : `${routes.expenseNew}?clone=${expense.id}`;
                          router.push(cloneUrl);
                        }}
                      />
                    );
                  })}
                </div>
              </div>
            ))}

            {/* Pagination Footer */}
            {totalPages > 1 ? (
              <div className="flex items-center justify-between gap-2 px-4 py-3 border-t border-[#394145]/80 bg-[#2D3437]/40">
                <span className="text-xs text-[#A1A9AD] tabular-nums">
                  Page <strong className="text-[#F3F4F6]">{page}</strong> of{' '}
                  <strong className="text-[#F3F4F6]">{totalPages}</strong>
                </span>
                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    variant="secondary"
                    size="xs"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    <span>Prev</span>
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="xs"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  >
                    <span>Next</span>
                    <ChevronRight className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            ) : null}
          </Card>
        )}
      </div>

      {/* Mobile Filter Sheet */}
      <Sheet
        open={mobileFilterOpen}
        onClose={() => setMobileFilterOpen(false)}
        title="Filter & Sort Expenses"
        subtitle="Refine your expense ledger"
        maxWidth={460}
        footer={
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="md"
              onClick={() => {
                clearAllFilters();
                setMobileFilterOpen(false);
              }}
              className="flex-1"
            >
              Reset
            </Button>
            <Button
              type="button"
              variant="primary"
              size="md"
              onClick={() => setMobileFilterOpen(false)}
              className="flex-1"
            >
              Apply Filters
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#A1A9AD]">
              Sort By
            </label>
            <select
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value);
                setPage(1);
              }}
              className={selectClass}
            >
              <option value="date_desc" className="bg-[#2D3437]">Newest First</option>
              <option value="date_asc" className="bg-[#2D3437]">Oldest First</option>
              <option value="amount_desc" className="bg-[#2D3437]">Amount: High to Low</option>
              <option value="amount_asc" className="bg-[#2D3437]">Amount: Low to High</option>
              <option value="desc_asc" className="bg-[#2D3437]">Title: A to Z</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#A1A9AD]">
              Group
            </label>
            <select
              value={filterGroup}
              onChange={(e) => {
                const nextGroup = e.target.value;
                setFilterGroup(nextGroup);
                setPage(1);
                syncExpensesUrl(
                  { groupId: nextGroup || null, page: 1 },
                  'push',
                );
              }}
              className={selectClass}
            >
              <option value="" className="bg-[#2D3437]">All Groups</option>
              <option value="personal" className="bg-[#2D3437]">Personal (No Group)</option>
              {groups.map((g) => (
                <option key={g.id} value={g.id} className="bg-[#2D3437]">
                  {g.name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#A1A9AD]">
              Category
            </label>
            <select
              value={filterCategory}
              onChange={(e) => {
                const nextCategory = e.target.value;
                setFilterCategory(nextCategory);
                setPage(1);
                syncExpensesUrl(
                  { category: nextCategory || null, page: 1 },
                  'push',
                );
              }}
              className={selectClass}
            >
              <option value="" className="bg-[#2D3437]">All Categories</option>
              {EXPENSE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat} className="bg-[#2D3437]">
                  {formatCategoryName(cat)}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-[#A1A9AD]">
              Date Range
            </span>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { key: 'all', label: 'All Time' },
                  { key: 'today', label: 'Today' },
                  { key: 'week', label: 'Past 7 Days' },
                  { key: 'month', label: 'This Month' },
                ] as const
              ).map((item) => {
                const active = filterDatePreset === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => {
                      setFilterDatePreset(item.key);
                      setPage(1);
                    }}
                    className={cn(
                      'h-9 rounded-xl border text-xs font-medium transition-colors cursor-pointer',
                      active
                        ? 'bg-[#10B981]/14 border-[#10B981]/40 text-[#34D399] font-semibold'
                        : 'bg-[#2D3437] border-[#394145] text-[#A1A9AD]',
                    )}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#A1A9AD]">
              Split Method
            </label>
            <select
              value={filterSplitType}
              onChange={(e) => {
                setFilterSplitType(e.target.value);
                setPage(1);
              }}
              className={selectClass}
            >
              <option value="" className="bg-[#2D3437]">All Split Types</option>
              <option value="EQUAL" className="bg-[#2D3437]">Equal</option>
              <option value="EXACT" className="bg-[#2D3437]">Exact</option>
              <option value="PERCENTAGE" className="bg-[#2D3437]">Percentage</option>
              <option value="SHARES" className="bg-[#2D3437]">Shares</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="space-y-1">
              <label className="block text-xs font-medium text-[#A1A9AD]">
                Min Amount (₹)
              </label>
              <Input
                type="number"
                inputMode="decimal"
                placeholder="0"
                value={minAmount}
                onChange={(e) => {
                  setMinAmount(e.target.value);
                  setPage(1);
                }}
                containerClassName="h-10"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-medium text-[#A1A9AD]">
                Max Amount (₹)
              </label>
              <Input
                type="number"
                inputMode="decimal"
                placeholder="Any"
                value={maxAmount}
                onChange={(e) => {
                  setMaxAmount(e.target.value);
                  setPage(1);
                }}
                containerClassName="h-10"
              />
            </div>
          </div>
        </div>
      </Sheet>

      {/* Export Statement Sheet */}
      <Sheet
        open={exportSheetOpen}
        onClose={() => setExportSheetOpen(false)}
        title="Export Expenses"
        subtitle={`${filteredExpenses.length} visible ${filteredExpenses.length === 1 ? 'record' : 'records'}`}
        maxWidth={420}
      >
        <div className="space-y-2">
          <button
            type="button"
            disabled={filteredExpenses.length === 0 || exporting.csv}
            onClick={handleExportCSV}
            className="w-full flex items-center gap-3 p-3 rounded-xl bg-[#2D3437] hover:bg-[#2D3437] border border-[#394145] text-left transition-colors disabled:opacity-45 cursor-pointer"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#10B981]/14 border border-[#10B981]/30 text-[#34D399] shrink-0">
              {exporting.csv ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <FileSpreadsheet className="h-4 w-4" />
              )}
            </span>
            <div>
              <p className="text-sm font-medium text-[#F3F4F6]">
                {exporting.csv ? 'Exporting CSV...' : 'Export CSV'}
              </p>
              <p className="text-xs text-[#778187]">Excel &amp; spreadsheet (.csv)</p>
            </div>
          </button>

          <button
            type="button"
            disabled={filteredExpenses.length === 0 || exporting.json}
            onClick={handleExportJSON}
            className="w-full flex items-center gap-3 p-3 rounded-xl bg-[#2D3437] hover:bg-[#2D3437] border border-[#394145] text-left transition-colors disabled:opacity-45 cursor-pointer"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#818CF8]/14 border border-[#818CF8]/30 text-[#818CF8] shrink-0">
              {exporting.json ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Code2 className="h-4 w-4" />
              )}
            </span>
            <div>
              <p className="text-sm font-medium text-[#F3F4F6]">
                {exporting.json ? 'Exporting JSON...' : 'Export JSON'}
              </p>
              <p className="text-xs text-[#778187]">Structured ledger data (.json)</p>
            </div>
          </button>

          <button
            type="button"
            disabled={filteredExpenses.length === 0 || exporting.txt}
            onClick={handleExportTXT}
            className="w-full flex items-center gap-3 p-3 rounded-xl bg-[#2D3437] hover:bg-[#2D3437] border border-[#394145] text-left transition-colors disabled:opacity-45 cursor-pointer"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FBBF24]/14 border border-[#FBBF24]/30 text-[#FBBF24] shrink-0">
              {exporting.txt ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <FileText className="h-4 w-4" />
              )}
            </span>
            <div>
              <p className="text-sm font-medium text-[#F3F4F6]">
                {exporting.txt ? 'Exporting TXT...' : 'Plain Text Summary'}
              </p>
              <p className="text-xs text-[#778187]">Readable statement (.txt)</p>
            </div>
          </button>

          <button
            type="button"
            disabled={exporting.pdf}
            onClick={() => void handleExportPDF()}
            className="w-full flex items-center gap-3 p-3 rounded-xl bg-[#2D3437] hover:bg-[#2D3437] border border-[#394145] text-left transition-colors disabled:opacity-45 cursor-pointer"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/[0.06] border border-[#394145] text-[#F3F4F6] shrink-0">
              {exporting.pdf ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <FileDown className="h-4 w-4" />
              )}
            </span>
            <div>
              <p className="text-sm font-medium text-[#F3F4F6]">
                {exporting.pdf ? 'Generating PDF...' : 'Export PDF'}
              </p>
              <p className="text-xs text-[#778187]">Server-rendered A4 statement (.pdf)</p>
            </div>
          </button>
        </div>
      </Sheet>

      {/* Delete Confirmation Sheet */}
      <Sheet
        open={Boolean(deleteTarget)}
        onClose={() => !deleting && setDeleteTarget(null)}
        title="Delete Expense?"
        subtitle="Balances for all participants will be recalculated"
        maxWidth={420}
        footer={
          <div className="flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={deleting}
              onClick={() => setDeleteTarget(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              loading={deleting}
              onClick={() => void handleConfirmDelete()}
            >
              {deleting ? 'Deleting...' : 'Delete Expense'}
            </Button>
          </div>
        }
      >
        {deleteTarget ? (
          <p className="text-sm text-[#A1A9AD] leading-relaxed">
            Are you sure you want to delete{' '}
            <strong className="text-[#F3F4F6]">
              &ldquo;{deleteTarget.description}&rdquo;
            </strong>{' '}
            (
            <span className="font-semibold text-[#F3F4F6] tabular-nums">
              {formatExpenseMoney(
                deleteTarget.amount,
                deleteTarget.currency || deleteTarget.group?.currency || 'INR',
              )}
            </span>
            )? This action cannot be undone.
          </p>
        ) : null}
      </Sheet>

      <AddExpenseSheet
        open={addSheetOpen}
        onClose={() => setAddSheetOpen(false)}
        initialGroupId={filterGroup && filterGroup !== 'personal' ? filterGroup : undefined}
      />
    </AppLayout>
  );
}

export default function ExpensesPage() {
  return (
    <Suspense
      fallback={
        <AppLayout>
          <div className="space-y-4">
            <PageHeaderSkeleton />
            <ListRowsSkeleton rows={6} />
          </div>
        </AppLayout>
      }
    >
      <ExpensesContent />
    </Suspense>
  );
}
