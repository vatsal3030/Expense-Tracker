'use client';

import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  Check,
  CheckCircle2,
  Copy,
  FileSpreadsheet,
  Save,
  Shield,
  Sliders,
  Sparkles,
  UploadCloud,
  User,
  Wallet,
} from 'lucide-react';
import AppLayout from '@/components/layout/AppLayout';
import { PageHeader } from '@/components/ui/PageHeader';
import {
  SegmentedControl,
  type SegmentedOption,
} from '@/components/ui/SegmentedControl';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  ListRowsSkeleton,
  PageHeaderSkeleton,
} from '@/components/ui/Skeletons';
import { showToast } from '@/components/feedback/Toast';
import { AvatarMonogramBadge } from '@/components/settings/AvatarMonogramPicker';
import { ProfileSettingsTab } from '@/components/settings/ProfileSettingsTab';
import { FinancialUpiTab } from '@/components/settings/FinancialUpiTab';
import { PreferencesTab } from '@/components/settings/PreferencesTab';
import { SecurityDataTab } from '@/components/settings/SecurityDataTab';
import {
  DEFAULT_USER_PREFERENCES,
  PREFERENCES_STORAGE_KEY,
  isValidAvatarValue,
  loadStoredPreferences,
  sanitizeAvatarUrl,
  type ProfileFormState,
  type SettingsTabId,
  type UserPreferencesState,
  type UsernameCheckStatus,
} from '@/components/settings/settingsTypes';
import { userApi } from '@/lib/api';
import { triggerDataRefresh } from '@/lib/events';
import { useUnsavedChangesWarning } from '@/lib/useFormDraft';
import { cn } from '@/lib/utils';
import { useAuth } from '@/providers/AuthProvider';
import { invalidateAppQueries } from '@/providers/QueryProvider';
import { useThemeMode } from '@/providers/ThemeProvider';

const TAB_ALIAS_MAP: Record<string, SettingsTabId> = {
  profile: 'profile',
  financial: 'financial',
  payments: 'financial',
  preferences: 'preferences',
  alerts: 'preferences',
  appearance: 'preferences',
  security: 'security',
  delete: 'security',
  'migration/splitwise': 'security',
};

const NAV_SECTIONS: ReadonlyArray<{
  id: SettingsTabId;
  label: string;
  mobileLabel: string;
  description: string;
  icon: React.ElementType;
}> = [
  {
    id: 'profile',
    label: 'Profile & Identity',
    mobileLabel: 'Profile',
    description: 'Name, @handle, phone OTP & monogram',
    icon: User,
  },
  {
    id: 'financial',
    label: 'Financial & UPI',
    mobileLabel: 'UPI & Splits',
    description: 'UPI QR, split defaults & currency',
    icon: Wallet,
  },
  {
    id: 'preferences',
    label: 'Alerts & Appearance',
    mobileLabel: 'Preferences',
    description: 'Digests, privacy blur & brand accent',
    icon: Sliders,
  },
  {
    id: 'security',
    label: 'Security & Data',
    mobileLabel: 'Security',
    description: 'Password, backup, DPDP & imports',
    icon: Shield,
  },
];

const MOBILE_SEGMENT_OPTIONS: SegmentedOption<SettingsTabId>[] =
  NAV_SECTIONS.map((s) => ({
    value: s.id,
    label: s.mobileLabel,
    icon: <s.icon className="h-4 w-4 sm:h-3.5 sm:w-3.5" />,
  }));

function buildInitialForm(
  profile: ReturnType<typeof useAuth>['profile'],
  user: ReturnType<typeof useAuth>['user'],
  googleName: string,
  googleAvatar: string,
): ProfileFormState {
  const userMeta = user?.user_metadata as Record<string, unknown> | undefined;
  return {
    name: profile?.name || googleName || user?.email?.split('@')[0] || '',
    username:
      profile?.username ||
      (typeof userMeta?.user_name === 'string' ? userMeta.user_name : '') ||
      '',
    phone: profile?.phone || '',
    defaultCurrency: profile?.defaultCurrency || 'INR',
    timezone: profile?.timezone || 'Asia/Kolkata',
    avatarUrl: profile
      ? sanitizeAvatarUrl(profile.avatarUrl)
      : sanitizeAvatarUrl(googleAvatar),
  };
}

function SettingsContent() {
  const searchParams = useSearchParams();
  const {
    profile,
    signOut,
    refreshProfile,
    updateProfileOptimistic,
    user,
    updatePassword,
  } = useAuth();
  const { accent, setAccent } = useThemeMode();

  const tabQuery = searchParams.get('tab');
  const [activeTab, setActiveTab] = useState<SettingsTabId>(() => {
    if (tabQuery && TAB_ALIAS_MAP[tabQuery]) {
      return TAB_ALIAS_MAP[tabQuery];
    }
    return 'profile';
  });

  useEffect(() => {
    if (tabQuery && TAB_ALIAS_MAP[tabQuery]) {
      setActiveTab(TAB_ALIAS_MAP[tabQuery]);
    }
  }, [tabQuery]);

  const handleTabChange = (nextTab: SettingsTabId) => {
    setActiveTab(nextTab);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('tab', nextTab);
      window.history.replaceState(
        { ...window.history.state, as: url.toString(), url: url.toString() },
        '',
        url.toString(),
      );
    }
  };

  // Optional Google Profile Data
  const googleIdentity = (
    user as { identities?: Array<{ provider?: string; identity_data?: Record<string, string> }> } | null
  )?.identities?.find((i) => i.provider === 'google')?.identity_data;

  const googleAvatar = sanitizeAvatarUrl(
    (user?.user_metadata?.avatar_url as string | undefined) ||
      (user?.user_metadata?.picture as string | undefined) ||
      googleIdentity?.avatar_url ||
      googleIdentity?.picture ||
      '',
  );
  const googleName =
    (user?.user_metadata?.full_name as string | undefined) ||
    (user?.user_metadata?.name as string | undefined) ||
    googleIdentity?.full_name ||
    googleIdentity?.name ||
    '';

  const [form, setForm] = useState<ProfileFormState>(() =>
    buildInitialForm(profile, user, googleName, googleAvatar),
  );
  const [savedForm, setSavedForm] = useState<ProfileFormState>(() =>
    buildInitialForm(profile, user, googleName, googleAvatar),
  );

  const [preferences, setPreferences] = useState<UserPreferencesState>(
    DEFAULT_USER_PREFERENCES,
  );
  const [savedPreferences, setSavedPreferences] = useState<UserPreferencesState>(
    DEFAULT_USER_PREFERENCES,
  );

  const [usernameStatus, setUsernameStatus] = useState<UsernameCheckStatus>({
    checking: false,
  });
  const [isPhoneVerified, setIsPhoneVerified] = useState(false);
  const [saving, setSaving] = useState(false);
  const [copiedId, setCopiedId] = useState(false);

  const hasLoadedProfileRef = useRef(false);

  useEffect(() => {
    const stored = loadStoredPreferences();
    setPreferences(stored);
    setSavedPreferences(stored);
  }, []);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      const root = document.documentElement;
      root.classList.remove('fx-rich', 'fx-balanced', 'fx-lite');
      root.classList.add(`fx-${preferences.effectsLevel || 'balanced'}`);
      root.classList.toggle('perf-lite', preferences.effectsLevel === 'lite');
      root.classList.toggle('owino-privacy-blur', Boolean(preferences.privacyBlur));
      root.classList.toggle('owino-compact', Boolean(preferences.compactDensity));
    }
  }, [preferences.effectsLevel, preferences.privacyBlur, preferences.compactDensity]);

  const isDirty = useMemo(() => {
    return (
      JSON.stringify(form) !== JSON.stringify(savedForm) ||
      JSON.stringify(preferences) !== JSON.stringify(savedPreferences)
    );
  }, [form, savedForm, preferences, savedPreferences]);

  useUnsavedChangesWarning(isDirty);

  useEffect(() => {
    if (profile && (!hasLoadedProfileRef.current || !isDirty)) {
      hasLoadedProfileRef.current = true;
      const hydrated = buildInitialForm(profile, user, googleName, googleAvatar);
      setForm(hydrated);
      setSavedForm(hydrated);

      if (profile.preferences && typeof profile.preferences === 'object') {
        const mergedPrefs: UserPreferencesState = {
          ...DEFAULT_USER_PREFERENCES,
          ...loadStoredPreferences(),
          ...(profile.preferences as Partial<UserPreferencesState>),
        };
        setPreferences(mergedPrefs);
        setSavedPreferences(mergedPrefs);
        try {
          localStorage.setItem(PREFERENCES_STORAGE_KEY, JSON.stringify(mergedPrefs));
        } catch {}
      }

      if (profile.phone && typeof window !== 'undefined') {
        try {
          const verifiedPhone = localStorage.getItem(
            `verified_phone_${profile.id}`,
          );
          if (verifiedPhone === profile.phone) {
            setIsPhoneVerified(true);
          }
        } catch {}
      }
    } else if (
      !profile &&
      user &&
      !hasLoadedProfileRef.current &&
      (googleAvatar || googleName)
    ) {
      const fallback = buildInitialForm(null, user, googleName, googleAvatar);
      setForm(fallback);
      setSavedForm(fallback);
    }
  }, [profile, user, googleAvatar, googleName, isDirty]);

  // Debounced Username Availability Check
  useEffect(() => {
    const raw = form.username?.trim().toLowerCase();
    if (!raw) {
      setUsernameStatus({ checking: false, message: 'Username cannot be blank' });
      return;
    }
    if (profile?.username && raw === profile.username.toLowerCase()) {
      setUsernameStatus({
        checking: false,
        available: true,
        isCurrent: true,
        message: 'Current handle',
      });
      return;
    }
    if (raw.length < 3 || raw.length > 30) {
      setUsernameStatus({
        checking: false,
        available: false,
        message: '3-30 chars',
      });
      return;
    }
    if (!/^[a-zA-Z0-9_]+$/.test(raw)) {
      setUsernameStatus({
        checking: false,
        available: false,
        message: 'Alphanumeric & _ only',
      });
      return;
    }

    setUsernameStatus({ checking: true });
    const timer = setTimeout(async () => {
      try {
        const res = await userApi.checkUsername(raw);
        if (res.data?.success && res.data?.data) {
          setUsernameStatus({
            checking: false,
            available: res.data.data.available,
            isCurrent: res.data.data.isCurrent,
            message: res.data.data.message,
          });
        }
      } catch {
        setUsernameStatus({
          checking: false,
          available: false,
          message: 'Check failed',
        });
      }
    }, 450);

    return () => clearTimeout(timer);
  }, [form.username, profile?.username]);

  const handleFormChange = (patch: Partial<ProfileFormState>) => {
    setForm((prev) => {
      const next = { ...prev, ...patch };
      if (patch.phone !== undefined && profile?.id && typeof window !== 'undefined') {
        try {
          const verified = localStorage.getItem(`verified_phone_${profile.id}`);
          setIsPhoneVerified(Boolean(patch.phone && patch.phone === verified));
        } catch {}
      }
      return next;
    });
    // Live-preview avatar and display name immediately across Header & Sidebar before saving
    if (patch.avatarUrl !== undefined || patch.name !== undefined) {
      const cleanPreviewAvatar =
        patch.avatarUrl !== undefined
          ? sanitizeAvatarUrl(patch.avatarUrl) || null
          : undefined;
      updateProfileOptimistic({
        ...(patch.name !== undefined ? { name: patch.name.trim() || profile?.name || 'Member' } : {}),
        ...(cleanPreviewAvatar !== undefined ? { avatarUrl: cleanPreviewAvatar } : {}),
      });
    }
  };

  const handlePreferencesChange = (patch: Partial<UserPreferencesState>) => {
    setPreferences((prev) => {
      const next = { ...prev, ...patch };
      if (patch.avatarSwatch !== undefined) {
        updateProfileOptimistic({
          preferences: {
            ...(profile?.preferences || {}),
            ...next,
          } as unknown as Record<string, unknown>,
        });
      }
      return next;
    });
  };

  const handleDiscardChanges = () => {
    setForm(savedForm);
    setPreferences(savedPreferences);
    updateProfileOptimistic({
      name: savedForm.name.trim() || profile?.name || 'Member',
      avatarUrl: sanitizeAvatarUrl(savedForm.avatarUrl) || null,
      preferences: savedPreferences as unknown as Record<string, unknown>,
    });
    if (profile?.id && typeof window !== 'undefined') {
      try {
        const verified = localStorage.getItem(`verified_phone_${profile.id}`);
        setIsPhoneVerified(Boolean(savedForm.phone && savedForm.phone === verified));
      } catch {}
    }
    showToast('Unsaved changes discarded.', 'info');
  };

  const handleSaveAll = async () => {
    if (saving) return;
    if (usernameStatus.available === false && !usernameStatus.isCurrent) {
      showToast(
        usernameStatus.message || 'Please choose a valid, available username.',
        'error',
      );
      return;
    }

    const trimmedAvatar = sanitizeAvatarUrl(form.avatarUrl);
    if (form.avatarUrl.trim() && trimmedAvatar && !isValidAvatarValue(trimmedAvatar)) {
      showToast(
        'Select a cartoon preset, monogram swatch, or valid https:// photo URL.',
        'error',
      );
      return;
    }

    setSaving(true);
    const cleanAvatar =
      trimmedAvatar && isValidAvatarValue(trimmedAvatar) ? trimmedAvatar : null;

    const prevFormSnapshot = savedForm;
    const prevPreferencesSnapshot = savedPreferences;
    const prevProfileSnapshot = profile
      ? {
          name: profile.name,
          username: profile.username ?? null,
          phone: profile.phone,
          defaultCurrency: profile.defaultCurrency,
          timezone: profile.timezone,
          avatarUrl: profile.avatarUrl,
          preferences: profile.preferences ?? null,
        }
      : null;

    const normalizedSaved: ProfileFormState = {
      ...form,
      name: form.name.trim(),
      username: form.username.trim().toLowerCase(),
      phone: form.phone.trim(),
      avatarUrl: cleanAvatar || '',
    };

    // Apply instantaneously across Header, MoreSheet, and profile card before awaiting network
    updateProfileOptimistic({
      name: normalizedSaved.name || profile?.name || 'Member',
      username: normalizedSaved.username || profile?.username || null,
      phone: normalizedSaved.phone || null,
      defaultCurrency: normalizedSaved.defaultCurrency,
      timezone: normalizedSaved.timezone,
      avatarUrl: cleanAvatar,
      preferences: preferences as unknown as Record<string, unknown>,
    });
    setForm(normalizedSaved);
    setSavedForm(normalizedSaved);
    setSavedPreferences(preferences);
    try {
      localStorage.setItem(PREFERENCES_STORAGE_KEY, JSON.stringify(preferences));
    } catch {}

    try {
      await userApi.updateProfile({
        name: normalizedSaved.name || undefined,
        username: normalizedSaved.username || undefined,
        phone: normalizedSaved.phone || null,
        defaultCurrency: normalizedSaved.defaultCurrency,
        timezone: normalizedSaved.timezone,
        avatarUrl: cleanAvatar,
        preferences: preferences as unknown as Record<string, unknown>,
      });

      showToast('Account settings and preferences saved.', 'success');
      triggerDataRefresh({ type: 'all' });
      void invalidateAppQueries([['dashboard'], ['friends'], ['groups']]);
      void refreshProfile();
    } catch (err: unknown) {
      // Roll back optimistic state smoothly if server update rejected
      setForm(prevFormSnapshot);
      setSavedForm(prevFormSnapshot);
      setPreferences(prevPreferencesSnapshot);
      setSavedPreferences(prevPreferencesSnapshot);
      try {
        localStorage.setItem(
          PREFERENCES_STORAGE_KEY,
          JSON.stringify(prevPreferencesSnapshot),
        );
      } catch {}
      if (prevProfileSnapshot) {
        updateProfileOptimistic(prevProfileSnapshot);
      }

      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data
          ?.error || 'Could not save settings. Changes rolled back.';
      showToast(msg, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleCopyAccountId = () => {
    if (!user?.id) return;
    navigator.clipboard?.writeText(user.id);
    setCopiedId(true);
    showToast('Account UUID copied.', 'success');
    setTimeout(() => setCopiedId(false), 2200);
  };

  return (
    <AppLayout>
      <div className="space-y-5 pb-16">
        <PageHeader
          title="Account Preferences"
          subtitle="Manage your profile identity, UPI settlement rails, notifications, and DPDP data sovereignty"
          badge={<Badge variant="emerald">Personal Account</Badge>}
          actions={
            <Button
              type="button"
              variant={isDirty ? 'primary' : 'secondary'}
              size="sm"
              loading={saving}
              disabled={saving || !isDirty}
              onClick={() => void handleSaveAll()}
            >
              <Save className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">
                {saving ? 'Saving...' : isDirty ? 'Save Changes' : 'All Saved'}
              </span>
              <span className="sm:hidden">{isDirty ? 'Save' : 'Saved'}</span>
            </Button>
          }
        />

        {/* Identity Snapshot Card */}
        <Card className="p-4 sm:p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              <AvatarMonogramBadge
                name={form.name}
                avatarUrl={form.avatarUrl}
                swatch={preferences.avatarSwatch}
                size="lg"
              />
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-base sm:text-lg font-bold tracking-tight text-[#F5F5F7] truncate">
                    {form.name || 'Owino Member'}
                  </h2>
                  {(form.username || profile?.username) ? (
                    <Badge variant="emerald" className="font-mono">
                      @{form.username || profile?.username}
                    </Badge>
                  ) : null}
                  {isPhoneVerified ? (
                    <span
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[#34D399]"
                      title="Phone verified via OTP"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    </span>
                  ) : null}
                </div>
                <p className="text-xs text-[#A1A1AA] truncate mt-0.5">
                  {user?.email}
                </p>
                {preferences.bioTagline ? (
                  <p className="text-xs text-[#71717A] truncate mt-0.5">
                    {preferences.bioTagline}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap shrink-0">
              {user?.id ? (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={handleCopyAccountId}
                  title="Copy unique account UUID"
                >
                  {copiedId ? (
                    <Check className="h-3.5 w-3.5 text-[#34D399]" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  <span className="font-mono text-[11px]">
                    {copiedId ? 'Copied ID' : `ID: ${user.id.slice(0, 8)}`}
                  </span>
                </Button>
              ) : null}
              <Badge variant="emerald">Active Session</Badge>
            </div>
          </div>
        </Card>

        {/* Mobile Horizontal SegmentedControl (< lg) */}
        <div className="lg:hidden">
          <SegmentedControl
            options={MOBILE_SEGMENT_OPTIONS}
            value={activeTab}
            onChange={handleTabChange}
            fullWidthOnMobile
            aria-label="Settings section"
          />
        </div>

        {/* Desktop Split: Sticky Vertical Rail (lg+) + Tab Content */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Sticky Vertical Section Rail (Desktop lg+) */}
          <aside
            aria-label="Settings sections"
            className="hidden lg:block lg:col-span-3 sticky top-20 space-y-4"
          >
            <div className="rounded-xl bg-[#0D0D10] border border-white/[0.09] p-2 space-y-1">
              {NAV_SECTIONS.map((section) => {
                const Icon = section.icon;
                const active = activeTab === section.id;
                return (
                  <button
                    key={section.id}
                    type="button"
                    onClick={() => handleTabChange(section.id)}
                    className={cn(
                      'w-full flex items-start gap-3 rounded-xl px-3 py-2.5 text-left transition-colors cursor-pointer',
                      active
                        ? 'bg-[#10B981]/14 border border-[#10B981]/35 text-[#F5F5F7]'
                        : 'border border-transparent text-[#A1A1AA] hover:text-[#F5F5F7] hover:bg-white/[0.04]',
                    )}
                  >
                    <Icon
                      className={cn(
                        'h-4 w-4 mt-0.5 shrink-0',
                        active ? 'text-[#34D399]' : 'text-[#71717A]',
                      )}
                    />
                    <div className="min-w-0">
                      <div
                        className={cn(
                          'text-xs font-semibold',
                          active ? 'text-[#34D399]' : 'text-[#F5F5F7]',
                        )}
                      >
                        {section.label}
                      </div>
                      <div className="text-[11px] text-[#71717A] mt-0.5 leading-snug">
                        {section.description}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="rounded-xl bg-[#0D0D10] border border-white/[0.09] p-2 space-y-1">
              <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#71717A]">
                Dedicated Tools
              </div>
              <Link
                href="/settings/financial-profile"
                className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium text-[#A1A1AA] hover:text-[#F5F5F7] hover:bg-white/[0.04] transition-colors"
              >
                <Sparkles className="h-3.5 w-3.5 text-[#34D399] shrink-0" />
                <span>Financial Profile</span>
              </Link>
              <Link
                href="/settings/import"
                className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium text-[#A1A1AA] hover:text-[#F5F5F7] hover:bg-white/[0.04] transition-colors"
              >
                <UploadCloud className="h-3.5 w-3.5 text-[#71717A] shrink-0" />
                <span>Import CSV Statement</span>
              </Link>
              <Link
                href="/settings/migration/splitwise"
                className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium text-[#A1A1AA] hover:text-[#F5F5F7] hover:bg-white/[0.04] transition-colors"
              >
                <FileSpreadsheet className="h-3.5 w-3.5 text-[#71717A] shrink-0" />
                <span>Splitwise Migration</span>
              </Link>
            </div>
          </aside>

          {/* Main Tab Content */}
          <div className="lg:col-span-9 min-w-0">
            {activeTab === 'profile' ? (
              <ProfileSettingsTab
                form={form}
                preferences={preferences}
                userEmail={user?.email || ''}
                profileId={profile?.id}
                googleAvatarUrl={googleAvatar}
                usernameStatus={usernameStatus}
                isPhoneVerified={isPhoneVerified}
                onPhoneVerified={() => setIsPhoneVerified(true)}
                onFormChange={handleFormChange}
                onPreferencesChange={handlePreferencesChange}
                refreshProfile={refreshProfile}
              />
            ) : null}

            {activeTab === 'financial' ? (
              <FinancialUpiTab
                form={form}
                preferences={preferences}
                onFormChange={handleFormChange}
                onPreferencesChange={handlePreferencesChange}
              />
            ) : null}

            {activeTab === 'preferences' ? (
              <PreferencesTab
                preferences={preferences}
                accent={accent}
                onAccentChange={setAccent}
                onPreferencesChange={handlePreferencesChange}
              />
            ) : null}

            {activeTab === 'security' ? (
              <SecurityDataTab
                userId={user?.id}
                userEmail={user?.email}
                form={form}
                preferences={preferences}
                isPhoneVerified={isPhoneVerified}
                updatePassword={updatePassword}
                signOut={signOut}
              />
            ) : null}
          </div>
        </div>
      </div>

      {/* Sticky Save Action Bar (Only when changes are unsaved) */}
      {isDirty ? (
        <div
          role="region"
          aria-label="Unsaved changes bar"
          className="fixed bottom-[calc(var(--tabbar-h,56px)+var(--safe-bottom,0px)+12px)] md:bottom-6 left-1/2 -translate-x-1/2 z-30 w-[calc(100%-24px)] max-w-xl"
        >
          <div className="rounded-xl bg-[#141418]/96 backdrop-blur-xl border border-[#10B981]/40 shadow-[0_20px_48px_-8px_rgba(0,0,0,0.85)] px-4 py-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="h-2.5 w-2.5 rounded-full bg-[#FBBF24] shrink-0 animate-pulse" />
              <span className="text-xs sm:text-sm font-medium text-[#F5F5F7] truncate">
                Unsaved changes
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={saving}
                onClick={handleDiscardChanges}
              >
                Discard
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                loading={saving}
                onClick={() => void handleSaveAll()}
              >
                <Save className="h-3.5 w-3.5" />
                <span>Save Changes</span>
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </AppLayout>
  );
}

function SettingsSkeletonFallback() {
  return (
    <AppLayout>
      <div className="space-y-5">
        <PageHeaderSkeleton />
        <ListRowsSkeleton rows={4} />
      </div>
    </AppLayout>
  );
}

export default function SettingsPage() {
  return (
    <Suspense fallback={<SettingsSkeletonFallback />}>
      <SettingsContent />
    </Suspense>
  );
}
