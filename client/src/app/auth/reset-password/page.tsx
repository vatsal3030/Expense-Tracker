'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
} from 'lucide-react';
import { useAuth } from '@/providers/AuthProvider';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  AUTH_INPUT_CONTAINER_CLS,
  AUTH_INPUT_TEXT_CLS,
  AUTH_PRIMARY_BTN_CLS,
  AuthCenteredShell,
} from '@/app/auth/_components/AuthShell';

export default function ResetPasswordPage() {
  const router = useRouter();
  const { updatePassword } = useAuth();

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const passwordsMismatch = confirmPassword.length > 0 && password !== confirmPassword;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    const { error: updateErr } = await updatePassword(password);
    if (updateErr) {
      setError(updateErr);
    } else {
      setSuccess(true);
      setTimeout(() => {
        router.push('/auth/login?reset=true');
      }, 1800);
    }
    setLoading(false);
  };

  return (
    <AuthCenteredShell badgeText="Security update">
      <div className="mb-5">
        <h1 className="text-[22px] font-bold tracking-[-0.02em] text-[#F3F6F1]">
          Set new password
        </h1>
        <p className="mt-1 text-[13.5px] text-[#C8DBD3]">
          Choose a strong password of at least 8 characters.
        </p>
      </div>

      {success ? (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl bg-[#0F201B] border border-[#3AE0A5]/35 px-4 py-3.5 text-[13px] text-[#3AE0A5]"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>Password updated successfully. Redirecting you to sign in...</span>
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
            <label htmlFor="new-password" className="block text-[12.5px] font-medium text-[#C8DBD3]">
              New password
            </label>
            <Input
              id="new-password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="At least 8 characters"
              autoFocus
              required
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

          <div className="space-y-1.5">
            <label
              htmlFor="confirm-new-password"
              className="block text-[12.5px] font-medium text-[#C8DBD3]"
            >
              Confirm new password
            </label>
            <Input
              id="confirm-new-password"
              name="confirmPassword"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="Repeat new password"
              required
              error={passwordsMismatch}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              leadingIcon={<Lock className="h-4 w-4 text-[#93AFA3]" aria-hidden="true" />}
              containerClassName={AUTH_INPUT_CONTAINER_CLS}
              className={AUTH_INPUT_TEXT_CLS}
            />
            {passwordsMismatch && (
              <p className="text-[12px] font-medium text-[#FF9B90]">
                Passwords do not match.
              </p>
            )}
          </div>

          <Button
            type="submit"
            variant="primary"
            size="lg"
            loading={loading}
            disabled={loading || !password || !confirmPassword || passwordsMismatch}
            className={`w-full h-11 rounded-lg text-sm font-semibold ${AUTH_PRIMARY_BTN_CLS}`}
          >
            {!loading && <KeyRound className="h-4 w-4" aria-hidden="true" />}
            <span>Update password</span>
          </Button>

          <Link
            href="/auth/login"
            className="flex min-h-[44px] w-full items-center justify-center rounded-lg text-[13px] font-medium text-[#C8DBD3] hover:text-[#F3F6F1] hover:bg-white/[0.04] transition-colors"
          >
            Cancel and return to Sign in
          </Link>
        </form>
      )}
    </AuthCenteredShell>
  );
}
