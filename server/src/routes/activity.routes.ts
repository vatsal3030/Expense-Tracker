import { Router, Response } from 'express';
import { authenticate, AuthenticatedRequest } from '../middleware/auth';
import prisma from '../lib/prisma';
import appCache, { getUserVersionAsync } from '../lib/cache';
import { checkAndSetVersionETag } from '../lib/httpCache';

export const activityRouter = Router();
activityRouter.use(authenticate);

// GET /api/activities — Get recent activities (Cached + ETag)
activityRouter.get('/', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { groupId, page = '1', limit = '30' } = req.query;
    const pageNum = parseInt(page as string, 10);
    const limitNum = Math.min(parseInt(limit as string, 10), 50);
    const userId = req.user!.id;

    const querySig = `${groupId || 'all'}:${pageNum}:${limitNum}`;
    const ver = await getUserVersionAsync(userId);
    const cacheKey = `activities:list:${userId}:v${ver}:${querySig}`;
    if (await checkAndSetVersionETag(req, res, userId, `act-${querySig}`)) return;

    const cached = appCache.getSync(cacheKey) || (await appCache.get(cacheKey));
    if (cached) {
      res.json(cached);
      return;
    }

    const where: any = {
      OR: [
        { userId },
        {
          group: {
            members: { some: { userId } },
          },
        },
      ],
    };

    if (groupId) {
      const isMember = await prisma.groupMember.findFirst({
        where: { groupId: String(groupId), userId },
      });
      if (!isMember) {
        res.status(403).json({ success: false, error: 'Access denied: You are not a member of this group.' });
        return;
      }
      where.groupId = groupId;
    }

    const [activities, total] = await Promise.all([
      prisma.activity.findMany({
        where,
        include: {
          user: { select: { id: true, name: true, avatarUrl: true } },
          group: { select: { id: true, name: true } },
          expense: { select: { id: true, description: true, amount: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: (pageNum - 1) * limitNum,
        take: limitNum,
      }),
      prisma.activity.count({ where }),
    ]);

    const payload = {
      success: true,
      data: activities,
      pagination: { page: pageNum, limit: limitNum, total, totalPages: Math.ceil(total / limitNum) },
    };
    appCache.set(cacheKey, payload, 25000);
    res.json(payload);
  } catch (error: any) {
    console.error('Get activities error:', error);
    res.status(500).json({ success: false, error: 'Failed to fetch activities.' });
  }
});
