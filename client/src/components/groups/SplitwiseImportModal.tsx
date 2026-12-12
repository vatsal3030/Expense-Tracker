'use client';

import React, { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  UploadCloud,
  Users,
} from 'lucide-react';
import Sheet from '@/components/ui/Sheet';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { showToast } from '@/components/feedback/Toast';
import { exportApi } from '@/lib/api';
import { triggerDataRefresh } from '@/lib/events';
import { invalidateAppQueries } from '@/providers/QueryProvider';
import { routes } from '@/lib/routes';
import { cn } from '@/lib/utils';
import { GROUP_TYPES, GROUP_TYPE_CONFIG, cleanMemberName } from './groupTypes';

interface SplitwiseImportModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess?: (groupId: string) => void;
  currentUserName?: string;
}

interface ParsedExpenseRow {
  date: string;
  description: string;
  category: string;
  cost: number;
  currency: string;
  shares: Record<string, number>;
}

interface MemberMapping {
  columnName: string;
  isCurrentUser: boolean;
  guestEmail?: string;
}

const SAMPLE_CSV = `Date,Description,Category,Cost,Currency,Alice,Bob,Charlie
2026-10-20,"Goa Beach Shack Dinner","Dining out",2400.00,INR,1600.00,-800.00,-800.00
2026-10-21,"Self-Drive Car Rental","Taxi",3000.00,INR,-1000.00,2000.00,-1000.00
2026-10-22,"Supermarket Supplies","Groceries",1200.00,INR,-400.00,-400.00,800.00
2026-10-23,"Settle up","Payment",800.00,INR,-800.00,800.00,0.00`;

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

export default function SplitwiseImportModal({
  open,
  onClose,
  onSuccess,
  currentUserName = 'You',
}: SplitwiseImportModalProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [dragOver, setDragOver] = useState(false);
  const [fileName, setFileName] = useState('');
  const [groupName, setGroupName] = useState('');
  const [groupType, setGroupType] = useState('TRIP');
  const [detectedCurrency, setDetectedCurrency] = useState('INR');
  const [members, setMembers] = useState<MemberMapping[]>([]);
  const [parsedRows, setParsedRows] = useState<ParsedExpenseRow[]>([]);
  const [currentUserCol, setCurrentUserCol] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [importSummary, setImportSummary] = useState<{
    groupId: string;
    groupName: string;
    expensesCount: number;
    settlementsCount: number;
    membersCount: number;
  } | null>(null);

  const handleReset = () => {
    setStep(1);
    setFileName('');
    setGroupName('');
    setMembers([]);
    setParsedRows([]);
    setCurrentUserCol('');
    setError(null);
    setImportSummary(null);
  };

  const handleClose = () => {
    if (loading) return;
    handleReset();
    onClose();
  };

  const processCsvText = (csvText: string, suggestedName: string) => {
    try {
      setError(null);
      const lines = csvText.split(/\r?\n/).filter((l) => l.trim().length > 0);
      if (lines.length < 2) {
        throw new Error(
          'CSV file is empty or missing a header and expense rows.',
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
          'CSV format unrecognized. Expected at least "Description" and "Cost" columns.',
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
          `Found only ${memberCols.length} member column(s). At least 2 members are required.`,
        );
      }

      const rows: ParsedExpenseRow[] = [];
      let foundCurrency = 'INR';

      for (let i = 1; i < lines.length; i++) {
        const values = parseCsvLine(lines[i]);
        if (values.length < 2) continue;

        const date =
          dateIdx !== -1 && values[dateIdx]
            ? values[dateIdx]
            : new Date().toISOString();
        const description =
          descIdx !== -1 && values[descIdx] ? values[descIdx] : 'Expense';
        const category =
          catIdx !== -1 && values[catIdx] ? values[catIdx] : 'General';
        const rawCost =
          costIdx !== -1 && values[costIdx]
            ? values[costIdx].replace(/[^0-9.-]/g, '')
            : '0';
        const cost = Math.abs(parseFloat(rawCost) || 0);

        if (currIdx !== -1 && values[currIdx] && values[currIdx].length === 3) {
          foundCurrency = values[currIdx].toUpperCase();
        }

        const shares: Record<string, number> = {};
        memberCols.forEach((mCol) => {
          const mIdx = header.indexOf(mCol);
          if (mIdx !== -1 && values[mIdx]) {
            const rawDelta = values[mIdx].replace(/[^0-9.-]/g, '');
            shares[mCol] = parseFloat(rawDelta) || 0;
          } else {
            shares[mCol] = 0;
          }
        });

        if (cost > 0) {
          rows.push({
            date,
            description,
            category,
            cost,
            currency: foundCurrency,
            shares,
          });
        }
      }

      if (rows.length === 0) {
        throw new Error('No valid expense rows found in the uploaded file.');
      }

      let defaultYou = memberCols[0];
      const normalizedCurrent = currentUserName.toLowerCase().trim();
      const match = memberCols.find(
        (m) =>
          m.toLowerCase().trim() === normalizedCurrent ||
          m.toLowerCase().includes(normalizedCurrent) ||
          normalizedCurrent.includes(m.toLowerCase()),
      );
      if (match) defaultYou = match;

      setDetectedCurrency(foundCurrency);
      setParsedRows(rows);
      setGroupName(
        suggestedName
          .replace(/(_expenses|_splitwise|\.csv)/gi, '')
          .replace(/[_-]/g, ' ')
          .trim() || 'Imported Group',
      );
      setCurrentUserCol(defaultYou);
      setMembers(
        memberCols.map((col) => ({
          columnName: col,
          isCurrentUser: col === defaultYou,
        })),
      );
      setStep(2);
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Failed to parse Splitwise CSV file.';
      setError(msg);
    }
  };

  const handleFileUpload = (file: File) => {
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target?.result;
      if (typeof text === 'string' && text) {
        processCsvText(text, file.name);
      }
    };
    reader.readAsText(file);
  };

  const handleLoadSample = () => {
    setFileName('Goa_Trip_Splitwise_Export.csv');
    processCsvText(SAMPLE_CSV, 'Goa Trip 2026');
  };

  const handleSelectCurrentUser = (colName: string) => {
    setCurrentUserCol(colName);
    setMembers((prev) =>
      prev.map((m) => ({
        ...m,
        isCurrentUser: m.columnName === colName,
      })),
    );
  };

  const handleExecuteImport = async () => {
    setLoading(true);
    setError(null);
    try {
      const payload = {
        groupName: groupName.trim(),
        groupType,
        currency: detectedCurrency,
        membersMapping: members.map((m) => ({
          columnName: m.columnName,
          isCurrentUser: m.isCurrentUser,
          guestEmail: m.guestEmail || undefined,
        })),
        expenses: parsedRows,
      };

      const res = await exportApi.importSplitwise(payload);
      if (res.data?.success && res.data?.data) {
        const summary = res.data.data;
        setImportSummary(summary);
        setStep(3);
        triggerDataRefresh({ type: 'group' });
        await invalidateAppQueries([['groups'], ['dashboard']]);
        showToast(`Imported "${summary.groupName}"`, 'success');
        onSuccess?.(summary.groupId);
      } else {
        throw new Error(res.data?.error || 'Import failed.');
      }
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data
          ?.error ||
        (err instanceof Error ? err.message : 'Failed to import Splitwise CSV.');
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Sheet
      open={open}
      onClose={handleClose}
      title="Import from Splitwise"
      subtitle="Import CSV group history and balances in one step"
      maxWidth={680}
      snapPoint="90%"
    >
      <div className="space-y-4 pb-1">
        {error ? (
          <div
            role="alert"
            className="rounded-xl bg-[#FB7185]/12 border border-[#FB7185]/35 px-3.5 py-2.5 text-xs font-medium text-[#FB7185]"
          >
            {error}
          </div>
        ) : null}

        {/* STEP 1: FILE UPLOAD */}
        {step === 1 && (
          <div className="space-y-4">
            <div className="space-y-1">
              <h3 className="text-sm font-semibold text-[#F5F5F7]">
                Upload your Splitwise export (.csv)
              </h3>
              <p className="text-xs text-[#A1A1AA] leading-relaxed">
                In Splitwise, open your group settings and choose{' '}
                <span className="text-[#F5F5F7] font-medium">
                  Export as spreadsheet (.csv)
                </span>
                .
              </p>
            </div>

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
                const file = e.dataTransfer.files[0];
                if (file) handleFileUpload(file);
              }}
              className={cn(
                'rounded-2xl border-2 border-dashed p-6 sm:p-8 text-center transition-colors cursor-pointer',
                dragOver
                  ? 'border-[#10B981] bg-[#10B981]/10'
                  : 'border-white/[0.14] bg-[#141418] hover:border-white/[0.26] hover:bg-[#1B1B21]',
              )}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleFileUpload(file);
                }}
              />
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#10B981]/14 border border-[#10B981]/30 text-[#34D399]">
                <UploadCloud className="h-5 w-5" />
              </div>
              <p className="text-sm font-semibold text-[#F5F5F7]">
                Drop your Splitwise CSV here
              </p>
              <p className="mt-1 text-xs text-[#71717A]">
                or click to choose a file from your device
              </p>
            </div>

            <div className="rounded-xl bg-[#141418] border border-white/[0.08] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-xs font-medium text-[#F5F5F7]">
                  Want to preview first?
                </div>
                <div className="text-[11px] text-[#71717A]">
                  Test with a sample 4-expense Goa Trip CSV.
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
                <span>Load Sample CSV</span>
              </Button>
            </div>

            <div className="flex justify-end pt-1">
              <Button type="button" variant="secondary" onClick={handleClose}>
                Cancel
              </Button>
            </div>
          </div>
        )}

        {/* STEP 2: MAPPING & PREVIEW */}
        {step === 2 && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-[#F5F5F7]">
                  Verify group &amp; members
                </h3>
                <p className="text-xs text-[#71717A] truncate">
                  Parsed from <span className="text-[#A1A1AA]">{fileName}</span>
                </p>
              </div>
              <div className="flex items-center gap-1.5 flex-wrap">
                <Badge variant="emerald" className="tabular-nums">
                  {parsedRows.length} bills
                </Badge>
                <Badge variant="secondary" className="tabular-nums">
                  {members.length} members
                </Badge>
                <Badge variant="outline">{detectedCurrency}</Badge>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2 space-y-1.5">
                <label
                  htmlFor="splitwise-group-name"
                  className="block text-xs font-medium text-[#A1A1AA]"
                >
                  Group name
                </label>
                <Input
                  id="splitwise-group-name"
                  value={groupName}
                  onChange={(e) => setGroupName(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="splitwise-group-type"
                  className="block text-xs font-medium text-[#A1A1AA]"
                >
                  Category
                </label>
                <select
                  id="splitwise-group-type"
                  value={groupType}
                  onChange={(e) => setGroupType(e.target.value)}
                  className="flex h-11 w-full rounded-xl bg-[#141418] px-3.5 text-sm text-[#F5F5F7] border border-white/[0.10] hover:border-white/[0.18] focus:border-[#10B981]/60 focus:outline-none"
                >
                  {GROUP_TYPES.map((t) => (
                    <option key={t} value={t} className="bg-[#141418] text-[#F5F5F7]">
                      {GROUP_TYPE_CONFIG[t]?.label || t}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Which column is YOU */}
            <div className="rounded-xl bg-[#141418] border border-white/[0.08] p-3.5 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#F5F5F7]">
                <Users className="h-3.5 w-3.5 text-[#34D399]" />
                <span>Which column is you?</span>
              </div>
              <p className="text-[11px] text-[#71717A]">
                Select your name so personal balances link to your account.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {members.map((m) => {
                  const selected = m.columnName === currentUserCol;
                  return (
                    <button
                      key={m.columnName}
                      type="button"
                      onClick={() => handleSelectCurrentUser(m.columnName)}
                      className={cn(
                        'flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left transition-colors cursor-pointer',
                        selected
                          ? 'bg-[#10B981]/14 border-[#10B981]/45 text-[#F5F5F7]'
                          : 'bg-[#0D0D10] border-white/[0.08] text-[#A1A1AA] hover:text-[#F5F5F7]',
                      )}
                    >
                      <span className="text-xs font-semibold truncate">
                        {cleanMemberName(m.columnName)}
                      </span>
                      <Badge variant={selected ? 'emerald' : 'secondary'}>
                        {selected ? 'You' : 'Member'}
                      </Badge>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Preview table */}
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-[#71717A]">
                <FileSpreadsheet className="h-3.5 w-3.5" />
                <span>
                  Preview ({Math.min(parsedRows.length, 3)} of {parsedRows.length})
                </span>
              </div>
              <div className="rounded-xl bg-[#141418] border border-white/[0.08] divide-y divide-white/[0.07] overflow-hidden">
                {parsedRows.slice(0, 3).map((row, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-medium text-[#F5F5F7] truncate">
                        {row.description}
                      </div>
                      <div className="text-[11px] text-[#71717A]">
                        {row.category} ·{' '}
                        {new Date(row.date).toLocaleDateString('en-IN')}
                      </div>
                    </div>
                    <span className="font-semibold text-[#F5F5F7] tabular-nums shrink-0">
                      {detectedCurrency} {row.cost.toFixed(2)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pt-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setStep(1)}
                disabled={loading}
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Back</span>
              </Button>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={handleClose}
                  disabled={loading}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  loading={loading}
                  disabled={!groupName.trim() || members.length < 2}
                  onClick={handleExecuteImport}
                >
                  <span>Import {parsedRows.length} Bills</span>
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* STEP 3: SUCCESS */}
        {step === 3 && importSummary && (
          <div className="py-4 text-center space-y-5">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#10B981]/16 border border-[#10B981]/35 text-[#34D399]">
              <CheckCircle2 className="h-7 w-7" />
            </div>

            <div className="space-y-1">
              <h3 className="text-lg font-bold text-[#F5F5F7]">
                Import completed
              </h3>
              <p className="text-xs text-[#A1A1AA] max-w-sm mx-auto">
                <span className="text-[#F5F5F7] font-medium">
                  {importSummary.groupName}
                </span>{' '}
                is ready with all bills and settled balances synced.
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div className="rounded-xl bg-[#141418] border border-white/[0.08] p-3">
                <div className="text-xl font-bold text-[#34D399] tabular-nums">
                  {importSummary.expensesCount}
                </div>
                <div className="text-[11px] text-[#71717A] mt-0.5">
                  Bills imported
                </div>
              </div>
              <div className="rounded-xl bg-[#141418] border border-white/[0.08] p-3">
                <div className="text-xl font-bold text-[#F5F5F7] tabular-nums">
                  {importSummary.membersCount}
                </div>
                <div className="text-[11px] text-[#71717A] mt-0.5">Members</div>
              </div>
              <div className="rounded-xl bg-[#141418] border border-white/[0.08] p-3">
                <div className="text-xl font-bold text-[#FBBF24] tabular-nums">
                  {importSummary.settlementsCount}
                </div>
                <div className="text-[11px] text-[#71717A] mt-0.5">
                  Settlements
                </div>
              </div>
            </div>

            <Button
              type="button"
              variant="primary"
              size="lg"
              className="w-full rounded-full"
              onClick={() => {
                const targetId = importSummary.groupId;
                handleClose();
                router.push(routes.groupDetail(targetId));
              }}
            >
              <span>Open Group</span>
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        )}
      </div>
    </Sheet>
  );
}
