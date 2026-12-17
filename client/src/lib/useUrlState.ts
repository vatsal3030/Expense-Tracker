'use client';

/**
 * Reusable URL query-parameter sync helpers that preserve Next.js history state
 * and avoid triggering full-page reloads or duplicate history entries.
 */
export function updateUrlParams(
  updates: Record<string, string | number | null | undefined>,
  options: { mode?: 'push' | 'replace'; defaults?: Record<string, string> } = {},
): void {
  if (typeof window === 'undefined') return;
  const { mode = 'replace', defaults = {} } = options;
  const url = new URL(window.location.href);
  let changed = false;

  for (const [key, rawValue] of Object.entries(updates)) {
    const strVal = rawValue === null || rawValue === undefined ? '' : String(rawValue);
    const defaultVal = defaults[key] ?? '';
    const shouldDelete = strVal === '' || strVal === defaultVal;
    const prev = url.searchParams.get(key);

    if (shouldDelete) {
      if (prev !== null) {
        url.searchParams.delete(key);
        changed = true;
      }
    } else if (prev !== strVal) {
      url.searchParams.set(key, strVal);
      changed = true;
    }
  }

  if (!changed) return;

  const nextUrl = `${url.pathname}${url.search}${url.hash}`;
  const prevState =
    window.history.state && typeof window.history.state === 'object'
      ? window.history.state
      : {};
  const nextState = { ...prevState, as: nextUrl, url: nextUrl };

  if (mode === 'push') {
    window.history.pushState(nextState, '', nextUrl);
  } else {
    window.history.replaceState(nextState, '', nextUrl);
  }
}

export function readUrlEnumParam<T extends string>(
  params: { get: (key: string) => string | null },
  key: string,
  allowed: readonly T[],
  fallback: T,
): T {
  const val = params.get(key);
  if (val && (allowed as readonly string[]).includes(val)) {
    return val as T;
  }
  return fallback;
}

export function readUrlIntParam(
  params: { get: (key: string) => string | null },
  key: string,
  fallback: number,
  min = 1,
  max = 10000,
): number {
  const raw = params.get(key);
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed < min || parsed > max) return fallback;
  return parsed;
}

export function readUrlDateParam(
  params: { get: (key: string) => string | null },
  key: string,
  fallback: string,
): string {
  const raw = params.get(key);
  if (raw && /^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  return fallback;
}

function getPageFiltersKey(scope: string, userId: string): string {
  return `owino_filters_${userId}_${scope}`;
}

export function savePageFilters(
  scope: string,
  userId: string | null | undefined,
  values: Record<string, unknown>,
): void {
  if (typeof window === 'undefined' || !userId || !scope) return;
  try {
    localStorage.setItem(getPageFiltersKey(scope, userId), JSON.stringify(values));
  } catch {}
}

export function loadPageFilters<T extends object>(
  scope: string,
  userId: string | null | undefined,
): Partial<T> | null {
  if (typeof window === 'undefined' || !userId || !scope) return null;
  try {
    const raw = localStorage.getItem(getPageFiltersKey(scope, userId));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    return parsed as Partial<T>;
  } catch {
    return null;
  }
}
