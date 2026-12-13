'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

/**
 * Preserves legacy root-URL OAuth hash capture and canonical EC2 hostname redirect
 * without delaying SSR rendering of the public landing page.
 */
export default function OAuthHashRedirect() {
  const router = useRouter();

  useEffect(() => {
    if (typeof window === 'undefined') return;

    if (window.location.hostname === '16.192.15.202') {
      window.location.replace(
        `https://16.192.15.202.sslip.io${window.location.pathname}${window.location.search}${window.location.hash}`
      );
      return;
    }

    const hash = window.location.hash;
    const hadAuthHash =
      hash &&
      (hash.includes('access_token') || hash.includes('refresh_token') || hash.includes('type='));

    if (!hadAuthHash) return;

    if (hash.includes('type=recovery')) {
      router.replace('/auth/reset-password');
      return;
    }

    let cancelled = false;
    let subscription: { unsubscribe: () => void } | null = null;

    const handleHashSession = async () => {
      const { supabase } = await import('@/lib/supabase');
      if (cancelled) return;
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (session) {
        router.replace('/dashboard');
        return;
      }
      const { data } = supabase.auth.onAuthStateChange((event, nextSession) => {
        if (
          nextSession &&
          (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'INITIAL_SESSION')
        ) {
          router.replace('/dashboard');
        }
      });
      subscription = data.subscription;
    };

    void handleHashSession();

    return () => {
      cancelled = true;
      subscription?.unsubscribe();
    };
  }, [router]);

  return null;
}
