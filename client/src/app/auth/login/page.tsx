'use client';

import React, { useState, useEffect, useMemo, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Mail,
} from 'lucide-react';
import { useAuth, sanitizeInternalRedirect } from '@/providers/AuthProvider';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import AuthSuccessOverlay from '@/components/auth/AuthSuccessOverlay';
import {
  AuthLoadingFallback,
  AuthSplitShell,
  GoogleGlyph,
} from '@/app/auth/_components/AuthShell';

function formatOAuthQueryError(
  errorCode: string | null,
  errorDescription: string | null
): string {
  if (!errorCode) return '';
  if (errorCode === 'access_denied') {
    return 'Google sign-in was cancelled. You can retry Google sign-in or sign in with your email and password.';
  }
  if (errorCode === 'callback_failed') {
    return errorDescription
      ? `OAuth sign-in failed (${errorDescription}). Ensure this origin's /auth/callback URL is allowed in Supabase Auth settings, or sign in with email and password.`
      : 'Could not verify your OAuth session. Check that this URL is listed in Supabase Redirect URLs or sign in with your email and password.';
  }
  if (errorDescription) {
    return `Sign-in failed (${errorCode}): ${errorDescription}`;
  }
  return `Authentication returned an error (${errorCode}). Please try again or use Email & Password.`;
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawRedirect = searchParams.get('redirect');
  const redirectTarget = useMemo(
    () => sanitizeInternalRedirect(rawRedirect) || '/dashboard',
    [rawRedirect]
  );

  const isVerified = searchParams.get('verified') === 'true';
  const isReset = searchParams.get('reset') === 'true';
  const queryErrorCode = searchParams.get('error');
  const queryErrorDesc = searchParams.get('error_description');

  const { signIn, signInWithGoogle, user, loading: authLoading } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [signedInSuccess, setSignedInSuccess] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState(() =>
    formatOAuthQueryError(queryErrorCode, queryErrorDesc)
  );

  useEffect(() => {
    const queryMsg = formatOAuthQueryError(queryErrorCode, queryErrorDesc);
    if (queryMsg) {
      setError(queryMsg);
    }
  }, [queryErrorCode, queryErrorDesc]);

  const effectiveRedirect = useMemo(() => {
    try {
      const pendingInvite =
        typeof window !== 'undefined'
          ? localStorage.getItem('fairshare_pending_invite')
          : null;
      if (pendingInvite) return `/friends?invite=${encodeURIComponent(pendingInvite)}`;
    } catch {}
    return redirectTarget;
  }, [redirectTarget]);

  useEffect(() => {
    if (!authLoading && user && !signedInSuccess) {
      router.push(effectiveRedirect);
    }
  }, [user, authLoading, signedInSuccess, router, effectiveRedirect]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    const result = await signIn(email.trim(), password);
    if (result.error) {
      setError(result.error);
      setLoading(false);
      return;
    }

    setSignedInSuccess(true);
    setLoading(false);
  };

  const handleGoogleLogin = async () => {
    setError('');
    setGoogleLoading(true);
    const { error: oauthErr } = await signInWithGoogle(redirectTarget);
    if (oauthErr) {
      setError(oauthErr);
      setGoogleLoading(false);
    }
  };

  return (
    <>
    <AuthSuccessOverlay
      visible={signedInSuccess}
      title="Welcome back"
      subtitle="Opening your Owino ledger..."
      onComplete={() => router.push(effectiveRedirect)}
    />
    <AuthSplitShell badgeText="Free Forever">
      <div className="mb-5">
        <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#F5F5F7]">
          Welcome back
        </h1>
        <p className="mt-1 text-xs sm:text-[13px] text-[#A1A1AA]">
          Sign in to manage groups, splits, and direct UPI settlements.
        </p>
      </div>

      {isVerified && (
        <div
          role="status"
          className="mb-4 flex items-start gap-2.5 rounded-xl bg-[#10B981]/12 border border-[#10B981]/30 px-3.5 py-2.5 text-xs text-[#34D399]"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
          <span>Email verified. You can now sign in to your account.</span>
        </div>
      )}

      {isReset && (
        <div
          role="status"
          className="mb-4 flex items-start gap-2.5 rounded-xl bg-[#10B981]/12 border border-[#10B981]/30 px-3.5 py-2.5 text-xs text-[#34D399]"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
          <span>Password updated. Please sign in with your new password.</span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mb-4 flex items-start justify-between gap-2.5 rounded-xl bg-[#FB7185]/12 border border-[#FB7185]/35 px-3.5 py-2.5 text-xs text-[#FDA4AF]"
        >
          <div className="flex items-start gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-[#FB7185]" />
            <span className="leading-relaxed">{error}</span>
          </div>
          <button
            type="button"
            onClick={() => setError('')}
            aria-label="Dismiss error"
            className="text-[11px] font-semibold text-[#FDA4AF] hover:text-white shrink-0 px-1 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Google SSO */}
      <Button
        type="button"
        variant="secondary"
        size="lg"
        loading={googleLoading}
        onClick={handleGoogleLogin}
        className="w-full h-10 sm:h-11 justify-center rounded-lg bg-[#141418] border-white/[0.12] hover:bg-[#1B1B21] hover:border-white/[0.22] text-sm font-semibold"
      >
        {!googleLoading && <GoogleGlyph />}
        <span>Continue with Google</span>
      </Button>

      {/* Divider */}
      <div className="my-5 flex items-center gap-3">
        <div className="h-px flex-1 bg-white/[0.08]" />
        <span className="text-[10px] font-bold uppercase tracking-wider text-[#71717A]">
          or with email
        </span>
        <div className="h-px flex-1 bg-white/[0.08]" />
      </div>

      {/* Email & Password Form */}
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div className="space-y-1.5">
          <label
            htmlFor="email"
            className="block text-xs font-semibold text-[#B4B4BC]"
          >
            Email address
          </label>
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="name@example.com"
            autoFocus
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            leadingIcon={<Mail className="h-4 w-4" />}
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label
              htmlFor="password"
              className="block text-xs font-semibold text-[#B4B4BC]"
            >
              Password
            </label>
            <Link
              href="/auth/forgot-password"
              className="text-xs font-semibold text-[#34D399] hover:text-[#10B981] hover:underline py-1"
            >
              Forgot password?
            </Link>
          </div>
          <Input
            id="password"
            name="password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="current-password"
            placeholder="••••••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            leadingIcon={<Lock className="h-4 w-4" />}
            trailingElement={
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-[#8A8A94] hover:text-[#F5F5F7] hover:bg-white/[0.06] transition-colors cursor-pointer"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            }
          />
        </div>

        <Button
          type="submit"
          variant="primary"
          size="lg"
          loading={loading}
          disabled={loading || !email.trim() || !password}
          className="w-full h-10 sm:h-11 rounded-lg text-sm font-bold"
        >
          <span>Sign In</span>
          {!loading && <ArrowRight className="h-4 w-4" />}
        </Button>
      </form>

      <div className="mt-5 text-center">
        <p className="text-xs text-[#A1A1AA]">
          Don&apos;t have an account?{' '}
          <Link
            href={`/auth/signup${
              redirectTarget !== '/dashboard'
                ? `?redirect=${encodeURIComponent(redirectTarget)}`
                : ''
            }`}
            className="font-bold text-[#34D399] hover:text-[#10B981] hover:underline"
          >
            Sign up free
          </Link>
        </p>
      </div>
    </AuthSplitShell>
    </>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<AuthLoadingFallback />}>
      <LoginForm />
    </Suspense>
  );
}
