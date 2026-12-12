import * as webpushImport from 'web-push';
import prisma from './prisma';

let webpush: any = webpushImport;
if (!webpush?.setVapidDetails && (webpush as any)?.default?.setVapidDetails) {
  webpush = (webpush as any).default;
}
if (!webpush?.setVapidDetails) {
  try {
    // Fallback to standard CommonJS require for runtime reliability
    const cjs = require('web-push');
    webpush = cjs?.default?.setVapidDetails ? cjs.default : cjs;
  } catch {}
}

const vapidPublicKey = process.env.VAPID_PUBLIC_KEY || 'BEm0sG_ZcfCz9mhevRykExapHf9AdsQKjCxsToTd3l6eObU01_Y-Z3UtI0WUmw8kTRYgZJZW9qyMvqPjJrXc26o';
const vapidPrivateKey = process.env.VAPID_PRIVATE_KEY || 'BzxeaQ34PUnuS5UzriKV_4PZkgTLxjKGlIIdMr1xVt0';
const vapidSubject = process.env.VAPID_SUBJECT || 'mailto:support@owino.app';

if (webpush && typeof webpush.setVapidDetails === 'function') {
  try {
    webpush.setVapidDetails(vapidSubject, vapidPublicKey, vapidPrivateKey);
  } catch (err) {
    console.warn('Could not initialize web-push VAPID details:', err);
  }
}

export function getVapidPublicKey(): string {
  return vapidPublicKey;
}

export interface PushNotificationPayload {
  title: string;
  body: string;
  icon?: string;
  badge?: string;
  url?: string;
  tag?: string;
  data?: Record<string, any>;
}

/**
 * Sends a web push notification to all registered browser endpoints of a given user.
 * Automatically deletes stale / expired subscriptions (HTTP 404 or 410 Gone).
 */
export async function sendPushNotification(
  userId: string,
  payload: PushNotificationPayload
): Promise<{ sent: number; failed: number }> {
  const subscriptions = await prisma.pushSubscription.findMany({
    where: { userId },
  });

  if (subscriptions.length === 0) {
    return { sent: 0, failed: 0 };
  }

  const jsonPayload = JSON.stringify({
    title: payload.title,
    body: payload.body,
    icon: payload.icon || '/icon-192.png',
    badge: payload.badge || '/badge-72.png',
    url: payload.url || '/dashboard',
    tag: payload.tag || 'daily-pulse',
    data: payload.data || {},
  });

  let sent = 0;
  let failed = 0;

  await Promise.allSettled(
    subscriptions.map(async (sub) => {
      const pushConfig = {
        endpoint: sub.endpoint,
        keys: {
          p256dh: sub.p256dh,
          auth: sub.auth,
        },
      };

      try {
        await webpush.sendNotification(pushConfig, jsonPayload);
        sent += 1;
      } catch (err: any) {
        failed += 1;
        // HTTP 404 or 410 indicates endpoint has expired or unsubscribed
        if (err.statusCode === 404 || err.statusCode === 410) {
          await prisma.pushSubscription.delete({
            where: { id: sub.id },
          }).catch(() => {});
        } else {
          console.error(`Push dispatch error for user ${userId}:`, err?.message || err);
        }
      }
    })
  );

  return { sent, failed };
}
