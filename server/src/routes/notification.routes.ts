import { Router, Response } from 'express';
import { authenticate, AuthenticatedRequest } from '../middleware/auth';
import prisma from '../lib/prisma';
import appCache from '../lib/cache';
import { getVapidPublicKey } from '../lib/push';

export const notificationRouter = Router();
notificationRouter.use(authenticate);

// GET /api/notifications — Get notifications for current user (O(1) single-key cache, zero KEYS scans)
notificationRouter.get('/', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id;
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit as string) || 20));
    const cacheKey = `notifications:${userId}:list`;

    if (limit <= 50) {
      const cached = appCache.getSync<{ notifications: any[]; unreadCount: number }>(cacheKey)
        || (await appCache.get<{ notifications: any[]; unreadCount: number }>(cacheKey));
      if (cached) {
        res.json({
          success: true,
          data: {
            notifications: cached.notifications.slice(0, limit),
            unreadCount: cached.unreadCount,
          },
        });
        return;
      }
    }

    const fetchTake = Math.max(limit, 50);
    const [notifications, unreadCount] = await Promise.all([
      prisma.notification.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: fetchTake,
      }),
      prisma.notification.count({
        where: { userId, isRead: false },
      }),
    ]);

    if (limit <= 50) {
      appCache.set(cacheKey, { notifications, unreadCount }, 15000);
    }

    res.json({
      success: true,
      data: {
        notifications: notifications.slice(0, limit),
        unreadCount,
      },
    });
  } catch (error: any) {
    console.error('Get notifications error:', error);
    res.status(500).json({ success: false, error: 'Failed to fetch notifications.' });
  }
});

// PATCH /api/notifications/:id/read — Mark single notification as read
notificationRouter.patch('/:id/read', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const id = req.params.id as string;
    const userId = req.user!.id;

    await prisma.notification.updateMany({
      where: { id, userId },
      data: { isRead: true },
    });

    await appCache.delAsync(`notifications:${userId}:list`);
    res.json({ success: true, message: 'Notification marked as read.' });
  } catch (error: any) {
    console.error('Mark read error:', error);
    res.status(500).json({ success: false, error: 'Failed to update notification.' });
  }
});

// POST /api/notifications/mark-all-read — Mark all notifications as read
notificationRouter.post('/mark-all-read', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id;

    await prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true },
    });

    await appCache.delAsync(`notifications:${userId}:list`);
    res.json({ success: true, message: 'All notifications marked as read.' });
  } catch (error: any) {
    console.error('Mark all read error:', error);
    res.status(500).json({ success: false, error: 'Failed to update notifications.' });
  }
});

// DELETE /api/notifications — Clear all notifications
notificationRouter.delete('/', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id;

    await prisma.notification.deleteMany({
      where: { userId },
    });

    await appCache.delAsync(`notifications:${userId}:list`);
    res.json({ success: true, message: 'Notifications cleared.' });
  } catch (error: any) {
    console.error('Clear notifications error:', error);
    res.status(500).json({ success: false, error: 'Failed to clear notifications.' });
  }
});

// DELETE /api/notifications/:id — Delete single notification
notificationRouter.delete('/:id', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const id = req.params.id as string;
    const userId = req.user!.id;

    await prisma.notification.deleteMany({
      where: { id, userId },
    });

    await appCache.delAsync(`notifications:${userId}:list`);
    res.json({ success: true, message: 'Notification deleted.' });
  } catch (error: any) {
    console.error('Delete notification error:', error);
    res.status(500).json({ success: false, error: 'Failed to delete notification.' });
  }
});

// GET /api/notifications/push/vapid-public-key — Retrieve VAPID public key
notificationRouter.get('/push/vapid-public-key', (_req: AuthenticatedRequest, res: Response): void => {
  res.json({
    success: true,
    data: {
      publicKey: getVapidPublicKey(),
    },
  });
});

// POST /api/notifications/push/subscribe — Register a Web Push subscription
notificationRouter.post('/push/subscribe', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id;
    const { endpoint, keys, userAgent } = req.body ?? {};

    if (
      typeof endpoint !== 'string' ||
      endpoint.length > 2048 ||
      typeof keys?.p256dh !== 'string' ||
      keys.p256dh.length < 16 ||
      keys.p256dh.length > 512 ||
      typeof keys?.auth !== 'string' ||
      keys.auth.length < 8 ||
      keys.auth.length > 256
    ) {
      res.status(400).json({ success: false, error: 'Invalid subscription payload.' });
      return;
    }

    const { isSafePushEndpoint } = await import('../lib/validators');
    if (!isSafePushEndpoint(endpoint)) {
      res.status(400).json({ success: false, error: 'Unsupported push notification endpoint.' });
      return;
    }

    const existing = await prisma.pushSubscription.findUnique({
      where: { endpoint },
      select: { id: true, userId: true },
    });

    if (existing && existing.userId !== userId) {
      res.status(403).json({ success: false, error: 'Subscription endpoint belongs to another account.' });
      return;
    }

    const safeAgent =
      typeof userAgent === 'string'
        ? userAgent.slice(0, 300)
        : typeof req.headers['user-agent'] === 'string'
          ? req.headers['user-agent'].slice(0, 300)
          : null;

    const sub = await prisma.pushSubscription.upsert({
      where: { endpoint },
      create: {
        userId,
        endpoint,
        p256dh: keys.p256dh,
        auth: keys.auth,
        userAgent: safeAgent,
      },
      update: {
        p256dh: keys.p256dh,
        auth: keys.auth,
        userAgent: safeAgent,
      },
    });

    res.json({
      success: true,
      data: { id: sub.id, message: 'Push subscription registered.' },
    });
  } catch (error: any) {
    console.error('Push subscribe error:', error);
    res.status(500).json({ success: false, error: 'Failed to register push subscription.' });
  }
});

// POST /api/notifications/push/unsubscribe — Remove a Web Push subscription
notificationRouter.post('/push/unsubscribe', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { endpoint } = req.body ?? {};
    if (typeof endpoint !== 'string' || !endpoint.trim() || endpoint.length > 2048) {
      res.status(400).json({ success: false, error: 'Valid endpoint is required.' });
      return;
    }

    await prisma.pushSubscription.deleteMany({
      where: { endpoint: endpoint.trim(), userId: req.user!.id },
    });

    res.json({ success: true, message: 'Unsubscribed from push notifications.' });
  } catch (error: any) {
    console.error('Push unsubscribe error:', error);
    res.status(500).json({ success: false, error: 'Failed to remove push subscription.' });
  }
});
