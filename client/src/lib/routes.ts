/**
 * Owino / FairShare Centralized Route Map
 * Single source of truth for all application URLs and dynamic route generators.
 */

export const routes = {
  home: '/',
  dashboard: '/dashboard',
  spending: '/spending',
  pulse: '/pulse',
  pulseSetup: '/pulse/setup',
  leaks: '/spending/leaks',
  expenses: '/expenses',
  expenseNew: '/expenses/new',
  expenseDetail: (id: string) => `/expenses/${id}`,
  expenseEdit: (id: string, groupId?: string) =>
    groupId ? `/expenses/${id}/edit?groupId=${groupId}` : `/expenses/${id}/edit`,
  splitBill: '/expenses/split-bill',
  groups: '/groups',
  groupDetail: (id: string, tab?: string) => (tab ? `/groups/${id}?tab=${tab}` : `/groups/${id}`),
  groupJoin: (id: string) => `/groups/join/${id}`,
  settlements: '/settlements',
  friends: '/friends',
  analytics: '/analytics',
  reports: '/reports',
  fairscore: '/fairscore',
  budgets: '/budgets',
  recurring: '/recurring',
  currency: '/currency',
  activity: '/activity',
  notifications: '/notifications',
  onboarding: '/onboarding',
  settings: (tab?: string) => (tab ? `/settings?tab=${tab}` : '/settings'),
  auth: {
    login: '/auth/login',
    signup: '/auth/signup',
    forgotPassword: '/auth/forgot-password',
    resetPassword: '/auth/reset-password',
    callback: '/auth/callback',
  },
  designSystemMotion: '/design-system/motion',
} as const;

export type AppRoutes = typeof routes;
