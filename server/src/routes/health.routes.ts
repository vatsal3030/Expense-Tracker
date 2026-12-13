import { Router, Request, Response } from 'express';
import prisma from '../lib/prisma';
import appCache from '../lib/cache';

export const healthRouter = Router();

const HEALTH_CACHE_KEY = 'system:health:db_ok';

healthRouter.get('/', async (req: Request, res: Response) => {
  const forceDeep = req.query.deep === '1' || req.query.deep === 'true';

  if (!forceDeep && appCache.getSync(HEALTH_CACHE_KEY)) {
    res.json({
      success: true,
      status: 'healthy',
      cached: true,
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      environment: process.env.NODE_ENV || 'development',
      version: '1.0.0',
      cache: appCache.getProviderInfo(),
    });
    return;
  }

  try {
    // Check database connectivity (cache health flag in L1 only so polls spend 0 Redis quota)
    await prisma.$queryRaw`SELECT 1`;
    appCache.setLocal(HEALTH_CACHE_KEY, true, 15000);

    res.json({
      success: true,
      status: 'healthy',
      cached: false,
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      environment: process.env.NODE_ENV || 'development',
      version: '1.0.0',
      cache: appCache.getProviderInfo(),
    });
  } catch (error) {
    appCache.delete(HEALTH_CACHE_KEY);
    res.status(503).json({
      success: false,
      status: 'unhealthy',
      timestamp: new Date().toISOString(),
      error: 'Database connection failed',
      cache: appCache.getProviderInfo(),
    });
  }
});
