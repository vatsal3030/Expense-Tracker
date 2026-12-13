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
let tokenExpiresAt = 0;

if (typeof window !== 'undefined') {
  supabase.auth.onAuthStateChange((_, session) => {
    inMemoryToken = session?.access_token || null;
    tokenExpiresAt = (session?.expires_at || 0) * 1000;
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
      tokenExpiresAt = (session?.expires_at || 0) * 1000;
    }
    
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor — handle token refresh
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;
      
      try {
        const { data: { session }, error: refreshError } = await supabase.auth.refreshSession();
        
        if (session && !refreshError) {
          originalRequest.headers.Authorization = `Bearer ${session.access_token}`;
          return api(originalRequest);
        }
      } catch {
        // Refresh failed — redirect to login (avoid infinite loop if already on auth page)
        if (typeof window !== 'undefined' && !window.location.pathname.startsWith('/auth')) {
          window.location.href = '/auth/login';
        }
      }
    }
    
    return Promise.reject(error);
  }
);

// In-Flight GET Request Deduplication:
// Merges simultaneous duplicate GET queries triggered by React mount lifecycles or parallel components
const inFlightGetRequests = new Map<string, Promise<any>>();

const originalGet = api.get.bind(api);
(api as any).get = function (url: string, config?: any): Promise<any> {
  const paramsKey = config?.params ? JSON.stringify(config.params) : '';
  const requestKey = `${url}?${paramsKey}`;

  if (inFlightGetRequests.has(requestKey)) {
    return inFlightGetRequests.get(requestKey)!;
  }

  const promise = originalGet(url, config).finally(() => {
    // Keep cached for 350ms to swallow simultaneous component mounts
    setTimeout(() => {
      inFlightGetRequests.delete(requestKey);
    }, 350);
  });

  inFlightGetRequests.set(requestKey, promise);
  return promise;
};

export default api;

// ============================================================================
// API Service Functions
// ============================================================================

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
  saveDailyPulseSnapshot: () => api.post('/dashboard/daily-pulse/snapshot'),
};

// Financial Profile, Fixed Commitments & Safe-to-Spend Setup
export const financeApi = {
  getProfile: () => api.get('/finance/profile'),
  updateProfile: (data: {
    monthlyIncome: number;
    savingsGoalRate?: number;
    budgetCycleDay?: number;
    budgetTone?: 'GENTLE' | 'STRAIGHT' | 'ROAST';
    morningBriefTime?: string;
    nightlyVerdictTime?: string;
    pushEnabled?: boolean;
    emailEnabled?: boolean;
  }) => api.put('/finance/profile', data),
  createFixedBill: (data: {
    name: string;
    amount: number;
    dueDay: number;
    category?: string;
    isAutoPaid?: boolean;
  }) => api.post('/finance/fixed-bills', data),
  updateFixedBill: (id: string, data: Partial<{
    name: string;
    amount: number;
    dueDay: number;
    category: string;
    isAutoPaid: boolean;
  }>) => api.put(`/finance/fixed-bills/${id}`, data),
  deleteFixedBill: (id: string) => api.delete(`/finance/fixed-bills/${id}`),
  pauseTone: () => api.post('/finance/tone/pause'),
  resumeTone: () => api.post('/finance/tone/resume'),
};

// Statement Import, Deduplication & Leak Finder
export const importApi = {
  parse: (rows: Array<{ date: string; amount: number; description: string; merchant?: string; type?: 'DEBIT' | 'CREDIT' }>) =>
    api.post('/import/parse', { rows }),
  commit: (items: Array<any>, learnRules = true) =>
    api.post('/import/commit', { items, learnRules }),
  getLeaks: () => api.get('/import/leaks'),
  getRules: () => api.get('/import/rules'),
  deleteRule: (id: string) => api.delete(`/import/rules/${id}`),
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
  confirm: (id: string) => api.patch(`/settlements/${id}/confirm`),
  reject: (id: string) => api.patch(`/settlements/${id}/reject`),
  cancel: (id: string) => api.delete(`/settlements/${id}`),
  getSimplified: () => api.get('/settlements/simplified'),
};

// Budgets
export const budgetApi = {
  list: () => api.get('/budgets'),
  create: (data: any) => api.post('/budgets', data),
  update: (id: string, data: any) => api.put(`/budgets/${id}`, data),
  delete: (id: string) => api.delete(`/budgets/${id}`),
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
  deleteAccount: () => api.delete('/users/me'),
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
  toggleUserStatus: (id: string) => api.patch(`/admin/users/${id}/toggle-status`),
};

// Recurring Expenses
export const recurringApi = {
  list: () => api.get('/recurring'),
  get: (id: string) => api.get(`/recurring/${id}`),
  create: (data: any) => api.post('/recurring', data),
  update: (id: string, data: any) => api.put(`/recurring/${id}`, data),
  delete: (id: string) => api.delete(`/recurring/${id}`),
  process: () => api.post('/recurring/process'),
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
  personalCsv: (params?: { from?: string; to?: string }) =>
    api.get('/export/personal', { params, responseType: 'blob' }),
  report: (params?: { from?: string; to?: string; groupId?: string }) =>
    api.get('/export/report', { params }),
  importSplitwise: (payload: any) =>
    api.post('/export/import-splitwise', payload, { timeout: 180000 }),
};

