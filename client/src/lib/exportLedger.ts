const FORMULA_TRIGGER_RE = /^\s*[=+\-@\t\r]/;

/**
 * Neutralizes spreadsheet formula injection (CSV/Excel DDE) and escapes quotes per RFC 4180.
 */
export function sanitizeCsvCell(value: unknown): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const safe = FORMULA_TRIGGER_RE.test(raw) ? `'${raw}` : raw;
  const escaped = safe.replace(/"/g, '""');
  if (/[",\r\n]/.test(escaped) || FORMULA_TRIGGER_RE.test(raw)) {
    return `"${escaped}"`;
  }
  return escaped;
}

/**
 * Builds an Excel-compatible UTF-8 BOM CSV string with CRLF line endings.
 */
export function buildCsvDocument(headers: string[], rows: unknown[][]): string {
  const headerLine = headers.map(sanitizeCsvCell).join(',');
  const dataLines = rows.map((row) => row.map(sanitizeCsvCell).join(','));
  return `\uFEFF${[headerLine, ...dataLines].join('\r\n')}\r\n`;
}

/**
 * Wraps ledger rows and summary metrics in Owino's versioned JSON interchange schema.
 */
export function buildLedgerJsonExport<T>(options: {
  scopeLabel: string;
  period?: { from?: string; to?: string };
  summary?: Record<string, unknown>;
  records: T[];
  extra?: Record<string, unknown>;
}): Record<string, unknown> {
  return {
    schemaVersion: 'owino.ledger.v1',
    product: 'Owino (FairShare)',
    exportedAt: new Date().toISOString(),
    scope: options.scopeLabel,
    ...(options.period ? { period: options.period } : {}),
    recordCount: options.records.length,
    ...(options.summary ? { summary: options.summary } : {}),
    records: options.records,
    ...(options.extra ? options.extra : {}),
  };
}

export function triggerBlobDownload(
  content: BlobPart,
  mimeType: string,
  filename: string
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
}
