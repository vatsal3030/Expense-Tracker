'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Loader2, ShieldCheck } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import {
  AUTH_REDIRECT_STORAGE_KEY,
  OAUTH_ORIGIN_STORAGE_KEY,
  sanitizeInternalRedirect,
} from '@/providers/AuthProvider';
import BrandLogo from '@/components/brand/BrandLogo';
import AuthSuccessOverlay from '@/components/auth/AuthSuccessOverlay';

function isAllowedDevOrCanonicalOrigin(origin: string): boolean {
  try {
    const parsed = new URL(origin);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
    const host = parsed.hostname;
    return (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === 'owino-app.vercel.app' ||
      host === 'owino-rose.vercel.app' ||
      host === '13-60-225-165.sslip.io' ||
      (host.startsWith('owino-') && host.endsWith('-vatsal3030s-projects.vercel.app')) ||
      host.endsWith('.local') ||
      /^192\.168\.\d+\.\d+$/.test(host) ||
      /^10\.\d+\.\d+\.\d+$/.test(host) ||
      /^172\.(1[6-9]|2\d|3[01])\.\d+\.\d+$/.test(host)
    );
  } catch {
    return false;
  }
}

export default function AuthCallbackPage() {
  const router = useRouter();
  const [stalled, setStalled] = useState(false);
  const [nextRoute, setNextRoute] = useState<string | null>(null);

  useEffect(() => {
    const stallTimer = setTimeout(() => setStalled(true), 8000);

    const handleCallback = async () => {
      try {
        if (typeof window !== 'undefined') {
          let oauthOrigin: string | null = null;
          try {
            oauthOrigin = localStorage.getItem(OAUTH_ORIGIN_STORAGE_KEY);
          } catch {}

          if (
            oauthOrigin &&
            oauthOrigin !== window.location.origin &&
            isAllowedDevOrCanonicalOrigin(oauthOrigin)
          ) {
            try {
              localStorage.removeItem(OAUTH_ORIGIN_STORAGE_KEY);
            } catch {}
            window.location.replace(
              `${oauthOrigin}${window.location.pathname}${window.location.search}${window.location.hash}`
            );
            return;
          }

          try {
            localStorage.removeItem(OAUTH_ORIGIN_STORAGE_KEY);
          } catch {}
        }

        let isRecovery = false;
        let code: string | null = null;
        let oauthError: string | null = null;
        let oauthErrorDescription: string | null = null;

        if (typeof window !== 'undefined') {
          const searchParams = new URLSearchParams(window.location.search);
          const hashParams = new URLSearchParams(
            window.location.hash.startsWith('#') ? window.location.hash.substring(1) : window.location.hash
          );

          oauthError = searchParams.get('error') || hashParams.get('error');
          oauthErrorDescription =
            searchParams.get('error_description') || hashParams.get('error_description');

          if (oauthError) {
            try {
              localStorage.removeItem(AUTH_REDIRECT_STORAGE_KEY);
            } catch {}
            const params = new URLSearchParams({ error: oauthError });
            if (oauthErrorDescription) params.set('error_description', oauthErrorDescription);
            router.replace(`/auth/login?${params.toString()}`);
            return;
          }

          if (searchParams.get('type') === 'recovery' || hashParams.get('type') === 'recovery') {
            isRecovery = true;
          }

          code = searchParams.get('code');
        }

        // Wait for Supabase's detectSessionInUrl initialization before explicit exchange fallback
        const {
          data: { session: initialSession },
          error: initialError,
        } = await supabase.auth.getSession();

        let activeSession = initialSession;

        if (!activeSession && code) {
          const { data: exchangeData, error: exchangeError } =
            await supabase.auth.exchangeCodeForSession(code);
          if (exchangeError) {
            console.error('Auth PKCE exchange error:', exchangeError);
            router.replace(
              `/auth/login?error=callback_failed&error_description=${encodeURIComponent(
                exchangeError.message
              )}`
            );
            return;
          }
          activeSession = exchangeData.session;
        }

        if (initialError && !activeSession) {
          console.error('Auth callback session error:', initialError);
          router.replace(
            `/auth/login?error=callback_failed&error_description=${encodeURIComponent(
              initialError.message
            )}`
          );
          return;
        }

        let savedRedirect: string | null = null;
        let pendingInvite: string | null = null;
        try {
          savedRedirect = sanitizeInternalRedirect(localStorage.getItem(AUTH_REDIRECT_STORAGE_KEY));
          localStorage.removeItem(AUTH_REDIRECT_STORAGE_KEY);
          pendingInvite = localStorage.getItem('fairshare_pending_invite');
        } catch {}

        if (isRecovery) {
          router.replace('/auth/reset-password');
          return;
        }

        if (activeSession) {
          if (pendingInvite && pendingInvite !== activeSession.user.id) {
            setNextRoute(`/friends?invite=${encodeURIComponent(pendingInvite)}`);
            return;
          }
          setNextRoute(savedRedirect || '/dashboard');
        } else {
          router.replace('/auth/login?verified=true');
        }
      } catch (err) {
        console.error('Auth callback exception:', err);
        router.replace('/auth/login?error=callback_failed');
      }
    };

    handleCallback();
    return () => clearTimeout(stallTimer);
  }, [router]);

  return (
    <>
    <AuthSuccessOverlay
      visible={Boolean(nextRoute)}
      title="You're signed in"
      subtitle="Syncing your workspace..."
      onComplete={() => {
        if (nextRoute) router.replace(nextRoute);
      }}
    />
    <div className="relative min-h-[100dvh] w-full bg-[#12100E] text-[#F5F1EB] flex items-center justify-center px-4 overflow-hidden">
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[520px] h-[320px] rounded-full bg-[#146348]/[0.22] blur-[120px]" />
      </div>

      <div className="relative z-10 w-full max-w-sm rounded-2xl bg-[#1A1613]/82 backdrop-blur-xl border border-[rgba(245,238,228,0.14)] p-6 text-center shadow-[0_24px_56px_-18px_rgba(6,5,4,0.82)]">
        <div className="flex justify-center mb-4">
          <BrandLogo size="sm" asLink={false} textColor="text-[#F5F1EB]" />
        </div>

        <div className="mx-auto mb-3.5 flex h-11 w-11 items-center justify-center rounded-lg bg-[#1F1B17] border border-[#3AE0A5]/30 text-[#3AE0A5]">
          <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
        </div>

        <h1 className="text-base font-bold tracking-tight text-[#F5F1EB] mb-1">
          Completing sign-in
        </h1>
        <p className="text-[13px] text-[#C8BEB3] leading-relaxed mb-4">
          Verifying your session and opening your ledger...
        </p>

        <div className="inline-flex items-center gap-1.5 rounded-md bg-[#1F1B17] border border-[rgba(245,238,228,0.1)] px-2.5 py-1 text-[11.5px] text-[#9A8E82]">
          <ShieldCheck className="h-3.5 w-3.5 text-[#3AE0A5]" aria-hidden="true" />
          <span>Verifying your sign-in securely</span>
        </div>

        {stalled && (
          <div className="mt-4 pt-3.5 border-t border-[rgba(245,238,228,0.1)]">
            <Link
              href="/auth/login"
              className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-[#1F1B17] border border-[rgba(245,238,228,0.16)] px-4 text-[13px] font-semibold text-[#F5F1EB] hover:bg-[#26211D] transition-colors"
            >
              Taking too long? Return to Sign in
            </Link>
          </div>
        )}
      </div>
    </div>
    </>
  );
}
