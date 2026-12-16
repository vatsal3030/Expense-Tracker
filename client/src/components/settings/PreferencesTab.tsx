'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Bell,
  Check,
  Compass,
  EyeOff,
  Gauge,
  Moon,
  Palette,
  Sparkles,
  Volume2,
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
import { showToast } from '@/components/feedback/Toast';
import { useOnboarding } from '@/providers/OnboardingProvider';
import { routes } from '@/lib/routes';
import {
  ACCENT_PRESETS,
  type AccentPreset,
} from '@/providers/ThemeProvider';
import { cn } from '@/lib/utils';
import type {
  BudgetAlertThreshold,
  EffectsLevel,
  EmailFrequency,
  UserPreferencesState,
} from './settingsTypes';

export interface PreferencesTabProps {
  preferences: UserPreferencesState;
  accent: AccentPreset;
  onAccentChange: (accent: AccentPreset) => void;
  onPreferencesChange: (patch: Partial<UserPreferencesState>) => void;
}

const EFFECTS_OPTIONS: Array<{
  key: EffectsLevel;
  label: string;
  badge: string;
  desc: string;
}> = [
  {
    key: 'balanced',
    label: 'Balanced',
    badge: 'Default',
    desc: 'Crisp surface depth and 60fps scrolling with subtle elevation.',
  },
  {
    key: 'rich',
    label: 'Rich',
    badge: 'Desktop',
    desc: 'Enhanced backdrop diffusion and interactive specular highlights.',
  },
  {
    key: 'lite',
    label: 'Lite',
    badge: 'Battery',
    desc: 'Solid obsidian surfaces without backdrop blur for maximum speed.',
  },
];

function PrefToggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn(
        'w-11 h-6 rounded-full transition-colors relative shrink-0 cursor-pointer',
        checked ? 'bg-[var(--brand-primary)]' : 'bg-white/[0.14]',
      )}
    >
      <span
        className={cn(
          'block w-5 h-5 rounded-full bg-[#060608] transition-transform',
          checked ? 'translate-x-[22px]' : 'translate-x-0.5',
        )}
      />
    </button>
  );
}

export function PreferencesTab({
  preferences,
  accent,
  onAccentChange,
  onPreferencesChange,
}: PreferencesTabProps) {
  const { startTour } = useOnboarding();
  const [showWizardInSidebar, setShowWizardInSidebar] = useState(true);

  useEffect(() => {
    try {
      setShowWizardInSidebar(
        localStorage.getItem('owino_hide_setup_wizard_nav') !== 'true',
      );
    } catch {
      // Storage unavailable
    }
  }, []);

  const handleToggleWizardSidebar = (next: boolean) => {
    setShowWizardInSidebar(next);
    try {
      if (next) {
        localStorage.removeItem('owino_hide_setup_wizard_nav');
      } else {
        localStorage.setItem('owino_hide_setup_wizard_nav', 'true');
      }
      window.dispatchEvent(new Event('owino:sidebar-prefs-changed'));
    } catch {
      // Storage unavailable
    }
    showToast(
      next
        ? 'Setup Wizard restored to the sidebar.'
        : 'Setup Wizard hidden from the sidebar. You can reopen it here anytime.',
      'info',
    );
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Left: Alerts, Rules & Workspace Behavior */}
      <div className="lg:col-span-7 space-y-5">
        <Card>
          <CardHeader className="flex-row items-start justify-between gap-3 space-y-0">
            <div>
              <CardTitle>Notification Rules &amp; Digests</CardTitle>
              <CardDescription>
                Control when Owino notifies you about splits, settlements, and budgets
              </CardDescription>
            </div>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() =>
                showToast('Test alert delivered to your notification feed.', 'info')
              }
              className="shrink-0"
            >
              <Bell className="h-3.5 w-3.5 text-[#34D399]" />
              <span>Test Alert</span>
            </Button>
          </CardHeader>

          <CardContent className="space-y-5">
            <div className="flex items-center justify-between gap-4">
              <div className="min-w-0">
                <div className="text-sm font-medium text-[#F5F5F7]">
                  Targeted In-App Alerts
                </div>
                <p className="text-xs text-[#71717A] mt-0.5">
                  Only notify when you are directly included in a split or owed money.
                </p>
              </div>
              <PrefToggle
                checked={preferences.involvedOnlyNotifications}
                onChange={(next) =>
                  onPreferencesChange({ involvedOnlyNotifications: next })
                }
                label="Toggle targeted in-app alerts"
              />
            </div>

            <div className="border-t border-white/[0.08] pt-4 flex items-center justify-between gap-4">
              <div className="flex items-start gap-2.5 min-w-0">
                <Volume2 className="h-4 w-4 text-[#34D399] mt-0.5 shrink-0" />
                <div className="min-w-0">
                  <div className="text-sm font-medium text-[#F5F5F7]">
                    Audio Feedback Chimes
                  </div>
                  <p className="text-xs text-[#71717A] mt-0.5">
                    Play subtle confirmation cues when recording expenses or settlements.
                  </p>
                </div>
              </div>
              <PrefToggle
                checked={preferences.soundEffects}
                onChange={(next) => onPreferencesChange({ soundEffects: next })}
                label="Toggle audio feedback"
              />
            </div>

            <div className="border-t border-white/[0.08] pt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="settings-budget-threshold"
                  className="block text-xs font-medium text-[#A1A1AA]"
                >
                  Budget Alert Threshold
                </label>
                <select
                  id="settings-budget-threshold"
                  value={preferences.budgetAlertThreshold}
                  onChange={(e) =>
                    onPreferencesChange({
                      budgetAlertThreshold: e.target
                        .value as BudgetAlertThreshold,
                    })
                  }
                  className="flex h-11 w-full rounded-xl bg-[#141418] px-3.5 text-sm text-[#F5F5F7] border border-white/[0.10] hover:border-white/[0.18] focus:border-[#10B981]/60 focus:outline-none"
                >
                  <option value="50" className="bg-[#141418]">
                    At 50% of budget limit
                  </option>
                  <option value="75" className="bg-[#141418]">
                    At 75% of budget limit
                  </option>
                  <option value="80" className="bg-[#141418]">
                    At 80% (Recommended)
                  </option>
                  <option value="90" className="bg-[#141418]">
                    At 90% of budget limit
                  </option>
                  <option value="100" className="bg-[#141418]">
                    At 100% of budget limit
                  </option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="settings-email-frequency"
                  className="block text-xs font-medium text-[#A1A1AA]"
                >
                  Email Digest Frequency
                </label>
                <select
                  id="settings-email-frequency"
                  value={preferences.emailFrequency}
                  onChange={(e) =>
                    onPreferencesChange({
                      emailFrequency: e.target.value as EmailFrequency,
                    })
                  }
                  className="flex h-11 w-full rounded-xl bg-[#141418] px-3.5 text-sm text-[#F5F5F7] border border-white/[0.10] hover:border-white/[0.18] focus:border-[#10B981]/60 focus:outline-none"
                >
                  <option value="instant" className="bg-[#141418]">
                    Instant Real-time Alerts
                  </option>
                  <option value="daily" className="bg-[#141418]">
                    Daily Morning Digest (9:00 AM)
                  </option>
                  <option value="weekly" className="bg-[#141418]">
                    Weekly Friday Summary
                  </option>
                  <option value="never" className="bg-[#141418]">
                    Do not send email digests
                  </option>
                </select>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Privacy &amp; Table Density</CardTitle>
            <CardDescription>
              Adjust visual discretion and list density across screens
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-start gap-2.5 min-w-0">
                <EyeOff className="h-4 w-4 text-[#34D399] mt-0.5 shrink-0" />
                <div className="min-w-0">
                  <div className="text-sm font-medium text-[#F5F5F7]">
                    Privacy Screen Mode (Blur Balances)
                  </div>
                  <p className="text-xs text-[#71717A] mt-0.5">
                    Masks sensitive rupee totals when viewing your ledger in public spaces.
                  </p>
                </div>
              </div>
              <PrefToggle
                checked={preferences.privacyBlur}
                onChange={(next) => onPreferencesChange({ privacyBlur: next })}
                label="Toggle privacy screen mode"
              />
            </div>

            <div className="border-t border-white/[0.08] pt-4 flex items-center justify-between gap-4">
              <div className="flex items-start gap-2.5 min-w-0">
                <Gauge className="h-4 w-4 text-[#34D399] mt-0.5 shrink-0" />
                <div className="min-w-0">
                  <div className="text-sm font-medium text-[#F5F5F7]">
                    Compact Table Row Density
                  </div>
                  <p className="text-xs text-[#71717A] mt-0.5">
                    Reduces vertical list padding so power users see more entries per viewport.
                  </p>
                </div>
              </div>
              <PrefToggle
                checked={preferences.compactDensity}
                onChange={(next) =>
                  onPreferencesChange({ compactDensity: next })
                }
                label="Toggle compact row density"
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Compass className="h-4 w-4 text-[var(--brand-primary)]" />
              <span>Setup Wizard &amp; Guided Tour</span>
            </CardTitle>
            <CardDescription>
              Reopen the interactive walkthrough anytime without resetting your groups, expenses, or preferences
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            <div className="flex flex-col sm:flex-row gap-2.5">
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() => startTour(0, false)}
                className="flex-1"
              >
                <Sparkles className="h-4 w-4" />
                <span>Launch Setup Wizard</span>
              </Button>
              <Link
                href={routes.onboarding}
                className="inline-flex h-9 flex-1 items-center justify-center rounded-lg border border-white/[0.12] bg-[#141418] px-3.5 text-xs font-medium text-[#F2F7F4] hover:bg-[#1B221F] transition-colors"
              >
                Re-run Onboarding Steps
              </Link>
            </div>

            <div className="border-t border-white/[0.08] pt-3.5 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <div className="text-sm font-medium text-[#F5F5F7]">
                  Show Setup Wizard in sidebar
                </div>
                <p className="text-xs text-[#8A978F] mt-0.5">
                  Keep a shortcut in the desktop sidebar. Always accessible here and in mobile Hub.
                </p>
              </div>
              <PrefToggle
                checked={showWizardInSidebar}
                onChange={handleToggleWizardSidebar}
                label="Show Setup Wizard in sidebar"
              />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Right: Appearance, Brand Accent & Effects Fidelity */}
      <div className="lg:col-span-5 space-y-5">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2">
                <Palette className="h-4 w-4 text-[var(--brand-primary)]" />
                <span>Brand Accent Color</span>
              </CardTitle>
              <Badge variant="emerald">Live</Badge>
            </div>
            <CardDescription>
              Defines primary buttons, active tabs, and focus accents
            </CardDescription>
          </CardHeader>

          <CardContent className="grid grid-cols-2 gap-2.5">
            {Object.values(ACCENT_PRESETS).map((preset) => {
              const selected = (accent || 'emerald') === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onAccentChange(preset.id)}
                  className={cn(
                    'rounded-xl border p-3 text-left transition-colors cursor-pointer',
                    selected
                      ? 'bg-[#141418]'
                      : 'bg-[#141418]/60 border-white/[0.09] hover:border-white/[0.18]',
                  )}
                  style={selected ? { borderColor: preset.hex } : undefined}
                >
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span
                      className="h-5 w-5 rounded-full flex items-center justify-center border border-white/20"
                      style={{ backgroundColor: preset.hex }}
                    >
                      {selected ? (
                        <Check
                          className="h-3 w-3 stroke-[3]"
                          style={{ color: preset.fg }}
                        />
                      ) : null}
                    </span>
                    <span className="text-[10px] font-medium text-[#71717A]">
                      {preset.badge}
                    </span>
                  </div>
                  <div className="text-xs font-semibold text-[#F5F5F7]">
                    {preset.name}
                  </div>
                  <div className="text-[10px] font-mono text-[#71717A] mt-0.5">
                    {preset.hex.toUpperCase()}
                  </div>
                </button>
              );
            })}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#34D399]" />
              <span>Visual Effects Fidelity</span>
            </CardTitle>
            <CardDescription>
              Balance translucency blur against battery and GPU load
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-2.5">
            {EFFECTS_OPTIONS.map((eff) => {
              const selected = (preferences.effectsLevel || 'balanced') === eff.key;
              return (
                <button
                  key={eff.key}
                  type="button"
                  onClick={() => onPreferencesChange({ effectsLevel: eff.key })}
                  className={cn(
                    'w-full rounded-xl border p-3 text-left transition-colors cursor-pointer',
                    selected
                      ? 'bg-[var(--accent-soft)] border-[var(--brand-primary)]/50'
                      : 'bg-[#141418] border-white/[0.09] hover:border-white/[0.18]',
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={cn(
                        'text-xs font-semibold',
                        selected ? 'text-[var(--brand-primary)]' : 'text-[#F5F5F7]',
                      )}
                    >
                      {eff.label}
                    </span>
                    <Badge variant={selected ? 'emerald' : 'secondary'}>
                      {eff.badge}
                    </Badge>
                  </div>
                  <p className="text-[11px] text-[#71717A] mt-1 leading-snug">
                    {eff.desc}
                  </p>
                </button>
              );
            })}

            <div className="rounded-xl bg-[#0A0A0D] border border-white/[0.08] p-3 flex items-center gap-3 mt-2">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#10B981]/14 border border-[#10B981]/30 text-[#34D399]">
                <Moon className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[#F5F5F7]">
                  Pure Obsidian Dark v3
                </div>
                <div className="text-[11px] text-[#71717A]">
                  Zero-glare dark surfaces tuned for WCAG AA contrast.
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
