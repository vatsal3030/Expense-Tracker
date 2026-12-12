'use client';

import React, { useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { isAxiosError } from 'axios';

let sharedQueryClient: QueryClient | null = null;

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
        staleTime: 30_000,
        gcTime: 5 * 60_000,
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

export function QueryProvider({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(() => {
    const client = createAppQueryClient();
    sharedQueryClient = client;
    return client;
  });

  return (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}
