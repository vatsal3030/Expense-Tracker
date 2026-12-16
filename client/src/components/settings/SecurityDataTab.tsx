'use client';

import React, { useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  ArrowRight,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileSpreadsheet,
  FileText,
  KeyRound,
  Laptop,
  LogOut,
  Mail,
  Phone,
  RefreshCw,
  Scale,
  Shield,
  ShieldCheck,
  Trash2,
  UploadCloud,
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
import { expenseApi, exportApi, groupApi } from '@/lib/api';
import { extractBlobErrorMessage, saveBlobFromResponse } from '@/lib/exportLedger';
import { routes } from '@/lib/routes';
import {
  PREFERENCES_STORAGE_KEY,
  type ProfileFormState,
  type UserPreferencesState,
} from './settingsTypes';

export interface SecurityDataTabProps {
  userId?: string;
  userEmail?: string;
  form: ProfileFormState;
  preferences: UserPreferencesState;
  isPhoneVerified: boolean;
  updatePassword: (password: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
}

export function SecurityDataTab({
  userId,
  userEmail,
  form,
  preferences,
  isPhoneVerified,
  updatePassword,
  signOut,
}: SecurityDataTabProps) {
  const router = useRouter();

  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [updatingPassword, setUpdatingPassword] = useState(false);

  const [exporting, setExporting] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const exportingPdfRef = useRef(false);
  const [resetCacheOpen, setResetCacheOpen] = useState(false);

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (updatingPassword) return;
    if (newPassword.length < 8) {
      showToast('Password must be at least 8 characters long.', 'error');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      showToast('New passwords do not match.', 'error');
      return;
    }

    setUpdatingPassword(true);
    const { error } = await updatePassword(newPassword);
    if (error) {
      showToast(error, 'error');
    } else {
      showToast('Password updated successfully.', 'success');
      setNewPassword('');
      setConfirmNewPassword('');
    }
    setUpdatingPassword(false);
  };

  const handleExportFullArchive = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const [expensesRes, groupsRes] = await Promise.allSettled([
        expenseApi.list({ limit: 1000 }),
        groupApi.list(),
      ]);

      const archiveData = {
        exportTimestamp: new Date().toISOString(),
        userAccount: {
          id: userId,
          name: form.name,
          email: userEmail,
          phone: form.phone,
          currency: form.defaultCurrency,
          timezone: form.timezone,
          preferences,
        },
        expenses:
          expensesRes.status === 'fulfilled'
            ? expensesRes.value.data?.data
            : [],
        groups:
          groupsRes.status === 'fulfilled' ? groupsRes.value.data?.data : [],
      };

      const blob = new Blob([JSON.stringify(archiveData, null, 2)], {
        type: 'application/json',
      });
      const url = window.URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `owino_full_backup_${new Date().toISOString().split('T')[0]}.json`;
      anchor.click();
      window.URL.revokeObjectURL(url);
      showToast('Full JSON archive downloaded.', 'success');
    } catch {
      showToast('Failed to generate full account backup.', 'error');
    } finally {
      setExporting(false);
    }
  };

  const handleExportAccountSummaryPdf = async () => {
    if (exportingPdfRef.current) return;
    exportingPdfRef.current = true;
    setExportingPdf(true);
    try {
      const res = await exportApi.accountSummaryPdf();
      await saveBlobFromResponse(
        res.data,
        `owino_account_summary_${new Date().toISOString().split('T')[0]}.pdf`,
        res.headers?.['content-disposition'],
        'application/pdf',
      );
      showToast('Account Summary PDF downloaded.', 'success');
    } catch (err: unknown) {
      const msg = await extractBlobErrorMessage(
        err,
        'Failed to generate Account Summary PDF.',
      );
      showToast(msg, 'error');
    } finally {
      exportingPdfRef.current = false;
      setExportingPdf(false);
    }
  };

  const handleClearCacheAndDrafts = () => {
    try {
      localStorage.removeItem('owino_expense_new_draft');
      localStorage.removeItem(PREFERENCES_STORAGE_KEY);
    } catch {}
    setResetCacheOpen(false);
    showToast('Local drafts and preference cache cleared.', 'success');
    window.location.reload();
  };

  const handleLogout = async () => {
    await signOut();
    router.replace(routes.auth.login);
  };

  const passwordMismatch =
    confirmNewPassword.length > 0 && newPassword !== confirmNewPassword;

  return (
    <>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
        {/* Left Column: Security, Password & Danger Zone */}
        <div className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle>Authentication &amp; Active Session</CardTitle>
              <CardDescription>
                Verification status and current browser session metadata
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-3">
              <div className="flex items-center justify-between gap-3 rounded-xl bg-[#141418] border border-white/[0.08] p-3.5">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#10B981]/14 border border-[#10B981]/30 text-[#34D399]">
                    <Phone className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[#F5F5F7]">
                      Mobile Phone OTP Verification
                    </div>
                    <div className="text-[11px] text-[#71717A] truncate">
                      {isPhoneVerified && form.phone
                        ? `Linked to ${form.phone}`
                        : 'Verify your number in Profile settings'}
                    </div>
                  </div>
                </div>
                <Badge variant={isPhoneVerified ? 'emerald' : 'amber'}>
                  {isPhoneVerified ? 'Active' : 'Unverified'}
                </Badge>
              </div>

              <div className="flex items-center justify-between gap-3 rounded-xl bg-[#141418] border border-white/[0.08] p-3.5">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/[0.06] border border-white/[0.10] text-[#F5F5F7]">
                    <Laptop className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[#F5F5F7]">
                      Active Web Session
                    </div>
                    <div className="text-[11px] text-[#71717A] truncate">
                      Supabase JWT cryptographic session · TLS 1.3
                    </div>
                  </div>
                </div>
                <Badge variant="secondary">Current</Badge>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-[#34D399]" />
                <span>Update Password</span>
              </CardTitle>
              <CardDescription>
                Must be at least 8 characters. Applies immediately to future logins.
              </CardDescription>
            </CardHeader>

            <CardContent>
              <form onSubmit={handleChangePassword} className="space-y-3.5">
                <div className="space-y-1.5">
                  <label
                    htmlFor="settings-new-password"
                    className="block text-xs font-medium text-[#A1A1AA]"
                  >
                    New Password
                  </label>
                  <Input
                    id="settings-new-password"
                    type={showPassword ? 'text' : 'password'}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="At least 8 characters"
                    trailingElement={
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={
                          showPassword ? 'Hide password' : 'Show password'
                        }
                        className="p-1 text-[#71717A] hover:text-[#F5F5F7] cursor-pointer"
                      >
                        {showPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    }
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="settings-confirm-password"
                    className="block text-xs font-medium text-[#A1A1AA]"
                  >
                    Confirm New Password
                  </label>
                  <Input
                    id="settings-confirm-password"
                    type={showPassword ? 'text' : 'password'}
                    value={confirmNewPassword}
                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                    placeholder="Re-enter new password"
                    error={passwordMismatch}
                  />
                  {passwordMismatch ? (
                    <p className="text-[11px] text-[#FB7185]">
                      Passwords do not match.
                    </p>
                  ) : null}
                </div>

                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  loading={updatingPassword}
                  disabled={
                    updatingPassword ||
                    newPassword.length < 8 ||
                    newPassword !== confirmNewPassword
                  }
                >
                  Update Password
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card className="border-[#FB7185]/30 bg-[#110D0F]">
            <CardHeader>
              <CardTitle className="text-[#FB7185]">
                Session &amp; Danger Zone
              </CardTitle>
              <CardDescription>
                Reset local cache, end this session, or erase your account under DPDP Act 2023
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-3">
              <div className="flex flex-wrap gap-2.5">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setResetCacheOpen(true)}
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>Clear Local Drafts</span>
                </Button>

                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  onClick={() => void handleLogout()}
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Sign Out</span>
                </Button>
              </div>

              <div className="rounded-xl bg-black/30 border border-[#FB7185]/25 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[#FB7185]">
                    Permanent Account Deletion (DPDP Act)
                  </div>
                  <p className="text-[11px] text-[#A1A1AA] mt-0.5">
                    Review erasure audit, download CSV archive, and permanently delete account.
                  </p>
                </div>
                <Link
                  href="/settings/delete"
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-[#FB7185]/40 bg-[#FB7185]/12 px-3.5 text-xs font-semibold text-[#FB7185] hover:bg-[#FB7185]/20 transition-colors shrink-0"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Delete Account</span>
                </Link>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Data Portability, Imports & Legal */}
        <div className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle>Data Portability &amp; Imports</CardTitle>
              <CardDescription>
                Import bank statements, migrate from Splitwise, or download a JSON backup
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-3">
              <Link
                href="/settings/migration/splitwise"
                className="flex items-center justify-between gap-3 rounded-xl bg-[#141418] border border-white/[0.09] p-3.5 hover:border-[#10B981]/45 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#10B981]/14 border border-[#10B981]/30 text-[#34D399]">
                    <FileSpreadsheet className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[#F5F5F7]">
                      Splitwise 1-Click Migration
                    </div>
                    <div className="text-[11px] text-[#71717A]">
                      Import Splitwise group CSV exports with zero data loss
                    </div>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 text-[#71717A] shrink-0" />
              </Link>

              <Link
                href="/settings/import"
                className="flex items-center justify-between gap-3 rounded-xl bg-[#141418] border border-white/[0.09] p-3.5 hover:border-[#10B981]/45 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#818CF8]/14 border border-[#818CF8]/30 text-[#A5B4FC]">
                    <UploadCloud className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[#F5F5F7]">
                      Import Bank &amp; UPI Statement
                    </div>
                    <div className="text-[11px] text-[#71717A]">
                      Auto-classify PhonePe, GPay, Paytm, and bank CSVs
                    </div>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 text-[#71717A] shrink-0" />
              </Link>

              <Button
                type="button"
                variant="secondary"
                size="lg"
                loading={exportingPdf}
                onClick={() => void handleExportAccountSummaryPdf()}
                className="w-full"
              >
                <FileText className="h-4 w-4" />
                <span>
                  {exportingPdf
                    ? 'Generating PDF Summary...'
                    : 'Account Summary (PDF)'}
                </span>
              </Button>

              <Button
                type="button"
                variant="emerald-outline"
                size="lg"
                loading={exporting}
                onClick={() => void handleExportFullArchive()}
                className="w-full"
              >
                <Download className="h-4 w-4" />
                <span>
                  {exporting
                    ? 'Generating Archive...'
                    : 'Download Complete Data Backup (.json)'}
                </span>
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-[#34D399]" />
                  <span>Legal &amp; Compliance Center</span>
                </CardTitle>
                <Badge variant="emerald">DPDP Act 2023</Badge>
              </div>
              <CardDescription>
                Governed under the Digital Personal Data Protection Act, 2023 and IT Act, 2000 (India)
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-3">
              <Link
                href="/terms"
                className="flex items-center justify-between gap-3 rounded-xl bg-[#141418] border border-white/[0.09] p-3 hover:border-[#10B981]/40 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#10B981]/14 text-[#34D399]">
                    <Scale className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[#F5F5F7]">
                      Terms of Service
                    </div>
                    <div className="text-[11px] text-[#71717A]">
                      P2P ledger, UPI disclaimers &amp; jurisdiction
                    </div>
                  </div>
                </div>
                <ExternalLink className="h-3.5 w-3.5 text-[#71717A] shrink-0" />
              </Link>

              <Link
                href="/privacy"
                className="flex items-center justify-between gap-3 rounded-xl bg-[#141418] border border-white/[0.09] p-3 hover:border-[#10B981]/40 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#818CF8]/14 text-[#A5B4FC]">
                    <Shield className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[#F5F5F7]">
                      Privacy &amp; DPDP Notice
                    </div>
                    <div className="text-[11px] text-[#71717A]">
                      Data Principal rights (Sec 11–14) &amp; zero-ad pledge
                    </div>
                  </div>
                </div>
                <ExternalLink className="h-3.5 w-3.5 text-[#71717A] shrink-0" />
              </Link>

              <div className="rounded-xl bg-[#0A0A0D] border border-white/[0.08] p-3 space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#F5F5F7]">
                  <Mail className="h-3.5 w-3.5 text-[#34D399]" />
                  <span>Data Protection &amp; Grievance Officer</span>
                </div>
                <p className="text-[11px] text-[#A1A1AA]">
                  Maintainer: Vatsal Vadgama ·{' '}
                  <a
                    href="mailto:vatsalvadgama04@gmail.com"
                    className="text-[#34D399] font-medium hover:underline"
                  >
                    vatsalvadgama04@gmail.com
                  </a>
                </p>
                <p className="text-[10px] text-[#71717A]">
                  Statutory SLA: 30-day response under DPDP Rules. Escalation: Data Protection Board of India.
                </p>
              </div>
            </CardContent>
          </Card>

          <Card variant="inset">
            <CardContent className="pt-4 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#F5F5F7]">
                <Shield className="h-4 w-4 text-[#34D399]" />
                <span>Security Architecture</span>
              </div>
              <p className="text-[11px] text-[#71717A] leading-relaxed">
                Protected by Supabase JWT session verification, TLS 1.3 transport encryption, and balanced group totals across every ledger.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Clear Cache Confirmation Sheet */}
      <Sheet
        open={resetCacheOpen}
        onClose={() => setResetCacheOpen(false)}
        title="Clear local cache & drafts?"
        maxWidth={420}
      >
        <div className="space-y-4">
          <div className="rounded-xl bg-[#FBBF24]/10 border border-[#FBBF24]/30 p-3.5 flex items-start gap-2.5 text-xs text-[#FBBF24]">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>
              Removes locally cached form drafts and resets UI preferences to defaults. Your expenses, groups, and settlements in PostgreSQL will not be touched.
            </span>
          </div>

          <div className="flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setResetCacheOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              onClick={handleClearCacheAndDrafts}
            >
              Confirm Clear
            </Button>
          </div>
        </div>
      </Sheet>
    </>
  );
}
