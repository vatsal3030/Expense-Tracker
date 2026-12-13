import 'dotenv/config';
import { Redis } from '@upstash/redis';
import { Ratelimit } from '@upstash/ratelimit';
import type { NextFunction, Request, Response } from 'express';

/**
 * Shared Upstash Serverless Redis HTTP REST Client ("Owino" ap-south-1).
 * Uses UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN (with Vercel KV aliases as fallback).
 * Free-tier aware: avoids analytics writes and high-frequency per-request polling.
 */
function createUpstashClient(): Redis | null {
  const url = (
    process.env.UPSTASH_REDIS_REST_URL ||
    process.env.KV_REST_API_URL ||
    ''
  ).trim();
  const token = (
    process.env.UPSTASH_REDIS_REST_TOKEN ||
    process.env.KV_REST_API_TOKEN ||
    ''
  ).trim();

  if (!url || !token) {
    return null;
  }

  try {
    if (process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN) {
      return Redis.fromEnv();
    }
    return new Redis({ url, token });
  } catch (err: any) {
    console.warn('⚠️ [Upstash Redis] Failed to initialize REST client:', err?.message || err);
    return null;
  }
}

export const redis: Redis | null = createUpstashClient();

export function getUpstashRedis(): Redis | null {
  return redis;
}

export function isUpstashConfigured(): boolean {
  return Boolean(redis);
}

// Local L1 ephemeral cache prevents repeat abusive requests from spending Redis commands
const authEphemeralCache = new Map<string, number>();

export const authUpstashLimiter: Ratelimit | null = redis
  ? new Ratelimit({
      redis,
      limiter: Ratelimit.fixedWindow(15, '15 m'),
      prefix: 'owino:rl:auth',
      ephemeralCache: authEphemeralCache,
      analytics: false,
    })
  : null;

/**
 * Distributed Upstash authentication rate limit middleware (production only).
 * In local development/test runs, bypasses Redis so free-tier quota is preserved.
 */
export async function distributedAuthRateLimit(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  if (process.env.NODE_ENV !== 'production' || !authUpstashLimiter) {
    next();
    return;
  }

  const forwarded = req.headers['x-forwarded-for'];
  const clientIp =
    (typeof forwarded === 'string' ? forwarded.split(',')[0].trim() : null) ||
    req.ip ||
    'unknown';

  try {
    const result = await authUpstashLimiter.limit(clientIp);
    res.setHeader('X-RateLimit-Limit', String(result.limit));
    res.setHeader('X-RateLimit-Remaining', String(result.remaining));
    res.setHeader('X-RateLimit-Reset', String(result.reset));

    if (!result.success) {
      res.status(429).json({
        success: false,
        error: 'Too many authentication attempts. Please try again after 15 minutes.',
      });
      return;
    }
  } catch {
    // Fail open to in-memory express-rate-limit if Upstash REST is temporarily unreachable
  }

  next();
}

export default redis;
