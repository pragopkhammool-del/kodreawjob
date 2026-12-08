import ExcelJS from 'exceljs';
import {
  ALLOWANCE_TABLE,
  COMPLIANCE_DEADLINES,
  FREE_PAYROLL_EXCEL_TEMPLATES,
  LABOR_LAW_SEC76_RULES,
  SEVERANCE_TIERS,
  THAI_TAX_BRACKETS,
} from '../data/payrollTaxKnowledgeData.ts';

const BRAND_ORANGE = 'FFEA580C';
const BRAND_ORANGE_LIGHT = 'FFFFEDD5';
const BRAND_ORANGE_TINT = 'FFFFF7ED';
const BRAND_DARK = 'FF1E1B18';
const BRAND_EMERALD = 'FF047857';
const BRAND_EMERALD_LIGHT = 'FFECFDF5';
const INPUT_BG = 'FFFFFBEB';
const BORDER_COLOR = 'FFE5E7EB';

function styleBanner(
  ws: ExcelJS.Worksheet,
  range: string,
  title: string,
  subtitleRange: string,
  subtitle: string,
  bgHex = BRAND_ORANGE
) {
  ws.mergeCells(range);
  const c1 = ws.getCell(range.split(':')[0]);
  c1.value = title;
  c1.font = { name: 'Tahoma', size: 14, bold: true, color: { argb: 'FFFFFFFF' } };
  c1.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bgHex } };
  c1.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  ws.getRow(1).height = 36;

  ws.mergeCells(subtitleRange);
  const c2 = ws.getCell(subtitleRange.split(':')[0]);
  c2.value = subtitle;
  c2.font = { name: 'Tahoma', size: 9.5, italic: true, color: { argb: 'FF9A3412' } };
  c2.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: BRAND_ORANGE_LIGHT } };
  c2.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  ws.getRow(2).height = 22;
}

function styleTableHeader(row: ExcelJS.Row, bgHex = BRAND_DARK) {
  row.height = 28;
  row.eachCell((cell) => {
    cell.font = { name: 'Tahoma', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bgHex } };
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    cell.border = {
      top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    };
  });
}

function styleDataRow(row: ExcelJS.Row, alt: boolean) {
  row.height = 23;
  row.eachCell((cell) => {
    cell.font = { name: 'Tahoma', size: 9.5, color: { argb: 'FF1E293B' } };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: alt ? BRAND_ORANGE_TINT : 'FFFFFFFF' },
    };
    cell.alignment = { vertical: 'middle', wrapText: true };
    cell.border = {
      top: { style: 'thin', color: { argb: BORDER_COLOR } },
      bottom: { style: 'thin', color: { argb: BORDER_COLOR } },
      left: { style: 'thin', color: { argb: BORDER_COLOR } },
      right: { style: 'thin', color: { argb: BORDER_COLOR } },
    };
  });
}

function styleTotalRow(row: ExcelJS.Row) {
  row.height = 26;
  row.eachCell((cell) => {
    cell.font = { name: 'Tahoma', size: 10, bold: true, color: { argb: BRAND_DARK } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: BRAND_ORANGE_LIGHT } };
    cell.alignment = { vertical: 'middle' };
    cell.border = {
      top: { style: 'medium', color: { argb: BRAND_ORANGE } },
      bottom: { style: 'double', color: { argb: BRAND_ORANGE } },
      left: { style: 'thin', color: { argb: 'FFFDBA74' } },
      right: { style: 'thin', color: { argb: 'FFFDBA74' } },
    };
  });
}

// Nested Excel IF formula for Thai progressive tax (100% compatible with Excel 2007–365 & Google Sheets!)
function buildProgressiveTaxFormula(netIncomeRef: string): string {
  return (
    `IF(${netIncomeRef}<=150000,0,` +
    `IF(${netIncomeRef}<=300000,(${netIncomeRef}-150000)*0.05,` +
    `IF(${netIncomeRef}<=500000,7500+(${netIncomeRef}-300000)*0.10,` +
    `IF(${netIncomeRef}<=750000,27500+(${netIncomeRef}-500000)*0.15,` +
    `IF(${netIncomeRef}<=1000000,65000+(${netIncomeRef}-750000)*0.20,` +
    `IF(${netIncomeRef}<=2000000,115000+(${netIncomeRef}-1000000)*0.25,` +
    `IF(${netIncomeRef}<=5000000,365000+(${netIncomeRef}-2000000)*0.30,` +
    `1265000+(${netIncomeRef}-5000000)*0.35)))))))`
  );
}

function appendTaxBracketReferenceSheet(wb: ExcelJS.Workbook) {
  const ws = wb.addWorksheet('เกณฑ์ภาษี & ม.76');
  styleBanner(
    ws,
    'A1:F1',
    'ตารางอัตราภาษีเงินได้บุคคลธรรมดา & สรุป พ.ร.บ. คุ้มครองแรงงาน ม.76',
    'A2:F2',
    'เอกสารอ้างอิงฟรีจาก ตลาดความรู้ กดแล้วจบ (Kodraewjob) | ข้อมูลอัปเดตปี 2569 (2026)'
  );

  const h1 = ws.getRow(4);
  h1.values = ['ขั้นที่', 'ช่วงเงินได้สุทธิต่อปี (บาท)', 'อัตราภาษี', 'ฐานภาษีในขั้น (บาท)', 'ภาษีสูงสุดในขั้น (บาท)', 'ภาษีสะสมสูงสุด (บาท)'];
  styleTableHeader(h1);

  THAI_TAX_BRACKETS.forEach((b, i) => {
    const r = ws.getRow(5 + i);
    r.values = [
      b.step,
      b.label,
      b.rateLabel,
      b.max ? b.max - b.min : 'ไม่จำกัด',
      b.max ? b.maxTaxInBracket : 'ตามจริง',
      b.cumulativeTax,
    ];
    styleDataRow(r, i % 2 === 1);
    r.getCell(1).alignment = { horizontal: 'center', vertical: 'middle' };
    r.getCell(3).alignment = { horizontal: 'center', vertical: 'middle' };
    if (typeof r.getCell(4).value === 'number') r.getCell(4).numFmt = '#,##0';
    if (typeof r.getCell(5).value === 'number') r.getCell(5).numFmt = '#,##0';
    r.getCell(6).numFmt = '#,##0';
  });

  const h2 = ws.getRow(15);
  h2.values = ['มาตรา', 'รายการหักจากค่าจ้าง', 'ต้องยินยอมเป็นหนังสือ?', 'เพดานการหักตามกฎหมาย', 'ตัวอย่างรายการ', 'กฎหมายอ้างอิง'];
  styleTableHeader(h2, BRAND_EMERALD);

  LABOR_LAW_SEC76_RULES.forEach((rule, i) => {
    const r = ws.getRow(16 + i);
    r.values = [rule.code, rule.title, rule.consentRequired, rule.ceilingRule, rule.examples, rule.legalRef];
    styleDataRow(r, i % 2 === 1);
    r.height = 36;
    if (rule.category === 'prohibited') {
      r.eachCell((c) => {
        c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEF2F2' } };
        c.font = { name: 'Tahoma', size: 9.5, color: { argb: 'FF991B1B' } };
      });
    }
  });

  ws.columns = [
    { width: 12 },
    { width: 32 },
    { width: 22 },
    { width: 28 },
    { width: 42 },
    { width: 28 },
  ];
}

export interface CustomPayrollExportParams {
  salary: number;
  ot: number;
  bonus: number;
  ssoCeiling: number;
  pvdRate: number;
  otherAllowances: number;
  consentDeductions: number;
}

export async function generateCustomPayrollTaxWorkbook(
  params: CustomPayrollExportParams
): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'กดแล้วจบ (Kodraewjob)';
  wb.created = new Date();

  const ws = wb.addWorksheet('ผลคำนวณภาษีของฉัน');
  styleBanner(
    ws,
    'A1:D1',
    'รายงานคำนวณภาษีหัก ณ ที่จ่ายเงินเดือน & โบนัส (ป.รัษฎากร ม.50(1))',
    'A2:D2',
    'สร้างจากเครื่องคำนวณอัตโนมัติ กดแล้วจบ · แก้ไขตัวเลขในช่องสีครีมอ่อนได้ทันที (สูตรคำนวณจริงทุกช่อง)'
  );

  const header = ws.getRow(4);
  header.values = ['รายการข้อมูลนำเข้า (Input)', 'จำนวน / ค่า', 'หน่วย', 'หมายเหตุ / สูตรอ้างอิง'];
  styleTableHeader(header);

  const inputs: Array<[string, number, string, string, string]> = [
    ['เงินเดือนประจำต่อเดือน', params.salary, 'บาท/เดือน', 'แก้ไขได้ (เงินได้ ม.40(1))', '#,##0.00'],
    ['ค่าล่วงเวลา (OT) / ค่าคอมมิชชั่นเดือนนี้', params.ot, 'บาท/เดือน', 'รายได้ครั้งคราวเดือนนี้', '#,##0.00'],
    ['โบนัสพิเศษเดือนนี้', params.bonus, 'บาท', 'จ่ายครั้งเดียว ไม่นำไปคูณ 12', '#,##0.00'],
    ['เพดานค่าจ้างประกันสังคม ม.33', params.ssoCeiling, 'บาท', 'ปี 2569 = 17,500 · เกณฑ์เดิม = 15,000', '#,##0'],
    ['อัตราสะสมกองทุนสำรองเลี้ยงชีพ (PVD)', params.pvdRate / 100, '%', 'สะสมได้ 0%–15% ของเงินเดือน', '0.0%'],
    ['ค่าลดหย่อนส่วนตัว (ตามกฎหมาย)', 60000, 'บาท/ปี', 'ได้รับทุกคนอัตโนมัติ', '#,##0.00'],
    ['ค่าลดหย่อนอื่นๆ รวม (คู่สมรส/บุตร/พ่อแม่/ประกัน/บ้าน)', params.otherAllowances, 'บาท/ปี', 'อ้างอิงตามแบบ ล.ย.01', '#,##0.00'],
    ['รายการหักอื่นๆ ตามยินยอม (ม.76 ข้อ 2–4)', params.consentDeductions, 'บาท/เดือน', 'สหกรณ์/สวัสดิการ (ตรวจเพดาน 20%)', '#,##0.00'],
  ];

  inputs.forEach((rowData, i) => {
    const r = ws.getRow(5 + i);
    r.values = [rowData[0], rowData[1], rowData[2], rowData[3]];
    styleDataRow(r, i % 2 === 1);
    r.getCell(2).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: INPUT_BG } };
    r.getCell(2).font = { name: 'Tahoma', size: 10, bold: true, color: { argb: 'FF9A3412' } };
    r.getCell(2).numFmt = rowData[4];
    r.getCell(3).alignment = { horizontal: 'center', vertical: 'middle' };
  });

  const outHeader = ws.getRow(14);
  outHeader.values = ['สรุปผลการคำนวณอัตโนมัติ (สูตรจริง)', 'จำนวนเงิน', 'หน่วย', 'คำอธิบายสูตร'];
  styleTableHeader(outHeader, BRAND_EMERALD);

  const outputs: Array<[string, ExcelJS.CellFormulaValue, string, string, string]> = [
    ['เงินได้ประจำทั้งปี (เงินเดือน × 12)', { formula: 'B5*12' }, 'บาท/ปี', '=B5*12', '#,##0.00'],
    ['ประกันสังคมต่อเดือน (5%)', { formula: 'IF(B5>0,ROUND(MIN(MAX(B5,1650),B8)*0.05,0),0)' }, 'บาท/เดือน', '5% ตามเพดาน ม.33', '#,##0.00'],
    ['เงินสะสม PVD ต่อเดือน', { formula: 'ROUND(B5*B9,2)' }, 'บาท/เดือน', '=B5*อัตรา PVD', '#,##0.00'],
    ['หัก ค่าใช้จ่ายเหมา (50% สูงสุด 100,000)', { formula: 'MIN(B15*0.5,100000)' }, 'บาท/ปี', 'ม.40(1) เหมา 50%', '#,##0.00'],
    ['รวมค่าลดหย่อนทั้งปี (รวม ปกส. + PVD)', { formula: 'B10+B11+(B16*12)+MIN(B17*12,500000)' }, 'บาท/ปี', 'ส่วนตัว+อื่นๆ+ปกส.+PVD', '#,##0.00'],
    ['เงินได้สุทธิทั้งปี (เฉพาะเงินเดือนปกติ)', { formula: 'MAX(0,B15-B18-B19)' }, 'บาท/ปี', 'ก่อนรวม OT/โบนัส', '#,##0.00'],
    ['ภาษีทั้งปี (เฉพาะเงินเดือนปกติ)', { formula: buildProgressiveTaxFormula('B20') }, 'บาท/ปี', 'เทียบขั้นบันได 0%–35%', '#,##0.00'],
    ['ภาษีหัก ณ ที่จ่ายปกติต่อเดือน', { formula: 'ROUND(B21/12,2)' }, 'บาท/เดือน', 'ภาษีทั้งปี ÷ 12', '#,##0.00'],
    ['เงินได้สุทธิทั้งปี (รวม OT + โบนัสเดือนนี้)', { formula: 'MAX(0,(B15+B6+B7)-MIN((B15+B6+B7)*0.5,100000)-B19)' }, 'บาท/ปี', 'ไม่นำโบนัสไปคูณ 12', '#,##0.00'],
    ['ภาษีทั้งปี (รวม OT + โบนัสเดือนนี้)', { formula: buildProgressiveTaxFormula('B23') }, 'บาท/ปี', 'เทียบขั้นบันได 0%–35%', '#,##0.00'],
    ['ภาษีเฉพาะส่วน OT + โบนัส (ผลต่าง)', { formula: 'MAX(0,ROUND(B24-B21,2))' }, 'บาท', 'วิธีคำสั่ง ป.96/2543', '#,##0.00'],
    ['รวมภาษีหัก ณ ที่จ่ายเดือนนี้ (ภ.ง.ด.1)', { formula: 'ROUND(B22+B25,2)' }, 'บาท/เดือน', 'ภาษีปกติ + ภาษีพิเศษ', '#,##0.00'],
    ['รวมรายได้ก่อนหักเดือนนี้ (Gross Pay)', { formula: 'B5+B6+B7' }, 'บาท/เดือน', 'เงินเดือน + OT + โบนัส', '#,##0.00'],
    ['เงินเดือนสุทธิโอนเข้าบัญชี (Net Pay)', { formula: 'B27-B26-B16-B17-B12' }, 'บาท/เดือน', 'หักภาษี ปกส. PVD และอื่นๆ', '#,##0.00'],
    ['สัดส่วนหักตาม ม.76 (2)–(5) (PVD + อื่นๆ)', { formula: 'IF(B27>0,(B17+B12)/B27,0)' }, '%', 'เกณฑ์กฎหมาย ≤ 20%', '0.0%'],
    ['สถานะตรวจเพดานกฎหมายแรงงาน ม.76', { formula: 'IF(B29>0.2,"เกิน 20% ต้องมีหนังสือยินยอม","ผ่านเกณฑ์ ม.76")' }, 'สถานะ', 'ไม่นับรวมภาษีและ ปกส.', '@'],
  ];

  outputs.forEach((o, i) => {
    const r = ws.getRow(15 + i);
    r.values = [o[0], o[1], o[2], o[3]];
    if (i === 11 || i === 13) {
      styleTotalRow(r);
    } else {
      styleDataRow(r, i % 2 === 1);
    }
    r.getCell(2).numFmt = o[4];
    r.getCell(3).alignment = { horizontal: 'center', vertical: 'middle' };
  });

  ws.columns = [{ width: 46 }, { width: 20 }, { width: 14 }, { width: 32 }];
  appendTaxBracketReferenceSheet(wb);

  const arr = await wb.xlsx.writeBuffer();
  return Buffer.from(arr);
}

export async function generatePayrollTaxTemplateBuffer(
  slug: string
): Promise<{ buffer: Buffer; filename: string } | null> {
  const meta = FREE_PAYROLL_EXCEL_TEMPLATES.find((t) => t.slug === slug);
  if (!meta) return null;

  const wb = new ExcelJS.Workbook();
  wb.creator = 'กดแล้วจบ (Kodraewjob Digital Marketplace)';
  wb.created = new Date();

  if (slug === 'payroll-wht-monthly-2026') {
    // Sheet 1: Settings
    const cfg = wb.addWorksheet('ตั้งค่าเกณฑ์ภาษี 2026');
    styleBanner(
      cfg,
      'A1:D1',
      'ตั้งค่าพารามิเตอร์กลาง — ภาษีเงินเดือน & ประกันสังคม 2569 (2026)',
      'A2:D2',
      'เปลี่ยนตัวเลขในช่องสีครีมอ่อนเพียงจุดเดียว สูตรทั้งไฟล์จะอัปเดตให้อัตโนมัติ'
    );
    const ch = cfg.getRow(4);
    ch.values = ['พารามิเตอร์', 'ค่าใช้งาน', 'หน่วย', 'คำอธิบาย'];
    styleTableHeader(ch);
    const params: Array<[string, number, string, string]> = [
      ['อัตราเงินสมทบประกันสังคม (ลูกจ้าง/นายจ้าง)', 0.05, '%', '5% ของฐานค่าจ้าง ม.33'],
      ['เพดานค่าจ้างประกันสังคมสูงสุด', 17500, 'บาท/เดือน', 'ปี 2569 = 17,500 (เปลี่ยนเป็น 15,000 ได้)'],
      ['ฐานค่าจ้างประกันสังคมขั้นต่ำ', 1650, 'บาท/เดือน', 'ตามประกาศ สปส.'],
      ['เพดานหักค่าใช้จ่ายเหมา ม.40(1)', 100000, 'บาท/ปี', '50% แต่ไม่เกิน 100,000 บ.'],
      ['ค่าลดหย่อนส่วนตัวมาตรฐาน', 60000, 'บาท/ปี', 'ได้รับทุกคนอัตโนมัติ'],
      ['จำนวนงวดจ่ายต่อปี (รายเดือน = 12)', 12, 'งวด/ปี', 'จ่ายทุก 15 วันให้เปลี่ยนเป็น 24'],
    ];
    params.forEach((p, i) => {
      const r = cfg.getRow(5 + i);
      r.values = p;
      styleDataRow(r, i % 2 === 1);
      r.getCell(2).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: INPUT_BG } };
      r.getCell(2).font = { name: 'Tahoma', size: 10, bold: true, color: { argb: 'FF9A3412' } };
      r.getCell(2).numFmt = i === 0 ? '0.0%' : '#,##0';
    });
    cfg.columns = [{ width: 42 }, { width: 16 }, { width: 14 }, { width: 38 }];

    // Sheet 2: Main Monthly Payroll & WHT
    const ws = wb.addWorksheet('คำนวณเงินเดือน & ภ.ง.ด.1', {
      views: [{ state: 'frozen', ySplit: 4 }],
    });
    styleBanner(
      ws,
      'A1:N1',
      'ตารางคำนวณเงินเดือน ประกันสังคม และภาษีหัก ณ ที่จ่าย ภ.ง.ด.1 (รายเดือน)',
      'A2:N2',
      'สูตรขั้นบันได 0%–35% อัตโนมัติ (ป.รัษฎากร ม.50(1)) | แก้ไขช่องสีครีมอ่อนได้เลย | กดแล้วจบ'
    );
    const hdr = ws.getRow(4);
    hdr.values = [
      'รหัส',
      'ชื่อ-สกุล พนักงาน',
      'ตำแหน่ง',
      'เงินเดือน (บ.)',
      'OT / เบี้ยขยัน',
      'ลดหย่อนเพิ่ม/ปี (ล.ย.01)',
      'อัตรา PVD',
      'ปกส. 5% (บ.)',
      'PVD/เดือน (บ.)',
      'เงินได้สุทธิ/ปี (ปกติ)',
      'ภาษีปกติ/ปี',
      'ภาษี/เดือน (ภ.ง.ด.1)',
      'รวมหักทั้งหมด',
      'รับสุทธิโอนบัญชี',
    ];
    styleTableHeader(hdr);

    const employees: Array<[string, string, string, number, number, number, number]> = [
      ['EMP-001', 'สมชาย ใจดี', 'เจ้าหน้าที่ธุรการ', 22000, 1200, 0, 0.03],
      ['EMP-002', 'กนกวรรณ พูลสุข', 'นักบัญชีอาวุโส', 35000, 0, 30000, 0.05],
      ['EMP-003', 'วิภาดา รุ่งเรือง', 'หัวหน้าฝ่ายขาย', 45000, 5000, 60000, 0.05],
      ['EMP-004', 'ธนากร ศรีสุข', 'ผู้จัดการโครงการ', 68000, 0, 120000, 0.05],
      ['EMP-005', 'ณัฐพงษ์ วงศ์ชัย', 'วิศวกรซอฟต์แวร์', 55000, 3000, 30000, 0.05],
      ['EMP-006', 'ปิยะนุช ธรรมรักษ์', 'ฝ่ายบุคคล (HR)', 32000, 800, 0, 0.03],
      ['EMP-007', 'อภิวัฒน์ เกษมสุข', 'พนักงานคลังสินค้า', 17000, 2400, 0, 0.0],
      ['EMP-008', 'ศิริพร วัฒนา', 'ผู้อำนวยการฝ่าย', 115000, 0, 220000, 0.1],
    ];

    employees.forEach((emp, i) => {
      const rn = 5 + i;
      const r = ws.getRow(rn);
      r.values = [
        emp[0],
        emp[1],
        emp[2],
        emp[3],
        emp[4],
        emp[5],
        emp[6],
        { formula: `ROUND(MIN(MAX(D${rn},'ตั้งค่าเกณฑ์ภาษี 2026'!$B$7),'ตั้งค่าเกณฑ์ภาษี 2026'!$B$6)*'ตั้งค่าเกณฑ์ภาษี 2026'!$B$5,0)` },
        { formula: `ROUND(D${rn}*G${rn},2)` },
        { formula: `MAX(0,(D${rn}*'ตั้งค่าเกณฑ์ภาษี 2026'!$B$10)-MIN((D${rn}*'ตั้งค่าเกณฑ์ภาษี 2026'!$B$10)*0.5,'ตั้งค่าเกณฑ์ภาษี 2026'!$B$8)-'ตั้งค่าเกณฑ์ภาษี 2026'!$B$9-F${rn}-(H${rn}*12)-MIN(I${rn}*12,500000))` },
        { formula: buildProgressiveTaxFormula(`J${rn}`) },
        { formula: `ROUND(K${rn}/'ตั้งค่าเกณฑ์ภาษี 2026'!$B$10,2)` },
        { formula: `H${rn}+I${rn}+L${rn}` },
        { formula: `(D${rn}+E${rn})-M${rn}` },
      ];
      styleDataRow(r, i % 2 === 1);
      [4, 5, 6, 7].forEach((col) => {
        r.getCell(col).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: INPUT_BG } };
      });
      [4, 5, 6, 8, 9, 10, 11, 12, 13, 14].forEach((col) => {
        r.getCell(col).numFmt = '#,##0.00';
      });
      r.getCell(7).numFmt = '0.0%';
      r.getCell(12).font = { name: 'Tahoma', size: 9.5, bold: true, color: { argb: 'FFC2410C' } };
      r.getCell(14).font = { name: 'Tahoma', size: 9.5, bold: true, color: { argb: BRAND_EMERALD } };
    });

    const tot = ws.getRow(13);
    tot.values = [
      '',
      'รวมทั้งสิ้น (8 คน)',
      '',
      { formula: 'SUM(D5:D12)' },
      { formula: 'SUM(E5:E12)' },
      { formula: 'SUM(F5:F12)' },
      '',
      { formula: 'SUM(H5:H12)' },
      { formula: 'SUM(I5:I12)' },
      { formula: 'SUM(J5:J12)' },
      { formula: 'SUM(K5:K12)' },
      { formula: 'SUM(L5:L12)' },
      { formula: 'SUM(M5:M12)' },
      { formula: 'SUM(N5:N12)' },
    ];
    styleTotalRow(tot);
    [4, 5, 6, 8, 9, 10, 11, 12, 13, 14].forEach((col) => {
      tot.getCell(col).numFmt = '#,##0.00';
    });

    ws.columns = [
      { width: 11 },
      { width: 22 },
      { width: 18 },
      { width: 14 },
      { width: 13 },
      { width: 16 },
      { width: 10 },
      { width: 12 },
      { width: 13 },
      { width: 16 },
      { width: 14 },
      { width: 15 },
      { width: 14 },
      { width: 16 },
    ];

    // Sheet 3: Dashboard summary
    const dash = wb.addWorksheet('Dashboard สรุปผล');
    styleBanner(
      dash,
      'A1:D1',
      'Dashboard สรุปยอดนำส่งรายเดือน (ภ.ง.ด.1 & ประกันสังคม สปส.1-10)',
      'A2:D2',
      'เชื่อมสูตรอัตโนมัติจากชีต คำนวณเงินเดือน & ภ.ง.ด.1'
    );
    const dh = dash.getRow(4);
    dh.values = ['รายการสรุปสำคัญ', 'จำนวนเงิน (บาท)', 'ผู้รับเงิน / แบบฟอร์ม', 'กำหนดยื่นออนไลน์'];
    styleTableHeader(dh, BRAND_EMERALD);
    const dRows: Array<[string, ExcelJS.CellFormulaValue, string, string]> = [
      ['จำนวนพนักงานทั้งหมด', { formula: "COUNTA('คำนวณเงินเดือน & ภ.ง.ด.1'!B5:B12)" }, 'คน', '-'],
      ['ยอดรวมเงินเดือน + OT (Gross Payroll)', { formula: "'คำนวณเงินเดือน & ภ.ง.ด.1'!D13+'คำนวณเงินเดือน & ภ.ง.ด.1'!E13" }, 'บัญชีค่าใช้จ่ายบริษัท', 'รอบจ่ายเงินเดือน'],
      ['ยอดภาษีหัก ณ ที่จ่ายนำส่งสรรพากร', { formula: "'คำนวณเงินเดือน & ภ.ง.ด.1'!L13" }, 'แบบ ภ.ง.ด.1', 'วันที่ 15 เดือนถัดไป'],
      ['ประกันสังคมส่วนลูกจ้าง (5%)', { formula: "'คำนวณเงินเดือน & ภ.ง.ด.1'!H13" }, 'แบบ สปส.1-10', 'วันที่ 22 เดือนถัดไป'],
      ['ประกันสังคมส่วนนายจ้างสมทบ (5%)', { formula: "'คำนวณเงินเดือน & ภ.ง.ด.1'!H13" }, 'แบบ สปส.1-10', 'วันที่ 22 เดือนถัดไป'],
      ['รวมนำส่งสำนักงานประกันสังคมทั้งสิ้น', { formula: 'B8+B9' }, 'ลูกจ้าง + นายจ้าง', 'วันที่ 22 เดือนถัดไป'],
      ['ยอดเงินสะสม PVD (ส่วนลูกจ้าง)', { formula: "'คำนวณเงินเดือน & ภ.ง.ด.1'!I13" }, 'บลจ. ผู้ดูแลกองทุน', 'ภายใน 3 วันทำการ'],
      ['ยอดโอนเงินเดือนสุทธิเข้าบัญชีพนักงาน', { formula: "'คำนวณเงินเดือน & ภ.ง.ด.1'!N13" }, 'Payroll Bank Transfer', 'วันจ่ายเงินเดือน'],
    ];
    dRows.forEach((dr, i) => {
      const r = dash.getRow(5 + i);
      r.values = dr;
      if (i === 7) styleTotalRow(r);
      else styleDataRow(r, i % 2 === 1);
      r.getCell(2).numFmt = i === 0 ? '#,##0' : '#,##0.00';
      r.getCell(2).font = { name: 'Tahoma', size: 10, bold: true, color: { argb: BRAND_ORANGE } };
    });
    dash.columns = [{ width: 38 }, { width: 20 }, { width: 24 }, { width: 22 }];
  } else if (slug === 'bonus-ot-wht-calculator') {
    const ws = wb.addWorksheet('คำนวณภาษีโบนัส & OT', { views: [{ state: 'frozen', ySplit: 4 }] });
    styleBanner(
      ws,
      'A1:L1',
      'ไฟล์คำนวณภาษีหัก ณ ที่จ่าย โบนัส OT และค่าคอมมิชชั่น (วิธีหาผลต่าง ป.96/2543)',
      'A2:L2',
      'ป้องกันการนำโบนัสไปคูณ 12 — คำนวณแยกภาษีเงินเดือนปกติ vs ภาษีเฉพาะส่วนโบนัสอัตโนมัติ'
    );
    const hdr = ws.getRow(4);
    hdr.values = [
      'ชื่อพนักงาน',
      'เงินเดือน/ด.',
      'โบนัส + OT เดือนนี้',
      'ลดหย่อนรวมทั้งปี',
      'สุทธิ/ปี (ไม่รวมโบนัส)',
      'ภาษี/ปี (ปกติ)',
      'ภาษีปกติ/เดือน',
      'สุทธิ/ปี (รวมโบนัส)',
      'ภาษี/ปี (รวมโบนัส)',
      'ภาษีเฉพาะโบนัส',
      'รวมภาษีเดือนนี้',
      'รับสุทธิ (หลังภาษี+ปกส.)',
    ];
    styleTableHeader(hdr);
    const sample: Array<[string, number, number, number]> = [
      ['กนกวรรณ พูลสุข', 35000, 70000, 70500],
      ['ณัฐพงษ์ วงศ์ชัย', 52000, 104000, 100500],
      ['วิภาดา รุ่งเรือง', 42000, 63000, 130500],
      ['สมชาย ใจดี', 24000, 36000, 70500],
      ['ธนากร ศรีสุข', 75000, 180000, 190500],
    ];
    sample.forEach((s, i) => {
      const rn = 5 + i;
      const r = ws.getRow(rn);
      r.values = [
        s[0],
        s[1],
        s[2],
        s[3],
        { formula: `MAX(0,(B${rn}*12)-MIN(B${rn}*12*0.5,100000)-D${rn})` },
        { formula: buildProgressiveTaxFormula(`E${rn}`) },
        { formula: `ROUND(F${rn}/12,2)` },
        { formula: `MAX(0,(B${rn}*12+C${rn})-MIN((B${rn}*12+C${rn})*0.5,100000)-D${rn})` },
        { formula: buildProgressiveTaxFormula(`H${rn}`) },
        { formula: `MAX(0,ROUND(I${rn}-F${rn},2))` },
        { formula: `ROUND(G${rn}+J${rn},2)` },
        { formula: `(B${rn}+C${rn})-K${rn}-ROUND(MIN(B${rn},17500)*0.05,0)` },
      ];
      styleDataRow(r, i % 2 === 1);
      [2, 3, 4].forEach((c) => (r.getCell(c).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: INPUT_BG } }));
      for (let c = 2; c <= 12; c++) r.getCell(c).numFmt = '#,##0.00';
      r.getCell(11).font = { name: 'Tahoma', size: 9.5, bold: true, color: { argb: 'FFC2410C' } };
    });
    const tot = ws.getRow(10);
    tot.values = [
      'รวมทั้งหมด',
      { formula: 'SUM(B5:B9)' },
      { formula: 'SUM(C5:C9)' },
      '',
      '',
      { formula: 'SUM(F5:F9)' },
      { formula: 'SUM(G5:G9)' },
      '',
      { formula: 'SUM(I5:I9)' },
      { formula: 'SUM(J5:J9)' },
      { formula: 'SUM(K5:K9)' },
      { formula: 'SUM(L5:L9)' },
    ];
    styleTotalRow(tot);
    [2, 3, 6, 7, 9, 10, 11, 12].forEach((c) => (tot.getCell(c).numFmt = '#,##0.00'));
    ws.columns = Array.from({ length: 12 }, (_, idx) => ({ width: idx === 0 ? 22 : 15 }));
  } else if (slug === 'pnd1-summary-register') {
    const ws = wb.addWorksheet('สรุป 12 เดือน (ภ.ง.ด.1 ก)');
    styleBanner(
      ws,
      'A1:H1',
      'ทะเบียนสรุปยอดนำส่ง ภ.ง.ด.1 และประกันสังคม สปส.1-10 ประจำปี 2569',
      'A2:H2',
      'ใช้กระทบยอดรายเดือนทั้ง 12 เดือนก่อนยื่นแบบสรุปรายปี ภ.ง.ด.1 ก'
    );
    const hdr = ws.getRow(4);
    hdr.values = ['เดือนภาษี', 'จำนวนพนักงาน', 'รวมเงินได้ 40(1)', 'ภาษี ภ.ง.ด.1 นำส่ง', 'ปกส. ลูกจ้าง (5%)', 'ปกส. นายจ้าง (5%)', 'รวมส่ง สปส.', 'เลขที่ใบเสร็จ / สถานะ'];
    styleTableHeader(hdr);
    const months = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
    months.forEach((m, i) => {
      const rn = 5 + i;
      const r = ws.getRow(rn);
      const isFilled = i < 3;
      r.values = [
        m,
        isFilled ? 8 : 0,
        isFilled ? 401400 : 0,
        isFilled ? 14850 : 0,
        isFilled ? 6975 : 0,
        isFilled ? 6975 : 0,
        { formula: `E${rn}+F${rn}` },
        isFilled ? 'ยื่น e-Filing แล้ว' : 'รอยื่นแบบ',
      ];
      styleDataRow(r, i % 2 === 1);
      [2, 3, 4, 5, 6].forEach((c) => (r.getCell(c).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: INPUT_BG } }));
      [3, 4, 5, 6, 7].forEach((c) => (r.getCell(c).numFmt = '#,##0.00'));
    });
    const tot = ws.getRow(17);
    tot.values = [
      'รวมทั้งปี (เทียบ ภ.ง.ด.1 ก)',
      { formula: 'AVERAGE(B5:B7)' },
      { formula: 'SUM(C5:C16)' },
      { formula: 'SUM(D5:D16)' },
      { formula: 'SUM(E5:E16)' },
      { formula: 'SUM(F5:F16)' },
      { formula: 'SUM(G5:G16)' },
      'ครบ 12 เดือน',
    ];
    styleTotalRow(tot);
    [3, 4, 5, 6, 7].forEach((c) => (tot.getCell(c).numFmt = '#,##0.00'));
    ws.columns = [{ width: 18 }, { width: 14 }, { width: 18 }, { width: 18 }, { width: 16 }, { width: 16 }, { width: 16 }, { width: 22 }];

    const cal = wb.addWorksheet('ปฏิทินวันครบกำหนด');
    styleBanner(cal, 'A1:F1', 'ปฏิทินกำหนดเวลายื่นแบบภาษีและประกันสังคมสำหรับนายจ้าง', 'A2:F2', 'อัปเดตเกณฑ์ยื่นกระดาษและ e-Filing');
    const ch = cal.getRow(4);
    ch.values = ['แบบฟอร์ม', 'ชื่อเอกสาร', 'ความถี่', 'ยื่นกระดาษ', 'ยื่นออนไลน์', 'เบี้ยปรับ / เงินเพิ่ม'];
    styleTableHeader(ch, BRAND_EMERALD);
    COMPLIANCE_DEADLINES.forEach((d, i) => {
      const r = cal.getRow(5 + i);
      r.values = [d.form, d.name, d.frequency, d.paperDeadline, d.onlineDeadline, d.penalty];
      styleDataRow(r, i % 2 === 1);
      r.height = 30;
    });
    cal.columns = [{ width: 14 }, { width: 34 }, { width: 14 }, { width: 26 }, { width: 28 }, { width: 32 }];
  } else if (slug === 'tawi-50-certificate-form') {
    const ws = wb.addWorksheet('แบบฟอร์ม 50 ทวิ (พิมพ์ A4)');
    styleBanner(
      ws,
      'A1:E1',
      'หนังสือรับรองการหักภาษี ณ ที่จ่าย ตามมาตรา 50 ทวิ แห่งประมวลรัษฎากร',
      'A2:E2',
      'ฉบับที่ 1 (สำหรับผู้ถูกหักภาษี ณ ที่จ่าย ใช้แนบพร้อมแบบแสดงรายการภาษี)'
    );
    const info: Array<[string, string]> = [
      ['ชื่อผู้มีหน้าที่หักภาษี ณ ที่จ่าย (นายจ้าง)', 'บริษัท ตัวอย่างธุรกิจไทย จำกัด'],
      ['เลขประจำตัวผู้เสียภาษีอากร (13 หลัก)', '0-1055-64001-23-4'],
      ['ที่อยู่นายจ้าง', '99 อาคารสำนักงาน ถนนสุขุมวิท แขวงคลองตัน เขตคลองเตย กรุงเทพฯ 10110'],
      ['ชื่อผู้ถูกหักภาษี ณ ที่จ่าย (พนักงาน)', 'นายสมชาย ใจดี (รหัส EMP-001)'],
      ['เลขประจำตัวประชาชนพนักงาน', '1-1002-00451-82-1'],
      ['แบบที่ยื่นนำส่ง', '☑ (1) ภ.ง.ด.1ก   ปีภาษี 2569'],
    ];
    info.forEach((inf, i) => {
      const r = ws.getRow(4 + i);
      ws.mergeCells(`A${4 + i}:B${4 + i}`);
      ws.mergeCells(`C${4 + i}:E${4 + i}`);
      r.getCell(1).value = inf[0];
      r.getCell(3).value = inf[1];
      styleDataRow(r, i % 2 === 1);
      r.getCell(1).font = { name: 'Tahoma', size: 10, bold: true };
      r.getCell(3).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: INPUT_BG } };
    });

    const th = ws.getRow(11);
    th.values = ['ข้อ', 'ประเภทเงินได้พึงประเมินที่จ่าย', 'วัน เดือน ปี ที่จ่าย', 'จำนวนเงินที่จ่าย (บาท)', 'ภาษีที่หักและนำส่งไว้ (บาท)'];
    styleTableHeader(th);
    const lines: Array<[number, string, string, number, number]> = [
      [1, 'เงินเดือน ค่าจ้าง เบี้ยเลี้ยง โบนัส ฯลฯ ตามมาตรา 40(1)', 'ปีภาษี 2569', 420000, 4975],
      [2, 'ค่าธรรมเนียม ค่านายหน้า ฯลฯ ตามมาตรา 40(2)', '-', 0, 0],
      [3, 'เงินที่นายจ้างจ่ายให้ครั้งเดียวเพราะเหตุออกจากงาน (ถ้ามี)', '-', 0, 0],
    ];
    lines.forEach((l, i) => {
      const r = ws.getRow(12 + i);
      r.values = l;
      styleDataRow(r, i % 2 === 1);
      r.getCell(4).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: INPUT_BG } };
      r.getCell(5).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: INPUT_BG } };
      r.getCell(4).numFmt = '#,##0.00';
      r.getCell(5).numFmt = '#,##0.00';
    });
    const tot = ws.getRow(15);
    tot.values = ['', 'รวมเงินที่จ่ายและภาษีที่หักนำส่ง', '', { formula: 'SUM(D12:D14)' }, { formula: 'SUM(E12:E14)' }];
    styleTotalRow(tot);
    tot.getCell(4).numFmt = '#,##0.00';
    tot.getCell(5).numFmt = '#,##0.00';

    const txtRow = ws.getRow(16);
    ws.mergeCells('A16:B16');
    ws.mergeCells('C16:E16');
    txtRow.getCell(1).value = 'รวมเงินภาษีที่หักนำส่ง (ตัวอักษร)';
    txtRow.getCell(3).value = { formula: 'BAHTTEXT(E15)' };
    styleDataRow(txtRow, false);
    txtRow.getCell(3).font = { name: 'Tahoma', size: 10, bold: true, color: { argb: BRAND_ORANGE } };

    const ssoRow = ws.getRow(18);
    ws.mergeCells('A18:B18');
    ssoRow.getCell(1).value = 'เงินที่จ่ายเข้า กองทุนประกันสังคม (บาท)';
    ssoRow.getCell(3).value = 10500;
    ssoRow.getCell(4).value = 'กองทุนสำรองเลี้ยงชีพ (PVD)';
    ssoRow.getCell(5).value = 12600;
    styleDataRow(ssoRow, true);
    ssoRow.getCell(3).numFmt = '#,##0.00';
    ssoRow.getCell(5).numFmt = '#,##0.00';

    ws.columns = [{ width: 8 }, { width: 42 }, { width: 16 }, { width: 22 }, { width: 22 }];
  } else if (slug === 'tax-allowance-ly01-form') {
    const ws = wb.addWorksheet('แบบฟอร์ม ล.ย.01');
    styleBanner(
      ws,
      'A1:E1',
      'แบบแจ้งรายการเพื่อการหักลดหย่อนภาษีเงินได้ (ล.ย.01) — อัตโนมัติ',
      'A2:E2',
      'ให้พนักงานกรอกยอดในช่องสีครีมอ่อน ระบบจะจำกัดเพดานตามกฎหมายให้อัตโนมัติ'
    );
    const hdr = ws.getRow(4);
    hdr.values = ['หมวด', 'รายการค่าลดหย่อน', 'ยอดที่แจ้ง (บ./ปี)', 'เพดานสูงสุด (บ.)', 'ยอดใช้สิทธิได้จริง (สูตร)'];
    styleTableHeader(hdr);
    const items: Array<[string, string, number, number]> = [
      ['ส่วนตัว', 'ค่าลดหย่อนส่วนตัวผู้มีเงินได้', 60000, 60000],
      ['ครอบครัว', 'คู่สมรสจดทะเบียน (ไม่มีเงินได้)', 0, 60000],
      ['ครอบครัว', 'บุตรชอบด้วยกฎหมาย (30,000 บ./คน หรือ 60,000 บ.)', 30000, 180000],
      ['ครอบครัว', 'อุปการะบิดามารดา (30,000 บ./คน สูงสุด 4 คน)', 30000, 120000],
      ['ประกัน', 'เบี้ยประกันชีวิตทั่วไป (กรมธรรม์ 10 ปี+)', 45000, 100000],
      ['ประกัน', 'เบี้ยประกันสุขภาพตนเอง (ไม่เกิน 25,000)', 22000, 25000],
      ['ประกัน', 'เบี้ยประกันสุขภาพบิดามารดา (ไม่เกิน 15,000)', 0, 15000],
      ['อสังหาฯ', 'ดอกเบี้ยเงินกู้ยืมซื้อที่อยู่อาศัย', 68000, 100000],
      ['การออม', 'เงินสมทบประกันสังคมทั้งปี (ม.33)', 10500, 10500],
      ['การออม', 'กองทุนสำรองเลี้ยงชีพ (PVD) / RMF / Thai ESG', 25000, 500000],
    ];
    items.forEach((it, i) => {
      const rn = 5 + i;
      const r = ws.getRow(rn);
      r.values = [it[0], it[1], it[2], it[3], { formula: `MIN(C${rn},D${rn})` }];
      styleDataRow(r, i % 2 === 1);
      r.getCell(3).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: INPUT_BG } };
      [3, 4, 5].forEach((c) => (r.getCell(c).numFmt = '#,##0.00'));
    });
    const tot = ws.getRow(15);
    tot.values = ['', 'รวมค่าลดหย่อนทั้งสิ้น (ส่งต่อให้ฝ่าย HR)', { formula: 'SUM(C5:C14)' }, '', { formula: 'SUM(E5:E14)' }];
    styleTotalRow(tot);
    tot.getCell(3).numFmt = '#,##0.00';
    tot.getCell(5).numFmt = '#,##0.00';
    ws.columns = [{ width: 14 }, { width: 42 }, { width: 18 }, { width: 18 }, { width: 22 }];

    const ref = wb.addWorksheet('ตารางเงื่อนไขลดหย่อน');
    styleBanner(ref, 'A1:D1', 'สรุปเงื่อนไขค่าลดหย่อนภาษีบุคคลธรรมดา', 'A2:D2', 'อ้างอิงประมวลรัษฎากร');
    const rh = ref.getRow(4);
    rh.values = ['หมวด', 'รายการ', 'สิทธิสูงสุด', 'เงื่อนไขสำคัญ'];
    styleTableHeader(rh, BRAND_EMERALD);
    ALLOWANCE_TABLE.forEach((a, i) => {
      const r = ref.getRow(5 + i);
      r.values = [a.group, a.name, a.limit, a.condition];
      styleDataRow(r, i % 2 === 1);
      r.height = 28;
    });
    ref.columns = [{ width: 20 }, { width: 34 }, { width: 28 }, { width: 42 }];
  } else if (slug === 'labor-law-sec76-checker') {
    const ws = wb.addWorksheet('ตรวจเช็กเพดาน ม.76');
    styleBanner(
      ws,
      'A1:K1',
      'ตารางตรวจเช็กเพดานการหักค่าจ้างตาม พ.ร.บ. คุ้มครองแรงงาน พ.ศ. 2541 มาตรา 76',
      'A2:K2',
      'ภาษีและประกันสังคมไม่ติดเพดาน 20% | ส่วนรายการ ม.76(2)–(5) แต่ละรายการ ≤ 10% และรวม ≤ 20% เว้นแต่ยินยอมเป็นหนังสือ'
    );
    const hdr = ws.getRow(4);
    hdr.values = [
      'ชื่อพนักงาน',
      'ค่าจ้างรวม',
      'ภาษี ภ.ง.ด.1 [ม.76(1)]',
      'ประกันสังคม [ม.76(1)]',
      'สหภาพฯ (2)',
      'หนี้สหกรณ์ (3)',
      'ประกันงาน/เสียหาย (4)',
      'PVD (5)',
      'รวม ม.76 (2)–(5)',
      'สัดส่วน (%)',
      'ผลการตรวจสอบ ม.76',
    ];
    styleTableHeader(hdr);
    const rows: Array<[string, number, number, number, number, number, number, number]> = [
      ['ปรีชา มั่นคง', 25000, 0, 875, 0, 2000, 0, 750],
      ['สุดาพร แสงทอง', 22000, 0, 875, 0, 3000, 1500, 1100],
      ['มานะ พากเพียร', 40000, 850, 875, 200, 3500, 0, 2000],
      ['วรรณิศา ดีงาม', 30000, 150, 875, 0, 4500, 0, 900],
    ];
    rows.forEach((d, i) => {
      const rn = 5 + i;
      const r = ws.getRow(rn);
      r.values = [
        ...d,
        { formula: `SUM(E${rn}:H${rn})` },
        { formula: `IF(B${rn}>0,I${rn}/B${rn},0)` },
        { formula: `IF(J${rn}>0.2,"เกิน 20% (ต้องมีหนังสือยินยอม)",IF(MAX(E${rn}:H${rn})/B${rn}>0.1,"มีรายการเกิน 10% (ต้องยินยอม)","ผ่านเกณฑ์ ม.76"))` },
      ];
      styleDataRow(r, i % 2 === 1);
      for (let c = 2; c <= 8; c++) {
        r.getCell(c).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: INPUT_BG } };
        r.getCell(c).numFmt = '#,##0.00';
      }
      r.getCell(9).numFmt = '#,##0.00';
      r.getCell(10).numFmt = '0.0%';
    });
    ws.columns = [
      { width: 20 },
      { width: 13 },
      { width: 14 },
      { width: 14 },
      { width: 12 },
      { width: 13 },
      { width: 15 },
      { width: 12 },
      { width: 14 },
      { width: 12 },
      { width: 28 },
    ];
  } else if (slug === 'severance-pay-tax-exempt') {
    const ws = wb.addWorksheet('คำนวณค่าชดเชย & ภาษี');
    styleBanner(
      ws,
      'A1:H1',
      'คำนวณค่าชดเชยเลิกจ้าง (ม.118) & ยกเว้นภาษี 400 วัน / 600,000 บาท (กฎกระทรวง 394)',
      'A2:H2',
      'เฉพาะกรณีถูกเลิกจ้างโดยไม่มีความผิดตาม ม.119 · ปรับแก้เงินเดือนและอายุงานในช่องสีครีมอ่อน'
    );
    const hdr = ws.getRow(4);
    hdr.values = ['ชื่อพนักงาน', 'เงินเดือนสุดท้าย', 'อายุงาน (ปี)', 'สิทธิชดเชย (วัน)', 'ค่าชดเชยที่ได้รับ', 'เพดาน 400 วัน', 'ยกเว้นภาษี (สูงสุด 6 แสน)', 'ส่วนที่ต้องเสียภาษี'];
    styleTableHeader(hdr);
    const cases: Array<[string, number, number]> = [
      ['สมศักดิ์ เก่งกล้า', 40000, 8.5],
      ['วรรณา ทองแท้', 60000, 21.2],
      ['จิรายุ บุญมี', 28000, 2.4],
      ['นภัสสร เจริญ', 50000, 12.0],
    ];
    cases.forEach((c, i) => {
      const rn = 5 + i;
      const r = ws.getRow(rn);
      r.values = [
        c[0],
        c[1],
        c[2],
        { formula: `IF(C${rn}>=20,400,IF(C${rn}>=10,300,IF(C${rn}>=6,240,IF(C${rn}>=3,180,IF(C${rn}>=1,90,IF(C${rn}>=0.33,30,0))))))` },
        { formula: `ROUND((B${rn}/30)*D${rn},2)` },
        { formula: `ROUND((B${rn}/30)*400,2)` },
        { formula: `MIN(E${rn},F${rn},600000)` },
        { formula: `MAX(0,E${rn}-G${rn})` },
      ];
      styleDataRow(r, i % 2 === 1);
      [2, 3].forEach((col) => (r.getCell(col).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: INPUT_BG } }));
      [2, 5, 6, 7, 8].forEach((col) => (r.getCell(col).numFmt = '#,##0.00'));
      r.getCell(3).numFmt = '0.0';
      r.getCell(4).numFmt = '#,##0';
    });
    ws.columns = [{ width: 22 }, { width: 16 }, { width: 13 }, { width: 14 }, { width: 18 }, { width: 16 }, { width: 22 }, { width: 18 }];

    const tSheet = wb.addWorksheet('ตารางอายุงาน 6 ระดับ');
    styleBanner(tSheet, 'A1:C1', 'อัตราค่าชดเชยเลิกจ้างตาม พ.ร.บ. คุ้มครองแรงงาน มาตรา 118', 'A2:C2', 'อัปเดตตามกฎหมายฉบับที่ 7 (พ.ศ. 2562)');
    const th = tSheet.getRow(4);
    th.values = ['ระยะเวลาการทำงานต่อเนื่อง', 'ค่าชดเชย (วันค่าจ้างสุดท้าย)', 'สิทธิยกเว้นภาษี (กฎกระทรวง 394)'];
    styleTableHeader(th, BRAND_EMERALD);
    SEVERANCE_TIERS.forEach((st, i) => {
      const r = tSheet.getRow(5 + i);
      r.values = [st.tenure, st.days, st.taxExemptNote];
      styleDataRow(r, i % 2 === 1);
    });
    tSheet.columns = [{ width: 32 }, { width: 24 }, { width: 42 }];
  } else if (slug === 'employer-paid-tax-grossup') {
    const ws = wb.addWorksheet('คำนวณ Gross-Up ภาษี');
    styleBanner(
      ws,
      'A1:H1',
      'ไฟล์คำนวณกรณีนายจ้างออกภาษีให้ (Net Salary · ออกให้ครั้งเดียว vs ตลอดไป)',
      'A2:H2',
      'อ้างอิงคำสั่งกรมสรรพากร ป.96/2543 | ภาษีที่นายจ้างออกให้ถือเป็นเงินได้พึงประเมิน ม.40(1)'
    );
    const hdr = ws.getRow(4);
    hdr.values = ['ชื่อพนักงาน', 'เงินเดือนตกลง (Net/ด.)', 'ลดหย่อนรวม/ปี', 'ภาษีฐานแรก/ปี', 'อัตราภาษีขอบบน', 'ภาษีออกให้ตลอดไป/ปี', 'ภาษีออกให้/เดือน', 'Gross ยื่น ภ.ง.ด.1/เดือน'];
    styleTableHeader(hdr);
    const execs: Array<[string, number, number, number]> = [
      ['ผู้บริหาร A', 80000, 130500, 0.2],
      ['ผู้เชี่ยวชาญ B', 120000, 170500, 0.25],
      ['ที่ปรึกษาประจำ C', 50000, 70500, 0.1],
    ];
    execs.forEach((ex, i) => {
      const rn = 5 + i;
      const r = ws.getRow(rn);
      const netBaseExpr = `MAX(0,(B${rn}*12)-100000-C${rn})`;
      r.values = [
        ex[0],
        ex[1],
        ex[2],
        { formula: buildProgressiveTaxFormula(netBaseExpr) },
        ex[3],
        { formula: `ROUND(D${rn}/(1-E${rn}),2)` },
        { formula: `ROUND(F${rn}/12,2)` },
        { formula: `ROUND(B${rn}+G${rn},2)` },
      ];
      styleDataRow(r, i % 2 === 1);
      [2, 3, 5].forEach((c) => (r.getCell(c).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: INPUT_BG } }));
      [2, 3, 4, 6, 7, 8].forEach((c) => (r.getCell(c).numFmt = '#,##0.00'));
      r.getCell(5).numFmt = '0%';
      r.getCell(8).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: BRAND_EMERALD_LIGHT } };
    });
    ws.columns = [{ width: 22 }, { width: 18 }, { width: 15 }, { width: 16 }, { width: 14 }, { width: 18 }, { width: 16 }, { width: 20 }];
  }

  // Always attach the Thai Tax Bracket & Labor Law Sec. 76 reference sheet
  appendTaxBracketReferenceSheet(wb);

  const arr = await wb.xlsx.writeBuffer();
  return {
    buffer: Buffer.from(arr),
    filename: meta.filename,
  };
}
