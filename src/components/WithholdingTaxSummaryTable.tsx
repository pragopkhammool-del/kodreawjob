import React, { useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  Edit3,
  FileSpreadsheet,
  Globe2,
  Loader2,
  Plus,
  RotateCcw,
  Trash2,
  User,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { resolveApiUrl } from '../lib/catalogClient';
import {
  BracketBreakdownRow,
  calculateExpatProgressiveGrossUp,
  calculateFlatForeignGrossUp,
  calculateProgressiveTax,
} from '../data/payrollTaxKnowledgeData';

export type WhtPayeeType =
  | 'thai-standard'
  | 'expat-standard'
  | 'expat-grossup'
  | 'expat-ltr17'
  | 'foreign-service';

export interface WhtPayeeEntry {
  id: string;
  name: string;
  roleNote: string;
  payeeType: WhtPayeeType;
  monthlyIncome: number; // เงินเดือน (Gross สำหรับหักปกติ หรือ Net เป้าหมายสำหรับ Gross-Up) หรือยอดค่าบริการต่างประเทศ
  extraBonusMonthly: number; // OT / โบนัส / ค่าเช่าบ้าน-สวัสดิการประจำเดือน
  annualExtraAllowance: number; // ลดหย่อนเพิ่มเติมต่อปี (คู่สมรส/บุตร/พ่อแม่/ประกัน/กองทุน)
  isTaxResident180: boolean; // อยู่ไทย >= 180 วัน/ปี
  taxBearing: 'employee' | 'employer-forever' | 'employer-once'; // ผู้รับภาระภาษี
  ssoCeiling: 17500 | 15000 | 0; // เพดาน ปกส. (0 = ไม่หัก)
  companyPaysSso: boolean; // บริษัทออก ปกส. แทน (เฉพาะ Expat Gross-Up)
  pvdRatePct: number; // กองทุนสำรองเลี้ยงชีพ (%)
  includeEwf025: boolean; // กองทุนสงเคราะห์ลูกจ้าง 0.25% (เริ่ม 1 ม.ค. 70)
  flatWhtRatePct: number; // อัตราคงที่สำหรับ ภ.ง.ด.54 (เช่น 15, 10, 5, 3)
  includePp36Vat: boolean; // ภาษีมูลค่าเพิ่ม ภ.พ.36 7% (เฉพาะบริการต่างประเทศ)
}

interface ComputedWhtRow {
  entry: WhtPayeeEntry;
  typeLabel: string;
  formType: 'ภ.ง.ด.1' | 'ภ.ง.ด.54';
  taxBearingLabel: string;
  isForeign: boolean;
  // Monthly (or per-transaction for foreign service)
  grossMonthly: number;
  ssoMonthly: number;
  pvdMonthly: number;
  ewfMonthly: number;
  whtMonthly: number;
  netPayMonthly: number;
  employerSsoMonthly: number;
  employerEwfMonthly: number;
  pp36VatMonthly: number;
  totalCompanyCostMonthly: number;
  effectiveRatePct: number;
  marginalRatePct: number;
  annualTaxableIncome: number;
  annualAllowancesTotal: number;
  annualExpense: number;
  employeeShortfallMonthly: number;
  breakdown: BracketBreakdownRow[];
  proofNote: string;
}

const PAYEE_TYPE_META: Record<
  WhtPayeeType,
  { label: string; short: string; form: 'ภ.ง.ด.1' | 'ภ.ง.ด.54'; isForeign: boolean }
> = {
  'thai-standard': {
    label: 'พนักงานไทย (หักปกติ)',
    short: 'ไทย · ภ.ง.ด.1',
    form: 'ภ.ง.ด.1',
    isForeign: false,
  },
  'expat-standard': {
    label: 'พนักงานต่างชาติ (หักปกติ)',
    short: 'ต่างชาติ · หักปกติ',
    form: 'ภ.ง.ด.1',
    isForeign: true,
  },
  'expat-grossup': {
    label: 'พนักงานต่างชาติ (รับเต็ม · Gross-Up)',
    short: 'ต่างชาติ · ออกภาษีให้',
    form: 'ภ.ง.ด.1',
    isForeign: true,
  },
  'expat-ltr17': {
    label: 'พนักงานต่างชาติ LTR / IBC (17%)',
    short: 'LTR 17% · ภ.ง.ด.1',
    form: 'ภ.ง.ด.1',
    isForeign: true,
  },
  'foreign-service': {
    label: 'บริการ/ที่ปรึกษาต่างประเทศ',
    short: 'ต่างประเทศ · ภ.ง.ด.54',
    form: 'ภ.ง.ด.54',
    isForeign: true,
  },
};

const INITIAL_ENTRIES: WhtPayeeEntry[] = [
  {
    id: 'emp-thai-1',
    name: 'นายสมชาย ใจดี',
    roleNote: 'เจ้าหน้าที่บัญชีอาวุโส',
    payeeType: 'thai-standard',
    monthlyIncome: 38000,
    extraBonusMonthly: 2000,
    annualExtraAllowance: 30000,
    isTaxResident180: true,
    taxBearing: 'employee',
    ssoCeiling: 17500,
    companyPaysSso: false,
    pvdRatePct: 3,
    includeEwf025: false,
    flatWhtRatePct: 0,
    includePp36Vat: false,
  },
  {
    id: 'emp-thai-2',
    name: 'นางสาวพิมพ์ชนก สุขสันต์',
    roleNote: 'ผู้จัดการฝ่ายขาย (รวมโบนัสเดือนนี้)',
    payeeType: 'thai-standard',
    monthlyIncome: 75000,
    extraBonusMonthly: 30000,
    annualExtraAllowance: 60000,
    isTaxResident180: true,
    taxBearing: 'employee',
    ssoCeiling: 17500,
    companyPaysSso: false,
    pvdRatePct: 5,
    includeEwf025: false,
    flatWhtRatePct: 0,
    includePp36Vat: false,
  },
  {
    id: 'emp-thai-3',
    name: 'นางสาวนภัสสร แก้วใส',
    roleNote: 'พนักงานทั่วไป (ส่งกองทุนสงเคราะห์ 0.25%)',
    payeeType: 'thai-standard',
    monthlyIncome: 25000,
    extraBonusMonthly: 0,
    annualExtraAllowance: 0,
    isTaxResident180: true,
    taxBearing: 'employee',
    ssoCeiling: 17500,
    companyPaysSso: false,
    pvdRatePct: 0,
    includeEwf025: true,
    flatWhtRatePct: 0,
    includePp36Vat: false,
  },
  {
    id: 'emp-expat-1',
    name: 'Mr. Kenji Takahashi',
    roleNote: 'Technical Director (สัญญา Net รับเต็ม)',
    payeeType: 'expat-grossup',
    monthlyIncome: 100000,
    extraBonusMonthly: 15000,
    annualExtraAllowance: 0,
    isTaxResident180: true,
    taxBearing: 'employer-forever',
    ssoCeiling: 17500,
    companyPaysSso: true,
    pvdRatePct: 0,
    includeEwf025: false,
    flatWhtRatePct: 0,
    includePp36Vat: false,
  },
  {
    id: 'emp-expat-ltr',
    name: 'Ms. Elena Rostova',
    roleNote: 'Lead Architect (LTR Visa 17%)',
    payeeType: 'expat-ltr17',
    monthlyIncome: 180000,
    extraBonusMonthly: 0,
    annualExtraAllowance: 0,
    isTaxResident180: true,
    taxBearing: 'employer-forever',
    ssoCeiling: 0,
    companyPaysSso: false,
    pvdRatePct: 0,
    includeEwf025: false,
    flatWhtRatePct: 17,
    includePp36Vat: false,
  },
  {
    id: 'vnd-foreign-1',
    name: 'CloudOps Singapore Pte. Ltd.',
    roleNote: 'ค่าที่ปรึกษาและดูแลระบบ (ภ.ง.ด.54 · 15%)',
    payeeType: 'foreign-service',
    monthlyIncome: 80000,
    extraBonusMonthly: 0,
    annualExtraAllowance: 0,
    isTaxResident180: false,
    taxBearing: 'employer-forever',
    ssoCeiling: 0,
    companyPaysSso: false,
    pvdRatePct: 0,
    includeEwf025: false,
    flatWhtRatePct: 15,
    includePp36Vat: true,
  },
];

function createBlankEntry(): WhtPayeeEntry {
  return {
    id: `row-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: '',
    roleNote: '',
    payeeType: 'thai-standard',
    monthlyIncome: 35000,
    extraBonusMonthly: 0,
    annualExtraAllowance: 0,
    isTaxResident180: true,
    taxBearing: 'employee',
    ssoCeiling: 17500,
    companyPaysSso: false,
    pvdRatePct: 0,
    includeEwf025: false,
    flatWhtRatePct: 15,
    includePp36Vat: true,
  };
}

function fmt(val: number, decimals = 2): string {
  return val.toLocaleString('th-TH', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

function round2(v: number): number {
  return Math.round((Number.isFinite(v) ? v : 0) * 100) / 100;
}

function computeRow(entry: WhtPayeeEntry): ComputedWhtRow {
  const meta = PAYEE_TYPE_META[entry.payeeType];
  const base = Math.max(0, Number(entry.monthlyIncome) || 0);
  const extra = Math.max(0, Number(entry.extraBonusMonthly) || 0);
  const extraAllow = Math.max(0, Number(entry.annualExtraAllowance) || 0);

  // Case 1: Foreign company / service (ภ.ง.ด.54 flat rate)
  if (entry.payeeType === 'foreign-service') {
    const rate = Math.min(35, Math.max(0, Number(entry.flatWhtRatePct) || 0));
    const totalInput = base + extra;
    if (entry.taxBearing === 'employee') {
      const wht = round2(totalInput * (rate / 100));
      const net = round2(totalInput - wht);
      const pp36 = entry.includePp36Vat ? round2(totalInput * 0.07) : 0;
      return {
        entry,
        typeLabel: meta.label,
        formType: 'ภ.ง.ด.54',
        taxBearingLabel: `หักจากผู้รับ (${rate}%)`,
        isForeign: true,
        grossMonthly: totalInput,
        ssoMonthly: 0,
        pvdMonthly: 0,
        ewfMonthly: 0,
        whtMonthly: wht,
        netPayMonthly: net,
        employerSsoMonthly: 0,
        employerEwfMonthly: 0,
        pp36VatMonthly: pp36,
        totalCompanyCostMonthly: round2(totalInput + pp36),
        effectiveRatePct: rate,
        marginalRatePct: rate,
        annualTaxableIncome: totalInput,
        annualAllowancesTotal: 0,
        annualExpense: 0,
        employeeShortfallMonthly: 0,
        breakdown: [],
        proofNote: `หักภาษี ณ ที่จ่าย ${rate}% ปกติ: ${fmt(totalInput)} − ${fmt(wht)} = โอนสุทธิ ${fmt(net)} บ.${pp36 > 0 ? ` · ยื่น ภ.พ.36 (7%) = ${fmt(pp36)} บ.` : ''}`,
      };
    }

    const mode = entry.taxBearing === 'employer-once' ? 'once' : 'forever';
    const res = calculateFlatForeignGrossUp({
      netThb: totalInput,
      ratePercent: rate,
      mode,
      includePp36Vat: entry.includePp36Vat,
    });
    return {
      entry,
      typeLabel: meta.label,
      formType: 'ภ.ง.ด.54',
      taxBearingLabel:
        mode === 'forever' ? `บริษัทออกให้ตลอดไป (${rate}%)` : `บริษัทออกให้ 1 ทอด (${rate}%)`,
      isForeign: true,
      grossMonthly: round2(res.grossThb),
      ssoMonthly: 0,
      pvdMonthly: 0,
      ewfMonthly: 0,
      whtMonthly: round2(res.totalWhtOnGrossThb),
      netPayMonthly: round2(res.proofNetThb),
      employerSsoMonthly: 0,
      employerEwfMonthly: 0,
      pp36VatMonthly: round2(res.pp36VatOnGrossThb),
      totalCompanyCostMonthly: round2(res.totalCompanyCashOutThb),
      effectiveRatePct: res.grossThb > 0 ? (res.totalWhtOnGrossThb / res.grossThb) * 100 : 0,
      marginalRatePct: rate,
      annualTaxableIncome: round2(res.grossThb),
      annualAllowancesTotal: 0,
      annualExpense: 0,
      employeeShortfallMonthly: round2(res.recipientShortfallThb),
      breakdown: [],
      proofNote:
        mode === 'forever'
          ? `Gross-Up ตลอดไป: ${fmt(totalInput)} ÷ (1 − ${rate / 100}) = ${fmt(res.grossThb)} บ. → ภาษี ${fmt(res.totalWhtOnGrossThb)} บ. → ผู้รับได้เต็ม ${fmt(res.proofNetThb)} บ.`
          : `ออกภาษีให้ครั้งเดียว (1 ทอด): ฐาน ${fmt(res.grossThb)} บ. → ภาษีรวม ${fmt(res.totalWhtOnGrossThb)} บ. (ส่วนต่างผู้รับรับผิดชอบ ${fmt(res.recipientShortfallThb)} บ.)`,
    };
  }

  // Shared SSO / PVD / EWF helper for ภ.ง.ด.1 employees
  const monthlySso =
    entry.ssoCeiling > 0 && base > 0
      ? Math.round(Math.min(Math.max(base, 1650), entry.ssoCeiling) * 0.05)
      : 0;

  // Case 2: Expat LTR 17% flat rate (ภ.ง.ด.1)
  if (entry.payeeType === 'expat-ltr17') {
    const totalInput = base + extra;
    const ewf = entry.includeEwf025 ? round2(base * 0.0025) : 0;
    if (entry.taxBearing === 'employee') {
      const wht = round2(totalInput * 0.17);
      const pvd = round2(base * (Math.max(0, entry.pvdRatePct) / 100));
      const net = Math.max(0, round2(totalInput - wht - monthlySso - pvd - ewf));
      return {
        entry,
        typeLabel: meta.label,
        formType: 'ภ.ง.ด.1',
        taxBearingLabel: 'หักจากเงินเดือน (LTR 17%)',
        isForeign: true,
        grossMonthly: totalInput,
        ssoMonthly: monthlySso,
        pvdMonthly: pvd,
        ewfMonthly: ewf,
        whtMonthly: wht,
        netPayMonthly: net,
        employerSsoMonthly: monthlySso,
        employerEwfMonthly: ewf,
        pp36VatMonthly: 0,
        totalCompanyCostMonthly: round2(totalInput + monthlySso + ewf),
        effectiveRatePct: 17,
        marginalRatePct: 17,
        annualTaxableIncome: round2(totalInput * 12),
        annualAllowancesTotal: 0,
        annualExpense: 0,
        employeeShortfallMonthly: 0,
        breakdown: [],
        proofNote: `LTR / IBC อัตราพิเศษ 17% คงที่ (ไม่หักค่าใช้จ่าย/ลดหย่อน): ${fmt(totalInput)} × 17% = ${fmt(wht)} บ.`,
      };
    }

    const res = calculateExpatProgressiveGrossUp({
      netMonthlySalaryThb: base,
      netMonthlyBenefitThb: extra,
      netAnnualBonusThb: 0,
      annualAllowancesWithoutSsoThb: 0,
      companyPaysSso: entry.companyPaysSso,
      monthlySsoThb: monthlySso,
      method: 'flat17',
    });
    const grossM = round2(res.grossMonthlyAvgThb);
    const whtM = round2(res.totalTaxOnGrossAnnualThb / 12);
    const netM = round2(res.proofNetAfterTaxMonthlyAvgThb - ewf);
    return {
      entry,
      typeLabel: meta.label,
      formType: 'ภ.ง.ด.1',
      taxBearingLabel: 'บริษัทออกให้ (LTR 17%)',
      isForeign: true,
      grossMonthly: grossM,
      ssoMonthly: entry.companyPaysSso ? 0 : monthlySso,
      pvdMonthly: 0,
      ewfMonthly: ewf,
      whtMonthly: whtM,
      netPayMonthly: netM,
      employerSsoMonthly: monthlySso,
      employerEwfMonthly: ewf,
      pp36VatMonthly: 0,
      totalCompanyCostMonthly: round2(res.totalCompanyMonthlyAvgCostThb + ewf),
      effectiveRatePct: grossM > 0 ? (whtM / grossM) * 100 : 0,
      marginalRatePct: 17,
      annualTaxableIncome: round2(res.grossAnnualThb),
      annualAllowancesTotal: 0,
      annualExpense: 0,
      employeeShortfallMonthly: 0,
      breakdown: [],
      proofNote: `LTR 17% Gross-Up รับเต็ม: Gross ${fmt(grossM)} − ภาษี ${fmt(whtM)} = รับสุทธิ ${fmt(res.proofNetAfterTaxMonthlyAvgThb)} บ. (ผลต่างพิสูจน์ ${fmt(res.proofDiffThb)} บ.)`,
    };
  }

  // Case 3: Expat progressive Gross-Up (ภ.ง.ด.1)
  if (entry.payeeType === 'expat-grossup') {
    const allowedExtra = entry.isTaxResident180 ? extraAllow : 0;
    const annualAllowNoSso = 60000 + allowedExtra;
    const method = entry.taxBearing === 'employer-once' ? 'once' : 'forever';
    const res = calculateExpatProgressiveGrossUp({
      netMonthlySalaryThb: base,
      netMonthlyBenefitThb: extra,
      netAnnualBonusThb: 0,
      annualAllowancesWithoutSsoThb: annualAllowNoSso,
      companyPaysSso: entry.companyPaysSso,
      monthlySsoThb: monthlySso,
      method,
    });
    const grossM = round2(res.grossMonthlyAvgThb);
    const whtM = round2(res.totalTaxOnGrossAnnualThb / 12);
    const ewf = entry.includeEwf025 ? round2(base * 0.0025) : 0;
    const netM = round2(res.proofNetAfterTaxMonthlyAvgThb - ewf);
    const shortfallM = round2(res.employeeTaxShortfallAnnualThb / 12);
    return {
      entry,
      typeLabel: meta.label,
      formType: 'ภ.ง.ด.1',
      taxBearingLabel: method === 'forever' ? 'บริษัทออกให้ตลอดไป' : 'บริษัทออกให้ 1 ทอด',
      isForeign: true,
      grossMonthly: grossM,
      ssoMonthly: entry.companyPaysSso ? 0 : monthlySso,
      pvdMonthly: 0,
      ewfMonthly: ewf,
      whtMonthly: whtM,
      netPayMonthly: netM,
      employerSsoMonthly: monthlySso,
      employerEwfMonthly: ewf,
      pp36VatMonthly: 0,
      totalCompanyCostMonthly: round2(res.totalCompanyMonthlyAvgCostThb + ewf),
      effectiveRatePct: grossM > 0 ? (whtM / grossM) * 100 : 0,
      marginalRatePct: res.finalMarginalRatePercent,
      annualTaxableIncome: round2(res.netTaxableAnnualThb),
      annualAllowancesTotal: round2(res.totalAnnualAllowancesThb),
      annualExpense: round2(res.expenseDeductionThb),
      employeeShortfallMonthly: shortfallM,
      breakdown: res.breakdown,
      proofNote:
        `Gross เฉลี่ย ${fmt(grossM)} − ภาษี ${fmt(whtM)}${entry.companyPaysSso && monthlySso > 0 ? ` (บริษัทออก ปกส. ${fmt(monthlySso)} แทน)` : monthlySso > 0 ? ` − ปกส. ${fmt(monthlySso)}` : ''} = รับสุทธิ ${fmt(res.proofNetAfterTaxMonthlyAvgThb)} บ.` +
        (!entry.isTaxResident180 ? ' · อยู่ไทย < 180 วัน ใช้ลดหย่อนส่วนตัว 60,000 บ.' : ''),
    };
  }

  // Case 4: Standard Thai or Expat employee (ภ.ง.ด.1 ม.50(1) progressive)
  const monthlyPvd = round2(base * (Math.max(0, Number(entry.pvdRatePct) || 0) / 100));
  const monthlyEwf = entry.includeEwf025 ? round2(base * 0.0025) : 0;
  const annualSso = monthlySso * 12;
  const annualPvd = Math.min(monthlyPvd * 12, 500000);
  const allowedExtra = entry.payeeType === 'expat-standard' && !entry.isTaxResident180 ? 0 : extraAllow;
  const totalAllow = 60000 + annualSso + annualPvd + allowedExtra;

  const annualBase = base * 12;
  const expBase = Math.min(annualBase * 0.5, 100000);
  const taxableBase = Math.max(0, annualBase - expBase - totalAllow);
  const baseTaxRes = calculateProgressiveTax(taxableBase);
  const monthlyBaseTax = round2(baseTaxRes.totalTax / 12);

  // Extra pay this month (OT / Bonus) — incremental method per ป.96/2543
  const annualWithExtra = annualBase + extra;
  const expExtra = Math.min(annualWithExtra * 0.5, 100000);
  const taxableExtra = Math.max(0, annualWithExtra - expExtra - totalAllow);
  const withExtraTaxRes = calculateProgressiveTax(taxableExtra);
  const incrementalExtraTax = Math.max(0, round2(withExtraTaxRes.totalTax - baseTaxRes.totalTax));

  const whtMonthly = round2(monthlyBaseTax + incrementalExtraTax);
  const grossMonthly = round2(base + extra);
  const netPayMonthly = Math.max(
    0,
    round2(grossMonthly - whtMonthly - monthlySso - monthlyPvd - monthlyEwf)
  );

  return {
    entry,
    typeLabel: meta.label,
    formType: 'ภ.ง.ด.1',
    taxBearingLabel: 'หักจากเงินเดือน',
    isForeign: meta.isForeign,
    grossMonthly,
    ssoMonthly: monthlySso,
    pvdMonthly: monthlyPvd,
    ewfMonthly: monthlyEwf,
    whtMonthly,
    netPayMonthly,
    employerSsoMonthly: monthlySso,
    employerEwfMonthly: monthlyEwf,
    pp36VatMonthly: 0,
    totalCompanyCostMonthly: round2(grossMonthly + monthlySso + monthlyEwf),
    effectiveRatePct: grossMonthly > 0 ? (whtMonthly / grossMonthly) * 100 : 0,
    marginalRatePct: withExtraTaxRes.marginalRate * 100,
    annualTaxableIncome: round2(taxableExtra),
    annualAllowancesTotal: round2(totalAllow),
    annualExpense: round2(expExtra),
    employeeShortfallMonthly: 0,
    breakdown: withExtraTaxRes.breakdown,
    proofNote:
      extra > 0
        ? `ภาษีฐานเงินเดือน ${fmt(monthlyBaseTax)} บ. + ภาษีรายได้พิเศษ (OT/โบนัส ${fmt(extra)} บ.) ${fmt(incrementalExtraTax)} บ. = หักเดือนนี้ ${fmt(whtMonthly)} บ.`
        : `เงินได้สุทธิทั้งปี ${fmt(taxableBase)} บ. → ภาษีทั้งปี ${fmt(baseTaxRes.totalTax)} บ. ÷ 12 = ${fmt(whtMonthly)} บ./เดือน`,
  };
}

export const WithholdingTaxSummaryTable: React.FC = () => {
  const { showToast, trackLinkClick } = useApp();
  const [entries, setEntries] = useState<WhtPayeeEntry[]>(INITIAL_ENTRIES);
  const [periodMode, setPeriodMode] = useState<'monthly' | 'annual'>('monthly');
  const [filterTab, setFilterTab] = useState<'all' | 'thai' | 'expat' | 'foreign54'>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState<boolean>(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<WhtPayeeEntry>(createBlankEntry);
  const [exportingXlsx, setExportingXlsx] = useState<boolean>(false);
  const [copiedSummary, setCopiedSummary] = useState<boolean>(false);

  const multiplier = periodMode === 'annual' ? 12 : 1;

  const computedRows = useMemo(() => entries.map(computeRow), [entries]);

  const filteredRows = useMemo(() => {
    return computedRows.filter((row) => {
      if (filterTab === 'thai') return row.entry.payeeType === 'thai-standard';
      if (filterTab === 'expat') {
        return (
          row.entry.payeeType === 'expat-standard' ||
          row.entry.payeeType === 'expat-grossup' ||
          row.entry.payeeType === 'expat-ltr17'
        );
      }
      if (filterTab === 'foreign54') return row.entry.payeeType === 'foreign-service';
      return true;
    });
  }, [computedRows, filterTab]);

  const totals = useMemo(() => {
    const scale = (row: ComputedWhtRow, val: number) =>
      row.entry.payeeType === 'foreign-service' && periodMode === 'annual' ? val * 12 : val * multiplier;

    return filteredRows.reduce(
      (acc, r) => {
        const g = scale(r, r.grossMonthly);
        const s = scale(r, r.ssoMonthly);
        const p = scale(r, r.pvdMonthly);
        const e = scale(r, r.ewfMonthly);
        const w = scale(r, r.whtMonthly);
        const n = scale(r, r.netPayMonthly);
        const es = scale(r, r.employerSsoMonthly);
        const ee = scale(r, r.employerEwfMonthly);
        const v = scale(r, r.pp36VatMonthly);
        const c = scale(r, r.totalCompanyCostMonthly);
        acc.gross += g;
        acc.sso += s;
        acc.pvd += p;
        acc.ewf += e;
        acc.wht += w;
        acc.net += n;
        acc.employerSso += es;
        acc.employerEwf += ee;
        acc.pp36 += v;
        acc.cost += c;
        if (r.formType === 'ภ.ง.ด.1') {
          acc.pnd1Count += 1;
          acc.pnd1Wht += w;
        } else {
          acc.pnd54Count += 1;
          acc.pnd54Wht += w;
        }
        return acc;
      },
      {
        gross: 0,
        sso: 0,
        pvd: 0,
        ewf: 0,
        wht: 0,
        net: 0,
        employerSso: 0,
        employerEwf: 0,
        pp36: 0,
        cost: 0,
        pnd1Count: 0,
        pnd1Wht: 0,
        pnd54Count: 0,
        pnd54Wht: 0,
      }
    );
  }, [filteredRows, multiplier, periodMode]);

  const counts = useMemo(
    () => ({
      all: computedRows.length,
      thai: computedRows.filter((r) => r.entry.payeeType === 'thai-standard').length,
      expat: computedRows.filter(
        (r) =>
          r.entry.payeeType === 'expat-standard' ||
          r.entry.payeeType === 'expat-grossup' ||
          r.entry.payeeType === 'expat-ltr17'
      ).length,
      foreign54: computedRows.filter((r) => r.entry.payeeType === 'foreign-service').length,
    }),
    [computedRows]
  );

  const openAddForm = (presetType: WhtPayeeType = 'thai-standard') => {
    const fresh = createBlankEntry();
    fresh.payeeType = presetType;
    if (presetType === 'expat-grossup') {
      fresh.monthlyIncome = 100000;
      fresh.taxBearing = 'employer-forever';
      fresh.companyPaysSso = true;
    } else if (presetType === 'expat-ltr17') {
      fresh.monthlyIncome = 150000;
      fresh.taxBearing = 'employer-forever';
      fresh.ssoCeiling = 0;
      fresh.flatWhtRatePct = 17;
    } else if (presetType === 'foreign-service') {
      fresh.monthlyIncome = 50000;
      fresh.taxBearing = 'employer-forever';
      fresh.ssoCeiling = 0;
      fresh.flatWhtRatePct = 15;
      fresh.includePp36Vat = true;
      fresh.isTaxResident180 = false;
    } else if (presetType === 'expat-standard') {
      fresh.monthlyIncome = 80000;
      fresh.taxBearing = 'employee';
    }
    setEditingId(null);
    setDraft(fresh);
    setFormOpen(true);
  };

  const openEditForm = (entry: WhtPayeeEntry) => {
    setEditingId(entry.id);
    setDraft({ ...entry });
    setFormOpen(true);
  };

  const handleSaveDraft = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned: WhtPayeeEntry = {
      ...draft,
      name: draft.name.trim() || `รายการใหม่ #${entries.length + 1}`,
      roleNote: draft.roleNote.trim(),
      monthlyIncome: Math.max(0, Number(draft.monthlyIncome) || 0),
      extraBonusMonthly: Math.max(0, Number(draft.extraBonusMonthly) || 0),
      annualExtraAllowance: Math.max(0, Number(draft.annualExtraAllowance) || 0),
      pvdRatePct: Math.min(15, Math.max(0, Number(draft.pvdRatePct) || 0)),
      flatWhtRatePct: Math.min(35, Math.max(0, Number(draft.flatWhtRatePct) || 0)),
    };
    if (editingId) {
      setEntries((prev) => prev.map((it) => (it.id === editingId ? cleaned : it)));
      showToast({ type: 'success', title: `อัปเดตรายการ ${cleaned.name} แล้ว` });
    } else {
      setEntries((prev) => [...prev, cleaned]);
      showToast({ type: 'success', title: `เพิ่ม ${cleaned.name} เข้าตารางสรุปแล้ว` });
    }
    setFormOpen(false);
    setEditingId(null);
  };

  const handleDeleteRow = (id: string, name: string) => {
    setEntries((prev) => prev.filter((it) => it.id !== id));
    if (expandedId === id) setExpandedId(null);
    showToast({ type: 'info', title: `ลบรายการ ${name} ออกจากตารางแล้ว` });
  };

  const handleReset = () => {
    setEntries(INITIAL_ENTRIES);
    setFilterTab('all');
    setPeriodMode('monthly');
    setExpandedId(null);
    setFormOpen(false);
    showToast({ type: 'info', title: 'รีเซ็ตเป็นข้อมูลตัวอย่าง 6 รายการแล้ว' });
  };

  const handleCopySummary = async () => {
    const label = periodMode === 'monthly' ? 'รายเดือน' : 'ประมาณการรายปี (×12)';
    const lines = [
      `สรุปภาษีหัก ณ ที่จ่าย (${label}) — ${filteredRows.length} รายการ`,
      ...filteredRows.map(
        (r, i) =>
          `${i + 1}. ${r.entry.name} [${r.formType}] | Gross: ${fmt(r.grossMonthly * multiplier)} | WHT: ${fmt(r.whtMonthly * multiplier)} | Net: ${fmt(r.netPayMonthly * multiplier)} บ.`
      ),
      `---`,
      `รวมฐานรายได้พึงประเมิน (Gross): ${fmt(totals.gross)} บาท`,
      `รวมภาษีหัก ณ ที่จ่าย (WHT): ${fmt(totals.wht)} บาท (ภ.ง.ด.1: ${fmt(totals.pnd1Wht)} | ภ.ง.ด.54: ${fmt(totals.pnd54Wht)})`,
      `รวมรายได้สุทธิ (Net Pay): ${fmt(totals.net)} บาท`,
      `รวมต้นทุนบริษัทสุทธิ: ${fmt(totals.cost)} บาท${totals.pp36 > 0 ? ` (รวม VAT ภ.พ.36: ${fmt(totals.pp36)} บ.)` : ''}`,
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopiedSummary(true);
      showToast({ type: 'success', title: 'คัดลอกตารางสรุปภาษีแล้ว' });
      setTimeout(() => setCopiedSummary(false), 2000);
    } catch {
      showToast({ type: 'error', title: 'ไม่สามารถคัดลอกข้อความได้' });
    }
  };

  const handleExportCsv = () => {
    const headers = [
      'ลำดับ',
      'ชื่อพนักงาน/ผู้รับเงิน',
      'ประเภท',
      'แบบยื่น',
      'ผู้รับภาระภาษี',
      'รายได้พึงประเมิน (Gross)',
      'ปกส.ลูกจ้าง',
      'PVD',
      'สกล.0.25%',
      'ภาษีหัก ณ ที่จ่าย (WHT)',
      'อัตราแท้จริง (%)',
      'รายได้สุทธิ (Net Pay)',
      'ปกส.นายจ้าง',
      'VAT ภ.พ.36 (7%)',
      'ต้นทุนบริษัทรวม',
    ];
    const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
    const body = filteredRows.map((r, i) =>
      [
        i + 1,
        r.entry.name,
        r.typeLabel,
        r.formType,
        r.taxBearingLabel,
        round2(r.grossMonthly * multiplier).toFixed(2),
        round2(r.ssoMonthly * multiplier).toFixed(2),
        round2(r.pvdMonthly * multiplier).toFixed(2),
        round2(r.ewfMonthly * multiplier).toFixed(2),
        round2(r.whtMonthly * multiplier).toFixed(2),
        round2(r.effectiveRatePct).toFixed(2),
        round2(r.netPayMonthly * multiplier).toFixed(2),
        round2(r.employerSsoMonthly * multiplier).toFixed(2),
        round2(r.pp36VatMonthly * multiplier).toFixed(2),
        round2(r.totalCompanyCostMonthly * multiplier).toFixed(2),
      ]
        .map(esc)
        .join(',')
    );
    const csv = `\uFEFF${headers.map(esc).join(',')}\n${body.join('\n')}`;
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `WHT_Summary_${periodMode}_${filteredRows.length}rows.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast({ type: 'success', title: 'ส่งออกไฟล์ CSV (ภาษาไทย UTF-8) แล้ว' });
  };

  const handleExportExcel = async () => {
    if (exportingXlsx || filteredRows.length === 0) return;
    setExportingXlsx(true);
    try {
      const payload = {
        periodLabel: periodMode === 'monthly' ? 'รายเดือน' : 'ประมาณการรายปี (×12)',
        rows: filteredRows.map((r) => ({
          name: r.entry.name,
          typeLabel: r.typeLabel,
          formType: r.formType,
          taxBearingLabel: r.taxBearingLabel,
          grossAmount: round2(r.grossMonthly * multiplier),
          ssoAmount: round2(r.ssoMonthly * multiplier),
          pvdAmount: round2(r.pvdMonthly * multiplier),
          ewfAmount: round2(r.ewfMonthly * multiplier),
          whtAmount: round2(r.whtMonthly * multiplier),
          effectiveRatePct: round2(r.effectiveRatePct),
          netPayAmount: round2(r.netPayMonthly * multiplier),
          employerSsoAmount: round2(r.employerSsoMonthly * multiplier),
          pp36VatAmount: round2(r.pp36VatMonthly * multiplier),
          totalCompanyCost: round2(r.totalCompanyCostMonthly * multiplier),
        })),
      };
      const res = await fetch(resolveApiUrl('/api/payroll-tax-templates/wht-summary-export'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const ct = (res.headers.get('content-type') || '').toLowerCase();
      if (!res.ok || !ct.includes('spreadsheetml')) {
        throw new Error('Failed to build xlsx');
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `WHT_Summary_Thai_Foreign_${filteredRows.length}rows.xlsx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      trackLinkClick(
        'wht-summary-xlsx-export',
        `WHT Summary Excel (${filteredRows.length} rows)`,
        '/api/payroll-tax-templates/wht-summary-export'
      );
      showToast({
        type: 'success',
        title: `ดาวน์โหลดไฟล์ Excel (.xlsx) สำเร็จ`,
        description: 'มี 2 ชีตพร้อมสูตร SUM และ SUMIF แยกแบบยื่น ภ.ง.ด.1 / ภ.ง.ด.54',
      });
    } catch {
      handleExportCsv();
    } finally {
      setExportingXlsx(false);
    }
  };

  const draftPreview = useMemo(() => computeRow(draft), [draft]);

  return (
    <div className="space-y-6">
      {/* Top 4-Column Summary KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-white dark:bg-[#1F1815] border border-orange-200/80 dark:border-orange-900/40 p-5 space-y-1">
          <p className="text-xs text-stone-500 dark:text-stone-400">
            รวมรายได้พึงประเมิน (Gross · {periodMode === 'monthly' ? 'เดือน' : 'ปี'})
          </p>
          <p className="font-mono font-bold text-2xl text-[#1E1B18] dark:text-orange-50 tabular-nums">
            ฿{fmt(totals.gross)}
          </p>
          <p className="text-[11px] text-stone-500 dark:text-stone-400 tabular-nums">
            {filteredRows.length} รายการ · ภ.ง.ด.1 ({totals.pnd1Count}) · ภ.ง.ด.54 ({totals.pnd54Count})
          </p>
        </div>

        <div className="rounded-2xl bg-rose-50/70 dark:bg-rose-950/25 border border-rose-200 dark:border-rose-900/50 p-5 space-y-1">
          <p className="text-xs text-rose-700 dark:text-rose-300 font-medium">
            รวมภาษีหัก ณ ที่จ่ายต้องนำส่ง (WHT)
          </p>
          <p className="font-mono font-bold text-2xl text-rose-700 dark:text-rose-300 tabular-nums">
            ฿{fmt(totals.wht)}
          </p>
          <p className="text-[11px] text-rose-700/80 dark:text-rose-300/80 tabular-nums">
            ภ.ง.ด.1: {fmt(totals.pnd1Wht, 0)} · ภ.ง.ด.54: {fmt(totals.pnd54Wht, 0)} บ.
          </p>
        </div>

        <div className="rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/25 border border-emerald-200 dark:border-emerald-900/50 p-5 space-y-1">
          <p className="text-xs text-emerald-700 dark:text-emerald-300 font-medium">
            รวมรายได้สุทธิที่ผู้รับได้จริง (Net Pay)
          </p>
          <p className="font-mono font-bold text-2xl text-emerald-700 dark:text-emerald-300 tabular-nums">
            ฿{fmt(totals.net)}
          </p>
          <p className="text-[11px] text-emerald-700/80 dark:text-emerald-300/80 tabular-nums">
            หัก ปกส./PVD/สกล.: {fmt(totals.sso + totals.pvd + totals.ewf, 0)} บ.
          </p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#1F1815] border border-orange-200/80 dark:border-orange-900/40 p-5 space-y-1">
          <p className="text-xs text-stone-500 dark:text-stone-400">
            รวมต้นทุนที่บริษัทจ่ายออกจริง
          </p>
          <p className="font-mono font-bold text-2xl text-orange-600 dark:text-orange-400 tabular-nums">
            ฿{fmt(totals.cost)}
          </p>
          <p className="text-[11px] text-stone-500 dark:text-stone-400 tabular-nums">
            ปกส.+สกล. นายจ้าง: {fmt(totals.employerSso + totals.employerEwf, 0)}
            {totals.pp36 > 0 ? ` · ภ.พ.36: ${fmt(totals.pp36, 0)} บ.` : ' บ.'}
          </p>
        </div>
      </div>

      {/* Main Toolbar: Filters + Period Switch + Action Buttons */}
      <div className="rounded-3xl bg-white dark:bg-[#1F1815] border border-orange-200/80 dark:border-orange-900/40 soft-card overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-orange-100 dark:border-orange-900/40 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          {/* Filter Tabs */}
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all', label: `ทั้งหมด (${counts.all})` },
                { id: 'thai', label: `พนักงานไทย (${counts.thai})` },
                { id: 'expat', label: `ต่างชาติ ภ.ง.ด.1 (${counts.expat})` },
                { id: 'foreign54', label: `ต่างประเทศ ภ.ง.ด.54 (${counts.foreign54})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterTab(tab.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold tabular-nums whitespace-nowrap transition-colors ${
                  filterTab === tab.id
                    ? 'bg-[#1E1B18] dark:bg-orange-500 text-white'
                    : 'bg-[#FFF7ED] dark:bg-[#2A201B] text-stone-700 dark:text-stone-300 hover:bg-orange-100 dark:hover:bg-orange-950/60'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Right Action Controls */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Monthly / Annual Segmented Switch */}
            <div className="inline-flex p-0.5 rounded-xl bg-stone-100 dark:bg-[#2A201B] border border-orange-200/70 dark:border-orange-900/40">
              <button
                type="button"
                onClick={() => setPeriodMode('monthly')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  periodMode === 'monthly'
                    ? 'bg-white dark:bg-[#1F1815] text-[#1E1B18] dark:text-orange-50 shadow-xs'
                    : 'text-stone-500 dark:text-stone-400'
                }`}
              >
                รายเดือน
              </button>
              <button
                type="button"
                onClick={() => setPeriodMode('annual')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  periodMode === 'annual'
                    ? 'bg-white dark:bg-[#1F1815] text-[#1E1B18] dark:text-orange-50 shadow-xs'
                    : 'text-stone-500 dark:text-stone-400'
                }`}
              >
                รายปี (×12)
              </button>
            </div>

            <button
              type="button"
              onClick={() => openAddForm('thai-standard')}
              className="px-3.5 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              เพิ่มพนักงาน / ต่างชาติ
            </button>

            <button
              type="button"
              onClick={handleExportExcel}
              disabled={exportingXlsx || filteredRows.length === 0}
              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              {exportingXlsx ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <FileSpreadsheet className="w-3.5 h-3.5" />
              )}
              ส่งออก Excel (.xlsx)
            </button>

            <button
              type="button"
              onClick={handleExportCsv}
              disabled={filteredRows.length === 0}
              className="px-3 py-2 rounded-xl border border-orange-200 dark:border-orange-900/50 text-xs font-semibold text-stone-700 dark:text-stone-300 hover:border-orange-400 inline-flex items-center gap-1 whitespace-nowrap disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              CSV
            </button>

            <button
              type="button"
              onClick={handleCopySummary}
              disabled={filteredRows.length === 0}
              className="px-3 py-2 rounded-xl border border-orange-200 dark:border-orange-900/50 text-xs font-semibold text-stone-700 dark:text-stone-300 hover:border-orange-400 inline-flex items-center gap-1 whitespace-nowrap disabled:opacity-50"
            >
              {copiedSummary ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              {copiedSummary ? 'คัดลอกแล้ว' : 'คัดลอกสรุป'}
            </button>

            <button
              type="button"
              onClick={handleReset}
              title="รีเซ็ตข้อมูลตัวอย่าง"
              className="p-2 rounded-xl border border-orange-200 dark:border-orange-900/50 text-stone-500 hover:text-orange-600 hover:border-orange-400"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Inline Add / Edit Drawer Form */}
        {formOpen && (
          <form
            onSubmit={handleSaveDraft}
            className="p-5 sm:p-6 bg-[#FFFDF9] dark:bg-[#241C18] border-b border-orange-200 dark:border-orange-900/50 space-y-5"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display font-bold text-base text-[#1E1B18] dark:text-orange-50 flex items-center gap-2">
                {editingId ? <Edit3 className="w-4 h-4 text-orange-500" /> : <Plus className="w-4 h-4 text-orange-500" />}
                {editingId ? 'แก้ไขข้อมูลพนักงาน / ผู้รับเงิน' : 'เพิ่มรายการคำนวณภาษีหัก ณ ที่จ่าย'}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setFormOpen(false);
                  setEditingId(null);
                }}
                aria-label="ปิดฟอร์ม"
                className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 dark:hover:text-orange-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                  ชื่อพนักงาน / บริษัทผู้รับเงิน *
                </label>
                <input
                  type="text"
                  required
                  value={draft.name}
                  onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                  placeholder="เช่น นายสมชาย / Mr. John"
                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#1F1815] border border-orange-200 dark:border-orange-900/50 text-xs sm:text-sm text-[#1E1B18] dark:text-orange-50 focus:outline-none focus:border-orange-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                  ตำแหน่ง / หมายเหตุ
                </label>
                <input
                  type="text"
                  value={draft.roleNote}
                  onChange={(e) => setDraft({ ...draft, roleNote: e.target.value })}
                  placeholder="เช่น ฝ่ายขาย / ที่ปรึกษา IT"
                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#1F1815] border border-orange-200 dark:border-orange-900/50 text-xs sm:text-sm text-[#1E1B18] dark:text-orange-50 focus:outline-none focus:border-orange-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                  ประเภทผู้รับเงิน
                </label>
                <select
                  value={draft.payeeType}
                  onChange={(e) => {
                    const next = e.target.value as WhtPayeeType;
                    setDraft((prev) => ({
                      ...prev,
                      payeeType: next,
                      taxBearing:
                        next === 'thai-standard' || next === 'expat-standard'
                          ? 'employee'
                          : 'employer-forever',
                      ssoCeiling:
                        next === 'foreign-service' || next === 'expat-ltr17'
                          ? 0
                          : prev.ssoCeiling || 17500,
                      flatWhtRatePct: next === 'expat-ltr17' ? 17 : next === 'foreign-service' ? 15 : 0,
                      includePp36Vat: next === 'foreign-service',
                    }));
                  }}
                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#1F1815] border border-orange-200 dark:border-orange-900/50 text-xs sm:text-sm text-[#1E1B18] dark:text-orange-50 focus:outline-none focus:border-orange-500"
                >
                  <option value="thai-standard">พนักงานไทย · หักปกติ (ภ.ง.ด.1)</option>
                  <option value="expat-standard">ต่างชาติ · หักปกติ (ภ.ง.ด.1)</option>
                  <option value="expat-grossup">ต่างชาติ · รับเต็ม Gross-Up (ภ.ง.ด.1)</option>
                  <option value="expat-ltr17">ต่างชาติ LTR / IBC 17% (ภ.ง.ด.1)</option>
                  <option value="foreign-service">บริการ/บริษัทต่างประเทศ (ภ.ง.ด.54)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                  {draft.payeeType === 'expat-grossup' ||
                  (draft.payeeType !== 'thai-standard' &&
                    draft.payeeType !== 'expat-standard' &&
                    draft.taxBearing !== 'employee')
                    ? 'เป้าหมายเงินรับสุทธิ (บาท/เดือน)'
                    : draft.payeeType === 'foreign-service'
                      ? 'ยอดค่าบริการก่อนหักภาษี (บาท)'
                      : 'เงินเดือนประจำ (บาท/เดือน)'}
                </label>
                <input
                  type="number"
                  min={0}
                  step="100"
                  value={draft.monthlyIncome}
                  onChange={(e) => setDraft({ ...draft, monthlyIncome: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#1F1815] border border-orange-200 dark:border-orange-900/50 text-xs sm:text-sm font-mono tabular-nums text-[#1E1B18] dark:text-orange-50 focus:outline-none focus:border-orange-500"
                />
              </div>

              {draft.payeeType !== 'foreign-service' && (
                <div>
                  <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    {draft.payeeType === 'expat-grossup' || draft.payeeType === 'expat-ltr17'
                      ? 'สวัสดิการ/ค่าเช่าบ้าน (บาท/เดือน)'
                      : 'OT / โบนัสเดือนนี้ (บาท)'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="100"
                    value={draft.extraBonusMonthly}
                    onChange={(e) => setDraft({ ...draft, extraBonusMonthly: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#1F1815] border border-orange-200 dark:border-orange-900/50 text-xs sm:text-sm font-mono tabular-nums text-[#1E1B18] dark:text-orange-50 focus:outline-none focus:border-orange-500"
                  />
                </div>
              )}

              {(draft.payeeType === 'expat-grossup' ||
                draft.payeeType === 'expat-ltr17' ||
                draft.payeeType === 'foreign-service') && (
                <div>
                  <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    ผู้รับภาระภาษี
                  </label>
                  <select
                    value={draft.taxBearing}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        taxBearing: e.target.value as WhtPayeeEntry['taxBearing'],
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#1F1815] border border-orange-200 dark:border-orange-900/50 text-xs sm:text-sm text-[#1E1B18] dark:text-orange-50 focus:outline-none focus:border-orange-500"
                  >
                    {draft.payeeType !== 'expat-grossup' && (
                      <option value="employee">ผู้รับเงินถูกหักภาษีปกติ</option>
                    )}
                    <option value="employer-forever">บริษัทออกภาษีให้ตลอดไป (รับเต็ม)</option>
                    {draft.payeeType !== 'expat-ltr17' && (
                      <option value="employer-once">บริษัทออกภาษีให้ 1 ทอด (ครั้งเดียว)</option>
                    )}
                  </select>
                </div>
              )}

              {draft.payeeType === 'foreign-service' && (
                <div>
                  <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    อัตราภาษี ภ.ง.ด.54 (%)
                  </label>
                  <select
                    value={draft.flatWhtRatePct}
                    onChange={(e) => setDraft({ ...draft, flatWhtRatePct: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#1F1815] border border-orange-200 dark:border-orange-900/50 text-xs sm:text-sm font-mono text-[#1E1B18] dark:text-orange-50 focus:outline-none focus:border-orange-500"
                  >
                    <option value={15}>15% — ค่าบริการ / ที่ปรึกษา / ลิขสิทธิ์</option>
                    <option value={10}>10% — เงินปันผล / อนุสัญญาภาษีซ้อน (DTA)</option>
                    <option value={5}>5% — ลิขสิทธิ์ตาม DTA / นักแสดง</option>
                    <option value={3}>3% — มีสถานประกอบการถาวร (PE)</option>
                  </select>
                </div>
              )}

              {(draft.payeeType === 'thai-standard' ||
                draft.payeeType === 'expat-standard' ||
                draft.payeeType === 'expat-grossup') && (
                <div>
                  <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    ลดหย่อนเพิ่มเติม/ปี (บาท)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="1000"
                    value={draft.annualExtraAllowance}
                    onChange={(e) =>
                      setDraft({ ...draft, annualExtraAllowance: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#1F1815] border border-orange-200 dark:border-orange-900/50 text-xs sm:text-sm font-mono tabular-nums text-[#1E1B18] dark:text-orange-50 focus:outline-none focus:border-orange-500"
                  />
                </div>
              )}

              {draft.payeeType !== 'foreign-service' && (
                <div>
                  <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    ประกันสังคม ม.33 (5%)
                  </label>
                  <select
                    value={draft.ssoCeiling}
                    onChange={(e) =>
                      setDraft({ ...draft, ssoCeiling: Number(e.target.value) as 17500 | 15000 | 0 })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#1F1815] border border-orange-200 dark:border-orange-900/50 text-xs sm:text-sm text-[#1E1B18] dark:text-orange-50 focus:outline-none focus:border-orange-500"
                  >
                    <option value={17500}>ฐาน 17,500 บ. (สูงสุด 875 บ./ด.)</option>
                    <option value={15000}>ฐาน 15,000 บ. (สูงสุด 750 บ./ด.)</option>
                    <option value={0}>ไม่หักประกันสังคม</option>
                  </select>
                </div>
              )}

              {(draft.payeeType === 'thai-standard' || draft.payeeType === 'expat-standard') && (
                <div>
                  <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    กองทุนสำรองเลี้ยงชีพ PVD (%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={15}
                    step="0.5"
                    value={draft.pvdRatePct}
                    onChange={(e) => setDraft({ ...draft, pvdRatePct: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#1F1815] border border-orange-200 dark:border-orange-900/50 text-xs sm:text-sm font-mono tabular-nums text-[#1E1B18] dark:text-orange-50 focus:outline-none focus:border-orange-500"
                  />
                </div>
              )}
            </div>

            {/* Secondary Checkboxes */}
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-stone-700 dark:text-stone-300">
              {draft.payeeType !== 'foreign-service' && (
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.includeEwf025}
                    onChange={(e) => setDraft({ ...draft, includeEwf025: e.target.checked })}
                    className="rounded accent-orange-500"
                  />
                  หักกองทุนสงเคราะห์ลูกจ้าง 0.25% (เริ่ม 1 ม.ค. 70)
                </label>
              )}

              {(draft.payeeType === 'expat-standard' || draft.payeeType === 'expat-grossup') && (
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.isTaxResident180}
                    onChange={(e) => setDraft({ ...draft, isTaxResident180: e.target.checked })}
                    className="rounded accent-orange-500"
                  />
                  อยู่ในไทย ≥ 180 วัน/ปีภาษี (ใช้สิทธิลดหย่อนครอบครัวได้)
                </label>
              )}

              {(draft.payeeType === 'expat-grossup' ||
                (draft.payeeType === 'expat-ltr17' && draft.taxBearing !== 'employee')) &&
                draft.ssoCeiling > 0 && (
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draft.companyPaysSso}
                      onChange={(e) => setDraft({ ...draft, companyPaysSso: e.target.checked })}
                      className="rounded accent-orange-500"
                    />
                    บริษัทออกประกันสังคมฝั่งลูกจ้างแทนให้ด้วย
                  </label>
                )}

              {draft.payeeType === 'foreign-service' && (
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.includePp36Vat}
                    onChange={(e) => setDraft({ ...draft, includePp36Vat: e.target.checked })}
                    className="rounded accent-orange-500"
                  />
                  คำนวณ VAT นำส่งแทน ภ.พ.36 (7%)
                </label>
              )}
            </div>

            {/* Live Instant Preview Bar before Saving */}
            <div className="pt-3 border-t border-orange-200/70 dark:border-orange-900/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs tabular-nums">
                <span className="text-stone-500 dark:text-stone-400">
                  พรีวิว/เดือน: Gross{' '}
                  <strong className="font-mono text-[#1E1B18] dark:text-orange-50">
                    ฿{fmt(draftPreview.grossMonthly)}
                  </strong>
                </span>
                <span className="text-rose-700 dark:text-rose-300">
                  ภาษี WHT:{' '}
                  <strong className="font-mono">฿{fmt(draftPreview.whtMonthly)}</strong>
                </span>
                <span className="text-emerald-700 dark:text-emerald-300">
                  รับสุทธิ:{' '}
                  <strong className="font-mono">฿{fmt(draftPreview.netPayMonthly)}</strong>
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setFormOpen(false);
                    setEditingId(null);
                  }}
                  className="px-4 py-2 rounded-xl border border-orange-200 dark:border-orange-900/50 text-xs font-semibold text-stone-600 dark:text-stone-300"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-semibold"
                >
                  {editingId ? 'บันทึกการแก้ไข' : 'เพิ่มลงตารางสรุป'}
                </button>
              </div>
            </div>
          </form>
        )}

        {/* High-Density Summary Data Table */}
        {filteredRows.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <Users className="w-9 h-9 text-orange-400 mx-auto" />
            <p className="font-display font-semibold text-base text-[#1E1B18] dark:text-orange-50">
              ยังไม่มีรายการในหมวดนี้
            </p>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              กดปุ่มเพิ่มรายการด้านบนเพื่อจำลองภาษีหัก ณ ที่จ่ายสำหรับพนักงานไทยหรือชาวต่างชาติ
            </p>
            <button
              type="button"
              onClick={() => openAddForm(filterTab === 'foreign54' ? 'foreign-service' : filterTab === 'expat' ? 'expat-grossup' : 'thai-standard')}
              className="px-4 py-2 rounded-xl bg-orange-500 text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              เพิ่มรายการแรก
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-[13px] border-collapse">
              <thead className="bg-[#FFF7ED] dark:bg-[#2A201B] border-b border-orange-200/80 dark:border-orange-900/40 text-[#1E1B18] dark:text-orange-100">
                <tr>
                  <th className="py-3 px-3.5 font-display font-semibold w-10 text-center">#</th>
                  <th className="py-3 px-3.5 font-display font-semibold min-w-[210px]">
                    ชื่อพนักงาน / ผู้รับเงิน &amp; ประเภท
                  </th>
                  <th className="py-3 px-3.5 font-display font-semibold text-right whitespace-nowrap">
                    รายได้พึงประเมิน (Gross)
                  </th>
                  <th className="py-3 px-3.5 font-display font-semibold text-right whitespace-nowrap">
                    ปกส. / PVD / สกล.
                  </th>
                  <th className="py-3 px-3.5 font-display font-semibold text-right whitespace-nowrap text-rose-700 dark:text-rose-300">
                    ภาษีต้องหัก (WHT)
                  </th>
                  <th className="py-3 px-3.5 font-display font-semibold text-right whitespace-nowrap">
                    อัตราแท้จริง
                  </th>
                  <th className="py-3 px-3.5 font-display font-semibold text-right whitespace-nowrap text-emerald-700 dark:text-emerald-300">
                    รายได้สุทธิ (Net)
                  </th>
                  <th className="py-3 px-3.5 font-display font-semibold text-right whitespace-nowrap">
                    ต้นทุนบริษัทรวม
                  </th>
                  <th className="py-3 px-3.5 font-display font-semibold text-center whitespace-nowrap">
                    จัดการ
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-orange-100 dark:divide-orange-900/30">
                {filteredRows.map((row, idx) => {
                  const isExpanded = expandedId === row.entry.id;
                  const g = row.grossMonthly * multiplier;
                  const ssoPvdEwf = (row.ssoMonthly + row.pvdMonthly + row.ewfMonthly) * multiplier;
                  const w = row.whtMonthly * multiplier;
                  const n = row.netPayMonthly * multiplier;
                  const c = row.totalCompanyCostMonthly * multiplier;

                  return (
                    <React.Fragment key={row.entry.id}>
                      <tr className="hover:bg-orange-50/50 dark:hover:bg-[#261D18] transition-colors">
                        <td className="py-3 px-3.5 text-center font-mono tabular-nums text-stone-400">
                          {idx + 1}
                        </td>
                        <td className="py-3 px-3.5">
                          <button
                            type="button"
                            onClick={() => setExpandedId(isExpanded ? null : row.entry.id)}
                            className="text-left group w-full"
                          >
                            <div className="flex items-center gap-1.5">
                              {row.isForeign ? (
                                <Globe2 className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                              ) : (
                                <User className="w-3.5 h-3.5 text-orange-500 shrink-0" />
                              )}
                              <span className="font-semibold text-[#1E1B18] dark:text-orange-50 group-hover:text-orange-600 dark:group-hover:text-orange-400 transition-colors">
                                {row.entry.name}
                              </span>
                              {isExpanded ? (
                                <ChevronUp className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                              )}
                            </div>
                            <div className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5 leading-snug">
                              <span className="font-medium text-stone-700 dark:text-stone-300">
                                {row.formType}
                              </span>
                              <span aria-hidden="true"> · </span>
                              <span>{row.taxBearingLabel}</span>
                              {row.entry.roleNote && (
                                <>
                                  <span aria-hidden="true"> · </span>
                                  <span>{row.entry.roleNote}</span>
                                </>
                              )}
                            </div>
                          </button>
                        </td>
                        <td className="py-3 px-3.5 text-right font-mono tabular-nums text-[#1E1B18] dark:text-orange-50 whitespace-nowrap">
                          {fmt(g)}
                        </td>
                        <td className="py-3 px-3.5 text-right font-mono tabular-nums text-stone-600 dark:text-stone-300 whitespace-nowrap">
                          {ssoPvdEwf > 0 ? fmt(ssoPvdEwf) : '—'}
                        </td>
                        <td className="py-3 px-3.5 text-right font-mono tabular-nums font-bold text-rose-700 dark:text-rose-300 bg-rose-50/40 dark:bg-rose-950/15 whitespace-nowrap">
                          {fmt(w)}
                        </td>
                        <td className="py-3 px-3.5 text-right font-mono tabular-nums text-stone-600 dark:text-stone-300 whitespace-nowrap">
                          {row.effectiveRatePct.toFixed(2)}%
                        </td>
                        <td className="py-3 px-3.5 text-right font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50/40 dark:bg-emerald-950/15 whitespace-nowrap">
                          {fmt(n)}
                        </td>
                        <td className="py-3 px-3.5 text-right font-mono tabular-nums font-semibold text-[#1E1B18] dark:text-orange-100 whitespace-nowrap">
                          {fmt(c)}
                        </td>
                        <td className="py-3 px-3.5">
                          <div className="flex items-center justify-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditForm(row.entry)}
                              aria-label={`แก้ไข ${row.entry.name}`}
                              className="p-1.5 rounded-lg text-stone-500 hover:text-orange-600 hover:bg-orange-100/70 dark:hover:bg-orange-950/50 transition-colors"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteRow(row.entry.id, row.entry.name)}
                              aria-label={`ลบ ${row.entry.name}`}
                              className="p-1.5 rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>

                      {/* Expandable Calculation Proof Row */}
                      {isExpanded && (
                        <tr className="bg-[#FFFDF9] dark:bg-[#191310]">
                          <td colSpan={9} className="px-5 py-4 space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                              <span className="font-semibold text-[#1E1B18] dark:text-orange-100">
                                รายละเอียดพิสูจน์ยอด: {row.proofNote}
                              </span>
                              <span className="font-mono tabular-nums text-stone-500 dark:text-stone-400">
                                ฐานภาษีสูงสุด: {row.marginalRatePct.toFixed(0)}%
                              </span>
                            </div>

                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-[11px] tabular-nums">
                              <div className="p-2.5 rounded-xl bg-white dark:bg-[#241C18] border border-orange-100 dark:border-orange-900/40">
                                <span className="text-stone-500 block">ปกส. ลูกจ้าง / นายจ้าง</span>
                                <strong className="font-mono text-[#1E1B18] dark:text-orange-50">
                                  {fmt(row.ssoMonthly * multiplier)} / {fmt(row.employerSsoMonthly * multiplier)} บ.
                                </strong>
                              </div>
                              <div className="p-2.5 rounded-xl bg-white dark:bg-[#241C18] border border-orange-100 dark:border-orange-900/40">
                                <span className="text-stone-500 block">PVD / กองทุนสงเคราะห์</span>
                                <strong className="font-mono text-[#1E1B18] dark:text-orange-50">
                                  {fmt(row.pvdMonthly * multiplier)} / {fmt(row.ewfMonthly * multiplier)} บ.
                                </strong>
                              </div>
                              <div className="p-2.5 rounded-xl bg-white dark:bg-[#241C18] border border-orange-100 dark:border-orange-900/40">
                                <span className="text-stone-500 block">ค่าใช้จ่าย / ลดหย่อนทั้งปี</span>
                                <strong className="font-mono text-[#1E1B18] dark:text-orange-50">
                                  {fmt(row.annualExpense, 0)} / {fmt(row.annualAllowancesTotal, 0)} บ.
                                </strong>
                              </div>
                              <div className="p-2.5 rounded-xl bg-white dark:bg-[#241C18] border border-orange-100 dark:border-orange-900/40">
                                <span className="text-stone-500 block">
                                  {row.formType === 'ภ.ง.ด.54' ? 'VAT ภ.พ.36 (7%)' : 'เงินได้สุทธิเสียภาษี/ปี'}
                                </span>
                                <strong className="font-mono text-[#1E1B18] dark:text-orange-50">
                                  {row.formType === 'ภ.ง.ด.54'
                                    ? `${fmt(row.pp36VatMonthly * multiplier)} บ.`
                                    : `${fmt(row.annualTaxableIncome, 0)} บ.`}
                                </strong>
                              </div>
                            </div>

                            {row.breakdown.length > 0 && (
                              <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-stone-600 dark:text-stone-300 tabular-nums pt-1">
                                {row.breakdown
                                  .filter((b) => b.taxableInBracket > 0)
                                  .map((b) => (
                                    <span key={`${b.step}-${b.label}`}>
                                      ช่วง {b.label} ({b.rateLabel}):{' '}
                                      <strong className="font-mono text-[#1E1B18] dark:text-orange-100">
                                        {fmt(b.taxInBracket, 0)} บ./ปี
                                      </strong>
                                    </span>
                                  ))}
                              </div>
                            )}
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
              <tfoot className="bg-stone-100/90 dark:bg-[#2A201B] border-t-2 border-[#1E1B18]/20 dark:border-orange-800/60 font-bold text-xs sm:text-[13px]">
                <tr>
                  <td colSpan={2} className="py-3.5 px-3.5 text-right font-display text-[#1E1B18] dark:text-orange-50">
                    รวมทั้งสิ้น ({filteredRows.length} รายการ · {periodMode === 'monthly' ? 'รายเดือน' : 'รายปี'})
                  </td>
                  <td className="py-3.5 px-3.5 text-right font-mono tabular-nums text-[#1E1B18] dark:text-orange-50 whitespace-nowrap">
                    {fmt(totals.gross)}
                  </td>
                  <td className="py-3.5 px-3.5 text-right font-mono tabular-nums text-stone-700 dark:text-stone-200 whitespace-nowrap">
                    {fmt(totals.sso + totals.pvd + totals.ewf)}
                  </td>
                  <td className="py-3.5 px-3.5 text-right font-mono tabular-nums text-rose-700 dark:text-rose-300 whitespace-nowrap">
                    {fmt(totals.wht)}
                  </td>
                  <td className="py-3.5 px-3.5 text-right font-mono tabular-nums text-stone-700 dark:text-stone-200 whitespace-nowrap">
                    {totals.gross > 0 ? ((totals.wht / totals.gross) * 100).toFixed(2) : '0.00'}%
                  </td>
                  <td className="py-3.5 px-3.5 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-300 whitespace-nowrap">
                    {fmt(totals.net)}
                  </td>
                  <td className="py-3.5 px-3.5 text-right font-mono tabular-nums text-orange-600 dark:text-orange-400 whitespace-nowrap">
                    {fmt(totals.cost)}
                  </td>
                  <td className="py-3.5 px-3.5" />
                </tr>
              </tfoot>
            </table>
          </div>
        )}

        {/* Quick Preset Add Footer */}
        <div className="px-5 py-3.5 bg-[#FFFDF9] dark:bg-[#191310] border-t border-orange-100 dark:border-orange-900/40 flex flex-wrap items-center justify-between gap-2 text-xs text-stone-500 dark:text-stone-400">
          <span>คลิกที่ชื่อแถวใดก็ได้เพื่อดูรายละเอียดพิสูจน์ขั้นบันไดภาษีและ ปกส.</span>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => openAddForm('thai-standard')}
              className="font-semibold text-orange-600 dark:text-orange-400 hover:underline"
            >
              + พนักงานไทย
            </button>
            <button
              type="button"
              onClick={() => openAddForm('expat-grossup')}
              className="font-semibold text-blue-600 dark:text-blue-400 hover:underline"
            >
              + ต่างชาติรับเต็ม (Gross-Up)
            </button>
            <button
              type="button"
              onClick={() => openAddForm('foreign-service')}
              className="font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
            >
              + บริการต่างประเทศ (ภ.ง.ด.54)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
