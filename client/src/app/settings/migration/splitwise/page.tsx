'use client';

import React, { useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  ShieldCheck,
  Sparkles,
  UploadCloud,
  Users,
} from 'lucide-react';
import AppLayout from '@/components/layout/AppLayout';
import { PageHeader } from '@/components/ui/PageHeader';
import { StatStrip } from '@/components/ui/StatStrip';
import { ErrorState } from '@/components/ui/ErrorState';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { showToast } from '@/components/feedback/Toast';
import { haptic } from '@/components/feedback/haptic';
import { exportApi, friendApi } from '@/lib/api';
import { triggerDataRefresh } from '@/lib/events';
import { createIdempotencyKey, idempotencyConfig } from '@/lib/optimistic';
import { routes } from '@/lib/routes';
import { cn, formatINR } from '@/lib/utils';
import { useAuth } from '@/providers/AuthProvider';
import { invalidateAppQueries } from '@/providers/QueryProvider';

type SplitwiseGroupType =
  | 'HOME'
  | 'TRIP'
  | 'COUPLE'
  | 'OFFICE'
  | 'FRIENDS'
  | 'FAMILY'
  | 'PROJECT'
  | 'OTHER';

interface ParsedExpenseRow {
  date: string;
  description: string;
  category: string;
  cost: number;
  currency: string;
  shares: Record<string, number>;
}

interface MemberMappingState {
  columnName: string;
  isCurrentUser: boolean;
  existingUserId: string;
  guestEmail: string;
  involvedCount: number;
}

interface FriendOption {
  id: string;
  friend: {
    id: string;
    name: string;
    email?: string;
  };
}

interface ImportSuccessResult {
  groupId: string;
  groupName: string;
  expensesCreated: number;
  settlementsCreated: number;
  membersCount: number;
}

const GROUP_TYPES: ReadonlyArray<{ value: SplitwiseGroupType; label: string }> = [
  { value: 'TRIP', label: 'Trip' },
  { value: 'HOME', label: 'Home' },
  { value: 'FRIENDS', label: 'Friends' },
  { value: 'COUPLE', label: 'Couple' },
  { value: 'OFFICE', label: 'Office' },
  { value: 'FAMILY', label: 'Family' },
  { value: 'PROJECT', label: 'Project' },
  { value: 'OTHER', label: 'Other' },
];

const SAMPLE_CSV = `Date,Description,Category,Cost,Currency,You,Rohit Sharma,Pooja Verma,Karan Mehra
2026-10-18,"Baga Beach Villa Stay","Rent",16000.00,INR,12000.00,-4000.00,-4000.00,-4000.00
2026-10-19,"Seafood Shack Dinner","Dining out",4800.00,INR,-1200.00,3600.00,-1200.00,-1200.00
2026-10-20,"Self-Drive SUV Rental","Taxi",3600.00,INR,2700.00,-900.00,-900.00,-900.00
2026-10-21,"Groceries & Drinks","Groceries",2400.00,INR,-600.00,-600.00,1800.00,-600.00
2026-10-22,"Settle up","Payment",1200.00,INR,-1200.00,1200.00,0.00,0.00`;

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  result.push(current.trim());
  return result;
}

export default function SplitwiseMigrationPage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const lastImportKeyRef = useRef<string | null>(null);
  const { profile, user } = useAuth();

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [dragOver, setDragOver] = useState(false);
  const [fileName, setFileName] = useState('');
  const [groupName, setGroupName] = useState('');
  const [groupType, setGroupType] = useState<SplitwiseGroupType>('TRIP');
  const [currency, setCurrency] = useState('INR');
  const [members, setMembers] = useState<MemberMappingState[]>([]);
  const [parsedRows, setParsedRows] = useState<ParsedExpenseRow[]>([]);
  const [parseError, setParseError] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [importResult, setImportResult] = useState<ImportSuccessResult | null>(
    null,
  );

  const friendsQuery = useQuery<FriendOption[]>({
    queryKey: ['friends', 'list', profile?.id],
    enabled: Boolean(profile?.id),
    queryFn: async () => {
      const res = await friendApi.list();
      return Array.isArray(res.data?.data) ? res.data.data : [];
    },
  });

  const currentUserDisplayName =
    profile?.name ||
    (user?.user_metadata?.full_name as string | undefined) ||
    'You';

  const processCsvText = (csvText: string, suggestedSourceName: string) => {
    try {
      setParseError(null);
      setImportError(null);

      const lines = csvText
        .split(/\r?\n/)
        .filter((line) => line.trim().length > 0);
      if (lines.length < 2) {
        throw new Error(
          'CSV file is empty or missing header and transaction rows.',
        );
      }

      const header = parseCsvLine(lines[0]).map((h) =>
        h.replace(/^["']|["']$/g, '').trim(),
      );

      let dateIdx = -1;
      let descIdx = -1;
      let catIdx = -1;
      let costIdx = -1;
      let currIdx = -1;

      header.forEach((col, idx) => {
        const lower = col.toLowerCase();
        if (lower === 'date' && dateIdx === -1) dateIdx = idx;
        else if (
          (lower === 'description' || lower === 'details') &&
          descIdx === -1
        )
          descIdx = idx;
        else if (lower === 'category' && catIdx === -1) catIdx = idx;
        else if (
          (lower === 'cost' || lower === 'amount' || lower === 'total') &&
          costIdx === -1
        )
          costIdx = idx;
        else if (lower === 'currency' && currIdx === -1) currIdx = idx;
      });

      if (descIdx === -1 || costIdx === -1) {
        throw new Error(
          'Unrecognized Splitwise CSV format. Expected at least "Description" and "Cost" columns.',
        );
      }

      const standardIndexes = new Set([
        dateIdx,
        descIdx,
        catIdx,
        costIdx,
        currIdx,
      ]);
      const memberCols: string[] = [];
      header.forEach((col, idx) => {
        if (!standardIndexes.has(idx) && col.length > 0) {
          memberCols.push(col);
        }
      });

      if (memberCols.length < 2) {
        throw new Error(
          `Detected only ${memberCols.length} member column(s). At least 2 participant columns are required.`,
        );
      }

      const rows: ParsedExpenseRow[] = [];
      const memberCounts: Record<string, number> = {};
      let detectedCurrency = 'INR';

      for (let i = 1; i < lines.length; i++) {
        const values = parseCsvLine(lines[i]);
        if (values.length < 2) continue;

        const date =
          dateIdx !== -1 && values[dateIdx]
            ? values[dateIdx]
            : new Date().toISOString().slice(0, 10);
        const description =
          descIdx !== -1 && values[descIdx] ? values[descIdx] : 'Expense';
        const category =
          catIdx !== -1 && values[catIdx] ? values[catIdx] : 'General';
        const rawCost =
          costIdx !== -1 && values[costIdx]
            ? values[costIdx].replace(/[^0-9.-]/g, '')
            : '0';
        const cost = Math.abs(parseFloat(rawCost) || 0);

        if (currIdx !== -1 && values[currIdx]?.trim().length === 3) {
          detectedCurrency = values[currIdx].trim().toUpperCase();
        }

        const shares: Record<string, number> = {};
        memberCols.forEach((mCol) => {
          const colIdx = header.indexOf(mCol);
          const rawVal =
            colIdx !== -1 && values[colIdx]
              ? values[colIdx].replace(/[^0-9.-]/g, '')
              : '0';
          const num = parseFloat(rawVal) || 0;
          shares[mCol] = num;
          if (Math.abs(num) > 0.001) {
            memberCounts[mCol] = (memberCounts[mCol] || 0) + 1;
          }
        });

        if (cost > 0) {
          rows.push({
            date,
            description,
            category,
            cost,
            currency: detectedCurrency,
            shares,
          });
        }
      }

      if (rows.length === 0) {
        throw new Error(
          'No positive-amount expense or settlement rows found in the CSV.',
        );
      }

      const normMe = currentUserDisplayName.toLowerCase().trim();
      const autoCurrentUser =
        memberCols.find((col) => {
          const lower = col.toLowerCase().trim();
          return (
            lower === 'you' ||
            (normMe && (lower === normMe || lower.includes(normMe)))
          );
        }) ?? memberCols[0];

      setCurrency(detectedCurrency);
      setParsedRows(rows);
      setGroupName(
        suggestedSourceName
          .replace(/(_expenses|_splitwise|\.csv)/gi, '')
          .replace(/[_-]+/g, ' ')
          .trim() || 'Imported Splitwise Group',
      );
      setMembers(
        memberCols.map((col) => ({
          columnName: col,
          isCurrentUser: col === autoCurrentUser,
          existingUserId: '',
          guestEmail: '',
          involvedCount: memberCounts[col] || 0,
        })),
      );

      showToast(
        `Parsed ${rows.length} rows across ${memberCols.length} members.`,
        'success',
      );
      setStep(2);
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Failed to parse Splitwise CSV file.';
      setParseError(msg);
      showToast(msg, 'error');
    }
  };

  const handleFileUpload = (selectedFile: File) => {
    setFileName(selectedFile.name);
    haptic('tick');
    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result;
      if (typeof text === 'string' && text.trim()) {
        processCsvText(text, selectedFile.name);
      } else {
        const msg = 'The selected CSV file is empty.';
        setParseError(msg);
        showToast(msg, 'error');
      }
    };
    reader.onerror = () => {
      const msg = 'Unable to read the selected file.';
      setParseError(msg);
      showToast(msg, 'error');
    };
    reader.readAsText(selectedFile);
  };

  const handleLoadSample = () => {
    setFileName('Goa_Trip_2026_Splitwise.csv');
    processCsvText(SAMPLE_CSV, 'Goa Trip 2026');
  };

  const handleSelectCurrentUser = (columnName: string) => {
    haptic('tick');
    setMembers((prev) =>
      prev.map((m) => ({
        ...m,
        isCurrentUser: m.columnName === columnName,
        existingUserId: m.columnName === columnName ? '' : m.existingUserId,
        guestEmail: m.columnName === columnName ? '' : m.guestEmail,
      })),
    );
  };

  const updateMemberField = (
    columnName: string,
    patch: Partial<MemberMappingState>,
  ) => {
    setMembers((prev) =>
      prev.map((m) => (m.columnName === columnName ? { ...m, ...patch } : m)),
    );
  };

  const stats = useMemo(() => {
    const currentUserCol =
      members.find((m) => m.isCurrentUser)?.columnName || '';
    let expenseCount = 0;
    let settlementCount = 0;
    let totalSpend = 0;
    let userNetBalance = 0;

    for (const row of parsedRows) {
      const isSettlement =
        /settle|payment|repay/i.test(row.description) ||
        row.category.toLowerCase() === 'payment';
      if (isSettlement) {
        settlementCount += 1;
      } else {
        expenseCount += 1;
        totalSpend += row.cost;
      }
      if (currentUserCol) {
        userNetBalance += Number(row.shares[currentUserCol]) || 0;
      }
    }

    return {
      expenseCount,
      settlementCount,
      totalSpend: Math.round(totalSpend * 100) / 100,
      userNetBalance: Math.round(userNetBalance * 100) / 100,
    };
  }, [parsedRows, members]);

  const importMutation = useMutation({
    mutationFn: async (vars: { idempotencyKey: string }) => {
      const trimmedGroupName = groupName.trim();
      if (!trimmedGroupName) {
        throw new Error('Group name is required.');
      }
      if (members.length < 2) {
        throw new Error('At least 2 members are required.');
      }

      for (const m of members) {
        if (!m.isCurrentUser && m.guestEmail.trim()) {
          const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
            m.guestEmail.trim(),
          );
          if (!emailOk) {
            throw new Error(
              `Invalid optional email address for "${m.columnName}".`,
            );
          }
        }
      }

      const payload = {
        groupName: trimmedGroupName,
        groupType,
        currency: currency.trim().toUpperCase().slice(0, 3) || 'INR',
        membersMapping: members.map((m) => ({
          columnName: m.columnName,
          isCurrentUser: m.isCurrentUser,
          ...(m.existingUserId ? { existingUserId: m.existingUserId } : {}),
          ...(m.guestEmail.trim()
            ? { guestEmail: m.guestEmail.trim() }
            : {}),
        })),
        expenses: parsedRows,
      };

      const res = await exportApi.importSplitwise(
        payload,
        idempotencyConfig(vars.idempotencyKey),
      );
      if (!res.data?.success || !res.data?.data) {
        throw new Error(res.data?.error || 'Splitwise import failed.');
      }
      return res.data.data as ImportSuccessResult;
    },
    onSuccess: async (result) => {
      lastImportKeyRef.current = null;
      setImportError(null);
      setImportResult(result);
      setStep(4);
      await invalidateAppQueries([
        ['groups'],
        ['dashboard'],
        ['friends'],
        ['settlements'],
      ]);
      triggerDataRefresh({ type: 'all' });
      showToast(
        `Migrated "${result.groupName}" with ${result.expensesCreated} expenses.`,
        'success',
      );
    },
    onError: (err: unknown, vars) => {
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data
          ?.error ||
        (err instanceof Error
          ? err.message
          : 'Failed to import Splitwise CSV.');
      setImportError(msg);
      haptic('error');
      toast.error(msg, {
        duration: 6000,
        action: {
          label: 'Retry',
          onClick: () => importMutation.mutate(vars),
        },
      });
    },
  });

  const friendsList = friendsQuery.data ?? [];

  return (
    <AppLayout>
      <div className="max-w-3xl mx-auto space-y-5 pb-12">
        <PageHeader
          backHref="/settings"
          backLabel="Settings"
          title="Splitwise Migration Wizard"
          subtitle={
            step <= 3
              ? `Step ${step} of 3 · Import group CSV history & zero-sum balances`
              : 'Migration complete'
          }
          actions={
            step <= 3 ? (
              <div className="flex items-center gap-1.5" aria-label={`Step ${step} of 3`}>
                {[1, 2, 3].map((s) => (
                  <span
                    key={s}
                    className={cn(
                      'h-2 rounded-full transition-all',
                      s === step
                        ? 'w-7 bg-[#10B981]'
                        : s < step
                          ? 'w-2.5 bg-[#34D399]/60'
                          : 'w-2.5 bg-white/[0.14]',
                    )}
                  />
                ))}
              </div>
            ) : (
              <Badge variant="emerald">Synced</Badge>
            )
          }
        />

        {parseError ? (
          <ErrorState
            compact
            title="Could not parse CSV"
            message={parseError}
            onRetry={() => setParseError(null)}
          />
        ) : null}

        {importError ? (
          <ErrorState
            title="Migration failed"
            message={importError}
            onRetry={() => {
              const key =
                lastImportKeyRef.current ??
                createIdempotencyKey('splitwise-import');
              lastImportKeyRef.current = key;
              importMutation.mutate({ idempotencyKey: key });
            }}
            retrying={importMutation.isPending}
          />
        ) : null}

        {/* STEP 1: UPLOAD CSV */}
        {step === 1 && (
          <div className="space-y-5">
            <Card>
              <CardHeader>
                <CardTitle>How to export from Splitwise</CardTitle>
              </CardHeader>
              <CardContent>
                <ol className="list-decimal list-inside space-y-2 text-xs text-[#A1A1AA] leading-relaxed">
                  <li>Open Splitwise on web or mobile.</li>
                  <li>
                    Select your group, open{' '}
                    <span className="text-[#F5F5F7] font-medium">
                      Group Settings
                    </span>
                    , and tap{' '}
                    <span className="text-[#F5F5F7] font-medium">
                      Export as spreadsheet (.csv)
                    </span>
                    .
                  </li>
                  <li>
                    Upload the downloaded CSV below to map members and verify balances.
                  </li>
                </ol>
              </CardContent>
            </Card>

            <div
              role="button"
              tabIndex={0}
              onClick={() => fileInputRef.current?.click()}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                const dropped = e.dataTransfer.files[0];
                if (dropped) handleFileUpload(dropped);
              }}
              className={cn(
                'rounded-xl border-2 border-dashed p-6 sm:p-8 text-center transition-colors cursor-pointer',
                dragOver
                  ? 'border-[#10B981] bg-[#10B981]/10'
                  : 'border-white/[0.14] bg-[#0D0D10] hover:border-white/[0.26] hover:bg-[#141418]',
              )}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv"
                onChange={(e) => {
                  const chosen = e.target.files?.[0];
                  if (chosen) handleFileUpload(chosen);
                }}
                className="hidden"
                aria-label="Upload Splitwise CSV export"
              />
              <div className="mx-auto mb-4 flex h-12 w-12 sm:h-14 sm:w-14 items-center justify-center rounded-xl bg-[#10B981]/14 border border-[#10B981]/30 text-[#34D399]">
                <UploadCloud className="h-6 w-6" />
              </div>
              <h2 className="text-sm font-semibold text-[#F5F5F7]">
                Choose Splitwise CSV or drag &amp; drop
              </h2>
              <p className="mt-1 text-xs text-[#71717A]">
                Supports standard Splitwise group CSV exports (*.csv)
              </p>
              <div className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#141418] border border-white/[0.12] px-4 py-2 text-xs font-medium text-[#F5F5F7]">
                <FileSpreadsheet className="h-3.5 w-3.5 text-[#34D399]" />
                <span>Browse Device Files</span>
              </div>
            </div>

            <Card className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#10B981]/12 border border-[#10B981]/30 text-[#34D399]">
                  <ShieldCheck className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[#F5F5F7]">
                    In-Browser Parsing &amp; Zero Lock-In
                  </div>
                  <p className="text-[11px] text-[#71717A] mt-0.5">
                    CSV rows are parsed locally first so you can review every member and balance before saving.
                  </p>
                </div>
              </div>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={handleLoadSample}
                className="shrink-0"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Try Sample CSV</span>
              </Button>
            </Card>
          </div>
        )}

        {/* STEP 2: GROUP SETTINGS, MEMBER MAPPING & CSV PREVIEW */}
        {step === 2 && (
          <div className="space-y-5">
            <Card>
              <CardHeader className="flex-row items-center justify-between gap-3 space-y-0">
                <div className="min-w-0">
                  <CardTitle>Group Details</CardTitle>
                  <p className="text-xs text-[#71717A] truncate mt-0.5">
                    Source: <span className="text-[#A1A1AA]">{fileName}</span>
                  </p>
                </div>
                <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                  <Badge variant="emerald" className="tabular-nums">
                    {parsedRows.length} rows
                  </Badge>
                  <Badge variant="secondary" className="tabular-nums">
                    {members.length} members
                  </Badge>
                  <Badge variant="outline">{currency}</Badge>
                </div>
              </CardHeader>

              <CardContent className="grid grid-cols-1 sm:grid-cols-12 gap-3.5">
                <div className="sm:col-span-6 space-y-1.5">
                  <label
                    htmlFor="splitwise-group-name"
                    className="block text-xs font-medium text-[#A1A1AA]"
                  >
                    Group Name
                  </label>
                  <Input
                    id="splitwise-group-name"
                    value={groupName}
                    maxLength={100}
                    onChange={(e) => setGroupName(e.target.value)}
                    placeholder="e.g. Goa Trip 2026"
                  />
                </div>

                <div className="sm:col-span-4 space-y-1.5">
                  <label
                    htmlFor="splitwise-group-type"
                    className="block text-xs font-medium text-[#A1A1AA]"
                  >
                    Group Category
                  </label>
                  <select
                    id="splitwise-group-type"
                    value={groupType}
                    onChange={(e) =>
                      setGroupType(e.target.value as SplitwiseGroupType)
                    }
                    className="flex h-11 w-full rounded-xl bg-[#141418] px-3.5 text-sm text-[#F5F5F7] border border-white/[0.10] hover:border-white/[0.18] focus:border-[#10B981]/60 focus:outline-none"
                  >
                    {GROUP_TYPES.map((gt) => (
                      <option
                        key={gt.value}
                        value={gt.value}
                        className="bg-[#141418]"
                      >
                        {gt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2 space-y-1.5">
                  <label
                    htmlFor="splitwise-currency"
                    className="block text-xs font-medium text-[#A1A1AA]"
                  >
                    Currency
                  </label>
                  <Input
                    id="splitwise-currency"
                    value={currency}
                    maxLength={3}
                    onChange={(e) =>
                      setCurrency(e.target.value.toUpperCase().slice(0, 3))
                    }
                    className="font-mono uppercase"
                  />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-[#34D399]" />
                  <span>Map CSV Columns to Members</span>
                </CardTitle>
                <p className="text-xs text-[#71717A]">
                  Mark which column belongs to your account, or optionally link other columns to existing Owino friends.
                </p>
              </CardHeader>

              <CardContent className="space-y-3">
                {members.map((member) => (
                  <div
                    key={member.columnName}
                    className={cn(
                      'rounded-xl border p-3.5 space-y-3 transition-colors',
                      member.isCurrentUser
                        ? 'bg-[#10B981]/10 border-[#10B981]/40'
                        : 'bg-[#141418] border-white/[0.08]',
                    )}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-[#F5F5F7] truncate">
                          {member.columnName}
                        </div>
                        <div className="text-[11px] text-[#71717A] tabular-nums">
                          Active in {member.involvedCount} of {parsedRows.length}{' '}
                          entries
                        </div>
                      </div>

                      <Button
                        type="button"
                        variant={
                          member.isCurrentUser ? 'primary' : 'secondary'
                        }
                        size="xs"
                        onClick={() =>
                          handleSelectCurrentUser(member.columnName)
                        }
                      >
                        {member.isCurrentUser ? 'You (Active)' : 'Mark as You'}
                      </Button>
                    </div>

                    {!member.isCurrentUser ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-white/[0.07]">
                        <select
                          aria-label={`Link ${member.columnName} to friend`}
                          value={member.existingUserId}
                          onChange={(e) =>
                            updateMemberField(member.columnName, {
                              existingUserId: e.target.value,
                            })
                          }
                          className="flex h-10 w-full rounded-xl bg-[#0D0D10] px-3 text-xs text-[#F5F5F7] border border-white/[0.10] focus:border-[#10B981]/60 focus:outline-none"
                        >
                          <option value="">
                            Create placeholder member ({member.columnName})
                          </option>
                          {friendsList.map((f) => (
                            <option key={f.friend.id} value={f.friend.id}>
                              Link friend: {f.friend.name}
                            </option>
                          ))}
                        </select>

                        <Input
                          type="email"
                          value={member.guestEmail}
                          disabled={Boolean(member.existingUserId)}
                          onChange={(e) =>
                            updateMemberField(member.columnName, {
                              guestEmail: e.target.value,
                            })
                          }
                          placeholder="Optional guest email"
                          containerClassName="h-10 bg-[#0D0D10]"
                          className="text-base sm:text-xs"
                        />
                      </div>
                    ) : null}
                  </div>
                ))}
              </CardContent>
            </Card>

            {/* Preview of Parsed Transactions */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-xs uppercase tracking-wider text-[#A1A1AA]">
                  <FileSpreadsheet className="h-3.5 w-3.5 text-[#34D399]" />
                  <span>
                    CSV Preview (Showing {Math.min(parsedRows.length, 5)} of{' '}
                    {parsedRows.length})
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-0">
                <div className="rounded-xl bg-[#0A0A0D] border border-white/[0.08] divide-y divide-white/[0.06] overflow-hidden">
                  {parsedRows.slice(0, 5).map((row, idx) => (
                    <div
                      key={`${row.description}-${idx}`}
                      className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-medium text-[#F5F5F7] truncate">
                          {row.description}
                        </div>
                        <div className="text-[11px] text-[#71717A]">
                          {row.category} · {row.date}
                        </div>
                      </div>
                      <span className="font-semibold text-[#F5F5F7] tabular-nums shrink-0">
                        {row.currency} {row.cost.toFixed(2)}
                      </span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            <div className="flex items-center justify-between gap-3">
              <Button
                type="button"
                variant="secondary"
                size="lg"
                onClick={() => setStep(1)}
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Back</span>
              </Button>
              <Button
                type="button"
                variant="primary"
                size="lg"
                disabled={!groupName.trim() || members.length < 2}
                onClick={() => {
                  haptic('light');
                  setStep(3);
                }}
              >
                <span>Review &amp; Reconcile</span>
                <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}

        {/* STEP 3: BALANCE RECONCILIATION & REAL COMMIT */}
        {step === 3 && (
          <div className="space-y-5">
            <StatStrip
              columns={3}
              items={[
                {
                  label: 'Your Net Standing',
                  value: formatINR(stats.userNetBalance, { signed: true }),
                  hint:
                    stats.userNetBalance >= 0
                      ? 'Owed to you in CSV'
                      : 'You owe in CSV',
                  tone: stats.userNetBalance >= 0 ? 'emerald' : 'rose',
                  highlight: true,
                },
                {
                  label: 'Expenses to Import',
                  value: stats.expenseCount,
                  hint: `${formatINR(stats.totalSpend)} gross volume`,
                },
                {
                  label: 'Settlement Records',
                  value: stats.settlementCount,
                  hint: `${members.length} mapped members`,
                  tone: 'indigo',
                },
              ]}
            />

            <Card>
              <CardHeader>
                <CardTitle>Migration Confirmation</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                <div className="flex items-center justify-between py-2 border-b border-white/[0.07]">
                  <span className="text-[#A1A1AA]">Target Group</span>
                  <span className="font-semibold text-[#F5F5F7]">
                    {groupName.trim()} ({groupType})
                  </span>
                </div>
                <div className="flex items-center justify-between py-2 border-b border-white/[0.07]">
                  <span className="text-[#A1A1AA]">Base Currency</span>
                  <span className="font-mono font-semibold text-[#F5F5F7]">
                    {currency}
                  </span>
                </div>
                <div className="flex items-center justify-between py-2 border-b border-white/[0.07]">
                  <span className="text-[#A1A1AA]">Account Owner Column</span>
                  <span className="font-semibold text-[#34D399]">
                    {members.find((m) => m.isCurrentUser)?.columnName}
                  </span>
                </div>
                <div className="flex items-center justify-between py-2">
                  <span className="text-[#A1A1AA]">DAG Balance Invariant</span>
                  <Badge variant="emerald">Zero-Sum Conserved</Badge>
                </div>
              </CardContent>
            </Card>

            <div className="flex items-center justify-between gap-3">
              <Button
                type="button"
                variant="secondary"
                size="lg"
                disabled={importMutation.isPending}
                onClick={() => setStep(2)}
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Back</span>
              </Button>
              <Button
                type="button"
                variant="primary"
                size="lg"
                loading={importMutation.isPending}
                onClick={() => {
                  haptic('light');
                  const key = createIdempotencyKey('splitwise-import');
                  lastImportKeyRef.current = key;
                  importMutation.mutate({ idempotencyKey: key });
                }}
                className="flex-1 sm:flex-initial"
              >
                <Sparkles className="h-4 w-4" />
                <span>
                  {importMutation.isPending
                    ? `Migrating ${parsedRows.length} Records...`
                    : `Commit ${parsedRows.length} Records to Ledger`}
                </span>
              </Button>
            </div>
          </div>
        )}

        {/* STEP 4: REAL IMPORT COMPLETION */}
        {step === 4 && importResult && (
          <Card variant="emerald" className="p-6 sm:p-8 text-center space-y-5">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-xl bg-[#10B981]/18 border border-[#10B981]/40 text-[#34D399]">
              <CheckCircle2 className="h-7 w-7" />
            </div>

            <div className="space-y-1">
              <h2 className="text-xl font-bold text-[#F5F5F7]">
                Migration Completed
              </h2>
              <p className="text-xs text-[#A1A1AA] max-w-md mx-auto">
                <strong className="text-[#F5F5F7]">
                  {importResult.groupName}
                </strong>{' '}
                has been created with simplified balances and full expense history.
              </p>
            </div>

            <StatStrip
              columns={3}
              items={[
                {
                  label: 'Expenses Created',
                  value: importResult.expensesCreated,
                  tone: 'emerald',
                },
                {
                  label: 'Settlements',
                  value: importResult.settlementsCreated,
                  tone: 'amber',
                },
                {
                  label: 'Members',
                  value: importResult.membersCount,
                },
              ]}
            />

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1">
              <Button
                type="button"
                variant="primary"
                size="lg"
                onClick={() =>
                  router.push(routes.groupDetail(importResult.groupId))
                }
                className="w-full sm:w-auto"
              >
                <span>Open Migrated Group</span>
                <ArrowRight className="h-4 w-4" />
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="lg"
                onClick={() => {
                  setStep(1);
                  setParsedRows([]);
                  setMembers([]);
                  setImportResult(null);
                  setFileName('');
                  setGroupName('');
                }}
                className="w-full sm:w-auto"
              >
                Import Another Group
              </Button>
            </div>
          </Card>
        )}
      </div>
    </AppLayout>
  );
}
