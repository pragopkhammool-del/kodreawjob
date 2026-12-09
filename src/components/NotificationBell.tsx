import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AtSign,
  Bell,
  BellOff,
  BellRing,
  CheckCheck,
  Heart,
  Megaphone,
  MessageCircle,
  MessageSquare,
  Send,
  Settings,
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
    broadcastAnnouncement,
  } = useNotifications();

  const [open, setOpen] = useState(false);
  const [panelTab, setPanelTab] = useState<PanelTab>('inbox');
  const [composeOpen, setComposeOpen] = useState(false);
  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');
  const [annUrl, setAnnUrl] = useState('/forum');
  const [annCategory, setAnnCategory] = useState<AnnouncementCategory>('feature');
  const [sendingAnn, setSendingAnn] = useState(false);

  const containerRef = useRef<HTMLDivElement | null>(null);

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
          isDesktopActive
            ? 'แจ้งเตือนบนหน้าจอเปิดอยู่'
            : 'เปิดแจ้งเตือนบนหน้าจอ (คอม/มือถือ)'
        }
        className={`relative min-w-[38px] min-h-[38px] p-2 rounded-xl transition-colors flex items-center justify-center ${
          open
            ? 'bg-orange-100 dark:bg-orange-950/70 text-orange-600 dark:text-orange-400'
            : 'text-stone-600 dark:text-stone-300 hover:bg-orange-100 dark:hover:bg-orange-950/50'
        }`}
      >
        {isDesktopActive ? (
          <BellRing className="w-4 h-4 sm:w-5 sm:h-5 text-orange-600 dark:text-orange-400" />
        ) : capability === 'denied' ? (
          <BellOff className="w-4 h-4 sm:w-5 sm:h-5 text-stone-400" />
        ) : (
          <Bell className="w-4 h-4 sm:w-5 sm:h-5" />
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

            {/* Quick Enable Banner (shown in inbox when desktop notifications are not yet active) */}
            {panelTab === 'inbox' && !isDesktopActive && (
              <div className="px-4 py-3 bg-orange-50/90 dark:bg-orange-950/30 border-b border-orange-100 dark:border-orange-900/40 flex items-center justify-between gap-3 shrink-0">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#1E1B18] dark:text-orange-50">
                    เปิดแจ้งเตือนบนหน้าจอคอม &amp; มือถือ
                  </p>
                  <p className="text-[11px] text-stone-600 dark:text-stone-300 leading-snug">
                    เด้งเตือนทันทีเมื่อมีคน @แท็ก ทักแชท หรืออัปเดตใหม่
                  </p>
                </div>
                <button
                  type="button"
                  disabled={requestingPermission}
                  onClick={requestDesktopPermission}
                  className="px-3 py-1.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-[11px] font-bold shrink-0 disabled:opacity-60"
                >
                  {requestingPermission ? 'กำลังขอ...' : 'เปิดเลย'}
                </button>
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
                          แจ้งเตือนบนหน้าจอ (Notify on Desktop / Mobile)
                        </p>
                        <p className="text-[11px] text-stone-600 dark:text-stone-300 mt-0.5">
                          {isDesktopActive
                            ? 'เปิดใช้งานอยู่ · แจ้งเตือนจะเด้งบนหน้าจอทันที'
                            : capability === 'denied'
                              ? 'เบราว์เซอร์บล็อกสิทธิ์อยู่ (แก้ที่รูปแม่กุญแจข้าง URL)'
                              : capability === 'ios-needs-install'
                                ? 'iPhone/iPad: เพิ่มลงหน้าจอโฮมเพื่อเปิดแจ้งเตือน'
                                : capability === 'unsupported'
                                  ? 'ไม่รองรับ OS Notify (ใช้ป๊อปอัปในหน้าเว็บแทน)'
                                  : 'กดเปิดเพื่อรับแจ้งเตือนแบบเรียลไทม์'}
                        </p>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={isDesktopActive}
                        disabled={requestingPermission}
                        onClick={toggleDesktopEnabled}
                        className={`relative w-11 h-6 rounded-full transition-colors shrink-0 ${
                          isDesktopActive
                            ? 'bg-emerald-500'
                            : 'bg-stone-300 dark:bg-stone-700'
                        }`}
                      >
                        <span
                          className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                            isDesktopActive ? 'translate-x-5' : 'translate-x-0'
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
                        ทดสอบแจ้งเตือนบนหน้าจอ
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

                    {capability === 'ios-needs-install' && (
                      <div className="rounded-lg bg-white dark:bg-[#1F1815] p-2.5 text-[11px] text-stone-600 dark:text-stone-300 flex items-start gap-2 border border-orange-200/70 dark:border-orange-900/40">
                        <Smartphone className="w-4 h-4 text-orange-500 shrink-0 mt-0.5" />
                        <span>
                          บน <strong>iPhone / iPad</strong> ให้เปิดด้วย Safari → กดปุ่มแชร์ → เลือก{' '}
                          <strong>“เพิ่มไปยังหน้าจอโฮม”</strong> แล้วเปิดแอปจากไอคอนเพื่ออนุญาตแจ้งเตือนบนหน้าจอ
                        </span>
                      </div>
                    )}

                    {inIframe && capability !== 'granted' && (
                      <p className="text-[10.5px] text-amber-800 dark:text-amber-300 leading-relaxed">
                        หมายเหตุ: หากเปิดในหน้าต่างพรีวิว (iframe) เบราว์เซอร์อาจจำกัดป๊อปอัปแจ้งเตือนของระบบ — แนะนำเปิดในแท็บเบราว์เซอร์เต็มหน้าจอเพื่อกดอนุญาต (ในหน้าเว็บยังเด้งเตือนให้ปกติ)
                      </p>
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
