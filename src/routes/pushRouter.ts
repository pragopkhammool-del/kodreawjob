import express from 'express';
import * as webpush from 'web-push';
import type { PushSubscription as WebPushSubscription } from 'web-push';
import { and, eq, ne, isNotNull, or, isNull } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { pushSubscriptions, siteSettings } from '../db/schema.ts';
import {
  AuthRequest,
  optionalAuth,
  requireAdminSession,
  requireAuth,
} from '../middleware/auth.ts';

const VAPID_SETTINGS_KEY = 'web_push_vapid_keys';
const DEFAULT_ICON =
  '/assets/aistudio/810624000_983971044712451_6466500635178443708_n_81f9a476.jpg';

// Strict allowlist of official browser Web Push endpoints to prevent SSRF
const ALLOWED_PUSH_HOST_SUFFIXES = [
  'fcm.googleapis.com',
  'android.googleapis.com',
  'updates.push.services.mozilla.com',
  'push.services.mozilla.com',
  'web.push.apple.com',
  'push.apple.com',
  'notify.windows.com',
  'wns.windows.com',
  'push.samsungosp.com',
];

const BASE64URL_PATTERN = /^[A-Za-z0-9\-_=]{16,256}$/;

interface VapidConfig {
  publicKey: string;
  privateKey: string;
  subject: string;
}

let cachedVapid: VapidConfig | null = null;
let vapidInitPromise: Promise<VapidConfig> | null = null;

// Simple bounded in-memory sliding-window rate limiter
const rateBuckets = new Map<string, number[]>();

function checkRateLimit(key: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  const cutoff = now - windowMs;
  const existing = (rateBuckets.get(key) || []).filter((ts) => ts > cutoff);
  if (existing.length >= maxRequests) {
    rateBuckets.set(key, existing);
    return false;
  }
  existing.push(now);
  rateBuckets.set(key, existing);
  // Prevent unbounded growth
  if (rateBuckets.size > 2000) {
    for (const [k, list] of rateBuckets.entries()) {
      if (list.every((t) => t <= cutoff)) {
        rateBuckets.delete(k);
      }
    }
  }
  return true;
}

function isAllowedPushEndpoint(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (trimmed.length < 24 || trimmed.length > 2048) return false;
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return false;
  }
  if (parsed.protocol !== 'https:') return false;
  if (parsed.username || parsed.password) return false;
  if (parsed.port && parsed.port !== '443') return false;

  const host = parsed.hostname.toLowerCase();
  if (!host || host === 'localhost' || /^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.includes(':')) {
    return false;
  }

  return ALLOWED_PUSH_HOST_SUFFIXES.some(
    (suffix) => host === suffix || host.endsWith(`.${suffix}`)
  );
}

function sanitizeSafePath(raw: unknown): string {
  if (typeof raw !== 'string') return '/forum';
  const trimmed = raw.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) return '/forum';
  return trimmed.slice(0, 300);
}

function sanitizeText(raw: unknown, maxLen: number, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  return (trimmed || fallback).slice(0, maxLen);
}

async function getOrCreateVapidConfig(): Promise<VapidConfig> {
  if (cachedVapid) return cachedVapid;
  if (vapidInitPromise) return vapidInitPromise;

  vapidInitPromise = (async () => {
    const envPublic = (process.env.VAPID_PUBLIC_KEY || '').trim();
    const envPrivate = (process.env.VAPID_PRIVATE_KEY || '').trim();
    const rawSubject = (process.env.VAPID_SUBJECT || '').trim();
    const subject =
      rawSubject.startsWith('mailto:') || rawSubject.startsWith('https://')
        ? rawSubject
        : 'mailto:pragopkhammool@gmail.com';

    if (envPublic.length >= 32 && envPrivate.length >= 24) {
      const cfg: VapidConfig = { publicKey: envPublic, privateKey: envPrivate, subject };
      webpush.setVapidDetails(cfg.subject, cfg.publicKey, cfg.privateKey);
      cachedVapid = cfg;
      return cfg;
    }

    // Read or atomically store persistent server-side VAPID keypair in site_settings
    const rows = await db
      .select()
      .from(siteSettings)
      .where(eq(siteSettings.key, VAPID_SETTINGS_KEY))
      .limit(1);

    if (rows.length > 0) {
      try {
        const parsed = JSON.parse(rows[0].valueJson) as Partial<VapidConfig>;
        if (parsed.publicKey && parsed.privateKey) {
          const cfg: VapidConfig = {
            publicKey: parsed.publicKey,
            privateKey: parsed.privateKey,
            subject: parsed.subject || subject,
          };
          webpush.setVapidDetails(cfg.subject, cfg.publicKey, cfg.privateKey);
          cachedVapid = cfg;
          return cfg;
        }
      } catch {
        // Regenerate if malformed
      }
    }

    const generated = webpush.generateVAPIDKeys();
    const newCfg: VapidConfig = {
      publicKey: generated.publicKey,
      privateKey: generated.privateKey,
      subject,
    };

    await db
      .insert(siteSettings)
      .values({
        key: VAPID_SETTINGS_KEY,
        valueJson: JSON.stringify(newCfg),
        updatedAt: new Date(),
      })
      .onConflictDoNothing({ target: siteSettings.key });

    // Re-read in case another instance inserted concurrently
    const finalRows = await db
      .select()
      .from(siteSettings)
      .where(eq(siteSettings.key, VAPID_SETTINGS_KEY))
      .limit(1);

    const stored =
      finalRows.length > 0
        ? (JSON.parse(finalRows[0].valueJson) as VapidConfig)
        : newCfg;

    webpush.setVapidDetails(stored.subject || subject, stored.publicKey, stored.privateKey);
    cachedVapid = stored;
    return stored;
  })().finally(() => {
    vapidInitPromise = null;
  });

  return vapidInitPromise;
}

interface PushMessagePayload {
  title: string;
  body: string;
  url: string;
  tag: string;
  icon?: string;
}

async function deliverPushToRecords(
  records: Array<{ id: number; endpoint: string; p256dh: string; auth: string }>,
  payload: PushMessagePayload
): Promise<{ sent: number; removed: number; failed: number }> {
  if (records.length === 0) {
    return { sent: 0, removed: 0, failed: 0 };
  }

  await getOrCreateVapidConfig();

  const serialized = JSON.stringify({
    title: payload.title.slice(0, 140),
    body: payload.body.slice(0, 260),
    url: sanitizeSafePath(payload.url),
    tag: payload.tag.slice(0, 80),
    icon: payload.icon && payload.icon.startsWith('/') ? payload.icon : DEFAULT_ICON,
    badge: DEFAULT_ICON,
    timestamp: Date.now(),
  });

  let sent = 0;
  let removed = 0;
  let failed = 0;

  await Promise.allSettled(
    records.map(async (rec) => {
      // Double-check endpoint before every outbound call
      if (!isAllowedPushEndpoint(rec.endpoint)) {
        failed += 1;
        return;
      }
      const sub: WebPushSubscription = {
        endpoint: rec.endpoint,
        keys: {
          p256dh: rec.p256dh,
          auth: rec.auth,
        },
      };
      try {
        await webpush.sendNotification(sub, serialized, {
          TTL: 60 * 60 * 24, // Queue up to 24 hours on browser push server if PC/phone is offline
          urgency: 'high',
        });
        sent += 1;
      } catch (err: unknown) {
        const statusCode =
          typeof err === 'object' && err !== null && 'statusCode' in err
            ? Number((err as { statusCode?: number }).statusCode)
            : 0;
        if (statusCode === 404 || statusCode === 410) {
          // Subscription expired or revoked by user — prune cleanly
          await db
            .delete(pushSubscriptions)
            .where(eq(pushSubscriptions.id, rec.id))
            .catch(() => {});
          removed += 1;
        } else {
          failed += 1;
        }
      }
    })
  );

  return { sent, removed, failed };
}

export function createPushRouter() {
  const router = express.Router();

  // Public VAPID key (never exposes privateKey)
  router.get('/vapid-public-key', async (_req, res) => {
    try {
      const cfg = await getOrCreateVapidConfig();
      res.json({ publicKey: cfg.publicKey });
    } catch (err) {
      console.error('Failed to read VAPID public key:', err);
      res.status(500).json({ error: 'ไม่สามารถเตรียมคีย์แจ้งเตือนได้ในขณะนี้' });
    }
  });

  // Save or update a browser's background PushSubscription
  router.post('/subscribe', optionalAuth, async (req: AuthRequest, res) => {
    const ip = req.ip || 'unknown';
    if (!checkRateLimit(`sub:${ip}`, 30, 60_000)) {
      return res.status(429).json({ error: 'ส่งคำขอถี่เกินไป กรุณารอสักครู่' });
    }

    const body = req.body as {
      subscription?: {
        endpoint?: string;
        keys?: { p256dh?: string; auth?: string };
      };
      prefs?: {
        directMessages?: boolean;
        mentions?: boolean;
        commentsAndReactions?: boolean;
        newPosts?: boolean;
        siteUpdates?: boolean;
      };
    };

    const sub = body?.subscription;
    if (!sub || !isAllowedPushEndpoint(sub.endpoint)) {
      return res.status(400).json({ error: 'Push endpoint ไม่ถูกต้องหรือไม่รองรับ' });
    }

    const p256dh = typeof sub.keys?.p256dh === 'string' ? sub.keys.p256dh.trim() : '';
    const auth = typeof sub.keys?.auth === 'string' ? sub.keys.auth.trim() : '';
    if (!BASE64URL_PATTERN.test(p256dh) || !BASE64URL_PATTERN.test(auth)) {
      return res.status(400).json({ error: 'คีย์เข้ารหัสการแจ้งเตือนไม่ถูกต้อง' });
    }

    // Bind userUid strictly from verified Firebase ID token (never trust client-sent uid)
    const verifiedUid = req.user?.uid ? req.user.uid.slice(0, 128) : null;
    const ua = String(req.headers['user-agent'] || '').slice(0, 300);

    const notifyDm = body.prefs?.directMessages !== false;
    const notifyMentions = body.prefs?.mentions !== false;
    const notifyComments = body.prefs?.commentsAndReactions !== false;
    const notifyNewPosts = body.prefs?.newPosts !== false;
    const notifySiteUpdates = body.prefs?.siteUpdates !== false;

    try {
      const existing = await db
        .select({ id: pushSubscriptions.id, userUid: pushSubscriptions.userUid })
        .from(pushSubscriptions)
        .where(eq(pushSubscriptions.endpoint, sub.endpoint))
        .limit(1);

      if (existing.length > 0) {
        await db
          .update(pushSubscriptions)
          .set({
            p256dh,
            auth,
            userUid: verifiedUid ?? existing[0].userUid,
            userAgent: ua,
            notifyDm,
            notifyMentions,
            notifyComments,
            notifyNewPosts,
            notifySiteUpdates,
            updatedAt: new Date(),
          })
          .where(eq(pushSubscriptions.id, existing[0].id));
      } else {
        await db.insert(pushSubscriptions).values({
          endpoint: sub.endpoint,
          p256dh,
          auth,
          userUid: verifiedUid,
          userAgent: ua,
          notifyDm,
          notifyMentions,
          notifyComments,
          notifyNewPosts,
          notifySiteUpdates,
        });
      }

      res.json({ ok: true, linkedToUser: Boolean(verifiedUid) });
    } catch (err) {
      console.error('Push subscribe error:', err);
      res.status(500).json({ error: 'บันทึกการสมัครรับแจ้งเตือนไม่สำเร็จ' });
    }
  });

  // Remove a browser's PushSubscription
  router.post('/unsubscribe', optionalAuth, async (req: AuthRequest, res) => {
    const ip = req.ip || 'unknown';
    if (!checkRateLimit(`unsub:${ip}`, 30, 60_000)) {
      return res.status(429).json({ error: 'ส่งคำขอถี่เกินไป กรุณารอสักครู่' });
    }
    const endpoint = (req.body as { endpoint?: string })?.endpoint;
    if (!isAllowedPushEndpoint(endpoint)) {
      return res.status(400).json({ error: 'Push endpoint ไม่ถูกต้อง' });
    }
    try {
      await db.delete(pushSubscriptions).where(eq(pushSubscriptions.endpoint, endpoint));
      res.json({ ok: true });
    } catch (err) {
      console.error('Push unsubscribe error:', err);
      res.status(500).json({ error: 'ยกเลิกการแจ้งเตือนไม่สำเร็จ' });
    }
  });

  // Trigger a real background Web Push to a user (DM / @mention / comment / reaction) or new_post subscribers
  router.post('/notify', requireAuth, async (req: AuthRequest, res) => {
    const senderUid = req.user?.uid;
    if (!senderUid) {
      return res.status(401).json({ error: 'กรุณาเข้าสู่ระบบก่อน' });
    }
    if (!checkRateLimit(`notify:${senderUid}`, 25, 60_000)) {
      return res.status(429).json({ error: 'ส่งแจ้งเตือนถี่เกินไป' });
    }

    const body = req.body as {
      mode?: 'user' | 'new_post';
      recipientUid?: string;
      type?: 'dm' | 'mention' | 'comment' | 'reaction' | 'update';
      title?: string;
      body?: string;
      url?: string;
      tag?: string;
    };

    const title = sanitizeText(body?.title, 140, 'มีการแจ้งเตือนใหม่จาก กดแล้วจบ');
    const messageBody = sanitizeText(body?.body, 260, 'แตะเพื่อเปิดดูรายละเอียด');
    const url = sanitizeSafePath(body?.url);
    const tag = sanitizeText(body?.tag, 80, `kodraewjob-${Date.now()}`);

    try {
      if (body?.mode === 'new_post') {
        const targets = await db
          .select({
            id: pushSubscriptions.id,
            endpoint: pushSubscriptions.endpoint,
            p256dh: pushSubscriptions.p256dh,
            auth: pushSubscriptions.auth,
          })
          .from(pushSubscriptions)
          .where(
            and(
              eq(pushSubscriptions.notifyNewPosts, true),
              or(isNull(pushSubscriptions.userUid), ne(pushSubscriptions.userUid, senderUid))
            )
          )
          .limit(200);

        const result = await deliverPushToRecords(targets, {
          title,
          body: messageBody,
          url,
          tag,
        });
        return res.json({ ok: true, ...result });
      }

      const recipientUid =
        typeof body?.recipientUid === 'string' ? body.recipientUid.trim().slice(0, 128) : '';
      if (!recipientUid || recipientUid === senderUid) {
        return res.json({ ok: true, sent: 0, removed: 0, failed: 0 });
      }

      const notifType = body?.type || 'mention';
      const prefCondition =
        notifType === 'dm'
          ? eq(pushSubscriptions.notifyDm, true)
          : notifType === 'mention'
            ? eq(pushSubscriptions.notifyMentions, true)
            : notifType === 'comment' || notifType === 'reaction'
              ? eq(pushSubscriptions.notifyComments, true)
              : eq(pushSubscriptions.notifySiteUpdates, true);

      const targets = await db
        .select({
          id: pushSubscriptions.id,
          endpoint: pushSubscriptions.endpoint,
          p256dh: pushSubscriptions.p256dh,
          auth: pushSubscriptions.auth,
        })
        .from(pushSubscriptions)
        .where(
          and(
            isNotNull(pushSubscriptions.userUid),
            eq(pushSubscriptions.userUid, recipientUid),
            prefCondition
          )
        )
        .limit(25);

      const result = await deliverPushToRecords(targets, {
        title,
        body: messageBody,
        url,
        tag,
      });
      res.json({ ok: true, ...result });
    } catch (err) {
      console.error('Push notify error:', err);
      res.status(500).json({ error: 'ส่งแจ้งเตือนเบื้องหลังไม่สำเร็จ' });
    }
  });

  // Admin-only broadcast background Web Push to ALL subscribers
  router.post('/broadcast', requireAdminSession, async (req: AuthRequest, res) => {
    const body = req.body as {
      title?: string;
      body?: string;
      url?: string;
      tag?: string;
    };
    const title = sanitizeText(body?.title, 140, 'อัปเดตใหม่จาก กดแล้วจบ');
    const messageBody = sanitizeText(body?.body, 260, 'มีเนื้อหาและอัปเดตใหม่รอคุณอยู่');
    const url = sanitizeSafePath(body?.url || '/');
    const tag = sanitizeText(body?.tag, 80, `broadcast-${Date.now()}`);

    try {
      const targets = await db
        .select({
          id: pushSubscriptions.id,
          endpoint: pushSubscriptions.endpoint,
          p256dh: pushSubscriptions.p256dh,
          auth: pushSubscriptions.auth,
        })
        .from(pushSubscriptions)
        .where(eq(pushSubscriptions.notifySiteUpdates, true))
        .limit(500);

      const result = await deliverPushToRecords(targets, {
        title: `อัปเดตใหม่: ${title}`,
        body: messageBody,
        url,
        tag,
      });
      res.json({ ok: true, totalSubscribers: targets.length, ...result });
    } catch (err) {
      console.error('Push broadcast error:', err);
      res.status(500).json({ error: 'ส่งประกาศเบื้องหลังไม่สำเร็จ' });
    }
  });

  // Send a real server-initiated Web Push ONLY to the caller's own saved endpoint
  // Supports optional delaySeconds (0..10) so the user can close the tab and verify background popup!
  router.post('/test', optionalAuth, async (req: AuthRequest, res) => {
    const ip = req.ip || 'unknown';
    if (!checkRateLimit(`test:${ip}`, 8, 60_000)) {
      return res.status(429).json({ error: 'ทดสอบถี่เกินไป กรุณารอสักครู่' });
    }

    const body = req.body as { endpoint?: string; delaySeconds?: number };
    const endpoint = body?.endpoint;
    if (!isAllowedPushEndpoint(endpoint)) {
      return res.status(400).json({ error: 'ไม่พบ Push subscription ของอุปกรณ์นี้' });
    }

    const rawDelay = Number(body?.delaySeconds || 0);
    const delaySeconds = Number.isFinite(rawDelay)
      ? Math.max(0, Math.min(10, Math.floor(rawDelay)))
      : 0;

    try {
      const rows = await db
        .select({
          id: pushSubscriptions.id,
          endpoint: pushSubscriptions.endpoint,
          p256dh: pushSubscriptions.p256dh,
          auth: pushSubscriptions.auth,
        })
        .from(pushSubscriptions)
        .where(eq(pushSubscriptions.endpoint, endpoint))
        .limit(1);

      if (rows.length === 0) {
        return res.status(404).json({ error: 'กรุณาเปิดรับแจ้งเตือนบนเครื่องนี้ก่อนทดสอบ' });
      }

      const payload: PushMessagePayload = {
        title:
          delaySeconds > 0
            ? 'ทดสอบแจ้งเตือนเบื้องหลัง · กดแล้วจบ'
            : 'ทดสอบแจ้งเตือนบนหน้าจอ · กดแล้วจบ',
        body:
          delaySeconds > 0
            ? 'สำเร็จ! การแจ้งเตือนสามารถเด้งขึ้นหน้าจอคอม/มือถือได้แม้ปิดหน้าเว็บแล้ว'
            : 'เชื่อมต่อ Background Web Push สำเร็จ พร้อมรับแจ้งเตือนแชท @แท็ก และอัปเดตใหม่ทันที',
        url: '/forum',
        tag: `test-push-${Date.now()}`,
      };

      if (delaySeconds > 0) {
        setTimeout(() => {
          void deliverPushToRecords(rows, payload).catch((e) =>
            console.warn('Delayed test push error:', e)
          );
        }, delaySeconds * 1000);
        return res.json({ ok: true, scheduledInSeconds: delaySeconds });
      }

      const result = await deliverPushToRecords(rows, payload);
      res.json({ ok: result.sent > 0, ...result });
    } catch (err) {
      console.error('Push test error:', err);
      res.status(500).json({ error: 'ส่งแจ้งเตือนทดสอบไม่สำเร็จ' });
    }
  });

  return router;
}
