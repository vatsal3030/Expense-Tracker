import dotenv from 'dotenv';
dotenv.config();

import { PrismaClient } from '@prisma/client';

async function run() {
  const dbUrl = process.env.DATABASE_URL || '';
  const directUrl = process.env.DIRECT_URL || '';

  const maskUrl = (url: string) => {
    try {
      const u = new URL(url);
      return `${u.protocol}//${u.username}:****@${u.host}${u.pathname}`;
    } catch {
      return '(invalid URL)';
    }
  };

  console.log('=== Database Round-Trip Measurement ===');
  console.log('DATABASE_URL (Pooled):', maskUrl(dbUrl));
  console.log('DIRECT_URL (Direct):  ', maskUrl(directUrl));

  const prisma = new PrismaClient();

  try {
    // Warm up connection
    await prisma.$queryRawUnsafe('SELECT 1');

    const timings: number[] = [];
    for (let i = 0; i < 20; i++) {
      const t0 = performance.now();
      await prisma.$queryRawUnsafe('SELECT 1');
      const t1 = performance.now();
      timings.push(t1 - t0);
    }

    const min = Math.min(...timings).toFixed(1);
    const max = Math.max(...timings).toFixed(1);
    const avg = (timings.reduce((a, b) => a + b, 0) / timings.length).toFixed(1);
    const sorted = [...timings].sort((a, b) => a - b);
    const p95 = sorted[Math.floor(sorted.length * 0.95)].toFixed(1);

    console.log(`\nResults for 20 sequential SELECT 1 queries:`);
    console.log(`Min: ${min} ms | Avg: ${avg} ms | Max: ${max} ms | P95: ${p95} ms`);
    console.log(`Individual timings (ms): ${timings.map(t => t.toFixed(0)).join(', ')}`);
  } catch (err: any) {
    console.error('Measurement failed:', err.message);
  } finally {
    await prisma.$disconnect();
  }
}

run();
