import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  BRAND_NOTIFY_ICON,
  ensureNotificationServiceWorker,
  getExistingWebPushSubscription,
  getNotificationCapability,
  isRunningInIframe,
  isWebPushSupported,
  loadNotificationPrefs,
  NotificationCapabilityStatus,
  NotificationPreferences,
  playNotificationChime,
  saveNotificationPrefs,
  showOsNotification,
  subscribeNotificationPermissionChanges,
  subscribeToBrowserWebPush,
  unsubscribeFromBrowserWebPush,
  updateAppBadgeCount,
} from '../lib/browserNotifications';
import { resolveApiUrl } from '../lib/catalogClient';
import { useApp } from './AppContext';

export type UserNotificationType = 'mention' | 'dm' | 'comment' | 'reaction' | 'update';
export type AnnouncementCategory = 'feature' | 'template' | 'article' | 'system';

export interface UserNotificationItem {
  id: string;
  recipientId: string;
  senderId: string;
  senderName: string;
  senderAvatar?: string;
  type: UserNotificationType;
  title: string;
  body: string;
  targetUrl: string;
  isRead: boolean;
  createdAt?: { toMillis?: () => number; seconds?: number } | null;
}

export interface SiteAnnouncementItem {
  id: string;
  authorId: string;
  authorName: string;
  title: string;
  body: string;
  targetUrl: string;
  category: AnnouncementCategory;
  createdAt?: { toMillis?: () => number; seconds?: number } | null;
}

export interface SendUserNotificationInput {
  recipientId: string;
  type: UserNotificationType;
  title: string;
  body: string;
  targetUrl: string;
}

export interface BroadcastAnnouncementInput {
  title: string;
  body: string;
  targetUrl?: string;
  category?: AnnouncementCategory;
}

export interface NewPostPushInput {
  postId: string;
  authorName: string;
  content: string;
  contextName?: string;
}

interface NotificationContextValue {
  capability: NotificationCapabilityStatus;
  inIframe: boolean;
  pushSupported: boolean;
  /** True when this browser/device has an active VAPID background push subscription saved on the server */
  backgroundPushActive: boolean;
  syncingPush: boolean;
  prefs: NotificationPreferences;
  notifications: UserNotificationItem[];
  announcements: SiteAnnouncementItem[];
  lastSeenAnnouncementTs: number;
  unreadCount: number;
  /** True when user has enabled live notifications (in-app banner + sound, plus OS popup if granted) */
  isAlertEnabled: boolean;
  /** True when native OS-level Desktop/Mobile notification permission is granted and active */
  isDesktopActive: boolean;
  requestingPermission: boolean;
  requestDesktopPermission: () => Promise<boolean>;
  recheckPermission: () => Promise<NotificationCapabilityStatus>;
  toggleDesktopEnabled: () => Promise<void>;
  updatePref: <K extends keyof NotificationPreferences>(
    key: K,
    value: NotificationPreferences[K]
  ) => void;
  sendTestNotification: () => Promise<void>;
  sendDelayedBackgroundTest: (delaySeconds?: number) => Promise<boolean>;
  markNotificationRead: (notifId: string) => Promise<void>;
  markAllRead: () => Promise<void>;
  deleteNotification: (notifId: string) => Promise<void>;
  sendUserNotification: (input: SendUserNotificationInput) => Promise<void>;
  notifyNewPostPush: (input: NewPostPushInput) => Promise<void>;
  broadcastAnnouncement: (input: BroadcastAnnouncementInput) => Promise<boolean>;
}

const LAST_SEEN_ANN_KEY = 'kodraewjob_last_seen_ann_ts_v1';

function getMillis(ts?: { toMillis?: () => number; seconds?: number } | null): number {
  if (!ts) return 0;
  if (typeof ts.toMillis === 'function') return ts.toMillis();
  if (typeof ts.seconds === 'number') return ts.seconds * 1000;
  return 0;
}

function sanitizeSafeUrl(url?: string): string {
  const trimmed = (url || '/forum').trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) {
    return '/forum';
  }
  return trimmed.slice(0, 300);
}

const NotificationContext = createContext<NotificationContextValue | null>(null);

export function NotificationProvider({ children }: { children: React.ReactNode }) {
  const { firebaseUser, dbUser, isAdmin, adminToken, getIdToken, navigate, showToast } = useApp();

  const [capability, setCapability] = useState<NotificationCapabilityStatus>(() =>
    getNotificationCapability()
  );
  const [inIframe] = useState<boolean>(() => isRunningInIframe());
  const [pushSupported] = useState<boolean>(() => isWebPushSupported());
  const [backgroundPushActive, setBackgroundPushActive] = useState(false);
  const [syncingPush, setSyncingPush] = useState(false);
  const [prefs, setPrefs] = useState<NotificationPreferences>(() => loadNotificationPrefs());
  const [requestingPermission, setRequestingPermission] = useState(false);

  const vapidPublicKeyRef = useRef<string | null>(null);
  const pushEndpointRef = useRef<string | null>(null);
  const getIdTokenRef = useRef(getIdToken);
  getIdTokenRef.current = getIdToken;

  const [notifications, setNotifications] = useState<UserNotificationItem[]>([]);
  const [announcements, setAnnouncements] = useState<SiteAnnouncementItem[]>([]);
  const [lastSeenAnnouncementTs, setLastSeenAnnouncementTs] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem(LAST_SEEN_ANN_KEY) || '0');
      return Number.isFinite(saved) && saved > 0 ? saved : 0;
    } catch {
      return 0;
    }
  });

  const prefsRef = useRef(prefs);
  prefsRef.current = prefs;

  const capabilityRef = useRef(capability);
  capabilityRef.current = capability;

  const navigateRef = useRef(navigate);
  navigateRef.current = navigate;

  const showToastRef = useRef(showToast);
  showToastRef.current = showToast;

  const seenNotifIdsRef = useRef<Set<string>>(new Set());
  const notifInitializedRef = useRef(false);

  const seenAnnIdsRef = useRef<Set<string>>(new Set());
  const annInitializedRef = useRef(false);

  const seenPostIdsRef = useRef<Set<string>>(new Set());
  const postInitializedRef = useRef(false);

  const baseTitleRef = useRef<string>(
    typeof document !== 'undefined'
      ? document.title.replace(/^\(\d+\+?\)\s+/, '')
      : 'กดแล้วจบ | Kodraewjob Digital Marketplace'
  );

  const currentUid = firebaseUser?.uid || null;
  const currentName =
    dbUser?.name ||
    firebaseUser?.displayName ||
    firebaseUser?.email?.split('@')[0] ||
    'สมาชิก กดแล้วจบ';
  const currentAvatar = dbUser?.avatar || firebaseUser?.photoURL || undefined;

  const isAlertEnabled = prefs.enabled;
  const isDesktopActive = prefs.enabled && capability === 'granted';

  // Persist prefs
  useEffect(() => {
    saveNotificationPrefs(prefs);
  }, [prefs]);

  const fetchVapidPublicKey = useCallback(async (): Promise<string | null> => {
    if (vapidPublicKeyRef.current) return vapidPublicKeyRef.current;
    try {
      const res = await fetch(resolveApiUrl('/api/push/vapid-public-key'));
      if (!res.ok) return null;
      const data = (await res.json()) as { publicKey?: string };
      if (typeof data.publicKey === 'string' && data.publicKey.length >= 32) {
        vapidPublicKeyRef.current = data.publicKey;
        return data.publicKey;
      }
      return null;
    } catch {
      return null;
    }
  }, []);

  const syncBackgroundPushSubscription = useCallback(
    async (forceSubscribe = false): Promise<string | null> => {
      if (!pushSupported) {
        setBackgroundPushActive(false);
        return null;
      }
      const cap = getNotificationCapability();
      if (cap !== 'granted') {
        setBackgroundPushActive(false);
        return null;
      }
      if (!forceSubscribe && !prefsRef.current.enabled) {
        return null;
      }

      setSyncingPush(true);
      try {
        let sub = await getExistingWebPushSubscription();
        if (!sub) {
          const publicKey = await fetchVapidPublicKey();
          if (!publicKey) return null;
          sub = await subscribeToBrowserWebPush(publicKey);
        }
        if (!sub) {
          setBackgroundPushActive(false);
          return null;
        }

        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        const idToken = await getIdTokenRef.current().catch(() => null);
        if (idToken) {
          headers.Authorization = `Bearer ${idToken}`;
        }

        const activePrefs = prefsRef.current;
        const res = await fetch(resolveApiUrl('/api/push/subscribe'), {
          method: 'POST',
          headers,
          body: JSON.stringify({
            subscription: sub,
            prefs: {
              directMessages: activePrefs.directMessages,
              mentions: activePrefs.mentions,
              commentsAndReactions: activePrefs.commentsAndReactions,
              newPosts: activePrefs.newPosts,
              siteUpdates: activePrefs.siteUpdates,
            },
          }),
        });

        if (res.ok) {
          pushEndpointRef.current = sub.endpoint;
          setBackgroundPushActive(true);
          return sub.endpoint;
        }
        return null;
      } catch (err) {
        console.warn('Background push sync error:', err);
        return null;
      } finally {
        setSyncingPush(false);
      }
    },
    [pushSupported, fetchVapidPublicKey]
  );

  // Automatically keep server-side VAPID subscription synced when granted, signed in, or preferences change
  useEffect(() => {
    if (capability === 'granted' && prefs.enabled) {
      void syncBackgroundPushSubscription(false);
    } else if (capability !== 'granted') {
      setBackgroundPushActive(false);
    }
  }, [
    capability,
    prefs.enabled,
    prefs.directMessages,
    prefs.mentions,
    prefs.commentsAndReactions,
    prefs.newPosts,
    prefs.siteUpdates,
    currentUid,
    syncBackgroundPushSubscription,
  ]);

  // Register notification service worker when already granted & sync capability live
  useEffect(() => {
    const syncCap = () => {
      const next = getNotificationCapability();
      setCapability((prev) => {
        if (prev !== 'granted' && next === 'granted') {
          ensureNotificationServiceWorker().catch(() => {});
          setPrefs((p) => ({ ...p, enabled: true }));
        }
        return next;
      });
      if (next === 'granted') {
        ensureNotificationServiceWorker().catch(() => {});
      }
    };
    syncCap();
    const unsubPerm = subscribeNotificationPermissionChanges(syncCap);
    window.addEventListener('focus', syncCap);
    document.addEventListener('visibilitychange', syncCap);
    return () => {
      unsubPerm();
      window.removeEventListener('focus', syncCap);
      document.removeEventListener('visibilitychange', syncCap);
    };
  }, []);

  // Handle notification click messages sent back from /sw-notify.js
  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
    const handleSwMessage = (event: MessageEvent) => {
      const data = event.data as { type?: string; url?: string } | null;
      if (data && data.type === 'KODRAEWJOB_NOTIFICATION_CLICK' && typeof data.url === 'string') {
        navigateRef.current(sanitizeSafeUrl(data.url));
      }
    };
    navigator.serviceWorker.addEventListener('message', handleSwMessage);
    return () => {
      navigator.serviceWorker.removeEventListener('message', handleSwMessage);
    };
  }, []);

  // Unified alert dispatcher (OS desktop/mobile notification + optional chime + in-app toast)
  const triggerLiveAlert = useCallback(
    async (opts: {
      title: string;
      body: string;
      url: string;
      tag: string;
      icon?: string;
    }) => {
      const activePrefs = prefsRef.current;
      if (!activePrefs.enabled) return;

      const safeUrl = sanitizeSafeUrl(opts.url);
      const isTabHidden =
        typeof document !== 'undefined' && document.visibilityState === 'hidden';

      if (activePrefs.sound) {
        playNotificationChime();
      }

      // Show native Desktop / Mobile OS notification when granted
      if (
        capabilityRef.current === 'granted' &&
        (isTabHidden || activePrefs.notifyEvenWhenActive)
      ) {
        await showOsNotification({
          title: opts.title,
          body: opts.body,
          url: safeUrl,
          tag: opts.tag,
          icon: opts.icon || BRAND_NOTIFY_ICON,
          onClick: (clickedUrl) => navigateRef.current(clickedUrl),
        });
      }

      // Always show clickable in-app live banner while tab is open (works in every browser & iframe!)
      if (!isTabHidden) {
        showToastRef.current({
          type: 'info',
          title: opts.title,
          description: opts.body,
          actionUrl: safeUrl,
          actionLabel: 'เปิดดูทันที →',
        });
      }
    },
    []
  );

  // 1) Subscribe to private per-user /notifications (bounded, single-field equality — zero composite index needed)
  useEffect(() => {
    seenNotifIdsRef.current.clear();
    notifInitializedRef.current = false;

    if (!currentUid) {
      setNotifications([]);
      return;
    }

    const q = query(
      collection(db, 'notifications'),
      where('recipientId', '==', currentUid),
      limit(40)
    );

    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: UserNotificationItem[] = snap.docs
          .map((d) => ({
            id: d.id,
            ...(d.data() as Omit<UserNotificationItem, 'id'>),
          }))
          .sort((a, b) => getMillis(b.createdAt) - getMillis(a.createdAt));

        if (!notifInitializedRef.current) {
          list.forEach((n) => seenNotifIdsRef.current.add(n.id));
          notifInitializedRef.current = true;
        } else {
          const activePrefs = prefsRef.current;
          for (const item of list) {
            if (seenNotifIdsRef.current.has(item.id)) continue;
            seenNotifIdsRef.current.add(item.id);
            if (item.isRead) continue;

            const shouldNotify =
              (item.type === 'mention' && activePrefs.mentions) ||
              (item.type === 'dm' && activePrefs.directMessages) ||
              ((item.type === 'comment' || item.type === 'reaction') &&
                activePrefs.commentsAndReactions) ||
              (item.type === 'update' && activePrefs.siteUpdates);

            if (shouldNotify) {
              triggerLiveAlert({
                title: item.title,
                body: item.body,
                url: item.targetUrl,
                tag: `notif-${item.id}`,
                icon: item.senderAvatar || BRAND_NOTIFY_ICON,
              });
            }
          }
        }

        setNotifications(list);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'notifications');
        } catch {
          // Structured error logged safely
        }
      }
    );

    return () => unsub();
  }, [currentUid, triggerLiveAlert]);

  // 2) Subscribe to public site-wide /announcements (single-field orderBy, limit 10)
  useEffect(() => {
    seenAnnIdsRef.current.clear();
    annInitializedRef.current = false;

    const q = query(
      collection(db, 'announcements'),
      orderBy('createdAt', 'desc'),
      limit(10)
    );

    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: SiteAnnouncementItem[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<SiteAnnouncementItem, 'id'>),
        }));

        if (!annInitializedRef.current) {
          list.forEach((a) => seenAnnIdsRef.current.add(a.id));
          annInitializedRef.current = true;
        } else if (prefsRef.current.siteUpdates) {
          for (const ann of list) {
            if (seenAnnIdsRef.current.has(ann.id)) continue;
            seenAnnIdsRef.current.add(ann.id);
            if (currentUid && ann.authorId === currentUid) continue;

            triggerLiveAlert({
              title: `อัปเดตใหม่: ${ann.title}`,
              body: ann.body,
              url: ann.targetUrl || '/',
              tag: `ann-${ann.id}`,
            });
          }
        }

        setAnnouncements(list);
      },
      (err) => {
        console.warn('Announcements listener error:', err);
      }
    );

    return () => unsub();
  }, [currentUid, triggerLiveAlert]);

  // 3) Lightweight live listener for new community posts (only when user enables newPosts alert)
  useEffect(() => {
    seenPostIdsRef.current.clear();
    postInitializedRef.current = false;

    if (!prefs.enabled || !prefs.newPosts) {
      return;
    }

    const q = query(collection(db, 'posts'), orderBy('createdAt', 'desc'), limit(5));

    const unsub = onSnapshot(
      q,
      (snap) => {
        if (!postInitializedRef.current) {
          snap.docs.forEach((d) => seenPostIdsRef.current.add(d.id));
          postInitializedRef.current = true;
          return;
        }

        snap.docChanges().forEach((change) => {
          if (change.type !== 'added') return;
          const id = change.doc.id;
          if (seenPostIdsRef.current.has(id)) return;
          seenPostIdsRef.current.add(id);

          const data = change.doc.data() as {
            authorId?: string;
            authorName?: string;
            authorAvatar?: string;
            content?: string;
            contextName?: string;
          };

          if (currentUid && data.authorId === currentUid) return;

          // If current user's name is explicitly @mentioned, the private /notifications record will alert them
          const textLower = (data.content || '').toLowerCase();
          const selfNameLower = (currentName || '').trim().toLowerCase();
          if (currentUid && selfNameLower.length >= 2 && textLower.includes(`@${selfNameLower}`)) {
            return;
          }

          const preview = (data.content || '').trim() || 'แชร์รูปภาพหรือข้อความเสียงใหม่';
          const scopeLabel = data.contextName ? `ใน ${data.contextName}` : 'ในฟอรั่มชุมชน';

          triggerLiveAlert({
            title: `${data.authorName || 'สมาชิก'} โพสต์ใหม่${scopeLabel}`,
            body: preview.slice(0, 140),
            url: `/forum?post=${id}`,
            tag: `post-${id}`,
            icon: data.authorAvatar || BRAND_NOTIFY_ICON,
          });
        });
      },
      (err) => {
        console.warn('New posts alert listener error:', err);
      }
    );

    return () => unsub();
  }, [prefs.enabled, prefs.newPosts, currentUid, currentName, triggerLiveAlert]);

  // Unread count (private unread + unseen announcements)
  const unreadCount = useMemo(() => {
    const unreadPersonal = notifications.filter((n) => !n.isRead).length;
    const unreadAnn = announcements.filter(
      (a) => getMillis(a.createdAt) > lastSeenAnnouncementTs
    ).length;
    return unreadPersonal + unreadAnn;
  }, [notifications, announcements, lastSeenAnnouncementTs]);

  // Update browser tab title & OS app icon badge
  useEffect(() => {
    if (typeof document !== 'undefined') {
      const base = baseTitleRef.current;
      document.title = unreadCount > 0 ? `(${unreadCount > 99 ? '99+' : unreadCount}) ${base}` : base;
    }
    updateAppBadgeCount(unreadCount);
  }, [unreadCount]);

  const recheckPermission = useCallback(async (): Promise<NotificationCapabilityStatus> => {
    const next = getNotificationCapability();
    setCapability(next);
    if (next === 'granted') {
      await ensureNotificationServiceWorker();
      setPrefs((prev) => ({ ...prev, enabled: true }));
      const endpoint = await syncBackgroundPushSubscription(true);
      if (prefsRef.current.sound) {
        playNotificationChime();
      }
      await showOsNotification({
        title: 'เชื่อมต่อแจ้งเตือนบนหน้าจอสำเร็จ!',
        body: endpoint
          ? 'เปิดแจ้งเตือนเบื้องหลังแล้ว — เด้งขึ้นหน้าจอคอม/มือถือได้แม้ปิดลิงก์เว็บ'
          : 'ตอนนี้เว็บสามารถเด้งเตือนบนหน้าจอคอมพิวเตอร์และมือถือได้แล้วครับ',
        url: '/forum',
        tag: 'kodraewjob-rechecked',
        onClick: (u) => navigateRef.current(u),
      });
      showToast({
        type: 'success',
        title: endpoint
          ? 'เปิดแจ้งเตือนเบื้องหลังสำเร็จแล้ว!'
          : 'เปิดแจ้งเตือนระดับระบบ (OS) สำเร็จแล้ว!',
        description: endpoint
          ? 'แจ้งเตือนจะเด้งบนหน้าจอคอมและมือถือได้แม้ปิดหน้าเว็บหรือแท็บแล้ว'
          : 'แจ้งเตือนจะเด้งบนหน้าจอคอมและมือถือทันทีเมื่อมีอัปเดตใหม่',
      });
    } else if (next === 'iframe-blocked') {
      setPrefs((prev) => ({ ...prev, enabled: true }));
      showToast({
        type: 'info',
        title: 'เปิดแจ้งเตือนบนหน้าเว็บแล้ว',
        description: 'หากต้องการให้เด้งเตือนนอกเบราว์เซอร์ (แม้ปิดเว็บ) ให้กด "เปิดในแท็บเต็มหน้าจอ" ในเมนูตั้งค่ากระดิ่ง',
      });
    } else if (next === 'denied') {
      setPrefs((prev) => ({ ...prev, enabled: true }));
      showToast({
        type: 'info',
        title: 'เบราว์เซอร์ยังไม่อนุญาตแจ้งเตือนระดับระบบ',
        description: 'ลองเปลี่ยนสิทธิ์เป็น "อนุญาต" ที่ไอคอนข้างแถบ URL แล้วกดรีเฟรชหน้า (แจ้งเตือนในเว็บยังเปิดทำงานปกติ)',
      });
    }
    return next;
  }, [showToast, syncBackgroundPushSubscription]);

  const requestDesktopPermission = useCallback(async (): Promise<boolean> => {
    const currentCap = getNotificationCapability();
    setCapability(currentCap);

    // Always enable live in-app banner + sound so the user immediately gets screen alerts
    setPrefs((prev) => ({ ...prev, enabled: true }));

    if (currentCap === 'iframe-blocked') {
      if (prefsRef.current.sound) playNotificationChime();
      showToast({
        type: 'success',
        title: 'เปิดแจ้งเตือนบนหน้าเว็บ + เสียงเตือนแล้ว',
        description:
          'หน้าต่างพรีวิวจำกัดแจ้งเตือนระดับ OS · แตะกระดิ่งแล้วกด "เปิดในแท็บเต็มหน้าจอ" เพื่อรับแจ้งเตือนนอกเบราว์เซอร์',
      });
      return false;
    }

    if (currentCap === 'ios-needs-install') {
      if (prefsRef.current.sound) playNotificationChime();
      showToast({
        type: 'success',
        title: 'เปิดแจ้งเตือนในเว็บแล้ว (iPhone / iPad)',
        description:
          'หากต้องการให้เด้งเตือนนอกแอป กดปุ่มแชร์ → "เพิ่มไปยังหน้าจอโฮม" แล้วเปิดจากหน้าจอโฮม',
      });
      return false;
    }

    if (currentCap === 'unsupported') {
      if (prefsRef.current.sound) playNotificationChime();
      showToast({
        type: 'success',
        title: 'เปิดแจ้งเตือนแบบป๊อปอัปในหน้าเว็บแล้ว',
        description: 'เบราว์เซอร์นี้ไม่รองรับแจ้งเตือนนอกจอ แต่ระบบจะเด้งเตือนพร้อมเสียงในหน้าเว็บให้ทันที',
      });
      return false;
    }

    if (currentCap === 'denied') {
      if (prefsRef.current.sound) playNotificationChime();
      showToast({
        type: 'info',
        title: 'เปิดแจ้งเตือนในหน้าเว็บ + เสียงเตือนให้แล้ว',
        description:
          'หากต้องการเด้งเตือนนอกเบราว์เซอร์ด้วย ให้กดไอคอนตั้งค่าข้างแถบ URL → เปิด "การแจ้งเตือน" เป็น "อนุญาต"',
      });
      return false;
    }

    if (currentCap === 'granted') {
      await ensureNotificationServiceWorker();
      const endpoint = await syncBackgroundPushSubscription(true);
      if (prefsRef.current.sound) playNotificationChime();
      showToast({
        type: 'success',
        title: endpoint
          ? 'เปิดแจ้งเตือนเบื้องหลังเรียบร้อยแล้ว'
          : 'เปิดแจ้งเตือนบนหน้าจอเรียบร้อยแล้ว',
        description: endpoint
          ? 'รับแจ้งเตือนบนหน้าจอคอมและมือถือได้แม้ปิดหน้าเว็บแล้ว'
          : undefined,
      });
      return true;
    }

    setRequestingPermission(true);
    try {
      const result = await Notification.requestPermission();
      const updatedCap = getNotificationCapability();
      setCapability(updatedCap);

      if (result === 'granted') {
        await ensureNotificationServiceWorker();
        setPrefs((prev) => ({ ...prev, enabled: true }));
        const endpoint = await syncBackgroundPushSubscription(true);
        if (prefsRef.current.sound) {
          playNotificationChime();
        }
        await showOsNotification({
          title: 'เปิดแจ้งเตือน กดแล้วจบ สำเร็จแล้ว!',
          body: endpoint
            ? 'พร้อมเด้งเตือนบนหน้าจอคอม/มือถือทั้งตอนเปิดและปิดหน้าเว็บครับ'
            : 'คุณจะได้รับการแจ้งเตือนบนหน้าจอทันทีเมื่อมีแชท การพูดถึง (@แท็ก) หรืออัปเดตใหม่',
          url: '/forum',
          tag: 'kodraewjob-welcome',
          onClick: (u) => navigateRef.current(u),
        });
        showToast({
          type: 'success',
          title: endpoint
            ? 'เปิดแจ้งเตือนเบื้องหลังสำเร็จแล้ว'
            : 'เปิดแจ้งเตือนบนหน้าจอสำเร็จแล้ว',
          description: endpoint
            ? 'เด้งเตือนบนคอมและมือถือได้แม้ปิดแท็บ/ลิงก์เว็บ'
            : 'รองรับทั้งคอมพิวเตอร์และมือถือ',
        });
        return true;
      }

      // Keep in-app alerts ON even if OS prompt was dismissed/blocked
      setPrefs((prev) => ({ ...prev, enabled: true }));
      showToast({
        type: 'info',
        title: 'เปิดแจ้งเตือนในหน้าเว็บให้แล้ว',
        description: inIframe
          ? 'เปิดเว็บในแท็บเต็มหน้าจอครั้งเดียวเพื่ออนุญาตแจ้งเตือนนอกเว็บ (แม้ปิดแท็บ)'
          : 'คุณสามารถอนุญาตแจ้งเตือนระดับระบบเพิ่มเติมได้ทุกเมื่อในเมนูตั้งค่าข้างแถบ URL',
      });
      return false;
    } catch {
      setPrefs((prev) => ({ ...prev, enabled: true }));
      showToast({
        type: 'info',
        title: 'เปิดแจ้งเตือนในหน้าเว็บให้แล้ว',
        description: 'เปิดเว็บในแท็บเต็มหน้าจอหากต้องการรับแจ้งเตือนระดับระบบ (OS)',
      });
      return false;
    } finally {
      setRequestingPermission(false);
    }
  }, [inIframe, showToast, syncBackgroundPushSubscription]);

  const toggleDesktopEnabled = useCallback(async () => {
    if (prefsRef.current.enabled) {
      setPrefs((prev) => ({ ...prev, enabled: false }));
      const removedEndpoint =
        (await unsubscribeFromBrowserWebPush()) || pushEndpointRef.current;
      pushEndpointRef.current = null;
      setBackgroundPushActive(false);
      if (removedEndpoint) {
        void fetch(resolveApiUrl('/api/push/unsubscribe'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ endpoint: removedEndpoint }),
        }).catch(() => {});
      }
      showToast({ type: 'info', title: 'ปิดการแจ้งเตือน (รวมเบื้องหลัง) แล้ว' });
      return;
    }
    await requestDesktopPermission();
  }, [requestDesktopPermission, showToast]);

  const updatePref = useCallback(
    <K extends keyof NotificationPreferences>(key: K, value: NotificationPreferences[K]) => {
      setPrefs((prev) => ({ ...prev, [key]: value }));
    },
    []
  );

  const sendTestNotification = useCallback(async () => {
    if (prefsRef.current.sound) {
      playNotificationChime();
    }

    const cap = getNotificationCapability();
    setCapability(cap);

    if (cap === 'granted') {
      // Prefer real server-initiated background Web Push when subscribed
      const endpoint = pushEndpointRef.current || (await syncBackgroundPushSubscription(true));
      if (endpoint) {
        try {
          const res = await fetch(resolveApiUrl('/api/push/test'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ endpoint, delaySeconds: 0 }),
          });
          if (res.ok) {
            const data = (await res.json()) as { ok?: boolean };
            if (data.ok) {
              showToast({
                type: 'success',
                title: 'ส่งแจ้งเตือนทดสอบผ่านระบบเบื้องหลังแล้ว',
                description: 'แจ้งเตือนจะเด้งบนหน้าจอคอม/มือถือทั้งตอนเปิดและปิดเว็บครับ',
                actionUrl: '/forum',
                actionLabel: 'ไปที่ฟอรั่ม →',
              });
              return;
            }
          }
        } catch {
          // Fall back gracefully to local Service Worker / OS Notification
        }
      }

      const sent = await showOsNotification({
        title: 'ทดสอบแจ้งเตือน กดแล้วจบ',
        body: 'ระบบแจ้งเตือนบนหน้าจอทำงานปกติ! หากมีข้อความใหม่หรือ @แท็ก จะเด้งเตือนทันที',
        url: '/forum',
        tag: `kodraewjob-test-${Date.now()}`,
        onClick: (u) => navigateRef.current(u),
      });
      if (sent) {
        showToast({
          type: 'success',
          title: 'ส่งการแจ้งเตือนทดสอบบนหน้าจอแล้ว',
          description: 'แจ้งเตือนเด้งขึ้นทั้งบนระบบ (OS) และในหน้าเว็บพร้อมใช้งานครับ',
          actionUrl: '/forum',
          actionLabel: 'ไปที่ฟอรั่ม →',
        });
        return;
      }
    }

    if (cap === 'default') {
      const granted = await requestDesktopPermission();
      if (granted) return;
    }

    // Smooth clickable in-app live alert preview
    setPrefs((prev) => ({ ...prev, enabled: true }));
    showToast({
      type: 'info',
      title: 'ตัวอย่างแจ้งเตือนสด · กดแล้วจบ',
      description:
        cap === 'iframe-blocked'
          ? 'แจ้งเตือนในเว็บ + เสียงทำงานปกติ! (เปิดแท็บเต็มหน้าจอเพื่ออนุญาตแจ้งเตือนแม้ปิดเว็บ)'
          : cap === 'ios-needs-install'
            ? 'แจ้งเตือนในเว็บทำงานปกติ! (เพิ่มลงหน้าจอโฮมบน iPhone/iPad เพื่อรับแจ้งเตือนนอกแอป)'
            : 'แจ้งเตือนในเว็บ + เสียงทำงานปกติ! แตะที่นี่เพื่อทดลองเปิดหน้าฟอรั่ม',
      actionUrl: '/forum',
      actionLabel: 'ทดลองเปิดฟอรั่ม →',
    });
  }, [requestDesktopPermission, showToast, syncBackgroundPushSubscription]);

  const sendDelayedBackgroundTest = useCallback(
    async (delaySeconds = 5): Promise<boolean> => {
      const clamped = Math.max(1, Math.min(10, Math.floor(delaySeconds)));
      let cap = getNotificationCapability();
      if (cap === 'default') {
        const granted = await requestDesktopPermission();
        if (!granted) return false;
        cap = getNotificationCapability();
      }
      if (cap !== 'granted') {
        showToast({
          type: 'info',
          title: 'ต้องอนุญาตแจ้งเตือนในแท็บเต็มหน้าจอก่อน',
          description: 'กดเปิดในแท็บเต็มหน้าจอแล้วอนุญาต 1 ครั้ง เพื่อรับแจ้งเตือนตอนปิดเว็บ',
        });
        return false;
      }

      const endpoint = (await syncBackgroundPushSubscription(true)) || pushEndpointRef.current;
      if (!endpoint) {
        showToast({
          type: 'error',
          title: 'ยังไม่สามารถเชื่อมต่อระบบ Push เบื้องหลังได้',
          description: 'กรุณาลองรีเฟรชหน้าเว็บในแท็บเต็มหน้าจอแล้วลองอีกครั้ง',
        });
        return false;
      }

      try {
        const res = await fetch(resolveApiUrl('/api/push/test'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ endpoint, delaySeconds: clamped }),
        });
        if (!res.ok) {
          showToast({
            type: 'error',
            title: 'ตั้งเวลาส่งแจ้งเตือนทดสอบไม่สำเร็จ',
            description: 'กรุณารอสักครู่แล้วลองใหม่อีกครั้ง',
          });
          return false;
        }
        showToast({
          type: 'success',
          title: `จะส่งแจ้งเตือนใน ${clamped} วินาที!`,
          description: 'ลองพับหน้าจอหรือปิดแท็บเว็บนี้ตอนนี้ได้เลย เพื่อดูการเด้งเตือนแบบปิดเว็บ',
        });
        return true;
      } catch {
        showToast({ type: 'error', title: 'เชื่อมต่อเซิร์ฟเวอร์แจ้งเตือนไม่สำเร็จ' });
        return false;
      }
    },
    [requestDesktopPermission, showToast, syncBackgroundPushSubscription]
  );

  const markNotificationRead = useCallback(
    async (notifId: string) => {
      if (!currentUid) return;
      try {
        await updateDoc(doc(db, 'notifications', notifId), { isRead: true });
      } catch (err) {
        console.warn('Mark read error:', err);
      }
    },
    [currentUid]
  );

  const markAllRead = useCallback(async () => {
    const now = Date.now();
    setLastSeenAnnouncementTs(now);
    try {
      localStorage.setItem(LAST_SEEN_ANN_KEY, String(now));
    } catch {
      // Ignore storage error
    }

    if (!currentUid) return;
    const unread = notifications.filter((n) => !n.isRead);
    if (unread.length === 0) return;

    await Promise.allSettled(
      unread.map((n) => updateDoc(doc(db, 'notifications', n.id), { isRead: true }))
    );
  }, [currentUid, notifications]);

  const deleteNotification = useCallback(
    async (notifId: string) => {
      if (!currentUid) return;
      try {
        await deleteDoc(doc(db, 'notifications', notifId));
      } catch (err) {
        console.warn('Delete notification error:', err);
      }
    },
    [currentUid]
  );

  const sendUserNotification = useCallback(
    async (input: SendUserNotificationInput) => {
      if (!currentUid || !firebaseUser?.emailVerified) return;
      const recipientId = (input.recipientId || '').trim();
      if (!recipientId || recipientId === currentUid) return;

      const safeSenderName = ((currentName || '').trim() || 'สมาชิก กดแล้วจบ').slice(0, 120);
      const safeTitle = ((input.title || '').trim() || 'มีการแจ้งเตือนใหม่').slice(0, 160);
      const safeBody = ((input.body || '').trim() || 'แตะเพื่อดูรายละเอียด').slice(0, 500);
      const safeUrl = sanitizeSafeUrl(input.targetUrl);

      try {
        const docRef = await addDoc(collection(db, 'notifications'), {
          recipientId: recipientId.slice(0, 128),
          senderId: currentUid.slice(0, 128),
          senderName: safeSenderName,
          ...(currentAvatar ? { senderAvatar: currentAvatar.slice(0, 512) } : {}),
          type: input.type,
          title: safeTitle,
          body: safeBody,
          targetUrl: safeUrl,
          isRead: false,
          createdAt: serverTimestamp(),
        });

        // Fire-and-forget real background Web Push (shared tag prevents OS duplicate when tab is open)
        void (async () => {
          const idToken = await getIdTokenRef.current().catch(() => null);
          if (!idToken) return;
          await fetch(resolveApiUrl('/api/push/notify'), {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${idToken}`,
            },
            body: JSON.stringify({
              mode: 'user',
              recipientUid: recipientId.slice(0, 128),
              type: input.type,
              title: safeTitle,
              body: safeBody,
              url: safeUrl,
              tag: `notif-${docRef.id}`,
            }),
          });
        })().catch(() => {});
      } catch (err) {
        // Non-blocking: never interrupt chat/posting if notification write fails
        console.warn('Notification dispatch error:', err);
      }
    },
    [currentUid, firebaseUser?.emailVerified, currentName, currentAvatar]
  );

  const notifyNewPostPush = useCallback(
    async (input: NewPostPushInput) => {
      if (!currentUid || !firebaseUser?.emailVerified) return;
      const postId = (input.postId || '').trim();
      if (!postId) return;

      const author = ((input.authorName || '').trim() || 'สมาชิก').slice(0, 80);
      const scopeLabel = input.contextName ? `ใน ${input.contextName.slice(0, 60)}` : 'ในฟอรั่มชุมชน';
      const preview = (input.content || '').trim() || 'แชร์รูปภาพหรือข้อความเสียงใหม่';

      try {
        const idToken = await getIdTokenRef.current().catch(() => null);
        if (!idToken) return;
        await fetch(resolveApiUrl('/api/push/notify'), {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({
            mode: 'new_post',
            title: `${author} โพสต์ใหม่${scopeLabel}`,
            body: preview.slice(0, 180),
            url: `/forum?post=${postId}`,
            tag: `post-${postId}`,
          }),
        });
      } catch {
        // Non-blocking background push
      }
    },
    [currentUid, firebaseUser?.emailVerified]
  );

  const broadcastAnnouncement = useCallback(
    async (input: BroadcastAnnouncementInput): Promise<boolean> => {
      if (!currentUid || !isAdmin || !firebaseUser?.emailVerified) {
        showToast({ type: 'error', title: 'เฉพาะแอดมินที่เข้าสู่ระบบ Google เท่านั้น' });
        return false;
      }
      const title = input.title.trim().slice(0, 160);
      const body = input.body.trim().slice(0, 500);
      if (title.length < 2 || body.length < 2) {
        showToast({ type: 'error', title: 'กรุณากรอกหัวข้อและรายละเอียดประกาศ' });
        return false;
      }
      const safeUrl = sanitizeSafeUrl(input.targetUrl || '/');
      const safeAuthor = ((currentName || '').trim() || 'Admin กดแล้วจบ').slice(0, 120);

      try {
        const annRef = await addDoc(collection(db, 'announcements'), {
          authorId: currentUid.slice(0, 128),
          authorName: safeAuthor,
          title,
          body,
          targetUrl: safeUrl,
          category: input.category || 'feature',
          createdAt: serverTimestamp(),
        });

        // Fire-and-forget background Web Push broadcast to all subscribed PCs/phones (even with tab closed)
        void (async () => {
          const bearer = (await getIdTokenRef.current().catch(() => null)) || adminToken;
          if (!bearer) return;
          await fetch(resolveApiUrl('/api/push/broadcast'), {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${bearer}`,
            },
            body: JSON.stringify({
              title,
              body,
              url: safeUrl,
              tag: `ann-${annRef.id}`,
            }),
          });
        })().catch(() => {});

        showToast({
          type: 'success',
          title: 'ส่งประกาศแจ้งเตือนทุกคนเรียบร้อยแล้ว',
          description: 'ส่งถึงสมาชิกที่เปิดแจ้งเตือนทั้งตอนเปิดและปิดหน้าเว็บแล้ว',
        });
        return true;
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.CREATE, 'announcements');
        } catch {
          // Structured error logged safely
        }
        showToast({ type: 'error', title: 'ส่งประกาศไม่สำเร็จ กรุณาลองใหม่' });
        return false;
      }
    },
    [currentUid, isAdmin, firebaseUser?.emailVerified, currentName, adminToken, showToast]
  );

  const value = useMemo<NotificationContextValue>(
    () => ({
      capability,
      inIframe,
      pushSupported,
      backgroundPushActive,
      syncingPush,
      prefs,
      notifications,
      announcements,
      lastSeenAnnouncementTs,
      unreadCount,
      isAlertEnabled,
      isDesktopActive,
      requestingPermission,
      requestDesktopPermission,
      recheckPermission,
      toggleDesktopEnabled,
      updatePref,
      sendTestNotification,
      sendDelayedBackgroundTest,
      markNotificationRead,
      markAllRead,
      deleteNotification,
      sendUserNotification,
      notifyNewPostPush,
      broadcastAnnouncement,
    }),
    [
      capability,
      inIframe,
      pushSupported,
      backgroundPushActive,
      syncingPush,
      prefs,
      notifications,
      announcements,
      lastSeenAnnouncementTs,
      unreadCount,
      isAlertEnabled,
      isDesktopActive,
      requestingPermission,
      requestDesktopPermission,
      recheckPermission,
      toggleDesktopEnabled,
      updatePref,
      sendTestNotification,
      sendDelayedBackgroundTest,
      markNotificationRead,
      markAllRead,
      deleteNotification,
      sendUserNotification,
      notifyNewPostPush,
      broadcastAnnouncement,
    ]
  );

  return (
    <NotificationContext.Provider value={value}>{children}</NotificationContext.Provider>
  );
}

export function useNotifications() {
  const ctx = useContext(NotificationContext);
  if (!ctx) {
    throw new Error('useNotifications must be used inside NotificationProvider');
  }
  return ctx;
}
