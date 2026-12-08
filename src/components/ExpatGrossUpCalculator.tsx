import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  FileSpreadsheet,
  Globe2,
  Info,
  RotateCcw,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { resolveApiUrl } from '../lib/catalogClient';
import {
  calculateExpatProgressiveGrossUp,
  calculateFlatForeignGrossUp,
  CurrencyPreset,
  ExpatTaxMethod,
  FOREIGN_CURRENCIES,
} from '../data/payrollTaxKnowledgeData';

type ForeignScenario = 'expat-salary' | 'foreign-service';

function fmt(val: number, decimals = 2): string {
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
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function downloadFallbackSpreadsheet(title: string, headers: string[], rows: string[][], filename: string) {
  const headerXml = `<Row>${headers
    .map((h) => `<Cell ss:StyleID="hdr"><Data ss:Type="String">${escapeXml(h)}</Data></Cell>`)
    .join('')}</Row>`;
  const bodyXml = rows
    .map(
      (r) =>
        `<Row>${r
          .map((c) => {
            const num = Number(String(c).replace(/,/g, ''));
            const isNum = c !== '' && !Number.isNaN(num) && /^-?\d+(\.\d+)?$/.test(String(c).replace(/,/g, ''));
            return isNum
              ? `<Cell><Data ss:Type="Number">${num}</Data></Cell>`
              : `<Cell><Data ss:Type="String">${escapeXml(c)}</Data></Cell>`;
          })
          .join('')}</Row>`
    )
    .join('');
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
  <Styles>
    <Style ss:ID="title"><Font ss:Bold="1" ss:Size="13" ss:Color="#FFFFFF"/><Interior ss:Color="#EA580C" ss:Pattern="Solid"/></Style>
    <Style ss:ID="hdr"><Font ss:Bold="1" ss:Color="#FFFFFF"/><Interior ss:Color="#1E1B18" ss:Pattern="Solid"/></Style>
  </Styles>
  <Worksheet ss:Name="Expat_GrossUp_Tax">
    <Table>
      <Row><Cell ss:StyleID="title"><Data ss:Type="String">${escapeXml(title)}</Data></Cell></Row>
      ${headerXml}
      ${bodyXml}
    </Table>
  </Worksheet>
</Workbook>`;
  const blob = new Blob([xml], { type: 'application/vnd.ms-excel;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.replace(/\.xlsx$/i, '.xls');
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

const FLAT_RATE_PRESETS = [
  { rate: 15, label: '15%', desc: 'บริการ/ที่ปรึกษา/ลิขสิทธิ์ (ภ.ง.ด.54)' },
  { rate: 10, label: '10%', desc: 'เงินปันผล / DTA' },
  { rate: 5, label: '5%', desc: 'ลิขสิทธิ์ DTA / นักแสดง' },
  { rate: 3, label: '3%', desc: 'มีสาขา PE ในไทย' },
  { rate: 17, label: '17%', desc: 'LTR / IBC / EEC' },
];

export const ExpatGrossUpCalculator: React.FC = () => {
  const { showToast, trackLinkClick } = useApp();

  // ===== Scenario Switch =====
  const [scenario, setScenario] = useState<ForeignScenario>('expat-salary');

  // ===== Shared Currency State =====
  const [currencyCode, setCurrencyCode] = useState<CurrencyPreset['code']>('THB');
  const [fxRate, setFxRate] = useState<number>(1);

  // ===== Scenario A: Expat Salary (ภ.ง.ด.1) =====
  const [netSalaryInput, setNetSalaryInput] = useState<number>(100000);
  const [netBenefitInput, setNetBenefitInput] = useState<number>(15000); // ค่าเช่าบ้าน/ค่าเล่าเรียน
  const [netBonusInput, setNetBonusInput] = useState<number>(0);
  const [expatMethod, setExpatMethod] = useState<ExpatTaxMethod>('forever');
  const [isTaxResident, setIsTaxResident] = useState<boolean>(true); // >= 180 วัน/ปี
  const [companyPaysSso, setCompanyPaysSso] = useState<boolean>(true);
  const [includeSso, setIncludeSso] = useState<boolean>(true);
  const [ssoCeiling, setSsoCeiling] = useState<17500 | 15000>(17500);
  const [hasSpouseInThailand, setHasSpouseInThailand] = useState<boolean>(false);
  const [childrenInThailand, setChildrenInThailand] = useState<number>(0);
  const [extraAllowanceThb, setExtraAllowanceThb] = useState<number>(0);
  const [showIterations, setShowIterations] = useState<boolean>(true);

  // ===== Scenario B: Foreign Service / Company (ภ.ง.ด.54 / ภ.ง.ด.3) =====
  const [serviceNetInput, setServiceNetInput] = useState<number>(100000);
  const [flatRatePct, setFlatRatePct] = useState<number>(15);
  const [flatMode, setFlatMode] = useState<'forever' | 'once'>('forever');
  const [includePp36Vat, setIncludePp36Vat] = useState<boolean>(true);

  // ===== UI State =====
  const [copiedFormula, setCopiedFormula] = useState<boolean>(false);
  const [exporting, setExporting] = useState<boolean>(false);

  const activeCurrency = useMemo(
    () => FOREIGN_CURRENCIES.find((c) => c.code === currencyCode) || FOREIGN_CURRENCIES[0],
    [currencyCode]
  );

  const safeFx = Math.max(0.0001, fxRate || 1);

  const handleSelectCurrency = (code: CurrencyPreset['code']) => {
    const prevFx = safeFx;
    const preset = FOREIGN_CURRENCIES.find((c) => c.code === code) || FOREIGN_CURRENCIES[0];
    setCurrencyCode(code);
    setFxRate(preset.defaultRate);
    // Convert current input softly so user sees comparable magnitude
    if (preset.defaultRate > 0) {
      const nextSal = Math.round((netSalaryInput * prevFx) / preset.defaultRate);
      const nextBen = Math.round((netBenefitInput * prevFx) / preset.defaultRate);
      const nextBon = Math.round((netBonusInput * prevFx) / preset.defaultRate);
      const nextSrv = Math.round((serviceNetInput * prevFx) / preset.defaultRate);
      setNetSalaryInput(nextSal);
      setNetBenefitInput(nextBen);
      setNetBonusInput(nextBon);
      setServiceNetInput(nextSrv);
    }
  };

  const resetValues = () => {
    setCurrencyCode('THB');
    setFxRate(1);
    setNetSalaryInput(100000);
    setNetBenefitInput(15000);
    setNetBonusInput(0);
    setExpatMethod('forever');
    setIsTaxResident(true);
    setCompanyPaysSso(true);
    setIncludeSso(true);
    setSsoCeiling(17500);
    setHasSpouseInThailand(false);
    setChildrenInThailand(0);
    setExtraAllowanceThb(0);
    setServiceNetInput(100000);
    setFlatRatePct(15);
    setFlatMode('forever');
    setIncludePp36Vat(true);
  };

  // ===== Expat Salary Calculation =====
  const netSalaryThb = Math.max(0, netSalaryInput) * safeFx;
  const netBenefitThb = Math.max(0, netBenefitInput) * safeFx;
  const netBonusThb = Math.max(0, netBonusInput) * safeFx;

  const monthlySsoThb = useMemo(() => {
    if (!includeSso || netSalaryThb <= 0) return 0;
    return Math.round(Math.min(Math.max(netSalaryThb, 1650), ssoCeiling) * 0.05);
  }, [includeSso, netSalaryThb, ssoCeiling]);

  const annualAllowancesWithoutSsoThb = useMemo(() => {
    const personal = 60000;
    const spouse = hasSpouseInThailand ? 60000 : 0;
    const children = Math.max(0, childrenInThailand) * 30000;
    const extra = isTaxResident ? Math.max(0, extraAllowanceThb) : 0;
    return personal + spouse + children + extra;
  }, [hasSpouseInThailand, childrenInThailand, extraAllowanceThb, isTaxResident]);

  const expatResult = useMemo(
    () =>
      calculateExpatProgressiveGrossUp({
        netMonthlySalaryThb: netSalaryThb,
        netMonthlyBenefitThb: netBenefitThb,
        netAnnualBonusThb: netBonusThb,
        annualAllowancesWithoutSsoThb,
        companyPaysSso: includeSso && companyPaysSso,
        monthlySsoThb,
        method: expatMethod,
      }),
    [
      netSalaryThb,
      netBenefitThb,
      netBonusThb,
      annualAllowancesWithoutSsoThb,
      includeSso,
      companyPaysSso,
      monthlySsoThb,
      expatMethod,
    ]
  );

  // Compare all 3 methods side by side
  const comparison = useMemo(() => {
    const base = {
      netMonthlySalaryThb: netSalaryThb,
      netMonthlyBenefitThb: netBenefitThb,
      netAnnualBonusThb: netBonusThb,
      annualAllowancesWithoutSsoThb,
      companyPaysSso: includeSso && companyPaysSso,
      monthlySsoThb,
    };
    return {
      forever: calculateExpatProgressiveGrossUp({ ...base, method: 'forever' }),
      once: calculateExpatProgressiveGrossUp({ ...base, method: 'once' }),
      flat17: calculateExpatProgressiveGrossUp({ ...base, method: 'flat17' }),
    };
  }, [
    netSalaryThb,
    netBenefitThb,
    netBonusThb,
    annualAllowancesWithoutSsoThb,
    includeSso,
    companyPaysSso,
    monthlySsoThb,
  ]);

  // ===== Foreign Service / Flat-Rate Calculation =====
  const serviceNetThb = Math.max(0, serviceNetInput) * safeFx;
  const flatResult = useMemo(
    () =>
      calculateFlatForeignGrossUp({
        netThb: serviceNetThb,
        ratePercent: flatRatePct,
        mode: flatMode,
        includePp36Vat,
      }),
    [serviceNetThb, flatRatePct, flatMode, includePp36Vat]
  );

  // Excel Formula Snippet
  const excelFormula = useMemo(() => {
    if (scenario === 'foreign-service') {
      const rDec = (flatRatePct / 100).toFixed(4).replace(/0+$/, '').replace(/\.$/, '');
      if (flatMode === 'forever') {
        return `=ROUND(B5*${rDec}/(1-${rDec}),2)   |   Gross = ROUND(B5/(1-${rDec}),2)`;
      }
      return `=ROUND(B5*${rDec},2)   |   Gross = ROUND(B5+C5,2)`;
    }
    if (expatMethod === 'flat17') {
      return '=ROUND((B5*12)*0.17/0.83/12,2)   |   Gross/ด. = ROUND(B5/0.83,2)';
    }
    if (expatMethod === 'once') {
      return '=ROUND(Tax_Tier1/12,2)   |   Gross/ด. = Net + (Tax_Tier1/12)';
    }
    return `=ROUND(${Math.round(expatResult.baseTaxTier1AnnualThb)}/(1-${(expatResult.finalMarginalRatePercent / 100).toFixed(2)}),2)   (ใช้ตารางวนซ้ำ 10 ทอดในไฟล์ Excel หากข้ามขั้นบันได)`;
  }, [scenario, flatRatePct, flatMode, expatMethod, expatResult]);

  const handleCopyFormula = () => {
    navigator.clipboard?.writeText(excelFormula).catch(() => {});
    setCopiedFormula(true);
    showToast({ type: 'success', title: 'คัดลอกสูตร Excel แล้ว' });
    setTimeout(() => setCopiedFormula(false), 2000);
  };

  const handleExportExcel = async () => {
    setExporting(true);
    const params = new URLSearchParams({
      scenario,
      currency: currencyCode,
      fxRate: String(safeFx),
      netSalary: String(Math.round(netSalaryThb)),
      netBenefit: String(Math.round(netBenefitThb)),
      netBonus: String(Math.round(netBonusThb)),
      expatMethod,
      isTaxResident: isTaxResident ? '1' : '0',
      companyPaysSso: includeSso && companyPaysSso ? '1' : '0',
      monthlySso: String(monthlySsoThb),
      annualAllowances: String(Math.round(annualAllowancesWithoutSsoThb)),
      serviceNet: String(Math.round(serviceNetThb)),
      flatRate: String(flatRatePct),
      flatMode,
      includePp36: includePp36Vat ? '1' : '0',
    });
    const filename =
      scenario === 'expat-salary'
        ? `Expat_GrossUp_Salary_${Math.round(netSalaryThb)}THB.xlsx`
        : `Foreign_WHT_GrossUp_${flatRatePct}pct_${Math.round(serviceNetThb)}THB.xlsx`;

    trackLinkClick(
      `export-expat-${scenario}`,
      `ส่งออก Excel ภาษีออกให้ชาวต่างชาติ (${scenario})`,
      `/api/payroll-tax-templates/expat-export`
    );

    try {
      const res = await fetch(resolveApiUrl(`/api/payroll-tax-templates/expat-export?${params.toString()}`));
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
        showToast({
          type: 'success',
          title: 'ส่งออกไฟล์ Excel ภาษีชาวต่างชาติสำเร็จ',
          description: 'มีสูตรคำนวณจริง + ตารางพิสูจน์ย้อนกลับ 10 ทอดครบถ้วน',
        });
      } else {
        throw new Error('fallback');
      }
    } catch {
      if (scenario === 'expat-salary') {
        downloadFallbackSpreadsheet(
          'รายงานคำนวณภาษีที่ออกให้พนักงานชาวต่างชาติ (Expat Gross-Up)',
          ['รายการ', 'ต่อเดือน (บาท)', 'ต่อปี (บาท)'],
          [
            ['เงินเดือนสุทธิที่ต่างชาติรับ (Net)', fmt(netSalaryThb), fmt(netSalaryThb * 12)],
            ['สวัสดิการที่เสียภาษี (เช่น ค่าเช่าบ้าน)', fmt(netBenefitThb), fmt(netBenefitThb * 12)],
            ['โบนัสสุทธิทั้งปี', fmt(netBonusThb / 12), fmt(netBonusThb)],
            ['ภาษีที่บริษัทออกให้แทน', fmt(expatResult.employerPaidTaxMonthlyAvgThb), fmt(expatResult.employerPaidTaxAnnualThb)],
            ['ยอด Gross ยื่น ภ.ง.ด.1', fmt(expatResult.grossMonthlyAvgThb), fmt(expatResult.grossAnnualThb)],
            ['พิสูจน์รับสุทธิ (Gross − ภาษี)', fmt(expatResult.proofNetAfterTaxMonthlyAvgThb), fmt(expatResult.proofNetAfterTaxAnnualThb)],
          ],
          filename
        );
      } else {
        downloadFallbackSpreadsheet(
          'รายงานคำนวณภาษีที่ออกให้ชาวต่างชาติ / บริษัทต่างประเทศ (ภ.ง.ด.54)',
          ['รายการ', 'จำนวนเงิน (บาท)'],
          [
            ['ยอดเงินที่ชาวต่างชาติได้รับเต็ม (Net)', fmt(flatResult.netThb)],
            [`ภาษีหัก ณ ที่จ่ายที่บริษัทออกให้ (${flatRatePct}%)`, fmt(flatResult.employerPaidWhtThb)],
            ['ยอดเงินได้ยื่นแบบ (Gross)', fmt(flatResult.grossThb)],
            ['VAT ภ.พ.36 (7%)', fmt(flatResult.pp36VatOnGrossThb)],
            ['รวมเงินสดที่บริษัทจ่ายทั้งหมด', fmt(flatResult.totalCompanyCashOutThb)],
          ],
          filename
        );
      }
      showToast({ type: 'success', title: 'ส่งออกไฟล์รายงานสำเร็จ' });
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Sub-Scenario Switcher + Action Buttons */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 rounded-2xl bg-orange-50/70 dark:bg-[#2A201B]/80 border border-orange-200/80 dark:border-orange-900/40 p-3 sm:p-4">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setScenario('expat-salary')}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors ${
              scenario === 'expat-salary'
                ? 'bg-[#1E1B18] dark:bg-orange-500 text-white shadow-sm'
                : 'bg-white dark:bg-[#1F1815] text-stone-700 dark:text-stone-200 border border-orange-200/80 dark:border-orange-900/40 hover:border-orange-400'
            }`}
          >
            <UserCheck className="w-4 h-4" />
            1. เงินเดือนพนักงานต่างชาติ (ภ.ง.ด.1 / LTR 17%)
          </button>
          <button
            type="button"
            onClick={() => setScenario('foreign-service')}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors ${
              scenario === 'foreign-service'
                ? 'bg-[#1E1B18] dark:bg-orange-500 text-white shadow-sm'
                : 'bg-white dark:bg-[#1F1815] text-stone-700 dark:text-stone-200 border border-orange-200/80 dark:border-orange-900/40 hover:border-orange-400'
            }`}
          >
            <Building2 className="w-4 h-4" />
            2. จ่ายค่าบริการ / ที่ปรึกษา / บริษัทต่างชาติ (ภ.ง.ด.54 &amp; ภ.พ.36)
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={resetValues}
            className="px-3.5 py-2 rounded-xl border border-orange-200 dark:border-orange-900/50 bg-white dark:bg-[#1F1815] text-xs font-semibold text-stone-700 dark:text-stone-300 hover:border-orange-400 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            รีเซ็ต
          </button>
          <button
            type="button"
            onClick={handleExportExcel}
            disabled={exporting}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            {exporting ? 'กำลังสร้างไฟล์...' : 'ส่งออก Excel ต่างชาติ (.xlsx)'}
          </button>
        </div>
      </div>

      {/* Main 2-Zone Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT: Control Deck (5 cols) */}
        <div className="lg:col-span-5 rounded-3xl bg-white dark:bg-[#1F1815] border border-orange-200/80 dark:border-orange-900/40 p-6 space-y-5 soft-card">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-orange-100 dark:border-orange-900/40">
            <h3 className="font-display font-bold text-base text-[#1E1B18] dark:text-orange-50 inline-flex items-center gap-2">
              <Globe2 className="w-4 h-4 text-orange-500" />
              {scenario === 'expat-salary'
                ? 'ตั้งค่าเงินเดือนสุทธิ Expat (รับเต็ม)'
                : 'ตั้งค่ายอดจ่ายต่างชาติ (รับเต็ม)'}
            </h3>
            <span className="text-[11px] font-mono text-stone-500 dark:text-stone-400">
              ป.96/2543
            </span>
          </div>

          {/* Currency & BOT Exchange Rate */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[#1E1B18] dark:text-orange-100">
                สกุลเงินตามสัญญา
              </span>
              {currencyCode !== 'THB' && (
                <span className="text-[11px] text-stone-500 dark:text-stone-400 font-mono tabular-nums">
                  1 {currencyCode} = {safeFx} THB
                </span>
              )}
            </div>
            <div className="grid grid-cols-6 gap-1.5">
              {FOREIGN_CURRENCIES.map((cur) => (
                <button
                  key={cur.code}
                  type="button"
                  onClick={() => handleSelectCurrency(cur.code)}
                  className={`py-1.5 rounded-lg text-[11px] font-mono font-bold border transition-colors ${
                    currencyCode === cur.code
                      ? 'bg-orange-500 text-white border-orange-500'
                      : 'bg-stone-50 dark:bg-[#2A201B] text-stone-700 dark:text-stone-200 border-stone-200 dark:border-orange-900/40 hover:border-orange-400'
                  }`}
                >
                  {cur.code}
                </button>
              ))}
            </div>
            {currencyCode !== 'THB' && (
              <div className="flex items-center justify-between gap-3 pt-1">
                <label htmlFor="expat-fx" className="text-xs text-stone-600 dark:text-stone-400">
                  อัตราแลกเปลี่ยน ธปท. (บาท / 1 {currencyCode})
                </label>
                <input
                  id="expat-fx"
                  type="number"
                  step="0.01"
                  min={0.01}
                  value={fxRate}
                  onChange={(e) => setFxRate(Math.max(0.0001, Number(e.target.value) || 0))}
                  className="w-28 text-right px-2.5 py-1.5 rounded-lg bg-orange-50/70 dark:bg-[#2A201B] border border-orange-200 dark:border-orange-900/50 text-xs font-mono font-bold tabular-nums text-[#1E1B18] dark:text-orange-50 focus:outline-none focus:border-orange-500"
                />
              </div>
            )}
          </div>

          {scenario === 'expat-salary' ? (
            <>
              {/* Net Monthly Salary */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs sm:text-sm">
                  <label htmlFor="expat-net-salary" className="font-semibold text-[#1E1B18] dark:text-orange-100">
                    เงินเดือนสุทธิที่รับจริง ({currencyCode}/เดือน)
                  </label>
                  <input
                    id="expat-net-salary"
                    type="number"
                    min={0}
                    step={currencyCode === 'THB' ? 5000 : 100}
                    value={netSalaryInput}
                    onChange={(e) => setNetSalaryInput(Math.max(0, Number(e.target.value) || 0))}
                    className="w-36 text-right px-3 py-1.5 rounded-lg bg-orange-50/70 dark:bg-[#2A201B] border border-orange-200 dark:border-orange-900/50 font-mono font-bold tabular-nums text-[#1E1B18] dark:text-orange-50 focus:outline-none focus:border-orange-500"
                  />
                </div>
                {currencyCode === 'THB' && (
                  <input
                    type="range"
                    min={20000}
                    max={500000}
                    step={5000}
                    value={Math.min(500000, netSalaryInput)}
                    onChange={(e) => setNetSalaryInput(Number(e.target.value))}
                    className="w-full accent-orange-500 cursor-pointer"
                  />
                )}
                {currencyCode !== 'THB' && (
                  <p className="text-[11px] text-stone-500 dark:text-stone-400 font-mono tabular-nums text-right">
                    ≈ {fmt(netSalaryThb)} บาท/เดือน
                  </p>
                )}
              </div>

              {/* Taxable Benefits + Bonus */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label htmlFor="expat-benefit" className="text-xs font-semibold text-stone-700 dark:text-stone-200">
                    ค่าเช่าบ้าน/สวัสดิการ ({currencyCode}/ด.)
                  </label>
                  <input
                    id="expat-benefit"
                    type="number"
                    min={0}
                    step={currencyCode === 'THB' ? 1000 : 50}
                    value={netBenefitInput}
                    onChange={(e) => setNetBenefitInput(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full text-right px-3 py-2 rounded-lg bg-stone-50 dark:bg-[#2A201B] border border-stone-200 dark:border-orange-900/50 text-xs font-mono font-semibold tabular-nums text-[#1E1B18] dark:text-orange-50 focus:outline-none focus:border-orange-500"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="expat-bonus" className="text-xs font-semibold text-stone-700 dark:text-stone-200">
                    โบนัสรับสุทธิ ({currencyCode}/ปี)
                  </label>
                  <input
                    id="expat-bonus"
                    type="number"
                    min={0}
                    step={currencyCode === 'THB' ? 10000 : 500}
                    value={netBonusInput}
                    onChange={(e) => setNetBonusInput(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full text-right px-3 py-2 rounded-lg bg-stone-50 dark:bg-[#2A201B] border border-stone-200 dark:border-orange-900/50 text-xs font-mono font-semibold tabular-nums text-[#1E1B18] dark:text-orange-50 focus:outline-none focus:border-orange-500"
                  />
                </div>
              </div>

              {/* Employer-paid Tax Method */}
              <div className="space-y-2 pt-2 border-t border-orange-100 dark:border-orange-900/30">
                <p className="text-xs font-semibold text-[#1E1B18] dark:text-orange-100">
                  รูปแบบการออกภาษีให้ตามสัญญา
                </p>
                <div className="grid grid-cols-1 gap-1.5">
                  {[
                    {
                      id: 'forever' as const,
                      title: 'ออกภาษีให้ตลอดไป (รับเต็ม 100% ทุกทอด)',
                      sub: 'คำนวณภาษีซ้อนภาษีจน Gross − Tax = Net เป๊ะ · ติ๊ก 50 ทวิ ช่อง 4',
                    },
                    {
                      id: 'once' as const,
                      title: 'ออกภาษีให้ครั้งเดียว (1 ทอด)',
                      sub: 'บริษัทออกภาษีรอบแรกให้ พนักงานจ่ายส่วนต่างภาษีซ้อนเอง · ช่อง 3',
                    },
                    {
                      id: 'flat17' as const,
                      title: 'อัตราพิเศษคงที่ 17% (LTR Visa / IBC / EEC)',
                      sub: 'สูตร Net ÷ 0.83 (ตัวคูณ 20.4819%) ไม่ต้องหักค่าใช้จ่าย/ลดหย่อน',
                    },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setExpatMethod(opt.id)}
                      className={`text-left px-3.5 py-2.5 rounded-xl border transition-colors ${
                        expatMethod === opt.id
                          ? 'bg-orange-50 dark:bg-orange-950/40 border-orange-500 text-[#1E1B18] dark:text-orange-50'
                          : 'bg-white dark:bg-[#1F1815] border-stone-200 dark:border-orange-900/40 text-stone-700 dark:text-stone-300 hover:border-orange-300'
                      }`}
                    >
                      <p className="text-xs font-bold">{opt.title}</p>
                      <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">{opt.sub}</p>
                    </button>
                  ))}
                </div>
              </div>

              {/* Tax Residency 180-day Rule */}
              {expatMethod !== 'flat17' && (
                <div className="space-y-3 pt-2 border-t border-orange-100 dark:border-orange-900/30">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#1E1B18] dark:text-orange-100">
                      ระยะเวลาอยู่ในไทย (ม.41)
                    </span>
                    <div className="inline-flex rounded-lg bg-stone-100 dark:bg-[#2A201B] p-0.5 text-[11px] font-semibold">
                      <button
                        type="button"
                        onClick={() => setIsTaxResident(true)}
                        className={`px-2.5 py-1 rounded-md transition-colors ${
                          isTaxResident
                            ? 'bg-white dark:bg-[#1F1815] text-orange-600 dark:text-orange-400 shadow-sm'
                            : 'text-stone-600 dark:text-stone-400'
                        }`}
                      >
                        ≥ 180 วัน (Resident)
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsTaxResident(false)}
                        className={`px-2.5 py-1 rounded-md transition-colors ${
                          !isTaxResident
                            ? 'bg-white dark:bg-[#1F1815] text-orange-600 dark:text-orange-400 shadow-sm'
                            : 'text-stone-600 dark:text-stone-400'
                        }`}
                      >
                        &lt; 180 วัน
                      </button>
                    </div>
                  </div>
                  {!isTaxResident && (
                    <p className="text-[11px] text-amber-800 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/50 rounded-xl p-2.5 leading-relaxed">
                      <strong>Non-Resident (&lt; 180 วัน/ปี):</strong> หักค่าใช้จ่าย 100,000 บ. และลดหย่อนส่วนตัว 60,000 บ. ได้ แต่ลดหย่อนคู่สมรส/บุตรได้เฉพาะกรณีที่คู่สมรส/บุตรอาศัยอยู่ในประเทศไทยเท่านั้น (ม.47)
                    </p>
                  )}

                  {/* Allowances */}
                  <div className="grid grid-cols-2 gap-2.5 text-xs">
                    <label className="flex items-center gap-2 p-2.5 rounded-xl bg-stone-50 dark:bg-[#2A201B] border border-stone-200 dark:border-orange-900/40 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={hasSpouseInThailand}
                        onChange={(e) => setHasSpouseInThailand(e.target.checked)}
                        className="accent-orange-500 rounded"
                      />
                      <span className="text-stone-700 dark:text-stone-200">
                        คู่สมรสในไทย (+60k)
                      </span>
                    </label>
                    <div className="flex items-center justify-between p-2.5 rounded-xl bg-stone-50 dark:bg-[#2A201B] border border-stone-200 dark:border-orange-900/40">
                      <span className="text-stone-700 dark:text-stone-200">บุตรในไทย</span>
                      <input
                        type="number"
                        min={0}
                        max={10}
                        value={childrenInThailand}
                        onChange={(e) => setChildrenInThailand(Math.max(0, Math.min(10, Number(e.target.value) || 0)))}
                        className="w-12 text-center py-0.5 rounded bg-white dark:bg-[#1F1815] border border-stone-200 dark:border-orange-900/50 font-mono font-bold"
                      />
                    </div>
                  </div>

                  {isTaxResident && (
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <label htmlFor="expat-extra-all" className="text-stone-600 dark:text-stone-300">
                        ลดหย่อนอื่นๆ / ปี (PVD, ประกันชีวิต, บิดามารดา)
                      </label>
                      <input
                        id="expat-extra-all"
                        type="number"
                        min={0}
                        step={5000}
                        value={extraAllowanceThb}
                        onChange={(e) => setExtraAllowanceThb(Math.max(0, Number(e.target.value) || 0))}
                        className="w-28 text-right px-2.5 py-1.5 rounded-lg bg-stone-50 dark:bg-[#2A201B] border border-stone-200 dark:border-orange-900/50 font-mono font-semibold tabular-nums"
                      />
                    </div>
                  )}
                </div>
              )}

              {/* Social Security Toggle */}
              <div className="space-y-2 pt-2 border-t border-orange-100 dark:border-orange-900/30 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-2 font-semibold text-[#1E1B18] dark:text-orange-100 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeSso}
                      onChange={(e) => setIncludeSso(e.target.checked)}
                      className="accent-orange-500 rounded"
                    />
                    อยู่ในระบบประกันสังคม ม.33
                  </label>
                  {includeSso && (
                    <div className="inline-flex rounded-lg bg-stone-100 dark:bg-[#2A201B] p-0.5 text-[11px] font-mono">
                      <button
                        type="button"
                        onClick={() => setSsoCeiling(17500)}
                        className={`px-2 py-0.5 rounded ${
                          ssoCeiling === 17500
                            ? 'bg-white dark:bg-[#1F1815] text-orange-600 font-bold'
                            : 'text-stone-500'
                        }`}
                      >
                        875 บ.
                      </button>
                      <button
                        type="button"
                        onClick={() => setSsoCeiling(15000)}
                        className={`px-2 py-0.5 rounded ${
                          ssoCeiling === 15000
                            ? 'bg-white dark:bg-[#1F1815] text-orange-600 font-bold'
                            : 'text-stone-500'
                        }`}
                      >
                        750 บ.
                      </button>
                    </div>
                  )}
                </div>
                {includeSso && (
                  <label className="flex items-start gap-2 p-2.5 rounded-xl bg-stone-50 dark:bg-[#2A201B] border border-stone-200 dark:border-orange-900/40 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={companyPaysSso}
                      onChange={(e) => setCompanyPaysSso(e.target.checked)}
                      className="accent-orange-500 rounded mt-0.5"
                    />
                    <span className="text-[11px] text-stone-700 dark:text-stone-200 leading-snug">
                      <strong>บริษัทออก ปกส. ส่วนลูกจ้างให้ด้วย ({fmt(monthlySsoThb, 0)} บ./ด.)</strong> — เพื่อให้ชาวต่างชาติรับเงินสดเต็มจำนวนไม่หักแม้แต่ ปกส. (นำ ปกส. ที่ออกแทนรวมเป็นเงินได้ ม.40(1) อัตโนมัติ)
                    </span>
                  </label>
                )}
              </div>
            </>
          ) : (
            <>
              {/* Foreign Service / PND 54 Net Invoice */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs sm:text-sm">
                  <label htmlFor="srv-net" className="font-semibold text-[#1E1B18] dark:text-orange-100">
                    ยอดที่ชาวต่างชาติขอรับเต็ม ({currencyCode})
                  </label>
                  <input
                    id="srv-net"
                    type="number"
                    min={0}
                    step={currencyCode === 'THB' ? 5000 : 100}
                    value={serviceNetInput}
                    onChange={(e) => setServiceNetInput(Math.max(0, Number(e.target.value) || 0))}
                    className="w-36 text-right px-3 py-1.5 rounded-lg bg-orange-50/70 dark:bg-[#2A201B] border border-orange-200 dark:border-orange-900/50 font-mono font-bold tabular-nums text-[#1E1B18] dark:text-orange-50 focus:outline-none focus:border-orange-500"
                  />
                </div>
                {currencyCode !== 'THB' && (
                  <p className="text-[11px] text-stone-500 dark:text-stone-400 font-mono tabular-nums text-right">
                    ≈ {fmt(serviceNetThb)} บาท (ตามอัตราแลกเปลี่ยน {safeFx})
                  </p>
                )}
              </div>

              {/* Rate Presets */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#1E1B18] dark:text-orange-100">
                    อัตราภาษีหัก ณ ที่จ่ายตามกฎหมาย / DTA
                  </span>
                  <div className="flex items-center gap-1">
                    <input
                      type="number"
                      min={0}
                      max={35}
                      step={0.5}
                      value={flatRatePct}
                      onChange={(e) => setFlatRatePct(Math.max(0, Math.min(35, Number(e.target.value) || 0)))}
                      className="w-16 text-right px-2 py-1 rounded-lg bg-orange-50 dark:bg-[#2A201B] border border-orange-200 dark:border-orange-900/50 font-mono font-bold tabular-nums"
                    />
                    <span className="font-mono font-bold">%</span>
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-1.5">
                  {FLAT_RATE_PRESETS.map((p) => (
                    <button
                      key={p.rate}
                      type="button"
                      onClick={() => setFlatRatePct(p.rate)}
                      className={`px-3 py-2 rounded-xl border text-left flex items-center justify-between gap-2 text-xs transition-colors ${
                        flatRatePct === p.rate
                          ? 'bg-orange-50 dark:bg-orange-950/40 border-orange-500 text-[#1E1B18] dark:text-orange-50 font-semibold'
                          : 'bg-white dark:bg-[#1F1815] border-stone-200 dark:border-orange-900/40 text-stone-700 dark:text-stone-300 hover:border-orange-300'
                      }`}
                    >
                      <span>{p.desc}</span>
                      <span className="font-mono font-bold text-orange-600 dark:text-orange-400 shrink-0">
                        {p.label}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Forever vs Once */}
              <div className="space-y-2 pt-2 border-t border-orange-100 dark:border-orange-900/30">
                <span className="text-xs font-semibold text-[#1E1B18] dark:text-orange-100">
                  รูปแบบการออกภาษีให้
                </span>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => setFlatMode('forever')}
                    className={`p-2.5 rounded-xl border font-semibold transition-colors ${
                      flatMode === 'forever'
                        ? 'bg-[#1E1B18] dark:bg-orange-500 text-white border-transparent'
                        : 'bg-stone-50 dark:bg-[#2A201B] text-stone-700 dark:text-stone-200 border-stone-200 dark:border-orange-900/40'
                    }`}
                  >
                    ออกให้ตลอดไป (รับเต็ม 100%)
                  </button>
                  <button
                    type="button"
                    onClick={() => setFlatMode('once')}
                    className={`p-2.5 rounded-xl border font-semibold transition-colors ${
                      flatMode === 'once'
                        ? 'bg-[#1E1B18] dark:bg-orange-500 text-white border-transparent'
                        : 'bg-stone-50 dark:bg-[#2A201B] text-stone-700 dark:text-stone-200 border-stone-200 dark:border-orange-900/40'
                    }`}
                  >
                    ออกให้ครั้งเดียว (1 ทอด)
                  </button>
                </div>
              </div>

              {/* PP.36 VAT 7% */}
              <label className="flex items-start gap-2.5 p-3 rounded-xl bg-stone-50 dark:bg-[#2A201B] border border-stone-200 dark:border-orange-900/40 cursor-pointer text-xs">
                <input
                  type="checkbox"
                  checked={includePp36Vat}
                  onChange={(e) => setIncludePp36Vat(e.target.checked)}
                  className="accent-orange-500 rounded mt-0.5"
                />
                <span className="text-stone-700 dark:text-stone-200 leading-relaxed">
                  <strong>คำนวณ VAT ภ.พ.36 (7%)</strong> — สำหรับการจ่ายค่าบริการ/ซอฟต์แวร์/ลิขสิทธิ์จากต่างประเทศที่นำเข้ามาใช้ในไทย (ยื่นภายในวันที่ 7 หรือ 15 ออนไลน์)
                </span>
              </label>
            </>
          )}
        </div>

        {/* RIGHT: Live Output Stage (7 cols) */}
        <div className="lg:col-span-7 space-y-5">
          {scenario === 'expat-salary' ? (
            <>
              {/* 3 Hero KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="rounded-2xl bg-white dark:bg-[#1F1815] border border-emerald-200 dark:border-emerald-900/50 p-5 space-y-1 soft-card">
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    ชาวต่างชาติได้รับจริง (Net/ด.)
                  </p>
                  <p className="font-display font-bold text-2xl text-emerald-700 dark:text-emerald-400 tabular-nums">
                    {fmt(
                      includeSso && !companyPaysSso
                        ? Math.max(0, expatResult.netCashMonthlyAvgThb - monthlySsoThb)
                        : expatResult.netCashMonthlyAvgThb
                    )}
                    <span className="text-xs font-normal ml-1">บ.</span>
                  </p>
                  <p className="text-[11px] text-stone-500 dark:text-stone-400 tabular-nums">
                    {currencyCode !== 'THB'
                      ? `= ${activeCurrency.symbol}${fmt(netSalaryInput + netBenefitInput + netBonusInput / 12)} ${currencyCode}/ด.`
                      : `ทั้งปี ${fmt(expatResult.netCashAnnualThb, 0)} บ.`}
                  </p>
                </div>

                <div className="rounded-2xl bg-white dark:bg-[#1F1815] border border-orange-300 dark:border-orange-800/60 p-5 space-y-1 soft-card">
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    ภาษีที่บริษัทออกให้แทน (/ด.)
                  </p>
                  <p className="font-display font-bold text-2xl text-orange-600 dark:text-orange-400 tabular-nums">
                    {fmt(expatResult.employerPaidTaxMonthlyAvgThb)}
                    <span className="text-xs font-normal ml-1">บ.</span>
                  </p>
                  <p className="text-[11px] text-stone-500 dark:text-stone-400 tabular-nums">
                    ทั้งปี {fmt(expatResult.employerPaidTaxAnnualThb)} บ. ({fmt(expatResult.effectiveTaxOnNetPercent, 2)}% ของ Net)
                  </p>
                </div>

                <div className="rounded-2xl bg-[#1E1B18] dark:bg-[#2A201B] text-white border border-stone-800 dark:border-orange-900/50 p-5 space-y-1 soft-card">
                  <p className="text-xs text-stone-300">
                    ยอด Gross ยื่น ภ.ง.ด.1 (/ด.)
                  </p>
                  <p className="font-display font-bold text-2xl text-amber-300 tabular-nums">
                    {fmt(expatResult.grossMonthlyAvgThb)}
                    <span className="text-xs font-normal ml-1">บ.</span>
                  </p>
                  <p className="text-[11px] text-stone-300 tabular-nums">
                    ทั้งปี {fmt(expatResult.grossAnnualThb)} บ. · ขั้น {expatResult.finalMarginalRatePercent}%
                  </p>
                </div>
              </div>

              {/* Dual-Coded Status: Bracket Crossing or Exact Proof */}
              {expatResult.crossedBracket && (
                <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/35 border border-amber-300 dark:border-amber-800/60 p-4 flex items-start gap-3">
                  <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                  <div className="text-xs space-y-1 text-amber-950 dark:text-amber-100 leading-relaxed">
                    <p className="font-bold">
                      ตรวจพบการ "ข้ามขั้นบันไดภาษี" ({expatResult.baseMarginalRatePercent}% → {expatResult.finalMarginalRatePercent}%)
                    </p>
                    <p>
                      หากใช้สูตรประมาณการอย่างง่าย T ÷ (1 − r) จะได้ภาษีเพียง{' '}
                      <strong className="font-mono tabular-nums">{fmt(expatResult.naiveFormulaTaxAnnualThb)} บ./ปี</strong>{' '}
                      ซึ่ง<strong>ขาดไป {fmt(expatResult.employerPaidTaxAnnualThb - expatResult.naiveFormulaTaxAnnualThb)} บ./ปี</strong>{' '}
                      ระบบนี้ใช้วิธีแก้สมการแม่นยำ (Exact Bisection) เพื่อป้องกันปัญหาหักภาษีขาดตอนยื่น ภ.ง.ด.1 ครับ
                    </p>
                  </div>
                </div>
              )}

              {/* Reverse Proof Verification Panel */}
              <div className="rounded-2xl bg-white dark:bg-[#1F1815] border border-orange-200/80 dark:border-orange-900/40 p-5 space-y-4 soft-card">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-orange-100 dark:border-orange-900/40">
                  <div className="inline-flex items-center gap-2 text-sm font-display font-bold text-[#1E1B18] dark:text-orange-50">
                    {expatResult.method === 'once' && expatResult.employeeTaxShortfallAnnualThb > 0 ? (
                      <>
                        <Info className="w-4 h-4 text-amber-600" />
                        <span>สรุปและตรวจสอบย้อนกลับ (ออกภาษีให้ครั้งเดียว)</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        <span>พิสูจน์ย้อนกลับตรงตามสัญญา (ผลต่าง {fmt(Math.abs(expatResult.proofDiffThb))} บ.)</span>
                      </>
                    )}
                  </div>
                  <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                    {expatResult.method === 'flat17'
                      ? '50 ทวิ: 17% LTR/IBC (ช่อง 4)'
                      : expatResult.method === 'once'
                        ? '50 ทวิ: ช่อง 3 (ออกให้ครั้งเดียว)'
                        : '50 ทวิ: ช่อง 4 (ออกให้ตลอดไป)'}
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-xs sm:text-sm">
                    <thead>
                      <tr className="text-left text-stone-500 dark:text-stone-400 border-b border-orange-100 dark:border-orange-900/30">
                        <th className="py-2 pr-3 font-semibold">รายการคำนวณ</th>
                        <th className="py-2 px-3 font-semibold text-right">เฉลี่ยต่อเดือน</th>
                        <th className="py-2 pl-3 font-semibold text-right">รวมต่อปี</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-orange-100/70 dark:divide-orange-900/25 tabular-nums">
                      <tr>
                        <td className="py-2 pr-3 text-stone-700 dark:text-stone-200">
                          ยอดเงินได้รวมยื่น ภ.ง.ด.1 (Gross Income)
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-bold text-[#1E1B18] dark:text-orange-50">
                          {fmt(expatResult.grossMonthlyAvgThb)}
                        </td>
                        <td className="py-2 pl-3 text-right font-mono font-bold text-[#1E1B18] dark:text-orange-50">
                          {fmt(expatResult.grossAnnualThb)}
                        </td>
                      </tr>
                      {expatResult.method !== 'flat17' && (
                        <>
                          <tr>
                            <td className="py-2 pr-3 text-stone-600 dark:text-stone-400">
                              หัก ค่าใช้จ่าย 50% (สูงสุด 100,000 บ.)
                            </td>
                            <td className="py-2 px-3 text-right font-mono text-stone-500">
                              -{fmt(expatResult.expenseDeductionThb / 12)}
                            </td>
                            <td className="py-2 pl-3 text-right font-mono text-stone-500">
                              -{fmt(expatResult.expenseDeductionThb)}
                            </td>
                          </tr>
                          <tr>
                            <td className="py-2 pr-3 text-stone-600 dark:text-stone-400">
                              หัก ค่าลดหย่อนรวม (ส่วนตัว + ครอบครัวในไทย + ปกส.)
                            </td>
                            <td className="py-2 px-3 text-right font-mono text-stone-500">
                              -{fmt(expatResult.totalAnnualAllowancesThb / 12)}
                            </td>
                            <td className="py-2 pl-3 text-right font-mono text-stone-500">
                              -{fmt(expatResult.totalAnnualAllowancesThb)}
                            </td>
                          </tr>
                        </>
                      )}
                      <tr>
                        <td className="py-2 pr-3 text-stone-700 dark:text-stone-200">
                          เงินได้สุทธิใช้คำนวณภาษี (Taxable Income)
                        </td>
                        <td className="py-2 px-3 text-right font-mono">
                          {fmt(expatResult.netTaxableAnnualThb / 12)}
                        </td>
                        <td className="py-2 pl-3 text-right font-mono">
                          {fmt(expatResult.netTaxableAnnualThb)}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-2 pr-3 text-orange-700 dark:text-orange-300 font-semibold">
                          หัก ภาษีเงินได้รวมที่ต้องนำส่งสรรพากร
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-semibold text-orange-600 dark:text-orange-400">
                          -{fmt(expatResult.totalTaxOnGrossAnnualThb / 12)}
                        </td>
                        <td className="py-2 pl-3 text-right font-mono font-semibold text-orange-600 dark:text-orange-400">
                          -{fmt(expatResult.totalTaxOnGrossAnnualThb)}
                        </td>
                      </tr>
                      {expatResult.ssoEmployerPaidAnnualThb > 0 && (
                        <tr>
                          <td className="py-2 pr-3 text-stone-600 dark:text-stone-400">
                            หัก ปกส. ส่วนลูกจ้าง (ที่บริษัทออกแทนให้)
                          </td>
                          <td className="py-2 px-3 text-right font-mono text-stone-500">
                            -{fmt(monthlySsoThb)}
                          </td>
                          <td className="py-2 pl-3 text-right font-mono text-stone-500">
                            -{fmt(expatResult.ssoEmployerPaidAnnualThb)}
                          </td>
                        </tr>
                      )}
                      <tr className="bg-emerald-50/70 dark:bg-emerald-950/30 font-bold">
                        <td className="py-2.5 pr-3 pl-2 text-emerald-800 dark:text-emerald-300 rounded-l-lg">
                          คงเหลือรับสุทธิหลังหักภาษี (Proof Net)
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-emerald-700 dark:text-emerald-300">
                          {fmt(expatResult.proofNetAfterTaxMonthlyAvgThb)}
                        </td>
                        <td className="py-2.5 pl-3 pr-2 text-right font-mono text-emerald-700 dark:text-emerald-300 rounded-r-lg">
                          {fmt(expatResult.proofNetAfterTaxAnnualThb)}
                        </td>
                      </tr>
                      {expatResult.method === 'once' && expatResult.employeeTaxShortfallAnnualThb > 0 && (
                        <tr className="bg-rose-50/70 dark:bg-rose-950/30">
                          <td className="py-2 pr-3 pl-2 text-rose-700 dark:text-rose-300 font-semibold">
                            ส่วนต่างภาษีซ้อนที่ชาวต่างชาติต้องจ่ายเพิ่มเอง
                          </td>
                          <td className="py-2 px-3 text-right font-mono font-bold text-rose-600 dark:text-rose-300">
                            {fmt(expatResult.employeeTaxShortfallAnnualThb / 12)}
                          </td>
                          <td className="py-2 pl-3 pr-2 text-right font-mono font-bold text-rose-600 dark:text-rose-300">
                            {fmt(expatResult.employeeTaxShortfallAnnualThb)}
                          </td>
                        </tr>
                      )}
                      <tr className="bg-orange-50/60 dark:bg-[#2A201B]">
                        <td className="py-2.5 pr-3 pl-2 text-[#1E1B18] dark:text-orange-100 font-bold">
                          ต้นทุนบริษัทจริงทั้งหมด (รวม ปกส. สมทบนายจ้าง)
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-[#1E1B18] dark:text-orange-50">
                          {fmt(expatResult.totalCompanyMonthlyAvgCostThb)}
                        </td>
                        <td className="py-2.5 pl-3 pr-2 text-right font-mono font-bold text-[#1E1B18] dark:text-orange-50">
                          {fmt(expatResult.totalCompanyAnnualCostThb)}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              {/* 3-Method Comparison Strip */}
              <div className="rounded-2xl bg-white dark:bg-[#1F1815] border border-orange-200/80 dark:border-orange-900/40 p-5 space-y-3 soft-card">
                <p className="text-xs font-bold text-[#1E1B18] dark:text-orange-100">
                  เปรียบเทียบภาษีที่บริษัทออกให้ทั้ง 3 วิธี (จากยอด Net เดียวกัน)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs tabular-nums">
                  {[
                    {
                      id: 'forever' as const,
                      name: 'ออกให้ตลอดไป (ขั้นบันได)',
                      taxMo: comparison.forever.employerPaidTaxMonthlyAvgThb,
                      grossMo: comparison.forever.grossMonthlyAvgThb,
                      note: 'ต่างชาติรับเต็ม 100%',
                    },
                    {
                      id: 'once' as const,
                      name: 'ออกให้ครั้งเดียว (1 ทอด)',
                      taxMo: comparison.once.employerPaidTaxMonthlyAvgThb,
                      grossMo: comparison.once.grossMonthlyAvgThb,
                      note: `ต่างชาติจ่ายเพิ่ม ${fmt(comparison.once.employeeTaxShortfallAnnualThb / 12, 0)} บ./ด.`,
                    },
                    {
                      id: 'flat17' as const,
                      name: 'LTR / IBC คงที่ 17%',
                      taxMo: comparison.flat17.employerPaidTaxMonthlyAvgThb,
                      grossMo: comparison.flat17.grossMonthlyAvgThb,
                      note: 'คุ้มเมื่อรายได้สูง (ขั้น ≥25%)',
                    },
                  ].map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setExpatMethod(c.id)}
                      className={`text-left p-3.5 rounded-xl border transition-colors ${
                        expatMethod === c.id
                          ? 'bg-orange-50 dark:bg-orange-950/40 border-orange-500'
                          : 'bg-stone-50 dark:bg-[#2A201B] border-stone-200 dark:border-orange-900/40 hover:border-orange-300'
                      }`}
                    >
                      <p className="font-bold text-[#1E1B18] dark:text-orange-50">{c.name}</p>
                      <p className="text-base font-mono font-bold text-orange-600 dark:text-orange-400 mt-1">
                        {fmt(c.taxMo, 0)} บ./ด.
                      </p>
                      <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">
                        Gross: {fmt(c.grossMo, 0)} · {c.note}
                      </p>
                    </button>
                  ))}
                </div>
              </div>

              {/* Tax-on-Tax Iteration Cascade (Collapsible) */}
              {expatMethod === 'forever' && expatResult.iterations.length > 0 && (
                <div className="rounded-2xl bg-white dark:bg-[#1F1815] border border-orange-200/80 dark:border-orange-900/40 overflow-hidden soft-card">
                  <button
                    type="button"
                    onClick={() => setShowIterations((prev) => !prev)}
                    className="w-full px-5 py-3.5 flex items-center justify-between text-xs font-bold text-[#1E1B18] dark:text-orange-100 hover:bg-orange-50/50 dark:hover:bg-[#2A201B]/60 transition-colors"
                  >
                    <span>ดูตารางคำนวณ "ภาษีซ้อนภาษี" ทีละทอด ({expatResult.iterations.length} รอบ)</span>
                    <ChevronDown
                      className={`w-4 h-4 text-orange-500 transition-transform ${
                        showIterations ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {showIterations && (
                    <div className="px-5 pb-4 overflow-x-auto border-t border-orange-100 dark:border-orange-900/30">
                      <table className="w-full text-[11px] sm:text-xs mt-2 tabular-nums">
                        <thead>
                          <tr className="text-left text-stone-500 dark:text-stone-400 border-b border-orange-100 dark:border-orange-900/30">
                            <th className="py-2 pr-2 font-semibold">รอบ</th>
                            <th className="py-2 px-2 font-semibold text-right">ภาษีเพิ่มรอบนี้/ปี</th>
                            <th className="py-2 px-2 font-semibold text-right">ภาษีสะสม/ปี</th>
                            <th className="py-2 px-2 font-semibold text-right">Gross สะสม/ปี</th>
                            <th className="py-2 pl-2 font-semibold text-right">ขั้นบน</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-orange-100/60 dark:divide-orange-900/20 font-mono">
                          {expatResult.iterations.map((it) => (
                            <tr key={it.round}>
                              <td className="py-1.5 pr-2 font-sans text-stone-700 dark:text-stone-300">
                                {it.label}
                              </td>
                              <td className="py-1.5 px-2 text-right text-orange-600 dark:text-orange-400">
                                +{fmt(it.addedTaxAnnual)}
                              </td>
                              <td className="py-1.5 px-2 text-right font-semibold text-[#1E1B18] dark:text-orange-50">
                                {fmt(it.cumulativeTaxAnnual)}
                              </td>
                              <td className="py-1.5 px-2 text-right text-stone-600 dark:text-stone-300">
                                {fmt(it.grossAnnual)}
                              </td>
                              <td className="py-1.5 pl-2 text-right text-stone-500">
                                {it.marginalRatePercent}%
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </>
          ) : (
            <>
              {/* Flat-Rate Foreign Service / PND 54 KPIs */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="rounded-2xl bg-white dark:bg-[#1F1815] border border-emerald-200 dark:border-emerald-900/50 p-5 space-y-1 soft-card">
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    โอนให้ชาวต่างชาติเต็ม (Net)
                  </p>
                  <p className="font-display font-bold text-2xl text-emerald-700 dark:text-emerald-400 tabular-nums">
                    {fmt(flatResult.netThb)}
                    <span className="text-xs font-normal ml-1">บ.</span>
                  </p>
                  <p className="text-[11px] text-stone-500 dark:text-stone-400 tabular-nums">
                    {currencyCode !== 'THB'
                      ? `= ${activeCurrency.symbol}${fmt(serviceNetInput)} ${currencyCode}`
                      : 'รับเต็มไม่ถูกหัก ณ ที่จ่าย'}
                  </p>
                </div>

                <div className="rounded-2xl bg-white dark:bg-[#1F1815] border border-orange-300 dark:border-orange-800/60 p-5 space-y-1 soft-card">
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    ภาษีที่บริษัทออกให้ ({flatRatePct}%)
                  </p>
                  <p className="font-display font-bold text-2xl text-orange-600 dark:text-orange-400 tabular-nums">
                    {fmt(flatResult.employerPaidWhtThb)}
                    <span className="text-xs font-normal ml-1">บ.</span>
                  </p>
                  <p className="text-[11px] text-stone-500 dark:text-stone-400 font-mono tabular-nums">
                    {flatMode === 'forever'
                      ? `ตัวคูณ ${flatRatePct}÷${100 - flatRatePct} = ${fmt(flatResult.multiplierPercent, 4)}%`
                      : `ออก 1 ทอด (${flatRatePct}% ของ Net)`}
                  </p>
                </div>

                <div className="rounded-2xl bg-[#1E1B18] dark:bg-[#2A201B] text-white border border-stone-800 dark:border-orange-900/50 p-5 space-y-1 soft-card">
                  <p className="text-xs text-stone-300">
                    ยอด Gross ยื่น ภ.ง.ด.54 / 3
                  </p>
                  <p className="font-display font-bold text-2xl text-amber-300 tabular-nums">
                    {fmt(flatResult.grossThb)}
                    <span className="text-xs font-normal ml-1">บ.</span>
                  </p>
                  <p className="text-[11px] text-stone-300 tabular-nums">
                    {flatRatePct === 3 ? 'ยื่น ภ.ง.ด.53 / 3' : 'ยื่น ภ.ง.ด.54 / 1 / 3'}
                  </p>
                </div>
              </div>

              {/* Reverse Proof + PP.36 Summary Table */}
              <div className="rounded-2xl bg-white dark:bg-[#1F1815] border border-orange-200/80 dark:border-orange-900/40 p-5 space-y-4 soft-card">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-orange-100 dark:border-orange-900/40">
                  <span className="inline-flex items-center gap-2 text-sm font-display font-bold text-[#1E1B18] dark:text-orange-50">
                    <ShieldCheck className="w-4 h-4 text-emerald-600" />
                    ตารางพิสูจน์ยอด &amp; เงินสดที่บริษัทต้องนำส่งสรรพากร
                  </span>
                  <span className="text-[11px] font-mono text-stone-500">
                    ยื่นภายในวันที่ 7 (กระดาษ) / 15 (ออนไลน์)
                  </span>
                </div>

                <table className="w-full text-xs sm:text-sm tabular-nums">
                  <tbody className="divide-y divide-orange-100/70 dark:divide-orange-900/30">
                    <tr>
                      <td className="py-2.5 pr-3 text-stone-700 dark:text-stone-200">
                        1. ยอดเงินได้พึงประเมินยื่นแบบ (Gross)
                      </td>
                      <td className="py-2.5 pl-3 text-right font-mono font-bold text-[#1E1B18] dark:text-orange-50">
                        {fmt(flatResult.grossThb)} บ.
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2.5 pr-3 text-orange-700 dark:text-orange-300">
                        2. ภาษีหัก ณ ที่จ่ายตามแบบ ({flatRatePct}% × Gross)
                      </td>
                      <td className="py-2.5 pl-3 text-right font-mono font-bold text-orange-600 dark:text-orange-400">
                        -{fmt(flatResult.totalWhtOnGrossThb)} บ.
                      </td>
                    </tr>
                    <tr className="bg-emerald-50/70 dark:bg-emerald-950/30">
                      <td className="py-2.5 pr-3 pl-2 text-emerald-800 dark:text-emerald-300 font-bold">
                        3. พิสูจน์ยอดผู้รับหลังหักภาษี (Gross − ภาษี)
                      </td>
                      <td className="py-2.5 pl-3 pr-2 text-right font-mono font-bold text-emerald-700 dark:text-emerald-300">
                        {fmt(flatResult.proofNetThb)} บ.
                      </td>
                    </tr>
                    {flatMode === 'once' && flatResult.recipientShortfallThb > 0 && (
                      <tr className="bg-rose-50/70 dark:bg-rose-950/30">
                        <td className="py-2.5 pr-3 pl-2 text-rose-700 dark:text-rose-300 font-semibold">
                          ส่วนต่างภาษีซ้อนที่ยังขาด (เพราะออกให้แค่ 1 ทอด)
                        </td>
                        <td className="py-2.5 pl-3 pr-2 text-right font-mono font-bold text-rose-600 dark:text-rose-300">
                          {fmt(flatResult.recipientShortfallThb)} บ.
                        </td>
                      </tr>
                    )}
                    {includePp36Vat && (
                      <tr>
                        <td className="py-2.5 pr-3 text-stone-700 dark:text-stone-200">
                          4. ภาษีมูลค่าเพิ่ม <strong>ภ.พ.36 (7% ของ Gross)</strong>
                          <span className="block text-[11px] text-stone-500">
                            (หากคำนวณจากฐาน Net: {fmt(flatResult.pp36VatOnNetThb)} บ. — นำใบเสร็จไปเครดิตภาษีซื้อ ภ.พ.30 ได้)
                          </span>
                        </td>
                        <td className="py-2.5 pl-3 text-right font-mono font-semibold text-blue-700 dark:text-blue-300">
                          +{fmt(flatResult.pp36VatOnGrossThb)} บ.
                        </td>
                      </tr>
                    )}
                    <tr className="bg-orange-50/70 dark:bg-[#2A201B]">
                      <td className="py-3 pr-3 pl-2 font-bold text-[#1E1B18] dark:text-orange-50">
                        รวมกระแสเงินสดที่บริษัทจ่ายทั้งหมด (โอน + WHT{includePp36Vat ? ' + ภ.พ.36' : ''})
                      </td>
                      <td className="py-3 pl-3 pr-2 text-right font-mono font-bold text-base text-[#1E1B18] dark:text-amber-300">
                        {fmt(flatResult.totalCompanyCashOutThb)} บ.
                      </td>
                    </tr>
                  </tbody>
                </table>

                <p className="text-[11px] text-stone-500 dark:text-stone-400 leading-relaxed pt-2 border-t border-orange-100 dark:border-orange-900/30">
                  <strong>ข้อควรระวังบัญชี:</strong> ภาษีที่บริษัทออกให้แทนตามสัญญาสามารถลงเป็นรายจ่ายทางภาษีได้ (ไม่เป็นรายจ่ายต้องห้ามตาม ม.65 ตรี) เมื่อมีข้อตกลงเป็นลายลักษณ์อักษรชัดเจนในสัญญาหรือใบเสนอราคา และอย่าลืมตรวจสอบอนุสัญญาภาษีซ้อน (DTA) พร้อมขอหนังสือรับรองถิ่นที่อยู่ (COR) ก่อนจ่ายเงิน
                </p>
              </div>
            </>
          )}

          {/* Copyable Excel Formula Box */}
          <div className="rounded-2xl bg-stone-50 dark:bg-[#14100E] border border-orange-200/80 dark:border-orange-900/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <p className="text-[11px] font-bold text-orange-600 dark:text-orange-400">
                สูตร Excel พร้อมใช้งาน (สมมติเซลล์ B5 = ยอด Net ที่ตกลง)
              </p>
              <code className="block text-xs font-mono text-[#1E1B18] dark:text-orange-100 break-all">
                {excelFormula}
              </code>
            </div>
            <button
              type="button"
              onClick={handleCopyFormula}
              className="px-3.5 py-2 rounded-xl bg-white dark:bg-[#2A201B] border border-orange-200 dark:border-orange-900/50 text-xs font-semibold text-[#1E1B18] dark:text-orange-100 hover:border-orange-500 inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap"
            >
              {copiedFormula ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-orange-600" />
              )}
              {copiedFormula ? 'คัดลอกแล้ว' : 'คัดลอกสูตร'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
