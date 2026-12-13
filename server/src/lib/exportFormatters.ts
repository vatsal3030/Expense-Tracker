/**
 * Standardized Financial Export Helpers (RFC 4180 CSV + Formula Safety + UTF-8 BOM)
 */

const FORMULA_TRIGGER_RE = /^[=+\-@\t\r]/;

export function sanitizeCsvCell(raw: unknown): string {
  if (raw === null || raw === undefined) return '""';
  let str = String(raw).replace(/\r\n/g, ' ').replace(/[\r\n]/g, ' ').trim();
  // Neutralize Excel/Sheets CSV formula injection (=cmd, +SUM, -1+1, @import)
  if (FORMULA_TRIGGER_RE.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

export function buildCsvDocument(headers: string[], rows: Array<Array<unknown>>): Buffer {
  const headerLine = headers.map((h) => sanitizeCsvCell(h)).join(',');
  const dataLines = rows.map((row) => row.map((cell) => sanitizeCsvCell(cell)).join(','));
  const csvBody = [headerLine, ...dataLines].join('\r\n');
  // Prepend UTF-8 BOM (\uFEFF) so Excel & Google Sheets render ₹ and Unicode reliably
  return Buffer.from('\uFEFF' + csvBody, 'utf8');
}
