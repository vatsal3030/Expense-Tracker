import axios from 'axios';
import { supabase } from './supabase';

export const getApiBaseUrl = (): string => {
  const envUrl = process.env.NEXT_PUBLIC_API_URL?.trim();
  if (typeof window !== 'undefined') {
    const isLocal =
      window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1';
    if (isLocal && window.location.port === '3000') {
      return 'http://localhost:5000/api';
    }
    if (window.location.port === '3000' && process.env.NODE_ENV === 'development') {
      return `http://${window.location.hostname}:5000/api`;
    }
    if (envUrl && /^https?:\/\//i.test(envUrl)) {
      return envUrl.replace(/\/+$/, '');
    }
    // In production behind NGINX gateway or Vercel rewrites, route through relative /api
    return '/api';
  }
  return envUrl || 'http://localhost:5000/api';
};

const api = axios.create({
  baseURL: getApiBaseUrl(),
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
});

let inMemoryToken: string | null = null;
let inMemoryUserId: string | null = null;
let tokenExpiresAt = 0;
let refreshSessionPromise: Promise<string | null> | null = null;

interface CachedEtagEntry {
  etag: string;
  response: any;
  storedAt: number;
}

const ETAG_CACHE_MAX = 250;
const etagGetCache = new Map<string, CachedEtagEntry>();

export function clearApiSessionState(): void {
  inMemoryToken = null;
  inMemoryUserId = null;
  tokenExpiresAt = 0;
  etagGetCache.clear();
  inFlightGetRequests.clear();
}

export function setApiActiveUserId(userId: string | null): void {
  if (inMemoryUserId !== userId) {
    inMemoryUserId = userId;
    etagGetCache.clear();
    if (!userId) {
      inFlightGetRequests.clear();
    }
  }
}

export function clearApiEtagCache(): void {
  etagGetCache.clear();
}

if (typeof window !== 'undefined') {
  supabase.auth.onAuthStateChange((event, session) => {
    inMemoryToken = session?.access_token || null;
    tokenExpiresAt = (session?.expires_at || 0) * 1000;
    const nextUid = session?.user?.id || null;
    if (event === 'SIGNED_OUT' || inMemoryUserId !== nextUid) {
      inMemoryUserId = nextUid;
      etagGetCache.clear();
    }
  });
}

// Request interceptor — attach auth token with zero latency
api.interceptors.request.use(
  async (config) => {
    if (typeof window !== 'undefined') {
      config.baseURL = getApiBaseUrl();
    }

    // Fast-path: use in-memory token if valid (0ms)
    let token = inMemoryToken;
    if (!token || Date.now() > tokenExpiresAt - 60000) {
      const { data: { session } } = await supabase.auth.getSession();
      token = session?.access_token || null;
      inMemoryToken = token;
      inMemoryUserId = session?.user?.id || inMemoryUserId;
      tokenExpiresAt = (session?.expires_at || 0) * 1000;
    }

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor — single-flight 401 refresh + automatic ETag cache clear on writes
api.interceptors.response.use(
  (response) => {
    const method = (response.config?.method || 'get').toLowerCase();
    if (method !== 'get' && method !== 'head') {
      etagGetCache.clear();
    }
    return response;
  },
  async (error) => {
    const originalRequest = error.config;

    if (error.response?.status === 401 && originalRequest && !originalRequest._retry) {
      originalRequest._retry = true;

      try {
        if (!refreshSessionPromise) {
          refreshSessionPromise = supabase.auth
            .refreshSession()
            .then(({ data: { session }, error: refreshError }) => {
              if (session && !refreshError) {
                inMemoryToken = session.access_token;
                tokenExpiresAt = (session.expires_at || 0) * 1000;
                return session.access_token;
              }
              return null;
            })
            .catch(() => null)
            .finally(() => {
              refreshSessionPromise = null;
            });
        }

        const refreshedToken = await refreshSessionPromise;
        if (refreshedToken) {
          originalRequest.headers.Authorization = `Bearer ${refreshedToken}`;
          return api(originalRequest);
        }

        inMemoryToken = null;
        if (typeof window !== 'undefined' && !window.location.pathname.startsWith('/auth')) {
          window.location.href = '/auth/login';
        }
      } catch {
        if (typeof window !== 'undefined' && !window.location.pathname.startsWith('/auth')) {
          window.location.href = '/auth/login';
        }
      }
    }

    return Promise.reject(error);
  }
);

// In-Flight GET Request Deduplication + Conditional ETag 304 Cache
const inFlightGetRequests = new Map<string, Promise<any>>();

const originalGet = api.get.bind(api);
(api as any).get = function (url: string, config?: any): Promise<any> {
  const paramsKey = config?.params ? JSON.stringify(config.params) : '';
  const uidScope = inMemoryUserId || 'anon';
  const requestKey = `${uidScope}:${url}?${paramsKey}`;

  if (inFlightGetRequests.has(requestKey)) {
    return inFlightGetRequests.get(requestKey)!;
  }

  const cachedEntry = etagGetCache.get(requestKey);
  const nextConfig = {
    ...config,
    headers: {
      ...(config?.headers || {}),
      ...(cachedEntry ? { 'If-None-Match': cachedEntry.etag } : {}),
    },
    validateStatus: (status: number) => (status >= 200 && status < 300) || status === 304,
  };

  const promise = originalGet(url, nextConfig)
    .then((response: any) => {
      if (response.status === 304 && cachedEntry) {
        return {
          ...cachedEntry.response,
          status: 200,
          headers: { ...cachedEntry.response.headers, ...response.headers },
        };
      }
      const nextEtag = response.headers?.etag || response.headers?.ETag;
      if (nextEtag && response.status >= 200 && response.status < 300) {
        if (etagGetCache.size >= ETAG_CACHE_MAX) {
          const oldest = etagGetCache.keys().next().value;
          if (oldest) etagGetCache.delete(oldest);
        }
        etagGetCache.set(requestKey, {
          etag: String(nextEtag),
          response,
          storedAt: Date.now(),
        });
      }
      return response;
    })
    .finally(() => {
      setTimeout(() => {
        inFlightGetRequests.delete(requestKey);
      }, 300);
    });

  inFlightGetRequests.set(requestKey, promise);
  return promise;
};

export default api;

// ============================================================================
// API Service Functions
// ============================================================================

type RequestHeaderConfig = { headers?: Record<string, string> };

// Auth
export const authApi = {
  signup: (data: { email: string; password: string; name: string }) =>
    api.post('/auth/signup', data),
  login: (data: { email: string; password: string }) =>
    api.post('/auth/login', data),
  me: () => api.get('/auth/me'),
  logout: () => api.post('/auth/logout'),
};

// Dashboard
export const dashboardApi = {
  getOverview: () => api.get('/dashboard/overview'),
  getSummary: () => api.get('/dashboard/summary'),
  getSpendingTrend: () => api.get('/dashboard/spending-trend'),
  getTrueSpend: (params?: { startDate?: string; endDate?: string }) =>
    api.get('/dashboard/true-spend', { params }),
  getSafeToSpend: () => api.get('/dashboard/safe-to-spend'),
  getDailyPulseToday: () => api.get('/dashboard/daily-pulse/today'),
  saveDailyPulseSnapshot: (config?: RequestHeaderConfig) =>
    api.post('/dashboard/daily-pulse/snapshot', undefined, config),
};

// Financial Profile, Fixed Commitments & Safe-to-Spend Setup
export const financeApi = {
  getProfile: () => api.get('/finance/profile'),
  updateProfile: (
    data: {
      monthlyIncome: number;
      savingsGoalRate?: number;
      budgetCycleDay?: number;
      budgetTone?: 'GENTLE' | 'STRAIGHT' | 'ROAST';
      morningBriefTime?: string;
      nightlyVerdictTime?: string;
      pushEnabled?: boolean;
      emailEnabled?: boolean;
    },
    config?: RequestHeaderConfig,
  ) => api.put('/finance/profile', data, config),
  createFixedBill: (
    data: {
      name: string;
      amount: number;
      dueDay: number;
      category?: string;
      isAutoPaid?: boolean;
    },
    config?: RequestHeaderConfig,
  ) => api.post('/finance/fixed-bills', data, config),
  updateFixedBill: (
    id: string,
    data: Partial<{
      name: string;
      amount: number;
      dueDay: number;
      category: string;
      isAutoPaid: boolean;
    }>,
    config?: RequestHeaderConfig,
  ) => api.put(`/finance/fixed-bills/${id}`, data, config),
  deleteFixedBill: (id: string, config?: RequestHeaderConfig) =>
    api.delete(`/finance/fixed-bills/${id}`, config),
  pauseTone: (config?: RequestHeaderConfig) =>
    api.post('/finance/tone/pause', undefined, config),
  resumeTone: (config?: RequestHeaderConfig) =>
    api.post('/finance/tone/resume', undefined, config),
};

// Statement Import, Deduplication & Leak Finder
export const importApi = {
  parse: (rows: Array<{ date: string; amount: number; description: string; merchant?: string; type?: 'DEBIT' | 'CREDIT' }>) =>
    api.post('/import/parse', { rows }),
  commit: (items: Array<any>, learnRules = true, config?: RequestHeaderConfig) =>
    api.post('/import/commit', { items, learnRules }, config),
  getLeaks: () => api.get('/import/leaks'),
  getRules: () => api.get('/import/rules'),
  deleteRule: (id: string, config?: RequestHeaderConfig) =>
    api.delete(`/import/rules/${id}`, config),
};

// Expenses
export const expenseApi = {
  list: (params?: Record<string, any>) => api.get('/expenses', { params }),
  get: (id: string) => api.get(`/expenses/${id}`),
  getAuditTrail: (id: string) => api.get(`/expenses/${id}/audit-trail`),
  create: (data: any, config?: any) => api.post('/expenses', data, config),
  update: (id: string, data: any) => api.put(`/expenses/${id}`, data),
  delete: (id: string) => api.delete(`/expenses/${id}`),
};

// Groups
export const groupApi = {
  list: () => api.get('/groups'),
  get: (id: string, params?: { page?: number; limit?: number | string }) => api.get(`/groups/${id}`, { params }),
  getExpenses: (id: string, params?: { page?: number; limit?: number | string; search?: string }) =>
    api.get(`/groups/${id}/expenses`, { params }),
  create: (data: any) => api.post('/groups', data),
  update: (id: string, data: any) => api.put(`/groups/${id}`, data),
  addMember: (groupId: string, payload: { userId?: string; email?: string; phone?: string } | string) =>
    api.post(`/groups/${groupId}/members`, typeof payload === 'string' ? { userId: payload } : payload),
  updateMemberRole: (groupId: string, userId: string, role: 'ADMIN' | 'MEMBER') =>
    api.patch(`/groups/${groupId}/members/${userId}/role`, { role }),
  removeMember: (groupId: string, userId: string) =>
    api.delete(`/groups/${groupId}/members/${userId}`),
  getBalances: (groupId: string) => api.get(`/groups/${groupId}/balances`),
  getInviteLink: (groupId: string) => api.get(`/groups/${groupId}/invite`),
  getPublicInfo: (groupId: string) => api.get(`/groups/public/${groupId}`),
  join: (groupId: string, data?: { passcode?: string }) => api.post(`/groups/${groupId}/join`, data || {}),
  leave: (groupId: string) => api.post(`/groups/${groupId}/leave`),
  export: (groupId: string) => api.get(`/groups/${groupId}/export`),
  delete: (id: string) => api.delete(`/groups/${id}`),
};

// Settlements
export const settlementApi = {
  list: (params?: Record<string, any>) => api.get('/settlements', { params }),
  create: (data: any, config?: any) => api.post('/settlements', data, config),
  confirm: (id: string, config?: RequestHeaderConfig) =>
    api.patch(`/settlements/${id}/confirm`, undefined, config),
  reject: (id: string, config?: RequestHeaderConfig) =>
    api.patch(`/settlements/${id}/reject`, undefined, config),
  cancel: (id: string, config?: RequestHeaderConfig) =>
    api.delete(`/settlements/${id}`, config),
  getSimplified: () => api.get('/settlements/simplified'),
};

// Budgets
export const budgetApi = {
  list: (params?: { year?: number; month?: number }) => api.get('/budgets', { params }),
  create: (data: any, config?: RequestHeaderConfig) => api.post('/budgets', data, config),
  update: (id: string, data: any, config?: RequestHeaderConfig) => api.put(`/budgets/${id}`, data, config),
  delete: (id: string, config?: RequestHeaderConfig) => api.delete(`/budgets/${id}`, config),
  getBurnRate: () => api.get('/budgets/burn-rate'),
};

// Activities
export const activityApi = {
  list: (params?: Record<string, any>) => api.get('/activities', { params }),
};

// Friends
export const friendApi = {
  list: () => api.get('/friends'),
  pending: () => api.get('/friends/pending'),
  sent: () => api.get('/friends/sent'),
  request: (payload: { friendId?: string; email?: string; phone?: string } | string) =>
    api.post('/friends/request', typeof payload === 'string' ? { friendId: payload } : payload),
  accept: (id: string) => api.patch(`/friends/${id}/accept`),
  remove: (id: string) => api.delete(`/friends/${id}`),
  getInviteLink: () => api.get('/friends/invite-link'),
};

// Users
export const userApi = {
  getProfile: () => api.get('/users/profile'),
  updateProfile: (data: any) => api.put('/users/profile', data),
  getOnboarding: () => api.get('/users/onboarding'),
  saveOnboarding: (data: {
    completed?: boolean;
    skipped?: boolean;
    primaryUseCase?: 'ROOMMATES' | 'TRIPS' | 'SOLO' | 'COUPLES' | 'TEAMS';
    monthlyBudgetTarget?: number;
    savingsGoalRate?: number;
    budgetTone?: 'GENTLE' | 'STRAIGHT' | 'ROAST';
    preferredSplitType?: 'EQUAL' | 'EXACT' | 'PERCENTAGE' | 'SHARES';
    upiVpa?: string;
    defaultCurrency?: string;
  }) => api.post('/users/onboarding', data),
  recordConsent: (data: {
    agreed: true;
    version?: string;
    provider?: string;
    essentialLedger?: boolean;
    analyticsInsights?: boolean;
    upiDeepLinks?: boolean;
  }) => api.post('/users/consent', data),
  checkUsername: (username: string) => api.get('/users/check-username', { params: { username } }),
  search: (query: string) => api.get('/users/search', { params: { q: query } }),
  getPublicProfile: (id: string) => api.get(`/users/${id}/public-profile`),
  deleteAccount: (config?: RequestHeaderConfig) => api.delete('/users/me', config),
};

// Notifications
export const notificationApi = {
  list: (limit?: number) => api.get(`/notifications${limit ? `?limit=${limit}` : ''}`),
  markRead: (id: string) => api.patch(`/notifications/${id}/read`),
  markAllRead: () => api.post('/notifications/mark-all-read'),
  clear: () => api.delete('/notifications'),
  delete: (id: string) => api.delete(`/notifications/${id}`),
};

// Admin Operations
export const adminApi = {
  getOverview: () => api.get('/admin/overview'),
  getUsers: (params?: Record<string, any>) => api.get('/admin/users', { params }),
  getActivity: () => api.get('/admin/activity'),
  toggleUserStatus: (id: string, config?: RequestHeaderConfig) =>
    api.patch(`/admin/users/${id}/toggle-status`, undefined, config),
};

// Recurring Expenses
export const recurringApi = {
  list: () => api.get('/recurring'),
  get: (id: string) => api.get(`/recurring/${id}`),
  create: (data: any, config?: RequestHeaderConfig) => api.post('/recurring', data, config),
  update: (id: string, data: any, config?: RequestHeaderConfig) => api.put(`/recurring/${id}`, data, config),
  delete: (id: string, config?: RequestHeaderConfig) => api.delete(`/recurring/${id}`, config),
  process: (config?: RequestHeaderConfig) => api.post('/recurring/process', undefined, config),
};

// Exchange Rates & Currency
export const fxApi = {
  getRates: (base?: string) => api.get('/fx/rates', { params: { base } }),
  convert: (from: string, to: string, amount: number) =>
    api.get('/fx/convert', { params: { from, to, amount } }),
  getCurrencies: () => api.get('/fx/currencies'),
};

// Export & Reports
export const exportApi = {
  groupCsv: (groupId: string) =>
    api.get(`/export/group/${groupId}`, { responseType: 'blob' }),
  groupJson: (groupId: string) =>
    api.get(`/export/group/${groupId}`, {
      params: { format: 'json' },
      responseType: 'blob',
    }),
  personalCsv: (params?: { from?: string; to?: string; groupId?: string; category?: string }) =>
    api.get('/export/personal', { params, responseType: 'blob' }),
  personalJson: (params?: { from?: string; to?: string; groupId?: string; category?: string }) =>
    api.get('/export/personal', {
      params: { ...params, format: 'json' },
      responseType: 'blob',
    }),
  report: (params?: { from?: string; to?: string; groupId?: string; category?: string }) =>
    api.get('/export/report', { params }),
  reportPdf: (params?: { from?: string; to?: string; groupId?: string; category?: string }) =>
    api.get('/export/pdf/report', { params, responseType: 'blob' }),
  groupPdf: (groupId: string) =>
    api.get(`/export/pdf/group/${groupId}`, { responseType: 'blob' }),
  expensesPdf: (params?: {
    from?: string;
    to?: string;
    groupId?: string;
    category?: string;
    search?: string;
    sortBy?: string;
  }) => api.get('/export/pdf/expenses', { params, responseType: 'blob' }),
  settlementsPdf: (params?: {
    groupId?: string;
    status?: string;
    from?: string;
    to?: string;
  }) => api.get('/export/pdf/settlements', { params, responseType: 'blob' }),
  settlementReceiptPdf: (id: string) =>
    api.get(`/export/pdf/settlement/${id}/receipt`, { responseType: 'blob' }),
  budgetsPdf: (params?: { year?: number; month?: number }) =>
    api.get('/export/pdf/budgets', { params, responseType: 'blob' }),
  recurringPdf: () =>
    api.get('/export/pdf/recurring', { responseType: 'blob' }),
  analyticsPdf: (params?: {
    timeframe?: string;
    viewType?: string;
    groupId?: string;
    category?: string;
  }) => api.get('/export/pdf/analytics', { params, responseType: 'blob' }),
  accountSummaryPdf: () =>
    api.get('/export/pdf/account-summary', { responseType: 'blob' }),
  importSplitwise: (payload: any, config?: RequestHeaderConfig) =>
    api.post('/export/import-splitwise', payload, {
      ...config,
      timeout: 180000,
      headers: { ...config?.headers },
    }),
};

// Receipt Vision OCR Scanner
export const receiptApi = {
  status: () => api.get('/receipts/status'),
  scan: (payload: { imageBase64: string; mimeType: string }) =>
    api.post('/receipts/scan', payload, { timeout: 20000 }),
};

