import { Router, Response } from 'express';
import { authenticate, AuthenticatedRequest } from '../middleware/auth';
import prisma from '../lib/prisma';
import appCache from '../lib/cache';
import { getVapidPublicKey } from '../lib/push';

export const notificationRouter = Router();
notificationRouter.use(authenticate);

// GET /api/notifications — Get all notifications for current user (cached for 15s)
notificationRouter.get('/', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id;
    const limit = parseInt(req.query.limit as string) || 20;
    const cacheKey = `notifications:${userId}:${limit}`;

    const cached = await appCache.get(cacheKey);
    if (cached) {
      res.json({ success: true, data: cached });
      return;
    }

    const [notifications, unreadCount] = await Promise.all([
      prisma.notification.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: limit,
      }),
      prisma.notification.count({
        where: { userId, isRead: false },
      }),
    ]);

    const data = {
      notifications,
      unreadCount,
    };

    appCache.set(cacheKey, data, 15000); // 15 seconds
    res.json({
      success: true,
      data,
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

    appCache.invalidatePrefix(`notifications:${userId}`);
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

    appCache.invalidatePrefix(`notifications:${userId}`);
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

    appCache.invalidatePrefix(`notifications:${userId}`);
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

    appCache.invalidatePrefix(`notifications:${userId}`);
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
    const { endpoint, keys, userAgent } = req.body;

    if (!endpoint || !keys?.p256dh || !keys?.auth) {
      res.status(400).json({ success: false, error: 'Invalid subscription payload.' });
      return;
    }

    const sub = await prisma.pushSubscription.upsert({
      where: { endpoint },
      create: {
        userId,
        endpoint,
        p256dh: keys.p256dh,
        auth: keys.auth,
        userAgent: userAgent || req.headers['user-agent'] || null,
      },
      update: {
        userId,
        p256dh: keys.p256dh,
        auth: keys.auth,
        userAgent: userAgent || req.headers['user-agent'] || null,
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
    const { endpoint } = req.body;
    if (!endpoint) {
      res.status(400).json({ success: false, error: 'Endpoint is required.' });
      return;
    }

    await prisma.pushSubscription.deleteMany({
      where: { endpoint },
    });

    res.json({ success: true, message: 'Unsubscribed from push notifications.' });
  } catch (error: any) {
    console.error('Push unsubscribe error:', error);
    res.status(500).json({ success: false, error: 'Failed to remove push subscription.' });
  }
});
