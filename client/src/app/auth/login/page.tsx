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
  AUTH_INPUT_CONTAINER_CLS,
  AUTH_INPUT_TEXT_CLS,
  AUTH_PRIMARY_BTN_CLS,
  AUTH_SECONDARY_BTN_CLS,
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
    return 'Google sign-in was cancelled. Try again or sign in with your email and password.';
  }
  if (errorCode === 'callback_failed') {
    return errorDescription
      ? `Sign-in could not be completed (${errorDescription}). Please try again or use email and password.`
      : 'Could not verify your Google sign-in session. Please try again or use email and password.';
  }
  if (errorDescription) {
    return `Sign-in failed (${errorCode}): ${errorDescription}`;
  }
  return `Sign-in returned an error (${errorCode}). Please try again or use email and password.`;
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

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setError('Enter a valid email address.');
      return;
    }

    setLoading(true);
    const result = await signIn(trimmedEmail, password);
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
      <AuthSplitShell badgeText="Sign in">
        <div className="mb-5">
          <h1 className="text-[24px] font-bold tracking-[-0.02em] text-[#F3F6F1]">
            Welcome back
          </h1>
          <p className="mt-1 text-[13.5px] text-[#C8DBD3]">
            Sign in to view your groups, balances, and UPI settlements.
          </p>
        </div>

        {isVerified && (
          <div
            role="status"
            className="mb-4 flex items-start gap-2.5 rounded-xl bg-[#0F201B] border border-[#3AE0A5]/35 px-3.5 py-2.5 text-[12.5px] text-[#3AE0A5]"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>Email verified. You can now sign in to your account.</span>
          </div>
        )}

        {isReset && (
          <div
            role="status"
            className="mb-4 flex items-start gap-2.5 rounded-xl bg-[#0F201B] border border-[#3AE0A5]/35 px-3.5 py-2.5 text-[12.5px] text-[#3AE0A5]"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>Password updated. Please sign in with your new password.</span>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mb-4 flex items-start justify-between gap-2 rounded-xl bg-[#FF7A6B]/12 border border-[#FF7A6B]/40 px-3.5 py-2 text-[12.5px] text-[#FFB4AB]"
          >
            <div className="flex items-start gap-2 pt-1">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-[#FF7A6B]" aria-hidden="true" />
              <span className="leading-relaxed">{error}</span>
            </div>
            <button
              type="button"
              onClick={() => setError('')}
              aria-label="Dismiss error"
              className="min-h-[44px] px-2 text-[12px] font-semibold text-[#FFB4AB] hover:text-[#F3F6F1] shrink-0 cursor-pointer"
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
          className={`w-full h-11 justify-center rounded-lg text-sm font-semibold ${AUTH_SECONDARY_BTN_CLS}`}
        >
          {!googleLoading && <GoogleGlyph />}
          <span>Continue with Google</span>
        </Button>

        {/* Divider */}
        <div className="my-5 flex items-center gap-3">
          <div className="h-px flex-1 bg-[rgba(243,246,241,0.1)]" />
          <span className="text-[12px] font-medium text-[#93AFA3]">Or with email</span>
          <div className="h-px flex-1 bg-[rgba(243,246,241,0.1)]" />
        </div>

        {/* Email & Password Form */}
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="email" className="block text-[12.5px] font-medium text-[#C8DBD3]">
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
              leadingIcon={<Mail className="h-4 w-4 text-[#93AFA3]" aria-hidden="true" />}
              containerClassName={AUTH_INPUT_CONTAINER_CLS}
              className={AUTH_INPUT_TEXT_CLS}
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="password" className="block text-[12.5px] font-medium text-[#C8DBD3]">
                Password
              </label>
              <Link
                href="/auth/forgot-password"
                className="inline-flex min-h-[44px] -my-3 items-center px-1 text-[12.5px] font-medium text-[#3AE0A5] hover:underline"
              >
                Forgot password?
              </Link>
            </div>
            <Input
              id="password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              leadingIcon={<Lock className="h-4 w-4 text-[#93AFA3]" aria-hidden="true" />}
              containerClassName={AUTH_INPUT_CONTAINER_CLS}
              className={AUTH_INPUT_TEXT_CLS}
              trailingElement={
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="flex h-10 w-10 items-center justify-center rounded-lg text-[#93AFA3] hover:text-[#F3F6F1] hover:bg-white/[0.06] transition-colors cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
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
            className={`w-full h-11 rounded-lg text-sm font-semibold ${AUTH_PRIMARY_BTN_CLS}`}
          >
            <span>Sign in</span>
            {!loading && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
          </Button>
        </form>

        <div className="mt-4 text-center">
          <p className="text-[13px] text-[#C8DBD3]">
            New to Owino?{' '}
            <Link
              href={`/auth/signup${
                redirectTarget !== '/dashboard'
                  ? `?redirect=${encodeURIComponent(redirectTarget)}`
                  : ''
              }`}
              className="inline-flex min-h-[44px] items-center font-semibold text-[#3AE0A5] hover:underline"
            >
              Create free account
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
