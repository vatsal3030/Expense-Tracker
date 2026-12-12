import dotenv from 'dotenv';
dotenv.config();

import { PrismaClient } from '@prisma/client';

async function run() {
  const directUrl = process.env.DIRECT_URL || '';

  console.log('=== Direct Database Connection (Port 5432) Measurement ===');
  const prismaDirect = new PrismaClient({
    datasources: {
      db: { url: directUrl }
    }
  });

  try {
    await prismaDirect.$queryRawUnsafe('SELECT 1');

    const timings: number[] = [];
    for (let i = 0; i < 5; i++) {
      const t0 = performance.now();
      await prismaDirect.$queryRawUnsafe('SELECT 1');
      const t1 = performance.now();
      timings.push(t1 - t0);
    }

    const min = Math.min(...timings).toFixed(1);
    const avg = (timings.reduce((a, b) => a + b, 0) / timings.length).toFixed(1);

    console.log(`Direct URL timings (ms): ${timings.map(t => t.toFixed(0)).join(', ')}`);
    console.log(`Direct Min: ${min} ms | Avg: ${avg} ms`);
  } catch (err: any) {
    console.error('Direct measurement failed:', err.message);
  } finally {
    await prismaDirect.$disconnect();
  }
}

run();
