import { z } from 'zod';

export const ALLOWED_RECEIPT_CATEGORIES = [
  'FOOD',
  'TRANSPORT',
  'ENTERTAINMENT',
  'SHOPPING',
  'UTILITIES',
  'RENT',
  'HEALTH',
  'EDUCATION',
  'TRAVEL',
  'GROCERIES',
  'SUBSCRIPTIONS',
  'INSURANCE',
  'GIFTS',
  'GENERAL',
  'OTHER',
] as const;

export type ReceiptCategory = (typeof ALLOWED_RECEIPT_CATEGORIES)[number];
export type ReceiptConfidence = 'HIGH' | 'MEDIUM' | 'LOW';

export const ReceiptLineItemSchema = z.object({
  name: z.string().trim().min(1).max(120),
  quantity: z.number().finite().positive().max(10000),
  unitPrice: z.number().finite().nonnegative().max(10_000_000).nullable(),
  totalPrice: z.number().finite().positive().max(10_000_000),
  confidence: z.enum(['HIGH', 'MEDIUM', 'LOW']),
});

export const RawReceiptExtractionSchema = z.object({
  isReceipt: z.boolean(),
  overallConfidence: z.enum(['HIGH', 'MEDIUM', 'LOW']),
  merchantName: z.string().trim().max(150).nullable(),
  date: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable(),
  currency: z.string().trim().length(3).default('INR'),
  category: z.enum(ALLOWED_RECEIPT_CATEGORIES).default('OTHER'),
  subtotal: z.number().finite().nonnegative().max(10_000_000).nullable(),
  taxTotal: z.number().finite().nonnegative().max(10_000_000).nullable(),
  tipOrServiceCharge: z.number().finite().nonnegative().max(10_000_000).nullable(),
  discount: z.number().finite().nonnegative().max(10_000_000).nullable(),
  roundOff: z.number().finite().min(-5).max(5).nullable().optional(),
  grandTotal: z.number().finite().positive().max(10_000_000).nullable(),
  lineItems: z.array(ReceiptLineItemSchema).max(150).default([]),
  unreadableReasons: z.array(z.string().trim().max(240)).max(20).default([]),
});

export type RawReceiptExtraction = z.infer<typeof RawReceiptExtractionSchema>;

export interface VerifiedReceipt extends RawReceiptExtraction {
  roundOff: number;
  taxPercent: number;
  tipPercent: number;
  mathVerified: boolean;
  verifiedAt: string;
}

export interface ReceiptDraft extends RawReceiptExtraction {
  roundOff: number;
  taxPercent: number;
  tipPercent: number;
  mathVerified: boolean;
  uncertainFields: string[];
}

export type ReceiptVerificationResult =
  | { ok: true; data: VerifiedReceipt }
  | { ok: false; reasons: string[]; canReview: boolean; draft?: ReceiptDraft };

const round2 = (n: number): number => Math.round(n * 100) / 100;

export const RECEIPT_SCAN_TIPS = [
  'Place the receipt flat on a dark surface with bright, even lighting.',
  'Include the merchant header, every line item, tax lines, and final total.',
  'Hold the phone steady directly above the bill to avoid tilt, glare, or blur.',
  'If the receipt is faded or torn, enter the amounts manually instead.',
];

/**
 * Verifies real image format via file magic bytes instead of trusting client MIME headers.
 */
export function detectImageMimeFromMagicBytes(
  buffer: Buffer,
): 'image/jpeg' | 'image/png' | 'image/webp' | null {
  if (buffer.length < 12) return null;
  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'image/png';
  }
  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }
  return null;
}

/**
 * Deterministic anti-hallucination verification gate.
 * Strictly refuses any extraction that is ambiguous, incomplete, or fails math reconciliation.
 */
export function verifyReceiptExtraction(raw: unknown): ReceiptVerificationResult {
  const parsed = RawReceiptExtractionSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      canReview: false,
      reasons: ['The scanner could not read structured fields from this image reliably.'],
    };
  }

  const data = parsed.data;
  const reasons: string[] = [];
  const uncertainFields = new Set<string>();

  if (!data.isReceipt) {
    reasons.push('This image does not appear to be a receipt, bill, or tax invoice.');
    return { ok: false, canReview: false, reasons };
  }

  const hasValidGrandTotal =
    data.grandTotal !== null && Number.isFinite(data.grandTotal) && data.grandTotal > 0;
  const hasLineItems = data.lineItems.length > 0;

  if (data.overallConfidence !== 'HIGH') {
    reasons.push(
      data.overallConfidence === 'MEDIUM'
        ? 'Some digits or lines are not sharp enough for guaranteed accuracy.'
        : 'The receipt image is too blurry, dark, cropped, or faded to scan safely.',
    );
    uncertainFields.add('grandTotal');
  }

  if (data.unreadableReasons.length > 0) {
    for (const r of data.unreadableReasons) {
      if (r && !reasons.includes(r)) reasons.push(r);
      if (/tax|gst|cgst|sgst|igst/i.test(r)) uncertainFields.add('taxTotal');
      if (/tip|service\s*charge/i.test(r)) uncertainFields.add('tipOrServiceCharge');
      if (/discount/i.test(r)) uncertainFields.add('discount');
      if (/round/i.test(r)) uncertainFields.add('roundOff');
      if (/subtotal/i.test(r)) uncertainFields.add('subtotal');
      if (/total|amount/i.test(r)) uncertainFields.add('grandTotal');
      if (/date/i.test(r)) uncertainFields.add('date');
      if (/merchant|store|vendor|name/i.test(r)) uncertainFields.add('merchantName');
      if (/item|line/i.test(r)) uncertainFields.add('lineItems');
    }
  }

  if (!hasValidGrandTotal) {
    reasons.push('Could not clearly read the final payable grand total.');
    uncertainFields.add('grandTotal');
  }

  if (!data.merchantName) {
    uncertainFields.add('merchantName');
  }

  if (data.date) {
    const dt = new Date(`${data.date}T00:00:00Z`);
    if (Number.isNaN(dt.getTime())) {
      reasons.push('The printed receipt date could not be verified.');
      uncertainFields.add('date');
    }
  } else {
    uncertainFields.add('date');
  }

  const badItems = data.lineItems.filter((it) => it.confidence !== 'HIGH');
  if (badItems.length > 0) {
    reasons.push(
      `${badItems.length} line item${badItems.length === 1 ? ' is' : 's are'} unclear or partially cut off.`,
    );
    uncertainFields.add('lineItems');
  }

  const subtotal = data.subtotal !== null ? round2(data.subtotal) : null;
  const taxTotal = data.taxTotal !== null ? round2(data.taxTotal) : 0;
  const tipOrServiceCharge =
    data.tipOrServiceCharge !== null ? round2(data.tipOrServiceCharge) : 0;
  const discount = data.discount !== null ? round2(data.discount) : 0;
  const hasExplicitRoundOff =
    data.roundOff !== null && data.roundOff !== undefined && round2(data.roundOff) !== 0;
  const roundOff =
    data.roundOff !== null && data.roundOff !== undefined ? round2(data.roundOff) : 0;
  const grandTotal = hasValidGrandTotal ? round2(data.grandTotal!) : null;

  let mathVerified = true;

  // Deterministic math check 1: line items sum vs subtotal
  // Proportional tolerance only when an explicit non-zero roundOff line is printed; otherwise strict 0.05 float tolerance.
  if (hasLineItems && subtotal !== null) {
    const itemsSum = round2(data.lineItems.reduce((acc, it) => acc + it.totalPrice, 0));
    const itemTolerance = hasExplicitRoundOff
      ? Math.min(2, Math.max(0.5, subtotal * 0.005))
      : 0.05;
    if (Math.abs(itemsSum - subtotal) > itemTolerance) {
      mathVerified = false;
      reasons.push(
        `Extracted line items total (${itemsSum.toFixed(2)}) does not match the printed subtotal (${subtotal.toFixed(2)}).`,
      );
      uncertainFields.add('lineItems');
      uncertainFields.add('subtotal');
    }
  }

  // Deterministic math check 2: subtotal + tax + tip - discount + roundOff vs grandTotal
  // Proportional tolerance only when an explicit non-zero roundOff line is printed; otherwise strict 0.05 float tolerance.
  if (subtotal !== null && grandTotal !== null) {
    const expectedTotal = round2(subtotal + taxTotal + tipOrServiceCharge - discount + roundOff);
    const totalTolerance = hasExplicitRoundOff
      ? Math.min(2, Math.max(1, grandTotal * 0.005))
      : 0.05;
    if (Math.abs(expectedTotal - grandTotal) > totalTolerance) {
      mathVerified = false;
      reasons.push(
        `Calculated total (${expectedTotal.toFixed(2)}) does not reconcile with the printed grand total (${grandTotal.toFixed(2)}).`,
      );
      uncertainFields.add('subtotal');
      uncertainFields.add('grandTotal');
      if (taxTotal > 0) uncertainFields.add('taxTotal');
      if (hasExplicitRoundOff) uncertainFields.add('roundOff');
    }
  }

  // Compute safe tax % and tip % for Itemized Bill Splitter
  const baseForPercent =
    subtotal !== null && subtotal > 0
      ? subtotal
      : hasLineItems
        ? round2(data.lineItems.reduce((acc, it) => acc + it.totalPrice, 0))
        : 0;

  const taxPercent =
    baseForPercent > 0 && taxTotal > 0 ? round2((taxTotal / baseForPercent) * 100) : 0;
  const tipPercent =
    baseForPercent > 0 && tipOrServiceCharge > 0
      ? round2((tipOrServiceCharge / baseForPercent) * 100)
      : 0;

  if (reasons.length > 0) {
    // Hard-refuse only when neither grandTotal nor line items were extracted
    if (!hasValidGrandTotal && !hasLineItems) {
      return { ok: false, canReview: false, reasons };
    }

    return {
      ok: false,
      canReview: true,
      reasons,
      draft: {
        ...data,
        currency: data.currency.toUpperCase(),
        subtotal,
        taxTotal,
        tipOrServiceCharge,
        discount,
        roundOff,
        grandTotal,
        taxPercent,
        tipPercent,
        mathVerified: mathVerified && hasValidGrandTotal,
        uncertainFields: Array.from(uncertainFields),
      },
    };
  }

  return {
    ok: true,
    data: {
      ...data,
      currency: data.currency.toUpperCase(),
      subtotal,
      taxTotal,
      tipOrServiceCharge,
      discount,
      roundOff,
      grandTotal: grandTotal!,
      taxPercent,
      tipPercent,
      mathVerified: true,
      verifiedAt: new Date().toISOString(),
    },
  };
}

export class ReceiptScannerNotConfiguredError extends Error {
  constructor() {
    super(
      'Receipt scanning is not configured on the server yet. Add GEMINI_API_KEY to server/.env to enable AI vision scanning.',
    );
    this.name = 'ReceiptScannerNotConfiguredError';
  }
}

export function isReceiptScannerConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 0);
}

const GEMINI_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    isReceipt: { type: 'BOOLEAN' },
    overallConfidence: { type: 'STRING', enum: ['HIGH', 'MEDIUM', 'LOW'] },
    merchantName: { type: 'STRING', nullable: true },
    date: { type: 'STRING', nullable: true },
    currency: { type: 'STRING' },
    category: { type: 'STRING', enum: [...ALLOWED_RECEIPT_CATEGORIES] },
    subtotal: { type: 'NUMBER', nullable: true },
    taxTotal: { type: 'NUMBER', nullable: true },
    tipOrServiceCharge: { type: 'NUMBER', nullable: true },
    discount: { type: 'NUMBER', nullable: true },
    roundOff: { type: 'NUMBER', nullable: true },
    grandTotal: { type: 'NUMBER', nullable: true },
    lineItems: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          name: { type: 'STRING' },
          quantity: { type: 'NUMBER' },
          unitPrice: { type: 'NUMBER', nullable: true },
          totalPrice: { type: 'NUMBER' },
          confidence: { type: 'STRING', enum: ['HIGH', 'MEDIUM', 'LOW'] },
        },
        required: ['name', 'quantity', 'unitPrice', 'totalPrice', 'confidence'],
      },
    },
    unreadableReasons: {
      type: 'ARRAY',
      items: { type: 'STRING' },
    },
  },
  required: [
    'isReceipt',
    'overallConfidence',
    'merchantName',
    'date',
    'currency',
    'category',
    'subtotal',
    'taxTotal',
    'tipOrServiceCharge',
    'discount',
    'roundOff',
    'grandTotal',
    'lineItems',
    'unreadableReasons',
  ],
};

const EXTRACTION_PROMPT = `You are a strict financial receipt verifier specializing in Indian GST bills, restaurant checks, grocery receipts, cab invoices, and retail receipts.

CRITICAL ANTI-HALLUCINATION RULES:
1. NEVER guess, estimate, infer, or invent any number, item, merchant, or date.
2. If the image is NOT a receipt/bill/invoice, set isReceipt=false, overallConfidence="LOW", and explain why in unreadableReasons.
3. If ANY key digit (especially in grandTotal, subtotal, taxTotal, or any line item totalPrice) is blurry, cropped, shadowed, glare-covered, torn, or ambiguous, set overallConfidence="LOW" (or "MEDIUM" if slightly uncertain) and list the exact issue in unreadableReasons.
4. Combine CGST + SGST (or IGST + Cess) into taxTotal as the exact sum printed. Put service charge or tip into tipOrServiceCharge.
5. Do NOT include tax, subtotal, discount, round-off, or total rows inside lineItems. Only actual purchased items/services.
6. Set date to YYYY-MM-DD strictly if unambiguously printed; otherwise null.
7. Set currency to the ISO-4217 code (e.g. "INR" for ₹ / Rs. / INR, "USD" for $).
8. Set overallConfidence="HIGH" ONLY when you can read every critical total and line item with complete certainty.
9. Capture any explicit printed "Round Off" / "Rounding" line separately in roundOff (signed: negative for round down e.g. -0.40, positive for round up e.g. 0.30, range -5 to 5; null if no round-off line is printed).`;

export async function scanReceiptWithGemini(
  buffer: Buffer,
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp',
): Promise<ReceiptVerificationResult> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new ReceiptScannerNotConfiguredError();
  }

  const model = process.env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash-lite';
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey,
    },
    body: JSON.stringify({
      contents: [
        {
          parts: [
            { text: EXTRACTION_PROMPT },
            {
              inlineData: {
                mimeType,
                data: buffer.toString('base64'),
              },
            },
          ],
        },
      ],
      generationConfig: {
        temperature: 0,
        responseMimeType: 'application/json',
        responseSchema: GEMINI_RESPONSE_SCHEMA,
      },
    }),
    signal: AbortSignal.timeout(20_000),
  });

  if (!response.ok) {
    throw new Error(`Vision API returned HTTP ${response.status}`);
  }

  const json = (await response.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const rawText = json.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawText) {
    return {
      ok: false,
      canReview: false,
      reasons: ['The scanner returned an empty response. Please try a clearer photo.'],
    };
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawText);
  } catch {
    return {
      ok: false,
      canReview: false,
      reasons: ['The scanner could not parse a valid structured receipt from this image.'],
    };
  }

  return verifyReceiptExtraction(parsedJson);
}
