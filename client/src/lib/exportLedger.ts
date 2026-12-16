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

/**
 * Extracts a safe filename from a Content-Disposition header when present.
 */
export function extractFilenameFromDisposition(
  contentDisposition: string | null | undefined,
  fallbackFilename: string
): string {
  if (!contentDisposition) return fallbackFilename;

  const utf8Match = contentDisposition.match(/filename\*\s*=\s*UTF-8''([^;]+)/i);
  if (utf8Match?.[1]) {
    try {
      const decoded = decodeURIComponent(utf8Match[1].trim().replace(/^"|"$/g, ''));
      const safe = decoded.replace(/[\\/:*?"<>|\r\n]/g, '_').trim();
      if (safe) return safe;
    } catch {
      // Fall through to standard filename match
    }
  }

  const plainMatch = contentDisposition.match(/filename\s*=\s*"?([^";\r\n]+)"?/i);
  if (plainMatch?.[1]) {
    const safe = plainMatch[1].trim().replace(/[\\/:*?"<>|\r\n]/g, '_').trim();
    if (safe) return safe;
  }

  return fallbackFilename;
}

/**
 * Parses an error message from an Axios/server failure whose body may be a JSON Blob.
 */
export async function extractBlobErrorMessage(
  error: unknown,
  fallbackMessage: string
): Promise<string> {
  const respData = (error as { response?: { data?: unknown } })?.response?.data;

  if (respData instanceof Blob) {
    try {
      const text = await respData.text();
      if (text) {
        const parsed = JSON.parse(text) as { error?: unknown; message?: unknown };
        if (typeof parsed.error === 'string' && parsed.error.trim()) {
          return parsed.error.trim();
        }
        if (typeof parsed.message === 'string' && parsed.message.trim()) {
          return parsed.message.trim();
        }
      }
    } catch {
      // Non-JSON error blob — return fallback below
    }
  } else if (respData && typeof respData === 'object') {
    const record = respData as { error?: unknown; message?: unknown };
    if (typeof record.error === 'string' && record.error.trim()) {
      return record.error.trim();
    }
    if (typeof record.message === 'string' && record.message.trim()) {
      return record.message.trim();
    }
  }

  if (error instanceof Error && error.message.trim()) {
    return error.message.trim();
  }

  return fallbackMessage;
}

/**
 * Downloads a binary/text response Blob cleanly, guarding against JSON error payloads.
 */
export async function saveBlobFromResponse(
  blobOrData: Blob | BlobPart,
  fallbackFilename: string,
  contentDisposition?: string | null,
  mimeType?: string
): Promise<void> {
  let blob: Blob;
  if (blobOrData instanceof Blob) {
    blob = mimeType && !blobOrData.type
      ? new Blob([blobOrData], { type: mimeType })
      : blobOrData;
  } else {
    blob = new Blob([blobOrData], { type: mimeType || 'application/octet-stream' });
  }

  if (blob.type && blob.type.toLowerCase().includes('application/json') && !fallbackFilename.toLowerCase().endsWith('.json')) {
    const text = await blob.text();
    let message = 'Export failed on the server.';
    try {
      const parsed = JSON.parse(text) as { error?: unknown; message?: unknown };
      if (typeof parsed.error === 'string' && parsed.error.trim()) {
        message = parsed.error.trim();
      } else if (typeof parsed.message === 'string' && parsed.message.trim()) {
        message = parsed.message.trim();
      }
    } catch {
      // Keep default message
    }
    throw new Error(message);
  }

  const filename = extractFilenameFromDisposition(contentDisposition, fallbackFilename);
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => window.URL.revokeObjectURL(url), 1000);
}
