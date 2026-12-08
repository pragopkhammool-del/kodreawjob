import React, { useCallback, useEffect, useState } from 'react';
import { Check, Copy, Heart, ThumbsUp } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { resolveApiUrl } from '../lib/catalogClient';

const VISITOR_KEY_STORAGE = 'kodraewjob_visitor_id';
const LOCAL_LIKED_STORAGE = 'kodraewjob_liked_items_v1';

interface LikeStateEntry {
  dbCount: number;
  liked: boolean;
  hydrated: boolean;
}

const likeStore = new Map<string, LikeStateEntry>();
const listeners = new Set<() => void>();
const pendingFetchKeys = new Set<string>();
let flushTimer: ReturnType<typeof setTimeout> | null = null;

function notifyListeners() {
  listeners.forEach((fn) => fn());
}

function getVisitorToken(): string {
  if (typeof window === 'undefined') return 'ssr-visitor';
  try {
    let existing = window.localStorage.getItem(VISITOR_KEY_STORAGE);
    if (!existing || !/^[a-zA-Z0-9_-]{8,128}$/.test(existing)) {
      existing =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `v-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
      window.localStorage.setItem(VISITOR_KEY_STORAGE, existing);
    }
    return existing;
  } catch {
    return 'guest-visitor-fallback';
  }
}

function readLocalLikedMap(): Record<string, boolean> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(LOCAL_LIKED_STORAGE);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, boolean>) : {};
  } catch {
    return {};
  }
}

function writeLocalLiked(key: string, liked: boolean) {
  if (typeof window === 'undefined') return;
  try {
    const map = readLocalLikedMap();
    if (liked) {
      map[key] = true;
    } else {
      delete map[key];
    }
    window.localStorage.setItem(LOCAL_LIKED_STORAGE, JSON.stringify(map));
  } catch {
    // ignore storage errors inside restricted iframes
  }
}

function getOrInitEntry(key: string): LikeStateEntry {
  const existing = likeStore.get(key);
  if (existing) return existing;
  const localMap = readLocalLikedMap();
  const isLocalLiked = Boolean(localMap[key]);
  const initial: LikeStateEntry = {
    dbCount: isLocalLiked ? 1 : 0,
    liked: isLocalLiked,
    hydrated: false,
  };
  likeStore.set(key, initial);
  return initial;
}

async function flushLikeBatch() {
  flushTimer = null;
  if (pendingFetchKeys.size === 0) return;

  const keys = Array.from(pendingFetchKeys).slice(0, 60);
  keys.forEach((k) => pendingFetchKeys.delete(k));

  if (pendingFetchKeys.size > 0) {
    flushTimer = setTimeout(flushLikeBatch, 50);
  }

  try {
    const visitorToken = getVisitorToken();
    const qs = new URLSearchParams({
      keys: keys.join(','),
      visitorToken,
    });
    const res = await fetch(resolveApiUrl(`/api/likes?${qs.toString()}`));
    if (!res.ok) return;
    const data = (await res.json()) as {
      counts?: Record<string, number>;
      liked?: Record<string, boolean>;
    };
    const counts = data.counts || {};
    const likedMap = data.liked || {};

    for (const k of keys) {
      const serverCount = typeof counts[k] === 'number' ? Math.max(0, counts[k]) : 0;
      const serverLiked = Boolean(likedMap[k]);
      likeStore.set(k, {
        dbCount: serverCount,
        liked: serverLiked,
        hydrated: true,
      });
      writeLocalLiked(k, serverLiked);
    }
    notifyListeners();
  } catch {
    // keep local fallback state silently
  }
}

function scheduleLikeFetch(key: string) {
  const entry = getOrInitEntry(key);
  if (entry.hydrated || pendingFetchKeys.has(key)) return;
  pendingFetchKeys.add(key);
  if (!flushTimer) {
    flushTimer = setTimeout(flushLikeBatch, 40);
  }
}

async function toggleLikeItem(key: string, label: string): Promise<{ liked: boolean; dbCount: number }> {
  const prev = getOrInitEntry(key);
  const nextLiked = !prev.liked;
  const nextCount = Math.max(0, prev.dbCount + (nextLiked ? 1 : -1));

  // Optimistic update across every button sharing this key
  likeStore.set(key, {
    dbCount: nextCount,
    liked: nextLiked,
    hydrated: prev.hydrated,
  });
  writeLocalLiked(key, nextLiked);
  notifyListeners();

  try {
    const res = await fetch(resolveApiUrl('/api/likes/toggle'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        key,
        label: label.slice(0, 120),
        visitorToken: getVisitorToken(),
      }),
    });
    if (res.ok) {
      const data = (await res.json()) as { liked?: boolean; count?: number };
      const finalLiked = typeof data.liked === 'boolean' ? data.liked : nextLiked;
      const finalCount = typeof data.count === 'number' ? Math.max(0, data.count) : nextCount;
      likeStore.set(key, {
        dbCount: finalCount,
        liked: finalLiked,
        hydrated: true,
      });
      writeLocalLiked(key, finalLiked);
      notifyListeners();
      return { liked: finalLiked, dbCount: finalCount };
    }
  } catch {
    // keep optimistic local state when offline
  }

  return { liked: nextLiked, dbCount: nextCount };
}

function useItemLike(itemKey: string, baseCount = 0) {
  const safeKey = itemKey.replace(/[^a-zA-Z0-9:_-]/g, '-').slice(0, 72);
  const [, setTick] = useState(0);

  useEffect(() => {
    const onChange = () => setTick((t) => t + 1);
    listeners.add(onChange);
    scheduleLikeFetch(safeKey);
    return () => {
      listeners.delete(onChange);
    };
  }, [safeKey]);

  const entry = getOrInitEntry(safeKey);
  const totalCount = Math.max(0, baseCount + entry.dbCount);

  return {
    safeKey,
    liked: entry.liked,
    totalCount,
  };
}

export function FacebookIcon({ className = 'w-3.5 h-3.5' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M22.675 0H1.325C.593 0 0 .593 0 1.325v21.351C0 23.407.593 24 1.325 24H12.82v-9.294H9.692v-3.622h3.128V8.413c0-3.1 1.893-4.788 4.659-4.788 1.325 0 2.463.099 2.795.143v3.24l-1.918.001c-1.504 0-1.795.715-1.795 1.763v2.313h3.587l-.467 3.622h-3.12V24h6.116c.73 0 1.323-.593 1.323-1.325V1.325C24 .593 23.407 0 22.675 0z" />
    </svg>
  );
}

export function LineIcon({ className = 'w-3.5 h-3.5' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M19.365 9.863c.349 0 .63.285.63.631 0 .345-.281.63-.63.63H17.61v1.125h1.755c.349 0 .63.283.63.63 0 .344-.281.629-.63.629h-2.386c-.345 0-.627-.285-.627-.629V8.108c0-.345.282-.63.63-.63h2.386c.346 0 .627.285.627.63 0 .349-.281.63-.63.63H17.61v1.125h1.755zm-3.855 3.016c0 .27-.174.51-.432.596-.064.021-.133.031-.199.031-.211 0-.391-.09-.51-.25l-2.443-3.317v2.94c0 .344-.279.629-.631.629-.346 0-.626-.285-.626-.629V8.108c0-.27.173-.51.43-.595.06-.023.136-.033.194-.033.195 0 .375.104.495.254l2.462 3.33V8.108c0-.345.282-.63.63-.63.345 0 .63.285.63.63v4.771zm-5.741 0c0 .344-.282.629-.631.629-.345 0-.627-.285-.627-.629V8.108c0-.345.282-.63.63-.63.346 0 .628.285.628.63v4.771zm-2.466.629H4.917c-.345 0-.63-.285-.63-.629V8.108c0-.345.285-.63.63-.63.348 0 .63.285.63.63v4.141h1.756c.348 0 .629.283.629.63 0 .344-.282.629-.629.629M24 10.314C24 4.943 18.615.572 12 .572S0 4.943 0 10.314c0 4.811 4.27 8.842 10.035 9.608.391.082.923.258 1.058.59.12.301.079.766.038 1.08l-.164 1.02c-.045.301-.24 1.186 1.049.645 1.291-.539 6.916-4.078 9.436-6.975C23.176 14.393 24 12.458 24 10.314" />
    </svg>
  );
}

export interface CompactLikeButtonProps {
  itemKey: string;
  label: string;
  baseCount?: number;
  icon?: 'heart' | 'thumbs';
  className?: string;
}

export const CompactLikeButton: React.FC<CompactLikeButtonProps> = ({
  itemKey,
  label,
  baseCount = 0,
  icon = 'heart',
  className = '',
}) => {
  const { showToast } = useApp();
  const { safeKey, liked, totalCount } = useItemLike(itemKey, baseCount);
  const [bouncing, setBouncing] = useState(false);

  const handleToggle = async (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    setBouncing(true);
    setTimeout(() => setBouncing(false), 260);
    const result = await toggleLikeItem(safeKey, label);
    if (result.liked) {
      showToast({ type: 'success', title: 'กดถูกใจแล้ว ขอบคุณครับ!' });
    }
  };

  const IconComp = icon === 'thumbs' ? ThumbsUp : Heart;

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-pressed={liked}
      aria-label={liked ? `ยกเลิกถูกใจ ${label}` : `ถูกใจ ${label}`}
      className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-semibold transition-all tabular-nums whitespace-nowrap ${
        liked
          ? 'bg-rose-50 dark:bg-rose-950/50 border-rose-300 dark:border-rose-700 text-rose-600 dark:text-rose-300'
          : 'bg-white dark:bg-[#2A201B] border-stone-200 dark:border-orange-900/50 text-stone-600 dark:text-stone-300 hover:border-rose-300 hover:text-rose-600 dark:hover:text-rose-300'
      } ${bouncing ? 'scale-105' : 'scale-100'} ${className}`}
    >
      <IconComp className={`w-3.5 h-3.5 ${liked ? 'fill-rose-500 text-rose-500' : ''}`} />
      <span>{totalCount}</span>
    </button>
  );
};

export interface SocialShareLikeBarProps {
  itemKey: string;
  shareTitle: string;
  sharePath?: string;
  baseLikes?: number;
  promptLabel?: string;
  showCopyLink?: boolean;
  showCompactSocialText?: boolean;
  size?: 'sm' | 'md';
  surface?: 'default' | 'inverted';
  icon?: 'heart' | 'thumbs';
  className?: string;
}

export const SocialShareLikeBar: React.FC<SocialShareLikeBarProps> = ({
  itemKey,
  shareTitle,
  sharePath,
  baseLikes = 0,
  promptLabel,
  showCopyLink = true,
  showCompactSocialText = false,
  size = 'sm',
  surface = 'default',
  icon = 'heart',
  className = '',
}) => {
  const { showToast, trackLinkClick } = useApp();
  const { safeKey, liked, totalCount } = useItemLike(itemKey, baseLikes);
  const [copied, setCopied] = useState(false);
  const [bouncing, setBouncing] = useState(false);

  const shareUrl =
    typeof window !== 'undefined'
      ? sharePath
        ? sharePath.startsWith('http')
          ? sharePath
          : `${window.location.origin}${sharePath.startsWith('/') ? sharePath : `/${sharePath}`}`
        : window.location.href
      : `https://kodraewjob.com${sharePath || '/'}`;

  const fbShareHref = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(
    shareUrl
  )}&quote=${encodeURIComponent(shareTitle)}`;

  const lineShareHref = `https://social-plugins.line.me/lineit/share?url=${encodeURIComponent(
    shareUrl
  )}&text=${encodeURIComponent(`${shareTitle} — กดแล้วจบ`)}`;

  const handleToggleLike = useCallback(async () => {
    setBouncing(true);
    setTimeout(() => setBouncing(false), 260);
    const result = await toggleLikeItem(safeKey, shareTitle);
    showToast({
      type: result.liked ? 'success' : 'info',
      title: result.liked ? 'กดถูกใจเรียบร้อยแล้ว ขอบคุณครับ!' : 'ยกเลิกการถูกใจแล้ว',
    });
  }, [safeKey, shareTitle, showToast]);

  const handleCopy = useCallback(() => {
    navigator.clipboard?.writeText(shareUrl).catch(() => {});
    setCopied(true);
    showToast({ type: 'success', title: 'คัดลอกลิงก์แล้ว' });
    setTimeout(() => setCopied(false), 2000);
  }, [shareUrl, showToast]);

  const paddingClass = size === 'md' ? 'px-4 py-2 text-xs sm:text-sm' : 'px-3 py-1.5 text-xs';
  const iconClass = size === 'md' ? 'w-4 h-4' : 'w-3.5 h-3.5';
  const IconComp = icon === 'thumbs' ? ThumbsUp : Heart;

  const isInverted = surface === 'inverted';

  const likeBtnStyle = isInverted
    ? liked
      ? 'bg-rose-500 text-white border border-rose-300 shadow'
      : 'bg-white/95 hover:bg-white text-rose-600 border border-white/60 shadow'
    : liked
      ? 'bg-rose-500 hover:bg-rose-600 text-white border border-rose-500'
      : 'bg-white dark:bg-[#2A201B] hover:border-rose-400 hover:text-rose-600 dark:hover:text-rose-300 text-[#1E1B18] dark:text-orange-100 border border-orange-200 dark:border-orange-900/50';

  const fbBtnStyle = isInverted
    ? 'bg-white hover:bg-blue-50 text-[#1877F2] shadow'
    : 'bg-[#1877F2] hover:bg-[#166fe5] text-white';

  const lineBtnStyle = isInverted
    ? 'bg-white hover:bg-emerald-50 text-[#06C755] shadow'
    : 'bg-[#06C755] hover:bg-[#05b34c] text-white';

  const copyBtnStyle = isInverted
    ? 'bg-white/15 hover:bg-white/25 text-white border border-white/30'
    : 'bg-orange-50 dark:bg-[#2A201B] hover:border-orange-400 text-[#1E1B18] dark:text-orange-100 border border-orange-200 dark:border-orange-900/50';

  return (
    <div className={`flex flex-wrap items-center gap-2 ${className}`}>
      {promptLabel && (
        <span
          className={`text-xs font-semibold mr-0.5 ${
            isInverted ? 'text-white/90' : 'text-stone-600 dark:text-stone-400'
          }`}
        >
          {promptLabel}
        </span>
      )}

      {/* Like Button */}
      <button
        type="button"
        onClick={handleToggleLike}
        aria-pressed={liked}
        className={`${paddingClass} rounded-xl font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-all tabular-nums ${likeBtnStyle} ${
          bouncing ? 'scale-105' : 'scale-100'
        }`}
      >
        <IconComp
          className={`${iconClass} ${
            liked
              ? 'fill-current'
              : isInverted
                ? 'text-rose-500'
                : 'text-rose-500 dark:text-rose-400'
          }`}
        />
        <span>{liked ? 'ถูกใจแล้ว' : 'ถูกใจ'}</span>
        <span
          className={`pl-1.5 ml-0.5 border-l ${
            liked && !isInverted
              ? 'border-white/35'
              : isInverted && liked
                ? 'border-white/35'
                : 'border-current/20'
          }`}
        >
          {totalCount}
        </span>
      </button>

      {/* Facebook Share */}
      <a
        href={fbShareHref}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => {
          trackLinkClick(`share-fb-${safeKey}`, `แชร์ Facebook: ${shareTitle}`, fbShareHref);
          showToast({ type: 'success', title: 'เปิดหน้าต่างแชร์ไปยัง Facebook' });
        }}
        className={`${paddingClass} rounded-xl font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${fbBtnStyle}`}
      >
        <FacebookIcon className={iconClass} />
        <span>{showCompactSocialText ? 'Facebook' : 'แชร์ Facebook'}</span>
      </a>

      {/* LINE Share */}
      <a
        href={lineShareHref}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => {
          trackLinkClick(`share-line-${safeKey}`, `แชร์ LINE: ${shareTitle}`, lineShareHref);
          showToast({ type: 'success', title: 'เปิดหน้าต่างแชร์ไปยัง LINE' });
        }}
        className={`${paddingClass} rounded-xl font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${lineBtnStyle}`}
      >
        <LineIcon className={iconClass} />
        <span>{showCompactSocialText ? 'LINE' : 'แชร์ LINE'}</span>
      </a>

      {/* Optional Copy Link */}
      {showCopyLink && (
        <button
          type="button"
          onClick={handleCopy}
          className={`${paddingClass} rounded-xl font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${copyBtnStyle}`}
        >
          {copied ? (
            <Check className={`${iconClass} ${isInverted ? 'text-white' : 'text-emerald-600'}`} />
          ) : (
            <Copy className={`${iconClass} ${isInverted ? 'text-white' : 'text-orange-600 dark:text-orange-400'}`} />
          )}
          <span>{copied ? 'คัดลอกแล้ว' : 'คัดลอกลิงก์'}</span>
        </button>
      )}
    </div>
  );
};
