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
  MailCheck,
  User,
} from 'lucide-react';
import { useAuth, sanitizeInternalRedirect } from '@/providers/AuthProvider';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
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

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }

    if (!agreedToTerms) {
      setError('You must read and agree to the Terms of Service and Privacy Policy to create an account.');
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
          version: '2026.1',
          agreedAt: new Date().toISOString(),
          email: email.trim().toLowerCase(),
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
          version: '2026.1',
          agreedAt: new Date().toISOString(),
          provider: 'google',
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
      badgeText="No Card Required"
      footerNote="Secured by Supabase Auth · DPDP 2023 Compliant"
    >
      <div className="mb-5">
        <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#F5F5F7]">
          {success ? 'Check your email' : 'Create your account'}
        </h1>
        <p className="mt-1 text-xs sm:text-[13px] text-[#A1A1AA]">
          {success
            ? `We sent an activation link to ${email}`
            : 'Split group expenses with zero math and zero ads.'}
        </p>
      </div>

      {success ? (
        <div className="py-3 text-center space-y-5">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#10B981]/12 border border-[#10B981]/30 text-[#34D399]">
            <MailCheck className="h-8 w-8" />
          </div>

          <p className="text-xs sm:text-[13px] text-[#B4B4BC] leading-relaxed">
            Click the confirmation link sent to <strong className="text-[#F5F5F7]">{email}</strong> to activate your workspace.
          </p>

          <div className="space-y-2.5">
            <Button
              type="button"
              variant="primary"
              size="lg"
              onClick={() => router.push('/auth/login')}
              className="w-full h-11 rounded-xl text-sm font-bold"
            >
              <span>Go to Sign In</span>
              <ArrowRight className="h-4 w-4" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="md"
              onClick={() => setSuccess(false)}
              className="w-full min-h-[44px] text-xs"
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

          {/* Explicit DPDP 2023 Statutory Consent */}
          <label
            htmlFor="terms-consent"
            className={`mb-4 flex min-h-[44px] items-start gap-3 rounded-xl border p-3 cursor-pointer transition-colors ${
              !agreedToTerms && error.includes('Terms')
                ? 'bg-[#FB7185]/[0.06] border-[#FB7185]/50'
                : 'bg-[#141418] border-white/[0.09] hover:border-white/[0.16]'
            }`}
          >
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
              <div className="flex h-5 w-5 items-center justify-center rounded-md border border-white/[0.22] bg-[#0D0D10] peer-checked:border-[#10B981] peer-checked:bg-[#10B981] peer-focus-visible:ring-2 peer-focus-visible:ring-[#10B981]/50 transition-colors">
                {agreedToTerms && <Check className="h-3.5 w-3.5 text-[#04110B] stroke-[3]" />}
              </div>
            </div>
            <span className="text-xs leading-relaxed text-[#B4B4BC]">
              I have read and agree to the{' '}
              <Link
                href="/terms"
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="font-semibold text-[#F5F5F7] underline decoration-white/30 hover:text-[#34D399]"
              >
                Terms of Service
              </Link>{' '}
              and{' '}
              <Link
                href="/privacy"
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="font-semibold text-[#F5F5F7] underline decoration-white/30 hover:text-[#34D399]"
              >
                Privacy Policy
              </Link>
              .
            </span>
          </label>

          {/* Google OAuth Button */}
          <Button
            type="button"
            variant="secondary"
            size="lg"
            loading={googleLoading}
            onClick={handleGoogleSignup}
            className="w-full h-11 justify-center rounded-xl bg-[#141418] border-white/[0.12] hover:bg-[#1B1B21] hover:border-white/[0.22] text-sm font-semibold"
          >
            {!googleLoading && <GoogleGlyph />}
            <span>Sign up with Google</span>
          </Button>

          {/* Divider */}
          <div className="my-4 flex items-center gap-3">
            <div className="h-px flex-1 bg-white/[0.08]" />
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#71717A]">
              or with email
            </span>
            <div className="h-px flex-1 bg-white/[0.08]" />
          </div>

          <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
            <div className="space-y-1">
              <label htmlFor="name" className="block text-xs font-semibold text-[#B4B4BC]">
                Full name
              </label>
              <Input
                id="name"
                name="name"
                placeholder="Alex Chen"
                autoFocus
                value={name}
                onChange={(e) => setName(e.target.value)}
                leadingIcon={<User className="h-4 w-4" />}
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="email" className="block text-xs font-semibold text-[#B4B4BC]">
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
                leadingIcon={<Mail className="h-4 w-4" />}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor="password" className="block text-xs font-semibold text-[#B4B4BC]">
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
                  leadingIcon={<Lock className="h-4 w-4" />}
                />
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="confirmPassword"
                    className="block text-xs font-semibold text-[#B4B4BC]"
                  >
                    Confirm
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide passwords' : 'Show passwords'}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[#8A8A94] hover:text-[#F5F5F7] cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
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
                  leadingIcon={<Lock className="h-4 w-4" />}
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
              className="w-full h-11 rounded-xl text-sm font-bold mt-1"
            >
              <span>Create Account</span>
              {!loading && <ArrowRight className="h-4 w-4" />}
            </Button>
          </form>

          <div className="mt-5 text-center">
            <p className="text-xs text-[#A1A1AA]">
              Already have an account?{' '}
              <Link
                href={`/auth/login${
                  redirectTarget !== '/dashboard'
                    ? `?redirect=${encodeURIComponent(redirectTarget)}`
                    : ''
                }`}
                className="font-bold text-[#34D399] hover:text-[#10B981] hover:underline"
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
