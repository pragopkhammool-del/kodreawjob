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
  getNotificationCapability,
  isRunningInIframe,
  loadNotificationPrefs,
  NotificationCapabilityStatus,
  NotificationPreferences,
  playNotificationChime,
  saveNotificationPrefs,
  showOsNotification,
  updateAppBadgeCount,
} from '../lib/browserNotifications';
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

interface NotificationContextValue {
  capability: NotificationCapabilityStatus;
  inIframe: boolean;
  prefs: NotificationPreferences;
  notifications: UserNotificationItem[];
  announcements: SiteAnnouncementItem[];
  lastSeenAnnouncementTs: number;
  unreadCount: number;
  isDesktopActive: boolean;
  requestingPermission: boolean;
  requestDesktopPermission: () => Promise<boolean>;
  toggleDesktopEnabled: () => Promise<void>;
  updatePref: <K extends keyof NotificationPreferences>(
    key: K,
    value: NotificationPreferences[K]
  ) => void;
  sendTestNotification: () => Promise<void>;
  markNotificationRead: (notifId: string) => Promise<void>;
  markAllRead: () => Promise<void>;
  deleteNotification: (notifId: string) => Promise<void>;
  sendUserNotification: (input: SendUserNotificationInput) => Promise<void>;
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
  const { firebaseUser, dbUser, isAdmin, navigate, showToast } = useApp();

  const [capability, setCapability] = useState<NotificationCapabilityStatus>(() =>
    getNotificationCapability()
  );
  const [inIframe] = useState<boolean>(() => isRunningInIframe());
  const [prefs, setPrefs] = useState<NotificationPreferences>(() => {
    const saved = loadNotificationPrefs();
    // Auto-align if browser permission was revoked externally
    const cap = getNotificationCapability();
    if (cap === 'denied' || cap === 'unsupported') {
      return { ...saved, enabled: false };
    }
    return saved;
  });
  const [requestingPermission, setRequestingPermission] = useState(false);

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

  const isDesktopActive = prefs.enabled && capability === 'granted';

  // Persist prefs
  useEffect(() => {
    saveNotificationPrefs(prefs);
  }, [prefs]);

  // Register notification service worker when already granted & sync capability on focus
  useEffect(() => {
    const syncCap = () => {
      const next = getNotificationCapability();
      setCapability(next);
      if (next === 'granted') {
        ensureNotificationServiceWorker().catch(() => {});
      }
    };
    syncCap();
    window.addEventListener('focus', syncCap);
    document.addEventListener('visibilitychange', syncCap);
    return () => {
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
      const safeUrl = sanitizeSafeUrl(opts.url);
      const isTabHidden =
        typeof document !== 'undefined' && document.visibilityState === 'hidden';

      if (activePrefs.sound) {
        playNotificationChime();
      }

      // Show native Desktop / Mobile OS notification when enabled & granted
      if (
        activePrefs.enabled &&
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

      // Always show in-app toast while tab is open so users see live updates inside iframe or without OS permission
      if (!isTabHidden) {
        showToastRef.current({
          type: 'info',
          title: opts.title,
          description: opts.body,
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

  const requestDesktopPermission = useCallback(async (): Promise<boolean> => {
    const currentCap = getNotificationCapability();
    setCapability(currentCap);

    if (currentCap === 'ios-needs-install') {
      showToast({
        type: 'info',
        title: 'วิธีเปิดแจ้งเตือนบน iPhone / iPad',
        description: 'กดปุ่มแชร์ (Share) → เลือก "เพิ่มไปยังหน้าจอโฮม" แล้วเปิดแอปจากหน้าจอโฮมเพื่ออนุญาตแจ้งเตือน',
      });
      return false;
    }

    if (currentCap === 'unsupported') {
      showToast({
        type: 'error',
        title: 'เบราว์เซอร์นี้ไม่รองรับการแจ้งเตือนบนหน้าจอ',
        description: 'ระบบจะยังแจ้งเตือนแบบป๊อปอัปในหน้าเว็บให้ตามปกติครับ',
      });
      return false;
    }

    if (currentCap === 'denied') {
      showToast({
        type: 'error',
        title: 'การแจ้งเตือนถูกปิดกั้นในเบราว์เซอร์',
        description: 'กรุณากดไอคอนรูปแม่กุญแจข้างแถบ URL แล้วเปลี่ยน "การแจ้งเตือน" เป็น "อนุญาต"',
      });
      return false;
    }

    if (currentCap === 'granted') {
      await ensureNotificationServiceWorker();
      setPrefs((prev) => ({ ...prev, enabled: true }));
      showToast({
        type: 'success',
        title: 'เปิดแจ้งเตือนบนหน้าจอเรียบร้อยแล้ว',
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
        if (prefsRef.current.sound) {
          playNotificationChime();
        }
        await showOsNotification({
          title: 'เปิดแจ้งเตือน กดแล้วจบ สำเร็จแล้ว!',
          body: 'คุณจะได้รับการแจ้งเตือนบนหน้าจอทันทีเมื่อมีแชท การพูดถึง (@แท็ก) หรืออัปเดตใหม่',
          url: '/forum',
          tag: 'kodraewjob-welcome',
          onClick: (u) => navigateRef.current(u),
        });
        showToast({
          type: 'success',
          title: 'เปิดแจ้งเตือนบนหน้าจอสำเร็จแล้ว',
          description: 'รองรับทั้งคอมพิวเตอร์และมือถือ',
        });
        return true;
      }

      if (result === 'denied') {
        setPrefs((prev) => ({ ...prev, enabled: false }));
        showToast({
          type: 'error',
          title: inIframe
            ? 'หน้าต่างพรีวิวไม่อนุญาตป๊อปอัปแจ้งเตือนของระบบ'
            : 'คุณปฏิเสธสิทธิ์การแจ้งเตือน',
          description: inIframe
            ? 'กรุณาเปิดเว็บไซต์ในแท็บเบราว์เซอร์เต็มหน้าจอเพื่อกดอนุญาตการแจ้งเตือน OS ครับ'
            : 'สามารถเปิดใหม่ได้จากปุ่มแม่กุญแจข้างแถบ URL ของเบราว์เซอร์',
        });
        return false;
      }

      return false;
    } catch {
      showToast({
        type: 'info',
        title: 'ไม่สามารถขอสิทธิ์แจ้งเตือนในหน้าต่างนี้ได้',
        description: 'แนะนำให้เปิดเว็บในแท็บใหม่เต็มหน้าจอ (ระบบยังแจ้งเตือนในเว็บให้ตามปกติ)',
      });
      return false;
    } finally {
      setRequestingPermission(false);
    }
  }, [inIframe, showToast]);

  const toggleDesktopEnabled = useCallback(async () => {
    if (prefsRef.current.enabled && capabilityRef.current === 'granted') {
      setPrefs((prev) => ({ ...prev, enabled: false }));
      showToast({ type: 'info', title: 'ปิดการแจ้งเตือนบนหน้าจอชั่วคราวแล้ว' });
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
          description: 'ตรวจสอบแถบแจ้งเตือนของคอมพิวเตอร์หรือมือถือได้เลยครับ',
        });
        return;
      }
    }

    if (cap === 'default') {
      const granted = await requestDesktopPermission();
      if (granted) return;
    }

    // Fallback in-app toast preview
    showToast({
      type: 'info',
      title: 'ตัวอย่างแจ้งเตือนในหน้าเว็บ (กดแล้วจบ)',
      description:
        cap === 'ios-needs-install'
          ? 'เพิ่มเว็บลงหน้าจอโฮมบน iPhone/iPad เพื่อรับแจ้งเตือนนอกเบราว์เซอร์'
          : inIframe
            ? 'เปิดเว็บในแท็บเบราว์เซอร์เต็มหน้าจอเพื่อรับการแจ้งเตือนระดับ OS'
            : 'อนุญาตสิทธิ์แจ้งเตือนในเบราว์เซอร์เพื่อให้เด้งเตือนบนหน้าจอ OS',
    });
  }, [inIframe, requestDesktopPermission, showToast]);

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
        await addDoc(collection(db, 'notifications'), {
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
      } catch (err) {
        // Non-blocking: never interrupt chat/posting if notification write fails
        console.warn('Notification dispatch error:', err);
      }
    },
    [currentUid, firebaseUser?.emailVerified, currentName, currentAvatar]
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
        await addDoc(collection(db, 'announcements'), {
          authorId: currentUid.slice(0, 128),
          authorName: safeAuthor,
          title,
          body,
          targetUrl: safeUrl,
          category: input.category || 'feature',
          createdAt: serverTimestamp(),
        });
        showToast({
          type: 'success',
          title: 'ส่งประกาศแจ้งเตือนทุกคนเรียบร้อยแล้ว',
          description: 'สมาชิกที่เปิดแจ้งเตือนจะได้รับป๊อปอัปบนหน้าจอทันที',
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
    [currentUid, isAdmin, firebaseUser?.emailVerified, currentName, showToast]
  );

  const value = useMemo<NotificationContextValue>(
    () => ({
      capability,
      inIframe,
      prefs,
      notifications,
      announcements,
      lastSeenAnnouncementTs,
      unreadCount,
      isDesktopActive,
      requestingPermission,
      requestDesktopPermission,
      toggleDesktopEnabled,
      updatePref,
      sendTestNotification,
      markNotificationRead,
      markAllRead,
      deleteNotification,
      sendUserNotification,
      broadcastAnnouncement,
    }),
    [
      capability,
      inIframe,
      prefs,
      notifications,
      announcements,
      lastSeenAnnouncementTs,
      unreadCount,
      isDesktopActive,
      requestingPermission,
      requestDesktopPermission,
      toggleDesktopEnabled,
      updatePref,
      sendTestNotification,
      markNotificationRead,
      markAllRead,
      deleteNotification,
      sendUserNotification,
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
