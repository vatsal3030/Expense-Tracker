/**
 * Standardized Financial Export Helpers (RFC 4180 CSV + Formula Safety + UTF-8 BOM + JSON Envelope)
 */

const FORMULA_TRIGGER_RE = /^\s*[=+\-@\t\r]/;

export interface CsvCellOptions {
  preserveNewlines?: boolean;
}

export function sanitizeCsvCell(raw: unknown, options: CsvCellOptions = {}): string {
  const { preserveNewlines = true } = options;
  if (raw === null || raw === undefined) return '""';
  let str = String(raw).replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  if (!preserveNewlines) {
    str = str.replace(/\n/g, ' ');
  }
  str = str.trim();
  // Neutralize Excel/Sheets CSV formula injection (=cmd, +SUM, -1+1, @import, leading whitespace + trigger)
  if (FORMULA_TRIGGER_RE.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

export function buildCsvDocument(
  headers: string[],
  rows: Array<Array<unknown>>,
  options: CsvCellOptions = {},
): Buffer {
  const headerLine = headers.map((h) => sanitizeCsvCell(h, options)).join(',');
  const dataLines = rows.map((row) =>
    row.map((cell) => sanitizeCsvCell(cell, options)).join(','),
  );
  const csvBody = [headerLine, ...dataLines].join('\r\n');
  // Prepend UTF-8 BOM (\uFEFF) so Excel & Google Sheets render ₹ and Unicode reliably
  return Buffer.from('\uFEFF' + csvBody, 'utf8');
}

export interface JsonExportEnvelope<TRecord = Record<string, unknown>> {
  schemaVersion: 'owino.ledger.v1';
  exportedAt: string;
  scope: string;
  period: {
    from: string | null;
    to: string | null;
  };
  filters: Record<string, string | number | boolean | null>;
  summary: Record<string, unknown>;
  records: TRecord[];
  [key: string]: unknown;
}

export function buildJsonEnvelope<TRecord = Record<string, unknown>>(params: {
  scope: string;
  period?: { from?: Date | string | null; to?: Date | string | null };
  filters?: Record<string, string | number | boolean | null>;
  summary?: Record<string, unknown>;
  records: TRecord[];
  extra?: Record<string, unknown>;
}): JsonExportEnvelope<TRecord> {
  const toIso = (val?: Date | string | null): string | null => {
    if (!val) return null;
    if (val instanceof Date) return Number.isNaN(val.getTime()) ? null : val.toISOString();
    const d = new Date(val);
    return Number.isNaN(d.getTime()) ? String(val) : d.toISOString();
  };

  return {
    schemaVersion: 'owino.ledger.v1',
    exportedAt: new Date().toISOString(),
    scope: params.scope,
    period: {
      from: toIso(params.period?.from),
      to: toIso(params.period?.to),
    },
    filters: params.filters || {},
    summary: params.summary || { count: params.records.length },
    records: params.records,
    ...(params.extra || {}),
  };
}
