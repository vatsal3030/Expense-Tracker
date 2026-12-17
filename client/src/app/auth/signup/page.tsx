'use client';

import React, { useState, useEffect, useMemo, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  AlertCircle,
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  Lock,
  Mail,
  User,
} from 'lucide-react';
import { useAuth, sanitizeInternalRedirect } from '@/providers/AuthProvider';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import ResultMark from '@/components/feedback/ResultMark';
import {
  AUTH_INPUT_CONTAINER_CLS,
  AUTH_INPUT_TEXT_CLS,
  AUTH_PRIMARY_BTN_CLS,
  AUTH_SECONDARY_BTN_CLS,
  AuthLoadingFallback,
  AuthSplitShell,
  GoogleGlyph,
} from '@/app/auth/_components/AuthShell';

function SignupForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const refCode = searchParams?.get('ref');
  const rawRedirect = searchParams?.get('redirect');
  const redirectTarget = useMemo(
    () => sanitizeInternalRedirect(rawRedirect) || '/dashboard',
    [rawRedirect]
  );

  const { signUp, signInWithGoogle, user, loading: authLoading } = useAuth();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const [consentInsights, setConsentInsights] = useState(true);
  const [showDpdpDetails, setShowDpdpDetails] = useState(false);

  useEffect(() => {
    if (refCode) {
      try {
        localStorage.setItem('fairshare_pending_invite', refCode);
      } catch {}
    }
  }, [refCode]);

  useEffect(() => {
    if (!authLoading && user) {
      if (refCode && refCode !== user.id) {
        router.push(`/friends?invite=${encodeURIComponent(refCode)}`);
      } else {
        router.push(redirectTarget);
      }
    }
  }, [user, authLoading, router, refCode, redirectTarget]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!name.trim()) {
      setError('Enter your full name.');
      return;
    }

    if (!email.trim() || !email.includes('@')) {
      setError('Enter a valid email address.');
      return;
    }

    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    if (!agreedToTerms) {
      setError('Please accept the Terms of Service and Privacy Policy to create an account.');
      return;
    }

    setLoading(true);
    const result = await signUp(email.trim(), password, name.trim(), { agreedToTerms: true });

    if (result.error) {
      setError(result.error);
      setLoading(false);
      return;
    }

    try {
      localStorage.setItem(
        'fairshare_terms_consent',
        JSON.stringify({
          agreed: true,
          version: '2026.2',
          agreedAt: new Date().toISOString(),
          email: email.trim().toLowerCase(),
          scopes: {
            essentialLedger: true,
            analyticsInsights: consentInsights,
            upiDeepLinks: true,
          },
          pendingSync: true,
        })
      );
    } catch {}
    setSuccess(true);
    setLoading(false);
  };

  const handleGoogleSignup = async () => {
    setError('');
    if (!agreedToTerms) {
      setError('Please accept the Terms of Service and Privacy Policy before continuing with Google.');
      return;
    }
    try {
      localStorage.setItem(
        'fairshare_terms_consent',
        JSON.stringify({
          agreed: true,
          version: '2026.2',
          agreedAt: new Date().toISOString(),
          provider: 'google',
          scopes: {
            essentialLedger: true,
            analyticsInsights: consentInsights,
            upiDeepLinks: true,
          },
          pendingSync: true,
        })
      );
    } catch {}
    setGoogleLoading(true);
    const res = await signInWithGoogle(redirectTarget);
    if (res.error) {
      setError(res.error);
      setGoogleLoading(false);
    }
  };

  return (
    <AuthSplitShell
      badgeText="Free account"
      footerNote="Secured by Supabase Auth · Encrypted over HTTPS"
    >
      <div className="mb-5">
        <h1 className="text-[24px] font-bold tracking-[-0.02em] text-[#F3F4F6]">
          {success ? 'Check your email' : 'Create your account'}
        </h1>
        <p className="mt-1 text-[13.5px] text-[#A1A9AD]">
          {success
            ? `We sent an activation link to ${email}`
            : 'Split group expenses and track your real spend with no ads.'}
        </p>
      </div>

      {success ? (
        <div className="py-3 text-center space-y-5">
          <div className="flex justify-center">
            <ResultMark status="success" size={76} />
          </div>

          <p className="text-[13.5px] text-[#A1A9AD] leading-relaxed">
            Click the confirmation link sent to <strong className="text-[#F3F4F6]">{email}</strong> to activate your account.
          </p>

          <div className="space-y-2.5">
            <Button
              type="button"
              variant="primary"
              size="lg"
              onClick={() => router.push('/auth/login')}
              className={`w-full h-11 rounded-lg text-sm font-semibold ${AUTH_PRIMARY_BTN_CLS}`}
            >
              <span>Go to Sign in</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="md"
              onClick={() => setSuccess(false)}
              className="w-full min-h-[44px] text-[13px] text-[#A1A9AD] hover:text-[#F3F4F6]"
            >
              Try another email address
            </Button>
          </div>
        </div>
      ) : (
        <>
          {error && (
            <div
              role="alert"
              className="mb-4 flex items-start justify-between gap-2 rounded-xl bg-[#F87171]/12 border border-[#F87171]/40 px-3.5 py-2 text-[12.5px] text-[#FFB4AB]"
            >
              <div className="flex items-start gap-2 pt-1">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-[#F87171]" aria-hidden="true" />
                <span className="leading-relaxed">{error}</span>
              </div>
              <button
                type="button"
                onClick={() => setError('')}
                aria-label="Dismiss error"
                className="min-h-[44px] px-2 text-[12px] font-semibold text-[#FFB4AB] hover:text-[#F3F4F6] shrink-0 cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* Explicit DPDP Act 2023 Statutory Consent Card */}
          <div
            className={`mb-4 rounded-xl border p-3.5 transition-colors ${
              !agreedToTerms && error.includes('Terms')
                ? 'bg-[#F87171]/[0.08] border-[#F87171]/50'
                : 'bg-[#2D3437] border-[rgba(243,244,246,0.12)] hover:border-[rgba(243,244,246,0.2)]'
            }`}
          >
            <label htmlFor="terms-consent" className="flex items-start gap-3 cursor-pointer">
              <div className="relative mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center">
                <input
                  id="terms-consent"
                  type="checkbox"
                  checked={agreedToTerms}
                  onChange={(e) => {
                    setAgreedToTerms(e.target.checked);
                    if (error.includes('Terms')) setError('');
                  }}
                  className="peer sr-only"
                />
                <div className="flex h-4.5 w-4.5 items-center justify-center rounded border border-[rgba(243,244,246,0.3)] bg-[#171A1C] peer-checked:border-[#10B981] peer-checked:bg-[#087F5B] peer-focus-visible:ring-2 peer-focus-visible:ring-[#34D399]/50 transition-colors">
                  {agreedToTerms && <Check className="h-3 w-3 text-[#F3F4F6] stroke-[3]" aria-hidden="true" />}
                </div>
              </div>
              <span className="text-[12px] leading-relaxed text-[#A1A9AD]">
                Under the <strong className="text-[#F3F4F6]">DPDP Act 2023</strong>, I consent to ledger processing and accept the{' '}
                <Link
                  href="/terms"
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  className="font-semibold text-[#34D399] underline underline-offset-2 hover:text-[#6EE7B7]"
                >
                  Terms
                </Link>{' '}
                &amp;{' '}
                <Link
                  href="/privacy"
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  className="font-semibold text-[#34D399] underline underline-offset-2 hover:text-[#6EE7B7]"
                >
                  Privacy Policy
                </Link>
                .
              </span>
            </label>

            <div className="mt-2 pt-2 border-t border-[rgba(243,244,246,0.08)] flex items-center justify-between text-[11px]">
              <button
                type="button"
                onClick={() => setShowDpdpDetails((p) => !p)}
                className="min-h-[32px] text-[#778187] hover:text-[#F3F4F6] font-medium cursor-pointer"
              >
                {showDpdpDetails ? 'Hide data notice' : 'View data notice'}
              </button>
              <span className="text-[#778187]">No ads · Non-custodial</span>
            </div>

            {showDpdpDetails && (
              <div className="mt-2 pt-2 border-t border-[rgba(243,244,246,0.08)] space-y-2 text-[11.5px] text-[#A1A9AD]">
                <div className="flex items-center justify-between">
                  <span>Essential shared ledger &amp; audit trail</span>
                  <span className="text-[#34D399] font-medium">Required</span>
                </div>
                <label className="flex items-center justify-between gap-2 cursor-pointer">
                  <span>Personal spending summaries &amp; insights</span>
                  <input
                    type="checkbox"
                    checked={consentInsights}
                    onChange={(e) => setConsentInsights(e.target.checked)}
                    className="accent-[#087F5B] h-4 w-4 cursor-pointer"
                  />
                </label>
                <p className="text-[11px] text-[#778187] leading-snug">
                  Export anytime as CSV, JSON, or PDF, or delete your account under Settings.
                </p>
              </div>
            )}
          </div>

          {/* Google OAuth Button */}
          <Button
            type="button"
            variant="secondary"
            size="lg"
            loading={googleLoading}
            onClick={handleGoogleSignup}
            className={`w-full h-11 justify-center rounded-lg text-sm font-semibold ${AUTH_SECONDARY_BTN_CLS}`}
          >
            {!googleLoading && <GoogleGlyph />}
            <span>Sign up with Google</span>
          </Button>

          {/* Divider */}
          <div className="my-4 flex items-center gap-3">
            <div className="h-px flex-1 bg-[rgba(243,244,246,0.1)]" />
            <span className="text-[12px] font-medium text-[#778187]">Or with email</span>
            <div className="h-px flex-1 bg-[rgba(243,244,246,0.1)]" />
          </div>

          <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
            <div className="space-y-1.5">
              <label htmlFor="name" className="block text-[12.5px] font-medium text-[#A1A9AD]">
                Full name
              </label>
              <Input
                id="name"
                name="name"
                placeholder="Aarav Mehta"
                autoFocus
                value={name}
                onChange={(e) => setName(e.target.value)}
                leadingIcon={<User className="h-4 w-4 text-[#778187]" aria-hidden="true" />}
                containerClassName={AUTH_INPUT_CONTAINER_CLS}
                className={AUTH_INPUT_TEXT_CLS}
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="email" className="block text-[12.5px] font-medium text-[#A1A9AD]">
                Email address
              </label>
              <Input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                placeholder="name@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                leadingIcon={<Mail className="h-4 w-4 text-[#778187]" aria-hidden="true" />}
                containerClassName={AUTH_INPUT_CONTAINER_CLS}
                className={AUTH_INPUT_TEXT_CLS}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label htmlFor="password" className="block text-[12.5px] font-medium text-[#A1A9AD]">
                  Password
                </label>
                <Input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder="Min. 8 chars"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  leadingIcon={<Lock className="h-4 w-4 text-[#778187]" aria-hidden="true" />}
                  containerClassName={AUTH_INPUT_CONTAINER_CLS}
                  className={AUTH_INPUT_TEXT_CLS}
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="confirmPassword"
                    className="block text-[12.5px] font-medium text-[#A1A9AD]"
                  >
                    Confirm
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide passwords' : 'Show passwords'}
                    className="inline-flex min-h-[24px] items-center gap-1 text-[11.5px] font-medium text-[#778187] hover:text-[#F3F4F6] cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>{showPassword ? 'Hide' : 'Show'}</span>
                  </button>
                </div>
                <Input
                  id="confirmPassword"
                  name="confirmPassword"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder="Repeat"
                  error={confirmPassword.length > 0 && password !== confirmPassword}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  leadingIcon={<Lock className="h-4 w-4 text-[#778187]" aria-hidden="true" />}
                  containerClassName={AUTH_INPUT_CONTAINER_CLS}
                  className={AUTH_INPUT_TEXT_CLS}
                />
              </div>
            </div>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              loading={loading}
              disabled={
                loading ||
                !name.trim() ||
                !email.trim() ||
                !password ||
                !confirmPassword ||
                !agreedToTerms
              }
              className={`w-full h-11 rounded-lg text-sm font-semibold mt-1 ${AUTH_PRIMARY_BTN_CLS}`}
            >
              <span>Create account</span>
              {!loading && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
            </Button>
          </form>

          <div className="mt-4 text-center">
            <p className="text-[13px] text-[#A1A9AD]">
              Already have an account?{' '}
              <Link
                href={`/auth/login${
                  redirectTarget !== '/dashboard'
                    ? `?redirect=${encodeURIComponent(redirectTarget)}`
                    : ''
                }`}
                className="inline-flex min-h-[44px] items-center font-semibold text-[#34D399] hover:underline"
              >
                Sign in
              </Link>
            </p>
          </div>
        </>
      )}
    </AuthSplitShell>
  );
}

export default function SignupPage() {
  return (
    <Suspense fallback={<AuthLoadingFallback />}>
      <SignupForm />
    </Suspense>
  );
}
