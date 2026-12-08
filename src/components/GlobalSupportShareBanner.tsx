import React, { useMemo, useState } from 'react';
import { Coffee, Maximize2, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { SocialShareLikeBar } from './SocialShareLikeBar';

const DEFAULT_PROMPTPAY_QR = '/assets/aistudio/Untitled_e84a513c.jpg';

const ROUTE_TITLES: Array<{ match: (path: string) => boolean; title: string }> = [
  { match: (p) => p === '/' || p === '', title: 'กดแล้วจบ (Kodraewjob) — ศูนย์รวมเทมเพลต Excel ฟรี ระบบ ERP และตลาดความรู้' },
  { match: (p) => p.startsWith('/payroll-tax') || p.startsWith('/tax-knowledge'), title: 'ตลาดความรู้ภาษีหัก ณ ที่จ่ายเงินเดือนพนักงาน & ภาษีชาวต่างชาติ (Gross-Up) — กดแล้วจบ' },
  { match: (p) => p.startsWith('/excel-templates') || p.startsWith('/project-'), title: 'คลังเทมเพลต Excel & Word ฟรี 110+ แบบ ครบทุกสายงาน — กดแล้วจบ' },
  { match: (p) => p.startsWith('/google-sheets'), title: 'เทมเพลตตารางเวลาทำงาน Google Sheets & Excel ฟรี — กดแล้วจบ' },
  { match: (p) => p.startsWith('/templates'), title: 'เทมเพลต Excel พร้อมใช้สำหรับธุรกิจและ HR — กดแล้วจบ' },
  { match: (p) => p.startsWith('/blog'), title: 'บทความความรู้ไอที Excel และคู่มือทำงาน — กดแล้วจบ' },
  { match: (p) => p.startsWith('/webapps-demo'), title: 'ตัวอย่าง Web App 10 ระบบทดลองใช้ฟรี — กดแล้วจบ' },
  { match: (p) => p.startsWith('/learn'), title: 'เรียนรู้ 50 สูตร Excel ภาษาไทยใช้จริง — กดแล้วจบ' },
  { match: (p) => p.startsWith('/webapp'), title: 'ระบบ Web App ERP 20 โมดูลสำหรับธุรกิจ — กดแล้วจบ' },
  { match: (p) => p.startsWith('/forum'), title: 'ฟอรั่มชุมชนคนใช้ Excel และระบบงานดิจิทัล — กดแล้วจบ' },
  { match: (p) => p.startsWith('/pricing'), title: 'แพ็กเกจและราคาสมาชิกรายปี — กดแล้วจบ' },
  { match: (p) => p.startsWith('/solve'), title: 'AI แก้โจทย์ Excel และระบบงาน — กดแล้วจบ' },
  { match: (p) => p.startsWith('/contact'), title: 'ติดต่อทีมงาน กดแล้วจบ (Kodraewjob)' },
  { match: (p) => p.startsWith('/coffee'), title: 'สนับสนุนค่ากาแฟผู้พัฒนา — กดแล้วจบ' },
];

export interface GlobalSupportShareBannerProps {
  /** 'home-featured' renders prominently right inside HomePage; 'site-footer' wraps in page container above Footer */
  variant?: 'home-featured' | 'site-footer';
}

export const GlobalSupportShareBanner: React.FC<GlobalSupportShareBannerProps> = ({
  variant = 'site-footer',
}) => {
  const { route, navigate, getQrUrl, showToast } = useApp();
  const [zoomOpen, setZoomOpen] = useState(false);

  const pathname = (route || '/').split('?')[0] || '/';

  const shareTitle = useMemo(() => {
    const matched = ROUTE_TITLES.find((entry) => entry.match(pathname));
    return matched ? matched.title : 'กดแล้วจบ (Kodraewjob) — คลังเทมเพลต Excel ฟรีและตลาดความรู้';
  }, [pathname]);

  // Skip rendering on back-office admin screens
  if (variant === 'site-footer' && pathname.startsWith('/admin')) {
    return null;
  }

  const qrSrc = getQrUrl('promptpay', DEFAULT_PROMPTPAY_QR);

  const cardBody = (
    <div className="rounded-3xl bg-white dark:bg-[#1F1815] border border-orange-200/85 dark:border-orange-900/45 soft-card p-5 sm:p-7 lg:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
      {/* Left: Message + Persistent Like & Social Share Bar */}
      <div className="space-y-4 flex-1 min-w-0">
        <div className="space-y-1.5">
          <p className="text-xs font-semibold text-orange-600 dark:text-orange-400 inline-flex items-center gap-1.5">
            <Coffee className="w-4 h-4 shrink-0" />
            <span>แบ่งปันความรู้ &amp; สนับสนุนผู้พัฒนา · กดแล้วจบ</span>
          </p>
          <h2 className="font-display font-bold text-lg sm:text-xl lg:text-2xl text-[#1E1B18] dark:text-orange-50 leading-snug [text-wrap:balance]">
            หากเป็นประโยชน์ ช่วยกดไลค์ กดแชร์ และสนับสนุนเพจค่ากาแฟได้ที่คิวอาร์โค้ด
          </h2>
          <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-300 leading-relaxed max-w-2xl">
            ทุกกำลังใจและการแชร์ต่อช่วยให้เราพัฒนาไฟล์ Excel ตัวอย่าง บทความความรู้ และเครื่องมือคำนวณฟรีอัปเดตให้ใช้งานกันต่อเนื่องครับ
          </p>
        </div>

        <div className="pt-1">
          <SocialShareLikeBar
            itemKey="site-kodraewjob-support"
            shareTitle={shareTitle}
            sharePath={pathname}
            baseLikes={28}
            promptLabel="ถูกใจ & แชร์:"
            size="md"
            showCopyLink
          />
        </div>
      </div>

      {/* Right: Clean Scannable Coffee Support QR Code (no phone number underneath per prior request) */}
      <div className="flex items-center gap-4 lg:flex-col lg:items-center lg:text-center shrink-0 pt-4 lg:pt-0 lg:pl-7 border-t lg:border-t-0 lg:border-l border-orange-100 dark:border-orange-900/40">
        <button
          type="button"
          onClick={() => setZoomOpen(true)}
          aria-label="ขยายคิวอาร์โค้ดสนับสนุนค่ากาแฟ"
          className="group relative rounded-2xl bg-white p-2.5 border border-orange-200 shadow-sm hover:border-orange-500 transition-colors shrink-0"
        >
          <img
            src={qrSrc}
            alt="คิวอาร์โค้ดสนับสนุนค่ากาแฟ กดแล้วจบ"
            referrerPolicy="no-referrer"
            className="w-24 h-24 sm:w-28 sm:h-28 object-contain"
          />
          <span className="absolute bottom-1.5 right-1.5 p-1 rounded-md bg-stone-900/75 text-white opacity-0 group-hover:opacity-100 transition-opacity">
            <Maximize2 className="w-3 h-3" />
          </span>
        </button>

        <div className="space-y-1.5 text-left lg:text-center">
          <p className="font-display font-bold text-xs sm:text-sm text-[#1E1B18] dark:text-orange-50">
            สแกนสนับสนุนค่ากาแฟ
          </p>
          <p className="text-[11px] text-stone-500 dark:text-stone-400 leading-snug">
            สแกนผ่านแอปธนาคารใดก็ได้
            <br className="hidden lg:inline" /> (กดที่ภาพเพื่อขยาย)
          </p>
          <div className="flex flex-wrap lg:justify-center gap-2 pt-0.5">
            <button
              type="button"
              onClick={() => navigate('/coffee')}
              className="text-[11px] font-semibold text-orange-600 dark:text-orange-400 hover:underline"
            >
              หน้าเลี้ยงกาแฟ →
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {variant === 'home-featured' ? (
        <div className="mt-8 sm:mt-10">{cardBody}</div>
      ) : (
        <section
          aria-label="ถูกใจ แชร์ และสนับสนุนค่ากาแฟ"
          className="max-w-7xl 2xl:max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 pt-4 pb-10 sm:pb-12 w-full"
        >
          {cardBody}
        </section>
      )}

      {/* Zoom QR Modal */}
      {zoomOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setZoomOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-3xl bg-white dark:bg-[#1F1815] border border-orange-200 dark:border-orange-900/50 p-6 text-center space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-display font-bold text-[#1E1B18] dark:text-orange-50 inline-flex items-center gap-1.5">
                <Coffee className="w-4 h-4 text-orange-500" />
                สนับสนุนค่ากาแฟ
              </span>
              <button
                type="button"
                aria-label="ปิดหน้าต่างคิวอาร์โค้ด"
                onClick={() => setZoomOpen(false)}
                className="p-1.5 rounded-xl text-stone-500 hover:bg-stone-100 dark:hover:bg-[#2A201B]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="rounded-2xl bg-white p-4 border border-orange-200 inline-block mx-auto">
              <img
                src={qrSrc}
                alt="คิวอาร์โค้ดสนับสนุนค่ากาแฟ กดแล้วจบ"
                referrerPolicy="no-referrer"
                className="w-60 h-60 object-contain"
              />
            </div>

            <p className="text-xs text-stone-600 dark:text-stone-300">
              สแกนผ่านแอปธนาคารใดก็ได้ ขอบคุณทุกกำลังใจครับ
            </p>

            <div className="flex items-center justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setZoomOpen(false);
                  showToast({
                    type: 'success',
                    title: 'ขอบคุณสำหรับกำลังใจครับ!',
                    description: 'ขอให้ใช้งานเทมเพลตและบทความได้อย่างราบรื่นครับ',
                  });
                }}
                className="px-4 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-semibold"
              >
                โอนสนับสนุนแล้ว
              </button>
              <button
                type="button"
                onClick={() => setZoomOpen(false)}
                className="px-4 py-2 rounded-xl border border-stone-200 dark:border-orange-900/50 text-xs font-semibold text-stone-700 dark:text-stone-300"
              >
                ปิด
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
