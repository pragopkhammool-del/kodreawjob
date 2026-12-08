import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Calculator,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Copy,
  Download,
  Eye,
  FileSpreadsheet,
  Globe2,
  Info,
  RotateCcw,
  Scale,
  Search,
  ShieldAlert,
  ShieldCheck,
  TableProperties,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { resolveApiUrl } from '../lib/catalogClient';
import { CompactLikeButton, SocialShareLikeBar } from '../components/SocialShareLikeBar';
import { ExpatGrossUpCalculator } from '../components/ExpatGrossUpCalculator';
import { WithholdingTaxSummaryTable } from '../components/WithholdingTaxSummaryTable';
import {
  ALLOWANCE_TABLE,
  calculateProgressiveTax,
  COMPLIANCE_DEADLINES,
  FOREIGN_GROSSUP_RATES,
  FREE_PAYROLL_EXCEL_TEMPLATES,
  FreePayrollExcelTemplate,
  KNOWLEDGE_MODULES,
  KnowledgeCategory,
  KnowledgeModule,
  LABOR_LAW_SEC76_RULES,
  SEVERANCE_TIERS,
  TAX_FAQ_ITEMS,
  TAX_HUB_IMAGES,
  THAI_TAX_BRACKETS,
} from '../data/payrollTaxKnowledgeData';

type LegalRefTab = 'sec76' | 'brackets' | 'allowances' | 'severance' | 'calendar' | 'expat';

function formatBaht(val: number, decimals = 2): string {
  return val.toLocaleString('th-TH', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

function escapeXml(str: string): string {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function triggerSpreadsheetFallback(title: string, columns: string[], rows: string[][], filename: string) {
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
 <Styles>
  <Style ss:ID="Title"><Font ss:Bold="1" ss:Size="13" ss:Color="#1E1B18"/></Style>
  <Style ss:ID="Header"><Font ss:Bold="1" ss:Color="#FFFFFF"/><Interior ss:Color="#EA580C" ss:Pattern="Solid"/></Style>
 </Styles>
 <Worksheet ss:Name="Payroll_Tax_Sample">
  <Table>
   <Row><Cell ss:StyleID="Title"><Data ss:Type="String">${escapeXml(title)}</Data></Cell></Row>
   <Row><Cell><Data ss:Type="String">ตลาดความรู้ภาษีเงินเดือน · กดแล้วจบ (Kodraewjob)</Data></Cell></Row>
   <Row/>
   <Row>${columns.map((c) => `<Cell ss:StyleID="Header"><Data ss:Type="String">${escapeXml(c)}</Data></Cell>`).join('')}</Row>
   ${rows
     .map(
       (r) =>
         `<Row>${r
           .map((v) => {
             const numeric = Number(String(v).replace(/,/g, ''));
             if (v !== '' && !Number.isNaN(numeric) && /^-?[\d,]+(\.\d+)?$/.test(String(v).trim())) {
               return `<Cell><Data ss:Type="Number">${numeric}</Data></Cell>`;
             }
             return `<Cell><Data ss:Type="String">${escapeXml(v)}</Data></Cell>`;
           })
           .join('')}</Row>`
     )
     .join('\n   ')}
  </Table>
 </Worksheet>
</Workbook>`;

  const blob = new Blob([xml], { type: 'application/vnd.ms-excel;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.replace(/\.xlsx$/i, '.xls');
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function ResilientPhoto({
  src,
  alt,
  className,
  fallbackTitle,
}: {
  src: string;
  alt: string;
  className: string;
  fallbackTitle: string;
}) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-orange-100 via-amber-50 to-stone-100 dark:from-[#2A201B] dark:to-[#1A120F] text-orange-800 dark:text-orange-200 p-8 text-center ${className}`}
      >
        <Scale className="w-10 h-10 mb-3 opacity-80" />
        <p className="font-display font-semibold text-sm max-w-xs">{fallbackTitle}</p>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

export function PayrollTaxKnowledgePage() {
  const { route, navigate, showToast, trackLinkClick } = useApp();

  // ===== Simulator Mode & State =====
  const resolveInitialMode = (currentRoute: string): 'summary-table' | 'thai-payroll' | 'expat-grossup' => {
    const query = currentRoute.split('?')[1] || '';
    if (query.includes('mode=expat')) return 'expat-grossup';
    if (query.includes('mode=thai')) return 'thai-payroll';
    return 'summary-table';
  };

  const [simulatorMode, setSimulatorMode] = useState<'summary-table' | 'thai-payroll' | 'expat-grossup'>(() => {
    if (typeof window !== 'undefined') {
      return resolveInitialMode(`${window.location.pathname}${window.location.search}`);
    }
    return 'summary-table';
  });

  useEffect(() => {
    const query = route.split('?')[1] || '';
    const pathname = route.split('?')[0] || '';
    if (query.includes('mode=expat')) {
      setSimulatorMode('expat-grossup');
    } else if (query.includes('mode=thai')) {
      setSimulatorMode('thai-payroll');
    } else if (
      pathname === '/wht-calculator' ||
      pathname === '/withholding-tax' ||
      query.includes('mode=summary') ||
      query.includes('mode=table')
    ) {
      setSimulatorMode('summary-table');
    }
  }, [route]);
  const [salary, setSalary] = useState<number>(35000);
  const [otAmount, setOtAmount] = useState<number>(0);
  const [bonusAmount, setBonusAmount] = useState<number>(0);
  const [ssoCeiling, setSsoCeiling] = useState<17500 | 15000>(17500);
  const [pvdRate, setPvdRate] = useState<number>(5);
  const [hasSpouse, setHasSpouse] = useState<boolean>(false);
  const [childrenCount, setChildrenCount] = useState<number>(0);
  const [parentsCount, setParentsCount] = useState<number>(0);
  const [extraAllowance, setExtraAllowance] = useState<number>(0);
  const [consentDeduction, setConsentDeduction] = useState<number>(0);
  const [exportingCustom, setExportingCustom] = useState<boolean>(false);

  // ===== Knowledge Market State =====
  const [knowledgeFilter, setKnowledgeFilter] = useState<'ทั้งหมด' | KnowledgeCategory>('ทั้งหมด');
  const [knowledgeSearch, setKnowledgeSearch] = useState<string>('');
  const [activeModule, setActiveModule] = useState<KnowledgeModule | null>(null);

  // ===== Legal Reference Tab State =====
  const [legalTab, setLegalTab] = useState<LegalRefTab>('sec76');

  // ===== Free Excel Templates State =====
  const [excelFilter, setExcelFilter] = useState<'ทั้งหมด' | FreePayrollExcelTemplate['category']>('ทั้งหมด');
  const [previewTemplate, setPreviewTemplate] = useState<FreePayrollExcelTemplate | null>(null);
  const [downloadingSlug, setDownloadingSlug] = useState<string | null>(null);
  const [downloadCounts, setDownloadCounts] = useState<Record<string, number>>(() =>
    Object.fromEntries(FREE_PAYROLL_EXCEL_TEMPLATES.map((t) => [t.slug, t.downloads]))
  );

  // ===== UI Helpers =====
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  // ===== Live Tax & Labor Law Calculations =====
  const calc = useMemo(() => {
    const safeSalary = Math.max(0, salary);
    const safeOt = Math.max(0, otAmount);
    const safeBonus = Math.max(0, bonusAmount);
    const extraPayThisMonth = safeOt + safeBonus;

    // 1. ประกันสังคม ม.33 (5% ของฐานค่าจ้าง ขั้นต่ำ 1,650 สูงสุดตามเพดาน)
    const monthlySso =
      safeSalary > 0 ? Math.round(Math.min(Math.max(safeSalary, 1650), ssoCeiling) * 0.05) : 0;
    const annualSso = monthlySso * 12;

    // 2. กองทุนสำรองเลี้ยงชีพ (PVD)
    const monthlyPvd = Math.round(safeSalary * (pvdRate / 100) * 100) / 100;
    const annualPvdDeductible = Math.min(monthlyPvd * 12, 500000);

    // 3. ค่าลดหย่อนรวมทั้งปี
    const personalAllowance = 60000;
    const spouseAllowance = hasSpouse ? 60000 : 0;
    const childAllowance = childrenCount * 30000;
    const parentAllowance = parentsCount * 30000;
    const otherAllowancesWithoutSsoPvd =
      spouseAllowance + childAllowance + parentAllowance + Math.max(0, extraAllowance);
    const totalAnnualAllowances =
      personalAllowance + otherAllowancesWithoutSsoPvd + annualSso + annualPvdDeductible;

    // 4. เงินได้ประจำทั้งปี (วิธี ม.50(1))
    const annualBaseIncome = safeSalary * 12;
    const baseExpense = Math.min(annualBaseIncome * 0.5, 100000);
    const netAnnualBase = Math.max(0, annualBaseIncome - baseExpense - totalAnnualAllowances);
    const baseTaxResult = calculateProgressiveTax(netAnnualBase);
    const monthlyBaseTax = Math.round((baseTaxResult.totalTax / 12) * 100) / 100;

    // 5. กรณีมีรายได้พิเศษเดือนนี้ (OT + โบนัส) — วิธีผลต่างตาม ป.96/2543
    const annualWithExtra = annualBaseIncome + extraPayThisMonth;
    const extraExpense = Math.min(annualWithExtra * 0.5, 100000);
    const netAnnualWithExtra = Math.max(0, annualWithExtra - extraExpense - totalAnnualAllowances);
    const withExtraTaxResult = calculateProgressiveTax(netAnnualWithExtra);
    const incrementalExtraTax = Math.max(
      0,
      Math.round((withExtraTaxResult.totalTax - baseTaxResult.totalTax) * 100) / 100
    );

    const totalTaxThisMonth = Math.round((monthlyBaseTax + incrementalExtraTax) * 100) / 100;
    const grossThisMonth = safeSalary + extraPayThisMonth;
    const totalDeductionsThisMonth =
      totalTaxThisMonth + monthlySso + monthlyPvd + Math.max(0, consentDeduction);
    const netPayThisMonth = Math.max(0, Math.round((grossThisMonth - totalDeductionsThisMonth) * 100) / 100);

    // 6. ตรวจเพดานการหักตาม พ.ร.บ. คุ้มครองแรงงาน ม.76 (เฉพาะข้อ 2-5: PVD + หักตามยินยอม)
    const sec76GroupTotal = monthlyPvd + Math.max(0, consentDeduction);
    const sec76Ratio = grossThisMonth > 0 ? (sec76GroupTotal / grossThisMonth) * 100 : 0;
    const singleItemExceeds10 =
      grossThisMonth > 0 &&
      (monthlyPvd / grossThisMonth > 0.1 || Math.max(0, consentDeduction) / grossThisMonth > 0.1);
    const groupExceeds20 = sec76Ratio > 20;

    const effectiveTaxRate =
      grossThisMonth > 0 ? (totalTaxThisMonth / grossThisMonth) * 100 : 0;

    return {
      monthlySso,
      annualSso,
      monthlyPvd,
      annualPvdDeductible,
      otherAllowancesWithoutSsoPvd,
      totalAnnualAllowances,
      annualBaseIncome,
      baseExpense,
      netAnnualBase,
      annualBaseTax: baseTaxResult.totalTax,
      monthlyBaseTax,
      annualWithExtra,
      netAnnualWithExtra,
      annualWithExtraTax: withExtraTaxResult.totalTax,
      incrementalExtraTax,
      totalTaxThisMonth,
      grossThisMonth,
      totalDeductionsThisMonth,
      netPayThisMonth,
      effectiveTaxRate,
      marginalRate: withExtraTaxResult.marginalRate * 100,
      breakdown: withExtraTaxResult.breakdown,
      sec76GroupTotal,
      sec76Ratio,
      singleItemExceeds10,
      groupExceeds20,
      extraPayThisMonth,
    };
  }, [
    salary,
    otAmount,
    bonusAmount,
    ssoCeiling,
    pvdRate,
    hasSpouse,
    childrenCount,
    parentsCount,
    extraAllowance,
    consentDeduction,
  ]);

  const filteredModules = useMemo(() => {
    const q = knowledgeSearch.trim().toLowerCase();
    return KNOWLEDGE_MODULES.filter((m) => {
      const catOk = knowledgeFilter === 'ทั้งหมด' || m.category === knowledgeFilter;
      const qOk =
        !q ||
        m.title.toLowerCase().includes(q) ||
        m.subtitle.toLowerCase().includes(q) ||
        m.legalRef.toLowerCase().includes(q) ||
        m.keyTakeaways.some((k) => k.toLowerCase().includes(q));
      return catOk && qOk;
    });
  }, [knowledgeFilter, knowledgeSearch]);

  const filteredExcel = useMemo(() => {
    if (excelFilter === 'ทั้งหมด') return FREE_PAYROLL_EXCEL_TEMPLATES;
    return FREE_PAYROLL_EXCEL_TEMPLATES.filter((t) => t.category === excelFilter);
  }, [excelFilter]);

  const handleCopyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      showToast({ type: 'success', title: 'คัดลอกสูตร Excel แล้ว' });
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      showToast({ type: 'info', title: 'กรุณาเลือกข้อความเพื่อคัดลอกด้วยตนเอง' });
    }
  };

  const handleDownloadTemplate = async (tpl: FreePayrollExcelTemplate) => {
    setDownloadingSlug(tpl.slug);
    trackLinkClick(`tax-excel-${tpl.slug}`, `ดาวน์โหลดฟรี: ${tpl.title}`, `/api/payroll-tax-templates/${tpl.slug}/download`);
    try {
      const res = await fetch(resolveApiUrl(`/api/payroll-tax-templates/${encodeURIComponent(tpl.slug)}/download`));
      const ct = (res.headers.get('content-type') || '').toLowerCase();
      if (res.ok && (ct.includes('spreadsheetml') || ct.includes('octet-stream'))) {
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = tpl.filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
      } else {
        triggerSpreadsheetFallback(tpl.title, tpl.columnsPreview, tpl.sampleRows, tpl.filename);
      }
      setDownloadCounts((prev) => ({ ...prev, [tpl.slug]: (prev[tpl.slug] || tpl.downloads) + 1 }));
      showToast({
        type: 'success',
        title: `ดาวน์โหลด "${tpl.filename}" สำเร็จ`,
        description: 'ไฟล์มีสูตรคำนวณจริง พร้อมเปิดใช้งานใน Microsoft Excel และ Google Sheets',
      });
    } catch {
      triggerSpreadsheetFallback(tpl.title, tpl.columnsPreview, tpl.sampleRows, tpl.filename);
      setDownloadCounts((prev) => ({ ...prev, [tpl.slug]: (prev[tpl.slug] || tpl.downloads) + 1 }));
      showToast({
        type: 'success',
        title: `ดาวน์โหลดไฟล์ตัวอย่างสำเร็จ`,
        description: 'สามารถเปิดแก้ไขใน Microsoft Excel หรือนำเข้า Google Sheets ได้ทันที',
      });
    } finally {
      setDownloadingSlug(null);
    }
  };

  const handleExportCustomCalc = async () => {
    setExportingCustom(true);
    const params = new URLSearchParams({
      salary: String(salary),
      ot: String(otAmount),
      bonus: String(bonusAmount),
      ssoCeiling: String(ssoCeiling),
      pvdRate: String(pvdRate),
      otherAllowances: String(calc.otherAllowancesWithoutSsoPvd),
      consentDeductions: String(consentDeduction),
    });
    const filename = `Payroll_Tax_Report_${salary}.xlsx`;
    try {
      const res = await fetch(resolveApiUrl(`/api/payroll-tax-templates/custom-export?${params.toString()}`));
      const ct = (res.headers.get('content-type') || '').toLowerCase();
      if (res.ok && (ct.includes('spreadsheetml') || ct.includes('octet-stream'))) {
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
      } else {
        triggerSpreadsheetFallback(
          'รายงานคำนวณภาษีหัก ณ ที่จ่ายเงินเดือน',
          ['รายการ', 'จำนวนเงิน (บาท)'],
          [
            ['เงินเดือนประจำ', String(salary)],
            ['OT / ค่าคอมมิชชั่นเดือนนี้', String(otAmount)],
            ['โบนัสเดือนนี้', String(bonusAmount)],
            ['ประกันสังคม (5%)', String(calc.monthlySso)],
            ['กองทุนสำรองเลี้ยงชีพ PVD', String(calc.monthlyPvd)],
            ['ภาษีปกติต่อเดือน', String(calc.monthlyBaseTax)],
            ['ภาษีเฉพาะ OT / โบนัส', String(calc.incrementalExtraTax)],
            ['รวมภาษีหัก ณ ที่จ่ายเดือนนี้', String(calc.totalTaxThisMonth)],
            ['เงินเดือนสุทธิโอนบัญชี (Net Pay)', String(calc.netPayThisMonth)],
          ],
          filename
        );
      }
      showToast({
        type: 'success',
        title: 'ส่งออกไฟล์ Excel ผลการคำนวณสำเร็จ',
        description: 'บันทึกสูตรคำนวณจริงตามตัวเลขที่คุณตั้งค่าไว้เรียบร้อยแล้ว',
      });
    } catch {
      triggerSpreadsheetFallback(
        'รายงานคำนวณภาษีหัก ณ ที่จ่ายเงินเดือน',
        ['รายการ', 'จำนวนเงิน (บาท)'],
        [
          ['เงินเดือนประจำ', String(salary)],
          ['รวมภาษีหัก ณ ที่จ่ายเดือนนี้', String(calc.totalTaxThisMonth)],
          ['เงินเดือนสุทธิโอนบัญชี (Net Pay)', String(calc.netPayThisMonth)],
        ],
        filename
      );
      showToast({ type: 'success', title: 'ส่งออกไฟล์รายงานสำเร็จ' });
    } finally {
      setExportingCustom(false);
    }
  };

  const resetCalculator = () => {
    setSalary(35000);
    setOtAmount(0);
    setBonusAmount(0);
    setSsoCeiling(17500);
    setPvdRate(5);
    setHasSpouse(false);
    setChildrenCount(0);
    setParentsCount(0);
    setExtraAllowance(0);
    setConsentDeduction(0);
  };

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const excelFormulaSnippet =
    '=ROUND(IF(J5<=150000,0,IF(J5<=300000,(J5-150000)*0.05,IF(J5<=500000,7500+(J5-300000)*0.1,IF(J5<=750000,27500+(J5-500000)*0.15,IF(J5<=1000000,65000+(J5-750000)*0.2,IF(J5<=2000000,115000+(J5-1000000)*0.25,IF(J5<=5000000,365000+(J5-2000000)*0.3,1265000+(J5-5000000)*0.35)))))))/12,2)';

  const maxBracketIncome = Math.max(
    150000,
    ...calc.breakdown.map((b) => b.taxableInBracket)
  );

  return (
    <div className="max-w-7xl 2xl:max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-14 sm:space-y-16">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-stone-500 dark:text-stone-400">
        <button
          type="button"
          onClick={() => navigate('/')}
          className="hover:text-orange-600 dark:hover:text-orange-400 transition-colors"
        >
          หน้าแรก
        </button>
        <ChevronRight className="w-3.5 h-3.5" />
        <span className="text-[#1E1B18] dark:text-orange-50 font-medium">
          ตลาดความรู้ภาษีหัก ณ ที่จ่ายเงินเดือน &amp; กฎหมายแรงงาน
        </span>
      </nav>

      {/* 1. EDITORIAL HERO SPLIT (Balanced 2-column stretch) */}
      <section className="space-y-6">
        <div className="rounded-3xl bg-white dark:bg-[#1F1815] border border-orange-200/80 dark:border-orange-900/40 overflow-hidden soft-card grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-7 p-6 sm:p-10 lg:p-12 flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              {/* Unboxed Zero-Pill Metadata */}
              <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500 dark:text-stone-400">
                <span className="font-semibold text-orange-600 dark:text-orange-400">
                  ตลาดความรู้ HR &amp; บัญชีเงินเดือน
                </span>
                <span aria-hidden="true">·</span>
                <span>อัปเดตเกณฑ์ปี 2569 (2026)</span>
                <span aria-hidden="true">·</span>
                <span>ป.รัษฎากร ม.50(1) &amp; พ.ร.บ. คุ้มครองแรงงาน ม.76</span>
              </div>

              <h1 className="font-display font-bold text-3xl sm:text-4xl lg:text-[2.65rem] text-[#1E1B18] dark:text-orange-50 leading-[1.18] [text-wrap:balance]">
                คู่มือหักภาษี ณ ที่จ่ายเงินเดือนพนักงาน &amp; คลังไฟล์ Excel ฟรีตามกฎหมายแรงงาน
              </h1>

              <p className="text-sm sm:text-base text-stone-600 dark:text-stone-300 leading-relaxed max-w-2xl">
                รวมเกณฑ์การหักค่าจ้างที่ถูกต้องตาม พ.ร.บ. คุ้มครองแรงงาน มาตรา 76 และสูตรคำนวณภาษีหัก ณ ที่จ่าย ภ.ง.ด.1 ตามประมวลรัษฎากร มาตรา 50(1) พร้อมเครื่องคำนวณเงินเดือน-โบนัส และ<strong>ภาษีที่ออกให้ชาวต่างชาติรับเต็มจำนวน (Gross-Up)</strong> ดาวน์โหลดไฟล์ Excel (.xlsx) สูตรจริงฟรี 9 รูปแบบ
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => scrollToSection('free-excel-library')}
                className="px-6 py-3 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
              >
                <Download className="w-4 h-4" />
                ดาวน์โหลด 9 ไฟล์ Excel ฟรี
              </button>
              <button
                type="button"
                onClick={() => {
                  setSimulatorMode('summary-table');
                  scrollToSection('tax-simulator');
                }}
                className="px-5 py-3 rounded-xl bg-[#1E1B18] dark:bg-emerald-600 hover:bg-orange-600 dark:hover:bg-emerald-700 text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
              >
                <TableProperties className="w-4 h-4 text-amber-300 dark:text-white" />
                ตารางคำนวณภาษีรวม (ไทย + ต่างชาติ)
              </button>
              <button
                type="button"
                onClick={() => {
                  setSimulatorMode('expat-grossup');
                  scrollToSection('tax-simulator');
                }}
                className="px-5 py-3 rounded-xl bg-stone-100 dark:bg-[#2A201B] hover:bg-orange-100 dark:hover:bg-orange-950/60 text-[#1E1B18] dark:text-orange-100 text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
              >
                <Globe2 className="w-4 h-4 text-orange-600 dark:text-orange-400" />
                Gross-Up ต่างชาติ
              </button>
              <button
                type="button"
                onClick={() => {
                  setSimulatorMode('thai-payroll');
                  scrollToSection('tax-simulator');
                }}
                className="px-5 py-3 rounded-xl bg-stone-100 dark:bg-[#2A201B] hover:bg-orange-100 dark:hover:bg-orange-950/60 text-[#1E1B18] dark:text-orange-100 text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
              >
                <Calculator className="w-4 h-4 text-orange-600 dark:text-orange-400" />
                คำนวณรายบุคคล
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('labor-law-reference')}
                className="px-3 py-3 text-sm font-semibold text-stone-700 dark:text-stone-300 hover:text-orange-600 dark:hover:text-orange-400 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
              >
                อ่านเกณฑ์ ม.76
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            <div className="pt-4 border-t border-orange-100 dark:border-orange-900/40">
              <SocialShareLikeBar
                itemKey="page-payroll-tax-hub"
                shareTitle="คู่มือหักภาษี ณ ที่จ่ายเงินเดือนพนักงาน & คลังไฟล์ Excel ฟรีตามกฎหมายแรงงาน (อัปเดต 2569)"
                sharePath="/payroll-tax-hub"
                baseLikes={28}
                promptLabel="ถูกใจ & แชร์:"
              />
            </div>
          </div>

          <div className="lg:col-span-5 relative min-h-[260px] lg:min-h-full">
            <ResilientPhoto
              src={TAX_HUB_IMAGES.hero}
              alt="โต๊ะทำงานฝ่ายบุคคลและบัญชีพร้อมตารางคำนวณภาษีเงินเดือน Excel"
              fallbackTitle="ตลาดความรู้ภาษีเงินเดือนและกฎหมายแรงงาน"
              className="w-full h-full lg:h-full object-cover"
            />
          </div>
        </div>

        {/* 4-Column Key Legal Threshold Strip (Full-width row below Hero) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <div className="rounded-2xl bg-white dark:bg-[#1F1815] border border-orange-200/80 dark:border-orange-900/40 p-5 space-y-1.5">
            <p className="text-xs text-stone-500 dark:text-stone-400">
              เงินเดือนเริ่มเสียภาษี (โสด + ปกส. 2569)
            </p>
            <p className="font-display font-bold text-2xl text-[#1E1B18] dark:text-orange-50 tabular-nums">
              &gt; 26,708 บ./ด.
            </p>
            <p className="text-xs text-stone-600 dark:text-stone-400">
              สุทธิไม่เกิน 150,000 บ./ปี ยกเว้น 0%
            </p>
          </div>

          <div className="rounded-2xl bg-white dark:bg-[#1F1815] border border-orange-200/80 dark:border-orange-900/40 p-5 space-y-1.5">
            <p className="text-xs text-stone-500 dark:text-stone-400">
              เพดานหักค่าจ้างตามยินยอม (ม.76)
            </p>
            <p className="font-display font-bold text-2xl text-[#1E1B18] dark:text-orange-50 tabular-nums">
              10% / รวม 20%
            </p>
            <p className="text-xs text-stone-600 dark:text-stone-400">
              ภาษี ภ.ง.ด.1 และ ปกส. หักได้ตามจริง
            </p>
          </div>

          <div className="rounded-2xl bg-white dark:bg-[#1F1815] border border-orange-200/80 dark:border-orange-900/40 p-5 space-y-1.5">
            <p className="text-xs text-stone-500 dark:text-stone-400">
              เพดานประกันสังคม ม.33 (5%)
            </p>
            <p className="font-display font-bold text-2xl text-[#1E1B18] dark:text-orange-50 tabular-nums">
              875 บ./ด.
            </p>
            <p className="text-xs text-stone-600 dark:text-stone-400">
              ฐานใหม่ 17,500 บ. (เดิม 15,000 = 750 บ.)
            </p>
          </div>

          <div className="rounded-2xl bg-white dark:bg-[#1F1815] border border-orange-200/80 dark:border-orange-900/40 p-5 space-y-1.5">
            <p className="text-xs text-stone-500 dark:text-stone-400">
              ยกเว้นภาษีค่าชดเชยเลิกจ้าง (ม.118)
            </p>
            <p className="font-display font-bold text-2xl text-[#1E1B18] dark:text-orange-50 tabular-nums">
              600,000 บาท
            </p>
            <p className="text-xs text-stone-600 dark:text-stone-400">
              ไม่เกินค่าจ้าง 400 วันสุดท้าย (กฎฯ 394)
            </p>
          </div>
        </div>
      </section>

      {/* 2. INTERACTIVE 2-ZONE PAYROLL TAX & SEC. 76 SIMULATOR */}
      <section id="tax-simulator" className="scroll-mt-24 space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-orange-200/80 dark:border-orange-900/40 pb-5">
          <div className="space-y-1.5 max-w-2xl">
            <p className="text-xs font-semibold text-orange-600 dark:text-orange-400">
              01. เครื่องมือจำลองการคำนวณแบบเรียลไทม์
            </p>
            <h2 className="font-display font-bold text-2xl sm:text-3xl text-[#1E1B18] dark:text-orange-50 [text-wrap:balance]">
              {simulatorMode === 'summary-table'
                ? 'ตารางคำนวณภาษีหัก ณ ที่จ่าย (WHT) พนักงานไทยและชาวต่างชาติ'
                : simulatorMode === 'expat-grossup'
                  ? 'คำนวณภาษีที่ออกให้ชาวต่างชาติ (รับเต็มจำนวน / Gross-Up)'
                  : 'คำนวณภาษีหัก ณ ที่จ่ายเงินเดือน, โบนัส & ตรวจเพดาน ม.76'}
            </h2>
            <p className="text-sm text-stone-600 dark:text-stone-300">
              {simulatorMode === 'summary-table'
                ? 'เพิ่ม แก้ไข หรือเปรียบเทียบพนักงานหลายคนพร้อมกัน ทั้ง ภ.ง.ด.1 (ไทย / ต่างชาติ / Gross-Up / LTR 17%) และ ภ.ง.ด.54 + ภ.พ.36 แสดงภาษีที่ต้องหัก รายได้สุทธิ ต้นทุนบริษัท และส่งออกเป็น Excel (.xlsx) พร้อมสูตรจริง'
                : simulatorMode === 'expat-grossup'
                  ? 'รองรับทั้งพนักงานต่างชาติทำงานในไทย (ภ.ง.ด.1 ขั้นบันได 0–35% & LTR 17%) และจ่ายค่าบริการ/ที่ปรึกษาต่างประเทศ (ภ.ง.ด.54 & ภ.พ.36) แปลงสกุลเงินได้ทันที'
                  : 'เลื่อนแถบหรือพิมพ์ตัวเลขเพื่อดูผลลัพธ์ภาษีทั้งปี ขั้นบันไดภาษีแต่ละช่วง และตรวจความถูกต้องตามกฎหมายแรงงานทันที'}
            </p>
          </div>

          {simulatorMode === 'thai-payroll' && (
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={resetCalculator}
                className="px-4 py-2 rounded-xl border border-orange-200 dark:border-orange-900/50 bg-white dark:bg-[#1F1815] text-xs font-semibold text-stone-700 dark:text-stone-300 hover:border-orange-400 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                รีเซ็ตค่าเริ่มต้น
              </button>
              <button
                type="button"
                onClick={handleExportCustomCalc}
                disabled={exportingCustom}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                {exportingCustom ? 'กำลังสร้างไฟล์...' : 'ส่งออกผลนี้เป็น Excel (.xlsx)'}
              </button>
            </div>
          )}
        </div>

        {/* Mode Switcher Tabs: Multi-Person Summary Table vs Individual Thai vs Expat Full-Net Gross-Up */}
        <div className="inline-flex flex-wrap gap-1.5 p-1.5 rounded-2xl bg-white dark:bg-[#1F1815] border border-orange-200/80 dark:border-orange-900/40 soft-card">
          <button
            type="button"
            onClick={() => setSimulatorMode('summary-table')}
            className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap ${
              simulatorMode === 'summary-table'
                ? 'bg-orange-500 text-white shadow-sm'
                : 'text-stone-700 dark:text-stone-300 hover:bg-orange-50 dark:hover:bg-[#2A201B]'
            }`}
          >
            <TableProperties className="w-4 h-4" />
            ตารางสรุปภาษีรวม (ไทย + ต่างชาติ)
          </button>
          <button
            type="button"
            onClick={() => setSimulatorMode('thai-payroll')}
            className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap ${
              simulatorMode === 'thai-payroll'
                ? 'bg-orange-500 text-white shadow-sm'
                : 'text-stone-700 dark:text-stone-300 hover:bg-orange-50 dark:hover:bg-[#2A201B]'
            }`}
          >
            <Calculator className="w-4 h-4" />
            พนักงานทั่วไป (รายบุคคล · ม.76)
          </button>
          <button
            type="button"
            onClick={() => setSimulatorMode('expat-grossup')}
            className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap ${
              simulatorMode === 'expat-grossup'
                ? 'bg-orange-500 text-white shadow-sm'
                : 'text-stone-700 dark:text-stone-300 hover:bg-orange-50 dark:hover:bg-[#2A201B]'
            }`}
          >
            <Globe2 className="w-4 h-4" />
            ชาวต่างชาติรับเต็ม (รายบุคคล · Gross-Up)
          </button>
        </div>

        {simulatorMode === 'summary-table' ? (
          <WithholdingTaxSummaryTable />
        ) : simulatorMode === 'expat-grossup' ? (
          <ExpatGrossUpCalculator />
        ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Control Deck (Left 5 cols) */}
          <div className="lg:col-span-5 rounded-3xl bg-white dark:bg-[#1F1815] border border-orange-200/80 dark:border-orange-900/40 p-6 space-y-5 soft-card">
            <h3 className="font-display font-bold text-base text-[#1E1B18] dark:text-orange-50 pb-3 border-b border-orange-100 dark:border-orange-900/40">
              ข้อมูลรายได้และลดหย่อนพนักงาน
            </h3>

            {/* Monthly Salary */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs sm:text-sm">
                <label htmlFor="sim-salary" className="font-semibold text-[#1E1B18] dark:text-orange-100">
                  เงินเดือนประจำ (บาท/เดือน)
                </label>
                <input
                  id="sim-salary"
                  type="number"
                  min={0}
                  max={1000000}
                  step={500}
                  value={salary}
                  onChange={(e) => setSalary(Math.max(0, Number(e.target.value) || 0))}
                  className="w-32 text-right px-2.5 py-1 rounded-lg bg-[#FFF7ED] dark:bg-[#2A201B] border border-orange-200 dark:border-orange-800 font-mono tabular-nums text-sm font-semibold text-[#1E1B18] dark:text-orange-50 focus:outline-none focus:border-orange-500"
                />
              </div>
              <input
                type="range"
                aria-label="แถบเลื่อนเงินเดือนประจำ"
                min={10000}
                max={200000}
                step={1000}
                value={Math.min(200000, salary)}
                onChange={(e) => setSalary(Number(e.target.value))}
                className="w-full accent-orange-500 cursor-pointer"
              />
              <div className="flex justify-between text-[11px] text-stone-400 font-mono tabular-nums">
                <span>10,000</span>
                <span>26,708 (เริ่มเสียภาษี)</span>
                <span>100,000</span>
                <span>200,000+</span>
              </div>
            </div>

            {/* OT & Bonus side by side */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="sim-ot" className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
                  OT / ค่าคอมฯ เดือนนี้ (บ.)
                </label>
                <input
                  id="sim-ot"
                  type="number"
                  min={0}
                  step={500}
                  value={otAmount}
                  onChange={(e) => setOtAmount(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full px-3 py-2 rounded-xl bg-[#FFF7ED] dark:bg-[#2A201B] border border-orange-200 dark:border-orange-800 font-mono tabular-nums text-sm text-[#1E1B18] dark:text-orange-50 focus:outline-none focus:border-orange-500"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="sim-bonus" className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
                  โบนัสพิเศษเดือนนี้ (บ.)
                </label>
                <input
                  id="sim-bonus"
                  type="number"
                  min={0}
                  step={5000}
                  value={bonusAmount}
                  onChange={(e) => setBonusAmount(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full px-3 py-2 rounded-xl bg-[#FFF7ED] dark:bg-[#2A201B] border border-orange-200 dark:border-orange-800 font-mono tabular-nums text-sm text-[#1E1B18] dark:text-orange-50 focus:outline-none focus:border-orange-500"
                />
              </div>
            </div>

            {/* SSO Ceiling Segmented Control */}
            <div className="space-y-2">
              <span className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
                ฐานเพดานประกันสังคม ม.33 (5%)
              </span>
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-stone-100 dark:bg-[#2A201B]">
                <button
                  type="button"
                  onClick={() => setSsoCeiling(17500)}
                  className={`py-2 px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                    ssoCeiling === 17500
                      ? 'bg-white dark:bg-[#1F1815] text-orange-600 dark:text-orange-400 shadow-sm'
                      : 'text-stone-600 dark:text-stone-400 hover:text-[#1E1B18]'
                  }`}
                >
                  ปี 2569 · 17,500 (875 บ.)
                </button>
                <button
                  type="button"
                  onClick={() => setSsoCeiling(15000)}
                  className={`py-2 px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                    ssoCeiling === 15000
                      ? 'bg-white dark:bg-[#1F1815] text-orange-600 dark:text-orange-400 shadow-sm'
                      : 'text-stone-600 dark:text-stone-400 hover:text-[#1E1B18]'
                  }`}
                >
                  เกณฑ์เดิม · 15,000 (750 บ.)
                </button>
              </div>
            </div>

            {/* PVD Rate */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="sim-pvd" className="font-semibold text-stone-700 dark:text-stone-300">
                  กองทุนสำรองเลี้ยงชีพ PVD ({pvdRate}%)
                </label>
                <span className="font-mono tabular-nums text-stone-600 dark:text-stone-400">
                  {formatBaht(calc.monthlyPvd, 0)} บ./เดือน
                </span>
              </div>
              <input
                id="sim-pvd"
                type="range"
                min={0}
                max={15}
                step={1}
                value={pvdRate}
                onChange={(e) => setPvdRate(Number(e.target.value))}
                className="w-full accent-emerald-600 cursor-pointer"
              />
              <div className="flex justify-between text-[11px] text-stone-400 font-mono tabular-nums">
                <span>0%</span>
                <span>3%</span>
                <span>5%</span>
                <span>10%</span>
                <span>15%</span>
              </div>
            </div>

            {/* Family Allowances */}
            <div className="pt-3 border-t border-orange-100 dark:border-orange-900/40 space-y-3">
              <p className="text-xs font-semibold text-stone-700 dark:text-stone-300">
                ค่าลดหย่อนตามแบบ ล.ย.01 (รวมส่วนตัว 60,000 บ. แล้ว)
              </p>

              <label className="flex items-center justify-between gap-2 text-xs text-stone-700 dark:text-stone-300 cursor-pointer">
                <span>คู่สมรสไม่มีเงินได้ (+60,000 บ./ปี)</span>
                <input
                  type="checkbox"
                  checked={hasSpouse}
                  onChange={(e) => setHasSpouse(e.target.checked)}
                  className="w-4 h-4 accent-orange-500 rounded cursor-pointer"
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label htmlFor="sim-child" className="block text-[11px] text-stone-500 dark:text-stone-400">
                    บุตร (30,000/คน)
                  </label>
                  <select
                    id="sim-child"
                    value={childrenCount}
                    onChange={(e) => setChildrenCount(Number(e.target.value))}
                    className="w-full px-2.5 py-2 rounded-lg bg-[#FFF7ED] dark:bg-[#2A201B] border border-orange-200 dark:border-orange-800 text-xs font-medium text-[#1E1B18] dark:text-orange-50"
                  >
                    {[0, 1, 2, 3, 4, 5].map((n) => (
                      <option key={n} value={n}>
                        {n} คน ({(n * 30000).toLocaleString()} บ.)
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label htmlFor="sim-parent" className="block text-[11px] text-stone-500 dark:text-stone-400">
                    บิดามารดา 60+ (30,000/คน)
                  </label>
                  <select
                    id="sim-parent"
                    value={parentsCount}
                    onChange={(e) => setParentsCount(Number(e.target.value))}
                    className="w-full px-2.5 py-2 rounded-lg bg-[#FFF7ED] dark:bg-[#2A201B] border border-orange-200 dark:border-orange-800 text-xs font-medium text-[#1E1B18] dark:text-orange-50"
                  >
                    {[0, 1, 2, 3, 4].map((n) => (
                      <option key={n} value={n}>
                        {n} คน ({(n * 30000).toLocaleString()} บ.)
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label htmlFor="sim-extra-allow" className="block text-[11px] text-stone-500 dark:text-stone-400">
                  ลดหย่อนอื่นรวม/ปี (ประกันชีวิต, สุขภาพ, ดอกเบี้ยบ้าน, RMF/Thai ESG)
                </label>
                <input
                  id="sim-extra-allow"
                  type="number"
                  min={0}
                  step={5000}
                  value={extraAllowance}
                  onChange={(e) => setExtraAllowance(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full px-3 py-2 rounded-xl bg-[#FFF7ED] dark:bg-[#2A201B] border border-orange-200 dark:border-orange-800 font-mono tabular-nums text-sm text-[#1E1B18] dark:text-orange-50 focus:outline-none focus:border-orange-500"
                />
              </div>
            </div>

            {/* Labor Law Sec 76 Consent Deductions */}
            <div className="pt-3 border-t border-orange-100 dark:border-orange-900/40 space-y-1.5">
              <label htmlFor="sim-consent" className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
                หักอื่นๆ ตามยินยอม ม.76 (2)–(4) (บ./เดือน)
              </label>
              <p className="text-[11px] text-stone-500 dark:text-stone-400">
                เช่น หนี้สหกรณ์ออมทรัพย์, สวัสดิการพนักงาน, เงินประกันงาน (ใช้ตรวจเพดาน 10%/20%)
              </p>
              <input
                id="sim-consent"
                type="number"
                min={0}
                step={500}
                value={consentDeduction}
                onChange={(e) => setConsentDeduction(Math.max(0, Number(e.target.value) || 0))}
                className="w-full px-3 py-2 rounded-xl bg-[#FFF7ED] dark:bg-[#2A201B] border border-orange-200 dark:border-orange-800 font-mono tabular-nums text-sm text-[#1E1B18] dark:text-orange-50 focus:outline-none focus:border-orange-500"
              />
            </div>
          </div>

          {/* Interactive Stage / Output (Right 7 cols) */}
          <div className="lg:col-span-7 space-y-6">
            {/* Primary Output Card */}
            <div className="rounded-3xl bg-white dark:bg-[#1F1815] border border-orange-200/80 dark:border-orange-900/40 p-6 sm:p-8 soft-card space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5 pb-6 border-b border-orange-100 dark:border-orange-900/40">
                <div className="space-y-1">
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    ภาษี ภ.ง.ด.1 เดือนนี้
                  </p>
                  <p className="font-display font-bold text-2xl sm:text-3xl text-orange-600 dark:text-orange-400 tabular-nums">
                    {formatBaht(calc.totalTaxThisMonth)}
                  </p>
                  <p className="text-[11px] text-stone-500 tabular-nums">
                    อัตราแท้จริง {calc.effectiveTaxRate.toFixed(1)}% · ฐานสูงสุด {calc.marginalRate.toFixed(0)}%
                  </p>
                </div>

                <div className="space-y-1">
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    ประกันสังคม (5%)
                  </p>
                  <p className="font-display font-bold text-2xl text-[#1E1B18] dark:text-orange-50 tabular-nums">
                    {formatBaht(calc.monthlySso, 0)} บ.
                  </p>
                  <p className="text-[11px] text-stone-500 tabular-nums">
                    ทั้งปี {calc.annualSso.toLocaleString()} บ.
                  </p>
                </div>

                <div className="space-y-1">
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    PVD + หักยินยอมอื่น
                  </p>
                  <p className="font-display font-bold text-2xl text-[#1E1B18] dark:text-orange-50 tabular-nums">
                    {formatBaht(calc.sec76GroupTotal, 0)} บ.
                  </p>
                  <p className="text-[11px] text-stone-500 tabular-nums">
                    คิดเป็น {calc.sec76Ratio.toFixed(1)}% ของรายได้
                  </p>
                </div>

                <div className="space-y-1">
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    รับสุทธิโอนบัญชี (Net Pay)
                  </p>
                  <p className="font-display font-bold text-2xl sm:text-3xl text-emerald-700 dark:text-emerald-400 tabular-nums">
                    {formatBaht(calc.netPayThisMonth)}
                  </p>
                  <p className="text-[11px] text-stone-500 tabular-nums">
                    จากรายได้รวม {formatBaht(calc.grossThisMonth, 0)} บ.
                  </p>
                </div>
              </div>

              {/* Dual-Coded Labor Law Sec. 76 Status Row */}
              <div
                className={`rounded-2xl p-4 border flex items-start gap-3 text-xs sm:text-sm ${
                  calc.groupExceeds20
                    ? 'bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-900/60 text-red-900 dark:text-red-200'
                    : calc.singleItemExceeds10
                    ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900/60 text-amber-900 dark:text-amber-200'
                    : 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900/60 text-emerald-900 dark:text-emerald-200'
                }`}
              >
                {calc.groupExceeds20 ? (
                  <ShieldAlert className="w-5 h-5 shrink-0 text-red-600 dark:text-red-400 mt-0.5" />
                ) : calc.singleItemExceeds10 ? (
                  <AlertTriangle className="w-5 h-5 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
                ) : (
                  <ShieldCheck className="w-5 h-5 shrink-0 text-emerald-600 dark:text-emerald-400 mt-0.5" />
                )}
                <div className="space-y-0.5">
                  <p className="font-display font-bold">
                    {calc.groupExceeds20
                      ? `แจ้งเตือน ม.76: รายการหักตามยินยอมรวม ${calc.sec76Ratio.toFixed(1)}% (เกินเพดาน 20%)`
                      : calc.singleItemExceeds10
                      ? `ข้อควรระวัง ม.76: มีรายการหักเดี่ยวเกิน 10% ของค่าจ้าง (รวม ${calc.sec76Ratio.toFixed(1)}%)`
                      : `ผ่านเกณฑ์ พ.ร.บ. คุ้มครองแรงงาน ม.76 (สัดส่วนหักตามยินยอม ${calc.sec76Ratio.toFixed(1)}% ≤ 20%)`}
                  </p>
                  <p className="text-xs opacity-90 leading-relaxed">
                    {calc.groupExceeds20 || calc.singleItemExceeds10
                      ? 'ต้องมีหนังสือให้ความยินยอมล่วงหน้าลงลายมือชื่อลูกจ้างเก็บไว้เป็นหลักฐาน ส่วนภาษี ภ.ง.ด.1 และประกันสังคมไม่นับรวมในเพดานนี้'
                      : 'ภาษีหัก ณ ที่จ่าย และประกันสังคม อยู่ในข้อยกเว้น ม.76(1) นายจ้างหักนำส่งตามจริงได้ทันทีโดยไม่ต้องขอหนังสือยินยอม'}
                  </p>
                </div>
              </div>

              {/* Dynamic Progressive Tax Bracket Bar Visualizer */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="font-display font-bold text-sm text-[#1E1B18] dark:text-orange-50">
                    การกระจายเงินได้สุทธิทั้งปีตามขั้นบันไดภาษี (8 ขั้น)
                  </h4>
                  <span className="text-xs text-stone-500 dark:text-stone-400 font-mono tabular-nums">
                    เงินได้สุทธิ: {formatBaht(calc.netAnnualWithExtra, 0)} บ./ปี
                  </span>
                </div>

                <div className="space-y-2">
                  {calc.breakdown.map((b) => {
                    const widthPct =
                      b.taxableInBracket > 0
                        ? Math.max(4, Math.min(100, (b.taxableInBracket / maxBracketIncome) * 100))
                        : 0;
                    const isActive = b.taxableInBracket > 0;
                    return (
                      <div
                        key={b.step}
                        className={`grid grid-cols-12 items-center gap-2 text-xs py-1 ${
                          isActive ? 'text-[#1E1B18] dark:text-orange-50' : 'text-stone-400 dark:text-stone-600'
                        }`}
                      >
                        <div className="col-span-4 sm:col-span-3 font-mono tabular-nums truncate">
                          {b.label}
                        </div>
                        <div className="col-span-2 sm:col-span-1 text-right font-mono tabular-nums font-semibold">
                          {(b.rate * 100).toFixed(0)}%
                        </div>
                        <div className="col-span-3 sm:col-span-5 h-3.5 rounded-full bg-stone-100 dark:bg-[#2A201B] overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-200 ${
                              b.rate === 0
                                ? 'bg-emerald-500'
                                : b.rate <= 0.1
                                ? 'bg-amber-400'
                                : b.rate <= 0.2
                                ? 'bg-orange-500'
                                : 'bg-red-500'
                            }`}
                            style={{ width: `${widthPct}%` }}
                          />
                        </div>
                        <div className="col-span-3 text-right font-mono tabular-nums">
                          {isActive ? `${formatBaht(b.taxInBracket, 0)} บ.` : '—'}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Step-by-Step Breakdown Table */}
              <div className="overflow-x-auto pt-4 border-t border-orange-100 dark:border-orange-900/40">
                <table className="w-full text-xs sm:text-sm">
                  <thead>
                    <tr className="text-left text-stone-500 dark:text-stone-400 border-b border-orange-100 dark:border-orange-900/40">
                      <th className="py-2 font-medium">ลำดับขั้นตอนการคำนวณ (ม.50(1))</th>
                      <th className="py-2 text-right font-medium">จำนวนเงิน (บาท)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-orange-100/70 dark:divide-orange-900/30 font-mono tabular-nums">
                    <tr>
                      <td className="py-2 font-sans text-stone-700 dark:text-stone-300">
                        1. เงินเดือนประมาณการทั้งปี ({salary.toLocaleString()} × 12)
                      </td>
                      <td className="py-2 text-right">{formatBaht(calc.annualBaseIncome)}</td>
                    </tr>
                    <tr>
                      <td className="py-2 font-sans text-stone-700 dark:text-stone-300">
                        2. หัก ค่าใช้จ่ายเหมา ม.40(1) (50% สูงสุด 100,000)
                      </td>
                      <td className="py-2 text-right text-stone-500">-{formatBaht(calc.baseExpense)}</td>
                    </tr>
                    <tr>
                      <td className="py-2 font-sans text-stone-700 dark:text-stone-300">
                        3. หัก ค่าลดหย่อนรวม (ส่วนตัว + ครอบครัว/อื่น + ปกส. + PVD)
                      </td>
                      <td className="py-2 text-right text-stone-500">-{formatBaht(calc.totalAnnualAllowances)}</td>
                    </tr>
                    <tr>
                      <td className="py-2 font-sans text-stone-700 dark:text-stone-300">
                        4. เงินได้สุทธิปกติทั้งปี → ภาษีปกติทั้งปี ({formatBaht(calc.annualBaseTax)} บ.)
                      </td>
                      <td className="py-2 text-right font-semibold">{formatBaht(calc.netAnnualBase)}</td>
                    </tr>
                    <tr>
                      <td className="py-2 font-sans text-stone-700 dark:text-stone-300">
                        5. ภาษีเงินเดือนปกติต่อเดือน (หาร 12 งวด)
                      </td>
                      <td className="py-2 text-right text-orange-600 dark:text-orange-400 font-semibold">
                        {formatBaht(calc.monthlyBaseTax)}
                      </td>
                    </tr>
                    {calc.extraPayThisMonth > 0 && (
                      <tr>
                        <td className="py-2 font-sans text-stone-700 dark:text-stone-300">
                          6. ภาษีเฉพาะ OT + โบนัส ({calc.extraPayThisMonth.toLocaleString()} บ. · วิธีหาผลต่าง)
                        </td>
                        <td className="py-2 text-right text-orange-600 dark:text-orange-400 font-semibold">
                          +{formatBaht(calc.incrementalExtraTax)}
                        </td>
                      </tr>
                    )}
                    <tr className="bg-orange-50/70 dark:bg-[#2A201B]">
                      <td className="py-2.5 px-2 font-sans font-bold text-[#1E1B18] dark:text-orange-50">
                        รวมภาษีหัก ณ ที่จ่ายที่ต้องนำส่ง ภ.ง.ด.1 เดือนนี้
                      </td>
                      <td className="py-2.5 px-2 text-right font-bold text-orange-600 dark:text-orange-400">
                        {formatBaht(calc.totalTaxThisMonth)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Copyable Excel Formula */}
              <div className="rounded-2xl bg-stone-50 dark:bg-[#14100E] border border-stone-200 dark:border-orange-900/40 p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-stone-700 dark:text-stone-300">
                    สูตร Excel คำนวณภาษีรายเดือน (วางได้ทุกเวอร์ชัน · J5 = เงินได้สุทธิทั้งปี)
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopyText('main-formula', excelFormulaSnippet)}
                    className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#1F1815] border border-stone-200 dark:border-orange-900/40 text-xs font-medium text-stone-700 dark:text-stone-200 hover:border-orange-400 inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                  >
                    {copiedKey === 'main-formula' ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" /> คัดลอกแล้ว
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" /> คัดลอกสูตร
                      </>
                    )}
                  </button>
                </div>
                <code className="block text-[11px] font-mono text-stone-700 dark:text-orange-200 break-all leading-relaxed">
                  {excelFormulaSnippet}
                </code>
              </div>
            </div>
          </div>
        </div>
        )}
      </section>

      {/* 3. FREE EXCEL TEMPLATES MARKET (4-COLUMN FULL-SCREEN GRID) */}
      <section id="free-excel-library" className="scroll-mt-24 space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-orange-200/80 dark:border-orange-900/40 pb-5">
          <div className="space-y-1.5 max-w-2xl">
            <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              02. คลังไฟล์ Excel ตัวอย่างฟรี (.xlsx พร้อมสูตรคำนวณจริง)
            </p>
            <h2 className="font-display font-bold text-2xl sm:text-3xl text-[#1E1B18] dark:text-orange-50 [text-wrap:balance]">
              ดาวน์โหลด 9 ไฟล์ Excel ภาษีเงินเดือน, ต่างชาติ &amp; กฎหมายแรงงาน ฟรีทันที
            </h2>
            <p className="text-sm text-stone-600 dark:text-stone-300">
              สร้างด้วยสูตรมาตรฐาน Excel รองรับทั้ง Microsoft Excel และ Google Sheets เปิดแก้ไขช่องสีครีมอ่อนได้ทันที ไม่มีล็อกรหัสผ่าน
            </p>
          </div>

          {/* Interactive Category Filter Buttons */}
          <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-white dark:bg-[#1F1815] border border-orange-200/80 dark:border-orange-900/40 self-start lg:self-auto">
            {(['ทั้งหมด', 'คำนวณรายเดือน', 'โบนัส & พิเศษ', 'ยื่นแบบสรรพากร', 'กฎหมายแรงงาน'] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setExcelFilter(cat)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  excelFilter === cat
                    ? 'bg-orange-500 text-white'
                    : 'text-stone-600 dark:text-stone-300 hover:text-orange-600 dark:hover:text-orange-400'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* 4-Column Responsive Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {filteredExcel.map((tpl) => {
            const count = downloadCounts[tpl.slug] ?? tpl.downloads;
            const isLoading = downloadingSlug === tpl.slug;
            return (
              <article
                key={tpl.slug}
                className="rounded-2xl bg-white dark:bg-[#1F1815] border border-orange-200/80 dark:border-orange-900/40 p-5 flex flex-col justify-between space-y-4 hover:border-orange-400 transition-colors soft-card"
              >
                <div className="space-y-3">
                  {/* Clean Unboxed Metadata */}
                  <div className="flex items-center justify-between gap-2 text-[11px] text-stone-500 dark:text-stone-400">
                    <span className="font-semibold text-emerald-700 dark:text-emerald-400 truncate">
                      {tpl.category}
                    </span>
                    <span className="font-mono tabular-nums shrink-0">{tpl.code} · {tpl.fileSize}</span>
                  </div>

                  <h3 className="font-display font-bold text-base text-[#1E1B18] dark:text-orange-50 leading-snug">
                    {tpl.title}
                  </h3>

                  <p className="text-xs text-stone-600 dark:text-stone-300 leading-relaxed line-clamp-3">
                    {tpl.shortDesc}
                  </p>

                  <div className="pt-2 border-t border-orange-100/80 dark:border-orange-900/30 space-y-1 text-[11px] text-stone-500 dark:text-stone-400">
                    <p className="truncate">
                      <strong className="text-stone-700 dark:text-stone-200 font-medium">
                        {tpl.sheets.length} ชีตงาน:
                      </strong>{' '}
                      {tpl.sheets.join(', ')}
                    </p>
                    <p className="truncate">{tpl.legalTags}</p>
                  </div>
                </div>

                <div className="pt-3 border-t border-orange-100/80 dark:border-orange-900/30 space-y-3">
                  <div className="flex items-center justify-between gap-2 text-[11px] text-stone-500 dark:text-stone-400 font-mono tabular-nums">
                    <span>ฟรี · .xlsx · {count.toLocaleString()} โหลด</span>
                    <CompactLikeButton
                      itemKey={`tax-tpl-${tpl.slug}`}
                      label={tpl.title}
                      baseCount={Math.max(4, Math.round(tpl.downloads * 0.25))}
                    />
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setPreviewTemplate(tpl)}
                      className="px-3 py-2 rounded-xl border border-orange-200 dark:border-orange-900/50 text-xs font-semibold text-stone-700 dark:text-stone-200 hover:border-orange-400 inline-flex items-center justify-center gap-1 transition-colors whitespace-nowrap"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      ดูสูตร
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownloadTemplate(tpl)}
                      disabled={isLoading}
                      className="flex-1 px-3 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                    >
                      <Download className="w-3.5 h-3.5" />
                      {isLoading ? 'กำลังโหลด...' : 'ดาวน์โหลดฟรี'}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* 4. KNOWLEDGE MARKET — 8 DEEP-DIVE MODULES (4-COLUMN FULL-SCREEN GRID) */}
      <section id="knowledge-market" className="scroll-mt-24 space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-orange-200/80 dark:border-orange-900/40 pb-5">
          <div className="space-y-1.5 max-w-2xl">
            <p className="text-xs font-semibold text-orange-600 dark:text-orange-400">
              03. ตลาดความรู้ (Knowledge Market)
            </p>
            <h2 className="font-display font-bold text-2xl sm:text-3xl text-[#1E1B18] dark:text-orange-50 [text-wrap:balance]">
              9 บทเรียนเจาะลึกเกณฑ์หักภาษีเงินเดือน, ต่างชาติ &amp; กฎหมายแรงงาน
            </h2>
            <p className="text-sm text-stone-600 dark:text-stone-300">
              คลิกที่แต่ละบทเรียนเพื่อเปิดอ่านตัวอย่างตัวเลขจริง สูตรคำนวณ มาตรากฎหมายอ้างอิง และไฟล์ Excel ประจำบท
            </p>
          </div>

          <div className="relative sm:w-72">
            <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={knowledgeSearch}
              onChange={(e) => setKnowledgeSearch(e.target.value)}
              placeholder="ค้นหา เช่น ม.76, โบนัส, 50 ทวิ..."
              className="w-full pl-10 pr-4 py-2 rounded-xl bg-white dark:bg-[#1F1815] border border-orange-200 dark:border-orange-900/50 text-xs sm:text-sm text-[#1E1B18] dark:text-orange-50 focus:outline-none focus:border-orange-500"
            />
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex flex-wrap items-center gap-1.5">
          {(['ทั้งหมด', 'กฎหมายแรงงาน', 'สูตรคำนวณภาษี', 'ยื่นแบบ & เอกสาร', 'เคสพิเศษ HR'] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setKnowledgeFilter(cat)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                knowledgeFilter === cat
                  ? 'bg-[#1E1B18] dark:bg-orange-500 text-white'
                  : 'bg-white dark:bg-[#1F1815] border border-orange-200/80 dark:border-orange-900/40 text-stone-700 dark:text-stone-300 hover:border-orange-400'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* 4-Column Responsive Grid */}
        {filteredModules.length === 0 ? (
          <div className="rounded-2xl bg-white dark:bg-[#1F1815] border border-orange-200/80 dark:border-orange-900/40 p-10 text-center space-y-3">
            <p className="font-display font-bold text-base text-[#1E1B18] dark:text-orange-50">
              ไม่พบบทเรียนที่ตรงกับคำค้นหา "{knowledgeSearch}"
            </p>
            <button
              type="button"
              onClick={() => {
                setKnowledgeSearch('');
                setKnowledgeFilter('ทั้งหมด');
              }}
              className="px-4 py-2 rounded-xl bg-orange-500 text-white text-xs font-semibold"
            >
              แสดงบทเรียนทั้งหมด
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {filteredModules.map((mod) => (
              <article
                key={mod.id}
                onClick={() => setActiveModule(mod)}
                className="cursor-pointer group rounded-2xl bg-white dark:bg-[#1F1815] border border-orange-200/80 dark:border-orange-900/40 p-5 flex flex-col justify-between space-y-4 hover:border-orange-500 transition-colors soft-card"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-[11px] text-stone-500 dark:text-stone-400">
                    <span className="font-mono font-bold text-orange-600 dark:text-orange-400">
                      {mod.number}. {mod.category}
                    </span>
                    <span className="tabular-nums">{mod.readTime} · {mod.views} อ่าน</span>
                  </div>

                  <h3 className="font-display font-bold text-base text-[#1E1B18] dark:text-orange-50 group-hover:text-orange-600 dark:group-hover:text-orange-400 transition-colors leading-snug">
                    {mod.title}
                  </h3>

                  <p className="text-xs text-stone-600 dark:text-stone-300 leading-relaxed line-clamp-2">
                    {mod.subtitle}
                  </p>

                  <ul className="space-y-1.5 pt-2 border-t border-orange-100/80 dark:border-orange-900/30 text-[11px] text-stone-600 dark:text-stone-400">
                    {mod.keyTakeaways.slice(0, 2).map((tk, i) => (
                      <li key={i} className="leading-snug line-clamp-2">
                        · {tk}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pt-3 border-t border-orange-100/80 dark:border-orange-900/30 flex items-center justify-between gap-2 text-xs">
                  <span className="text-[11px] text-stone-400 truncate max-w-[44%]">
                    {mod.legalRef}
                  </span>
                  <div className="flex items-center gap-2 shrink-0">
                    <CompactLikeButton
                      itemKey={`tax-mod-${mod.id}`}
                      label={mod.title}
                      baseCount={Math.max(5, Math.round(mod.views * 0.2))}
                    />
                    <span className="font-semibold text-orange-600 dark:text-orange-400 inline-flex items-center gap-1">
                      เปิดอ่าน
                      <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                    </span>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* 5. STRUCTURED LEGAL REFERENCE TABLES (TABBED) */}
      <section id="labor-law-reference" className="scroll-mt-24 space-y-6">
        <div className="rounded-3xl bg-white dark:bg-[#1F1815] border border-orange-200/80 dark:border-orange-900/40 p-6 sm:p-8 soft-card space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center pb-6 border-b border-orange-100 dark:border-orange-900/40">
            <div className="lg:col-span-8 space-y-2">
              <p className="text-xs font-semibold text-orange-600 dark:text-orange-400">
                04. ตารางอ้างอิงกฎหมายแรงงาน &amp; กรมสรรพากรฉบับย่อ
              </p>
              <h2 className="font-display font-bold text-2xl sm:text-3xl text-[#1E1B18] dark:text-orange-50 [text-wrap:balance]">
                เกณฑ์การหักค่าจ้างตามกฎหมายที่นายจ้างและพนักงานต้องรู้
              </h2>
              <p className="text-sm text-stone-600 dark:text-stone-300 leading-relaxed">
                สรุปครบทั้ง พ.ร.บ. คุ้มครองแรงงาน มาตรา 76, อัตราภาษี 8 ขั้นบันได, ค่าลดหย่อนปีล่าสุด, ค่าชดเชยเลิกจ้าง มาตรา 118 และปฏิทินกำหนดยื่นแบบ
              </p>
            </div>
            <div className="lg:col-span-4">
              <ResilientPhoto
                src={TAX_HUB_IMAGES.laborLaw}
                alt="เอกสารสัญญาจ้างงานและหนังสืออ้างอิงกฎหมายคุ้มครองแรงงาน"
                fallbackTitle="พ.ร.บ. คุ้มครองแรงงาน พ.ศ. 2541"
                className="w-full h-36 sm:h-40 rounded-2xl object-cover border border-orange-200/70 dark:border-orange-900/40"
              />
            </div>
          </div>

          {/* Interactive Legal Reference Tabs */}
          <div className="flex flex-wrap gap-1.5 p-1 rounded-xl bg-stone-100 dark:bg-[#2A201B]">
            {[
              { id: 'sec76', label: 'พ.ร.บ. แรงงาน ม.76 (หักได้/ห้ามหัก)' },
              { id: 'brackets', label: 'ขั้นบันไดภาษี (0%–35%)' },
              { id: 'allowances', label: 'ค่าใช้จ่าย & ลดหย่อน' },
              { id: 'severance', label: 'ค่าชดเชยเลิกจ้าง ม.118' },
              { id: 'expat', label: 'ภาษีออกให้ชาวต่างชาติ (Gross-Up)' },
              { id: 'calendar', label: 'ปฏิทินยื่นแบบ ภ.ง.ด.1 / 50 ทวิ' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setLegalTab(tab.id as LegalRefTab)}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  legalTab === tab.id
                    ? 'bg-white dark:bg-[#1F1815] text-orange-600 dark:text-orange-400 shadow-sm'
                    : 'text-stone-600 dark:text-stone-300 hover:text-[#1E1B18] dark:hover:text-orange-100'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Tab Content */}
          {legalTab === 'sec76' && (
            <div className="space-y-4 overflow-x-auto">
              <table className="w-full text-xs sm:text-sm min-w-[780px]">
                <thead>
                  <tr className="text-left text-stone-500 dark:text-stone-400 border-b border-orange-200/80 dark:border-orange-900/40">
                    <th className="py-3 pr-3 font-semibold w-24">มาตรา</th>
                    <th className="py-3 px-3 font-semibold">รายการหักจากค่าจ้าง</th>
                    <th className="py-3 px-3 font-semibold w-44">ความยินยอมลูกจ้าง</th>
                    <th className="py-3 px-3 font-semibold w-52">เพดานการหัก</th>
                    <th className="py-3 pl-3 font-semibold">ตัวอย่างในทางปฏิบัติ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-orange-100 dark:divide-orange-900/30">
                  {LABOR_LAW_SEC76_RULES.map((r) => (
                    <tr
                      key={r.id}
                      className={
                        r.category === 'prohibited'
                          ? 'bg-red-50/70 dark:bg-red-950/25 text-red-950 dark:text-red-200'
                          : ''
                      }
                    >
                      <td className="py-3.5 pr-3 font-mono font-bold align-top whitespace-nowrap">
                        <span
                          className={
                            r.category === 'legal'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : r.category === 'prohibited'
                              ? 'text-red-700 dark:text-red-400'
                              : 'text-orange-600 dark:text-orange-400'
                          }
                        >
                          {r.code}
                        </span>
                      </td>
                      <td className="py-3.5 px-3 align-top">
                        <p className="font-semibold text-[#1E1B18] dark:text-orange-50">{r.title}</p>
                        <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">{r.legalRef}</p>
                        {r.penaltyNote && (
                          <p className="text-[11px] font-semibold text-red-700 dark:text-red-300 mt-1">
                            {r.penaltyNote}
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 px-3 align-top text-stone-700 dark:text-stone-300">
                        {r.consentRequired}
                      </td>
                      <td className="py-3.5 px-3 align-top text-stone-700 dark:text-stone-300">
                        {r.ceilingRule}
                      </td>
                      <td className="py-3.5 pl-3 align-top text-stone-600 dark:text-stone-300 leading-relaxed">
                        {r.examples}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {legalTab === 'brackets' && (
            <div className="overflow-x-auto">
              <table className="w-full text-xs sm:text-sm min-w-[640px] font-mono tabular-nums">
                <thead>
                  <tr className="text-left font-sans text-stone-500 dark:text-stone-400 border-b border-orange-200/80 dark:border-orange-900/40">
                    <th className="py-3 pr-3 font-semibold">ขั้น</th>
                    <th className="py-3 px-3 font-semibold">ช่วงเงินได้สุทธิต่อปี (บาท)</th>
                    <th className="py-3 px-3 text-center font-semibold">อัตราภาษี</th>
                    <th className="py-3 px-3 text-right font-semibold">ช่วงฐานเงินได้</th>
                    <th className="py-3 px-3 text-right font-semibold">ภาษีสูงสุดในขั้น</th>
                    <th className="py-3 pl-3 text-right font-semibold">ภาษีสะสมสูงสุด</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-orange-100 dark:divide-orange-900/30">
                  {THAI_TAX_BRACKETS.map((b) => (
                    <tr key={b.step}>
                      <td className="py-3 pr-3 text-stone-500">{b.step}</td>
                      <td className="py-3 px-3 font-semibold text-[#1E1B18] dark:text-orange-50">{b.label}</td>
                      <td className="py-3 px-3 text-center font-bold text-orange-600 dark:text-orange-400">
                        {b.rateLabel}
                      </td>
                      <td className="py-3 px-3 text-right text-stone-600 dark:text-stone-300">
                        {b.max ? (b.max - b.min).toLocaleString() : 'ไม่จำกัด'}
                      </td>
                      <td className="py-3 px-3 text-right text-stone-600 dark:text-stone-300">
                        {b.max ? b.maxTaxInBracket.toLocaleString() : 'ตามจริง'}
                      </td>
                      <td className="py-3 pl-3 text-right font-semibold text-[#1E1B18] dark:text-orange-50">
                        {b.max ? b.cumulativeTax.toLocaleString() : '1,265,000+'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {legalTab === 'allowances' && (
            <div className="overflow-x-auto">
              <table className="w-full text-xs sm:text-sm min-w-[680px]">
                <thead>
                  <tr className="text-left text-stone-500 dark:text-stone-400 border-b border-orange-200/80 dark:border-orange-900/40">
                    <th className="py-3 pr-3 font-semibold w-40">หมวด</th>
                    <th className="py-3 px-3 font-semibold">รายการหักค่าใช้จ่าย / ลดหย่อน</th>
                    <th className="py-3 px-3 font-semibold w-56">สิทธิสูงสุด</th>
                    <th className="py-3 pl-3 font-semibold">เงื่อนไขสำคัญ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-orange-100 dark:divide-orange-900/30">
                  {ALLOWANCE_TABLE.map((a, idx) => (
                    <tr key={idx}>
                      <td className="py-3 pr-3 text-stone-500 dark:text-stone-400">{a.group}</td>
                      <td className="py-3 px-3 font-semibold text-[#1E1B18] dark:text-orange-50">{a.name}</td>
                      <td className="py-3 px-3 font-medium text-emerald-700 dark:text-emerald-400 tabular-nums">
                        {a.limit}
                      </td>
                      <td className="py-3 pl-3 text-stone-600 dark:text-stone-300">{a.condition}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {legalTab === 'severance' && (
            <div className="space-y-4 overflow-x-auto">
              <div className="rounded-xl bg-orange-50/70 dark:bg-[#2A201B] border border-orange-200/70 dark:border-orange-900/40 p-4 flex items-start gap-2.5 text-xs sm:text-sm text-stone-700 dark:text-stone-300">
                <Info className="w-4 h-4 text-orange-600 dark:text-orange-400 shrink-0 mt-0.5" />
                <p>
                  ตาม <strong>กฎกระทรวงฉบับที่ 394 (พ.ศ. 2567)</strong> ค่าชดเชยที่ลูกจ้างได้รับเพราะเหตุถูกเลิกจ้างตามกฎหมายแรงงาน ได้รับยกเว้นภาษีเงินได้บุคคลธรรมดาสำหรับส่วนที่ไม่เกินค่าจ้าง <strong>400 วันสุดท้าย</strong> และไม่เกิน <strong>600,000 บาท</strong> (ไม่รวมกรณีลาออกเองหรือเกษียณอายุ)
                </p>
              </div>
              <table className="w-full text-xs sm:text-sm min-w-[600px]">
                <thead>
                  <tr className="text-left text-stone-500 dark:text-stone-400 border-b border-orange-200/80 dark:border-orange-900/40">
                    <th className="py-3 pr-3 font-semibold">อายุงานต่อเนื่อง</th>
                    <th className="py-3 px-3 text-center font-semibold">ค่าชดเชยตาม ม.118</th>
                    <th className="py-3 pl-3 font-semibold">เกณฑ์ยกเว้นภาษีหัก ณ ที่จ่าย</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-orange-100 dark:divide-orange-900/30">
                  {SEVERANCE_TIERS.map((s, idx) => (
                    <tr key={idx}>
                      <td className="py-3 pr-3 font-semibold text-[#1E1B18] dark:text-orange-50">{s.tenure}</td>
                      <td className="py-3 px-3 text-center font-mono tabular-nums font-bold text-orange-600 dark:text-orange-400">
                        {s.days} วัน
                      </td>
                      <td className="py-3 pl-3 text-stone-600 dark:text-stone-300">{s.taxExemptNote}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {legalTab === 'calendar' && (
            <div className="overflow-x-auto">
              <table className="w-full text-xs sm:text-sm min-w-[720px]">
                <thead>
                  <tr className="text-left text-stone-500 dark:text-stone-400 border-b border-orange-200/80 dark:border-orange-900/40">
                    <th className="py-3 pr-3 font-semibold w-28">แบบฟอร์ม</th>
                    <th className="py-3 px-3 font-semibold">รายการ</th>
                    <th className="py-3 px-3 font-semibold w-28">รอบยื่น</th>
                    <th className="py-3 px-3 font-semibold">ยื่นกระดาษ</th>
                    <th className="py-3 px-3 font-semibold">ยื่นออนไลน์</th>
                    <th className="py-3 pl-3 font-semibold">โทษหากยื่นล่าช้า</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-orange-100 dark:divide-orange-900/30">
                  {COMPLIANCE_DEADLINES.map((d) => (
                    <tr key={d.form}>
                      <td className="py-3.5 pr-3 font-display font-bold text-orange-600 dark:text-orange-400 whitespace-nowrap">
                        {d.form}
                      </td>
                      <td className="py-3.5 px-3 font-medium text-[#1E1B18] dark:text-orange-50">{d.name}</td>
                      <td className="py-3.5 px-3 text-stone-600 dark:text-stone-300 whitespace-nowrap">{d.frequency}</td>
                      <td className="py-3.5 px-3 text-stone-600 dark:text-stone-300">{d.paperDeadline}</td>
                      <td className="py-3.5 px-3 font-medium text-emerald-700 dark:text-emerald-400">
                        {d.onlineDeadline}
                      </td>
                      <td className="py-3.5 pl-3 text-stone-600 dark:text-stone-300">{d.penalty}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {legalTab === 'expat' && (
            <div className="space-y-4">
              <div className="overflow-x-auto">
                <table className="w-full text-xs sm:text-sm min-w-[860px]">
                  <thead>
                    <tr className="text-left text-stone-500 dark:text-stone-400 border-b border-orange-200/80 dark:border-orange-900/40">
                      <th className="py-3 pr-3 font-semibold">ประเภทเงินได้</th>
                      <th className="py-3 px-3 font-semibold">สถานะผู้รับ</th>
                      <th className="py-3 px-3 font-semibold">อัตราหัก</th>
                      <th className="py-3 px-3 font-semibold">สูตรออกให้ตลอดไป</th>
                      <th className="py-3 px-3 font-semibold text-right">Net 100k → ภาษี</th>
                      <th className="py-3 px-3 font-semibold text-right">Gross ยื่นแบบ</th>
                      <th className="py-3 pl-3 font-semibold">แบบฟอร์ม</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-orange-100 dark:divide-orange-900/30 tabular-nums">
                    {FOREIGN_GROSSUP_RATES.map((row) => (
                      <tr key={row.id} className="hover:bg-orange-50/40 dark:hover:bg-[#2A201B]/50">
                        <td className="py-3.5 pr-3 font-semibold text-[#1E1B18] dark:text-orange-50">
                          {row.incomeType}
                          <span className="block text-[11px] font-normal text-stone-500 mt-0.5">
                            {row.legalRef}
                          </span>
                        </td>
                        <td className="py-3.5 px-3 text-stone-600 dark:text-stone-300">
                          {row.recipientStatus}
                        </td>
                        <td className="py-3.5 px-3 font-mono font-bold text-orange-600 dark:text-orange-400 whitespace-nowrap">
                          {row.whtRateLabel}
                        </td>
                        <td className="py-3.5 px-3 font-mono text-xs text-stone-700 dark:text-stone-200">
                          {row.grossUpFormula}
                          <span className="block text-[11px] text-stone-500">
                            ({row.multiplierPercent})
                          </span>
                        </td>
                        <td className="py-3.5 px-3 text-right font-mono font-semibold text-orange-600 dark:text-orange-400 whitespace-nowrap">
                          {row.exampleNet100kTax}
                        </td>
                        <td className="py-3.5 px-3 text-right font-mono font-semibold text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                          {row.exampleNet100kGross}
                        </td>
                        <td className="py-3.5 pl-3 text-xs text-stone-600 dark:text-stone-300">
                          {row.formToFile}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="rounded-2xl bg-orange-50/70 dark:bg-[#2A201B] border border-orange-200/70 dark:border-orange-900/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-stone-700 dark:text-stone-200">
                <p className="leading-relaxed">
                  <strong>*หมายเหตุ:</strong> ตัวอย่างเงินเดือน Expat 100,000 บ./ด. คำนวณเบื้องต้นกรณีโสด (ลดหย่อนส่วนตัว 60,000 + ปกส. 10,500) และสำหรับค่าบริการนำเข้าจากต่างประเทศ อย่าลืมตรวจสอบอนุสัญญาภาษีซ้อน (DTA) และยื่น VAT 7% ด้วยแบบ <strong>ภ.พ.36</strong>
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSimulatorMode('expat-grossup');
                    scrollToSection('tax-simulator');
                  }}
                  className="px-4 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-semibold whitespace-nowrap shrink-0"
                >
                  เปิดเครื่องคำนวณต่างชาติ
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* 6. FAQ + NEXT STEP BANNER */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-8 space-y-4">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-orange-600 dark:text-orange-400">
              05. คำถามที่พบบ่อย (FAQ)
            </p>
            <h2 className="font-display font-bold text-2xl text-[#1E1B18] dark:text-orange-50">
              ข้อสงสัยยอดฮิตเรื่องภาษีเงินเดือนและกฎหมายแรงงาน
            </h2>
          </div>

          <div className="rounded-3xl bg-white dark:bg-[#1F1815] border border-orange-200/80 dark:border-orange-900/40 divide-y divide-orange-100 dark:divide-orange-900/40 soft-card">
            {TAX_FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaqIdx === idx;
              return (
                <div key={idx}>
                  <button
                    type="button"
                    onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                    className="w-full text-left p-5 flex items-start justify-between gap-4 hover:bg-orange-50/40 dark:hover:bg-[#261D18] transition-colors first:rounded-t-3xl last:rounded-b-3xl"
                  >
                    <span className="font-display font-semibold text-sm sm:text-base text-[#1E1B18] dark:text-orange-50 leading-snug">
                      {item.question}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-orange-500 shrink-0 mt-1 transition-transform duration-200 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-5 space-y-2 text-xs sm:text-sm text-stone-600 dark:text-stone-300 leading-relaxed">
                      <p>{item.answer}</p>
                      <p className="text-[11px] text-stone-400">อ้างอิง: {item.legalRef}</p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Side Editorial Visual Card */}
        <aside className="lg:col-span-4 rounded-3xl bg-white dark:bg-[#1F1815] border border-orange-200/80 dark:border-orange-900/40 overflow-hidden soft-card space-y-4">
          <ResilientPhoto
            src={TAX_HUB_IMAGES.excelTemplates}
            alt="หน้าจอคอมพิวเตอร์แสดงตารางเงินเดือนและสรุปภาษีใน Excel"
            fallbackTitle="ระบบเงินเดือน & คลังเทมเพลต HR"
            className="w-full h-48 object-cover"
          />
          <div className="px-6 pb-6 space-y-4">
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1.5">
                <CalendarClock className="w-3.5 h-3.5" />
                ต้องการระบบเงินเดือนทั้งองค์กร?
              </p>
              <h3 className="font-display font-bold text-lg text-[#1E1B18] dark:text-orange-50 leading-snug">
                ทดลองใช้ Web App HR &amp; Payroll ออกสลิป PDF อัตโนมัติ
              </h3>
              <p className="text-xs text-stone-600 dark:text-stone-300 leading-relaxed">
                เชื่อมต่อข้อมูลพนักงาน ใส่โลโก้บริษัท พิมพ์สลิปเงินเดือน หรือดูคลังเทมเพลตฟรีอีกกว่า 110+ ไฟล์ในเว็บของเรา
              </p>
            </div>
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => navigate('/webapps-demo?app=payroll')}
                className="w-full py-2.5 px-4 rounded-xl bg-[#1E1B18] dark:bg-orange-500 hover:bg-orange-600 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                เปิดตัวอย่างระบบเงินเดือน HR
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => navigate('/excel-templates')}
                className="w-full py-2.5 px-4 rounded-xl border border-orange-200 dark:border-orange-900/50 text-xs font-semibold text-stone-700 dark:text-stone-200 hover:border-orange-400 inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                <BookOpen className="w-3.5 h-3.5" />
                ดูคลังเทมเพลตฟรี 110+ แบบ
              </button>
            </div>
            <div className="pt-3 border-t border-orange-100 dark:border-orange-900/30 space-y-2">
              <p className="text-[11px] font-semibold text-stone-600 dark:text-stone-300">
                เห็นว่ามีประโยชน์ กดถูกใจหรือแชร์ให้ทีม HR / บัญชี
              </p>
              <SocialShareLikeBar
                itemKey="page-payroll-tax-hub"
                shareTitle="คู่มือหักภาษี ณ ที่จ่ายเงินเดือนพนักงาน & คลังไฟล์ Excel ฟรีตามกฎหมายแรงงาน (อัปเดต 2569)"
                sharePath="/payroll-tax-hub"
                baseLikes={28}
                showCopyLink={false}
                showCompactSocialText
              />
            </div>
            <p className="text-[11px] text-stone-400 leading-relaxed pt-2 border-t border-orange-100 dark:border-orange-900/30">
              หมายเหตุ: ข้อมูลนี้จัดทำขึ้นเพื่อการศึกษาและช่วยวางแผนเบื้องต้น กรณีมีข้อเท็จจริงเฉพาะทางควรตรวจสอบประกาศล่าสุดของกรมสรรพากรและกรมสวัสดิการและคุ้มครองแรงงานประกอบ
            </p>
          </div>
        </aside>
      </section>

      {/* ===== KNOWLEDGE MODULE READER MODAL ===== */}
      {activeModule && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setActiveModule(null)}
        >
          <div
            className="w-full max-w-3xl max-h-[88vh] overflow-y-auto rounded-3xl bg-white dark:bg-[#1F1815] border border-orange-200 dark:border-orange-900/50 p-6 sm:p-8 space-y-6 shadow-2xl animate-fade-in-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-orange-100 dark:border-orange-900/40 pb-4">
              <div className="space-y-1.5">
                <p className="text-xs text-stone-500 dark:text-stone-400">
                  <span className="font-semibold text-orange-600 dark:text-orange-400">
                    บทเรียนที่ {activeModule.number} · {activeModule.category}
                  </span>{' '}
                  · อ่าน {activeModule.readTime} · {activeModule.legalRef}
                </p>
                <h3 className="font-display font-bold text-xl sm:text-2xl text-[#1E1B18] dark:text-orange-50 leading-snug">
                  {activeModule.title}
                </h3>
              </div>
              <button
                type="button"
                aria-label="ปิดหน้าต่างบทเรียน"
                onClick={() => setActiveModule(null)}
                className="p-2 rounded-xl text-stone-500 hover:bg-stone-100 dark:hover:bg-[#2A201B] transition-colors shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Key Takeaways */}
            <div className="rounded-2xl bg-orange-50/70 dark:bg-[#2A201B] border border-orange-200/70 dark:border-orange-900/40 p-4 space-y-2">
              <p className="text-xs font-bold text-orange-800 dark:text-orange-300">
                สรุปสาระสำคัญของบทเรียน
              </p>
              <ul className="space-y-1.5 text-xs sm:text-sm text-stone-700 dark:text-stone-200">
                {activeModule.keyTakeaways.map((tk, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                    <span>{tk}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Lesson Body */}
            <div className="space-y-6">
              {activeModule.sections.map((sec, idx) => (
                <div key={idx} className="space-y-3">
                  <h4 className="font-display font-bold text-base sm:text-lg text-[#1E1B18] dark:text-orange-50">
                    {sec.heading}
                  </h4>
                  {sec.paragraphs?.map((p, i) => (
                    <p key={i} className="text-sm text-stone-700 dark:text-stone-300 leading-relaxed">
                      {p}
                    </p>
                  ))}
                  {sec.formula && (
                    <div className="rounded-2xl bg-stone-50 dark:bg-[#14100E] border border-stone-200 dark:border-orange-900/40 p-4 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-stone-600 dark:text-stone-400">
                          {sec.formula.label}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopyText(`mod-${idx}`, sec.formula!.expression)}
                          className="text-xs font-medium text-orange-600 dark:text-orange-400 hover:underline inline-flex items-center gap-1"
                        >
                          {copiedKey === `mod-${idx}` ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                          {copiedKey === `mod-${idx}` ? 'คัดลอกแล้ว' : 'คัดลอก'}
                        </button>
                      </div>
                      <code className="block font-mono text-xs sm:text-sm font-semibold text-[#1E1B18] dark:text-orange-200 break-words">
                        {sec.formula.expression}
                      </code>
                      {sec.formula.note && (
                        <p className="text-[11px] text-stone-500 dark:text-stone-400">{sec.formula.note}</p>
                      )}
                    </div>
                  )}
                  {sec.bullets && (
                    <ul className="space-y-1.5 text-sm text-stone-700 dark:text-stone-300 list-disc pl-5 leading-relaxed">
                      {sec.bullets.map((b, i) => (
                        <li key={i}>{b}</li>
                      ))}
                    </ul>
                  )}
                  {sec.table && (
                    <div className="overflow-x-auto rounded-xl border border-orange-200/70 dark:border-orange-900/40">
                      <table className="w-full text-xs sm:text-sm">
                        <thead>
                          <tr className="bg-orange-50/70 dark:bg-[#2A201B] text-left text-stone-700 dark:text-orange-100">
                            {sec.table.headers.map((h, i) => (
                              <th key={i} className="py-2.5 px-3 font-semibold">
                                {h}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-orange-100 dark:divide-orange-900/30">
                          {sec.table.rows.map((row, rIdx) => (
                            <tr key={rIdx}>
                              {row.map((cell, cIdx) => (
                                <td
                                  key={cIdx}
                                  className={`py-2.5 px-3 text-stone-700 dark:text-stone-300 ${
                                    cIdx === row.length - 1 ? 'tabular-nums font-medium' : ''
                                  }`}
                                >
                                  {cell}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Share & Like this Lesson */}
            <div className="pt-4 border-t border-orange-100 dark:border-orange-900/40">
              <SocialShareLikeBar
                itemKey={`tax-mod-${activeModule.id}`}
                shareTitle={`${activeModule.title} — ตลาดความรู้ภาษีเงินเดือน`}
                sharePath="/payroll-tax-hub#knowledge-market"
                baseLikes={Math.max(5, Math.round(activeModule.views * 0.2))}
                promptLabel="แชร์บทเรียนนี้:"
              />
            </div>

            {/* Footer Action to download matching Excel template */}
            {(() => {
              const matched = FREE_PAYROLL_EXCEL_TEMPLATES.find(
                (t) => t.slug === activeModule.recommendedTemplateSlug
              );
              if (!matched) return null;
              return (
                <div className="pt-4 border-t border-orange-100 dark:border-orange-900/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="text-xs">
                    <p className="text-stone-500 dark:text-stone-400">ไฟล์ Excel ตัวอย่างคู่กับบทเรียนนี้</p>
                    <p className="font-display font-bold text-sm text-[#1E1B18] dark:text-orange-50">
                      {matched.title}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDownloadTemplate(matched)}
                    className="px-5 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 shrink-0 whitespace-nowrap"
                  >
                    <Download className="w-4 h-4" />
                    ดาวน์โหลด .xlsx ฟรี
                  </button>
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* ===== EXCEL TEMPLATE PREVIEW MODAL ===== */}
      {previewTemplate && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setPreviewTemplate(null)}
        >
          <div
            className="w-full max-w-3xl max-h-[88vh] overflow-y-auto rounded-3xl bg-white dark:bg-[#1F1815] border border-orange-200 dark:border-orange-900/50 p-6 sm:p-8 space-y-5 shadow-2xl animate-fade-in-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-orange-100 dark:border-orange-900/40 pb-4">
              <div className="space-y-1">
                <p className="text-xs text-stone-500 dark:text-stone-400 font-mono">
                  {previewTemplate.code} · {previewTemplate.category} · {previewTemplate.fileSize} · {previewTemplate.legalTags}
                </p>
                <h3 className="font-display font-bold text-xl text-[#1E1B18] dark:text-orange-50">
                  {previewTemplate.title}
                </h3>
              </div>
              <button
                type="button"
                aria-label="ปิดหน้าต่างตัวอย่างไฟล์"
                onClick={() => setPreviewTemplate(null)}
                className="p-2 rounded-xl text-stone-500 hover:bg-stone-100 dark:hover:bg-[#2A201B]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-sm text-stone-600 dark:text-stone-300 leading-relaxed">
              {previewTemplate.shortDesc}
            </p>

            <div className="space-y-2">
              <p className="text-xs font-bold text-[#1E1B18] dark:text-orange-100">
                ชีตงานทั้งหมดภายในไฟล์ ({previewTemplate.sheets.length} ชีต)
              </p>
              <p className="text-xs text-stone-600 dark:text-stone-300">
                {previewTemplate.sheets.map((s, i) => `${i + 1}. ${s}`).join('   ·   ')}
              </p>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-bold text-[#1E1B18] dark:text-orange-100">
                ตัวอย่างโครงสร้างตารางและข้อมูลตั้งต้น
              </p>
              <div className="overflow-x-auto rounded-xl border border-orange-200/80 dark:border-orange-900/40">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-[#1E1B18] text-white text-left">
                      {previewTemplate.columnsPreview.map((col, idx) => (
                        <th key={idx} className="py-2 px-2.5 font-semibold whitespace-nowrap">
                          {col}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-orange-100 dark:divide-orange-900/30 font-mono tabular-nums">
                    {previewTemplate.sampleRows.map((r, rIdx) => (
                      <tr key={rIdx} className={rIdx % 2 === 1 ? 'bg-orange-50/50 dark:bg-[#2A201B]/60' : ''}>
                        {r.map((cell, cIdx) => (
                          <td key={cIdx} className="py-2 px-2.5 whitespace-nowrap text-stone-700 dark:text-stone-200">
                            {cell}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-bold text-[#1E1B18] dark:text-orange-100">
                สูตรคำนวณสำคัญในไฟล์นี้
              </p>
              <div className="space-y-2">
                {previewTemplate.keyFormulas.map((f, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl bg-stone-50 dark:bg-[#14100E] border border-stone-200 dark:border-orange-900/40 px-3 py-2 flex items-center justify-between gap-2"
                  >
                    <code className="text-[11px] font-mono text-stone-700 dark:text-orange-200 break-all">
                      {f}
                    </code>
                    <button
                      type="button"
                      onClick={() => handleCopyText(`tpl-f-${idx}`, f)}
                      className="text-xs text-orange-600 dark:text-orange-400 hover:underline shrink-0"
                    >
                      {copiedKey === `tpl-f-${idx}` ? 'คัดลอกแล้ว' : 'คัดลอก'}
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-3 border-t border-orange-100 dark:border-orange-900/40">
              <SocialShareLikeBar
                itemKey={`tax-tpl-${previewTemplate.slug}`}
                shareTitle={`แจกฟรีไฟล์ Excel: ${previewTemplate.title}`}
                sharePath="/payroll-tax-hub#free-excel-library"
                baseLikes={Math.max(4, Math.round(previewTemplate.downloads * 0.25))}
                promptLabel="แชร์ไฟล์ฟรีนี้:"
              />
            </div>

            <div className="pt-4 border-t border-orange-100 dark:border-orange-900/40 flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-stone-500 font-mono">{previewTemplate.filename}</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPreviewTemplate(null)}
                  className="px-4 py-2 rounded-xl border border-stone-200 dark:border-orange-900/50 text-xs font-semibold text-stone-700 dark:text-stone-300"
                >
                  ปิด
                </button>
                <button
                  type="button"
                  onClick={() => handleDownloadTemplate(previewTemplate)}
                  className="px-5 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Download className="w-4 h-4" />
                  ดาวน์โหลดไฟล์ .xlsx ฟรี
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
