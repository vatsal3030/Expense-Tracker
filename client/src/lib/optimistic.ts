import type { QueryClient, QueryKey } from '@tanstack/react-query';

export type QuerySnapshot = Array<[QueryKey, unknown]>;

export function createIdempotencyKey(prefix = 'op'): string {
  const randomPart =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}_${randomPart}`;
}

export function idempotencyConfig(key: string): {
  headers: { 'Idempotency-Key': string };
} {
  return { headers: { 'Idempotency-Key': key } };
}

/**
 * TanStack Query v5 4-step optimistic update helper:
 * 1. Cancel outgoing refetches matching `queryKey`
 * 2. Snapshot current matching queries
 * 3. Apply synchronous optimistic updater to every matching query
 * 4. Return a `rollback()` closure to restore snapshots verbatim if the server rejects
 */
export async function applyOptimisticQueries<T>(
  queryClient: QueryClient,
  queryKey: QueryKey,
  updater: (old: T | undefined) => T | undefined,
): Promise<() => void> {
  await queryClient.cancelQueries({ queryKey });
  const snapshots: QuerySnapshot = queryClient.getQueriesData({ queryKey });
  queryClient.setQueriesData<T>({ queryKey }, (old) => updater(old));

  return () => {
    for (const [key, data] of snapshots) {
      queryClient.setQueryData(key, data);
    }
  };
}
