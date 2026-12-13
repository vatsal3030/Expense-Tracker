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
import { AuthCenteredShell } from '@/app/auth/_components/AuthShell';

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
    <AuthCenteredShell badgeText="Security Update">
      <div className="mb-5">
        <h1 className="text-xl font-extrabold tracking-tight text-[#F5F5F7]">
          Set new password
        </h1>
        <p className="mt-1 text-xs text-[#A1A1AA]">
          Choose a strong password of at least 8 characters.
        </p>
      </div>

      {success ? (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl bg-[#10B981]/12 border border-[#10B981]/30 px-4 py-3.5 text-xs text-[#34D399]"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
          <span>Password updated successfully. Redirecting you to sign in...</span>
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
            <label htmlFor="new-password" className="block text-xs font-semibold text-[#B4B4BC]">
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

          <div className="space-y-1.5">
            <label
              htmlFor="confirm-new-password"
              className="block text-xs font-semibold text-[#B4B4BC]"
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
              leadingIcon={<Lock className="h-4 w-4" />}
            />
            {passwordsMismatch && (
              <p className="text-[11px] font-medium text-[#FB7185]">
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
            className="w-full h-10 sm:h-11 rounded-lg text-sm font-bold"
          >
            {!loading && <KeyRound className="h-4 w-4" />}
            <span>Update Password</span>
          </Button>

          <Link
            href="/auth/login"
            className="flex min-h-[40px] w-full items-center justify-center rounded-lg text-xs font-semibold text-[#A1A1AA] hover:text-[#F5F5F7] hover:bg-white/[0.04] transition-colors"
          >
            Cancel and return to Sign In
          </Link>
        </form>
      )}
    </AuthCenteredShell>
  );
}
