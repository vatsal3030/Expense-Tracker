import type { NextFunction, Request, Response } from 'express';
import { getUserVersion } from './cache';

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
 * Checks ETag against If-None-Match and sends 304 cleanly or sets Cache-Control + ETag.
 */
export function checkAndSetVersionETag(
  req: Request,
  res: Response,
  userId: string,
  scopeKey: string
): boolean {
  const ver = getUserVersion(userId);
  const etag = `W/"${scopeKey}-v${ver}"`;
  res.setHeader('ETag', etag);
  res.setHeader('Cache-Control', 'private, max-age=0, must-revalidate');

  if (req.headers['if-none-match'] === etag) {
    res.status(304).end();
    return true;
  }
  return false;
}

/**
 * Runs non-critical side effects (notifications, audit logs, balance recomputes)
 * strictly after the HTTP response has been dispatched to the client.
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
