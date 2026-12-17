'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertCircle, ArrowLeft, Mail, MailCheck } from 'lucide-react';
import { useAuth } from '@/providers/AuthProvider';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  AUTH_INPUT_CONTAINER_CLS,
  AUTH_INPUT_TEXT_CLS,
  AUTH_PRIMARY_BTN_CLS,
  AuthCenteredShell,
} from '@/app/auth/_components/AuthShell';

export default function ForgotPasswordPage() {
  const router = useRouter();
  const { resetPasswordForEmail } = useAuth();

  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;

    setError('');
    setLoading(true);

    const { error: resetErr } = await resetPasswordForEmail(email.trim());
    if (resetErr) {
      setError(resetErr);
    } else {
      setSent(true);
    }
    setLoading(false);
  };

  return (
    <AuthCenteredShell badgeText="Account recovery">
      <div className="mb-5">
        <h1 className="text-[22px] font-bold tracking-[-0.02em] text-[#F5F1EB]">
          {sent ? 'Check your email' : 'Reset your password'}
        </h1>
        <p className="mt-1 text-[13.5px] text-[#C8BEB3] leading-relaxed">
          {sent
            ? 'We sent password reset instructions to your inbox.'
            : 'Enter your registered email address and we will send a recovery link.'}
        </p>
      </div>

      {sent ? (
        <div className="py-2 text-center space-y-5">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#1F1B17] border border-[#3AE0A5]/35 text-[#3AE0A5]">
            <MailCheck className="h-7 w-7" aria-hidden="true" />
          </div>

          <div className="space-y-1.5">
            <p className="text-[13.5px] text-[#F5F1EB]">
              A password reset link was sent to <strong>{email}</strong>.
            </p>
            <p className="text-[12.5px] text-[#9A8E82] leading-relaxed">
              Click the link in the email to set a new password. Check your spam folder if it does not arrive within a minute.
            </p>
          </div>

          <div className="space-y-2.5">
            <Button
              type="button"
              variant="primary"
              size="lg"
              onClick={() => router.push('/auth/login')}
              className={`w-full h-11 rounded-lg text-sm font-semibold ${AUTH_PRIMARY_BTN_CLS}`}
            >
              Back to Sign in
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="md"
              onClick={() => setSent(false)}
              className="w-full min-h-[44px] text-[13px] text-[#C8BEB3] hover:text-[#F5F1EB]"
            >
              Try a different email address
            </Button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl bg-[#FF7A6B]/12 border border-[#FF7A6B]/40 px-3.5 py-2.5 text-[12.5px] text-[#FFB4AB]"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-[#FF7A6B]" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="reset-email" className="block text-[12.5px] font-medium text-[#C8BEB3]">
              Email address
            </label>
            <Input
              id="reset-email"
              type="email"
              autoComplete="email"
              placeholder="name@example.com"
              autoFocus
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              leadingIcon={<Mail className="h-4 w-4 text-[#9A8E82]" aria-hidden="true" />}
              containerClassName={AUTH_INPUT_CONTAINER_CLS}
              className={AUTH_INPUT_TEXT_CLS}
            />
          </div>

          <Button
            type="submit"
            variant="primary"
            size="lg"
            loading={loading}
            disabled={loading || !email.trim()}
            className={`w-full h-11 rounded-lg text-sm font-semibold ${AUTH_PRIMARY_BTN_CLS}`}
          >
            Send reset link
          </Button>

          <Link
            href="/auth/login"
            className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg text-[13px] font-medium text-[#C8BEB3] hover:text-[#F5F1EB] hover:bg-white/[0.04] transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to Sign in</span>
          </Link>
        </form>
      )}
    </AuthCenteredShell>
  );
}
