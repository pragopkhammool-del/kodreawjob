import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AtSign,
  Bell,
  BellOff,
  BellRing,
  Check,
  CheckCheck,
  Clock,
  Copy,
  ExternalLink,
  Heart,
  Megaphone,
  MessageCircle,
  MessageSquare,
  RefreshCw,
  Send,
  Settings,
  SlidersHorizontal,
  Smartphone,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  AnnouncementCategory,
  useNotifications,
  UserNotificationType,
} from '../context/NotificationContext';

export const OPEN_NOTIFY_SETTINGS_EVENT = 'kodraewjob:open-notify-settings';

export function openNotificationSettingsPanel() {
  window.dispatchEvent(new CustomEvent(OPEN_NOTIFY_SETTINGS_EVENT));
}

type PanelTab = 'inbox' | 'settings';

function formatRelativeThai(ts?: { toMillis?: () => number; seconds?: number } | null): string {
  const ms =
    typeof ts?.toMillis === 'function'
      ? ts.toMillis()
      : typeof ts?.seconds === 'number'
        ? ts.seconds * 1000
        : 0;
  if (!ms) return 'เมื่อสักครู่';
  const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 60) return 'เมื่อสักครู่';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} นาทีที่แล้ว`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} ชม. ที่แล้ว`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay} วันที่แล้ว`;
  return new Date(ms).toLocaleDateString('th-TH', { day: 'numeric', month: 'short' });
}

function getNotifIcon(type: UserNotificationType | 'announcement') {
  switch (type) {
    case 'mention':
      return <AtSign className="w-4 h-4 text-orange-600 dark:text-orange-400" />;
    case 'dm':
      return <MessageCircle className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />;
    case 'comment':
      return <MessageSquare className="w-4 h-4 text-sky-600 dark:text-sky-400" />;
    case 'reaction':
      return <Heart className="w-4 h-4 text-rose-500" />;
    case 'update':
    case 'announcement':
    default:
      return <Megaphone className="w-4 h-4 text-amber-600 dark:text-amber-400" />;
  }
}

export function NotificationBell() {
  const { firebaseUser, isAdmin, navigate, setAuthModalOpen } = useApp();
  const {
    capability,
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
    broadcastAnnouncement,
  } = useNotifications();

  const [open, setOpen] = useState(false);
  const [panelTab, setPanelTab] = useState<PanelTab>('inbox');
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [rechecking, setRechecking] = useState(false);
  const [schedulingDelayedTest, setSchedulingDelayedTest] = useState(false);
  const [composeOpen, setComposeOpen] = useState(false);
  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');
  const [annUrl, setAnnUrl] = useState('/forum');
  const [annCategory, setAnnCategory] = useState<AnnouncementCategory>('feature');
  const [sendingAnn, setSendingAnn] = useState(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const currentPageUrl =
    typeof window !== 'undefined' ? window.location.href : 'https://kodraewjob.app';

  // Allow other pages (e.g. ForumPage) to open the notification settings panel directly
  useEffect(() => {
    const handler = () => {
      setPanelTab('settings');
      setOpen(true);
    };
    window.addEventListener(OPEN_NOTIFY_SETTINGS_EVENT, handler);
    return () => window.removeEventListener(OPEN_NOTIFY_SETTINGS_EVENT, handler);
  }, []);

  // Close popover when clicking outside or pressing Escape
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  // Unified chronological feed of personal notifications + public announcements
  const feedItems = useMemo(() => {
    const personal = notifications.map((n) => ({
      kind: 'personal' as const,
      id: n.id,
      type: n.type,
      title: n.title,
      body: n.body,
      targetUrl: n.targetUrl,
      isRead: n.isRead,
      createdAt: n.createdAt,
      sortMs:
        typeof n.createdAt?.toMillis === 'function'
          ? n.createdAt.toMillis()
          : typeof n.createdAt?.seconds === 'number'
            ? n.createdAt.seconds * 1000
            : Date.now(),
      senderAvatar: n.senderAvatar,
      badgeLabel:
        n.type === 'mention'
          ? 'พูดถึงคุณ'
          : n.type === 'dm'
            ? 'แชทส่วนตัว'
            : n.type === 'comment'
              ? 'คอมเมนต์'
              : n.type === 'reaction'
                ? 'ถูกใจโพสต์'
                : 'อัปเดต',
    }));

    const siteUpdates = announcements.map((a) => {
      const ms =
        typeof a.createdAt?.toMillis === 'function'
          ? a.createdAt.toMillis()
          : typeof a.createdAt?.seconds === 'number'
            ? a.createdAt.seconds * 1000
            : 0;
      return {
        kind: 'announcement' as const,
        id: a.id,
        type: 'announcement' as const,
        title: a.title,
        body: a.body,
        targetUrl: a.targetUrl || '/',
        isRead: ms <= lastSeenAnnouncementTs,
        createdAt: a.createdAt,
        sortMs: ms,
        senderAvatar: undefined,
        badgeLabel:
          a.category === 'template'
            ? 'ไฟล์ใหม่'
            : a.category === 'article'
              ? 'บทความใหม่'
              : a.category === 'system'
                ? 'ประกาศระบบ'
                : 'อัปเดตใหม่',
      };
    });

    return [...personal, ...siteUpdates].sort((a, b) => b.sortMs - a.sortMs);
  }, [notifications, announcements, lastSeenAnnouncementTs]);

  const handleBroadcastSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sendingAnn) return;
    setSendingAnn(true);
    const ok = await broadcastAnnouncement({
      title: annTitle,
      body: annBody,
      targetUrl: annUrl.startsWith('/') ? annUrl : '/forum',
      category: annCategory,
    });
    setSendingAnn(false);
    if (ok) {
      setAnnTitle('');
      setAnnBody('');
      setAnnUrl('/forum');
      setComposeOpen(false);
    }
  };

  const toggleRows: {
    key: keyof typeof prefs;
    label: string;
    desc: string;
  }[] = [
    {
      key: 'directMessages',
      label: 'ข้อความแชทส่วนตัว (DM)',
      desc: 'เตือนทันทีเมื่อมีสมาชิกทักแชทหาคุณ',
    },
    {
      key: 'mentions',
      label: 'การพูดถึง (@แท็กชื่อคุณ)',
      desc: 'เตือนเมื่อมีคนพิมพ์ @ชื่อคุณ ในโพสต์หรือคอมเมนต์',
    },
    {
      key: 'commentsAndReactions',
      label: 'คอมเมนต์และถูกใจโพสต์',
      desc: 'เตือนเมื่อมีคนตอบกลับหรือกดความรู้สึกโพสต์ของคุณ',
    },
    {
      key: 'newPosts',
      label: 'โพสต์ใหม่ในฟอรั่มชุมชน',
      desc: 'เตือนเมื่อมีคำถามหรือแชร์ไฟล์ใหม่ในชุมชน',
    },
    {
      key: 'siteUpdates',
      label: 'ประกาศและอัปเดตใหม่จากเว็บ',
      desc: 'เตือนเมื่อมีเทมเพลต บทความ หรือฟีเจอร์ใหม่',
    },
    {
      key: 'notifyEvenWhenActive',
      label: 'เด้งเตือนบนหน้าจอแม้เปิดเว็บอยู่',
      desc: 'แสดงการแจ้งเตือนของคอม/มือถือแม้กำลังดูหน้านี้อยู่',
    },
  ];

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="ศูนย์การแจ้งเตือนและตั้งค่าแจ้งเตือนบนหน้าจอ"
        aria-expanded={open}
        title={
          backgroundPushActive && isDesktopActive
            ? 'แจ้งเตือนเบื้องหลังเปิดอยู่ (เด้งเตือนแม้ปิดหน้าเว็บ)'
            : isDesktopActive
              ? 'แจ้งเตือนบนหน้าจอ (OS + ในเว็บ) เปิดอยู่'
              : isAlertEnabled
                ? 'แจ้งเตือนบนหน้าเว็บเปิดอยู่ · แตะเพื่อตั้งค่า'
                : 'เปิดแจ้งเตือนบนหน้าจอ (คอม/มือถือ)'
        }
        className={`relative min-w-[38px] min-h-[38px] p-2 rounded-xl transition-colors flex items-center justify-center ${
          open
            ? 'bg-orange-100 dark:bg-orange-950/70 text-orange-600 dark:text-orange-400'
            : 'text-stone-600 dark:text-stone-300 hover:bg-orange-100 dark:hover:bg-orange-950/50'
        }`}
      >
        {isAlertEnabled ? (
          <BellRing className="w-4 h-4 sm:w-5 sm:h-5 text-orange-600 dark:text-orange-400" />
        ) : (
          <BellOff className="w-4 h-4 sm:w-5 sm:h-5 text-stone-400" />
        )}
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold tabular-nums flex items-center justify-center ring-2 ring-[#FFF7ED] dark:ring-[#14100E]">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <>
          {/* Mobile backdrop */}
          <button
            type="button"
            aria-label="ปิดหน้าต่างแจ้งเตือน"
            onClick={() => setOpen(false)}
            className="sm:hidden fixed inset-0 bg-black/45 backdrop-blur-xs z-40"
          />

          <div
            role="dialog"
            aria-label="การแจ้งเตือน"
            className="fixed sm:absolute left-3 right-3 top-16 sm:left-auto sm:right-0 sm:top-full sm:mt-2 sm:w-[390px] max-h-[80vh] flex flex-col rounded-2xl bg-white dark:bg-[#1F1815] border border-orange-200 dark:border-orange-900/50 shadow-2xl soft-card z-50 overflow-hidden"
          >
            {/* Header */}
            <div className="px-4 pt-3.5 pb-2.5 border-b border-orange-100 dark:border-orange-900/40 shrink-0 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <BellRing className="w-4 h-4 text-orange-500" />
                  <h2 className="font-display font-bold text-sm text-[#1E1B18] dark:text-orange-50">
                    การแจ้งเตือน
                  </h2>
                  {unreadCount > 0 && (
                    <span className="px-1.5 py-0.5 rounded-md bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-300 text-[10px] font-bold tabular-nums">
                      ใหม่ {unreadCount}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1">
                  {panelTab === 'inbox' && unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={markAllRead}
                      className="px-2 py-1 rounded-lg text-[11px] font-semibold text-orange-600 dark:text-orange-400 hover:bg-orange-50 dark:hover:bg-orange-950/40 inline-flex items-center gap-1"
                    >
                      <CheckCheck className="w-3.5 h-3.5" />
                      อ่านทั้งหมด
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    aria-label="ปิด"
                    className="p-1 rounded-lg text-stone-400 hover:text-stone-700 dark:hover:text-orange-100"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Tabs */}
              <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#FFF7ED] dark:bg-[#2A201B] border border-orange-100 dark:border-orange-900/40">
                <button
                  type="button"
                  onClick={() => setPanelTab('inbox')}
                  className={`py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    panelTab === 'inbox'
                      ? 'bg-white dark:bg-[#1F1815] text-orange-600 dark:text-orange-400 shadow-xs'
                      : 'text-stone-600 dark:text-stone-400 hover:text-[#1E1B18]'
                  }`}
                >
                  รายการแจ้งเตือน
                </button>
                <button
                  type="button"
                  onClick={() => setPanelTab('settings')}
                  className={`py-1.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors ${
                    panelTab === 'settings'
                      ? 'bg-white dark:bg-[#1F1815] text-orange-600 dark:text-orange-400 shadow-xs'
                      : 'text-stone-600 dark:text-stone-400 hover:text-[#1E1B18]'
                  }`}
                >
                  <Settings className="w-3.5 h-3.5" />
                  ตั้งค่าบนหน้าจอ
                </button>
              </div>
            </div>

            {/* Quick Enable Banner (shown in inbox when OS notification is not yet granted) */}
            {panelTab === 'inbox' && !isDesktopActive && (
              <div className="px-4 py-3 bg-orange-50/90 dark:bg-orange-950/30 border-b border-orange-100 dark:border-orange-900/40 flex items-center justify-between gap-3 shrink-0">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#1E1B18] dark:text-orange-50">
                    {capability === 'iframe-blocked'
                      ? 'แจ้งเตือนในเว็บเปิดอยู่'
                      : capability === 'denied'
                        ? 'แจ้งเตือนในเว็บเปิดอยู่'
                        : 'เปิดแจ้งเตือนบนหน้าจอคอม & มือถือ'}
                  </p>
                  <p className="text-[11px] text-stone-600 dark:text-stone-300 leading-snug">
                    {capability === 'iframe-blocked'
                      ? 'เปิดแท็บเต็มจอ 1 ครั้งเพื่ออนุญาต แล้วจะเด้งเตือนได้แม้ปิดลิงก์เว็บ'
                      : capability === 'denied'
                        ? 'แตะดูวิธีอนุญาตแจ้งเตือนนอกเบราว์เซอร์ (OS)'
                        : 'อนุญาตครั้งเดียว เด้งเตือนได้ทั้งตอนเปิดและปิดหน้าเว็บ'}
                  </p>
                </div>
                {capability === 'iframe-blocked' ? (
                  <a
                    href={currentPageUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3 py-1.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-[11px] font-bold inline-flex items-center gap-1 shrink-0"
                  >
                    <ExternalLink className="w-3 h-3" />
                    แท็บเต็มจอ
                  </a>
                ) : capability === 'denied' ? (
                  <button
                    type="button"
                    onClick={() => setPanelTab('settings')}
                    className="px-3 py-1.5 rounded-xl bg-white dark:bg-[#2A201B] border border-orange-300 dark:border-orange-800 text-orange-700 dark:text-orange-300 text-[11px] font-bold shrink-0"
                  >
                    ดูวิธีเปิด
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={requestingPermission}
                    onClick={requestDesktopPermission}
                    className="px-3 py-1.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-[11px] font-bold shrink-0 disabled:opacity-60"
                  >
                    {requestingPermission ? 'กำลังขอ...' : 'เปิดเลย'}
                  </button>
                )}
              </div>
            )}

            {/* Body */}
            <div className="flex-1 overflow-y-auto">
              {panelTab === 'inbox' ? (
                <div className="divide-y divide-orange-100/80 dark:divide-orange-900/30">
                  {/* Admin Broadcast Shortcut */}
                  {isAdmin && firebaseUser?.emailVerified && (
                    <div className="p-3 bg-amber-50/60 dark:bg-amber-950/20">
                      {!composeOpen ? (
                        <button
                          type="button"
                          onClick={() => setComposeOpen(true)}
                          className="w-full py-2 px-3 rounded-xl border border-amber-300 dark:border-amber-800 bg-white dark:bg-[#1F1815] text-amber-800 dark:text-amber-300 text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-amber-50 dark:hover:bg-amber-950/40"
                        >
                          <Megaphone className="w-3.5 h-3.5" />
                          ส่งประกาศแจ้งเตือนทุกคน (Admin)
                        </button>
                      ) : (
                        <form onSubmit={handleBroadcastSubmit} className="space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-amber-900 dark:text-amber-300">
                              ประกาศอัปเดตใหม่ถึงทุกคน
                            </span>
                            <button
                              type="button"
                              onClick={() => setComposeOpen(false)}
                              className="text-[11px] text-stone-500 hover:text-stone-700"
                            >
                              ยกเลิก
                            </button>
                          </div>
                          <input
                            type="text"
                            value={annTitle}
                            onChange={(e) => setAnnTitle(e.target.value)}
                            placeholder="หัวข้อ เช่น อัปเดตไฟล์ภาษีเงินเดือน 2570"
                            maxLength={160}
                            required
                            className="w-full px-3 py-1.5 rounded-lg bg-white dark:bg-[#14100E] border border-amber-200 dark:border-amber-800 text-xs"
                          />
                          <textarea
                            rows={2}
                            value={annBody}
                            onChange={(e) => setAnnBody(e.target.value)}
                            placeholder="รายละเอียดข้อความที่จะเด้งเตือนบนหน้าจอ..."
                            maxLength={500}
                            required
                            className="w-full px-3 py-1.5 rounded-lg bg-white dark:bg-[#14100E] border border-amber-200 dark:border-amber-800 text-xs resize-none"
                          />
                          <div className="grid grid-cols-2 gap-2">
                            <select
                              value={annCategory}
                              onChange={(e) =>
                                setAnnCategory(e.target.value as AnnouncementCategory)
                              }
                              className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#14100E] border border-amber-200 dark:border-amber-800 text-xs"
                            >
                              <option value="feature">ฟีเจอร์ใหม่</option>
                              <option value="template">ไฟล์/เทมเพลตใหม่</option>
                              <option value="article">บทความใหม่</option>
                              <option value="system">ประกาศระบบ</option>
                            </select>
                            <select
                              value={annUrl}
                              onChange={(e) => setAnnUrl(e.target.value)}
                              className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#14100E] border border-amber-200 dark:border-amber-800 text-xs"
                            >
                              <option value="/forum">ไปหน้า ฟอรั่ม</option>
                              <option value="/templates">ไปหน้า เทมเพลต</option>
                              <option value="/blog">ไปหน้า บทความ</option>
                              <option value="/payroll-tax-hub">ไปหน้า ภาษีเงินเดือน</option>
                              <option value="/webapp">ไปหน้า Web App ERP</option>
                              <option value="/">ไปหน้าแรก</option>
                            </select>
                          </div>
                          <button
                            type="submit"
                            disabled={sendingAnn}
                            className="w-full py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-60"
                          >
                            <Send className="w-3.5 h-3.5" />
                            {sendingAnn ? 'กำลังส่งประกาศ...' : 'ส่งแจ้งเตือนทันที'}
                          </button>
                        </form>
                      )}
                    </div>
                  )}

                  {!firebaseUser && (
                    <div className="px-4 py-3 bg-[#FFFDF9] dark:bg-[#191310] flex items-center justify-between gap-2">
                      <p className="text-[11px] text-stone-600 dark:text-stone-400">
                        เข้าสู่ระบบ Google เพื่อรับแจ้งเตือนแชทและ @แท็กส่วนตัว
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setOpen(false);
                          setAuthModalOpen(true);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-[#1E1B18] dark:bg-orange-500 text-white text-[11px] font-semibold shrink-0"
                      >
                        เข้าสู่ระบบ
                      </button>
                    </div>
                  )}

                  {feedItems.length === 0 ? (
                    <div className="px-6 py-12 text-center space-y-2">
                      <Bell className="w-9 h-9 text-orange-300 mx-auto" />
                      <p className="font-display font-semibold text-sm text-[#1E1B18] dark:text-orange-50">
                        ยังไม่มีการแจ้งเตือนใหม่
                      </p>
                      <p className="text-xs text-stone-500 dark:text-stone-400">
                        เมื่อมีข้อความแชท การพูดถึง @ชื่อคุณ หรืออัปเดตใหม่ จะแสดงที่นี่และเด้งเตือนบนหน้าจอ
                      </p>
                      <button
                        type="button"
                        onClick={sendTestNotification}
                        className="mt-2 px-3.5 py-1.5 rounded-xl bg-orange-100 dark:bg-orange-950/60 text-orange-700 dark:text-orange-300 text-xs font-semibold hover:bg-orange-200/70"
                      >
                        ทดสอบแจ้งเตือนบนหน้าจอ
                      </button>
                    </div>
                  ) : (
                    feedItems.map((item) => (
                      <div
                        key={`${item.kind}-${item.id}`}
                        className={`group flex items-start gap-3 px-4 py-3 transition-colors ${
                          item.isRead
                            ? 'bg-white dark:bg-[#1F1815] hover:bg-orange-50/50 dark:hover:bg-orange-950/20'
                            : 'bg-orange-50/70 dark:bg-orange-950/35 hover:bg-orange-100/60 dark:hover:bg-orange-950/50'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            if (item.kind === 'personal' && !item.isRead) {
                              markNotificationRead(item.id);
                            } else if (item.kind === 'announcement' && !item.isRead) {
                              markAllRead();
                            }
                            setOpen(false);
                            navigate(item.targetUrl);
                          }}
                          className="flex-1 flex items-start gap-3 text-left min-w-0"
                        >
                          <span className="w-9 h-9 rounded-xl bg-white dark:bg-[#2A201B] border border-orange-200/70 dark:border-orange-900/50 flex items-center justify-center shrink-0 overflow-hidden mt-0.5">
                            {item.senderAvatar ? (
                              <img
                                src={item.senderAvatar}
                                alt=""
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              getNotifIcon(item.type)
                            )}
                          </span>
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <div className="flex items-center gap-1.5 text-[10px] font-semibold text-orange-700 dark:text-orange-400">
                              <span>{item.badgeLabel}</span>
                              <span className="text-stone-400">·</span>
                              <span className="text-stone-400 font-normal">
                                {formatRelativeThai(item.createdAt)}
                              </span>
                            </div>
                            <p className="text-xs font-bold text-[#1E1B18] dark:text-orange-50 line-clamp-1">
                              {item.title}
                            </p>
                            <p className="text-[11px] text-stone-600 dark:text-stone-300 line-clamp-2 leading-relaxed">
                              {item.body}
                            </p>
                          </div>
                        </button>

                        {item.kind === 'personal' && (
                          <button
                            type="button"
                            onClick={() => deleteNotification(item.id)}
                            aria-label="ลบแจ้งเตือนนี้"
                            className="p-1.5 rounded-lg text-stone-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 opacity-80 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    ))
                  )}
                </div>
              ) : (
                <div className="p-4 space-y-4">
                  {/* Master Desktop / Mobile OS Notification Card */}
                  <div className="rounded-xl p-3.5 bg-[#FFF7ED] dark:bg-[#2A201B] border border-orange-200/80 dark:border-orange-900/50 space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-display font-bold text-xs text-[#1E1B18] dark:text-orange-50">
                          แจ้งเตือนบนหน้าจอ (คอม &amp; มือถือ)
                        </p>
                        <p className="text-[11px] text-stone-600 dark:text-stone-300 mt-0.5">
                          {!isAlertEnabled
                            ? 'ปิดการแจ้งเตือนชั่วคราว · กดสวิตช์เพื่อเปิด'
                            : syncingPush
                              ? 'กำลังเชื่อมต่อระบบแจ้งเตือนเบื้องหลัง...'
                              : isDesktopActive && backgroundPushActive
                                ? 'เปิดแจ้งเตือนเบื้องหลังแล้ว · เด้งขึ้นหน้าจอคอม/มือถือแม้ปิดลิงก์เว็บ'
                                : isDesktopActive
                                  ? 'เปิดแจ้งเตือนระดับเครื่อง (OS) และในเว็บแล้ว'
                                  : 'แจ้งเตือนในเว็บ + เสียง เปิดทำงานอยู่'}
                        </p>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={isAlertEnabled}
                        disabled={requestingPermission}
                        onClick={toggleDesktopEnabled}
                        className={`relative w-11 h-6 rounded-full transition-colors shrink-0 ${
                          isAlertEnabled
                            ? 'bg-emerald-500'
                            : 'bg-stone-300 dark:bg-stone-700'
                        }`}
                      >
                        <span
                          className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                            isAlertEnabled ? 'translate-x-5' : 'translate-x-0'
                          }`}
                        />
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={sendTestNotification}
                        className="flex-1 py-2 px-3 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold transition-colors"
                      >
                        ทดสอบแจ้งเตือน
                      </button>
                      <button
                        type="button"
                        onClick={() => updatePref('sound', !prefs.sound)}
                        aria-label={prefs.sound ? 'ปิดเสียงแจ้งเตือน' : 'เปิดเสียงแจ้งเตือน'}
                        className={`px-3 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                          prefs.sound
                            ? 'bg-white dark:bg-[#1F1815] border-orange-200 dark:border-orange-800 text-orange-700 dark:text-orange-300'
                            : 'bg-stone-100 dark:bg-stone-900 border-stone-200 dark:border-stone-800 text-stone-500'
                        }`}
                      >
                        {prefs.sound ? (
                          <>
                            <Volume2 className="w-3.5 h-3.5" />
                            เสียงเปิด
                          </>
                        ) : (
                          <>
                            <VolumeX className="w-3.5 h-3.5" />
                            ปิดเสียง
                          </>
                        )}
                      </button>
                    </div>

                    {isDesktopActive && backgroundPushActive && (
                      <div className="space-y-1.5">
                        <button
                          type="button"
                          disabled={schedulingDelayedTest}
                          onClick={async () => {
                            setSchedulingDelayedTest(true);
                            await sendDelayedBackgroundTest(5);
                            setSchedulingDelayedTest(false);
                          }}
                          className="w-full py-2 px-3 rounded-xl bg-white dark:bg-[#1F1815] border border-emerald-300 dark:border-emerald-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors disabled:opacity-60"
                        >
                          <Clock className="w-3.5 h-3.5" />
                          {schedulingDelayedTest
                            ? 'กำลังตั้งเวลาส่ง...'
                            : 'ทดสอบแบบปิดแท็บ (5 วิ)'}
                        </button>
                        <p className="text-[10.5px] text-stone-500 dark:text-stone-400 leading-relaxed">
                          ทิปสำหรับคอมพิวเตอร์: หลังกดปุ่มนี้สามารถปิดแท็บเว็บได้เลย · หากปิดโปรแกรมเบราว์เซอร์สนิท ระบบจะเก็บแจ้งเตือนไว้สูงสุด 24 ชม. และเด้งทันทีเมื่อเปิดเบราว์เซอร์ขึ้นใหม่
                        </p>
                      </div>
                    )}

                    {/* Default state in top-level browser: direct 1-click OS permission button */}
                    {capability === 'default' && (
                      <div className="space-y-1.5">
                        <button
                          type="button"
                          disabled={requestingPermission}
                          onClick={requestDesktopPermission}
                          className="w-full py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-60"
                        >
                          <BellRing className="w-3.5 h-3.5" />
                          {requestingPermission
                            ? 'กำลังขอสิทธิ์จากเบราว์เซอร์...'
                            : 'อนุญาตแจ้งเตือนแม้ปิดหน้าเว็บ (OS)'}
                        </button>
                        <p className="text-[10.5px] text-stone-500 dark:text-stone-400 leading-relaxed">
                          กดอนุญาตเพียงครั้งเดียว หลังจากนั้นสามารถปิดแท็บหรือลิงก์เว็บนี้ได้ ระบบจะยังส่งแจ้งเตือนเด้งขึ้นหน้าจอคอม/มือถือให้ครับ
                        </p>
                      </div>
                    )}

                    {/* Embedded Preview Iframe Notice (not a user block!) */}
                    {capability === 'iframe-blocked' && (
                      <div className="rounded-xl bg-white dark:bg-[#1F1815] p-3 text-[11px] text-stone-600 dark:text-stone-300 space-y-2 border border-orange-200/80 dark:border-orange-900/40">
                        <p className="font-bold text-[#1E1B18] dark:text-orange-50 leading-snug">
                          ต้องการให้เด้งเตือนบนหน้าจอคอมแม้ปิดลิงก์เว็บ?
                        </p>
                        <p className="leading-relaxed">
                          เปิดเว็บในแท็บเต็มหน้าจอ <strong>เพียง 1 ครั้ง</strong> เพื่อกดอนุญาตการแจ้งเตือน (หน้าต่างพรีวิวจะจำกัดสิทธิ์นี้) — หลังจากอนุญาตแล้วสามารถ<strong>ปิดลิงก์/แท็บเว็บได้เลย</strong> แจ้งเตือนจะยังเด้งขึ้นหน้าจอคอมและมือถือให้อัตโนมัติครับ
                        </p>
                        <div className="flex items-center gap-2 pt-0.5">
                          <a
                            href={currentPageUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="flex-1 py-2 px-3 rounded-lg bg-[#1E1B18] dark:bg-orange-500 hover:opacity-90 text-white text-[11px] font-bold inline-flex items-center justify-center gap-1.5"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            เปิดในแท็บเต็มหน้าจอ
                          </a>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard?.writeText(currentPageUrl).catch(() => {});
                              setCopiedUrl(true);
                              window.setTimeout(() => setCopiedUrl(false), 2000);
                            }}
                            className="py-2 px-2.5 rounded-lg border border-orange-200 dark:border-orange-800 text-stone-700 dark:text-orange-200 text-[11px] font-semibold inline-flex items-center gap-1"
                          >
                            {copiedUrl ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-emerald-500" />
                                คัดลอกแล้ว
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" />
                                คัดลอกลิงก์
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Genuine top-level browser denied guide */}
                    {capability === 'denied' && (
                      <div className="rounded-xl bg-white dark:bg-[#1F1815] p-3 text-[11px] text-stone-600 dark:text-stone-300 space-y-2 border border-amber-300/80 dark:border-amber-800/60">
                        <div className="flex items-start gap-2">
                          <SlidersHorizontal className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                          <div className="space-y-1">
                            <p className="font-bold text-[#1E1B18] dark:text-orange-50">
                              วิธีเปิดแจ้งเตือนนอกเบราว์เซอร์ (OS)
                            </p>
                            <p className="leading-relaxed">
                              เบราว์เซอร์ไม่อนุญาตให้เว็บเปิดสิทธิ์เองหลังเคยถูกปิดกั้น (แต่<strong>แจ้งเตือนในหน้าเว็บ + เสียงยังทำงานปกติ</strong>) หากต้องการปลดล็อก:
                            </p>
                            <ol className="list-decimal pl-4 space-y-0.5 text-[10.5px] leading-relaxed">
                              <li>
                                <strong>คอม (Chrome/Edge):</strong> กดไอคอนตั้งค่าข้างซ้ายแถบ URL → เปิด <strong>การแจ้งเตือน</strong> เป็น <strong>อนุญาต</strong>
                              </li>
                              <li>
                                <strong>มือถือ Android:</strong> แตะไอคอนข้างแถบ URL → สิทธิ์ → การแจ้งเตือน → อนุญาต
                              </li>
                              <li>
                                <strong>Safari (Mac):</strong> การตั้งค่าเว็บไซต์ → การแจ้งเตือน → อนุญาต
                              </li>
                            </ol>
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={rechecking}
                          onClick={async () => {
                            setRechecking(true);
                            await recheckPermission();
                            setRechecking(false);
                          }}
                          className="w-full py-1.5 px-3 rounded-lg bg-amber-100 dark:bg-amber-950/60 hover:bg-amber-200/70 text-amber-900 dark:text-amber-200 text-[11px] font-bold inline-flex items-center justify-center gap-1.5"
                        >
                          <RefreshCw className={`w-3.5 h-3.5 ${rechecking ? 'animate-spin' : ''}`} />
                          ตรวจสอบสิทธิ์อีกครั้งหลังเปิดอนุญาต
                        </button>
                      </div>
                    )}

                    {/* iOS Safari non-standalone guide */}
                    {capability === 'ios-needs-install' && (
                      <div className="rounded-xl bg-white dark:bg-[#1F1815] p-3 text-[11px] text-stone-600 dark:text-stone-300 flex items-start gap-2 border border-orange-200/70 dark:border-orange-900/40">
                        <Smartphone className="w-4 h-4 text-orange-500 shrink-0 mt-0.5" />
                        <span>
                          บน <strong>iPhone / iPad</strong> ให้เปิดด้วย Safari → กดปุ่มแชร์ → เลือก{' '}
                          <strong>“เพิ่มไปยังหน้าจอโฮม”</strong> แล้วเปิดแอปจากไอคอนเพื่ออนุญาตแจ้งเตือนนอกเบราว์เซอร์ (ในเว็บยังแจ้งเตือนพร้อมเสียงได้ทันที)
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Individual Category Toggles */}
                  <div className="space-y-2.5">
                    <p className="text-[11px] font-bold text-stone-500 dark:text-stone-400">
                      เลือกประเภทที่ต้องการให้แจ้งเตือน
                    </p>
                    {toggleRows.map((row) => {
                      const checked = Boolean(prefs[row.key]);
                      return (
                        <div
                          key={row.key}
                          className="flex items-center justify-between gap-3 py-1.5"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-[#1E1B18] dark:text-orange-50">
                              {row.label}
                            </p>
                            <p className="text-[10.5px] text-stone-500 dark:text-stone-400">
                              {row.desc}
                            </p>
                          </div>
                          <button
                            type="button"
                            role="switch"
                            aria-checked={checked}
                            onClick={() => updatePref(row.key, !checked)}
                            className={`relative w-10 h-5 rounded-full transition-colors shrink-0 ${
                              checked
                                ? 'bg-orange-500'
                                : 'bg-stone-300 dark:bg-stone-700'
                            }`}
                          >
                            <span
                              className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow-xs transition-transform ${
                                checked ? 'translate-x-5' : 'translate-x-0'
                              }`}
                            />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
