'use client';

import React, { Suspense, useState, useMemo, useCallback, useEffect, useRef } from 'react';
import { useSearchParams } from 'next/navigation';
import { keepPreviousData, useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { motion, useReducedMotion } from 'motion/react';
import {
  ArrowLeftRight,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileText,
  GitMerge,
  Handshake,
  ListFilter,
  Loader2,
  MessageCircle,
  Plus,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import AppLayout from '@/components/layout/AppLayout';
import { PageHeader, HeaderActionButton } from '@/components/ui/PageHeader';
import { StatStrip } from '@/components/ui/StatStrip';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { ListRow } from '@/components/ui/ListRow';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import {
  PageHeaderSkeleton,
  StatStripSkeleton,
  ListRowsSkeleton,
  Skeleton,
} from '@/components/ui/Skeletons';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import Sheet from '@/components/ui/Sheet';
import UserAvatar from '@/components/common/UserAvatar';
import UpiPaymentModal from '@/components/settlement/UpiPaymentModal';
import { showToast } from '@/components/feedback/Toast';
import { haptic } from '@/components/feedback/haptic';
import { useAuth } from '@/providers/AuthProvider';
import { dispatchWizardAction } from '@/providers/OnboardingProvider';
import { invalidateAppQueries } from '@/providers/QueryProvider';
import { exportApi, settlementApi } from '@/lib/api';
import { useDataRefresh, triggerDataRefresh, type DataRefreshDetail } from '@/lib/events';
import { extractBlobErrorMessage, saveBlobFromResponse } from '@/lib/exportLedger';
import { createIdempotencyKey, idempotencyConfig } from '@/lib/optimistic';
import { toastWithUndo } from '@/lib/toast';
import {
  loadPageFilters,
  readUrlEnumParam,
  readUrlIntParam,
  savePageFilters,
  updateUrlParams,
} from '@/lib/useUrlState';
import { cn, formatINR, shortName } from '@/lib/utils';

interface SettlementParty {
  id: string;
  name: string;
  avatarUrl?: string | null;
}

interface SimplifiedDebt {
  from: SettlementParty;
  to: SettlementParty;
  amount: number;
  groupId?: string;
  groupName?: string;
}

interface SimplifiedBalancesData {
  simplifiedDebts: SimplifiedDebt[];
  currentUserBalance: number;
  savingsCount: number;
  computedAt?: string;
}

interface SettlementRecord {
  id: string;
  groupId?: string | null;
  payerId: string;
  payeeId: string;
  amount: number | string;
  currency?: string;
  status: 'PENDING' | 'CONFIRMED' | 'REJECTED';
  notes?: string | null;
  settledAt?: string | null;
  createdAt: string;
  payer?: SettlementParty | null;
  payee?: SettlementParty | null;
  group?: { id: string; name: string } | null;
}

interface SettlementListPayload {
  items: SettlementRecord[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

type StatusTab = 'ALL' | 'PENDING' | 'CONFIRMED';
type DebtFilter = 'me' | 'all';

interface UpiModalState {
  open: boolean;
  payeeName: string;
  payeeId?: string;
  payeeUpiId?: string;
  amount: number;
  groupId?: string;
  groupName?: string;
  settlementId?: string;
  isLastDebt?: boolean;
}

type DestructiveActionState = {
  kind: 'reject' | 'cancel';
  settlement: SettlementRecord;
} | null;

const round2 = (value: number): number => Math.round(value * 100) / 100;
let tempSettlementSeq = 0;
const nextTempSettlementId = (prefix = 'temp-settle'): string => {
  tempSettlementSeq += 1;
  return `${prefix}-${tempSettlementSeq}`;
};

function isCurrentUserParty(
  party: { id?: string; name?: string } | null | undefined,
  profileId?: string,
  supabaseId?: string,
  myName?: string,
): boolean {
  if (!party) return false;
  if (profileId && party.id) {
    return party.id === profileId || (Boolean(supabaseId) && party.id === supabaseId);
  }
  if (supabaseId && party.id === supabaseId) return true;
  const partyName = party.name?.trim().toLowerCase();
  if (partyName === 'you') return true;
  if (myName && partyName === myName.trim().toLowerCase()) return true;
  return false;
}

const DEBT_FILTER_OPTIONS = [
  { value: 'me' as const, label: 'Your Debts', shortLabel: 'Mine', icon: <ArrowLeftRight className="h-3.5 w-3.5" /> },
  { value: 'all' as const, label: 'All', icon: <Users className="h-3.5 w-3.5" /> },
];

const STATUS_TAB_OPTIONS = [
  { value: 'ALL' as const, label: 'All', icon: <ListFilter className="h-3.5 w-3.5" /> },
  { value: 'PENDING' as const, label: 'Pending', icon: <Clock className="h-3.5 w-3.5" /> },
  { value: 'CONFIRMED' as const, label: 'Confirmed', icon: <CheckCircle2 className="h-3.5 w-3.5" /> },
];

const DEBT_FILTER_VALUES: readonly DebtFilter[] = ['me', 'all'];
const STATUS_TAB_VALUES: readonly StatusTab[] = ['ALL', 'PENDING', 'CONFIRMED'];
const SETTLEMENTS_URL_DEFAULTS = {
  filter: 'me',
  status: 'ALL',
  page: '1',
};

function readSettlementsUrlState(params: { get: (key: string) => string | null }) {
  const tab = params.get('tab');
  const defaultStatus: StatusTab =
    tab === 'incoming' ? 'PENDING' : tab === 'history' ? 'CONFIRMED' : 'ALL';
  return {
    filter: readUrlEnumParam(params, 'filter', DEBT_FILTER_VALUES, 'me'),
    status: readUrlEnumParam(params, 'status', STATUS_TAB_VALUES, defaultStatus),
    page: readUrlIntParam(params, 'page', 1, 1, 10000),
  };
}

function hasExplicitSettlementsParams(params: { get: (key: string) => string | null }): boolean {
  return Boolean(
    params.get('filter') ||
      params.get('status') ||
      params.get('page') ||
      params.get('tab'),
  );
}

interface SavedSettlementsFilters {
  filter?: DebtFilter;
  status?: StatusTab;
}

function SettlementsContent() {
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { user, profile, loading: authLoading } = useAuth();

  const highlightId = searchParams.get('highlight');
  const [activeHighlightId, setActiveHighlightId] = useState<string | null>(highlightId);
  const initialUrl = readSettlementsUrlState(searchParams);
  const [debtFilter, setDebtFilter] = useState<DebtFilter>(initialUrl.filter);

  useEffect(() => {
    if (!highlightId) return;
    setActiveHighlightId(highlightId);
    const t1 = setTimeout(() => {
      document.getElementById(`settlement-${highlightId}`)?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    }, 180);
    const t2 = setTimeout(() => setActiveHighlightId(null), 4500);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [highlightId]);
  const [statusTab, setStatusTab] = useState<StatusTab>(initialUrl.status);
  const [page, setPage] = useState(initialUrl.page);
  const [exportingPdf, setExportingPdf] = useState(false);
  const exportingPdfRef = useRef(false);
  const [exportingReceiptId, setExportingReceiptId] = useState<string | null>(null);
  const exportingReceiptRef = useRef<string | null>(null);

  // Synchronous mutex + idempotency key map preventing double / reverse settlement submissions
  const inFlightRef = useRef<Set<string>>(new Set());
  const inFlightIdemKeysRef = useRef<Map<string, string>>(new Map());
  const [inFlightKeys, setInFlightKeys] = useState<Set<string>>(() => new Set());
  const restoredFiltersForRef = useRef<string | null>(null);

  const lockAction = useCallback((lockKey: string, prefix: string): string | null => {
    if (inFlightRef.current.has(lockKey)) {
      return null;
    }
    const existingKey = inFlightIdemKeysRef.current.get(lockKey);
    const idempotencyKey = existingKey || createIdempotencyKey(prefix);
    inFlightIdemKeysRef.current.set(lockKey, idempotencyKey);
    inFlightRef.current.add(lockKey);
    setInFlightKeys((prev) => {
      const next = new Set(prev);
      next.add(lockKey);
      return next;
    });
    return idempotencyKey;
  }, []);

  const releaseAction = useCallback((lockKey: string, clearIdemKey = true) => {
    inFlightRef.current.delete(lockKey);
    if (clearIdemKey) {
      inFlightIdemKeysRef.current.delete(lockKey);
    }
    setInFlightKeys((prev) => {
      if (!prev.has(lockKey)) return prev;
      const next = new Set(prev);
      next.delete(lockKey);
      return next;
    });
  }, []);

  const applyUrlState = useCallback((params: { get: (key: string) => string | null }) => {
    if (!hasExplicitSettlementsParams(params)) return;
    const next = readSettlementsUrlState(params);
    setDebtFilter(next.filter);
    setStatusTab(next.status);
    setPage(next.page);
  }, []);

  useEffect(() => {
    applyUrlState(searchParams);
  }, [searchParams, applyUrlState]);

  useEffect(() => {
    const onPopState = () => {
      const params = new URLSearchParams(window.location.search);
      const next = readSettlementsUrlState(params);
      setDebtFilter(next.filter);
      setStatusTab(next.status);
      setPage(next.page);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);
  const [confirmAction, setConfirmAction] = useState<DestructiveActionState>(null);
  const [upiModal, setUpiModal] = useState<UpiModalState>({
    open: false,
    payeeName: '',
    amount: 0,
  });
  const [recordSheetOpen, setRecordSheetOpen] = useState(false);
  const [recordDirection, setRecordDirection] = useState<'received' | 'paid'>('received');
  const [recordPartyId, setRecordPartyId] = useState('');
  const [recordPartyName, setRecordPartyName] = useState('');
  const [recordGroupId, setRecordGroupId] = useState<string | undefined>(undefined);
  const [recordAmount, setRecordAmount] = useState('');
  const [recordNotes, setRecordNotes] = useState('');
  const [showDust, setShowDust] = useState(false);
  const [writeOffDebt, setWriteOffDebt] = useState<SimplifiedDebt | null>(null);
  const [rowError, setRowError] = useState<{
    key: string;
    message: string;
    retry: () => void;
  } | null>(null);
  const [shakeKey, setShakeKey] = useState<string | null>(null);
  const [shakeNonce, setShakeNonce] = useState(0);
  const shouldReduceMotion = useReducedMotion();

  const triggerRowError = (key: string, message: string, retry: () => void) => {
    setRowError({ key, message, retry });
    setShakeKey(key);
    setShakeNonce((n) => n + 1);
  };

  const profileId = profile?.id;
  const supabaseId = user?.id;
  const filterUserKey = profileId ?? supabaseId ?? null;
  const myDisplayName =
    profile?.name ||
    (user?.user_metadata as Record<string, string> | undefined)?.name;

  // Restore saved filters once per user when URL has no explicit query params
  useEffect(() => {
    if (!filterUserKey || restoredFiltersForRef.current === filterUserKey) return;
    restoredFiltersForRef.current = filterUserKey;
    if (hasExplicitSettlementsParams(searchParams)) return;
    const saved = loadPageFilters<SavedSettlementsFilters>('settlements', filterUserKey);
    if (!saved) return;
    if (saved.filter && DEBT_FILTER_VALUES.includes(saved.filter)) {
      setDebtFilter(saved.filter);
    }
    if (saved.status && STATUS_TAB_VALUES.includes(saved.status)) {
      setStatusTab(saved.status);
    }
  }, [filterUserKey, searchParams]);

  const persistSettlementFilters = useCallback(
    (next: { filter?: DebtFilter; status?: StatusTab }) => {
      if (!filterUserKey) return;
      savePageFilters('settlements', filterUserKey, {
        filter: next.filter ?? debtFilter,
        status: next.status ?? statusTab,
      });
    },
    [filterUserKey, debtFilter, statusTab],
  );

  const simplifiedQuery = useQuery<SimplifiedBalancesData>({
    queryKey: ['settlements', 'simplified', profileId],
    enabled: Boolean(profileId),
    staleTime: 30_000,
    queryFn: async () => {
      const res = await settlementApi.getSimplified();
      return (
        res.data?.data ?? {
          simplifiedDebts: [],
          currentUserBalance: 0,
          savingsCount: 0,
        }
      );
    },
  });

  const settlementsQuery = useQuery<SettlementListPayload>({
    queryKey: ['settlements', 'list', profileId, statusTab, page],
    enabled: Boolean(profileId),
    staleTime: 30_000,
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const params: Record<string, string | number> = { page, limit: 50 };
      if (statusTab !== 'ALL') {
        params.status = statusTab;
      }
      const res = await settlementApi.list(params);
      const items = Array.isArray(res.data?.data) ? res.data.data : [];
      const pagination = res.data?.pagination ?? {
        page,
        limit: 50,
        total: items.length,
        totalPages: 1,
      };
      return { items, pagination };
    },
  });

  // Refresh settlements automatically on local or Socket.io events
  const handleDataRefresh = useCallback(
    (detail?: DataRefreshDetail) => {
      if (
        !detail?.type ||
        detail.type === 'settlement' ||
        detail.type === 'expense' ||
        detail.type === 'group'
      ) {
        void queryClient.invalidateQueries({ queryKey: ['settlements'] });
      }
    },
    [queryClient],
  );
  useDataRefresh(handleDataRefresh);

  const confirmMutation = useMutation({
    mutationFn: (vars: { id: string; idempotencyKey: string; lockKey: string }) =>
      settlementApi.confirm(vars.id, idempotencyConfig(vars.idempotencyKey)),
    onMutate: async ({ id }) => {
      setRowError((prev) => (prev?.key === id ? null : prev));
      await queryClient.cancelQueries({ queryKey: ['settlements', 'list', profileId] });
      await queryClient.cancelQueries({ queryKey: ['settlements', 'simplified', profileId] });

      const previousList = queryClient.getQueriesData<SettlementListPayload>({
        queryKey: ['settlements', 'list', profileId],
      });
      const previousSimplified = queryClient.getQueryData<SimplifiedBalancesData>([
        'settlements',
        'simplified',
        profileId,
      ]);

      let targetRecord: SettlementRecord | undefined;
      for (const [, listData] of previousList) {
        const hit = listData?.items?.find((item) => item.id === id);
        if (hit) {
          targetRecord = hit;
          break;
        }
      }

      queryClient.setQueriesData<SettlementListPayload>(
        { queryKey: ['settlements', 'list', profileId] },
        (old) => {
          if (!old) return old;
          return {
            ...old,
            items: old.items
              .map((item) =>
                item.id === id
                  ? {
                      ...item,
                      status: 'CONFIRMED' as const,
                      settledAt: new Date().toISOString(),
                    }
                  : item,
              )
              .filter((item) => (statusTab === 'PENDING' ? item.status === 'PENDING' : true)),
          };
        },
      );

      if (targetRecord && previousSimplified?.simplifiedDebts) {
        const paidAmt = Number(targetRecord.amount || 0);
        queryClient.setQueryData<SimplifiedBalancesData>(
          ['settlements', 'simplified', profileId],
          (old) => {
            if (!old) return old;
            const nextDebts = old.simplifiedDebts
              .map((d) => {
                const sameParties =
                  d.from.id === targetRecord!.payerId && d.to.id === targetRecord!.payeeId;
                const sameGroup =
                  !targetRecord!.groupId || !d.groupId || d.groupId === targetRecord!.groupId;
                if (!sameParties || !sameGroup) return d;
                const rem = round2(Number(d.amount || 0) - paidAmt);
                return rem > 0.01 ? { ...d, amount: rem } : null;
              })
              .filter((d): d is SimplifiedDebt => d !== null);
            return { ...old, simplifiedDebts: nextDebts };
          },
        );
      }

      return { previousList, previousSimplified };
    },
    onError: (error: any, vars, context) => {
      if (context?.previousList) {
        context.previousList.forEach(([key, data]) => {
          queryClient.setQueryData(key, data);
        });
      }
      if (context?.previousSimplified !== undefined) {
        queryClient.setQueryData(['settlements', 'simplified', profileId], context.previousSimplified);
      }
      const msg = error?.response?.data?.error || 'Could not confirm settlement.';
      haptic('error');
      triggerRowError(vars.id, msg, () => {
        const key = lockAction(vars.lockKey, 'settle-confirm');
        if (!key) return;
        confirmMutation.mutate({ ...vars, idempotencyKey: key });
      });
      toast.error(msg, {
        duration: 6000,
        action: {
          label: 'Retry',
          onClick: () => {
            const key = lockAction(vars.lockKey, 'settle-confirm');
            if (!key) return;
            confirmMutation.mutate({ ...vars, idempotencyKey: key });
          },
        },
      });
    },
    onSuccess: (_res, vars) => {
      inFlightIdemKeysRef.current.delete(vars.lockKey);
      triggerDataRefresh({ type: 'settlement' });
      void invalidateAppQueries();
      showToast('Settlement confirmed and balance updated.', 'success');
    },
    onSettled: (_data, error, vars) => {
      releaseAction(vars.lockKey, !error);
    },
  });

  const rejectMutation = useMutation({
    mutationFn: (vars: { id: string; idempotencyKey: string; lockKey: string }) =>
      settlementApi.reject(vars.id, idempotencyConfig(vars.idempotencyKey)),
    onMutate: async ({ id }) => {
      setRowError((prev) => (prev?.key === id ? null : prev));
      await queryClient.cancelQueries({ queryKey: ['settlements', 'list', profileId] });
      const previousList = queryClient.getQueriesData<SettlementListPayload>({
        queryKey: ['settlements', 'list', profileId],
      });
      queryClient.setQueriesData<SettlementListPayload>(
        { queryKey: ['settlements', 'list', profileId] },
        (old) => {
          if (!old) return old;
          return {
            ...old,
            items: old.items
              .map((item) =>
                item.id === id ? { ...item, status: 'REJECTED' as const } : item,
              )
              .filter((item) => (statusTab === 'PENDING' ? item.status === 'PENDING' : true)),
          };
        },
      );
      setConfirmAction(null);
      return { previousList };
    },
    onError: (error: any, vars, context) => {
      if (context?.previousList) {
        context.previousList.forEach(([key, data]) => {
          queryClient.setQueryData(key, data);
        });
      }
      const msg = error?.response?.data?.error || 'Could not reject settlement.';
      haptic('error');
      triggerRowError(vars.id, msg, () => {
        const key = lockAction(vars.lockKey, 'settle-reject');
        if (!key) return;
        rejectMutation.mutate({ ...vars, idempotencyKey: key });
      });
      toast.error(msg, {
        duration: 6000,
        action: {
          label: 'Retry',
          onClick: () => {
            const key = lockAction(vars.lockKey, 'settle-reject');
            if (!key) return;
            rejectMutation.mutate({ ...vars, idempotencyKey: key });
          },
        },
      });
    },
    onSuccess: (_res, vars) => {
      inFlightIdemKeysRef.current.delete(vars.lockKey);
      triggerDataRefresh({ type: 'settlement' });
      void invalidateAppQueries();
      showToast('Settlement request rejected.', 'success');
    },
    onSettled: (_data, error, vars) => {
      releaseAction(vars.lockKey, !error);
    },
  });

  const cancelMutation = useMutation({
    mutationFn: (vars: { id: string; idempotencyKey: string; lockKey: string }) =>
      settlementApi.cancel(vars.id, idempotencyConfig(vars.idempotencyKey)),
    onMutate: async ({ id }) => {
      setRowError((prev) => (prev?.key === id ? null : prev));
      await queryClient.cancelQueries({ queryKey: ['settlements', 'list', profileId] });
      const previousList = queryClient.getQueriesData<SettlementListPayload>({
        queryKey: ['settlements', 'list', profileId],
      });
      queryClient.setQueriesData<SettlementListPayload>(
        { queryKey: ['settlements', 'list', profileId] },
        (old) => {
          if (!old) return old;
          return {
            ...old,
            items: old.items.filter((item) => item.id !== id),
          };
        },
      );
      setConfirmAction(null);
      return { previousList };
    },
    onError: (error: any, vars, context) => {
      if (context?.previousList) {
        context.previousList.forEach(([key, data]) => {
          queryClient.setQueryData(key, data);
        });
      }
      const msg = error?.response?.data?.error || 'Could not cancel settlement.';
      haptic('error');
      triggerRowError(vars.id, msg, () => {
        const key = lockAction(vars.lockKey, 'settle-cancel');
        if (!key) return;
        cancelMutation.mutate({ ...vars, idempotencyKey: key });
      });
      toast.error(msg, {
        duration: 6000,
        action: {
          label: 'Retry',
          onClick: () => {
            const key = lockAction(vars.lockKey, 'settle-cancel');
            if (!key) return;
            cancelMutation.mutate({ ...vars, idempotencyKey: key });
          },
        },
      });
    },
    onSuccess: (_res, vars) => {
      inFlightIdemKeysRef.current.delete(vars.lockKey);
      triggerDataRefresh({ type: 'settlement' });
      void invalidateAppQueries();
      showToast('Pending settlement cancelled.', 'success');
    },
    onSettled: (_data, error, vars) => {
      releaseAction(vars.lockKey, !error);
    },
  });

  const recordSettlementMutation = useMutation({
    mutationFn: (payload: {
      payerId?: string;
      payeeId: string;
      amount: number;
      groupId?: string;
      notes?: string;
      direction: 'received' | 'paid';
      counterpartyName: string;
      tempId: string;
      idempotencyKey: string;
      lockKey: string;
      rowKey?: string;
    }) =>
      settlementApi.create(
        {
          ...(payload.payerId ? { payerId: payload.payerId } : {}),
          payeeId: payload.payeeId,
          amount: payload.amount,
          ...(payload.groupId ? { groupId: payload.groupId } : {}),
          currency: profile?.defaultCurrency || 'INR',
          notes: payload.notes,
        },
        idempotencyConfig(payload.idempotencyKey),
      ),
    onMutate: async (vars) => {
      setRowError((prev) =>
        prev?.key === (vars.rowKey || `${vars.payerId || ''}-${vars.payeeId}`) ? null : prev,
      );
      setWriteOffDebt(null);
      haptic('light');
      await queryClient.cancelQueries({ queryKey: ['settlements'] });

      const previousList = queryClient.getQueriesData<SettlementListPayload>({
        queryKey: ['settlements', 'list', profileId],
      });
      const previousSimplified = queryClient.getQueryData<SimplifiedBalancesData>([
        'settlements',
        'simplified',
        profileId,
      ]);

      const optimisticRecord: SettlementRecord = {
        id: vars.tempId,
        groupId: vars.groupId ?? null,
        payerId: vars.direction === 'received' ? (vars.payerId || '') : (profileId || ''),
        payeeId: vars.payeeId,
        amount: vars.amount,
        currency: profile?.defaultCurrency || 'INR',
        status: vars.direction === 'received' ? 'CONFIRMED' : 'PENDING',
        notes: vars.notes ?? null,
        settledAt: vars.direction === 'received' ? new Date().toISOString() : null,
        createdAt: new Date().toISOString(),
        payer: {
          id: vars.direction === 'received' ? (vars.payerId || '') : (profileId || ''),
          name: vars.direction === 'received' ? vars.counterpartyName : (profile?.name || 'You'),
        },
        payee: {
          id: vars.payeeId,
          name: vars.direction === 'received' ? (profile?.name || 'You') : vars.counterpartyName,
        },
      };

      queryClient.setQueriesData<SettlementListPayload>(
        { queryKey: ['settlements', 'list', profileId] },
        (old) => {
          if (!old) return old;
          return {
            ...old,
            items: [optimisticRecord, ...old.items],
            pagination: {
              ...old.pagination,
              total: old.pagination.total + 1,
            },
          };
        },
      );

      queryClient.setQueryData<SimplifiedBalancesData>(
        ['settlements', 'simplified', profileId],
        (old) => {
          if (!old) return old;
          const nextDebts = old.simplifiedDebts
            .map((d) => {
              const matches =
                vars.direction === 'received'
                  ? d.from.id === vars.payerId && d.to.id === vars.payeeId
                  : d.to.id === vars.payeeId &&
                    isCurrentUserParty(d.from, profileId, supabaseId, myDisplayName);
              if (!matches) return d;
              const rem = round2(d.amount - vars.amount);
              return rem > 0.01 ? { ...d, amount: rem } : null;
            })
            .filter(Boolean) as SimplifiedDebt[];

          return {
            ...old,
            simplifiedDebts: nextDebts,
          };
        },
      );

      setRecordSheetOpen(false);
      setRecordAmount('');
      setRecordNotes('');
      return { previousList, previousSimplified };
    },
    onSuccess: (res, vars) => {
      const created = res?.data?.data as SettlementRecord | undefined;
      if (created?.id) {
        queryClient.setQueriesData<SettlementListPayload>(
          { queryKey: ['settlements', 'list', profileId] },
          (old) => {
            if (!old) return old;
            return {
              ...old,
              items: old.items.map((it) => (it.id === vars.tempId ? created : it)),
            };
          },
        );
      }
      inFlightIdemKeysRef.current.delete(vars.lockKey);
      dispatchWizardAction('settle_explore');
      triggerDataRefresh({ type: 'settlement' });
      void invalidateAppQueries();
      const label =
        vars.direction === 'received'
          ? `Marked ${formatINR(vars.amount)} received from ${shortName(vars.counterpartyName)}`
          : `Recorded ${formatINR(vars.amount)} payment to ${shortName(vars.counterpartyName)}`;
      const canUndo = Boolean(
        created?.id && created.status === 'PENDING' && created.payerId === profileId,
      );
      if (canUndo && created?.id) {
        toastWithUndo(
          label,
          () => {
            const cancelLock = `cancel:${created.id}`;
            const key = lockAction(cancelLock, 'settle-cancel');
            if (!key) return;
            cancelMutation.mutate({
              id: created.id,
              idempotencyKey: key,
              lockKey: cancelLock,
            });
          },
          { durationMs: 5000 },
        );
      } else {
        showToast(label, 'success');
      }
    },
    onError: (err: unknown, vars, context) => {
      if (context?.previousList) {
        for (const [key, data] of context.previousList) {
          queryClient.setQueryData(key, data);
        }
      }
      if (context?.previousSimplified) {
        queryClient.setQueryData(
          ['settlements', 'simplified', profileId],
          context.previousSimplified,
        );
      }
      haptic('error');
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        'Could not record settlement — reverted.';
      const targetKey = vars.rowKey || 'record-banner';
      triggerRowError(targetKey, msg, () => {
        const key = lockAction(vars.lockKey, 'settle');
        if (!key) return;
        recordSettlementMutation.mutate({ ...vars, idempotencyKey: key });
      });
      toast.error(msg, {
        duration: 6000,
        action: {
          label: 'Retry',
          onClick: () => {
            const key = lockAction(vars.lockKey, 'settle');
            if (!key) return;
            recordSettlementMutation.mutate({ ...vars, idempotencyKey: key });
          },
        },
      });
    },
    onSettled: (_data, error, vars) => {
      releaseAction(vars.lockKey, !error);
    },
  });

  // Always confirm receipt in the pre-filled sheet (A6: prevents accidental 1-tap money confirmations)
  const handleQuickMarkReceived = (debt: SimplifiedDebt) => {
    openRecordSheet(debt, 'received');
  };

  const openRecordSheet = (presetDebt?: SimplifiedDebt, dir?: 'received' | 'paid') => {
    if (presetDebt) {
      const isRecv = dir === 'received' || isCurrentUserParty(presetDebt.to, profileId, supabaseId, myDisplayName);
      setRecordDirection(isRecv ? 'received' : 'paid');
      setRecordPartyId(isRecv ? presetDebt.from.id : presetDebt.to.id);
      setRecordPartyName(isRecv ? presetDebt.from.name : presetDebt.to.name);
      setRecordGroupId(presetDebt.groupId);
      setRecordAmount(String(round2(Number(presetDebt.amount))));
    } else {
      const defaultDebt = incomingDebts[0] ?? outgoingDebts[0];
      if (defaultDebt) {
        const isRecv = incomingDebts.length > 0;
        setRecordDirection(isRecv ? 'received' : 'paid');
        setRecordPartyId(isRecv ? defaultDebt.from.id : defaultDebt.to.id);
        setRecordPartyName(isRecv ? defaultDebt.from.name : defaultDebt.to.name);
        setRecordGroupId(defaultDebt.groupId);
        setRecordAmount(String(round2(Number(defaultDebt.amount))));
      } else {
        setRecordDirection('received');
        setRecordPartyId('');
        setRecordPartyName('');
        setRecordGroupId(undefined);
        setRecordAmount('');
      }
    }
    setRecordNotes('');
    setRecordSheetOpen(true);
  };

  const handleSubmitRecordSheet = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number.parseFloat(recordAmount);
    if (!recordPartyId) {
      showToast('Select a person to settle with.', 'error');
      return;
    }
    if (!Number.isFinite(amt) || amt <= 0) {
      showToast('Enter a valid amount greater than ₹0.', 'error');
      return;
    }
    if (!profileId) return;
    const roundedAmt = round2(amt);
    const payerId = recordDirection === 'received' ? recordPartyId : profileId;
    const payeeId = recordDirection === 'received' ? profileId : recordPartyId;
    const lockKey = `${recordDirection}:${payerId}:${payeeId}:${recordGroupId || 'none'}:${roundedAmt}`;
    const idempotencyKey = lockAction(lockKey, 'settle');
    if (!idempotencyKey) return;
    recordSettlementMutation.mutate({
      payerId,
      payeeId,
      amount: roundedAmt,
      groupId: recordGroupId,
      notes: recordNotes.trim() || undefined,
      direction: recordDirection,
      counterpartyName: recordPartyName || 'Member',
      tempId: nextTempSettlementId('temp-settle'),
      idempotencyKey,
      lockKey,
    });
  };

  const allSimplifiedDebts = useMemo(
    () => simplifiedQuery.data?.simplifiedDebts ?? [],
    [simplifiedQuery.data],
  );

  const { userSimplifiedDebts, outgoingDebts, incomingDebts, youOwe, owedToYou } = useMemo(() => {
    const outgoing: SimplifiedDebt[] = [];
    const incoming: SimplifiedDebt[] = [];
    const mine: SimplifiedDebt[] = [];
    let totalOutgoing = 0;
    let totalIncoming = 0;

    for (const debt of allSimplifiedDebts) {
      const paying = isCurrentUserParty(debt.from, profileId, supabaseId, myDisplayName);
      const receiving = isCurrentUserParty(debt.to, profileId, supabaseId, myDisplayName);
      const amt = Number(debt.amount || 0);
      if (paying) {
        outgoing.push(debt);
        totalOutgoing += amt;
      }
      if (receiving) {
        incoming.push(debt);
        totalIncoming += amt;
      }
      if (paying || receiving) mine.push(debt);
    }

    return {
      userSimplifiedDebts: mine,
      outgoingDebts: outgoing,
      incomingDebts: incoming,
      youOwe: round2(totalOutgoing),
      owedToYou: round2(totalIncoming),
    };
  }, [allSimplifiedDebts, profileId, supabaseId, myDisplayName]);

  const activeDebts = debtFilter === 'me' ? userSimplifiedDebts : allSimplifiedDebts;
  const simplifiedNet =
    simplifiedQuery.data?.currentUserBalance !== undefined
      ? round2(simplifiedQuery.data.currentUserBalance)
      : round2(owedToYou - youOwe);
  const savingsCount = simplifiedQuery.data?.savingsCount ?? 0;

  const settlements = useMemo(
    () => settlementsQuery.data?.items ?? [],
    [settlementsQuery.data],
  );
  const totalPages = settlementsQuery.data?.pagination?.totalPages ?? 1;

  // Compute pending incoming/outgoing stats from loaded settlements (or ALL tab cache)
  const pendingMetrics = useMemo(() => {
    const allCached = queryClient.getQueryData<SettlementListPayload>([
      'settlements',
      'list',
      profileId,
      'ALL',
      1,
    ]);
    const source =
      settlements.length > 0 && statusTab !== 'CONFIRMED'
        ? settlements
        : allCached?.items ?? settlements;

    let incomingCount = 0;
    let incomingTotal = 0;
    let outgoingCount = 0;
    let outgoingTotal = 0;

    for (const item of source) {
      if (item.status !== 'PENDING') continue;
      const amt = Number(item.amount) || 0;
      if (profileId && item.payeeId === profileId) {
        incomingCount += 1;
        incomingTotal += amt;
      } else if (profileId && item.payerId === profileId) {
        outgoingCount += 1;
        outgoingTotal += amt;
      }
    }

    return {
      incomingCount,
      incomingTotal: round2(incomingTotal),
      outgoingCount,
      outgoingTotal: round2(outgoingTotal),
    };
  }, [settlements, statusTab, profileId, queryClient]);

  const openPayForDebt = (debt: SimplifiedDebt) => {
    dispatchWizardAction('settle_explore');
    setUpiModal({
      open: true,
      payeeId: debt.to.id,
      payeeName: debt.to.name,
      amount: debt.amount,
      groupId: debt.groupId,
      groupName: debt.groupName,
      isLastDebt: outgoingDebts.length === 1,
    });
  };

  const openPayForPendingSettlement = (s: SettlementRecord) => {
    setUpiModal({
      open: true,
      settlementId: s.id,
      payeeId: s.payeeId,
      payeeName: s.payee?.name || 'Member',
      amount: Number(s.amount),
      groupId: s.groupId ?? undefined,
      groupName: s.group?.name ?? undefined,
      isLastDebt: false,
    });
  };

  const handleWhatsAppRemind = (debt: SimplifiedDebt) => {
    dispatchWizardAction('settle_explore');
    const fromShort = shortName(debt.from.name) || 'friend';
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const shareText = encodeURIComponent(
      `Hi ${fromShort}, friendly reminder to settle ${formatINR(debt.amount)} on Owino: ${origin}/settlements`,
    );
    window.open(`https://wa.me/?text=${shareText}`, '_blank', 'noopener,noreferrer');
  };

  const handleRefreshAll = () => {
    void queryClient.invalidateQueries({ queryKey: ['settlements'] });
  };

  const handleExportPdf = async () => {
    if (exportingPdfRef.current) return;
    exportingPdfRef.current = true;
    setExportingPdf(true);
    try {
      const params: { status?: string } = {};
      if (statusTab !== 'ALL') params.status = statusTab;
      const res = await exportApi.settlementsPdf(params);
      await saveBlobFromResponse(
        res.data,
        `owino_settlements_${new Date().toISOString().slice(0, 10)}.pdf`,
        res.headers?.['content-disposition'],
        'application/pdf',
      );
      showToast('Settlements PDF downloaded.', 'success');
    } catch (err: unknown) {
      const msg = await extractBlobErrorMessage(err, 'Failed to export settlements PDF.');
      showToast(msg, 'error');
    } finally {
      exportingPdfRef.current = false;
      setExportingPdf(false);
    }
  };

  const handleDownloadReceiptPdf = async (settlementId: string) => {
    if (exportingReceiptRef.current === settlementId || settlementId.startsWith('temp-')) return;
    exportingReceiptRef.current = settlementId;
    setExportingReceiptId(settlementId);
    try {
      const res = await exportApi.settlementReceiptPdf(settlementId);
      await saveBlobFromResponse(
        res.data,
        `owino_receipt_${settlementId.slice(0, 8)}.pdf`,
        res.headers?.['content-disposition'],
        'application/pdf',
      );
      showToast('Settlement receipt PDF downloaded.', 'success');
    } catch (err: unknown) {
      const msg = await extractBlobErrorMessage(err, 'Failed to download receipt PDF.');
      showToast(msg, 'error');
    } finally {
      if (exportingReceiptRef.current === settlementId) {
        exportingReceiptRef.current = null;
      }
      setExportingReceiptId((prev) => (prev === settlementId ? null : prev));
    }
  };

  const isBooting = authLoading || (Boolean(user) && !profileId);
  const isInitialLoading =
    isBooting || (simplifiedQuery.isLoading && settlementsQuery.isLoading);
  const isBothErrored = simplifiedQuery.isError && settlementsQuery.isError;
  const isRefreshing = simplifiedQuery.isFetching || settlementsQuery.isFetching;
  const topOutgoingDebt = outgoingDebts[0];
  const isDestructivePending =
    rejectMutation.isPending || cancelMutation.isPending;

  const handleConfirmWriteOff = () => {
    if (!writeOffDebt) return;
    const isRecv = isCurrentUserParty(
      writeOffDebt.to,
      profileId,
      supabaseId,
      myDisplayName,
    );
    const counterparty = isRecv ? writeOffDebt.from : writeOffDebt.to;
    const debtRowKey = `${writeOffDebt.from.id}-${writeOffDebt.to.id}-${writeOffDebt.groupId || 'all'}`;
    const amt = round2(Number(writeOffDebt.amount));
    const lockKey = `writeoff:${writeOffDebt.from.id}:${writeOffDebt.to.id}:${writeOffDebt.groupId || 'none'}:${amt}`;
    const idempotencyKey = lockAction(lockKey, 'settle-writeoff');
    if (!idempotencyKey) return;
    recordSettlementMutation.mutate({
      payerId: writeOffDebt.from.id,
      payeeId: writeOffDebt.to.id,
      amount: amt,
      groupId: writeOffDebt.groupId,
      notes: 'Tiny balance write-off (< ₹1)',
      direction: isRecv ? 'received' : 'paid',
      counterpartyName: counterparty.name || 'Member',
      tempId: nextTempSettlementId('temp-writeoff'),
      idempotencyKey,
      lockKey,
      rowKey: debtRowKey,
    });
  };

  return (
    <AppLayout>
      <div className="space-y-5 sm:space-y-6">
        {/* Page Header */}
        <PageHeader
          title="Settlements"
          subtitle="Clear simplified debts via UPI QR and verify incoming transfers."
          badge={
            pendingMetrics.incomingCount > 0 ? (
              <Badge variant="amber">
                {pendingMetrics.incomingCount} to confirm
              </Badge>
            ) : undefined
          }
          actions={
            <>
              <HeaderActionButton
                icon={FileText}
                label={exportingPdf ? 'Exporting PDF...' : 'Export PDF'}
                variant="secondary"
                hideLabelOnMobile
                loading={exportingPdf}
                onClick={() => void handleExportPdf()}
              />
              <HeaderActionButton
                icon={RefreshCw}
                label="Refresh"
                variant="secondary"
                hideLabelOnMobile
                onClick={handleRefreshAll}
                disabled={isRefreshing}
                className={isRefreshing ? '[&_svg]:animate-spin' : undefined}
              />
              <HeaderActionButton
                icon={Plus}
                label="Record Settlement"
                variant="primary"
                hideLabelOnMobile
                onClick={() => openRecordSheet()}
              />
            </>
          }
        />

        {/* Booting / Initial Skeleton */}
        {isInitialLoading ? (
          <div className="space-y-5">
            <StatStripSkeleton columns={3} />
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6">
              <div className="lg:col-span-8 space-y-5">
                <ListRowsSkeleton rows={3} />
                <ListRowsSkeleton rows={4} />
              </div>
              <div className="lg:col-span-4 space-y-4">
                <div className="rounded-xl bg-[#252B2E] border border-[#394145] p-4 sm:p-5 space-y-3">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-16 w-full" />
                  <Skeleton className="h-9 w-full rounded-xl" />
                </div>
              </div>
            </div>
          </div>
        ) : isBothErrored ? (
          <ErrorState
            title="Unable to load settlements"
            message="We couldn't fetch your simplified balances or settlement history."
            onRetry={handleRefreshAll}
            retrying={isRefreshing}
          />
        ) : (
          <>
            {/* 3-Stat Obsidian Strip */}
            <StatStrip
              columns={3}
              items={[
                {
                  label: 'You Owe',
                  value: formatINR(youOwe),
                  tone: youOwe > 0 ? 'rose' : 'muted',
                  hint:
                    outgoingDebts.length > 0
                      ? `${outgoingDebts.length} ${
                          outgoingDebts.length === 1 ? 'transfer' : 'transfers'
                        } pending`
                      : 'No outgoing dues',
                },
                {
                  label: 'Owed to You',
                  value: formatINR(owedToYou),
                  tone: owedToYou > 0 ? 'emerald' : 'muted',
                  hint:
                    incomingDebts.length > 0
                      ? `${incomingDebts.length} ${
                          incomingDebts.length === 1 ? 'person owes' : 'people owe'
                        } you`
                      : 'No incoming dues',
                },
                {
                  label: 'Simplified Net',
                  value: formatINR(simplifiedNet, { signed: true }),
                  tone:
                    simplifiedNet > 0.01
                      ? 'emerald'
                      : simplifiedNet < -0.01
                      ? 'rose'
                      : 'default',
                  highlight: Math.abs(simplifiedNet) > 0.01,
                  hint:
                    savingsCount > 0
                      ? `${savingsCount} redundant transfers eliminated`
                      : 'Net zero conserved',
                },
              ]}
            />

            {/* Crisp List (Left 8 cols) + Desktop Summary Rail (Right 4 cols) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start">
              {/* Left Main Column */}
              <div className="lg:col-span-8 space-y-5 min-w-0">
                {/* Recommended Simplified Transfers */}
                <Card data-tour="settlements-simplify">
                  <CardHeader className="pb-3 border-b border-white/[0.07]">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="h-9 w-9 rounded-lg bg-[#10B981]/12 border border-[#10B981]/30 text-[#34D399] flex items-center justify-center shrink-0">
                          <Sparkles className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <CardTitle>Recommended Transfers</CardTitle>
                          <CardDescription className="truncate">
                            Across all groups, simplified
                            {savingsCount > 0 ? ` · ${savingsCount} fewer transfers` : ''}
                          </CardDescription>
                        </div>
                      </div>

                      <SegmentedControl
                        size="sm"
                        aria-label="Filter simplified debts"
                        options={DEBT_FILTER_OPTIONS}
                        value={debtFilter}
                        onChange={(next) => {
                          dispatchWizardAction('settle_explore');
                          setDebtFilter(next);
                          persistSettlementFilters({ filter: next });
                          updateUrlParams(
                            { filter: next, tab: null },
                            { mode: 'push', defaults: SETTLEMENTS_URL_DEFAULTS },
                          );
                        }}
                      />
                    </div>
                  </CardHeader>

                  <CardContent className={cn('p-0 transition-opacity duration-150', settlementsQuery.isPlaceholderData && settlementsQuery.isFetching && 'opacity-65')}>
                    {simplifiedQuery.isLoading ? (
                      <div className="divide-y divide-white/[0.07]">
                        {[1, 2, 3].map((idx) => (
                          <div
                            key={idx}
                            className="flex items-center justify-between gap-3 px-4 py-3.5"
                          >
                            <div className="flex items-center gap-3 flex-1 min-w-0">
                              <Skeleton className="h-9 w-9 rounded-full shrink-0" />
                              <div className="space-y-1.5 flex-1">
                                <Skeleton className="h-3.5 w-36 rounded" />
                                <Skeleton className="h-3 w-24 rounded" />
                              </div>
                            </div>
                            <Skeleton className="h-8 w-20 rounded-full shrink-0" />
                          </div>
                        ))}
                      </div>
                    ) : simplifiedQuery.isError ? (
                      <div className="p-4">
                        <ErrorState
                          compact
                          title="Couldn't load simplified transfers"
                          message="Tap retry to recalculate your optimal payout graph."
                          onRetry={() => void simplifiedQuery.refetch()}
                          retrying={simplifiedQuery.isFetching}
                        />
                      </div>
                    ) : activeDebts.length === 0 ? (
                      <div className="p-4">
                        <EmptyState
                          compact
                          tone="emerald"
                          icon={CheckCircle2}
                          title={
                            debtFilter === 'me'
                              ? "You're all settled up"
                              : 'All group balances are clear'
                          }
                          description={
                            debtFilter === 'me'
                              ? 'No active simplified transfers involve you right now.'
                              : 'Zero unsettled transfers across your shared groups.'
                          }
                          actionLabel={
                            debtFilter === 'me' && allSimplifiedDebts.length > 0
                              ? `View all group debts (${allSimplifiedDebts.length})`
                              : undefined
                          }
                          onAction={
                            debtFilter === 'me' && allSimplifiedDebts.length > 0
                                ? () => {
                                    setDebtFilter('all');
                                    persistSettlementFilters({ filter: 'all' });
                                    updateUrlParams(
                                      { filter: 'all', tab: null },
                                      { mode: 'push', defaults: SETTLEMENTS_URL_DEFAULTS },
                                    );
                                  }
                              : undefined
                          }
                        />
                      </div>
                    ) : (
                      <div className="divide-y divide-white/[0.07]">
                        {rowError?.key === 'record-banner' ? (
                          <motion.div
                            key={`record-err-${shakeNonce}`}
                            initial={{ opacity: 0, x: 0 }}
                            animate={
                              shouldReduceMotion
                                ? { opacity: 1 }
                                : { opacity: 1, x: [0, -4, 4, -4, 4, 0] }
                            }
                            transition={{ duration: 0.24 }}
                            role="alert"
                            className="px-4 py-2.5 bg-[#FF7A6B]/10 border-b border-[#FF7A6B]/30 flex items-center justify-between gap-2 text-xs text-[#FF7A6B]"
                          >
                            <span>{rowError.message}</span>
                            <button
                              type="button"
                              onClick={rowError.retry}
                              className="font-semibold underline underline-offset-2 shrink-0 cursor-pointer"
                            >
                              Retry
                            </button>
                          </motion.div>
                        ) : null}
                        {activeDebts
                          .filter((d) => showDust || Number(d.amount) >= 1)
                          .map((debt, idx) => {
                          const isUserPaying = isCurrentUserParty(
                            debt.from,
                            profileId,
                            supabaseId,
                            myDisplayName,
                          );
                          const isUserReceiving = isCurrentUserParty(
                            debt.to,
                            profileId,
                            supabaseId,
                            myDisplayName,
                          );
                          const isDust = Number(debt.amount) < 1;
                          const debtRowKey = `${debt.from.id}-${debt.to.id}-${debt.groupId || 'all'}`;
                          const debtError = rowError?.key === debtRowKey ? rowError : null;
                          const isShaking = shakeKey === debtRowKey && Boolean(debtError);

                          const fromLabel = isUserPaying
                            ? 'You'
                            : shortName(debt.from.name) || 'Member';
                          const toLabel = isUserReceiving
                            ? 'You'
                            : shortName(debt.to.name) || 'Member';
                          const leadParty = isUserPaying ? debt.to : debt.from;

                          return (
                            <motion.div
                              key={`${debtRowKey}-${idx}-${isShaking ? shakeNonce : 0}`}
                              animate={
                                isShaking && !shouldReduceMotion
                                  ? { x: [0, -4, 4, -4, 4, 0] }
                                  : { x: 0 }
                              }
                              transition={{ duration: 0.24 }}
                            >
                            <ListRow
                              accent={
                                isUserPaying
                                  ? 'rose'
                                  : isUserReceiving
                                  ? 'emerald'
                                  : 'default'
                              }
                              leading={
                                <UserAvatar
                                  name={leadParty.name}
                                  avatarUrl={leadParty.avatarUrl}
                                  size="md"
                                  tone={
                                    isUserPaying
                                      ? 'rose'
                                      : isUserReceiving
                                        ? 'emerald'
                                        : 'default'
                                  }
                                />
                              }
                              title={
                                <span className="inline-flex items-center gap-1.5 min-w-0 max-w-full">
                                  <span className="truncate">{fromLabel}</span>
                                  <ArrowRight
                                    className="h-3.5 w-3.5 text-[#778187] shrink-0"
                                    aria-hidden="true"
                                  />
                                  <span className="truncate">{toLabel}</span>
                                </span>
                              }
                              subtitle={
                                isUserPaying
                                  ? `You pay ${toLabel}${
                                      debt.groupName ? ` · ${debt.groupName}` : ''
                                    }`
                                  : isUserReceiving
                                  ? `${fromLabel} owes you${
                                      debt.groupName ? ` · ${debt.groupName}` : ''
                                    }`
                                  : `${fromLabel} owes ${toLabel}`
                              }
                              amount={
                                isUserPaying
                                  ? `-${formatINR(debt.amount)}`
                                  : isUserReceiving
                                  ? `+${formatINR(debt.amount)}`
                                  : formatINR(debt.amount)
                              }
                              amountTone={
                                isUserPaying
                                  ? 'rose'
                                  : isUserReceiving
                                  ? 'emerald'
                                  : 'default'
                              }
                              trailing={
                                isDust && (isUserPaying || isUserReceiving) ? (
                                  <Button
                                    variant="secondary"
                                    size="xs"
                                    onClick={() => setWriteOffDebt(debt)}
                                    aria-label={`Write off ${formatINR(debt.amount)} tiny balance`}
                                    className="h-8 px-2.5 rounded-lg shrink-0"
                                  >
                                    Write off
                                  </Button>
                                ) : isUserPaying ? (
                                  <Button
                                    variant="primary"
                                    size="xs"
                                    onClick={() => openPayForDebt(debt)}
                                    aria-label={`Pay ${toLabel} via UPI QR`}
                                    title={`Pay ${toLabel} via UPI QR`}
                                    className="h-8 w-8 px-0 sm:h-8 sm:w-auto sm:px-3 rounded-lg shrink-0"
                                  >
                                    <QrCode className="h-3.5 w-3.5 shrink-0" />
                                    <span className="hidden sm:inline">Pay</span>
                                  </Button>
                                ) : isUserReceiving ? (
                                  <div className="flex items-center gap-1.5 shrink-0">
                                    <Button
                                      variant="secondary"
                                      size="xs"
                                      onClick={() => handleWhatsAppRemind(debt)}
                                      aria-label={`Remind ${fromLabel} on WhatsApp`}
                                      title={`Remind ${fromLabel} on WhatsApp`}
                                      className="h-8 w-8 px-0 sm:h-8 sm:w-auto sm:px-2.5 rounded-lg shrink-0"
                                    >
                                      <MessageCircle className="h-3.5 w-3.5 shrink-0" />
                                      <span className="hidden sm:inline">Remind</span>
                                    </Button>
                                    <Button
                                      variant="primary"
                                      size="xs"
                                      onClick={() => handleQuickMarkReceived(debt)}
                                      aria-label={`Mark ${formatINR(debt.amount)} received from ${fromLabel}`}
                                      title={`Mark ${formatINR(debt.amount)} received from ${fromLabel}`}
                                      className="h-8 w-8 px-0 sm:h-8 sm:w-auto sm:px-2.5 rounded-lg shrink-0"
                                    >
                                      <Check className="h-3.5 w-3.5 shrink-0" />
                                      <span className="hidden sm:inline">Received</span>
                                    </Button>
                                  </div>
                                ) : undefined
                              }
                            />
                            {debtError ? (
                              <div
                                role="alert"
                                className="px-4 pb-2.5 -mt-1 flex items-center justify-between gap-2 text-xs text-[#F87171]"
                              >
                                <span>{debtError.message}</span>
                                <button
                                  type="button"
                                  onClick={debtError.retry}
                                  className="font-semibold underline underline-offset-2 shrink-0 cursor-pointer"
                                >
                                  Retry
                                </button>
                              </div>
                            ) : null}
                            </motion.div>
                          );
                        })}
                        {activeDebts.some((d) => Number(d.amount) < 1) ? (
                          <button
                            type="button"
                            onClick={() => setShowDust((prev) => !prev)}
                            className="w-full px-4 py-2.5 text-left text-xs font-medium text-[#8A978F] hover:text-[#F3F4F6] hover:bg-white/[0.03] transition-colors flex items-center justify-between cursor-pointer"
                          >
                            <span>
                              Tiny balances (&lt; ₹1):{' '}
                              {activeDebts.filter((d) => Number(d.amount) < 1).length}
                            </span>
                            <span>{showDust ? 'Hide' : 'Show'}</span>
                          </button>
                        ) : null}
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* Settlement History / Logs */}
                <Card>
                  <CardHeader className="pb-3 border-b border-white/[0.07]">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <CardTitle>Settlement History</CardTitle>
                        <CardDescription>
                          Audit log of direct transfers and recipient confirmations
                        </CardDescription>
                      </div>

                      <SegmentedControl
                        size="sm"
                        aria-label="Filter settlement history"
                        options={STATUS_TAB_OPTIONS}
                        value={statusTab}
                        onChange={(next) => {
                          setStatusTab(next);
                          setPage(1);
                          persistSettlementFilters({ status: next });
                          updateUrlParams(
                            { status: next, page: 1, tab: null },
                            { mode: 'push', defaults: SETTLEMENTS_URL_DEFAULTS },
                          );
                        }}
                      />
                    </div>
                  </CardHeader>

                  <CardContent className={cn('p-0 transition-opacity duration-150', settlementsQuery.isPlaceholderData && settlementsQuery.isFetching && 'opacity-65')}>
                    {settlementsQuery.isLoading ? (
                      <div className="divide-y divide-white/[0.07]">
                        {[1, 2, 3, 4].map((idx) => (
                          <div
                            key={idx}
                            className="flex items-center justify-between gap-3 px-4 py-3.5"
                          >
                            <div className="flex items-center gap-3 flex-1 min-w-0">
                              <Skeleton className="h-9 w-9 rounded-full shrink-0" />
                              <div className="space-y-1.5 flex-1">
                                <Skeleton className="h-3.5 w-44 rounded" />
                                <Skeleton className="h-3 w-32 rounded" />
                              </div>
                            </div>
                            <Skeleton className="h-5 w-16 rounded shrink-0" />
                          </div>
                        ))}
                      </div>
                    ) : settlementsQuery.isError ? (
                      <div className="p-4">
                        <ErrorState
                          compact
                          title="Couldn't load settlement logs"
                          message="Tap retry to fetch your latest settlement history."
                          onRetry={() => void settlementsQuery.refetch()}
                          retrying={settlementsQuery.isFetching}
                        />
                      </div>
                    ) : settlements.length === 0 ? (
                      <div className="p-4">
                        <EmptyState
                          compact
                          tone="neutral"
                          icon={Handshake}
                          title={
                            statusTab === 'PENDING'
                              ? 'No pending settlements'
                              : statusTab === 'CONFIRMED'
                              ? 'No confirmed settlements yet'
                              : 'No settlements recorded'
                          }
                          description="Payments you record via UPI QR or direct transfer will appear here."
                        />
                      </div>
                    ) : (
                      <>
                        <div className="divide-y divide-white/[0.07]">
                          {settlements.map((s) => {
                            const isPayee = Boolean(
                              (profileId && s.payeeId === profileId) ||
                                (supabaseId && s.payeeId === supabaseId),
                            );
                            const isPayer = Boolean(
                              (profileId && s.payerId === profileId) ||
                                (supabaseId && s.payerId === supabaseId),
                            );
                            const isConfirmed = s.status === 'CONFIRMED';
                            const isPending = s.status === 'PENDING';
                            const isRejected = s.status === 'REJECTED';
                            const canConfirm = isPayee && isPending;

                            const payerLabel = isPayer
                              ? 'You'
                              : shortName(s.payer?.name) || 'Member';
                            const payeeLabel = isPayee
                              ? 'You'
                              : shortName(s.payee?.name) || 'Member';

                            const numericAmount = Number(s.amount) || 0;
                            const formattedDate = new Date(
                              s.createdAt,
                            ).toLocaleDateString('en-IN', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                            });

                            const subtitleParts = [
                              s.group?.name,
                              formattedDate,
                              s.notes,
                            ].filter(Boolean);

                            const historyError = rowError?.key === s.id ? rowError : null;
                            const historyShaking = shakeKey === s.id && Boolean(historyError);

                            return (
                              <motion.div
                                id={`settlement-${s.id}`}
                                key={`${s.id}-${historyShaking ? shakeNonce : 0}`}
                                className={cn(
                                  activeHighlightId === s.id &&
                                    'bg-[#10B981]/10 ring-1 ring-inset ring-[#10B981]/50',
                                )}
                                animate={
                                  historyShaking && !shouldReduceMotion
                                    ? { x: [0, -4, 4, -4, 4, 0] }
                                    : { x: 0 }
                                }
                                transition={{ duration: 0.24 }}
                              >
                              <ListRow
                                accent={
                                  isConfirmed
                                    ? 'emerald'
                                    : isPending
                                    ? 'amber'
                                    : 'rose'
                                }
                                leading={
                                  <div
                                    className={cn(
                                      'h-9 w-9 rounded-full flex items-center justify-center border',
                                      isConfirmed
                                        ? 'bg-[#10B981]/12 border-[#10B981]/30 text-[#34D399]'
                                        : isPending
                                        ? 'bg-[#FBBF24]/12 border-[#FBBF24]/30 text-[#FBBF24]'
                                        : 'bg-[#FB7185]/12 border-[#FB7185]/30 text-[#FB7185]',
                                    )}
                                  >
                                    {isConfirmed ? (
                                      <Handshake className="h-4 w-4" />
                                    ) : isPending ? (
                                      <Clock className="h-4 w-4" />
                                    ) : (
                                      <XCircle className="h-4 w-4" />
                                    )}
                                  </div>
                                }
                                title={
                                  <span className="inline-flex items-center gap-1.5 min-w-0 max-w-full">
                                    <span className="truncate">{payerLabel}</span>
                                    <ArrowRight
                                      className="h-3.5 w-3.5 text-[#778187] shrink-0"
                                      aria-hidden="true"
                                    />
                                    <span className="truncate">{payeeLabel}</span>
                                    {isConfirmed ? (
                                      <CheckCircle2
                                        className="h-3.5 w-3.5 text-[#34D399] shrink-0"
                                        aria-label="Confirmed settlement"
                                      />
                                    ) : null}
                                  </span>
                                }
                                badges={
                                  isPending ? (
                                    <Badge variant="amber">Pending</Badge>
                                  ) : isRejected ? (
                                    <Badge variant="rose">Rejected</Badge>
                                  ) : undefined
                                }
                                subtitle={subtitleParts.join(' · ')}
                                amount={
                                  isPayer
                                    ? `-${formatINR(numericAmount)}`
                                    : isPayee
                                    ? `+${formatINR(numericAmount)}`
                                    : formatINR(numericAmount)
                                }
                                amountTone={
                                  isRejected
                                    ? 'muted'
                                    : isPayer
                                    ? 'rose'
                                    : isPayee
                                    ? 'emerald'
                                    : 'default'
                                }
                                trailing={
                                    isPending && !s.id.startsWith('temp-') ? (
                                    <div className="flex items-center gap-1.5">
                                      {isPayer && (
                                        <>
                                          <Button
                                            variant="primary"
                                            size="xs"
                                            disabled={inFlightKeys.has(`cancel:${s.id}`)}
                                            onClick={() => openPayForPendingSettlement(s)}
                                            aria-label={`Pay ${payeeLabel} via UPI QR`}
                                            title={`Pay ${payeeLabel} via UPI QR`}
                                            className="h-8 w-8 px-0 sm:h-8 sm:w-auto sm:px-2.5 rounded-lg shrink-0"
                                          >
                                            <QrCode className="h-3.5 w-3.5 shrink-0" />
                                            <span className="hidden sm:inline">Pay</span>
                                          </Button>
                                          <Button
                                            variant="outline"
                                            size="xs"
                                            disabled={inFlightKeys.has(`cancel:${s.id}`)}
                                            loading={inFlightKeys.has(`cancel:${s.id}`)}
                                            onClick={() =>
                                              setConfirmAction({
                                                kind: 'cancel',
                                                settlement: s,
                                              })
                                            }
                                            aria-label="Cancel pending settlement"
                                            title="Cancel pending settlement"
                                            className="h-8 w-8 px-0 rounded-lg text-[#A1A9AD] hover:text-[#FB7185] hover:border-[#FB7185]/40 shrink-0"
                                          >
                                            {!inFlightKeys.has(`cancel:${s.id}`) ? (
                                              <X className="h-3.5 w-3.5" />
                                            ) : null}
                                          </Button>
                                        </>
                                      )}

                                      {canConfirm && (
                                        <>
                                          <Button
                                            variant="emerald-outline"
                                            size="xs"
                                            disabled={
                                              inFlightKeys.has(`confirm:${s.id}`) ||
                                              inFlightKeys.has(`reject:${s.id}`)
                                            }
                                            loading={inFlightKeys.has(`confirm:${s.id}`)}
                                            onClick={() => {
                                              const lockKey = `confirm:${s.id}`;
                                              const idempotencyKey = lockAction(lockKey, 'settle-confirm');
                                              if (!idempotencyKey) return;
                                              confirmMutation.mutate({
                                                id: s.id,
                                                idempotencyKey,
                                                lockKey,
                                              });
                                            }}
                                            aria-label={`Confirm ${formatINR(numericAmount)} from ${payerLabel}`}
                                            title="Confirm settlement"
                                            className="h-8 w-8 px-0 sm:h-8 sm:w-auto sm:px-2.5 rounded-lg shrink-0"
                                          >
                                            {!inFlightKeys.has(`confirm:${s.id}`) ? (
                                              <Check className="h-3.5 w-3.5 shrink-0" />
                                            ) : null}
                                            <span className="hidden sm:inline">
                                              Confirm
                                            </span>
                                          </Button>
                                          <Button
                                            variant="destructive"
                                            size="xs"
                                            disabled={
                                              inFlightKeys.has(`confirm:${s.id}`) ||
                                              inFlightKeys.has(`reject:${s.id}`)
                                            }
                                            loading={inFlightKeys.has(`reject:${s.id}`)}
                                            onClick={() =>
                                              setConfirmAction({
                                                kind: 'reject',
                                                settlement: s,
                                              })
                                            }
                                            aria-label={`Reject settlement from ${payerLabel}`}
                                            title="Reject settlement"
                                            className="h-8 w-8 px-0 rounded-lg shrink-0"
                                          >
                                            {!inFlightKeys.has(`reject:${s.id}`) ? (
                                              <X className="h-3.5 w-3.5" />
                                            ) : null}
                                          </Button>
                                        </>
                                      )}
                                    </div>
                                  ) : isPending && s.id.startsWith('temp-') ? (
                                    <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#A1A9AD] shrink-0">
                                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                      <span className="hidden sm:inline">Saving…</span>
                                    </span>
                                  ) : isConfirmed && !s.id.startsWith('temp-') ? (
                                    <Button
                                      variant="secondary"
                                      size="xs"
                                      disabled={exportingReceiptId === s.id}
                                      onClick={() => void handleDownloadReceiptPdf(s.id)}
                                      aria-label={`Download receipt PDF for settlement with ${isPayer ? payeeLabel : payerLabel}`}
                                      title="Download Receipt PDF"
                                      className="h-8 w-8 px-0 sm:h-8 sm:w-auto sm:px-2.5 rounded-lg shrink-0"
                                    >
                                      {exportingReceiptId === s.id ? (
                                        <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
                                      ) : (
                                        <FileText className="h-3.5 w-3.5 shrink-0" />
                                      )}
                                      <span className="hidden sm:inline">Receipt</span>
                                    </Button>
                                  ) : undefined
                                }
                              />
                              {historyError ? (
                                <div
                                  role="alert"
                                  className="px-4 pb-2.5 -mt-1 flex items-center justify-between gap-2 text-xs text-[#F87171]"
                                >
                                  <span>{historyError.message}</span>
                                  <button
                                    type="button"
                                    onClick={historyError.retry}
                                    className="font-semibold underline underline-offset-2 shrink-0 cursor-pointer"
                                  >
                                    Retry
                                  </button>
                                </div>
                              ) : null}
                              </motion.div>
                            );
                          })}
                        </div>

                        {totalPages > 1 && (
                          <div className="flex items-center justify-between px-4 py-3 border-t border-white/[0.07]">
                            <span className="text-xs text-[#778187] tabular-nums">
                              Page {page} of {totalPages}
                            </span>
                            <div className="flex items-center gap-2">
                              <Button
                                variant="secondary"
                                size="xs"
                                disabled={page <= 1}
                                onClick={() => {
                                  const nextPage = Math.max(1, page - 1);
                                  setPage(nextPage);
                                  updateUrlParams(
                                    { page: nextPage },
                                    { mode: 'replace', defaults: SETTLEMENTS_URL_DEFAULTS },
                                  );
                                }}
                              >
                                <ChevronLeft className="h-3.5 w-3.5" />
                                <span>Prev</span>
                              </Button>
                              <Button
                                variant="secondary"
                                size="xs"
                                disabled={page >= totalPages}
                                onClick={() => {
                                  const nextPage = Math.min(totalPages, page + 1);
                                  setPage(nextPage);
                                  updateUrlParams(
                                    { page: nextPage },
                                    { mode: 'replace', defaults: SETTLEMENTS_URL_DEFAULTS },
                                  );
                                }}
                              >
                                <span>Next</span>
                                <ChevronRight className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          </div>
                        )}
                      </>
                    )}
                  </CardContent>
                </Card>
              </div>

              {/* Right Desktop Summary Rail */}
              <aside className="lg:col-span-4 space-y-4 lg:sticky lg:top-20">
                {/* Payout Summary Card */}
                <Card variant={youOwe === 0 && owedToYou > 0 ? 'emerald' : 'default'}>
                  <CardHeader className="pb-3">
                    <div className="flex items-center justify-between gap-2">
                      <CardTitle>Payout Summary</CardTitle>
                      {pendingMetrics.incomingCount > 0 ? (
                        <Badge variant="amber">
                          {pendingMetrics.incomingCount} awaiting you
                        </Badge>
                      ) : youOwe === 0 && owedToYou === 0 ? (
                        <Badge variant="emerald">Balanced</Badge>
                      ) : null}
                    </div>
                    <CardDescription>
                      Live settlement queue across groups and friends
                    </CardDescription>
                  </CardHeader>

                  <CardContent className="space-y-3">
                    <div className="rounded-xl bg-[#2D3437] border border-[#394145]/80 divide-y divide-white/[0.07]">
                      <div className="flex items-center justify-between px-3.5 py-2.5 text-xs">
                        <span className="text-[#A1A9AD]">Outgoing due</span>
                        <span
                          className={cn(
                            'font-semibold tabular-nums',
                            youOwe > 0 ? 'text-[#FB7185]' : 'text-[#778187]',
                          )}
                        >
                          {formatINR(youOwe)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between px-3.5 py-2.5 text-xs">
                        <span className="text-[#A1A9AD]">Incoming due</span>
                        <span
                          className={cn(
                            'font-semibold tabular-nums',
                            owedToYou > 0 ? 'text-[#34D399]' : 'text-[#778187]',
                          )}
                        >
                          {formatINR(owedToYou)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between px-3.5 py-2.5 text-xs">
                        <span className="text-[#A1A9AD]">Awaiting your confirm</span>
                        <span className="font-semibold text-[#FBBF24] tabular-nums">
                          {pendingMetrics.incomingCount > 0
                            ? `${pendingMetrics.incomingCount} · ${formatINR(
                                pendingMetrics.incomingTotal,
                              )}`
                            : '0'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between px-3.5 py-2.5 text-xs">
                        <span className="text-[#A1A9AD]">Sent &amp; awaiting payee</span>
                        <span className="font-semibold text-[#F3F4F6] tabular-nums">
                          {pendingMetrics.outgoingCount > 0
                            ? `${pendingMetrics.outgoingCount} · ${formatINR(
                                pendingMetrics.outgoingTotal,
                              )}`
                            : '0'}
                        </span>
                      </div>
                    </div>

                    {topOutgoingDebt ? (
                      <Button
                        variant="primary"
                        size="md"
                        className="w-full rounded-full"
                        onClick={() => openPayForDebt(topOutgoingDebt)}
                      >
                        <QrCode className="h-4 w-4 shrink-0" />
                        <span className="truncate">
                          Pay {shortName(topOutgoingDebt.to.name)} ·{' '}
                          {formatINR(topOutgoingDebt.amount)}
                        </span>
                      </Button>
                    ) : (
                      <div className="flex items-center gap-2 rounded-xl bg-[#10B981]/10 border border-[#10B981]/25 px-3 py-2.5 text-xs text-[#34D399]">
                        <CheckCircle2 className="h-4 w-4 shrink-0" />
                        <span>No outgoing UPI payments due right now.</span>
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* Debt Simplification Explanation Card */}
                <Card variant="inset">
                  <CardHeader className="pb-3">
                    <div className="flex items-center justify-between gap-2">
                      <CardTitle className="flex items-center gap-2">
                        <GitMerge className="h-4 w-4 text-[#34D399]" />
                        <span>Debt Simplification</span>
                      </CardTitle>
                      {savingsCount > 0 && (
                        <Badge variant="emerald">{savingsCount} saved</Badge>
                      )}
                    </div>
                    <CardDescription>
                      How Owino minimizes cross-group transfers
                    </CardDescription>
                  </CardHeader>

                  <CardContent className="space-y-3 text-xs text-[#A1A9AD] leading-relaxed">
                    <div className="space-y-2.5">
                      <div className="flex items-start gap-2.5">
                        <span className="h-5 w-5 rounded-full bg-white/[0.06] border border-[#394145] text-[11px] font-semibold text-[#F3F4F6] flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                          1
                        </span>
                        <p>
                          <strong className="text-[#F3F4F6] font-medium">
                            Net ledger first:
                          </strong>{' '}
                          Every expense and confirmed settlement is folded into one net balance per participant.
                        </p>
                      </div>
                      <div className="flex items-start gap-2.5">
                        <span className="h-5 w-5 rounded-full bg-white/[0.06] border border-[#394145] text-[11px] font-semibold text-[#F3F4F6] flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                          2
                        </span>
                        <p>
                          <strong className="text-[#F3F4F6] font-medium">
                            Fewer transfers:
                          </strong>{' '}
                          Largest debtors settle directly with largest creditors, cutting circular transfers.
                        </p>
                      </div>
                      <div className="flex items-start gap-2.5">
                        <span className="h-5 w-5 rounded-full bg-white/[0.06] border border-[#394145] text-[11px] font-semibold text-[#F3F4F6] flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                          3
                        </span>
                        <p>
                          <strong className="text-[#F3F4F6] font-medium">
                            Balanced totals:
                          </strong>{' '}
                          Total owed always equals total due across your simplified balances.
                        </p>
                      </div>
                    </div>

                    <div className="pt-2.5 border-t border-white/[0.07] flex items-center gap-2 text-[11px] text-[#778187]">
                      <ShieldCheck className="h-3.5 w-3.5 text-[#34D399] shrink-0" />
                      <span>Direct peer-to-peer UPI · Zero custody or platform fees</span>
                    </div>
                  </CardContent>
                </Card>
              </aside>
            </div>
          </>
        )}

        {/* Tiny balance (< ₹1) write-off confirmation sheet */}
        <Sheet
          open={Boolean(writeOffDebt)}
          onClose={() => setWriteOffDebt(null)}
          title="Write off tiny balance?"
          subtitle="Clears this sub-₹1 rounding remainder with a 5-second undo."
          maxWidth={420}
        >
          {writeOffDebt ? (() => {
            const isRecv = isCurrentUserParty(
              writeOffDebt.to,
              profileId,
              supabaseId,
              myDisplayName,
            );
            const counterparty = isRecv ? writeOffDebt.from : writeOffDebt.to;
            const writeOffLockKey = `writeoff:${writeOffDebt.from.id}:${writeOffDebt.to.id}:${writeOffDebt.groupId || 'none'}:${round2(Number(writeOffDebt.amount))}`;
            return (
              <div className="space-y-4">
                <div className="p-3.5 rounded-xl bg-[#202427] border border-[#394145] space-y-1.5 text-xs">
                  <div className="flex items-center justify-between text-[#A1A9AD]">
                    <span>{isRecv ? 'From' : 'To'}</span>
                    <span className="font-medium text-[#F3F4F6]">
                      {counterparty.name || 'Member'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[#A1A9AD]">
                    <span>Amount</span>
                    <span className="font-semibold text-[#F3F4F6] tabular-nums">
                      {formatINR(Number(writeOffDebt.amount) || 0)}
                    </span>
                  </div>
                  {writeOffDebt.groupName ? (
                    <div className="flex items-center justify-between text-[#A1A9AD]">
                      <span>Group</span>
                      <span className="font-medium text-[#F3F4F6] truncate max-w-[60%]">
                        {writeOffDebt.groupName}
                      </span>
                    </div>
                  ) : null}
                </div>
                <p className="text-xs text-[#A1A9AD] leading-relaxed">
                  Records a settlement note <span className="text-[#F3F4F6]">&ldquo;Tiny balance write-off (&lt; ₹1)&rdquo;</span> so your balance clears cleanly.
                </p>
                <div className="flex items-center justify-end gap-2 pt-1">
                  <Button
                    type="button"
                    variant="secondary"
                    size="md"
                    onClick={() => setWriteOffDebt(null)}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="button"
                    variant="primary"
                    size="md"
                    disabled={inFlightKeys.has(writeOffLockKey)}
                    loading={inFlightKeys.has(writeOffLockKey)}
                    onClick={handleConfirmWriteOff}
                  >
                    Write off balance
                  </Button>
                </div>
              </div>
            );
          })() : null}
        </Sheet>

        {/* Destructive Reject / Cancel Safeguard Sheet */}
        <Sheet
          open={Boolean(confirmAction)}
          onClose={() => {
            if (!isDestructivePending) setConfirmAction(null);
          }}
          title={
            confirmAction?.kind === 'reject'
              ? 'Reject settlement request?'
              : 'Cancel pending settlement?'
          }
          subtitle={
            confirmAction?.kind === 'reject'
              ? 'Balances will remain open until settled again.'
              : 'This removes the pending payment record.'
          }
          maxWidth={440}
        >
          {confirmAction ? (
            <div className="space-y-4">
              <div className="p-3.5 rounded-xl bg-[#2D3437] border border-[#394145] space-y-1.5">
                <div className="flex items-center justify-between text-xs text-[#A1A9AD]">
                  <span>
                    {confirmAction.kind === 'reject' ? 'From' : 'To'}
                  </span>
                  <span className="font-medium text-[#F3F4F6]">
                    {confirmAction.kind === 'reject'
                      ? shortName(confirmAction.settlement.payer?.name) || 'Member'
                      : shortName(confirmAction.settlement.payee?.name) || 'Member'}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs text-[#A1A9AD]">
                  <span>Amount</span>
                  <span className="font-semibold text-[#F3F4F6] tabular-nums">
                    {formatINR(Number(confirmAction.settlement.amount) || 0)}
                  </span>
                </div>
                {confirmAction.settlement.group?.name && (
                  <div className="flex items-center justify-between text-xs text-[#A1A9AD]">
                    <span>Group</span>
                    <span className="font-medium text-[#F3F4F6] truncate max-w-[60%]">
                      {confirmAction.settlement.group.name}
                    </span>
                  </div>
                )}
              </div>

              <p className="text-xs text-[#A1A9AD] leading-relaxed">
                {confirmAction.kind === 'reject'
                  ? 'Only reject if you did not receive this payment. The sender will be able to initiate a new settlement.'
                  : 'Are you sure you want to withdraw this pending settlement request?'}
              </p>

              <div className="flex items-center justify-end gap-2.5 pt-1">
                <Button
                  variant="secondary"
                  size="md"
                  disabled={isDestructivePending}
                  onClick={() => setConfirmAction(null)}
                >
                  Keep Pending
                </Button>
                <Button
                  variant="destructive"
                  size="md"
                  disabled={
                    isDestructivePending ||
                    inFlightKeys.has(`${confirmAction.kind}:${confirmAction.settlement.id}`)
                  }
                  loading={
                    isDestructivePending ||
                    inFlightKeys.has(`${confirmAction.kind}:${confirmAction.settlement.id}`)
                  }
                  onClick={() => {
                    const lockKey = `${confirmAction.kind}:${confirmAction.settlement.id}`;
                    const prefix =
                      confirmAction.kind === 'reject' ? 'settle-reject' : 'settle-cancel';
                    const idempotencyKey = lockAction(lockKey, prefix);
                    if (!idempotencyKey) return;
                    if (confirmAction.kind === 'reject') {
                      rejectMutation.mutate({
                        id: confirmAction.settlement.id,
                        idempotencyKey,
                        lockKey,
                      });
                    } else {
                      cancelMutation.mutate({
                        id: confirmAction.settlement.id,
                        idempotencyKey,
                        lockKey,
                      });
                    }
                  }}
                >
                  {confirmAction.kind === 'reject'
                    ? 'Reject Settlement'
                    : 'Cancel Settlement'}
                </Button>
              </div>
            </div>
          ) : null}
        </Sheet>

        {/* Quick Record Settlement Sheet */}
        <Sheet
          open={recordSheetOpen}
          onClose={() => setRecordSheetOpen(false)}
          title="Record Settlement"
          subtitle="Log cash or direct UPI payments in one tap"
          maxWidth={460}
        >
          <form onSubmit={handleSubmitRecordSheet} className="space-y-4">
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#2D3437] border border-[#394145]/80">
              <button
                type="button"
                onClick={() => {
                  setRecordDirection('received');
                  const first = incomingDebts[0];
                  if (first) {
                    setRecordPartyId(first.from.id);
                    setRecordPartyName(first.from.name);
                    setRecordGroupId(first.groupId);
                    setRecordAmount(String(round2(Number(first.amount))));
                  }
                }}
                className={cn(
                  'h-9 rounded-lg text-xs font-semibold transition-colors cursor-pointer',
                  recordDirection === 'received'
                    ? 'bg-[var(--brand-primary)] text-[var(--brand-primary-fg)]'
                    : 'text-[#A1A9AD] hover:text-[#F3F4F6]',
                )}
              >
                I Received
              </button>
              <button
                type="button"
                onClick={() => {
                  setRecordDirection('paid');
                  const first = outgoingDebts[0];
                  if (first) {
                    setRecordPartyId(first.to.id);
                    setRecordPartyName(first.to.name);
                    setRecordGroupId(first.groupId);
                    setRecordAmount(String(round2(Number(first.amount))));
                  }
                }}
                className={cn(
                  'h-9 rounded-lg text-xs font-semibold transition-colors cursor-pointer',
                  recordDirection === 'paid'
                    ? 'bg-[var(--brand-primary)] text-[var(--brand-primary-fg)]'
                    : 'text-[#A1A9AD] hover:text-[#F3F4F6]',
                )}
              >
                I Paid
              </button>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#A1A9AD]">
                {recordDirection === 'received' ? 'Received from' : 'Paid to'}
              </label>
              {(recordDirection === 'received' ? incomingDebts : outgoingDebts).length > 0 ? (
                <div className="space-y-1.5 max-h-44 overflow-y-auto">
                  {(recordDirection === 'received' ? incomingDebts : outgoingDebts).map((d, idx) => {
                    const party = recordDirection === 'received' ? d.from : d.to;
                    const active = recordPartyId === party.id;
                    return (
                      <button
                        key={`${party.id}-${idx}`}
                        type="button"
                        onClick={() => {
                          setRecordPartyId(party.id);
                          setRecordPartyName(party.name);
                          setRecordGroupId(d.groupId);
                          setRecordAmount(String(round2(Number(d.amount))));
                        }}
                        className={cn(
                          'w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg border text-left transition-colors cursor-pointer',
                          active
                            ? 'bg-[var(--accent-soft)] border-[var(--brand-primary)]/50 text-[#F3F4F6]'
                            : 'bg-[#2D3437] border-[#394145]/80 text-[#A1A9AD] hover:text-[#F3F4F6]',
                        )}
                      >
                        <span className="text-xs font-medium truncate">
                          {shortName(party.name) || party.name}
                          {d.groupName ? ` · ${d.groupName}` : ''}
                        </span>
                        <span className="text-xs font-semibold tabular-nums text-[#F3F4F6] shrink-0">
                          {formatINR(d.amount)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <p className="rounded-lg bg-[#2D3437] border border-[#394145]/80 px-3 py-2.5 text-xs text-[#778187]">
                  {recordDirection === 'received'
                    ? 'No pending incoming balances to select right now.'
                    : 'No pending outgoing balances to select right now.'}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="record-settlement-amount" className="block text-xs font-medium text-[#A1A9AD]">
                Amount (INR)
              </label>
              <Input
                id="record-settlement-amount"
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0.01"
                value={recordAmount}
                onChange={(e) => setRecordAmount(e.target.value)}
                placeholder="0.00"
                className="font-semibold tabular-nums"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="record-settlement-notes" className="block text-xs font-medium text-[#A1A9AD]">
                Note (Optional)
              </label>
              <Input
                id="record-settlement-notes"
                value={recordNotes}
                onChange={(e) => setRecordNotes(e.target.value)}
                placeholder="e.g. Cash, GPay, Bank transfer"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <Button
                type="button"
                variant="secondary"
                size="md"
                onClick={() => setRecordSheetOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="md"
                loading={recordSettlementMutation.isPending}
                disabled={
                  !recordPartyId ||
                  !recordAmount ||
                  recordSettlementMutation.isPending
                }
              >
                {!recordSettlementMutation.isPending ? (
                  <Check className="h-4 w-4" />
                ) : null}
                <span>{recordDirection === 'received' ? 'Mark Received' : 'Record Payment'}</span>
              </Button>
            </div>
          </form>
        </Sheet>

        {/* UPI Payment Sheet Modal */}
        <UpiPaymentModal
          open={upiModal.open}
          onClose={() => setUpiModal((prev) => ({ ...prev, open: false }))}
          payeeName={upiModal.payeeName}
          payeeId={upiModal.payeeId}
          payeeUpiId={upiModal.payeeUpiId}
          amount={upiModal.amount}
          groupId={upiModal.groupId}
          groupName={upiModal.groupName}
          settlementId={upiModal.settlementId}
          isLastDebt={upiModal.isLastDebt}
        />
      </div>
    </AppLayout>
  );
}

export default function SettlementsPage() {
  return (
    <Suspense
      fallback={
        <AppLayout>
          <div className="space-y-5 sm:space-y-6">
            <PageHeaderSkeleton />
            <StatStripSkeleton columns={3} />
            <ListRowsSkeleton rows={4} />
          </div>
        </AppLayout>
      }
    >
      <SettlementsContent />
    </Suspense>
  );
}
