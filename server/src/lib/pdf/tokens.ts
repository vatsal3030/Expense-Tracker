import type PDFDocument from 'pdfkit';

/**
 * Owino Print-Friendly A4 Financial Ledger Tokens
 * Restrained light-paper palette with ink-green & emerald accents.
 */
export const PDF_COLORS = {
  paper: '#FFFFFF',
  ink: '#0B1F1A',
  text: '#1F2937',
  muted: '#4B5563',
  subtle: '#6B7280',
  brand: '#065F46',
  brandSoft: '#ECFDF5',
  brandBorder: '#A7F3D0',
  accentMint: '#10B981',
  logoMint: '#2FD39A',
  debt: '#B42318',
  debtSoft: '#FEF3F2',
  debtBorder: '#FECACA',
  warning: '#B54708',
  warningSoft: '#FFFAEB',
  warningBorder: '#FDE68A',
  surface: '#F4F7F5',
  zebra: '#F9FBFA',
  border: '#D5DDD9',
  borderLight: '#E6ECE9',
} as const;

export const PDF_CHART_PALETTE = [
  '#065F46',
  '#10B981',
  '#0F766E',
  '#2563EB',
  '#B54708',
  '#7C3AED',
  '#BE185D',
  '#4B5563',
] as const;

export const PDF_PAGE_SIZES = {
  portrait: { width: 595.28, height: 841.89 },
  landscape: { width: 841.89, height: 595.28 },
} as const;

export const PDF_MARGINS = {
  top: 52,
  bottom: 50,
  left: 38,
  right: 38,
} as const;

export const PDF_FONTS = {
  regular: 'OwinoSans',
  bold: 'OwinoSans-Bold',
  italic: 'OwinoSans-Italic',
  mono: 'OwinoMono',
} as const;

export const IST_TIMEZONE = 'Asia/Kolkata';

let cachedFontPaths: {
  regular: string;
  bold: string;
  italic: string;
  mono: string;
} | null = null;

function resolveFontPaths() {
  if (!cachedFontPaths) {
    cachedFontPaths = {
      regular: require.resolve('dejavu-fonts-ttf/ttf/DejaVuSans.ttf'),
      bold: require.resolve('dejavu-fonts-ttf/ttf/DejaVuSans-Bold.ttf'),
      italic: require.resolve('dejavu-fonts-ttf/ttf/DejaVuSans-Oblique.ttf'),
      mono: require.resolve('dejavu-fonts-ttf/ttf/DejaVuSansMono.ttf'),
    };
  }
  return cachedFontPaths;
}

export function registerOwinoFonts(doc: InstanceType<typeof PDFDocument>): void {
  const fonts = resolveFontPaths();
  doc.registerFont(PDF_FONTS.regular, fonts.regular);
  doc.registerFont(PDF_FONTS.bold, fonts.bold);
  doc.registerFont(PDF_FONTS.italic, fonts.italic);
  doc.registerFont(PDF_FONTS.mono, fonts.mono);
  doc.font(PDF_FONTS.regular);
}

const CURRENCY_SYMBOLS: Record<string, string> = {
  INR: '₹',
  USD: '$',
  EUR: '€',
  GBP: '£',
  JPY: '¥',
  AUD: 'A$',
  CAD: 'C$',
  SGD: 'S$',
};

/**
 * Formats currency using en-IN grouping for INR and explicit symbols/codes
 * for other currencies. Uses Unicode minus (−) U+2212 for clean typography.
 */
export function formatCurrency(amount: number | string | null | undefined, currency = 'INR'): string {
  const raw = Number(amount ?? 0);
  const safeVal = Number.isFinite(raw) ? raw : 0;
  const rounded = Math.round(safeVal * 100) / 100;
  const isNegative = rounded < 0;
  const absVal = Math.abs(rounded);
  const code = (currency || 'INR').toUpperCase().trim();
  const locale = code === 'INR' ? 'en-IN' : 'en-US';
  const decimals = code === 'JPY' ? 0 : 2;
  const formatted = absVal.toLocaleString(locale, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  const symbol = CURRENCY_SYMBOLS[code] ?? `${code} `;
  return `${isNegative ? '−' : ''}${symbol}${formatted}`;
}

export function formatSignedCurrency(amount: number | string | null | undefined, currency = 'INR'): string {
  const raw = Number(amount ?? 0);
  const safeVal = Number.isFinite(raw) ? raw : 0;
  const rounded = Math.round(safeVal * 100) / 100;
  if (rounded > 0) return `+${formatCurrency(rounded, currency)}`;
  return formatCurrency(rounded, currency);
}

export function round2(value: number): number {
  return Math.round((Number.isFinite(value) ? value : 0) * 100) / 100;
}

/**
 * Formats dates as `DD MMM YYYY` in Asia/Kolkata (IST).
 */
export function formatPdfDate(dateInput: Date | string | number | null | undefined): string {
  if (dateInput === null || dateInput === undefined || dateInput === '') return '—';
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: IST_TIMEZONE,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(d);
}

export function formatPdfDateTime(dateInput: Date | string | number | null | undefined): string {
  if (dateInput === null || dateInput === undefined || dateInput === '') return '—';
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(d.getTime())) return '—';
  const datePart = formatPdfDate(d);
  const timePart = new Intl.DateTimeFormat('en-GB', {
    timeZone: IST_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(d);
  return `${datePart}, ${timePart} IST`;
}

export function formatPeriodRangeLabel(
  from?: Date | string | null,
  to?: Date | string | null,
): string {
  const fromLabel = from ? formatPdfDate(from) : null;
  const toLabel = to ? formatPdfDate(to) : null;
  if (fromLabel && fromLabel !== '—' && toLabel && toLabel !== '—') {
    return `${fromLabel} – ${toLabel}`;
  }
  if (fromLabel && fromLabel !== '—') return `From ${fromLabel}`;
  if (toLabel && toLabel !== '—') return `Through ${toLabel}`;
  return 'All recorded dates';
}

const CONTROL_CHARS_RE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

/**
 * Strips PDF-corrupting control characters while preserving Unicode (₹, Devanagari, etc.).
 * Collapses embedded line breaks unless `multiline` is true.
 */
export function safePdfText(
  value: unknown,
  options: { multiline?: boolean; fallback?: string } = {},
): string {
  const { multiline = false, fallback = '' } = options;
  if (value === null || value === undefined) return fallback;
  let str = String(value).replace(CONTROL_CHARS_RE, '');
  str = str.replace(/\r\n/g, '\n').replace(/\r/g, '\n').replace(/\t/g, ' ');
  if (multiline) {
    str = str
      .split('\n')
      .map((line) => line.replace(/[ ]{2,}/g, ' ').trim())
      .join('\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  } else {
    str = str.replace(/\s+/g, ' ').trim();
  }
  return str.length > 0 ? str : fallback;
}

const CATEGORY_LABELS: Record<string, string> = {
  FOOD: 'Food & Dining',
  TRANSPORT: 'Transport',
  ENTERTAINMENT: 'Entertainment',
  SHOPPING: 'Shopping',
  UTILITIES: 'Utilities',
  RENT: 'Rent & Housing',
  HEALTH: 'Health & Medical',
  EDUCATION: 'Education',
  TRAVEL: 'Travel',
  GROCERIES: 'Groceries',
  SUBSCRIPTIONS: 'Subscriptions',
  INSURANCE: 'Insurance',
  GIFTS: 'Gifts',
  DONATIONS: 'Donations',
  INVESTMENTS: 'Investments',
  SALARY: 'Salary',
  FREELANCE: 'Freelance',
  GENERAL: 'General',
  OTHER: 'Other',
};

export function formatCategoryLabel(category: string | null | undefined): string {
  if (!category) return 'General';
  const key = category.toUpperCase().trim();
  if (CATEGORY_LABELS[key]) return CATEGORY_LABELS[key];
  return key
    .split('_')
    .map((part) => (part ? part.charAt(0).toUpperCase() + part.slice(1).toLowerCase() : ''))
    .join(' ');
}

export function sanitizeFilenamePart(input: string | null | undefined, fallback: string): string {
  const cleaned = String(input || '')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 60);
  return cleaned || fallback;
}
