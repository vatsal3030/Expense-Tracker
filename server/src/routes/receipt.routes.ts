import { Router, Response } from 'express';
import { z } from 'zod';
import { Ratelimit } from '@upstash/ratelimit';
import { authenticate, AuthenticatedRequest } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { redis } from '../lib/redis';
import {
  detectImageMimeFromMagicBytes,
  isReceiptScannerConfigured,
  RECEIPT_SCAN_TIPS,
  ReceiptScannerNotConfiguredError,
  scanReceiptWithGemini,
} from '../lib/receiptScanner';

export const receiptRouter = Router();
receiptRouter.use(authenticate);

// Distributed per-user quota (15 scans per 10 minutes) to protect free-tier vision quota.
// Hits Upstash only in production; falls back gracefully to in-memory Map in dev/test or on Upstash error.
const WINDOW_MS = 10 * 60 * 1000;
const MAX_SCANS_PER_WINDOW = 15;
const scanHits = new Map<string, number[]>();
const receiptEphemeralCache = new Map<string, number>();

export const receiptUpstashLimiter: Ratelimit | null = redis
  ? new Ratelimit({
      redis,
      limiter: Ratelimit.fixedWindow(MAX_SCANS_PER_WINDOW, '10 m'),
      prefix: 'owino:rl:receipt',
      ephemeralCache: receiptEphemeralCache,
      analytics: false,
    })
  : null;

async function checkUserScanLimit(userId: string): Promise<boolean> {
  if (process.env.NODE_ENV === 'production' && receiptUpstashLimiter) {
    try {
      const result = await receiptUpstashLimiter.limit(userId);
      return result.success;
    } catch {
      // Fall back gracefully to in-memory limiter if Upstash REST is temporarily unreachable
    }
  }

  const now = Date.now();
  const prev = (scanHits.get(userId) || []).filter((ts) => now - ts < WINDOW_MS);
  if (prev.length >= MAX_SCANS_PER_WINDOW) {
    scanHits.set(userId, prev);
    return false;
  }
  prev.push(now);
  scanHits.set(userId, prev);
  return true;
}

// GET /api/receipts/status — Let UI check whether server-side vision OCR is configured
receiptRouter.get('/status', (_req: AuthenticatedRequest, res: Response): void => {
  res.json({
    success: true,
    data: {
      configured: isReceiptScannerConfigured(),
      provider: 'gemini-vision',
      model: process.env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash-lite',
    },
  });
});

const scanReceiptSchema = z.object({
  imageBase64: z.string().min(64, 'Image data is missing or too small.').max(7_500_000, 'Image exceeds maximum 5 MB limit.'),
  mimeType: z.string().optional(),
});

// POST /api/receipts/scan — Extract & strictly verify receipt fields without guessing
receiptRouter.post(
  '/scan',
  validate({ body: scanReceiptSchema }),
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const userId = req.user!.id;
      if (!isReceiptScannerConfigured()) {
        res.status(503).json({
          success: false,
          code: 'RECEIPT_SCAN_NOT_CONFIGURED',
          error:
            'Receipt scanning requires GEMINI_API_KEY in server/.env. Enter expense details manually or ask the admin to enable receipt scanning.',
        });
        return;
      }

      if (!(await checkUserScanLimit(userId))) {
        res.status(429).json({
          success: false,
          error: 'Too many receipt scans right now. Please wait a few minutes and try again.',
        });
        return;
      }

      // Strip optional data URL prefix
      const rawInput = (req.body.imageBase64 as string).trim();
      const base64Clean = rawInput.includes(',') ? rawInput.split(',')[1] || '' : rawInput;
      const imageBuffer = Buffer.from(base64Clean, 'base64');

      if (imageBuffer.length < 512) {
        res.status(400).json({
          success: false,
          error: 'The uploaded image is empty or corrupted.',
        });
        return;
      }

      if (imageBuffer.length > 5 * 1024 * 1024) {
        res.status(413).json({
          success: false,
          error: 'Receipt image must be smaller than 5 MB.',
        });
        return;
      }

      const detectedMime = detectImageMimeFromMagicBytes(imageBuffer);
      if (!detectedMime) {
        res.status(400).json({
          success: false,
          error: 'Unsupported image format. Please upload a JPEG, PNG, or WebP photo.',
        });
        return;
      }

      const result = await scanReceiptWithGemini(imageBuffer, detectedMime);

      if (!result.ok) {
        res.status(422).json({
          success: false,
          code: 'UNREADABLE_RECEIPT',
          error:
            result.reasons[0] ||
            'Could not read this receipt accurately. Please retake a clearer photo instead of guessing.',
          reasons: result.reasons,
          tips: RECEIPT_SCAN_TIPS,
          canReview: result.canReview,
          ...(result.draft ? { draft: result.draft } : {}),
        });
        return;
      }

      // Never store receipt images on disk/DB after extraction (privacy-first)
      res.status(200).json({
        success: true,
        data: result.data,
      });
    } catch (err: unknown) {
      if (err instanceof ReceiptScannerNotConfiguredError) {
        res.status(503).json({
          success: false,
          code: 'RECEIPT_SCAN_NOT_CONFIGURED',
          error: err.message,
        });
        return;
      }
      console.error('Receipt scan error:', err);
      res.status(502).json({
        success: false,
        error: 'The receipt scanner service is temporarily unavailable. Please retry or enter manually.',
      });
    }
  },
);
