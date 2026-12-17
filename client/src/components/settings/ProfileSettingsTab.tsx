'use client';

import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  AtSign,
  CheckCircle2,
  Copy,
  KeyRound,
  Loader2,
  Mail,
  Phone,
  ShieldCheck,
  User,
} from 'lucide-react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import Sheet from '@/components/ui/Sheet';
import { showToast } from '@/components/feedback/Toast';
import { userApi } from '@/lib/api';
import { invalidateAppQueries } from '@/providers/QueryProvider';
import { AvatarMonogramPicker } from './AvatarMonogramPicker';
import type {
  MonogramSwatchId,
  ProfileFormState,
  UserPreferencesState,
  UsernameCheckStatus,
} from './settingsTypes';

export interface ProfileSettingsTabProps {
  form: ProfileFormState;
  preferences: UserPreferencesState;
  userEmail: string;
  profileId?: string;
  googleAvatarUrl?: string;
  usernameStatus: UsernameCheckStatus;
  isPhoneVerified: boolean;
  onPhoneVerified: () => void;
  onFormChange: (patch: Partial<ProfileFormState>) => void;
  onPreferencesChange: (patch: Partial<UserPreferencesState>) => void;
  refreshProfile: () => Promise<void>;
}

export function ProfileSettingsTab({
  form,
  preferences,
  userEmail,
  profileId,
  googleAvatarUrl,
  usernameStatus,
  isPhoneVerified,
  onPhoneVerified,
  onFormChange,
  onPreferencesChange,
  refreshProfile,
}: ProfileSettingsTabProps) {
  const [otpSheetOpen, setOtpSheetOpen] = useState(false);
  const [generatedOtp, setGeneratedOtp] = useState('');
  const [enteredOtp, setEnteredOtp] = useState('');
  const [otpError, setOtpError] = useState('');
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [resendTimer, setResendTimer] = useState(60);

  useEffect(() => {
    if (!otpSheetOpen || resendTimer <= 0) return;
    const interval = setInterval(() => {
      setResendTimer((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(interval);
  }, [otpSheetOpen, resendTimer]);

  const handleOpenOtpSheet = () => {
    if (!form.phone.trim() || form.phone.trim().length < 8) {
      showToast('Enter a valid phone number (at least 8 digits).', 'error');
      return;
    }
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    setGeneratedOtp(code);
    setEnteredOtp('');
    setOtpError('');
    setResendTimer(60);
    setOtpSheetOpen(true);
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (verifyingOtp) return;
    if (enteredOtp.trim() !== generatedOtp.trim()) {
      setOtpError('Invalid 6-digit code. Enter the code displayed above.');
      return;
    }

    try {
      setVerifyingOtp(true);
      await userApi.updateProfile({ phone: form.phone.trim() });
      if (profileId && typeof window !== 'undefined') {
        try {
          localStorage.setItem(`verified_phone_${profileId}`, form.phone.trim());
        } catch {}
      }
      onPhoneVerified();
      setOtpSheetOpen(false);
      void refreshProfile();
      void invalidateAppQueries([['dashboard']]);
      showToast('Phone number verified and linked to your profile.', 'success');
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data
          ?.error || 'Failed to save verified phone number.';
      setOtpError(msg);
      showToast(msg, 'error');
    } finally {
      setVerifyingOtp(false);
    }
  };

  return (
    <>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Personal Identity Form (2-Column Responsive Inputs) */}
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>Personal Identity</CardTitle>
            <CardDescription>
              How friends and group members identify you across ledgers and splits
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Display Name */}
              <div className="space-y-1.5">
                <label
                  htmlFor="settings-display-name"
                  className="block text-xs font-medium text-[#A1A9AD]"
                >
                  Display Name
                </label>
                <Input
                  id="settings-display-name"
                  value={form.name}
                  onChange={(e) => onFormChange({ name: e.target.value })}
                  placeholder="Your full name"
                  leadingIcon={<User className="h-4 w-4" />}
                />
              </div>

              {/* Unique Username Handle */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="settings-username"
                    className="block text-xs font-medium text-[#A1A9AD]"
                  >
                    Username Handle
                  </label>
                  {usernameStatus.checking ? (
                    <span className="inline-flex items-center gap-1 text-[11px] text-[#A1A9AD]">
                      <Loader2 className="h-3 w-3 animate-spin" />
                      Checking
                    </span>
                  ) : usernameStatus.isCurrent ? (
                    <Badge variant="emerald">Current</Badge>
                  ) : usernameStatus.available ? (
                    <Badge variant="emerald">Available</Badge>
                  ) : usernameStatus.message ? (
                    <Badge variant="rose">{usernameStatus.message}</Badge>
                  ) : null}
                </div>
                <Input
                  id="settings-username"
                  value={form.username}
                  onChange={(e) =>
                    onFormChange({
                      username: e.target.value
                        .toLowerCase()
                        .replace(/[^a-z0-9_]/g, ''),
                    })
                  }
                  placeholder="alex_chen"
                  leadingIcon={<AtSign className="h-4 w-4" />}
                  error={
                    usernameStatus.available === false &&
                    !usernameStatus.isCurrent
                  }
                />
              </div>

              {/* Mobile Phone Number */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="settings-phone"
                    className="block text-xs font-medium text-[#A1A9AD]"
                  >
                    Mobile Phone
                  </label>
                  {form.phone.trim() ? (
                    isPhoneVerified ? (
                      <Badge variant="emerald">Verified</Badge>
                    ) : (
                      <Badge variant="amber">Unverified</Badge>
                    )
                  ) : null}
                </div>
                <Input
                  id="settings-phone"
                  type="tel"
                  value={form.phone}
                  onChange={(e) => onFormChange({ phone: e.target.value })}
                  placeholder="+91 98765 43210"
                  leadingIcon={<Phone className="h-4 w-4" />}
                  trailingElement={
                    form.phone.trim() ? (
                      isPhoneVerified ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#34D399]">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Linked
                        </span>
                      ) : (
                        <Button
                          type="button"
                          variant="emerald-outline"
                          size="xs"
                          onClick={handleOpenOtpSheet}
                        >
                          Verify OTP
                        </Button>
                      )
                    ) : undefined
                  }
                />
              </div>

              {/* Primary Email */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="settings-email"
                    className="block text-xs font-medium text-[#A1A9AD]"
                  >
                    Primary Email
                  </label>
                  <Badge variant="emerald">Verified</Badge>
                </div>
                <Input
                  id="settings-email"
                  value={userEmail}
                  disabled
                  leadingIcon={<Mail className="h-4 w-4" />}
                />
              </div>
            </div>

            {/* Status Tagline / Bio */}
            <div className="space-y-1.5 pt-1">
              <label
                htmlFor="settings-tagline"
                className="block text-xs font-medium text-[#A1A9AD]"
              >
                Status Tagline / Bio
              </label>
              <Input
                id="settings-tagline"
                value={preferences.bioTagline}
                onChange={(e) =>
                  onPreferencesChange({ bioTagline: e.target.value })
                }
                placeholder="e.g. Flat 402 · Always settles on Fridays"
              />
              <p className="text-[11px] text-[#778187]">
                Your username handle allows friends to look you up without sharing email or phone.
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Right: Clean Initial-Monogram & Photo Picker */}
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Avatar &amp; Monogram</CardTitle>
            <CardDescription>
              Pick an initial-monogram swatch, your Google photo, or a custom URL
            </CardDescription>
          </CardHeader>

          <CardContent>
            <AvatarMonogramPicker
              name={form.name}
              avatarUrl={form.avatarUrl}
              swatch={preferences.avatarSwatch}
              googleAvatarUrl={googleAvatarUrl}
              onChangeAvatarUrl={(url) => onFormChange({ avatarUrl: url })}
              onChangeSwatch={(swatch: MonogramSwatchId) =>
                onPreferencesChange({ avatarSwatch: swatch })
              }
            />
          </CardContent>
        </Card>
      </div>

      {/* Sandbox Mobile OTP Verification Sheet */}
      <Sheet
        open={otpSheetOpen}
        onClose={() => {
          if (!verifyingOtp) setOtpSheetOpen(false);
        }}
        title="Verify Phone Number"
        subtitle={`Confirming ${form.phone} for instant invites & UPI matching`}
        maxWidth={440}
      >
        <form onSubmit={handleVerifyOtp} className="space-y-4">
          <div className="rounded-xl bg-[#10B981]/[0.08] border border-[#10B981]/30 p-3.5 space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#34D399]">
              <ShieldCheck className="h-4 w-4 shrink-0" />
              <span>Developer Sandbox OTP</span>
            </div>
            <p className="text-xs text-[#A1A9AD] leading-relaxed">
              No SMS charges needed in sandbox mode. Enter the 6-digit verification code below:
            </p>
            <div className="flex items-center justify-between rounded-lg bg-[#202427] border border-dashed border-[#10B981]/40 px-3.5 py-2.5">
              <span className="text-xl font-bold tracking-[0.25em] text-[#34D399] tabular-nums">
                {generatedOtp}
              </span>
              <Button
                type="button"
                variant="emerald-outline"
                size="xs"
                onClick={() => {
                  setEnteredOtp(generatedOtp);
                  setOtpError('');
                }}
              >
                <Copy className="h-3 w-3" />
                <span>Auto-fill</span>
              </Button>
            </div>
          </div>

          {otpError ? (
            <div
              role="alert"
              className="rounded-xl bg-[#FB7185]/12 border border-[#FB7185]/35 px-3.5 py-2.5 flex items-center gap-2 text-xs text-[#FB7185]"
            >
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{otpError}</span>
            </div>
          ) : null}

          <div className="space-y-1.5">
            <label
              htmlFor="settings-otp-input"
              className="block text-xs font-medium text-[#A1A9AD]"
            >
              6-Digit Verification Code
            </label>
            <Input
              id="settings-otp-input"
              value={enteredOtp}
              onChange={(e) => {
                setEnteredOtp(e.target.value.replace(/\D/g, '').slice(0, 6));
                setOtpError('');
              }}
              placeholder="000000"
              leadingIcon={<KeyRound className="h-4 w-4" />}
              className="tracking-[0.2em] tabular-nums font-semibold"
              autoFocus
            />
            <div className="flex items-center justify-between text-[11px] text-[#778187] pt-1">
              <span>
                {resendTimer > 0
                  ? `Resend available in ${resendTimer}s`
                  : 'Code expired or not received?'}
              </span>
              {resendTimer === 0 ? (
                <button
                  type="button"
                  onClick={handleOpenOtpSheet}
                  className="font-semibold text-[#34D399] hover:underline cursor-pointer"
                >
                  Generate new OTP
                </button>
              ) : null}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={verifyingOtp}
              onClick={() => setOtpSheetOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              loading={verifyingOtp}
              disabled={enteredOtp.trim().length !== 6}
            >
              Verify &amp; Link Phone
            </Button>
          </div>
        </form>
      </Sheet>
    </>
  );
}
