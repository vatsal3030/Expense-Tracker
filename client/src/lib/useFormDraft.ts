'use client';

import { useEffect, useRef } from 'react';

interface StoredDraftEnvelope<T> {
  userKey: string;
  timestamp: number;
  data: T;
}

const DEFAULT_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

export function buildDraftKey(scope: string, userKey: string | null | undefined): string | null {
  if (!userKey) return null;
  return `owino_draft_${scope}_${userKey}`;
}

export function readScopedDraft<T>(
  storageKey: string | null,
  userKey: string | null | undefined,
  maxAgeMs = DEFAULT_MAX_AGE_MS,
): { data: T; timestamp: number } | null {
  if (!storageKey || !userKey || typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredDraftEnvelope<T>;
    if (!parsed || parsed.userKey !== userKey) {
      window.localStorage.removeItem(storageKey);
      return null;
    }
    if (typeof parsed.timestamp === 'number' && Date.now() - parsed.timestamp > maxAgeMs) {
      window.localStorage.removeItem(storageKey);
      return null;
    }
    return { data: parsed.data, timestamp: parsed.timestamp || Date.now() };
  } catch {
    return null;
  }
}

export function writeScopedDraft<T>(
  storageKey: string | null,
  userKey: string | null | undefined,
  data: T,
): void {
  if (!storageKey || !userKey || typeof window === 'undefined') return;
  try {
    const envelope: StoredDraftEnvelope<T> = {
      userKey,
      timestamp: Date.now(),
      data,
    };
    window.localStorage.setItem(storageKey, JSON.stringify(envelope));
  } catch {
    // Ignore quota / private browsing errors
  }
}

export function clearScopedDraft(storageKey: string | null): void {
  if (!storageKey || typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(storageKey);
  } catch {
    // Ignore storage errors
  }
}

/**
 * Persists user-scoped form state in localStorage with a short debounce when dirty.
 */
export function useDebouncedScopedDraft<T>({
  storageKey,
  userKey,
  data,
  enabled,
  delayMs = 450,
}: {
  storageKey: string | null;
  userKey: string | null | undefined;
  data: T;
  enabled: boolean;
  delayMs?: number;
}): void {
  useEffect(() => {
    if (!enabled || !storageKey || !userKey) return;
    const timer = window.setTimeout(() => {
      writeScopedDraft(storageKey, userKey, data);
    }, delayMs);
    return () => window.clearTimeout(timer);
  }, [storageKey, userKey, data, enabled, delayMs]);
}

/**
 * Prompts native browser confirmation before tab reload/close while unsaved edits exist.
 */
export function useUnsavedChangesWarning(isDirty: boolean): void {
  const dirtyRef = useRef(isDirty);

  useEffect(() => {
    dirtyRef.current = isDirty;
  }, [isDirty]);

  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!dirtyRef.current) return;
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, []);
}
