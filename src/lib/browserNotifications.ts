/**
 * Browser Desktop & Mobile OS Notification helper.
 * Supports:
 *  - Desktop Chrome / Edge / Firefox / Safari (via ServiceWorkerRegistration.showNotification + fallback to new Notification)
 *  - Android Chrome / Samsung Internet / Edge Mobile (via ServiceWorkerRegistration.showNotification)
 *  - iOS Safari 16.4+ when installed to Home Screen (standalone PWA mode)
 *  - Graceful iframe / denied / unsupported detection with Web Audio chime
 */

export type NotificationCapabilityStatus =
  | 'granted'
  | 'default'
  | 'denied'
  | 'iframe-blocked'
  | 'ios-needs-install'
  | 'unsupported';

export interface NotificationPreferences {
  enabled: boolean;
  sound: boolean;
  mentions: boolean;
  directMessages: boolean;
  commentsAndReactions: boolean;
  newPosts: boolean;
  siteUpdates: boolean;
  notifyEvenWhenActive: boolean;
}

export const DEFAULT_NOTIFICATION_PREFS: NotificationPreferences = {
  enabled: true,
  sound: true,
  mentions: true,
  directMessages: true,
  commentsAndReactions: true,
  newPosts: true,
  siteUpdates: true,
  notifyEvenWhenActive: true,
};

export const NOTIFY_PREFS_STORAGE_KEY = 'kodraewjob_notify_prefs_v1';
export const BRAND_NOTIFY_ICON =
  '/assets/aistudio/810624000_983971044712451_6466500635178443708_n_81f9a476.jpg';

let cachedSwRegistration: ServiceWorkerRegistration | null = null;

export function isRunningInIframe(): boolean {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export function isIosDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isTouchMac =
    /Macintosh/i.test(ua) && typeof navigator.maxTouchPoints === 'number' && navigator.maxTouchPoints > 1;
  return /iPad|iPhone|iPod/i.test(ua) || isTouchMac;
}

export function isStandaloneDisplayMode(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia?.('(display-mode: standalone)').matches === true ||
    nav.standalone === true
  );
}

export function getNotificationCapability(): NotificationCapabilityStatus {
  if (typeof window === 'undefined') return 'unsupported';
  if (isIosDevice() && !isStandaloneDisplayMode() && !('Notification' in window)) {
    return 'ios-needs-install';
  }
  if (!('Notification' in window)) {
    return 'unsupported';
  }
  if (isIosDevice() && !isStandaloneDisplayMode()) {
    return 'ios-needs-install';
  }
  const perm = Notification.permission;
  if (perm === 'granted') {
    return 'granted';
  }
  // Modern browsers (Chrome/Edge) automatically report Notification.permission === 'denied'
  // inside cross-origin iframes (such as embedded preview frames) even if the user never blocked it.
  if (isRunningInIframe()) {
    return 'iframe-blocked';
  }
  if (perm === 'denied' || perm === 'default') {
    return perm;
  }
  return 'unsupported';
}

/**
 * Listens for live changes to browser notification permission (via Permissions API)
 * so toggling Allow in Chrome/Edge/Firefox address bar updates UI immediately without reload.
 */
export function subscribeNotificationPermissionChanges(onChange: () => void): () => void {
  if (typeof navigator === 'undefined' || !navigator.permissions?.query) {
    return () => {};
  }
  let statusObj: PermissionStatus | null = null;
  let active = true;

  navigator.permissions
    .query({ name: 'notifications' as PermissionName })
    .then((status) => {
      if (!active) return;
      statusObj = status;
      status.onchange = () => {
        if (active) onChange();
      };
    })
    .catch(() => {
      // Safari / restricted contexts may not support querying 'notifications'
    });

  return () => {
    active = false;
    if (statusObj) {
      statusObj.onchange = null;
    }
  };
}

export function loadNotificationPrefs(): NotificationPreferences {
  try {
    const raw = localStorage.getItem(NOTIFY_PREFS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_NOTIFICATION_PREFS };
    const parsed = JSON.parse(raw) as Partial<NotificationPreferences>;
    return {
      ...DEFAULT_NOTIFICATION_PREFS,
      ...parsed,
    };
  } catch {
    return { ...DEFAULT_NOTIFICATION_PREFS };
  }
}

export function saveNotificationPrefs(prefs: NotificationPreferences): void {
  try {
    localStorage.setItem(NOTIFY_PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Registers /sw-notify.js for reliable desktop & mobile notification display + click navigation
 * and background Web Push delivery even when the tab/link is closed.
 */
export async function ensureNotificationServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return null;
  }
  if (cachedSwRegistration) {
    return cachedSwRegistration;
  }
  try {
    const existing = await navigator.serviceWorker.getRegistration('/sw-notify.js');
    if (existing) {
      cachedSwRegistration = existing;
      return existing;
    }
    const reg = await navigator.serviceWorker.register('/sw-notify.js', { scope: '/' });
    cachedSwRegistration = reg;
    return reg;
  } catch {
    return null;
  }
}

export function isWebPushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export interface SerializedPushSubscription {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
}

function serializePushSub(sub: PushSubscription): SerializedPushSubscription | null {
  const json = sub.toJSON();
  const endpoint = json.endpoint || sub.endpoint;
  const p256dh = json.keys?.p256dh || '';
  const auth = json.keys?.auth || '';
  if (!endpoint || !p256dh || !auth) return null;
  return { endpoint, keys: { p256dh, auth } };
}

export async function getExistingWebPushSubscription(): Promise<SerializedPushSubscription | null> {
  if (!isWebPushSupported()) return null;
  try {
    const reg = await ensureNotificationServiceWorker();
    if (!reg || !reg.pushManager) return null;
    const sub = await reg.pushManager.getSubscription();
    return sub ? serializePushSub(sub) : null;
  } catch {
    return null;
  }
}

export async function subscribeToBrowserWebPush(
  vapidPublicKey: string
): Promise<SerializedPushSubscription | null> {
  if (!isWebPushSupported() || Notification.permission !== 'granted') {
    return null;
  }
  try {
    const reg = await ensureNotificationServiceWorker();
    if (!reg || !reg.pushManager) return null;

    // Wait briefly for the service worker to activate if still installing
    if (!reg.active) {
      await navigator.serviceWorker.ready.catch(() => {});
    }

    const existing = await reg.pushManager.getSubscription();
    if (existing) {
      const serialized = serializePushSub(existing);
      if (serialized) return serialized;
    }

    const fresh = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
    });
    return serializePushSub(fresh);
  } catch (err) {
    console.warn('Browser PushManager subscribe error:', err);
    return null;
  }
}

export async function unsubscribeFromBrowserWebPush(): Promise<string | null> {
  if (!isWebPushSupported()) return null;
  try {
    const reg = await ensureNotificationServiceWorker();
    if (!reg || !reg.pushManager) return null;
    const existing = await reg.pushManager.getSubscription();
    if (!existing) return null;
    const endpoint = existing.endpoint;
    await existing.unsubscribe().catch(() => {});
    return endpoint;
  } catch {
    return null;
  }
}

/**
 * Soft, pleasant two-tone Web Audio API chime (no external audio file dependency).
 */
export function playNotificationChime(): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const playTone = (freq: number, start: number, duration: number, peak: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(peak, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + duration + 0.02);
    };

    playTone(880, now, 0.14, 0.09);
    playTone(1174.66, now + 0.1, 0.22, 0.08);

    window.setTimeout(() => {
      ctx.close().catch(() => {});
    }, 500);
  } catch {
    // Autoplay policy may block sound until user gesture
  }
}

export interface OsNotificationPayload {
  title: string;
  body: string;
  url?: string;
  tag?: string;
  icon?: string;
  onClick?: (url: string) => void;
}

/**
 * Displays a native OS desktop/mobile notification.
 * Prefers ServiceWorkerRegistration.showNotification (required on Android/iOS) and
 * gracefully falls back to new Notification() on desktop browsers.
 * Returns true if an OS notification was actually dispatched.
 */
export async function showOsNotification(payload: OsNotificationPayload): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return false;
  }
  if (Notification.permission !== 'granted') {
    return false;
  }

  const safeUrl =
    payload.url && payload.url.startsWith('/') && !payload.url.startsWith('//')
      ? payload.url
      : '/forum';

  const options: NotificationOptions & { vibrate?: number[]; renotify?: boolean } = {
    body: payload.body.slice(0, 220),
    icon: payload.icon || BRAND_NOTIFY_ICON,
    badge: BRAND_NOTIFY_ICON,
    tag: payload.tag || `kodraewjob-${Date.now()}`,
    data: { url: safeUrl },
    silent: false,
    vibrate: [120, 60, 120],
  };

  // Try Service Worker first (works on Android Chrome, iOS Web App, & Desktop)
  try {
    const reg = await ensureNotificationServiceWorker();
    if (reg && typeof reg.showNotification === 'function') {
      await reg.showNotification(payload.title.slice(0, 120), options);
      return true;
    }
  } catch {
    // Fallback below
  }

  // Fallback to window Notification constructor (Desktop Chrome/Firefox/Safari/Edge)
  try {
    const n = new Notification(payload.title.slice(0, 120), {
      body: options.body,
      icon: options.icon,
      tag: options.tag,
      data: options.data,
    });
    n.onclick = () => {
      try {
        window.focus();
      } catch {
        // Ignore focus error
      }
      n.close();
      payload.onClick?.(safeUrl);
    };
    return true;
  } catch {
    return false;
  }
}

/**
 * Updates browser/PWA app icon badge count when supported (Chrome, Edge, Android, iOS PWA).
 */
export function updateAppBadgeCount(count: number): void {
  if (typeof navigator === 'undefined') return;
  const nav = navigator as Navigator & {
    setAppBadge?: (contents?: number) => Promise<void>;
    clearAppBadge?: () => Promise<void>;
  };
  try {
    if (count > 0 && typeof nav.setAppBadge === 'function') {
      nav.setAppBadge(count).catch(() => {});
    } else if (count <= 0 && typeof nav.clearAppBadge === 'function') {
      nav.clearAppBadge().catch(() => {});
    }
  } catch {
    // Unsupported browser
  }
}

/**
 * Extracts mentioned member profiles from text containing `@DisplayName` or `@FirstWord`.
 * Returns up to `maxRecipients` unique profiles excluding the sender.
 */
export function extractMentionedProfiles<T extends { uid: string; displayName: string }>(
  text: string,
  profiles: T[],
  excludeUid: string | null,
  maxRecipients = 8
): T[] {
  if (!text || !text.includes('@') || profiles.length === 0) return [];
  const lower = text.toLowerCase();
  const matched: T[] = [];
  const seen = new Set<string>();

  // Sort longer display names first so `@สมชาย ใจดี` matches before `@สมชาย`
  const sorted = [...profiles].sort(
    (a, b) => (b.displayName?.length || 0) - (a.displayName?.length || 0)
  );

  for (const prof of sorted) {
    if (!prof.uid || prof.uid === excludeUid || seen.has(prof.uid)) continue;
    const rawName = (prof.displayName || '').trim();
    if (rawName.length < 2) continue;

    const fullMention = `@${rawName.toLowerCase()}`;
    const firstToken = rawName.split(/\s+/)[0]?.toLowerCase() || '';
    const tokenMention = firstToken.length >= 2 ? `@${firstToken}` : '';

    const isFullMatch = lower.includes(fullMention);
    const isTokenMatch =
      !isFullMatch &&
      tokenMention.length >= 3 &&
      (() => {
        const idx = lower.indexOf(tokenMention);
        if (idx === -1) return false;
        const after = lower[idx + tokenMention.length];
        return !after || /[\s,.:;!?)\]}]/.test(after);
      })();

    if (isFullMatch || isTokenMatch) {
      seen.add(prof.uid);
      matched.push(prof);
      if (matched.length >= maxRecipients) break;
    }
  }

  return matched;
}
