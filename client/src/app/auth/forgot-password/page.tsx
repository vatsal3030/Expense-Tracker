'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertCircle, ArrowLeft, Mail, MailCheck } from 'lucide-react';
import { useAuth } from '@/providers/AuthProvider';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { AuthCenteredShell } from '@/app/auth/_components/AuthShell';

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
    <AuthCenteredShell badgeText="Account Recovery">
      <div className="mb-5">
        <h1 className="text-xl font-extrabold tracking-tight text-[#F5F5F7]">
          {sent ? 'Check your email' : 'Reset your password'}
        </h1>
        <p className="mt-1 text-xs text-[#A1A1AA] leading-relaxed">
          {sent
            ? 'We sent password reset instructions to your inbox.'
            : 'Enter your registered email address and we will send a recovery link.'}
        </p>
      </div>

      {sent ? (
        <div className="py-2 text-center space-y-5">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#10B981]/12 border border-[#10B981]/30 text-[#34D399]">
            <MailCheck className="h-7 w-7" />
          </div>

          <div className="space-y-1.5">
            <p className="text-xs sm:text-[13px] text-[#F5F5F7]">
              A password reset link was sent to <strong>{email}</strong>.
            </p>
            <p className="text-xs text-[#8A8A94] leading-relaxed">
              Click the link in the email to set a new password. Check your spam folder if it does not arrive within a minute.
            </p>
          </div>

          <div className="space-y-2.5">
            <Button
              type="button"
              variant="primary"
              size="lg"
              onClick={() => router.push('/auth/login')}
              className="w-full h-10 sm:h-11 rounded-lg text-sm font-bold"
            >
              Back to Sign In
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="md"
              onClick={() => setSent(false)}
              className="w-full min-h-[44px] text-xs"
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
              className="flex items-start gap-2 rounded-xl bg-[#FB7185]/12 border border-[#FB7185]/35 px-3.5 py-2.5 text-xs text-[#FDA4AF]"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-[#FB7185]" />
              <span>{error}</span>
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="reset-email" className="block text-xs font-semibold text-[#B4B4BC]">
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
              leadingIcon={<Mail className="h-4 w-4" />}
            />
          </div>

          <Button
            type="submit"
            variant="primary"
            size="lg"
            loading={loading}
            disabled={loading || !email.trim()}
            className="w-full h-10 sm:h-11 rounded-lg text-sm font-bold"
          >
            Send Reset Link
          </Button>

          <Link
            href="/auth/login"
            className="flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-lg text-xs font-semibold text-[#A1A1AA] hover:text-[#F5F5F7] hover:bg-white/[0.04] transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Sign In</span>
          </Link>
        </form>
      )}
    </AuthCenteredShell>
  );
}
