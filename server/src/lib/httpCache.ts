import type { NextFunction, Request, Response } from 'express';
import { getUserVersionAsync } from './cache';

/**
 * Lightweight Server-Timing instrumentation for every backend request.
 */
export function serverTimingMiddleware(req: Request, res: Response, next: NextFunction): void {
  const startNs = process.hrtime.bigint();
  const originalEnd = res.end.bind(res) as (...args: any[]) => Response;

  (res as any).end = (...args: any[]) => {
    if (!res.headersSent) {
      const elapsedMs = Number(process.hrtime.bigint() - startNs) / 1_000_000;
      const existing = res.getHeader('Server-Timing');
      const timingValue = `app;dur=${elapsedMs.toFixed(1)}`;
      res.setHeader(
        'Server-Timing',
        existing ? `${String(existing)}, ${timingValue}` : timingValue
      );
    }
    return originalEnd(...args);
  };

  next();
}

/**
 * Checks distributed ETag version against If-None-Match and returns 304 cleanly or sets private caching headers.
 */
export async function checkAndSetVersionETag(
  req: Request,
  res: Response,
  userId: string,
  scopeKey: string
): Promise<boolean> {
  const ver = await getUserVersionAsync(userId);
  const etag = `W/"${scopeKey}-v${ver}"`;
  res.setHeader('ETag', etag);
  res.setHeader('Cache-Control', 'private, max-age=0, must-revalidate');
  res.setHeader('Vary', 'Authorization');

  if (req.headers['if-none-match'] === etag) {
    res.status(304).end();
    return true;
  }
  return false;
}

/**
 * Runs non-critical side effects (notifications, audit logs, balance recomputes)
 * strictly after the HTTP response has been dispatched to the client.
 * Note: Cache invalidation and version bumps MUST finish before sending the response.
 */
export function runAfterResponse(label: string, task: () => Promise<void> | void): void {
  setImmediate(async () => {
    try {
      await task();
    } catch (err) {
      console.error(`[AfterResponse:${label}]`, err);
    }
  });
}
