/**
 * Enterprise-Grade Multi-Tier Hybrid Cache Engine
 * Tier 1 (L1): In-Memory LRU Map (0ms latency, bounded memory, zero Upstash quota cost)
 * Tier 2 (L2): Distributed Upstash REST / Redis (shared version keys & cross-process cache)
 *
 * Free-Tier Quota Discipline:
 * - Zero KEYS / SCAN commands against Upstash REST.
 * - Ephemeral local caches (health, FX rates, reminder flags) stay strictly in L1 via setLocal().
 * - Version keys use O(1) batched pipeline SETs and 10s L1 coherence reads.
 */

import Redis from 'ioredis';
import type { Redis as UpstashRedis } from '@upstash/redis';
import { getUpstashRedis } from './redis';

interface CacheEntry<T = any> {
  data: T;
  expiresAt: number;
}

class MultiTierCache {
  private memoryStore = new Map<string, CacheEntry>();
  private readonly DEFAULT_TTL_MS = 30 * 1000;
  private readonly MAX_MEMORY_KEYS = 3000;

  private upstashClient: UpstashRedis | null = null;
  private ioredisClient: Redis | null = null;
  private isRedisReady = false;
  private providerName = 'In-Memory LRU (L1)';

  constructor() {
    this.initClients();

    setInterval(() => {
      const now = Date.now();
      for (const [key, entry] of this.memoryStore.entries()) {
        if (entry.expiresAt <= now) {
          this.memoryStore.delete(key);
        }
      }
    }, 60 * 1000).unref();
  }

  private initClients(): void {
    const sharedUpstash = getUpstashRedis();
    if (sharedUpstash) {
      this.upstashClient = sharedUpstash;
      this.isRedisReady = true;
      this.providerName = 'Upstash Serverless Redis (L2)';
      console.log('🚀 [Cache Engine] Connected to Upstash Serverless Redis (L2).');
      return;
    }

    // Fall back to standard REDIS_URL only when Upstash REST is not configured
    const redisUrl = process.env.REDIS_URL;
    if (redisUrl) {
      try {
        const cleanHost = redisUrl.split('@').pop()?.split('/')[0] || 'redis';
        this.ioredisClient = new Redis(redisUrl, {
          maxRetriesPerRequest: 1,
          connectTimeout: 3000,
          lazyConnect: true,
          enableOfflineQueue: false,
          retryStrategy: (times) => {
            if (times > 3) return null;
            return Math.min(times * 200, 1000);
          },
        });

        this.ioredisClient.on('connect', () => {
          this.isRedisReady = true;
          this.providerName = `Redis [${cleanHost}] (L2)`;
          console.log(`🚀 [Cache Engine] Connected to Redis (L2) at ${cleanHost}`);
        });

        this.ioredisClient.on('error', () => {
          this.isRedisReady = false;
        });

        this.ioredisClient.connect().catch(() => {
          this.isRedisReady = false;
        });
      } catch (err: any) {
        console.warn('⚠️ [Cache Engine] Failed to initialize ioredis client:', err.message);
      }
    }
  }

  hasDistributedRedis(): boolean {
    return this.isRedisReady && Boolean(this.upstashClient || this.ioredisClient);
  }

  /**
   * Fast synchronous LRU read from L1 memory.
   */
  getSync<T = any>(key: string): T | null {
    const entry = this.memoryStore.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      this.memoryStore.delete(key);
      return null;
    }
    this.memoryStore.delete(key);
    this.memoryStore.set(key, entry);
    return entry.data as T;
  }

  /**
   * Multi-tier async read: L1 LRU -> L2 Redis/Upstash -> null.
   */
  async get<T = any>(key: string): Promise<T | null> {
    const localHit = this.getSync<T>(key);
    if (localHit !== null) return localHit;

    if (this.upstashClient && this.isRedisReady) {
      try {
        const val = await this.upstashClient.get<T>(key);
        if (val !== null && val !== undefined) {
          this.setMemory(key, val, 15000);
          return val;
        }
      } catch {
        // Fallback to L1 on transient Upstash error
      }
    }

    if (this.ioredisClient && this.isRedisReady) {
      try {
        const raw = await this.ioredisClient.get(key);
        if (raw) {
          const parsed = JSON.parse(raw) as T;
          this.setMemory(key, parsed, 15000);
          return parsed;
        }
      } catch {
        // Fallback to L1 on transient Redis error
      }
    }

    return null;
  }

  private setMemory<T = any>(key: string, data: T, ttlMs: number): void {
    if (this.memoryStore.has(key)) {
      this.memoryStore.delete(key);
    } else if (this.memoryStore.size >= this.MAX_MEMORY_KEYS) {
      const oldestKey = this.memoryStore.keys().next().value;
      if (oldestKey) this.memoryStore.delete(oldestKey);
    }
    this.memoryStore.set(key, {
      data,
      expiresAt: Date.now() + ttlMs,
    });
  }

  /**
   * L1-only write for process-local short-lived flags/cache (0 Redis commands consumed).
   */
  setLocal<T = any>(key: string, data: T, ttlMs: number = this.DEFAULT_TTL_MS): void {
    this.setMemory(key, data, ttlMs);
  }

  set<T = any>(key: string, data: T, ttlMs: number = this.DEFAULT_TTL_MS): void {
    this.setMemory(key, data, ttlMs);
    const ttlSeconds = Math.min(3600, Math.max(1, Math.ceil(ttlMs / 1000)));

    if (this.upstashClient && this.isRedisReady) {
      this.upstashClient.set(key, data, { ex: ttlSeconds }).catch(() => {});
    }

    if (this.ioredisClient && this.isRedisReady) {
      this.ioredisClient.set(key, JSON.stringify(data), 'EX', ttlSeconds).catch(() => {});
    }
  }

  delete(...keys: string[]): void {
    const validKeys = keys.filter(Boolean);
    if (validKeys.length === 0) return;

    for (const key of validKeys) {
      this.memoryStore.delete(key);
    }

    if (this.upstashClient && this.isRedisReady) {
      this.upstashClient.del(...validKeys).catch(() => {});
    }

    if (this.ioredisClient && this.isRedisReady) {
      this.ioredisClient.del(...validKeys).catch(() => {});
    }
  }

  async delAsync(...keys: string[]): Promise<void> {
    const validKeys = keys.filter(Boolean);
    if (validKeys.length === 0) return;

    for (const key of validKeys) {
      this.memoryStore.delete(key);
    }

    if (this.upstashClient && this.isRedisReady) {
      try {
        await this.upstashClient.del(...validKeys);
      } catch {
        // Keep moving on Redis hiccup
      }
    }

    if (this.ioredisClient && this.isRedisReady) {
      try {
        await this.ioredisClient.del(...validKeys);
      } catch {
        // Keep moving on Redis hiccup
      }
    }
  }

  async setVersionKeys(entries: Array<{ key: string; value: number }>, ttlSeconds = 86400): Promise<void> {
    if (entries.length === 0) return;

    if (this.upstashClient && this.isRedisReady) {
      try {
        const pipe = this.upstashClient.pipeline();
        for (const item of entries) {
          pipe.set(item.key, item.value, { ex: ttlSeconds });
        }
        await pipe.exec();
      } catch {
        // Graceful fallback
      }
    }

    if (this.ioredisClient && this.isRedisReady) {
      try {
        const pipe = this.ioredisClient.pipeline();
        for (const item of entries) {
          pipe.set(item.key, String(item.value), 'EX', ttlSeconds);
        }
        await pipe.exec();
      } catch {
        // Graceful fallback
      }
    }
  }

  async readVersionNumber(key: string): Promise<number | null> {
    if (this.upstashClient && this.isRedisReady) {
      try {
        const val = await this.upstashClient.get<number | string>(key);
        if (val !== null && val !== undefined) {
          const n = Number(val);
          if (Number.isFinite(n) && n > 0) return n;
        }
      } catch {
        // Ignore
      }
    }

    if (this.ioredisClient && this.isRedisReady) {
      try {
        const raw = await this.ioredisClient.get(key);
        if (raw) {
          const n = Number(raw);
          if (Number.isFinite(n) && n > 0) return n;
        }
      } catch {
        // Ignore
      }
    }

    return null;
  }

  /**
   * Local L1 prefix clear (Upstash NEVER executes full-keyspace KEYS scans).
   */
  invalidatePrefix(prefix: string): void {
    for (const key of this.memoryStore.keys()) {
      if (key.startsWith(prefix)) {
        this.memoryStore.delete(key);
      }
    }

    if (this.ioredisClient && this.isRedisReady) {
      const stream = this.ioredisClient.scanStream({
        match: `${prefix}*`,
        count: 100,
      });
      stream.on('data', (keys: string[]) => {
        if (keys.length && this.ioredisClient) {
          this.ioredisClient.del(...keys).catch(() => {});
        }
      });
      stream.on('error', () => {});
    }
  }

  clear(): void {
    this.memoryStore.clear();
    if (this.ioredisClient && this.isRedisReady) {
      this.ioredisClient.flushdb().catch(() => {});
    }
  }

  getProviderInfo(): { provider: string; isRedisReady: boolean; memoryEntries: number } {
    return {
      provider: this.isRedisReady ? this.providerName : 'In-Memory LRU (Fallback active)',
      isRedisReady: this.isRedisReady,
      memoryEntries: this.memoryStore.size,
    };
  }
}

const userVersionStore = new Map<string, number>();
const userVersionCheckedAt = new Map<string, number>();
const groupVersionStore = new Map<string, number>();
const groupVersionCheckedAt = new Map<string, number>();

// 10s L1 version coherence minimizes Upstash GET quota while keeping cross-service reads fresh
const VERSION_L1_FRESH_MS = 10_000;

export function getUserVersion(userId: string): number {
  return userVersionStore.get(userId) || 1;
}

export async function getUserVersionAsync(userId: string): Promise<number> {
  if (!userId) return 1;
  const cached = userVersionStore.get(userId);
  const lastCheck = userVersionCheckedAt.get(userId) || 0;

  if (!appCache.hasDistributedRedis()) {
    return cached || 1;
  }

  if (cached && Date.now() - lastCheck < VERSION_L1_FRESH_MS) {
    return cached;
  }

  const remote = await appCache.readVersionNumber(`version:user:${userId}`);
  const resolved = remote || cached || 1;
  userVersionStore.set(userId, resolved);
  userVersionCheckedAt.set(userId, Date.now());
  return resolved;
}

export async function getGroupVersionAsync(groupId: string): Promise<number> {
  if (!groupId) return 1;
  const cached = groupVersionStore.get(groupId);
  const lastCheck = groupVersionCheckedAt.get(groupId) || 0;

  if (!appCache.hasDistributedRedis()) {
    return cached || 1;
  }

  if (cached && Date.now() - lastCheck < VERSION_L1_FRESH_MS) {
    return cached;
  }

  const remote = await appCache.readVersionNumber(`version:group:${groupId}`);
  const resolved = remote || cached || 1;
  groupVersionStore.set(groupId, resolved);
  groupVersionCheckedAt.set(groupId, Date.now());
  return resolved;
}

export function bumpUserVersion(userIds: string | string[]): void {
  void bumpUserVersionAsync(userIds);
}

export async function bumpUserVersionAsync(
  userIds: string | string[],
  groupId?: string | null,
): Promise<void> {
  const uniqueIds = Array.from(
    new Set((Array.isArray(userIds) ? userIds : [userIds]).filter(Boolean)),
  );
  if (uniqueIds.length === 0 && !groupId) return;

  const now = Date.now();
  const versionWrites: Array<{ key: string; value: number }> = [];

  for (const id of uniqueIds) {
    const prev = userVersionStore.get(id) || 0;
    const nextVer = now > prev ? now : prev + 1;
    userVersionStore.set(id, nextVer);
    userVersionCheckedAt.set(id, now);
    versionWrites.push({ key: `version:user:${id}`, value: nextVer });
  }

  if (groupId) {
    const prevGroupVer = groupVersionStore.get(groupId) || 0;
    const nextGroupVer = now > prevGroupVer ? now : prevGroupVer + 1;
    groupVersionStore.set(groupId, nextGroupVer);
    groupVersionCheckedAt.set(groupId, now);
    versionWrites.push({ key: `version:group:${groupId}`, value: nextGroupVer });
    appCache.invalidatePrefix(`group:${groupId}:`);
  }

  // Write all invalidated version keys in one single pipelined HTTP batch
  await appCache.setVersionKeys(versionWrites);
}

export const appCache = new MultiTierCache();
export default appCache;
