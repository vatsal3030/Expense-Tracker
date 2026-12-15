import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'http';
import express from 'express';
import { authRouter } from '../src/routes/auth.routes';
import { fxRouter } from '../src/routes/fx.routes';
import { adminRouter } from '../src/routes/admin.routes';
import { recurringRouter } from '../src/routes/recurring.routes';
import { groupRouter } from '../src/routes/group.routes';
import { settlementRouter } from '../src/routes/settlement.routes';
import { notFoundHandler, errorHandler } from '../src/middleware/errorHandler';

describe('Security Suite: Hardened Endpoints & Authorization Rules', () => {
  let server: http.Server;
  let baseUrl: string;

  before(async () => {
    const app = express();
    app.use(express.json());

    app.use('/api/auth', authRouter);
    app.use('/api/fx', fxRouter);
    app.use('/api/admin', adminRouter);
    app.use('/api/recurring', recurringRouter);
    app.use('/api/groups', groupRouter);
    app.use('/api/settlements', settlementRouter);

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

  it('1. /api/auth/login rejects malformed payload with 400', async () => {
    const res = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'not-an-email' }),
    });
    assert.equal(res.status, 400);
    const json = await res.json() as { success: boolean };
    assert.equal(json.success, false);
  });

  it('2. /api/auth/signup rejects short passwords with 400', async () => {
    const res = await fetch(`${baseUrl}/api/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'test@example.com', password: '123', name: 'Test' }),
    });
    assert.equal(res.status, 400);
    const json = await res.json() as { success: boolean };
    assert.equal(json.success, false);
  });

  it('3. /api/admin rejects unauthenticated requests with 401', async () => {
    const res = await fetch(`${baseUrl}/api/admin/overview`);
    assert.equal(res.status, 401);
  });

  it('4. /api/recurring/process rejects unauthorized requests without CRON secret', async () => {
    const res = await fetch(`${baseUrl}/api/recurring/process`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    });
    assert.equal(res.status, 401);
  });

  it('5. /api/settlements rejects unauthenticated requests with 401', async () => {
    const res = await fetch(`${baseUrl}/api/settlements`);
    assert.equal(res.status, 401);
    const json = await res.json() as { success: boolean; error: string };
    assert.equal(json.success, false);
    assert.ok(json.error.includes('Authentication required'));
  });

  it('6. /api/groups rejects unauthenticated requests with 401', async () => {
    const res = await fetch(`${baseUrl}/api/groups`);
    assert.equal(res.status, 401);
    const json = await res.json() as { success: boolean; error: string };
    assert.equal(json.success, false);
    assert.ok(json.error.includes('Authentication required'));
  });

  it('7. /api/groups/public/:id returns 404 for non-existent public group preview', async () => {
    const res = await fetch(`${baseUrl}/api/groups/public/00000000-0000-0000-0000-000000000000`);
    assert.equal(res.status, 404);
    const json = await res.json() as { success: boolean };
    assert.equal(json.success, false);
  });
});
