import React, { useEffect, useState } from 'react';
import {
  ChevronRight,
  LogOut,
  Moon,
  Search,
  Sun,
  User,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';

export interface MobileAppMenuItem {
  id: string;
  label: string;
  sublabel: string;
  path: string;
  bgClass: string;
  matchPrefixes?: string[];
  showCartBadge?: boolean;
  renderIcon: () => React.ReactNode;
}

export const MOBILE_APP_MENU_EVENT = 'kodraewjob:open-mobile-sheet';

export function openMobileAppSheet() {
  window.dispatchEvent(new CustomEvent(MOBILE_APP_MENU_EVENT));
}

/**
 * 16 distinct menu items arranged as a balanced 4-column × 4-row mobile app launcher.
 * Every icon is a bespoke two-tone inline SVG crafted to represent its exact menu meaning.
 */
export const MOBILE_APP_ITEMS: MobileAppMenuItem[] = [
  {
    id: 'templates',
    label: 'เทมเพลต',
    sublabel: 'Excel พร้อมสูตร',
    path: '/templates',
    matchPrefixes: ['/templates', '/category/'],
    bgClass: 'from-[#16A34A] to-[#15803D]',
    renderIcon: () => (
      <svg viewBox="0 0 32 32" className="w-7 h-7" fill="none" aria-hidden="true">
        <rect x="6" y="4.5" width="20" height="23" rx="3.5" fill="white" fillOpacity="0.96" />
        <path d="M6 11.5H26" stroke="#15803D" strokeWidth="1.6" strokeOpacity="0.25" />
        <path d="M6 17H26" stroke="#15803D" strokeWidth="1.6" strokeOpacity="0.25" />
        <path d="M6 22.5H26" stroke="#15803D" strokeWidth="1.6" strokeOpacity="0.25" />
        <path d="M16 11.5V27.5" stroke="#15803D" strokeWidth="1.6" strokeOpacity="0.25" />
        <rect x="4" y="9" width="13.5" height="13.5" rx="3" fill="#14532D" />
        <path
          d="M8.3 12.8L13.2 18.7M13.2 12.8L8.3 18.7"
          stroke="white"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
      </svg>
    ),
  },
  {
    id: 'google-sheets',
    label: 'Google Sheets',
    sublabel: 'ตารางออนไลน์',
    path: '/google-sheets',
    bgClass: 'from-[#0D9488] to-[#0F766E]',
    renderIcon: () => (
      <svg viewBox="0 0 32 32" className="w-7 h-7" fill="none" aria-hidden="true">
        <path
          d="M9 5H19L25 11V24.5C25 26 23.8 27 22.4 27H9.6C8.2 27 7 26 7 24.5V7.5C7 6.1 7.9 5 9 5Z"
          fill="white"
          fillOpacity="0.96"
        />
        <path d="M19 5V11H25" fill="#99F6E4" />
        <rect x="10.2" y="14.5" width="11.6" height="9" rx="1.4" stroke="#0F766E" strokeWidth="1.8" />
        <path d="M10.2 18.5H21.8M15.4 14.5V23.5" stroke="#0F766E" strokeWidth="1.7" />
      </svg>
    ),
  },
  {
    id: 'excel-templates',
    label: 'ฟรี 110+ แบบ',
    sublabel: 'ดาวน์โหลดฟรี',
    path: '/excel-templates',
    matchPrefixes: ['/excel-templates', '/project-management-templates', '/project-templates'],
    bgClass: 'from-[#F59E0B] to-[#D97706]',
    renderIcon: () => (
      <svg viewBox="0 0 32 32" className="w-7 h-7" fill="none" aria-hidden="true">
        <rect x="6" y="13.5" width="20" height="13" rx="3" fill="white" fillOpacity="0.96" />
        <rect x="4.5" y="9.5" width="23" height="5" rx="2" fill="#FEF3C7" />
        <path d="M16 9.5V26.5" stroke="#D97706" strokeWidth="2.4" />
        <path
          d="M16 9.5C14.1 6.2 10.4 5.5 9.6 7.5C8.9 9.1 11.9 9.5 16 9.5Z"
          fill="#FEF3C7"
        />
        <path
          d="M16 9.5C17.9 6.2 21.6 5.5 22.4 7.5C23.1 9.1 20.1 9.5 16 9.5Z"
          fill="#FEF3C7"
        />
      </svg>
    ),
  },
  {
    id: 'payroll-tax-hub',
    label: 'ภาษีเงินเดือน',
    sublabel: 'ภ.ง.ด.1 · ต่างชาติ',
    path: '/payroll-tax-hub',
    matchPrefixes: ['/payroll-tax-hub', '/tax-knowledge', '/payroll-tax'],
    bgClass: 'from-[#2563EB] to-[#1D4ED8]',
    renderIcon: () => (
      <svg viewBox="0 0 32 32" className="w-7 h-7" fill="none" aria-hidden="true">
        <rect x="6.5" y="4.5" width="19" height="23" rx="3.5" fill="white" fillOpacity="0.96" />
        <rect x="9.5" y="7.8" width="13" height="6.2" rx="1.6" fill="#DBEAFE" />
        <text
          x="16"
          y="12.7"
          textAnchor="middle"
          fill="#1D4ED8"
          fontSize="6.5"
          fontWeight="700"
          fontFamily="sans-serif"
        >
          ฿ TAX
        </text>
        <circle cx="11.2" cy="18" r="1.4" fill="#1D4ED8" />
        <circle cx="16" cy="18" r="1.4" fill="#1D4ED8" />
        <circle cx="20.8" cy="18" r="1.4" fill="#1D4ED8" />
        <circle cx="11.2" cy="22.6" r="1.4" fill="#1D4ED8" />
        <rect x="14.6" y="21.2" width="7.6" height="2.8" rx="1.2" fill="#2563EB" />
      </svg>
    ),
  },
  {
    id: 'blog',
    label: 'บทความ',
    sublabel: 'คู่มือสอนทำ',
    path: '/blog',
    bgClass: 'from-[#E11D48] to-[#BE123C]',
    renderIcon: () => (
      <svg viewBox="0 0 32 32" className="w-7 h-7" fill="none" aria-hidden="true">
        <rect x="6" y="5" width="17.5" height="22" rx="3" fill="white" fillOpacity="0.96" />
        <path d="M10 10.5H19.5" stroke="#BE123C" strokeWidth="2.1" strokeLinecap="round" />
        <path d="M10 15H18" stroke="#FDA4AF" strokeWidth="2" strokeLinecap="round" />
        <path d="M10 19.5H15.5" stroke="#FDA4AF" strokeWidth="2" strokeLinecap="round" />
        <path
          d="M25.6 13.8L27.9 16.1L19.6 24.4L16.3 25.4L17.3 22.1L25.6 13.8Z"
          fill="#FFE4E6"
          stroke="#9F1239"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
      </svg>
    ),
  },
  {
    id: 'webapp',
    label: 'Web App ERP',
    sublabel: '20 ระบบธุรกิจ',
    path: '/webapp',
    bgClass: 'from-[#F97316] to-[#EA580C]',
    renderIcon: () => (
      <svg viewBox="0 0 32 32" className="w-7 h-7" fill="none" aria-hidden="true">
        <rect x="5.5" y="5.5" width="9.2" height="9.2" rx="2.5" fill="white" fillOpacity="0.96" />
        <rect x="17.3" y="5.5" width="9.2" height="9.2" rx="2.5" fill="#FFEDD5" />
        <rect x="5.5" y="17.3" width="9.2" height="9.2" rx="2.5" fill="#FFEDD5" />
        <rect x="17.3" y="17.3" width="9.2" height="9.2" rx="2.5" fill="white" fillOpacity="0.96" />
        <path d="M19.8 21.9L21.3 23.4L24.2 20.4" stroke="#EA580C" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    id: 'webapps-demo',
    label: 'ตัวอย่าง App',
    sublabel: 'เดโมใช้งานจริง',
    path: '/webapps-demo',
    bgClass: 'from-[#0284C7] to-[#0369A1]',
    renderIcon: () => (
      <svg viewBox="0 0 32 32" className="w-7 h-7" fill="none" aria-hidden="true">
        <rect x="8.5" y="4.5" width="15" height="23" rx="3.4" fill="white" fillOpacity="0.96" />
        <rect x="13.5" y="6.8" width="5" height="1.4" rx="0.7" fill="#0369A1" fillOpacity="0.4" />
        <rect x="11" y="10.5" width="10" height="11.5" rx="1.6" fill="#E0F2FE" />
        <path d="M14.3 13.7L18.6 16.25L14.3 18.8V13.7Z" fill="#0284C7" />
        <circle cx="16" cy="24.6" r="1.1" fill="#0369A1" fillOpacity="0.45" />
      </svg>
    ),
  },
  {
    id: 'learn',
    label: '50 สูตร Excel',
    sublabel: 'เรียนทีละสูตร',
    path: '/learn',
    bgClass: 'from-[#6366F1] to-[#4F46E5]',
    renderIcon: () => (
      <svg viewBox="0 0 32 32" className="w-7 h-7" fill="none" aria-hidden="true">
        <path
          d="M5.5 8.5C5.5 6.8 6.8 5.5 8.5 5.5H15.2V25.5H8.5C6.8 25.5 5.5 24.2 5.5 22.5V8.5Z"
          fill="white"
          fillOpacity="0.96"
        />
        <path
          d="M26.5 8.5C26.5 6.8 25.2 5.5 23.5 5.5H16.8V25.5H23.5C25.2 25.5 26.5 24.2 26.5 22.5V8.5Z"
          fill="#E0E7FF"
        />
        <text
          x="10.4"
          y="18.2"
          textAnchor="middle"
          fill="#4338CA"
          fontSize="8.5"
          fontStyle="italic"
          fontWeight="700"
          fontFamily="serif"
        >
          fx
        </text>
        <path d="M19.2 11.5H23.8M19.2 15.5H23.8M19.2 19.5H22.4" stroke="#4F46E5" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'forum',
    label: 'ฟอรั่มชุมชน',
    sublabel: 'ถาม-ตอบ แชท',
    path: '/forum',
    bgClass: 'from-[#10B981] to-[#059669]',
    renderIcon: () => (
      <svg viewBox="0 0 32 32" className="w-7 h-7" fill="none" aria-hidden="true">
        <path
          d="M5.5 9.5C5.5 7.3 7.3 5.5 9.5 5.5H19.5C21.7 5.5 23.5 7.3 23.5 9.5V15.5C23.5 17.7 21.7 19.5 19.5 19.5H12L7.5 22.5V19.5C6.4 19.5 5.5 18.6 5.5 17.5V9.5Z"
          fill="white"
          fillOpacity="0.96"
        />
        <path
          d="M15 16.5H23C25 16.5 26.5 18 26.5 20V23.2C26.5 24.4 25.7 25.2 24.7 25.2V27.6L21.1 25.2H15C13 25.2 11.5 23.7 11.5 21.7V20C11.5 18 13 16.5 15 16.5Z"
          fill="#A7F3D0"
        />
        <circle cx="11.2" cy="12.5" r="1.3" fill="#059669" />
        <circle cx="14.6" cy="12.5" r="1.3" fill="#059669" />
        <circle cx="18" cy="12.5" r="1.3" fill="#059669" />
      </svg>
    ),
  },
  {
    id: 'solve',
    label: 'AI แก้โจทย์',
    sublabel: 'คำนวณ & สูตร',
    path: '/solve',
    bgClass: 'from-[#D97706] to-[#B45309]',
    renderIcon: () => (
      <svg viewBox="0 0 32 32" className="w-7 h-7" fill="none" aria-hidden="true">
        <rect x="8.5" y="8.5" width="15" height="15" rx="3.5" fill="white" fillOpacity="0.96" />
        <path
          d="M12.5 5V8.5M19.5 5V8.5M12.5 23.5V27M19.5 23.5V27M5 12.5H8.5M5 19.5H8.5M23.5 12.5H27M23.5 19.5H27"
          stroke="#FDE68A"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
        <text
          x="16"
          y="18.8"
          textAnchor="middle"
          fill="#B45309"
          fontSize="8.2"
          fontWeight="800"
          fontFamily="sans-serif"
        >
          AI
        </text>
      </svg>
    ),
  },
  {
    id: 'pricing',
    label: 'ราคาแพ็กเกจ',
    sublabel: 'คุ้มค่าตลอดชีพ',
    path: '/pricing',
    bgClass: 'from-[#EA580C] to-[#C2410C]',
    renderIcon: () => (
      <svg viewBox="0 0 32 32" className="w-7 h-7" fill="none" aria-hidden="true">
        <path
          d="M15.8 5.5H23.2C24.9 5.5 26.2 6.8 26.2 8.5V15.9C26.2 16.7 25.9 17.5 25.3 18L16.7 26.6C15.5 27.8 13.6 27.8 12.5 26.6L5.6 19.7C4.4 18.5 4.4 16.6 5.6 15.5L14.2 6.9C14.7 6.3 15.1 5.5 15.8 5.5Z"
          fill="white"
          fillOpacity="0.96"
        />
        <circle cx="21" cy="10.8" r="2" fill="#EA580C" />
        <text
          x="13.8"
          y="20.4"
          textAnchor="middle"
          fill="#C2410C"
          fontSize="9"
          fontWeight="800"
          fontFamily="sans-serif"
        >
          ฿
        </text>
      </svg>
    ),
  },
  {
    id: 'contact',
    label: 'ติดต่อเรา',
    sublabel: 'LINE @556fsrdw',
    path: '/contact',
    bgClass: 'from-[#06C755] to-[#04A646]',
    renderIcon: () => (
      <svg viewBox="0 0 32 32" className="w-7 h-7" fill="none" aria-hidden="true">
        <path
          d="M7.5 16.5V15.5C7.5 10.6 11.3 6.8 16 6.8C20.7 6.8 24.5 10.6 24.5 15.5V16.5"
          stroke="white"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <rect x="5.5" y="14.8" width="4.4" height="7.6" rx="2.2" fill="white" fillOpacity="0.96" />
        <rect x="22.1" y="14.8" width="4.4" height="7.6" rx="2.2" fill="white" fillOpacity="0.96" />
        <path
          d="M24.2 21.8C23.8 24.4 21.8 25.8 18.6 25.8H16.8"
          stroke="#DCFCE7"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
        <rect x="13.5" y="24.2" width="4.2" height="3" rx="1.5" fill="white" />
      </svg>
    ),
  },
  {
    id: 'dashboard',
    label: 'ไฟล์ของฉัน',
    sublabel: 'ประวัติโหลด',
    path: '/dashboard',
    matchPrefixes: ['/dashboard', '/download/'],
    bgClass: 'from-[#475569] to-[#334155]',
    renderIcon: () => (
      <svg viewBox="0 0 32 32" className="w-7 h-7" fill="none" aria-hidden="true">
        <path
          d="M5 10C5 8.1 6.5 6.5 8.4 6.5H13.4L16 9.5H23.6C25.5 9.5 27 11 27 12.9V22.6C27 24.5 25.5 26 23.6 26H8.4C6.5 26 5 24.5 5 22.6V10Z"
          fill="white"
          fillOpacity="0.96"
        />
        <path
          d="M16 13.5V20.5M16 20.5L12.8 17.4M16 20.5L19.2 17.4"
          stroke="#334155"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    ),
  },
  {
    id: 'cart',
    label: 'ตะกร้าสินค้า',
    sublabel: 'ชำระเงิน',
    path: '/cart',
    matchPrefixes: ['/cart', '/checkout'],
    showCartBadge: true,
    bgClass: 'from-[#FB7185] to-[#E11D48]',
    renderIcon: () => (
      <svg viewBox="0 0 32 32" className="w-7 h-7" fill="none" aria-hidden="true">
        <path
          d="M11.5 11.5V9.8C11.5 7.3 13.5 5.3 16 5.3C18.5 5.3 20.5 7.3 20.5 9.8V11.5"
          stroke="#FFE4E6"
          strokeWidth="2.3"
          strokeLinecap="round"
        />
        <path
          d="M7.3 11.5H24.7L26 24.2C26.2 25.7 25 27 23.5 27H8.5C7 27 5.8 25.7 6 24.2L7.3 11.5Z"
          fill="white"
          fillOpacity="0.96"
        />
        <circle cx="12.5" cy="15.5" r="1.3" fill="#E11D48" />
        <circle cx="19.5" cy="15.5" r="1.3" fill="#E11D48" />
      </svg>
    ),
  },
  {
    id: 'coffee',
    label: 'เลี้ยงกาแฟ',
    sublabel: 'สนับสนุนเพจ',
    path: '/coffee',
    bgClass: 'from-[#92400E] to-[#78350F]',
    renderIcon: () => (
      <svg viewBox="0 0 32 32" className="w-7 h-7" fill="none" aria-hidden="true">
        <path
          d="M11.5 7.2C11.5 8.5 12.6 8.9 12.6 10.2M16.2 6.2C16.2 7.5 17.3 7.9 17.3 9.2"
          stroke="#FDE68A"
          strokeWidth="1.9"
          strokeLinecap="round"
        />
        <path
          d="M7 13H21.2V19.6C21.2 23 18.5 25.7 15.1 25.7H13.1C9.7 25.7 7 23 7 19.6V13Z"
          fill="white"
          fillOpacity="0.96"
        />
        <path
          d="M21.2 14.8H23C24.8 14.8 26.2 16.2 26.2 18C26.2 19.8 24.8 21.2 23 21.2H21.2"
          stroke="#FEF3C7"
          strokeWidth="2.2"
        />
        <path d="M14.1 17.2C14.7 16.4 16 16.4 16.4 17.3C16.8 18.2 15.6 19.4 14.1 20.5C12.6 19.4 11.4 18.2 11.8 17.3C12.2 16.4 13.5 16.4 14.1 17.2Z" fill="#92400E" />
      </svg>
    ),
  },
  {
    id: 'admin',
    label: 'Admin',
    sublabel: 'หลังบ้าน',
    path: '/admin',
    bgClass: 'from-[#57534E] to-[#292524]',
    renderIcon: () => (
      <svg viewBox="0 0 32 32" className="w-7 h-7" fill="none" aria-hidden="true">
        <path
          d="M16 4.8L25.2 8.4V15.7C25.2 21.5 21.4 25.7 16 27.5C10.6 25.7 6.8 21.5 6.8 15.7V8.4L16 4.8Z"
          fill="white"
          fillOpacity="0.96"
        />
        <path
          d="M12.2 16.2L14.9 18.9L20.1 13.3"
          stroke="#D97706"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    ),
  },
];

function isItemActive(route: string, item: MobileAppMenuItem): boolean {
  const pathname = route.split('?')[0] || '/';
  if (item.path === '/') return pathname === '/';
  if (item.matchPrefixes) {
    return item.matchPrefixes.some((p) => pathname.startsWith(p));
  }
  return pathname.startsWith(item.path);
}

/**
 * Reusable 4-Column Mobile App Icon Grid (squircle native app launcher look).
 */
export function MobileAppIconGrid({
  items = MOBILE_APP_ITEMS,
  onSelect,
  showSublabels = false,
}: {
  items?: MobileAppMenuItem[];
  onSelect?: () => void;
  showSublabels?: boolean;
}) {
  const { route, navigate, cart } = useApp();

  return (
    <div className="grid grid-cols-4 gap-x-2 gap-y-4">
      {items.map((item) => {
        const active = isItemActive(route, item);
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              onSelect?.();
              navigate(item.path);
            }}
            className="group flex flex-col items-center justify-start gap-1.5 min-h-[74px] py-0.5 px-0.5 rounded-2xl active:scale-95 transition-transform duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
          >
            <span
              className={`relative w-[54px] h-[54px] sm:w-[58px] sm:h-[58px] rounded-[18px] bg-gradient-to-br ${item.bgClass} flex items-center justify-center shadow-[0_6px_14px_-4px_rgba(30,27,24,0.25)] ring-1 ring-inset ring-white/25 transition-all duration-150 ${
                active
                  ? 'ring-2 ring-orange-500 ring-offset-2 ring-offset-white dark:ring-offset-[#1F1815] scale-[1.04]'
                  : 'group-hover:brightness-105'
              }`}
            >
              {item.renderIcon()}
              {item.showCartBadge && cart.length > 0 && (
                <span className="absolute -top-1.5 -right-1.5 min-w-[20px] h-[20px] px-1 rounded-full bg-[#1E1B18] text-white text-[10px] font-bold tabular-nums flex items-center justify-center ring-2 ring-white dark:ring-[#1F1815]">
                  {cart.length}
                </span>
              )}
            </span>

            <span
              className={`text-[11px] leading-[1.2] text-center tracking-tight line-clamp-2 max-w-[76px] ${
                active
                  ? 'font-bold text-orange-600 dark:text-orange-400'
                  : 'font-semibold text-[#1E1B18] dark:text-orange-50'
              }`}
            >
              {item.label}
            </span>

            {showSublabels && (
              <span className="text-[9.5px] leading-tight text-stone-500 dark:text-stone-400 text-center truncate max-w-[76px] -mt-0.5">
                {item.sublabel}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/**
 * Mobile App-Style Home Screen Launcher (visible on < lg screens at top of HomePage).
 * Immediately greets mobile visitors with a clean 4-column × 4-row app launcher like a native phone app.
 */
export function MobileHomeAppLauncher() {
  const { navigate, dbUser, setAuthModalOpen } = useApp();
  const [quickQuery, setQuickQuery] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = quickQuery.trim();
    navigate(q ? `/templates?search=${encodeURIComponent(q)}` : '/templates');
  };

  return (
    <section
      aria-label="เมนูลัดสไตล์แอปมือถือ"
      className="lg:hidden px-4 pt-4 pb-2"
    >
      <div className="rounded-3xl bg-white dark:bg-[#1F1815] border border-orange-200/80 dark:border-orange-900/40 soft-card p-4 space-y-4">
        {/* Compact App Greeting Header */}
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="font-display font-bold text-base text-[#1E1B18] dark:text-orange-50 leading-tight truncate">
              {dbUser ? `สวัสดี, ${dbUser.name}` : 'เมนูลัด กดแล้วจบ'}
            </p>
            <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">
              16 เมนูพร้อมใช้ · แตะเลือกเหมือนแอปบนมือถือ
            </p>
          </div>
          {!dbUser && (
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="min-h-[36px] px-3 py-1.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-semibold whitespace-nowrap shrink-0 active:scale-95 transition-transform"
            >
              เข้าสู่ระบบ
            </button>
          )}
        </div>

        {/* Native-Style App Search Input */}
        <form onSubmit={handleSubmit} className="relative">
          <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={quickQuery}
            onChange={(e) => setQuickQuery(e.target.value)}
            placeholder="ค้นหาไฟล์ Excel, ภาษีเงินเดือน, บทความ..."
            className="w-full h-11 pl-10 pr-16 rounded-2xl bg-[#FFF7ED] dark:bg-[#2A201B] border border-orange-200/80 dark:border-orange-900/50 text-xs sm:text-sm text-[#1E1B18] dark:text-orange-50 placeholder:text-stone-400 focus:outline-none focus:border-orange-500"
          />
          <button
            type="submit"
            className="absolute right-1.5 top-1/2 -translate-y-1/2 h-8 px-3 rounded-xl bg-[#1E1B18] dark:bg-orange-500 text-white text-[11px] font-semibold"
          >
            ค้นหา
          </button>
        </form>

        {/* 4-Column × 4-Row App Launcher Grid */}
        <MobileAppIconGrid items={MOBILE_APP_ITEMS} />

        {/* Subtle 1-Line Latest HR Article Shortcut */}
        <button
          type="button"
          onClick={() => navigate('/blog/employee-welfare-fund-ewf-2570-how-to-submit')}
          className="w-full pt-3 border-t border-orange-100 dark:border-orange-900/40 flex items-center justify-between gap-2 text-left group min-h-[44px]"
        >
          <div className="min-w-0">
            <p className="text-[10.5px] font-semibold text-orange-600 dark:text-orange-400">
              บทความมาใหม่ · ฟรี 4 ไฟล์ Excel
            </p>
            <p className="text-xs font-medium text-[#1E1B18] dark:text-orange-50 truncate group-hover:text-orange-600">
              วิธีนำส่งกองทุนสงเคราะห์ลูกจ้าง (เริ่ม 1 ม.ค. 70)
            </p>
          </div>
          <ChevronRight className="w-4 h-4 text-stone-400 shrink-0 group-hover:text-orange-600 group-hover:translate-x-0.5 transition-all" />
        </button>
      </div>
    </section>
  );
}

/**
 * Fixed Mobile Bottom Navigation Bar (4 equal columns) + Slide-Up 4-Column App Launcher Sheet.
 * Visible only on mobile/tablet (< lg). Desktop keeps the full top header untouched.
 */
export function MobileBottomNav() {
  const {
    route,
    navigate,
    cart,
    dbUser,
    darkMode,
    toggleDarkMode,
    setAuthModalOpen,
    logout,
  } = useApp();

  const [sheetOpen, setSheetOpen] = useState(false);
  const [filterText, setFilterText] = useState('');

  const pathname = route.split('?')[0] || '/';

  // Allow Navbar menu button (or any component) to open this exact same 4-column bottom sheet
  useEffect(() => {
    const handler = () => setSheetOpen(true);
    window.addEventListener(MOBILE_APP_MENU_EVENT, handler);
    return () => window.removeEventListener(MOBILE_APP_MENU_EVENT, handler);
  }, []);

  // Lock body scroll & support Escape key when bottom sheet is open
  useEffect(() => {
    if (!sheetOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSheetOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [sheetOpen]);

  // Close sheet automatically on route change
  useEffect(() => {
    setSheetOpen(false);
  }, [route]);

  const isHomeActive = !sheetOpen && (pathname === '/' || pathname === '');
  const isTemplatesActive =
    !sheetOpen &&
    (pathname.startsWith('/templates') ||
      pathname.startsWith('/google-sheets') ||
      pathname.startsWith('/excel-templates') ||
      pathname.startsWith('/category/'));
  const isBlogActive = !sheetOpen && pathname.startsWith('/blog');
  const isAllMenuActive =
    sheetOpen || (!isHomeActive && !isTemplatesActive && !isBlogActive);

  const query = filterText.trim().toLowerCase();
  const filteredItems = query
    ? MOBILE_APP_ITEMS.filter(
        (item) =>
          item.label.toLowerCase().includes(query) ||
          item.sublabel.toLowerCase().includes(query)
      )
    : MOBILE_APP_ITEMS;

  const handleSheetSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = filterText.trim();
    if (!q) return;
    if (filteredItems.length === 1) {
      setSheetOpen(false);
      setFilterText('');
      navigate(filteredItems[0].path);
      return;
    }
    setSheetOpen(false);
    setFilterText('');
    navigate(`/templates?search=${encodeURIComponent(q)}`);
  };

  return (
    <>
      {/* Slide-Up 4-Column All-Apps Bottom Sheet */}
      {sheetOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 flex flex-col justify-end no-print"
          role="dialog"
          aria-modal="true"
          aria-label="เมนูทั้งหมด"
        >
          {/* Backdrop */}
          <button
            type="button"
            aria-label="ปิดเมนูทั้งหมด"
            onClick={() => setSheetOpen(false)}
            className="absolute inset-0 bg-black/55 backdrop-blur-xs transition-opacity"
          />

          {/* Sheet Surface */}
          <div className="relative z-10 w-full max-h-[88vh] flex flex-col rounded-t-[28px] bg-white dark:bg-[#1A1411] border-t border-orange-200/80 dark:border-orange-900/50 shadow-2xl animate-slide-up-sheet pb-[env(safe-area-inset-bottom)]">
            {/* Grab Handle */}
            <div className="pt-2.5 pb-1 flex justify-center shrink-0">
              <span className="w-11 h-1.5 rounded-full bg-stone-300 dark:bg-stone-700" />
            </div>

            {/* Sheet Header */}
            <div className="px-5 py-2.5 flex items-center justify-between gap-3 shrink-0">
              <div>
                <h2 className="font-display font-bold text-base text-[#1E1B18] dark:text-orange-50 leading-tight">
                  เมนูทั้งหมด · กดแล้วจบ
                </h2>
                <p className="text-[11px] text-stone-500 dark:text-stone-400">
                  เลือกเปิดใช้งานได้ทุกหมวด ({MOBILE_APP_ITEMS.length} เมนู)
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={toggleDarkMode}
                  aria-label={darkMode ? 'สลับเป็นโหมดสว่าง' : 'สลับเป็นโหมดมืด'}
                  className="min-w-[40px] min-h-[40px] rounded-xl bg-[#FFF7ED] dark:bg-[#2A201B] border border-orange-200/80 dark:border-orange-900/50 flex items-center justify-center text-stone-700 dark:text-amber-300"
                >
                  {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => setSheetOpen(false)}
                  aria-label="ปิดหน้าต่างเมนู"
                  className="min-w-[40px] min-h-[40px] rounded-xl bg-stone-100 dark:bg-[#2A201B] flex items-center justify-center text-stone-600 dark:text-stone-300"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Quick Filter / Template Search */}
            <form onSubmit={handleSheetSearchSubmit} className="px-5 pb-3 shrink-0">
              <div className="relative">
                <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={filterText}
                  onChange={(e) => setFilterText(e.target.value)}
                  placeholder="พิมพ์กรองเมนู หรือกด Enter ค้นหาเทมเพลต..."
                  className="w-full h-10 pl-10 pr-9 rounded-2xl bg-[#FFF7ED] dark:bg-[#261D18] border border-orange-200 dark:border-orange-900/50 text-xs text-[#1E1B18] dark:text-orange-50 placeholder:text-stone-400 focus:outline-none focus:border-orange-500"
                />
                {filterText && (
                  <button
                    type="button"
                    onClick={() => setFilterText('')}
                    aria-label="ล้างคำค้นหา"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600 p-1"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </form>

            {/* Scrollable 4-Column Icon Grid */}
            <div className="px-4 py-2 overflow-y-auto flex-1">
              {filteredItems.length > 0 ? (
                <MobileAppIconGrid
                  items={filteredItems}
                  showSublabels
                  onSelect={() => {
                    setSheetOpen(false);
                    setFilterText('');
                  }}
                />
              ) : (
                <div className="py-8 text-center space-y-3">
                  <p className="text-sm text-stone-500 dark:text-stone-400">
                    ไม่พบเมนูที่ตรงกับ “{filterText}”
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      const q = filterText.trim();
                      setSheetOpen(false);
                      setFilterText('');
                      navigate(`/templates?search=${encodeURIComponent(q)}`);
                    }}
                    className="px-4 py-2.5 rounded-xl bg-orange-500 text-white text-xs font-semibold"
                  >
                    ค้นหาในคลังเทมเพลตแทน
                  </button>
                </div>
              )}
            </div>

            {/* Pinned Account Bar at Bottom of Sheet */}
            <div className="px-5 py-3.5 border-t border-orange-100 dark:border-orange-900/40 bg-[#FFFDF9] dark:bg-[#14100E]/80 shrink-0">
              {dbUser ? (
                <div className="flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setSheetOpen(false);
                      navigate('/dashboard');
                    }}
                    className="flex items-center gap-2.5 min-w-0 text-left flex-1"
                  >
                    {dbUser.avatar ? (
                      <img
                        src={dbUser.avatar}
                        alt={dbUser.name}
                        referrerPolicy="no-referrer"
                        className="w-9 h-9 rounded-full object-cover border border-orange-300 shrink-0"
                      />
                    ) : (
                      <span className="w-9 h-9 rounded-full bg-orange-100 dark:bg-orange-950/60 flex items-center justify-center shrink-0">
                        <User className="w-4 h-4 text-orange-600" />
                      </span>
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#1E1B18] dark:text-orange-50 truncate">
                        {dbUser.name}
                      </p>
                      <p className="text-[11px] text-stone-500 dark:text-stone-400 truncate">
                        {dbUser.email}
                      </p>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSheetOpen(false);
                      logout();
                    }}
                    className="min-h-[40px] px-3 rounded-xl border border-rose-200 dark:border-rose-900/50 text-rose-600 dark:text-rose-400 text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    ออก
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setSheetOpen(false);
                    setAuthModalOpen(true);
                  }}
                  className="w-full h-11 rounded-2xl bg-orange-500 hover:bg-orange-600 text-white text-sm font-semibold active:scale-[0.99] transition-all"
                >
                  เข้าสู่ระบบ Gmail / สมัครสมาชิกฟรี
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Fixed 4-Column Bottom Navigation Bar (Mobile & Tablet < lg) */}
      <nav
        aria-label="เมนูหลักด้านล่างสำหรับมือถือ"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 no-print bg-white/95 dark:bg-[#1A1411]/95 backdrop-blur-lg border-t border-orange-200/80 dark:border-orange-900/50 shadow-[0_-4px_20px_rgba(30,27,24,0.07)] dark:shadow-[0_-4px_24px_rgba(0,0,0,0.45)] pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-4 h-16 max-w-xl mx-auto px-1">
          {/* Tab 1: หน้าแรก */}
          <button
            type="button"
            onClick={() => {
              setSheetOpen(false);
              navigate('/');
            }}
            aria-current={isHomeActive ? 'page' : undefined}
            className="relative flex flex-col items-center justify-center gap-0.5 min-h-[48px] active:scale-95 transition-transform focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-orange-500"
          >
            {isHomeActive && (
              <span className="absolute top-0 w-9 h-[3px] rounded-b-full bg-orange-500" />
            )}
            <span
              className={`w-10 h-7 rounded-xl flex items-center justify-center transition-colors ${
                isHomeActive
                  ? 'bg-orange-100 dark:bg-orange-950/70 text-orange-600 dark:text-orange-400'
                  : 'text-stone-500 dark:text-stone-400'
              }`}
            >
              <svg viewBox="0 0 24 24" className="w-[21px] h-[21px]" fill="none" aria-hidden="true">
                <path
                  d="M4 10.6L12 4L20 10.6V19C20 20.1 19.1 21 18 21H14.6V15.5C14.6 14.7 13.9 14 13.1 14H10.9C10.1 14 9.4 14.7 9.4 15.5V21H6C4.9 21 4 20.1 4 19V10.6Z"
                  fill={isHomeActive ? 'currentColor' : 'none'}
                  fillOpacity={isHomeActive ? 0.18 : 0}
                  stroke="currentColor"
                  strokeWidth={isHomeActive ? 2.1 : 1.8}
                  strokeLinejoin="round"
                />
              </svg>
            </span>
            <span
              className={`text-[10.5px] leading-none tracking-tight whitespace-nowrap ${
                isHomeActive
                  ? 'font-bold text-orange-600 dark:text-orange-400'
                  : 'font-medium text-stone-600 dark:text-stone-400'
              }`}
            >
              หน้าแรก
            </span>
          </button>

          {/* Tab 2: เทมเพลต */}
          <button
            type="button"
            onClick={() => {
              setSheetOpen(false);
              navigate('/templates');
            }}
            aria-current={isTemplatesActive ? 'page' : undefined}
            className="relative flex flex-col items-center justify-center gap-0.5 min-h-[48px] active:scale-95 transition-transform focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-orange-500"
          >
            {isTemplatesActive && (
              <span className="absolute top-0 w-9 h-[3px] rounded-b-full bg-emerald-600" />
            )}
            <span
              className={`w-10 h-7 rounded-xl flex items-center justify-center transition-colors ${
                isTemplatesActive
                  ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400'
                  : 'text-stone-500 dark:text-stone-400'
              }`}
            >
              <svg viewBox="0 0 24 24" className="w-[21px] h-[21px]" fill="none" aria-hidden="true">
                <rect
                  x="4.5"
                  y="3.5"
                  width="15"
                  height="17"
                  rx="2.6"
                  fill={isTemplatesActive ? 'currentColor' : 'none'}
                  fillOpacity={isTemplatesActive ? 0.18 : 0}
                  stroke="currentColor"
                  strokeWidth={isTemplatesActive ? 2.1 : 1.8}
                />
                <path
                  d="M4.5 9.2H19.5M4.5 14.5H19.5M10.5 9.2V20.5"
                  stroke="currentColor"
                  strokeWidth="1.7"
                />
              </svg>
            </span>
            <span
              className={`text-[10.5px] leading-none tracking-tight whitespace-nowrap ${
                isTemplatesActive
                  ? 'font-bold text-emerald-700 dark:text-emerald-400'
                  : 'font-medium text-stone-600 dark:text-stone-400'
              }`}
            >
              เทมเพลต
            </span>
          </button>

          {/* Tab 3: บทความ */}
          <button
            type="button"
            onClick={() => {
              setSheetOpen(false);
              navigate('/blog');
            }}
            aria-current={isBlogActive ? 'page' : undefined}
            className="relative flex flex-col items-center justify-center gap-0.5 min-h-[48px] active:scale-95 transition-transform focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-orange-500"
          >
            {isBlogActive && (
              <span className="absolute top-0 w-9 h-[3px] rounded-b-full bg-rose-600" />
            )}
            <span
              className={`w-10 h-7 rounded-xl flex items-center justify-center transition-colors ${
                isBlogActive
                  ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400'
                  : 'text-stone-500 dark:text-stone-400'
              }`}
            >
              <svg viewBox="0 0 24 24" className="w-[21px] h-[21px]" fill="none" aria-hidden="true">
                <path
                  d="M5 5.5C5 4.4 5.9 3.5 7 3.5H17C18.1 3.5 19 4.4 19 5.5V18.5C19 19.6 18.1 20.5 17 20.5H7C5.9 20.5 5 19.6 5 18.5V5.5Z"
                  fill={isBlogActive ? 'currentColor' : 'none'}
                  fillOpacity={isBlogActive ? 0.18 : 0}
                  stroke="currentColor"
                  strokeWidth={isBlogActive ? 2.1 : 1.8}
                />
                <path
                  d="M8.5 8.5H15.5M8.5 12H15.5M8.5 15.5H12.5"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
              </svg>
            </span>
            <span
              className={`text-[10.5px] leading-none tracking-tight whitespace-nowrap ${
                isBlogActive
                  ? 'font-bold text-rose-600 dark:text-rose-400'
                  : 'font-medium text-stone-600 dark:text-stone-400'
              }`}
            >
              บทความ
            </span>
          </button>

          {/* Tab 4: เมนูทั้งหมด (opens 4-column App Launcher Bottom Sheet) */}
          <button
            type="button"
            onClick={() => setSheetOpen((prev) => !prev)}
            aria-expanded={sheetOpen}
            className="relative flex flex-col items-center justify-center gap-0.5 min-h-[48px] active:scale-95 transition-transform focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-orange-500"
          >
            {isAllMenuActive && (
              <span className="absolute top-0 w-9 h-[3px] rounded-b-full bg-orange-500" />
            )}
            <span
              className={`relative w-10 h-7 rounded-xl flex items-center justify-center transition-colors ${
                isAllMenuActive
                  ? 'bg-orange-100 dark:bg-orange-950/70 text-orange-600 dark:text-orange-400'
                  : 'text-stone-500 dark:text-stone-400'
              }`}
            >
              <svg viewBox="0 0 24 24" className="w-[21px] h-[21px]" fill="none" aria-hidden="true">
                <rect
                  x="4"
                  y="4"
                  width="6.8"
                  height="6.8"
                  rx="2"
                  fill={isAllMenuActive ? 'currentColor' : 'none'}
                  fillOpacity={isAllMenuActive ? 0.25 : 0}
                  stroke="currentColor"
                  strokeWidth={isAllMenuActive ? 2.1 : 1.8}
                />
                <rect
                  x="13.2"
                  y="4"
                  width="6.8"
                  height="6.8"
                  rx="2"
                  fill={isAllMenuActive ? 'currentColor' : 'none'}
                  fillOpacity={isAllMenuActive ? 0.25 : 0}
                  stroke="currentColor"
                  strokeWidth={isAllMenuActive ? 2.1 : 1.8}
                />
                <rect
                  x="4"
                  y="13.2"
                  width="6.8"
                  height="6.8"
                  rx="2"
                  fill={isAllMenuActive ? 'currentColor' : 'none'}
                  fillOpacity={isAllMenuActive ? 0.25 : 0}
                  stroke="currentColor"
                  strokeWidth={isAllMenuActive ? 2.1 : 1.8}
                />
                <rect
                  x="13.2"
                  y="13.2"
                  width="6.8"
                  height="6.8"
                  rx="2"
                  fill={isAllMenuActive ? 'currentColor' : 'none'}
                  fillOpacity={isAllMenuActive ? 0.25 : 0}
                  stroke="currentColor"
                  strokeWidth={isAllMenuActive ? 2.1 : 1.8}
                />
              </svg>
              {cart.length > 0 && (
                <span className="absolute -top-1 right-0.5 min-w-[16px] h-[16px] px-1 rounded-full bg-orange-500 text-white text-[9px] font-bold tabular-nums flex items-center justify-center">
                  {cart.length}
                </span>
              )}
            </span>
            <span
              className={`text-[10.5px] leading-none tracking-tight whitespace-nowrap ${
                isAllMenuActive
                  ? 'font-bold text-orange-600 dark:text-orange-400'
                  : 'font-medium text-stone-600 dark:text-stone-400'
              }`}
            >
              เมนูทั้งหมด
            </span>
          </button>
        </div>
      </nav>
    </>
  );
}
