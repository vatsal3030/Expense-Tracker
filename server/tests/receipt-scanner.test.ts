import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import express from 'express';
import {
  detectImageMimeFromMagicBytes,
  verifyReceiptExtraction,
} from '../src/lib/receiptScanner';
import { receiptRouter } from '../src/routes/receipt.routes';
import { errorHandler, notFoundHandler } from '../src/middleware/errorHandler';

describe('Receipt Scanner Anti-Hallucination & Security Suite', () => {
  let server: http.Server;
  let baseUrl: string;

  before(async () => {
    const app = express();
    app.use(express.json({ limit: '1mb' }));
    app.use('/api/receipts', receiptRouter);
    app.use(notFoundHandler);
    app.use(errorHandler);

    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const address = server.address() as { port: number };
        baseUrl = `http://127.0.0.1:${address.port}`;
        resolve();
      });
    });
  });

  after(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  });

  it('detects image MIME strictly from magic bytes', () => {
    const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
    const webp = Buffer.from('RIFF1234WEBP', 'ascii');
    const fake = Buffer.from('<script>alert(1)</script>', 'ascii');

    assert.equal(detectImageMimeFromMagicBytes(jpeg), 'image/jpeg');
    assert.equal(detectImageMimeFromMagicBytes(png), 'image/png');
    assert.equal(detectImageMimeFromMagicBytes(webp), 'image/webp');
    assert.equal(detectImageMimeFromMagicBytes(fake), null);
  });

  it('accepts a clean, high-confidence Indian GST receipt that reconciles mathematically', () => {
    const res = verifyReceiptExtraction({
      isReceipt: true,
      overallConfidence: 'HIGH',
      merchantName: 'Third Wave Coffee',
      date: '2026-12-16',
      currency: 'INR',
      category: 'FOOD',
      subtotal: 1000,
      taxTotal: 50,
      tipOrServiceCharge: 50,
      discount: 0,
      grandTotal: 1100,
      lineItems: [
        { name: 'Cold Brew', quantity: 2, unitPrice: 250, totalPrice: 500, confidence: 'HIGH' },
        { name: 'Paneer Croissant', quantity: 2, unitPrice: 250, totalPrice: 500, confidence: 'HIGH' },
      ],
      unreadableReasons: [],
    });

    assert.equal(res.ok, true);
    if (res.ok) {
      assert.equal(res.data.mathVerified, true);
      assert.equal(res.data.taxPercent, 5);
      assert.equal(res.data.tipPercent, 5);
      assert.equal(res.data.grandTotal, 1100);
    }
  });

  it('denies non-receipt images instead of guessing', () => {
    const res = verifyReceiptExtraction({
      isReceipt: false,
      overallConfidence: 'LOW',
      merchantName: null,
      date: null,
      currency: 'INR',
      category: 'OTHER',
      subtotal: null,
      taxTotal: null,
      tipOrServiceCharge: null,
      discount: null,
      grandTotal: null,
      lineItems: [],
      unreadableReasons: ['Photo is a selfie'],
    });
    assert.equal(res.ok, false);
  });

  it('denies MEDIUM and LOW confidence receipts strictly', () => {
    const medium = verifyReceiptExtraction({
      isReceipt: true,
      overallConfidence: 'MEDIUM',
      merchantName: 'Cafe',
      date: '2026-12-16',
      currency: 'INR',
      category: 'FOOD',
      subtotal: 100,
      taxTotal: 0,
      tipOrServiceCharge: 0,
      discount: 0,
      grandTotal: 100,
      lineItems: [],
      unreadableReasons: [],
    });
    assert.equal(medium.ok, false);
  });

  it('denies receipts with blurry line items or missing grandTotal', () => {
    const blurryItem = verifyReceiptExtraction({
      isReceipt: true,
      overallConfidence: 'HIGH',
      merchantName: 'Bistro',
      date: '2026-12-16',
      currency: 'INR',
      category: 'FOOD',
      subtotal: 500,
      taxTotal: 0,
      tipOrServiceCharge: 0,
      discount: 0,
      grandTotal: 500,
      lineItems: [
        { name: 'Pasta', quantity: 1, unitPrice: 500, totalPrice: 500, confidence: 'MEDIUM' },
      ],
      unreadableReasons: [],
    });
    assert.equal(blurryItem.ok, false);

    const noTotal = verifyReceiptExtraction({
      isReceipt: true,
      overallConfidence: 'HIGH',
      merchantName: 'Bistro',
      date: '2026-12-16',
      currency: 'INR',
      category: 'FOOD',
      subtotal: null,
      taxTotal: null,
      tipOrServiceCharge: null,
      discount: null,
      grandTotal: null,
      lineItems: [],
      unreadableReasons: [],
    });
    assert.equal(noTotal.ok, false);
  });

  it('denies receipts when line items do not add up to subtotal or grandTotal mismatches', () => {
    const badItems = verifyReceiptExtraction({
      isReceipt: true,
      overallConfidence: 'HIGH',
      merchantName: 'Diner',
      date: '2026-12-16',
      currency: 'INR',
      category: 'FOOD',
      subtotal: 1000,
      taxTotal: 50,
      tipOrServiceCharge: 0,
      discount: 0,
      grandTotal: 1050,
      lineItems: [
        { name: 'Soup', quantity: 1, unitPrice: 300, totalPrice: 300, confidence: 'HIGH' },
      ],
      unreadableReasons: [],
    });
    assert.equal(badItems.ok, false);

    const badTotal = verifyReceiptExtraction({
      isReceipt: true,
      overallConfidence: 'HIGH',
      merchantName: 'Diner',
      date: '2026-12-16',
      currency: 'INR',
      category: 'FOOD',
      subtotal: 1000,
      taxTotal: 50,
      tipOrServiceCharge: 0,
      discount: 0,
      grandTotal: 1850,
      lineItems: [],
      unreadableReasons: [],
    });
    assert.equal(badTotal.ok, false);
  });

  it('requires authentication on /api/receipts endpoints', async () => {
    const statusRes = await fetch(`${baseUrl}/api/receipts/status`);
    assert.equal(statusRes.status, 401);

    const scanRes = await fetch(`${baseUrl}/api/receipts/scan`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ imageBase64: 'x'.repeat(100) }),
    });
    assert.equal(scanRes.status, 401);
  });
});
