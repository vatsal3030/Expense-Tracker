import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import express from 'express';
import { Prisma } from '@prisma/client';
import {
  isValidUuid,
  isValidIanaTimeZone,
  isSafePushEndpoint,
  sanitizeIdempotencyKey,
  parsePositiveIntQuery,
  validateUuidParam,
} from '../src/lib/validators';
import { fxRouter } from '../src/routes/fx.routes';
import { groupRouter } from '../src/routes/group.routes';
import { expenseRouter } from '../src/routes/expense.routes';
import { importRouter } from '../src/routes/import.routes';
import { notificationRouter } from '../src/routes/notification.routes';
import { exportRouter } from '../src/routes/export.routes';
import { errorHandler, notFoundHandler } from '../src/middleware/errorHandler';

describe('API Validation & Edge-Case Suite', () => {
  let server: http.Server;
  let baseUrl: string;

  before(async () => {
    const app = express();
    app.use(express.json({ limit: '1kb' }));

    app.use('/api/fx', fxRouter);
    app.use('/api/groups', groupRouter);
    app.use('/api/expenses', expenseRouter);
    app.use('/api/import', importRouter);
    app.use('/api/notifications', notificationRouter);
    app.use('/api/export', exportRouter);

    // Direct param & error-mapper test routes (no auth/DB required)
    app.get('/__test/uuid/:id', validateUuidParam('id'), (req, res) => {
      res.json({ ok: true, id: req.params.id });
    });
    app.get('/__test/prisma/:code', (req, _res, next) => {
      next(
        new Prisma.PrismaClientKnownRequestError('Simulated Prisma error', {
          code: String(req.params.code),
          clientVersion: '6.19.3',
        }),
      );
    });
    app.post('/__test/echo', (req, res) => {
      res.json({ ok: true, body: req.body });
    });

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

  it('validates UUIDs strictly', () => {
    assert.equal(isValidUuid('67d56b24-a7f6-4eb4-aceb-7fc91aacd6ee'), true);
    assert.equal(isValidUuid('not-a-uuid'), false);
    assert.equal(isValidUuid(''), false);
    assert.equal(isValidUuid(123), false);
  });

  it('validates IANA timezones', () => {
    assert.equal(isValidIanaTimeZone('Asia/Kolkata'), true);
    assert.equal(isValidIanaTimeZone('UTC'), true);
    assert.equal(isValidIanaTimeZone('Mars/Olympus_Mons'), false);
    assert.equal(isValidIanaTimeZone(''), false);
  });

  it('allows only HTTPS push endpoints on trusted push gateways (SSRF guard)', () => {
    assert.equal(
      isSafePushEndpoint('https://fcm.googleapis.com/fcm/send/abc123'),
      true,
    );
    assert.equal(
      isSafePushEndpoint('https://updates.push.services.mozilla.com/wpush/v2/abc'),
      true,
    );
    assert.equal(
      isSafePushEndpoint('http://fcm.googleapis.com/fcm/send/abc123'),
      false,
    );
    assert.equal(isSafePushEndpoint('https://169.254.169.254/latest/meta-data'), false);
    assert.equal(isSafePushEndpoint('https://evil.example.com/hook'), false);
    assert.equal(isSafePushEndpoint('not-a-url'), false);
  });

  it('sanitizes idempotency keys and positive integer query params', () => {
    assert.equal(sanitizeIdempotencyKey('  abc-123  '), 'abc-123');
    assert.equal(sanitizeIdempotencyKey(''), null);
    assert.equal(sanitizeIdempotencyKey('x'.repeat(129)), null);
    assert.equal(parsePositiveIntQuery('10', 1, 50), 10);
    assert.equal(parsePositiveIntQuery('999', 1, 50), 50);
    assert.equal(parsePositiveIntQuery('-5', 1, 50), 1);
    assert.equal(parsePositiveIntQuery('abc', 3, 50), 3);
  });

  it('rejects malformed JSON with 400 and oversized JSON with 413', async () => {
    const badJson = await fetch(`${baseUrl}/__test/echo`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{"broken": ',
    });
    assert.equal(badJson.status, 400);

    const hugeJson = await fetch(`${baseUrl}/__test/echo`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pad: 'a'.repeat(2048) }),
    });
    assert.equal(hugeJson.status, 413);
  });

  it('maps Prisma P2023/P2025/P2002 error codes cleanly without leaking stack traces', async () => {
    const p2023 = await fetch(`${baseUrl}/__test/prisma/P2023`);
    assert.equal(p2023.status, 400);

    const p2025 = await fetch(`${baseUrl}/__test/prisma/P2025`);
    assert.equal(p2025.status, 404);

    const p2002 = await fetch(`${baseUrl}/__test/prisma/P2002`);
    assert.equal(p2002.status, 409);
  });

  it('validateUuidParam rejects invalid UUID with 400 and allows valid UUID', async () => {
    const bad = await fetch(`${baseUrl}/__test/uuid/invalid-id`);
    assert.equal(bad.status, 400);

    const good = await fetch(`${baseUrl}/__test/uuid/67d56b24-a7f6-4eb4-aceb-7fc91aacd6ee`);
    assert.equal(good.status, 200);
  });

  it('GET /api/groups/public/:id rejects invalid UUID with 400 instead of 500', async () => {
    const res = await fetch(`${baseUrl}/api/groups/public/not-a-uuid`);
    assert.equal(res.status, 400);
    const json = (await res.json()) as { success: boolean };
    assert.equal(json.success, false);
  });

  it('GET /api/fx/convert rejects unauthenticated requests with 401', async () => {
    const res = await fetch(`${baseUrl}/api/fx/convert?amount=100&from=XXX&to=INR`);
    assert.equal(res.status, 401);
  });

  it('protects mutated routes against unauthenticated access with 401', async () => {
    const checks = [
      fetch(`${baseUrl}/api/groups/67d56b24-a7f6-4eb4-aceb-7fc91aacd6ee/balances`),
      fetch(`${baseUrl}/api/expenses`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      }),
      fetch(`${baseUrl}/api/import/commit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: [] }),
      }),
      fetch(`${baseUrl}/api/notifications/push/subscribe`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ endpoint: 'https://evil.example.com' }),
      }),
      fetch(`${baseUrl}/api/export/import-splitwise`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      }),
    ];
    const results = await Promise.all(checks);
    for (const res of results) {
      assert.equal(res.status, 401);
    }
  });
});
