'use client';

import React, { useEffect, useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import {
  activityApi,
  budgetApi,
  clearApiSessionState,
  dashboardApi,
  expenseApi,
  friendApi,
  groupApi,
  recurringApi,
  settlementApi,
  userApi,
} from '@/lib/api';

let sharedQueryClient: QueryClient | null = null;
let persistTimer: ReturnType<typeof setTimeout> | null = null;
let isPersistenceBlocked = false;

const PERSIST_CACHE_KEY_PREFIX = 'owino_rq_snapshot_v1_';
const CACHE_TTL_MS = 15 * 60_000;
const PRESERVED_LOCAL_KEYS = new Set([
  'fairshare_sidebar_collapsed',
  'owino_accent_preset',
  'owino_effects_level',
]);
const SESSION_WIPE_PREFIXES = [
  'owino_rq_snapshot_v1_',
  'owino_filters_',
  'owino_draft_',
  'owino_expense_new_draft_',
  'owino_recent_searches',
  'fairshare_cached_',
  'fairshare_gamification_cache',
];
const SESSION_WIPE_EXACT = new Set([
  'owino_active_uid',
  'fairshare_user_profile',
]);
const PERSISTABLE_ROOTS = new Set([
  'dashboard',
  'groups',
  'expenses',
  'settlements',
  'budgets',
  'friends',
  'user',
  'spending',
  'recurring',
]);

function shouldRetryRequest(failureCount: number, error: unknown): boolean {
  if (failureCount >= 2) return false;
  if (isAxiosError(error)) {
    const status = error.response?.status;
    if (status && status >= 400 && status < 500 && status !== 408 && status !== 429) {
      return false;
    }
  }
  return true;
}

export function createAppQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 45_000,
        gcTime: 15 * 60_000,
        retry: shouldRetryRequest,
        refetchOnWindowFocus: false,
        refetchOnReconnect: true,
      },
      mutations: {
        retry: false,
      },
    },
  });
}

export function getQueryClient(): QueryClient | null {
  return sharedQueryClient;
}

export function invalidateAppQueries(keys?: readonly string[][]): Promise<void> {
  if (!sharedQueryClient) return Promise.resolve();
  if (!keys || keys.length === 0) {
    return sharedQueryClient.invalidateQueries();
  }
  return Promise.all(
    keys.map((queryKey) => sharedQueryClient!.invalidateQueries({ queryKey })),
  ).then(() => undefined);
}

const prefetchedRoutes = new Map<string, number>();

/**
 * Warms React Query cache when hovering or focusing sidebar navigation links
 * so switching tabs displays real ledger data with near-zero perceived wait.
 */
export function prefetchRouteData(path: string, userId?: string | null): void {
  if (!sharedQueryClient || !userId) return;
  const now = Date.now();
  const lastRun = prefetchedRoutes.get(path) || 0;
  if (now - lastRun < 20_000) return;
  prefetchedRoutes.set(path, now);

  const client = sharedQueryClient;
  const cleanPath = path.split('?')[0];

  if (cleanPath === '/dashboard') {
    void client.prefetchQuery({
      queryKey: ['dashboard', 'overview', userId],
      queryFn: async () => (await dashboardApi.getOverview()).data?.data,
      staleTime: 30_000,
    });
  } else if (cleanPath === '/groups') {
    void client.prefetchQuery({
      queryKey: ['groups', userId],
      queryFn: async () => (await groupApi.list()).data?.data ?? [],
      staleTime: 30_000,
    });
  } else if (cleanPath === '/settlements') {
    void client.prefetchQuery({
      queryKey: ['settlements', 'simplified', userId],
      queryFn: async () => (await settlementApi.getSimplified()).data?.data,
      staleTime: 30_000,
    });
  } else if (cleanPath === '/budgets') {
    void client.prefetchQuery({
      queryKey: ['budgets', 'list', userId],
      queryFn: async () => (await budgetApi.list()).data?.data ?? [],
      staleTime: 30_000,
    });
  } else if (cleanPath === '/expenses') {
    void client.prefetchQuery({
      queryKey: ['groups', userId],
      queryFn: async () => (await groupApi.list()).data?.data ?? [],
      staleTime: 30_000,
    });
    void client.prefetchQuery({
      queryKey: ['expenses', 'prefetch', userId],
      queryFn: async () => (await expenseApi.list({ page: 1, limit: 20 })).data,
      staleTime: 25_000,
    });
  } else if (cleanPath === '/friends') {
    void client.prefetchQuery({
      queryKey: ['friends', 'list', userId],
      queryFn: async () => (await friendApi.list()).data?.data ?? [],
      staleTime: 30_000,
    });
  } else if (cleanPath === '/activity') {
    void client.prefetchQuery({
      queryKey: ['activities', userId, 1],
      queryFn: async () => {
        const res = await activityApi.list({ page: 1, limit: 30 });
        return {
          items: Array.isArray(res.data?.data) ? res.data.data : [],
          totalPages: Number(res.data?.pagination?.totalPages ?? 1) || 1,
        };
      },
      staleTime: 25_000,
    });
  } else if (cleanPath === '/recurring') {
    void client.prefetchQuery({
      queryKey: ['recurring', 'list', userId],
      queryFn: async () => (await recurringApi.list()).data?.data ?? [],
      staleTime: 30_000,
    });
  } else if (cleanPath === '/spending') {
    void client.prefetchQuery({
      queryKey: ['budgets', 'list', userId],
      queryFn: async () => (await budgetApi.list()).data?.data ?? [],
      staleTime: 30_000,
    });
    void client.prefetchQuery({
      queryKey: ['groups', userId],
      queryFn: async () => (await groupApi.list()).data?.data ?? [],
      staleTime: 30_000,
    });
  } else if (cleanPath.startsWith('/settings')) {
    void client.prefetchQuery({
      queryKey: ['user', 'profile', userId],
      queryFn: async () => (await userApi.getProfile()).data?.data,
      staleTime: 45_000,
    });
  }
}

export function allowQueryCachePersistence(): void {
  isPersistenceBlocked = false;
}

export function clearAllClientSessionState(): void {
  isPersistenceBlocked = true;
  if (persistTimer) {
    clearTimeout(persistTimer);
    persistTimer = null;
  }
  prefetchedRoutes.clear();
  clearApiSessionState();
  sharedQueryClient?.cancelQueries().catch(() => {});
  sharedQueryClient?.clear();

  if (typeof window === 'undefined') return;

  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k || PRESERVED_LOCAL_KEYS.has(k)) continue;
      if (
        SESSION_WIPE_EXACT.has(k) ||
        SESSION_WIPE_PREFIXES.some((prefix) => k.startsWith(prefix))
      ) {
        keysToRemove.push(k);
      }
    }
    for (const k of keysToRemove) {
      localStorage.removeItem(k);
    }
  } catch {}

  try {
    const sessionKeysToRemove: string[] = [];
    for (let i = 0; i < sessionStorage.length; i++) {
      const k = sessionStorage.key(i);
      if (k && k.startsWith('owino_')) {
        sessionKeysToRemove.push(k);
      }
    }
    for (const k of sessionKeysToRemove) {
      sessionStorage.removeItem(k);
    }
  } catch {}

  try {
    if ('caches' in window && typeof window.caches?.keys === 'function') {
      void window.caches
        .keys()
        .then((names) => Promise.all(names.map((n) => window.caches.delete(n))))
        .catch(() => {});
    }
  } catch {}

  try {
    navigator.serviceWorker?.controller?.postMessage({ type: 'CLEAR_CACHE' });
  } catch {}
}

export function hydrateQueryCacheForUser(userId: string): void {
  if (typeof window === 'undefined' || !sharedQueryClient || !userId || isPersistenceBlocked) return;
  try {
    const raw = localStorage.getItem(`${PERSIST_CACHE_KEY_PREFIX}${userId}`);
    if (!raw) return;
    const parsed = JSON.parse(raw) as {
      savedAt: number;
      entries: Array<{ queryKey: readonly unknown[]; data: unknown; dataUpdatedAt: number }>;
    };
    if (!parsed || Date.now() - parsed.savedAt > CACHE_TTL_MS || !Array.isArray(parsed.entries)) {
      localStorage.removeItem(`${PERSIST_CACHE_KEY_PREFIX}${userId}`);
      return;
    }

    for (const entry of parsed.entries) {
      if (Array.isArray(entry.queryKey) && entry.data !== undefined) {
        sharedQueryClient.setQueryData(entry.queryKey, entry.data, {
          updatedAt: entry.dataUpdatedAt || parsed.savedAt,
        });
      }
    }
  } catch {
    // Corrupted local cache snapshot safely ignored
  }
}

export function persistQueryCacheForUser(userId: string): void {
  if (typeof window === 'undefined' || !sharedQueryClient || !userId || isPersistenceBlocked) return;
  try {
    const queries = sharedQueryClient.getQueryCache().getAll();
    const entries = queries
      .filter((q) => {
        const root = String(q.queryKey[0] || '');
        return (
          q.state.status === 'success' &&
          q.state.data !== undefined &&
          PERSISTABLE_ROOTS.has(root)
        );
      })
      .slice(0, 24)
      .map((q) => ({
        queryKey: q.queryKey,
        data: q.state.data,
        dataUpdatedAt: q.state.dataUpdatedAt,
      }));

    if (entries.length > 0) {
      localStorage.setItem(
        `${PERSIST_CACHE_KEY_PREFIX}${userId}`,
        JSON.stringify({ savedAt: Date.now(), entries })
      );
    }
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function QueryProvider({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(() => {
    const client = createAppQueryClient();
    sharedQueryClient = client;
    return client;
  });

  useEffect(() => {
    const unsubscribe = queryClient.getQueryCache().subscribe(() => {
      if (isPersistenceBlocked) return;
      if (persistTimer) clearTimeout(persistTimer);
      persistTimer = setTimeout(() => {
        persistTimer = null;
        if (isPersistenceBlocked) return;
        try {
          const activeUser = localStorage.getItem('owino_active_uid');
          if (activeUser) persistQueryCacheForUser(activeUser);
        } catch {}
      }, 900);
    });
    return () => {
      unsubscribe();
      if (persistTimer) {
        clearTimeout(persistTimer);
        persistTimer = null;
      }
    };
  }, [queryClient]);

  return (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}
