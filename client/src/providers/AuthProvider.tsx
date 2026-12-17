'use client';

import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import { User, Session } from '@supabase/supabase-js';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import { clearApiEtagCache, getApiBaseUrl, setApiActiveUserId } from '@/lib/api';
import { clearAllUserCaches } from '@/lib/normalizers';
import {
  allowQueryCachePersistence,
  clearAllClientSessionState,
  hydrateQueryCacheForUser,
} from '@/providers/QueryProvider';

interface UserProfile {
  id: string;
  email: string;
  name: string;
  username?: string | null;
  avatarUrl: string | null;
  phone: string | null;
  defaultCurrency: string;
  timezone: string;
  isAdmin?: boolean;
  preferences?: Record<string, unknown> | null;
}

interface AuthContextType {
  user: User | null;
  profile: UserProfile | null;
  session: Session | null;
  loading: boolean;
  signUp: (email: string, password: string, name: string, meta?: { agreedToTerms?: boolean }) => Promise<{ error: string | null }>;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signInWithGoogle: (redirectPath?: string) => Promise<{ error: string | null }>;
  signInWithGithub: (redirectPath?: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  updateProfileOptimistic: (patch: Partial<UserProfile>) => UserProfile | null;
  resetPasswordForEmail: (email: string) => Promise<{ error: string | null }>;
  updatePassword: (password: string) => Promise<{ error: string | null }>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AUTH_REDIRECT_STORAGE_KEY = 'fairshare_auth_redirect';
export const OAUTH_ORIGIN_STORAGE_KEY = 'fairshare_oauth_origin';

/**
 * Validates that a post-auth redirect target is strictly a safe app-internal path.
 */
export function sanitizeInternalRedirect(raw?: string | null): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.startsWith('/\\')) {
    return null;
  }
  if (trimmed === '/' || trimmed.startsWith('/#') || trimmed.startsWith('/auth')) {
    return null;
  }
  return trimmed;
}

function syncAuthCookie(token: string | null, expiresIn = 3600 * 24 * 7) {
  if (typeof document === 'undefined') return;
  if (token) {
    document.cookie = `sb-auth-token=${encodeURIComponent(token)}; path=/; max-age=${expiresIn}; SameSite=Lax`;
  } else {
    document.cookie = 'sb-auth-token=; path=/; max-age=0; SameSite=Lax';
  }
}

export const getCanonicalOrigin = (): string => {
  if (typeof window !== 'undefined') {
    // Always preserve exact runtime origin (Vercel, localhost, LAN IP, EC2)
    return window.location.origin;
  }
  return (
    process.env.NEXT_PUBLIC_APP_URL ||
    (process.env.NODE_ENV === 'development'
      ? 'http://localhost:3000'
      : 'https://owino-app.vercel.app')
  );
};

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  const userRef = useRef<User | null>(null);
  const sessionRef = useRef<Session | null>(null);

  const fetchProfile = useCallback(async (accessToken: string) => {
    try {
      const baseUrl = getApiBaseUrl();
      const res = await fetch(`${baseUrl}/auth/me`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (res.ok) {
        const data = await res.json();
        if (data.success && data.data) {
          const nextUid = data.data?.id ? String(data.data.id) : null;
          try {
            const prevStoredUid = localStorage.getItem('owino_active_uid');
            if (prevStoredUid && nextUid && prevStoredUid !== nextUid) {
              clearAllClientSessionState();
            }
          } catch {}
          allowQueryCachePersistence();
          setProfile(data.data);
          if (nextUid) {
            setApiActiveUserId(nextUid);
          }
          try {
            localStorage.setItem('fairshare_user_profile', JSON.stringify(data.data));
            if (nextUid) {
              localStorage.setItem('owino_active_uid', nextUid);
              hydrateQueryCacheForUser(nextUid);
            }
          } catch {}
        }
      }
    } catch (error) {
      console.error('Failed to fetch profile:', error);
    }
  }, []);

  useEffect(() => {
    // Restore cached profile and query cache immediately on client mount
    try {
      const saved = localStorage.getItem('fairshare_user_profile');
      if (saved) {
        const parsed = JSON.parse(saved);
        setProfile(parsed);
        if (parsed?.id) {
          localStorage.setItem('owino_active_uid', String(parsed.id));
          hydrateQueryCacheForUser(String(parsed.id));
        }
      }
    } catch {}

    // Get initial session quickly from local storage
    const initAuth = async () => {
      try {
        const { data: { session: currentSession } } = await supabase.auth.getSession();
        sessionRef.current = currentSession;
        setSession(currentSession);
        userRef.current = currentSession?.user ?? null;
        setUser(currentSession?.user ?? null);
        syncAuthCookie(currentSession?.access_token || null, currentSession?.expires_in);

        // Fetch fresh profile in the background without blocking UI initialization
        if (currentSession?.access_token) {
          allowQueryCachePersistence();
          fetchProfile(currentSession.access_token);
        } else {
          // No active session — purge any stale cached profile/query snapshots
          clearAllClientSessionState();
          setProfile(null);
        }
      } catch (error) {
        console.error('Auth init error:', error);
      } finally {
        setLoading(false);
      }
    };

    initAuth();

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, newSession) => {
        const prevUserId = userRef.current?.id;
        const nextUserId = newSession?.user?.id;

        // User signed out
        if (event === 'SIGNED_OUT' || !nextUserId) {
          syncAuthCookie(null);
          clearAllUserCaches();
          clearAllClientSessionState();
          userRef.current = null;
          sessionRef.current = null;
          setUser(null);
          setProfile(null);
          setSession(null);
          return;
        }

        // Account switch: immediately wipe previous user's cache, filters, drafts & SW caches
        if (prevUserId && nextUserId && prevUserId !== nextUserId) {
          clearAllUserCaches();
          clearAllClientSessionState();
          setProfile(null);
        }

        allowQueryCachePersistence();

        // Keep current session token fresh in state & ref
        sessionRef.current = newSession;
        setSession(newSession);
        syncAuthCookie(newSession?.access_token || null, newSession?.expires_in);

        // If the user identity is the same (e.g. tab switch, window focus, periodic token refresh)
        if (prevUserId === nextUserId) {
          // DO NOT call setUser(...) with a new object instance or re-fetch profile!
          // This keeps the user & profile references completely stable across tab switches,
          // preventing all pages from re-rendering and re-fetching.
          return;
        }

        // Only when the user actually changed (e.g. newly signed in user)
        userRef.current = newSession.user;
        setUser(newSession.user);

        if (newSession.access_token) {
          await fetchProfile(newSession.access_token);
        } else {
          setProfile(null);
        }
      }
    );

    return () => subscription.unsubscribe();
  }, [fetchProfile]);

  const signUp = async (
    email: string,
    password: string,
    name: string,
    meta?: { agreedToTerms?: boolean }
  ) => {
    if (!isSupabaseConfigured()) {
      return {
        error:
          'Supabase API key is missing. Please copy your anon public key from Supabase Dashboard (Project Settings > API) and paste it into client/.env.local.',
      };
    }
    try {
      const emailRedirectTo = typeof window !== 'undefined'
        ? `${getCanonicalOrigin()}/auth/callback`
        : undefined;
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: name,
            agreed_to_terms: meta?.agreedToTerms ?? true,
            terms_accepted_at: new Date().toISOString(),
            terms_version: '2026.1',
          },
          emailRedirectTo,
        },
      });

      if (error) {
        if (error.message.includes('API key') || error.message.includes('401')) {
          return {
            error:
              'Invalid Supabase API key. Please check your NEXT_PUBLIC_SUPABASE_ANON_KEY in client/.env.local (from Supabase Dashboard > Settings > API).',
          };
        }
        return { error: error.message };
      }
      return { error: null };
    } catch {
      return { error: 'An unexpected error occurred during signup.' };
    }
  };

  const signIn = async (email: string, password: string) => {
    if (!isSupabaseConfigured()) {
      return {
        error:
          'Supabase API key is missing. Please copy your anon public key from Supabase Dashboard (Project Settings > API) and paste it into client/.env.local.',
      };
    }
    try {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        if (error.message.includes('API key') || error.message.includes('401')) {
          return {
            error:
              'Invalid Supabase API key. Please check your NEXT_PUBLIC_SUPABASE_ANON_KEY in client/.env.local.',
          };
        }
        return { error: error.message };
      }
      return { error: null };
    } catch {
      return { error: 'An unexpected error occurred during sign in.' };
    }
  };

  const signInWithOAuthProvider = async (
    provider: 'google' | 'github',
    redirectPath?: string
  ): Promise<{ error: string | null }> => {
    const providerLabel = provider === 'google' ? 'Google' : 'GitHub';
    if (!isSupabaseConfigured()) {
      return {
        error:
          'Supabase API key is missing. Please copy your anon public key from Supabase Dashboard (Project Settings > API) and paste it into client/.env.local.',
      };
    }
    try {
      let origin = getCanonicalOrigin();
      if (typeof window !== 'undefined') {
        const currentOrigin = window.location.origin;
        origin = currentOrigin;

        try {
          localStorage.setItem(OAUTH_ORIGIN_STORAGE_KEY, currentOrigin);
          const candidate =
            redirectPath ?? new URLSearchParams(window.location.search).get('redirect');
          const safeRedirect = sanitizeInternalRedirect(candidate);
          if (safeRedirect) {
            localStorage.setItem(AUTH_REDIRECT_STORAGE_KEY, safeRedirect);
          } else {
            localStorage.removeItem(AUTH_REDIRECT_STORAGE_KEY);
          }
        } catch {}
      }

      const redirectUrl = `${origin}/auth/callback`;
      const { error } = await supabase.auth.signInWithOAuth({
        provider,
        options: { redirectTo: redirectUrl },
      });
      if (error) {
        if (error.message.includes('not enabled') || error.message.includes('validation_failed')) {
          return {
            error: `${providerLabel} Sign-in is not enabled or ${redirectUrl} is not configured in Supabase Redirect URLs. Verify Authentication > Providers > ${providerLabel} and URL Configuration, or use Email & Password instead.`,
          };
        }
        return { error: error.message };
      }
      return { error: null };
    } catch {
      return { error: `${providerLabel} sign-in failed. Please use Email & Password.` };
    }
  };

  const signInWithGoogle = (redirectPath?: string) => signInWithOAuthProvider('google', redirectPath);

  const signInWithGithub = (redirectPath?: string) => signInWithOAuthProvider('github', redirectPath);

  const resetPasswordForEmail = async (email: string) => {
    if (!isSupabaseConfigured()) {
      return {
        error:
          'Supabase API key is missing. Please configure client/.env.local.',
      };
    }
    try {
      const redirectTo = typeof window !== 'undefined'
        ? `${getCanonicalOrigin()}/auth/callback?type=recovery`
        : undefined;
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo,
      });
      if (error) return { error: error.message };
      return { error: null };
    } catch (err: unknown) {
      return { error: err instanceof Error ? err.message : 'Failed to send password reset email.' };
    }
  };

  const updatePassword = async (password: string) => {
    if (!isSupabaseConfigured()) {
      return {
        error:
          'Supabase API key is missing. Please configure client/.env.local.',
      };
    }
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) return { error: error.message };
      return { error: null };
    } catch (err: unknown) {
      return { error: err instanceof Error ? err.message : 'Failed to update password.' };
    }
  };

  const signOut = async () => {
    syncAuthCookie(null);
    clearAllUserCaches();
    clearAllClientSessionState();

    if (typeof window !== 'undefined') {
      try {
        window.dispatchEvent(new Event('owino:logout'));
      } catch {}
    }

    try {
      await Promise.race([
        supabase.auth.signOut({ scope: 'local' }),
        new Promise<void>((resolve) => setTimeout(resolve, 2500)),
      ]);
    } catch {
      // Never block logout on offline/flaky mobile network
    } finally {
      userRef.current = null;
      sessionRef.current = null;
      setUser(null);
      setProfile(null);
      setSession(null);
      if (typeof window !== 'undefined' && !window.location.pathname.startsWith('/auth')) {
        window.location.replace('/auth/login');
      }
    }
  };

  const refreshProfile = async () => {
    if (session?.access_token) {
      clearApiEtagCache();
      await fetchProfile(session.access_token);
    }
  };

  const updateProfileOptimistic = useCallback((patch: Partial<UserProfile>): UserProfile | null => {
    let previous: UserProfile | null = null;
    setProfile((curr) => {
      previous = curr;
      const next: UserProfile = {
        id: curr?.id || userRef.current?.id || '',
        email: curr?.email || userRef.current?.email || '',
        name: curr?.name || 'User',
        username: curr?.username ?? null,
        avatarUrl: curr?.avatarUrl ?? null,
        phone: curr?.phone ?? null,
        defaultCurrency: curr?.defaultCurrency || 'INR',
        timezone: curr?.timezone || 'Asia/Kolkata',
        isAdmin: curr?.isAdmin,
        preferences: curr?.preferences ?? null,
        ...patch,
      };
      try {
        localStorage.setItem('fairshare_user_profile', JSON.stringify(next));
      } catch {}
      return next;
    });
    return previous;
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        session,
        loading,
        signUp,
        signIn,
        signInWithGoogle,
        signInWithGithub,
        signOut,
        refreshProfile,
        updateProfileOptimistic,
        resetPasswordForEmail,
        updatePassword,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
