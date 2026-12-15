import ExcelJS from 'exceljs';
import {
  addGuideSheet,
  buildDashboardSheet,
  buildStructuredSheet,
  ColumnSpec,
  createBaseWorkbook,
  finalizeWorkbook,
  fx,
  ThemePalette,
  THEMES,
} from './libraryExcelHelpers.ts';
import { GeneratedTemplateResult, XLSX_MIME } from './libraryHrAndEmpBuilders.ts';

interface QuickWorkbookSpec {
  filename: string;
  title: string;
  category: string;
  description: string;
  theme: ThemePalette;
  sheetName: string;
  subtitle: string;
  metaPairs?: Array<[string, string | number]>;
  columns: ColumnSpec[];
  rows: Array<Array<ExcelJS.CellValue>>;
  totalLabel?: string;
  extraSheet?: {
    sheetName: string;
    bannerTitle: string;
    bannerSubtitle: string;
    columns: ColumnSpec[];
    rows: Array<Array<ExcelJS.CellValue>>;
    totalLabel?: string;
  };
  dashboardCards?: (q: string, f: number, l: number) => Array<{
    label: string;
    value: ExcelJS.CellValue;
    numFmt?: string;
    sub: string;
    accent?: string;
  }>;
  dashboardSummary?: (q: string, f: number, l: number) => {
    title: string;
    headers: string[];
    rows: Array<Array<ExcelJS.CellValue>>;
    aligns?: Array<'left' | 'center' | 'right'>;
    numFmts?: Array<string | undefined>;
    totalRow?: Array<ExcelJS.CellValue>;
  };
  formulasUsed: Array<[string, string]>;
}

async function renderSpec(spec: QuickWorkbookSpec): Promise<GeneratedTemplateResult> {
  const wb = createBaseWorkbook(spec.title, spec.category);
  const main = buildStructuredSheet(
    wb,
    {
      sheetName: spec.sheetName,
      bannerTitle: spec.title,
      bannerSubtitle: spec.subtitle,
      metaPairs: spec.metaPairs,
      columns: spec.columns,
      rows: spec.rows,
      totalLabel: spec.totalLabel || 'รวม / สรุป',
    },
    spec.theme
  );

  const q = `'${main.ws.name}'`;
  const f = main.firstDataRow;
  const l = main.lastDataRow;

  const sheetOverview: Array<[string, string]> = [];
  if (spec.dashboardCards && spec.dashboardSummary) {
    const sum = spec.dashboardSummary(q, f, l);
    buildDashboardSheet(
      wb,
      {
        title: `DASHBOARD — ${spec.title}`,
        subtitle: `สรุปผลอัตโนมัติเชื่อมสูตรจากชีต "${main.ws.name}" | กดแล้วจบ (Kodraewjob)`,
        cards: spec.dashboardCards(q, f, l),
        summarySectionTitle: sum.title,
        summaryHeaders: sum.headers,
        summaryRows: sum.rows,
        summaryAligns: sum.aligns,
        summaryNumFmts: sum.numFmts,
        summaryTotalRow: sum.totalRow,
      },
      spec.theme
    );
    wb.worksheets[wb.worksheets.length - 1].orderNo = 0;
    sheetOverview.push(['Dashboard สรุปผล', 'สรุปตัวชี้วัดหลักและตารางเปรียบเทียบอัตโนมัติ']);
  }

  sheetOverview.push([main.ws.name, spec.subtitle]);

  if (spec.extraSheet) {
    const ex = buildStructuredSheet(wb, spec.extraSheet, spec.theme);
    sheetOverview.push([ex.ws.name, spec.extraSheet.bannerSubtitle]);
  }

  addGuideSheet(
    wb,
    {
      title: spec.title,
      category: spec.category,
      description: spec.description,
      sheetOverview,
      formulasUsed: spec.formulasUsed,
    },
    spec.theme
  );

  return { filename: spec.filename, mimeType: XLSX_MIME, buffer: await finalizeWorkbook(wb) };
}

export async function buildLifestyleTemplate(id: string): Promise<GeneratedTemplateResult | null> {
  // ==================== TRAVEL (trv-1..5) ====================
  if (id === 'trv-1') {
    return renderSpec({
      filename: 'Travel_Budget_Planner.xlsx',
      title: 'วางแผนงบประมาณทริปท่องเที่ยว (Travel Budget Planner)',
      category: 'การเดินทาง',
      description: 'คำนวณค่าตั๋วเครื่องบิน ที่พัก อาหาร และช้อปปิ้ง พร้อมแปลงสกุลเงินต่างประเทศ (เยน → บาท) อัตโนมัติ',
      theme: THEMES.travel,
      sheetName: 'งบประมาณทริป (JPY-THB)',
      subtitle: 'อัตราแลกเปลี่ยนอ้างอิง: 100 JPY = 23.00 THB (0.23 บาท/เยน) — ปรับจำนวนคนและยอดใช้จริงได้ทันที',
      columns: [
        { header: 'หมวดหมู่', width: 15, align: 'center', isInput: true },
        { header: 'รายการค่าใช้จ่าย', width: 28, isInput: true },
        { header: 'งบตั้งไว้ (JPY)', width: 14, align: 'right', numFmt: '#,##0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'เรท (บาท/JPY)', width: 13, align: 'right', numFmt: '0.000', isInput: true },
        { header: 'งบตั้งไว้ (บาท)', width: 14, align: 'right', numFmt: '#,##0', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'จ่ายจริง (บาท)', width: 14, align: 'right', numFmt: '#,##0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'คงเหลือ/(เกิน)', width: 14, align: 'right', numFmt: '#,##0;(#,##0);"-"', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'เฉลี่ย/คน (2 คน)', width: 14, align: 'right', numFmt: '#,##0', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
      ],
      rows: [
        ['ตั๋วเดินทาง', 'ตั๋วเครื่องบินไป-กลับ กทม.-โตเกียว', 140000, 0.23, fx('ROUND(C5*D5,0)'), 31200, fx('E5-F5'), fx('F5/2')],
        ['ที่พัก', 'โรงแรมชินจูกุ 5 คืน (รวมอาหารเช้า)', 125000, 0.23, fx('ROUND(C6*D6,0)'), 29500, fx('E6-F6'), fx('F6/2')],
        ['เดินทางในทริป', 'บัตร Suica / Shinkansen / รถไฟสนามบิน', 48000, 0.23, fx('ROUND(C7*D7,0)'), 10600, fx('E7-F7'), fx('F7/2')],
        ['อาหาร', 'ค่าอาหาร & คาเฟ่ 6 วัน', 72000, 0.23, fx('ROUND(C8*D8,0)'), 17800, fx('E8-F8'), fx('F8/2')],
        ['บัตรเข้าชม', 'DisneySea / teamLab / Shibuya Sky', 38000, 0.23, fx('ROUND(C9*D9,0)'), 8740, fx('E9-F9'), fx('F9/2')],
        ['ช้อปปิ้ง/ของฝาก', 'ของฝากและสินค้าปลอดภาษี', 65000, 0.23, fx('ROUND(C10*D10,0)'), 14200, fx('E10-F10'), fx('F10/2')],
        ['อื่นๆ', 'ประกันเดินทาง + eSIM อินเทอร์เน็ต', 10000, 0.23, fx('ROUND(C11*D11,0)'), 2150, fx('E11-F11'), fx('F11/2')],
      ],
      dashboardCards: (q, f, l) => [
        { label: 'งบประมาณรวม (บาท)', value: fx(`SUM(${q}!E${f}:E${l})`), numFmt: '#,##0" ฿"', sub: 'Planned Budget' },
        { label: 'ใช้จ่ายจริงรวม', value: fx(`SUM(${q}!F${f}:F${l})`), numFmt: '#,##0" ฿"', sub: 'Actual Spent', accent: 'FF0284C7' },
        { label: 'คงเหลืองบทริป', value: fx(`SUM(${q}!G${f}:G${l})`), numFmt: '#,##0" ฿"', sub: 'Under/(Over)', accent: 'FF059669' },
        { label: 'ค่าใช้จ่ายเฉลี่ย/คน', value: fx(`SUM(${q}!H${f}:H${l})`), numFmt: '#,##0" ฿"', sub: 'หาร 2 ท่าน', accent: 'FFB45309' },
      ],
      dashboardSummary: (q, f, l) => ({
        title: 'สัดส่วนค่าใช้จ่ายตามหมวด',
        headers: ['หมวดหมู่', 'งบ (บาท)', 'จ่ายจริง (บาท)', 'คงเหลือ', 'สัดส่วน (%)'],
        rows: ['ตั๋วเดินทาง', 'ที่พัก', 'เดินทางในทริป', 'อาหาร', 'บัตรเข้าชม', 'ช้อปปิ้ง/ของฝาก', 'อื่นๆ'].map((cat, i) => [
          cat,
          fx(`SUMIF(${q}!$A$${f}:$A$${l},A${10 + i},${q}!$E$${f}:$E$${l})`),
          fx(`SUMIF(${q}!$A$${f}:$A$${l},A${10 + i},${q}!$F$${f}:$F$${l})`),
          fx(`B${10 + i}-C${10 + i}`),
          fx(`IFERROR(C${10 + i}/SUM($C$10:$C$16),0)`),
        ]),
        aligns: ['left', 'right', 'right', 'right', 'right'],
        numFmts: [undefined, '#,##0', '#,##0', '#,##0', '0.0%'],
        totalRow: ['รวมทั้งทริป', fx('SUM(B10:B16)'), fx('SUM(C10:C16)'), fx('SUM(D10:D16)'), fx('SUM(E10:E16)')],
      }),
      formulasUsed: [['=ROUND(JPY*Rate,0)', 'แปลงสกุลเงินต่างประเทศเป็นเงินบาทอัตโนมัติ'], ['=E-F', 'คำนวณยอดคงเหลือ/เกินงบ']],
    });
  }

  if (id === 'trv-2') {
    return renderSpec({
      filename: 'Travel_Itinerary_Schedule.xlsx',
      title: 'ตารางแผนการเดินทางท่องเที่ยวแบบละเอียด (Travel Itinerary)',
      category: 'การเดินทาง',
      description: 'จัดตารางเที่ยว Day-by-Day ระบุเวลา สถานที่ การเดินทาง ค่าใช้จ่ายประมาณการ และสถานะการจอง',
      theme: THEMES.travel,
      sheetName: 'แผนเที่ยว Day-by-Day',
      subtitle: 'ทริปตัวอย่าง: โตเกียว-ฟูจิ 3 วัน | ปรับเพิ่มวันและใส่ลิงก์ Google Maps ได้ทันที',
      columns: [
        { header: 'วันที่ / Day', width: 12, align: 'center', isInput: true },
        { header: 'เวลา', width: 13, align: 'center', isInput: true },
        { header: 'สถานที่ / กิจกรรม', width: 28, isInput: true },
        { header: 'การเดินทาง', width: 16, align: 'center', isInput: true },
        { header: 'งบ/คน (บาท)', width: 13, align: 'right', numFmt: '#,##0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'สถานะจอง', width: 13, align: 'center', isInput: true },
        { header: 'หมายเหตุ / เลขบุ๊กกิ้ง', width: 24, isInput: true },
      ],
      rows: [
        ['Day 1', '08:00 - 10:00', 'ถึงสนามบินนาริตะ / นั่ง NEX เข้าชินจูกุ', 'รถไฟ NEX', 850, 'จองแล้ว', 'Ref: NEX-8821'],
        ['Day 1', '12:00 - 13:30', 'ฝากกระเป๋า & ราเมน Ichiran ชินจูกุ', 'เดินเท้า', 380, 'ไม่ต้องจอง', 'สาขา Shinjuku East'],
        ['Day 1', '15:00 - 18:30', 'ศาลเจ้าเมจิ & ช้อปปิ้งฮาราจูกุ/ชิบูย่า', 'JR Yamanote', 120, 'ไม่ต้องจอง', 'แวะ Shibuya Sky 17:30'],
        ['Day 2', '07:30 - 10:00', 'เดินทางสู่ทะเลสาบคาวากุจิโกะ (ฟูจิ)', 'Fuji Excursion', 980, 'จองแล้ว', 'จองที่นั่งฝั่งขวา'],
        ['Day 2', '10:30 - 16:00', 'เจดีย์แดง Chureito + กระเช้า Kachikachi', 'รถบัสท้องถิ่น', 650, 'ไม่ต้องจอง', 'เช็กพยากรณ์อากาศล่วงหน้า'],
        ['Day 3', '09:00 - 12:30', 'วัดเซนโซจิ (อาซากุสะ) & ตลาดซึกิจิ', 'รถไฟใต้ดิน', 540, 'ไม่ต้องจอง', 'ชิมสตรอว์เบอร์รี/ซูชิ'],
        ['Day 3', '14:00 - 18:00', 'Tokyo DisneySea / Odaiba teamLab', 'Yurikamome', 2100, 'จองแล้ว', 'QR Code อยู่ในอีเมล'],
      ],
      dashboardCards: (q, f, l) => [
        { label: 'จำนวนกิจกรรมทั้งหมด', value: fx(`COUNTA(${q}!C${f}:C${l})`), numFmt: '0" รายการ"', sub: 'Planned Stops' },
        { label: 'จองแล้วเรียบร้อย', value: fx(`COUNTIF(${q}!F${f}:F${l},"จองแล้ว")`), numFmt: '0" รายการ"', sub: 'Confirmed', accent: 'FF059669' },
        { label: 'งบกิจกรรมรวม/คน', value: fx(`SUM(${q}!E${f}:E${l})`), numFmt: '#,##0" ฿"', sub: 'Est. Cost/Pax', accent: 'FF0284C7' },
        { label: 'เฉลี่ยต่องาน', value: fx(`AVERAGE(${q}!E${f}:E${l})`), numFmt: '#,##0" ฿"', sub: 'Avg per Stop', accent: 'FFB45309' },
      ],
      dashboardSummary: (q, f, l) => ({
        title: 'สรุปจำนวนกิจกรรมและงบประมาณรายวัน',
        headers: ['วันเดินทาง', 'จำนวนจุดแวะ', 'งบรวม/คน (บาท)'],
        rows: ['Day 1', 'Day 2', 'Day 3'].map((d, i) => [d, fx(`COUNTIF(${q}!$A$${f}:$A$${l},A${10 + i})`), fx(`SUMIF(${q}!$A$${f}:$A$${l},A${10 + i},${q}!$E$${f}:$E$${l})`)]),
        aligns: ['center', 'center', 'right'],
        numFmts: [undefined, '0', '#,##0'],
        totalRow: ['รวมทั้งทริป', fx('SUM(B10:B12)'), fx('SUM(C10:C12)')],
      }),
      formulasUsed: [['=SUMIF', 'สรุปงบประมาณแยกตามแต่ละวันเดินทาง'], ['=COUNTIF', 'นับรายการที่จองเรียบร้อยแล้ว']],
    });
  }

  if (id === 'trv-3') {
    return renderSpec({
      filename: 'Travel_Expense_Claim.xlsx',
      title: 'แบบฟอร์มเบิกจ่ายค่าเดินทางธุรกิจ (Business Travel Expense Claim)',
      category: 'การเดินทาง',
      description: 'ใบขอเบิกเบี้ยเลี้ยง ค่าที่พัก ค่าน้ำมัน และค่าทางด่วน พร้อมหักเงินทดรองจ่ายคำนวณยอดคืน/รับเพิ่ม',
      theme: THEMES.travel,
      sheetName: 'ใบเบิกค่าเดินทาง',
      subtitle: 'กรอกรายการเบิกพร้อมแนบใบเสร็จ — เงินทดรองจ่าย (Advance) = 10,000 บาท',
      metaPairs: [['ผู้ขอเบิก:', 'นายสมชาย ใจดี (EMP-001)'], ['แผนก:', 'ฝ่ายขายองค์กร'], ['วัตถุประสงค์:', 'พบลูกค้า จ.เชียงใหม่ (3 วัน 2 คืน)'], ['เงินทดรองจ่าย (บาท):', 10000]],
      columns: [
        { header: 'วันที่', width: 12, align: 'center', isInput: true },
        { header: 'หมวดเบิก', width: 15, align: 'center', isInput: true },
        { header: 'รายละเอียดค่าใช้จ่าย', width: 30, isInput: true },
        { header: 'เลขที่ใบเสร็จ', width: 14, align: 'center', isInput: true },
        { header: 'จำนวน', width: 9, align: 'center', numFmt: '0', isInput: true },
        { header: 'ราคา/หน่วย', width: 13, align: 'right', numFmt: '#,##0.00', isInput: true },
        { header: 'รวมเงิน (บาท)', width: 15, align: 'right', numFmt: '#,##0.00', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
      ],
      rows: [
        ['2026-12-03', 'ตั๋วเดินทาง', 'ตั๋วเครื่องบินไป-กลับ ดอนเมือง-เชียงใหม่', 'INV-AA921', 1, 3450, fx('E8*F8')],
        ['2026-12-03', 'ค่าที่พัก', 'โรงแรมมาตรฐาน (2 คืน)', 'RC-HT440', 2, 1650, fx('E9*F9')],
        ['2026-12-03', 'ค่าเบี้ยเลี้ยง', 'เบี้ยเลี้ยงต่างจังหวัด (ตามระเบียบ)', 'PER-DIEM', 3, 600, fx('E10*F10')],
        ['2026-12-04', 'ค่าเดินทาง', 'รถเช่า/แท็กซี่เดินทางพบลูกค้า 3 แห่ง', 'RC-GR881', 1, 1420, fx('E11*F11')],
        ['2026-12-04', 'ค่ารับรอง', 'เลี้ยงรับรองอาหารกลางวันลูกค้า', 'TAX-7721', 1, 1890, fx('E12*F12')],
      ],
      dashboardCards: (q, f, l) => [
        { label: 'ยอดเบิกจ่ายจริงรวม', value: fx(`SUM(${q}!G${f}:G${l})`), numFmt: '#,##0.00" ฿"', sub: 'Total Claim' },
        { label: 'หัก เงินทดรองจ่าย', value: 10000, numFmt: '#,##0.00" ฿"', sub: 'Cash Advance', accent: 'FF64748B' },
        { label: 'เบิกเพิ่ม / (คืนบริษัท)', value: fx(`SUM(${q}!G${f}:G${l})-10000`), numFmt: '#,##0.00" ฿"', sub: 'Net Reimbursement', accent: 'FF059669' },
        { label: 'จำนวนใบเสร็จแนบ', value: fx(`COUNTA(${q}!D${f}:D${l})`), numFmt: '0" ใบ"', sub: 'Receipts Count', accent: 'FF0284C7' },
      ],
      dashboardSummary: (q, f, l) => ({
        title: 'สรุปยอดเบิกตามหมวดหมู่',
        headers: ['หมวดเบิก', 'จำนวนรายการ', 'ยอดรวม (บาท)', 'สัดส่วน (%)'],
        rows: ['ตั๋วเดินทาง', 'ค่าที่พัก', 'ค่าเบี้ยเลี้ยง', 'ค่าเดินทาง', 'ค่ารับรอง'].map((c, i) => [
          c, fx(`COUNTIF(${q}!$B$${f}:$B$${l},A${10 + i})`), fx(`SUMIF(${q}!$B$${f}:$B$${l},A${10 + i},${q}!$G$${f}:$G$${l})`), fx(`IFERROR(C${10 + i}/SUM($C$10:$C$14),0)`),
        ]),
        aligns: ['left', 'center', 'right', 'right'],
        numFmts: [undefined, '0', '#,##0.00', '0.0%'],
        totalRow: ['รวมขอเบิกทั้งสิ้น', fx('SUM(B10:B14)'), fx('SUM(C10:C14)'), fx('SUM(D10:D14)')],
      }),
      formulasUsed: [['=จำนวน*ราคา/หน่วย', 'คำนวณยอดเบิกแต่ละรายการ'], ['=ยอดรวม-เงินทดรอง', 'คำนวณยอดรับเพิ่มหรือส่งคืนบริษัท']],
    });
  }

  if (id === 'trv-4') {
    return renderSpec({
      filename: 'Mileage_Fuel_Log.xlsx',
      title: 'บันทึกการใช้รถยนต์และค่าน้ำมัน (Vehicle Mileage & Fuel Log)',
      category: 'การเดินทาง',
      description: 'จดเลขไมล์เริ่มต้น-สิ้นสุด ปริมาณน้ำมันที่เติม คำนวณอัตราสิ้นเปลือง (กม./ลิตร) และต้นทุน (บาท/กม.)',
      theme: THEMES.travel,
      sheetName: 'บันทึกไมล์และน้ำมัน',
      subtitle: 'ทะเบียนรถ: กท-4589 (Toyota Hilux Revo) — คำนวณ กม./ลิตร และ บาท/กม. อัตโนมัติ',
      columns: [
        { header: 'วันที่', width: 12, align: 'center', isInput: true },
        { header: 'เส้นทาง / ภารกิจ', width: 24, isInput: true },
        { header: 'ไมล์เริ่มต้น', width: 12, align: 'right', numFmt: '#,##0', isInput: true },
        { header: 'ไมล์สิ้นสุด', width: 12, align: 'right', numFmt: '#,##0', isInput: true },
        { header: 'ระยะทาง (กม.)', width: 13, align: 'right', numFmt: '#,##0', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'เติมน้ำมัน (ลิตร)', width: 14, align: 'right', numFmt: '0.00', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'ค่าน้ำมัน (บาท)', width: 14, align: 'right', numFmt: '#,##0.00', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'กม./ลิตร', width: 11, align: 'right', numFmt: '0.00', isFormula: true, totalFormula: (_c, f, l) => fx(`IFERROR(SUM(E${f}:E${l})/SUM(F${f}:F${l}),0)`) },
        { header: 'บาท/กม.', width: 11, align: 'right', numFmt: '0.00', isFormula: true, totalFormula: (_c, f, l) => fx(`IFERROR(SUM(G${f}:G${l})/SUM(E${f}:E${l}),0)`) },
      ],
      rows: [
        ['2026-12-01', 'กทม. - ชลบุรี (ส่งสินค้า)', 42100, 42560, fx('D5-C5'), 36.2, 1194.6, fx('IFERROR(E5/F5,0)'), fx('IFERROR(G5/E5,0)')],
        ['2026-12-04', 'กทม. - อยุธยา (พบลูกค้า)', 42560, 42910, fx('D6-C6'), 26.8, 884.4, fx('IFERROR(E6/F6,0)'), fx('IFERROR(G6/E6,0)')],
        ['2026-12-08', 'กทม. - นครปฐม - ราชบุรี', 42910, 43390, fx('D7-C7'), 38.5, 1270.5, fx('IFERROR(E7/F7,0)'), fx('IFERROR(G7/E7,0)')],
        ['2026-12-12', 'วิ่งงานในเขตกรุงเทพฯ/ปริมณฑล', 43390, 43720, fx('D8-C8'), 29.4, 970.2, fx('IFERROR(E8/F8,0)'), fx('IFERROR(G8/E8,0)')],
        ['2026-12-16', 'กทม. - ระยอง (ตรวจไซต์)', 43720, 44240, fx('D9-C9'), 39.8, 1313.4, fx('IFERROR(E9/F9,0)'), fx('IFERROR(G9/E9,0)')],
      ],
      formulasUsed: [['=D-C', 'ระยะทางที่ใช้จริง (กม.)'], ['=E/F', 'อัตราสิ้นเปลืองเฉลี่ย (กม./ลิตร)'], ['=G/E', 'ต้นทุนค่าน้ำมันต่อกิโลเมตร (บาท/กม.)']],
    });
  }

  if (id === 'trv-5') {
    return renderSpec({
      filename: 'Travel_Packing_Checklist.xlsx',
      title: 'เช็กลิสต์จัดกระเป๋าเดินทาง (Travel Packing Checklist)',
      category: 'การเดินทาง',
      description: 'รายการเสื้อผ้า เอกสาร อุปกรณ์ไอที และยาประจำตัว พร้อมคำนวณน้ำหนักกระเป๋าและ % ความพร้อม',
      theme: THEMES.travel,
      sheetName: 'เช็กลิสต์จัดกระเป๋า',
      subtitle: 'เปลี่ยนสถานะเป็น "จัดแล้ว" เพื่ออัปเดตความคืบหน้าและน้ำหนักกระเป๋าอัตโนมัติ (โควตา 23 กก.)',
      columns: [
        { header: 'หมวดหมู่', width: 15, align: 'center' },
        { header: 'รายการสิ่งของ', width: 30, isInput: true },
        { header: 'จำนวน', width: 10, align: 'center', numFmt: '0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'น้ำหนักรวม (กก.)', width: 15, align: 'right', numFmt: '0.00', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'ความสำคัญ', width: 12, align: 'center' },
        { header: 'สถานะ', width: 13, align: 'center', isInput: true },
        { header: 'พร้อม (%)', width: 11, align: 'center', numFmt: '0%', isFormula: true, totalFormula: (c, f, l) => fx(`AVERAGE(${c}${f}:${c}${l})`) },
      ],
      rows: [
        ['เอกสารสำคัญ', 'พาสปอร์ต + สำเนา + ตั๋วเครื่องบิน + ประกัน', 1, 0.25, 'จำเป็นมาก', 'จัดแล้ว', fx('IF(F5="จัดแล้ว",1,0)')],
        ['เอกสารสำคัญ', 'บัตร Travel Card / เงินสดสกุลต่างประเทศ', 1, 0.15, 'จำเป็นมาก', 'จัดแล้ว', fx('IF(F6="จัดแล้ว",1,0)')],
        ['เสื้อผ้า', 'เสื้อผ้าใส่ประจำวัน + ชุดนอน (6 วัน)', 6, 4.80, 'จำเป็นมาก', 'จัดแล้ว', fx('IF(F7="จัดแล้ว",1,0)')],
        ['เสื้อผ้า', 'เสื้อกันหนาว / แจ็กเก็ต + รองเท้าเดินสบาย', 2, 2.60, 'จำเป็น', 'จัดแล้ว', fx('IF(F8="จัดแล้ว",1,0)')],
        ['อุปกรณ์ไอที', 'Power Bank (ถือขึ้นเครื่อง) + Universal Adapter', 2, 0.65, 'จำเป็นมาก', 'ยังไม่จัด', fx('IF(F9="จัดแล้ว",1,0)')],
        ['อุปกรณ์ไอที', 'สายชาร์จมือถือ / กล้องถ่ายรูป / หูฟัง', 3, 0.85, 'จำเป็น', 'ยังไม่จัด', fx('IF(F10="จัดแล้ว",1,0)')],
        ['ยา & ของใช้', 'ยาประจำตัว + พลาสเตอร์ + ยาแก้แพ้', 1, 0.40, 'จำเป็นมาก', 'จัดแล้ว', fx('IF(F11="จัดแล้ว",1,0)')],
        ['ยา & ของใช้', 'แปรงสีฟัน สกินแคร์ (ขนาด <=100ml)', 1, 0.90, 'จำเป็น', 'ยังไม่จัด', fx('IF(F12="จัดแล้ว",1,0)')],
      ],
      formulasUsed: [['=IF(F="จัดแล้ว",1,0)', 'คำนวณ % ความพร้อมของกระเป๋าเดินทาง'], ['=SUM(D5:D12)', 'เช็กน้ำหนักกระเป๋ารวม']],
    });
  }

  // ==================== EDUCATION (edu-1..5) ====================
  if (id === 'edu-1') {
    return renderSpec({
      filename: 'Student_Study_Schedule.xlsx',
      title: 'ตารางเรียนและแผนการอ่านหนังสือสอบ (Class Schedule & Study Plan)',
      category: 'การศึกษา',
      description: 'จัดตารางเรียนประจำสัปดาห์ วางแผนชั่วโมงอ่านหนังสือสอบ และติดตามกำหนดส่งงาน',
      theme: THEMES.education,
      sheetName: 'แผนอ่านหนังสือสอบ',
      subtitle: 'ติดตามชั่วโมงอ่านจริงเทียบเป้าหมาย และ % ความคืบหน้าแต่ละวิชา',
      columns: [
        { header: 'รหัสวิชา', width: 11, align: 'center', isInput: true },
        { header: 'ชื่อวิชา', width: 26, isInput: true },
        { header: 'วันสอบ', width: 12, align: 'center', isInput: true },
        { header: 'เป้า (ชม.)', width: 11, align: 'center', numFmt: '0.0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'อ่านแล้ว (ชม.)', width: 13, align: 'center', numFmt: '0.0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'เหลือ (ชม.)', width: 12, align: 'center', numFmt: '0.0', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: '% สำเร็จ', width: 12, align: 'right', numFmt: '0.0%', isFormula: true },
        { header: 'ความมั่นใจ', width: 14, align: 'center', isFormula: true },
      ],
      rows: [
        ['MAT101', 'คณิตศาสตร์ประยุกต์', '2026-12-18', 20, 16, fx('MAX(0,D5-E5)'), fx('IFERROR(E5/D5,0)'), fx('IF(G5>=0.8,"พร้อมสอบ","ต้องเร่งอ่าน")')],
        ['ENG102', 'ภาษาอังกฤษเพื่อการสื่อสาร', '2026-12-19', 15, 13.5, fx('MAX(0,D6-E6)'), fx('IFERROR(E6/D6,0)'), fx('IF(G6>=0.8,"พร้อมสอบ","ต้องเร่งอ่าน")')],
        ['ACC201', 'การบัญชีขั้นกลาง 1', '2026-12-21', 25, 18, fx('MAX(0,D7-E7)'), fx('IFERROR(E7/D7,0)'), fx('IF(G7>=0.8,"พร้อมสอบ","ต้องเร่งอ่าน")')],
        ['STA202', 'สถิติธุรกิจและการวิเคราะห์', '2026-12-22', 18, 15, fx('MAX(0,D8-E8)'), fx('IFERROR(E8/D8,0)'), fx('IF(G8>=0.8,"พร้อมสอบ","ต้องเร่งอ่าน")')],
        ['COM105', 'ระบบสารสนเทศเพื่อการจัดการ', '2026-12-24', 12, 12, fx('MAX(0,D9-E9)'), fx('IFERROR(E9/D9,0)'), fx('IF(G9>=0.8,"พร้อมสอบ","ต้องเร่งอ่าน")')],
      ],
      extraSheet: {
        sheetName: 'ตารางเรียนรายสัปดาห์',
        bannerTitle: 'ตารางเรียนประจำสัปดาห์ (Weekly Class Timetable)',
        bannerSubtitle: 'ปรับแก้ชื่อวิชาและห้องเรียนได้ตามภาคการศึกษา',
        columns: [
          { header: 'ช่วงเวลา', width: 14, align: 'center' },
          { header: 'จันทร์', width: 18, align: 'center', isInput: true },
          { header: 'อังคาร', width: 18, align: 'center', isInput: true },
          { header: 'พุธ', width: 18, align: 'center', isInput: true },
          { header: 'พฤหัสบดี', width: 18, align: 'center', isInput: true },
          { header: 'ศุกร์', width: 18, align: 'center', isInput: true },
        ],
        rows: [
          ['09:00-10:30', 'MAT101 (SC-201)', 'ACC201 (BA-305)', 'MAT101 (SC-201)', 'ACC201 (BA-305)', 'ทบทวนบทเรียน'],
          ['10:30-12:00', 'ENG102 (LA-102)', 'STA202 (SC-404)', 'ENG102 (LA-102)', 'STA202 (SC-404)', 'COM105 Lab'],
          ['13:00-14:30', 'COM105 (IT-101)', 'ทำแบบฝึกหัด', 'ประชุมกลุ่มงาน', 'อ่านหนังสือสอบ', 'กีฬา / ชมรม'],
        ],
      },
      formulasUsed: [['=IFERROR(E/D,0)', 'คำนวณ % ความคืบหน้าการอ่านหนังสือสอบ'], ['=MAX(0,D-E)', 'ชั่วโมงที่เหลือต้องอ่าน']],
    });
  }

  if (id === 'edu-2') {
    return renderSpec({
      filename: 'GPA_GPAX_Calculator.xlsx',
      title: 'คำนวณเกรดเฉลี่ยสะสม GPA / GPAX (GPA Calculator)',
      category: 'การศึกษา',
      description: 'แปลงเกรดตัวอักษร (A, B+, B, C+, C, D+, D, F) เป็นแต้มระดับคะแนนและคำนวณ GPA/GPAX อัตโนมัติ',
      theme: THEMES.education,
      sheetName: 'คำนวณ GPA รายเทอม',
      subtitle: 'พิมพ์เกรดตัวอักษรในช่องสีครีม (A, B+, B, C+, C, D+, D, F) ระบบคำนวณ GPA ด้วย SUMPRODUCT อัตโนมัติ',
      columns: [
        { header: 'รหัสวิชา', width: 12, align: 'center', isInput: true },
        { header: 'ชื่อรายวิชา', width: 30, isInput: true },
        { header: 'หน่วยกิต', width: 12, align: 'center', numFmt: '0.0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'เกรดที่ได้', width: 12, align: 'center', isInput: true },
        { header: 'ค่าเกรด (0-4)', width: 14, align: 'center', numFmt: '0.00', isFormula: true },
        { header: 'แต้มคะแนนรวม', width: 15, align: 'right', numFmt: '0.00', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'สถานะ', width: 13, align: 'center', isFormula: true },
      ],
      rows: [
        ['MAT101', 'แคลคูลัสเบื้องต้น', 3, 'B+'],
        ['ENG102', 'ภาษาอังกฤษธุรกิจ', 3, 'A'],
        ['ACC201', 'หลักการบัญชีขั้นต้น', 3, 'A'],
        ['MGT101', 'การจัดการและองค์กร', 3, 'B'],
        ['COM105', 'โปรแกรมตารางคำนวณ Excel', 3, 'A'],
        ['ECO101', 'เศรษฐศาสตร์จุลภาค', 3, 'B+'],
      ].map(([code, name, cr, gr], i) => {
        const r = 5 + i;
        return [
          code, name, cr, gr,
          fx(`IF(D${r}="A",4,IF(D${r}="B+",3.5,IF(D${r}="B",3,IF(D${r}="C+",2.5,IF(D${r}="C",2,IF(D${r}="D+",1.5,IF(D${r}="D",1,0)))))))`),
          fx(`C${r}*E${r}`),
          fx(`IF(E${r}>=1,"ผ่าน","ไม่ผ่าน")`),
        ];
      }),
      dashboardCards: (q, f, l) => [
        { label: 'หน่วยกิตรวมเทอมนี้', value: fx(`SUM(${q}!C${f}:C${l})`), numFmt: '0.0', sub: 'Total Credits' },
        { label: 'แต้มคะแนนรวม', value: fx(`SUM(${q}!F${f}:F${l})`), numFmt: '0.00', sub: 'Grade Points', accent: 'FF0284C7' },
        { label: 'GPA ประจำเทอม', value: fx(`IFERROR(SUM(${q}!F${f}:F${l})/SUM(${q}!C${f}:C${l}),0)`), numFmt: '0.00', sub: 'เต็ม 4.00', accent: 'FF059669' },
        { label: 'เกียรตินิยม (เบื้องต้น)', value: fx(`IF(IFERROR(SUM(${q}!F${f}:F${l})/SUM(${q}!C${f}:C${l}),0)>=3.6,"อันดับ 1",IF(IFERROR(SUM(${q}!F${f}:F${l})/SUM(${q}!C${f}:C${l}),0)>=3.25,"อันดับ 2","ปกติ"))`), sub: 'Honors Check', accent: 'FFB45309' },
      ],
      dashboardSummary: (q, f, l) => ({
        title: 'สรุปเกรดเฉลี่ยสะสม (GPAX) ตัวอย่าง 4 เทอม',
        headers: ['ภาคการศึกษา', 'หน่วยกิต', 'GPA เทอม', 'แต้มคะแนน'],
        rows: [
          ['ปี 1 เทอม 1', 18, 3.35, fx('B10*C10')],
          ['ปี 1 เทอม 2', 18, 3.52, fx('B11*C11')],
          ['ปี 2 เทอม 1', 18, 3.44, fx('B12*C12')],
          ['เทอมปัจจุบัน (เชื่อมสูตร)', fx(`SUM(${q}!C${f}:C${l})`), fx(`IFERROR(SUM(${q}!F${f}:F${l})/SUM(${q}!C${f}:C${l}),0)`), fx('B13*C13')],
        ],
        aligns: ['left', 'center', 'center', 'right'],
        numFmts: [undefined, '0.0', '0.00', '0.00'],
        totalRow: ['GPAX สะสมรวม', fx('SUM(B10:B13)'), fx('IFERROR(SUM(D10:D13)/SUM(B10:B13),0)'), fx('SUM(D10:D13)')],
      }),
      formulasUsed: [['=SUM(แต้มคะแนน)/SUM(หน่วยกิต)', 'สูตร GPA/GPAX มาตรฐานมหาวิทยาลัย']],
    });
  }

  if (id === 'edu-3') {
    return renderSpec({
      filename: 'Teacher_Gradebook_Grading.xlsx',
      title: 'สมุดบันทึกคะแนนเก็บและตัดเกรดอัตโนมัติ (Teacher Gradebook)',
      category: 'การศึกษา',
      description: 'สำหรับคุณครู บันทึกคะแนนเก็บ กลางภาค ปลายภาค ตัดเกรด 8 ระดับ (A, B+, B, C+, C, D+, D, F) อัตโนมัติ',
      theme: THEMES.education,
      sheetName: 'บันทึกคะแนนและตัดเกรด',
      subtitle: 'สัดส่วน: เข้าเรียน 10 | การบ้าน 20 | กลางภาค 30 | ปลายภาค 40 (รวม 100 คะแนน)',
      columns: [
        { header: 'เลขที่', width: 8, align: 'center' },
        { header: 'รหัสนักเรียน', width: 12, align: 'center' },
        { header: 'ชื่อ-นามสกุล', width: 22 },
        { header: 'เข้าเรียน (10)', width: 12, align: 'center', numFmt: '0', isInput: true },
        { header: 'การบ้าน (20)', width: 12, align: 'center', numFmt: '0', isInput: true },
        { header: 'กลางภาค (30)', width: 12, align: 'center', numFmt: '0', isInput: true },
        { header: 'ปลายภาค (40)', width: 12, align: 'center', numFmt: '0', isInput: true },
        { header: 'รวม (100)', width: 12, align: 'center', numFmt: '0', isFormula: true, totalFormula: (c, f, l) => fx(`AVERAGE(${c}${f}:${c}${l})`) },
        { header: 'เกรด', width: 10, align: 'center', isFormula: true },
        { header: 'เกรดตัวเลข', width: 11, align: 'center', numFmt: '0.0', isFormula: true, totalFormula: (c, f, l) => fx(`AVERAGE(${c}${f}:${c}${l})`) },
      ],
      rows: [
        [1, 'ST-001', 'ด.ช.กฤตเมธ รักเรียน', 10, 19, 27, 36],
        [2, 'ST-002', 'ด.ญ.ณัฐณิชา แจ่มใส', 9, 18, 25, 32],
        [3, 'ST-003', 'ด.ช.ธนภัทร ตั้งใจ', 10, 17, 22, 28],
        [4, 'ST-004', 'ด.ญ.ปภัสรา สดใส', 8, 16, 20, 27],
        [5, 'ST-005', 'ด.ช.ภูริณัฐ ขยันดี', 9, 15, 18, 24],
        [6, 'ST-006', 'ด.ญ.ศิรประภา เก่งกาจ', 10, 20, 28, 38],
        [7, 'ST-007', 'ด.ช.อภิวัฒน์ สู้ไม่ถอย', 7, 12, 15, 20],
        [8, 'ST-008', 'ด.ญ.อรวรรณ มุ่งมั่น', 8, 14, 14, 11],
      ].map(([no, sid, name, a, b, c, d], i) => {
        const r = 5 + i;
        return [
          no, sid, name, a, b, c, d,
          fx(`SUM(D${r}:G${r})`),
          fx(`IF(H${r}>=80,"A",IF(H${r}>=75,"B+",IF(H${r}>=70,"B",IF(H${r}>=65,"C+",IF(H${r}>=60,"C",IF(H${r}>=55,"D+",IF(H${r}>=50,"D","F")))))))`),
          fx(`IF(H${r}>=80,4,IF(H${r}>=75,3.5,IF(H${r}>=70,3,IF(H${r}>=65,2.5,IF(H${r}>=60,2,IF(H${r}>=55,1.5,IF(H${r}>=50,1,0)))))))`),
        ];
      }),
      totalLabel: 'ค่าเฉลี่ยห้อง',
      dashboardCards: (q, f, l) => [
        { label: 'นักเรียนทั้งหมด', value: fx(`COUNTA(${q}!B${f}:B${l})`), numFmt: '0" คน"', sub: 'Total Students' },
        { label: 'คะแนนเฉลี่ย (Mean)', value: fx(`AVERAGE(${q}!H${f}:H${l})`), numFmt: '0.00', sub: 'เต็ม 100', accent: 'FF0284C7' },
        { label: 'คะแนนสูงสุด (Max)', value: fx(`MAX(${q}!H${f}:H${l})`), numFmt: '0', sub: 'Top Score', accent: 'FF059669' },
        { label: 'จำนวนสอบผ่าน', value: fx(`COUNTIF(${q}!H${f}:H${l},">=50")`), numFmt: '0" คน"', sub: 'เกณฑ์ 50 คะแนน', accent: 'FFB45309' },
      ],
      dashboardSummary: (q, f, l) => ({
        title: 'สรุปจำนวนนักเรียนแยกตามเกรด (Grade Distribution)',
        headers: ['เกรด', 'จำนวน (คน)', 'สัดส่วน (%)', 'กราฟแท่ง'],
        rows: ['A', 'B+', 'B', 'C+', 'C', 'D+', 'D', 'F'].map((g, i) => [
          g, fx(`COUNTIF(${q}!$I$${f}:$I$${l},"${g}")`), fx(`IFERROR(B${10 + i}/SUM($B$10:$B$17),0)`), fx(`REPT("█",ROUND(C${10 + i}*18,0))`),
        ]),
        aligns: ['center', 'center', 'right', 'left'],
        numFmts: [undefined, '0', '0.0%', undefined],
        totalRow: ['รวมทั้งหมด', fx('SUM(B10:B17)'), fx('SUM(C10:C17)'), ''],
      }),
      formulasUsed: [['=IF(H>=80,"A",...)', 'ตัดเกรดอิงเกณฑ์ 8 ระดับอัตโนมัติ'], ['=COUNTIF', 'สรุปการกระจายเกรดทั้งห้อง']],
    });
  }

  if (id === 'edu-4') {
    return renderSpec({
      filename: 'Student_Attendance_Record.xlsx',
      title: 'ตารางเช็กชื่อนักเรียนและการเข้าชั้นเรียน (Student Attendance)',
      category: 'การศึกษา',
      description: 'รหัส: P=มาเรียน | L=สาย | A=ขาด | S=ลา — คำนวณ % เวลาเรียนและตรวจสิทธิ์สอบ (>=80%) อัตโนมัติ',
      theme: THEMES.education,
      sheetName: 'เช็กชื่อเข้าชั้นเรียน',
      subtitle: 'กรอก P (มา), L (สาย), S (ลา), A (ขาด) — เกณฑ์มีสิทธิ์สอบต้องเข้าเรียน >= 80%',
      columns: [
        { header: 'เลขที่', width: 8, align: 'center' },
        { header: 'ชื่อ-นามสกุล', width: 22 },
        ...[1, 2, 3, 4, 5, 6, 7, 8].map((w) => ({ header: `คาบ ${w}`, width: 8, align: 'center' as const, isInput: true })),
        { header: 'มา (P)', width: 8, align: 'center', numFmt: '0', isFormula: true },
        { header: 'ขาด (A)', width: 8, align: 'center', numFmt: '0', isFormula: true },
        { header: '% เข้าเรียน', width: 12, align: 'right', numFmt: '0.0%', isFormula: true, totalFormula: (c, f, l) => fx(`AVERAGE(${c}${f}:${c}${l})`) },
        { header: 'สิทธิ์สอบ', width: 12, align: 'center', isFormula: true },
      ],
      rows: [
        [1, 'ด.ช.กฤตเมธ รักเรียน', 'P', 'P', 'P', 'P', 'P', 'P', 'P', 'P'],
        [2, 'ด.ญ.ณัฐณิชา แจ่มใส', 'P', 'P', 'L', 'P', 'P', 'P', 'P', 'P'],
        [3, 'ด.ช.ธนภัทร ตั้งใจ', 'P', 'S', 'P', 'P', 'P', 'A', 'P', 'P'],
        [4, 'ด.ญ.ปภัสรา สดใส', 'P', 'P', 'A', 'A', 'P', 'P', 'A', 'P'],
        [5, 'ด.ช.ภูริณัฐ ขยันดี', 'P', 'P', 'P', 'P', 'L', 'P', 'P', 'P'],
      ].map((vals, i) => {
        const r = 5 + i;
        return [
          ...vals,
          fx(`COUNTIF(C${r}:J${r},"P")+COUNTIF(C${r}:J${r},"L")`),
          fx(`COUNTIF(C${r}:J${r},"A")`),
          fx(`IFERROR((COUNTIF(C${r}:J${r},"P")+COUNTIF(C${r}:J${r},"L"))/8,0)`),
          fx(`IF(M${r}>=0.8,"มีสิทธิ์สอบ","หมดสิทธิ์ (มส)")`),
        ];
      }),
      totalLabel: 'ค่าเฉลี่ย % เข้าเรียน',
      formulasUsed: [['=COUNTIF(C:J,"P")', 'นับจำนวนคาบที่มาเรียน'], ['=IF(M>=0.8,"มีสิทธิ์สอบ","มส")', 'ตรวจสอบเกณฑ์เวลาเรียน 80%']],
    });
  }

  if (id === 'edu-5') {
    return renderSpec({
      filename: 'Education_Expense_Plan.xlsx',
      title: 'วางแผนงบประมาณการศึกษาและกู้ยืม กยศ. (Education Expense Plan)',
      category: 'การศึกษา',
      description: 'คำนวณค่าเล่าเรียน ค่าหอพัก ค่าครองชีพรายเทอม เทียบวงเงิน กยศ. และส่วนต่างที่ต้องเตรียมเอง',
      theme: THEMES.education,
      sheetName: 'งบประมาณการศึกษา',
      subtitle: 'เปรียบเทียบค่าใช้จ่ายต่อเทอมกับวงเงิน กยศ./ทุนการศึกษา',
      columns: [
        { header: 'หมวดค่าใช้จ่าย', width: 22 },
        { header: 'ค่าใช้จ่าย/เทอม', width: 15, align: 'right', numFmt: '#,##0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'จำนวนเทอม/ปี', width: 13, align: 'center', numFmt: '0', isInput: true },
        { header: 'รวม/ปี (บาท)', width: 15, align: 'right', numFmt: '#,##0', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'กยศ./ทุนครอบคลุม/ปี', width: 17, align: 'right', numFmt: '#,##0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'จ่ายเอง/ปี (บาท)', width: 15, align: 'right', numFmt: '#,##0', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'รวม 4 ปี (บาท)', width: 15, align: 'right', numFmt: '#,##0', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
      ],
      rows: [
        ['ค่าเล่าเรียน / หน่วยกิต', 28000, 2, fx('B5*C5'), 50000, fx('MAX(0,D5-E5)'), fx('D5*4')],
        ['ค่าหอพัก / น้ำ-ไฟ (4 เดือน)', 18000, 2, fx('B6*C6'), 0, fx('MAX(0,D6-E6)'), fx('D6*4')],
        ['ค่าอาหาร & ค่าครองชีพ', 24000, 2, fx('B7*C7'), 36000, fx('MAX(0,D7-E7)'), fx('D7*4')],
        ['หนังสือ & อุปกรณ์การเรียน', 4500, 2, fx('B8*C8'), 0, fx('MAX(0,D8-E8)'), fx('D8*4')],
        ['ค่าเดินทาง & กิจกรรม', 6000, 2, fx('B9*C9'), 0, fx('MAX(0,D9-E9)'), fx('D9*4')],
      ],
      formulasUsed: [['=MAX(0,รวมต่อปี-กยศ)', 'คำนวณยอดเงินที่ครอบครัวต้องเตรียมเพิ่มต่อปี']],
    });
  }

  // ==================== SPORTS (spt-1..5) ====================
  if (id === 'spt-1') {
    return renderSpec({
      filename: 'Tournament_Bracket_League_Table.xlsx',
      title: 'ตารางคะแนนลีกกีฬาและจัดสายแข่ง (League Table & Bracket)',
      category: 'กีฬา',
      description: 'คำนวณจำนวนนัด แข่ง ชนะ เสมอ แพ้ ประตูได้-เสีย (GD) คะแนนรวม (PTS = ชนะ×3+เสมอ) และอันดับอัตโนมัติ',
      theme: THEMES.sports,
      sheetName: 'ตารางคะแนนลีก',
      subtitle: 'กติกาฟุตบอล: ชนะ 3 แต้ม | เสมอ 1 แต้ม | แพ้ 0 แต้ม — จัดอันดับด้วย RANK อัตโนมัติ',
      columns: [
        { header: 'อันดับ', width: 9, align: 'center', isFormula: true },
        { header: 'ชื่อทีม', width: 22, isInput: true },
        { header: 'แข่ง (P)', width: 10, align: 'center', numFmt: '0', isFormula: true },
        { header: 'ชนะ (W)', width: 10, align: 'center', numFmt: '0', isInput: true },
        { header: 'เสมอ (D)', width: 10, align: 'center', numFmt: '0', isInput: true },
        { header: 'แพ้ (L)', width: 10, align: 'center', numFmt: '0', isInput: true },
        { header: 'ได้ (GF)', width: 10, align: 'center', numFmt: '0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'เสีย (GA)', width: 10, align: 'center', numFmt: '0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'ได้เสีย (GD)', width: 11, align: 'center', numFmt: '+0;-0;0', isFormula: true },
        { header: 'แต้ม (PTS)', width: 11, align: 'center', numFmt: '0', isFormula: true },
      ],
      rows: [
        ['Kodraew FC', 8, 2, 0, 26, 7],
        ['Bangkok United B', 7, 1, 2, 21, 10],
        ['Siam Lions', 5, 3, 2, 16, 12],
        ['Chonburi Sharks', 4, 2, 4, 14, 15],
        ['Lanna Warriors', 2, 2, 6, 9, 19],
        ['Ayutthaya Stars', 0, 2, 8, 5, 28],
      ].map(([team, w, d, l, gf, ga], i) => {
        const r = 5 + i;
        return [
          fx(`RANK(J${r},$J$5:$J$10)`), team, fx(`SUM(D${r}:F${r})`), w, d, l, gf, ga, fx(`G${r}-H${r}`), fx(`D${r}*3+E${r}`),
        ];
      }),
      formulasUsed: [['=ชนะ*3+เสมอ', 'คำนวณแต้มลีกฟุตบอลมาตรฐาน'], ['=RANK(J,$J$5:$J$10)', 'จัดอันดับทีมอัตโนมัติ']],
    });
  }

  if (id === 'spt-2') {
    return renderSpec({
      filename: 'Marathon_16Weeks_Training.xlsx',
      title: 'ตารางฝึกซ้อมวิ่งมาราธอน 16 สัปดาห์ (Marathon Training Log)',
      category: 'กีฬา',
      description: 'บันทึกระยะทางซ้อมรายสัปดาห์ (Easy/Tempo/Long Run) คำนวณระยะสะสมและ Pace เฉลี่ย (นาที/กม.)',
      theme: THEMES.sports,
      sheetName: 'แผนซ้อมวิ่ง 16 สัปดาห์',
      subtitle: 'โปรแกรมซ้อม Full Marathon 42.195 กม. พร้อมคำนวณ Pace (นาที/กม.)',
      columns: [
        { header: 'สัปดาห์', width: 10, align: 'center' },
        { header: 'เฟสการซ้อม', width: 14, align: 'center' },
        { header: 'Easy (กม.)', width: 11, align: 'right', numFmt: '0.0', isInput: true },
        { header: 'Tempo (กม.)', width: 12, align: 'right', numFmt: '0.0', isInput: true },
        { header: 'Long Run', width: 11, align: 'right', numFmt: '0.0', isInput: true },
        { header: 'รวม/สัปดาห์', width: 13, align: 'right', numFmt: '0.0', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'เวลาซ้อม (นาที)', width: 14, align: 'right', numFmt: '#,##0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'Pace (นาที/กม.)', width: 14, align: 'center', numFmt: '0.00', isFormula: true },
      ],
      rows: [
        ['W1', 'Base', 14, 5, 10, 178], ['W2', 'Base', 16, 6, 12, 206], ['W3', 'Base', 18, 6, 14, 228], ['W4', 'Recovery', 12, 5, 10, 160],
        ['W5', 'Build', 20, 8, 16, 260], ['W6', 'Build', 22, 8, 18, 282], ['W7', 'Build', 22, 10, 21, 310], ['W8', 'Recovery', 15, 6, 12, 194],
        ['W9', 'Peak', 24, 10, 24, 336], ['W10', 'Peak', 25, 10, 28, 362], ['W11', 'Peak', 26, 12, 30, 390], ['W12', 'Peak', 24, 10, 32, 378],
        ['W13', 'Peak', 22, 10, 26, 330], ['W14', 'Taper', 18, 8, 18, 250], ['W15', 'Taper', 14, 5, 12, 175], ['W16', 'Race Week', 10, 3, 42.2, 315],
      ].map(([w, ph, e, t, lr, min], i) => {
        const r = 5 + i;
        return [w, ph, e, t, lr, fx(`SUM(C${r}:E${r})`), min, fx(`IFERROR(G${r}/F${r},0)`)];
      }),
      formulasUsed: [['=SUM(C:E)', 'รวมระยะทางวิ่งรายสัปดาห์'], ['=เวลา/ระยะทาง', 'คำนวณ Pace เฉลี่ย (นาที/กม.)']],
    });
  }

  if (id === 'spt-3') {
    return renderSpec({
      filename: 'Workout_WeightLifting_Log.xlsx',
      title: 'บันทึกเวทเทรนนิ่งและคำนวณ 1RM (Workout & Weight Lifting Log)',
      category: 'กีฬา',
      description: 'บันทึกท่าออกกำลังกาย เซ็ต Reps น้ำหนัก คำนวณ Volume Load และ 1RM (สูตร Epley)',
      theme: THEMES.sports,
      sheetName: 'บันทึกเวทเทรนนิ่ง',
      subtitle: 'สูตร Epley 1RM = น้ำหนัก × (1 + Reps / 30) — คำนวณ Volume รวมอัตโนมัติ',
      columns: [
        { header: 'วันที่', width: 12, align: 'center', isInput: true },
        { header: 'กลุ่มกล้ามเนื้อ', width: 15, align: 'center', isInput: true },
        { header: 'ท่าฝึก (Exercise)', width: 24, isInput: true },
        { header: 'เซ็ต (Sets)', width: 11, align: 'center', numFmt: '0', isInput: true },
        { header: 'ครั้ง (Reps)', width: 11, align: 'center', numFmt: '0', isInput: true },
        { header: 'น้ำหนัก (กก.)', width: 13, align: 'right', numFmt: '0.0', isInput: true },
        { header: 'Volume (กก.)', width: 14, align: 'right', numFmt: '#,##0', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'Est. 1RM (กก.)', width: 14, align: 'right', numFmt: '0.0', isFormula: true },
      ],
      rows: [
        ['2026-12-01', 'อก (Chest)', 'Barbell Bench Press', 4, 8, 60],
        ['2026-12-01', 'อก (Chest)', 'Incline Dumbbell Press', 3, 10, 44],
        ['2026-12-02', 'หลัง (Back)', 'Deadlift', 4, 5, 100],
        ['2026-12-02', 'หลัง (Back)', 'Lat Pulldown', 4, 10, 55],
        ['2026-12-04', 'ขา (Legs)', 'Barbell Back Squat', 4, 8, 85],
        ['2026-12-05', 'ไหล่ (Shoulders)', 'Overhead Press', 4, 8, 40],
      ].map(([dt, grp, ex, s, rp, w], i) => {
        const r = 5 + i;
        return [dt, grp, ex, s, rp, w, fx(`D${r}*E${r}*F${r}`), fx(`ROUND(F${r}*(1+E${r}/30),1)`)];
      }),
      formulasUsed: [['=Sets*Reps*Weight', 'คำนวณ Training Volume (กก.)'], ['=W*(1+Reps/30)', 'ประมาณการ 1RM ด้วยสูตร Epley']],
    });
  }

  if (id === 'spt-4') {
    return renderSpec({
      filename: 'Athlete_Performance_Stats.xlsx',
      title: 'วิเคราะห์สถิตินักกีฬาและทีม (Player & Team Performance Stats)',
      category: 'กีฬา',
      description: 'ติดตามนัดที่ลง ประตู แอสซิสต์ นาทีลงเล่น และคะแนนเรตติ้งประสิทธิภาพ (G+A ต่อ 90 นาที)',
      theme: THEMES.sports,
      sheetName: 'สถิตินักกีฬา',
      subtitle: 'คำนวณประตู+แอสซิสต์ และอัตราส่วนร่วมประตูต่อ 90 นาทีอัตโนมัติ',
      columns: [
        { header: 'เบอร์', width: 8, align: 'center' },
        { header: 'ชื่อนักกีฬา', width: 22, isInput: true },
        { header: 'ตำแหน่ง', width: 12, align: 'center', isInput: true },
        { header: 'นัด', width: 8, align: 'center', numFmt: '0', isInput: true },
        { header: 'นาทีลงเล่น', width: 12, align: 'right', numFmt: '#,##0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'ประตู (G)', width: 10, align: 'center', numFmt: '0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'แอสซิสต์ (A)', width: 12, align: 'center', numFmt: '0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'รวม G+A', width: 10, align: 'center', numFmt: '0', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'G+A / 90 นาที', width: 14, align: 'center', numFmt: '0.00', isFormula: true },
        { header: 'เรตติ้ง (/10)', width: 12, align: 'center', numFmt: '0.0', isInput: true, totalFormula: (c, f, l) => fx(`AVERAGE(${c}${f}:${c}${l})`) },
      ],
      rows: [
        [9, 'ธนวัฒน์ ยิงคม', 'FW', 10, 860, 11, 4, 8.6],
        [10, 'กิตติพงศ์ เพลย์เมก', 'MF', 10, 890, 5, 9, 8.4],
        [7, 'ศรายุทธ ปีกจรวด', 'FW', 9, 740, 6, 5, 8.1],
        [6, 'ปิยะชาติ คุมเกม', 'MF', 10, 880, 2, 4, 7.8],
        [4, 'สมศักดิ์ กำแพงเหล็ก', 'DF', 10, 900, 1, 1, 7.7],
      ].map(([no, nm, pos, m, min, g, a, rt], i) => {
        const r = 5 + i;
        return [no, nm, pos, m, min, g, a, fx(`F${r}+G${r}`), fx(`IFERROR((H${r}/E${r})*90,0)`), rt];
      }),
      formulasUsed: [['=(G+A)/นาที*90', 'อัตราการมีส่วนร่วมประตูต่อ 90 นาที']],
    });
  }

  if (id === 'spt-5') {
    return renderSpec({
      filename: 'Sports_Club_Budget.xlsx',
      title: 'วางแผนจัดการงบประมาณสโมสรกีฬา (Sports Club Budget)',
      category: 'กีฬา',
      description: 'บริหารรายรับสปอนเซอร์ ค่าสมาชิก และค่าใช้จ่ายสนาม/อุปกรณ์/จัดทัวร์นาเมนต์',
      theme: THEMES.sports,
      sheetName: 'งบประมาณสโมสร',
      subtitle: 'เปรียบเทียบงบประมาณกับยอดจริงและคำนวณคงเหลืออัตโนมัติ',
      columns: [
        { header: 'ประเภท', width: 12, align: 'center' },
        { header: 'รายการ', width: 30, isInput: true },
        { header: 'งบประมาณ (บาท)', width: 16, align: 'right', numFmt: '#,##0', isInput: true },
        { header: 'ยอดจริง (บาท)', width: 16, align: 'right', numFmt: '#,##0', isInput: true },
        { header: 'ผลต่าง (บาท)', width: 15, align: 'right', numFmt: '#,##0;(#,##0);"-"', isFormula: true },
      ],
      rows: [
        ['รายรับ', 'เงินสนับสนุนสปอนเซอร์หลัก', 180000, 200000, fx('D5-C5')],
        ['รายรับ', 'ค่าบำรุงสมาชิกสโมสร (60 คน)', 72000, 68400, fx('D6-C6')],
        ['รายรับ', 'ค่าสมัครทีมแข่งทัวร์นาเมนต์', 64000, 64000, fx('D7-C7')],
        ['รายจ่าย', 'ค่าเช่าสนามซ้อมและสนามแข่งขัน', 110000, 105000, fx('C8-D8')],
        ['รายจ่าย', 'ชุดแข่งขันและอุปกรณ์กีฬา', 75000, 78500, fx('C9-D9')],
        ['รายจ่าย', 'ค่ากรรมการ น้ำดื่ม และปฐมพยาบาล', 42000, 39200, fx('C10-D10')],
        ['รายจ่าย', 'ถ้วยรางวัลและเงินรางวัลการแข่งขัน', 55000, 55000, fx('C11-D11')],
      ],
      dashboardCards: (q, f, l) => [
        { label: 'รายรับจริงรวม', value: fx(`SUMIF(${q}!A${f}:A${l},"รายรับ",${q}!D${f}:D${l})`), numFmt: '#,##0" ฿"', sub: 'Total Income', accent: 'FF059669' },
        { label: 'รายจ่ายจริงรวม', value: fx(`SUMIF(${q}!A${f}:A${l},"รายจ่าย",${q}!D${f}:D${l})`), numFmt: '#,##0" ฿"', sub: 'Total Expense', accent: 'FFBE123C' },
        { label: 'คงเหลือสุทธิ', value: fx(`SUMIF(${q}!A${f}:A${l},"รายรับ",${q}!D${f}:D${l})-SUMIF(${q}!A${f}:A${l},"รายจ่าย",${q}!D${f}:D${l})`), numFmt: '#,##0" ฿"', sub: 'Net Club Fund', accent: 'FF0284C7' },
        { label: 'รายการทั้งหมด', value: fx(`COUNTA(${q}!B${f}:B${l})`), numFmt: '0" รายการ"', sub: 'Budget Lines' },
      ],
      dashboardSummary: (q, f, l) => ({
        title: 'สรุปรายรับเทียบรายจ่ายสโมสร',
        headers: ['ประเภท', 'งบประมาณ', 'ยอดจริง', 'ผลต่าง'],
        rows: ['รายรับ', 'รายจ่าย'].map((tp, i) => [
          tp, fx(`SUMIF(${q}!$A$${f}:$A$${l},A${10 + i},${q}!$C$${f}:$C$${l})`), fx(`SUMIF(${q}!$A$${f}:$A$${l},A${10 + i},${q}!$D$${f}:$D$${l})`), fx(`C${10 + i}-B${10 + i}`),
        ]),
        aligns: ['center', 'right', 'right', 'right'],
        numFmts: [undefined, '#,##0', '#,##0', '#,##0;(#,##0);"-"'],
      }),
      formulasUsed: [['=SUMIF', 'แยกรวมรายรับและรายจ่ายสโมสรอัตโนมัติ']],
    });
  }

  // ==================== HOME / RESIDENTIAL (res-1..5) ====================
  if (id === 'res-1') {
    const t = THEMES.home;
    const wb = createBaseWorkbook('คำนวณผ่อนบ้าน & โปะลดต้นลดดอก', 'Home Loan');
    const months = Array.from({ length: 24 }, (_, i) => i + 1);
    const loan = buildStructuredSheet(wb, {
      sheetName: 'ตารางผ่อนบ้าน 24 งวดแรก',
      bannerTitle: 'ตารางคำนวณค่างวดผ่อนบ้านและการโปะลดต้นลดดอก (Home Loan Amortization)',
      bannerSubtitle: 'วงเงินกู้ 3,000,000 บาท | ดอกเบี้ย 3.75%/ปี | ระยะเวลา 30 ปี (360 งวด) | ลองใส่ยอด "โปะเพิ่ม" ในช่องสีครีม!',
      metaPairs: [['วงเงินกู้ (บาท):', 3000000], ['ดอกเบี้ย/ปี (%):', 0.0375], ['จำนวนงวด (เดือน):', 360], ['ค่างวดมาตรฐาน/ด.:', 13893]],
      columns: [
        { header: 'งวดที่', width: 9, align: 'center' },
        { header: 'เงินต้นยกมา', width: 15, align: 'right', numFmt: '#,##0.00', isFormula: true },
        { header: 'ค่างวด (PMT)', width: 14, align: 'right', numFmt: '#,##0.00', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'ดอกเบี้ยงวดนี้', width: 14, align: 'right', numFmt: '#,##0.00', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'ตัดเงินต้น', width: 14, align: 'right', numFmt: '#,##0.00', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'โปะเพิ่ม (Extra)', width: 14, align: 'right', numFmt: '#,##0.00', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'เงินต้นคงเหลือ', width: 16, align: 'right', numFmt: '#,##0.00', isFormula: true },
      ],
      rows: months.map((m, i) => {
        const r = 8 + i;
        return [
          m,
          i === 0 ? 3000000 : fx(`G${r - 1}`),
          fx('ROUND(-PMT(0.0375/12,360,3000000),2)'),
          fx(`ROUND(B${r}*(0.0375/12),2)`),
          fx(`C${r}-D${r}`),
          m % 6 === 0 ? 20000 : 2000,
          fx(`MAX(0,B${r}-E${r}-F${r})`),
        ];
      }),
      totalLabel: 'รวม 24 งวดแรก',
    }, t);
    const q = `'${loan.ws.name}'`;
    buildDashboardSheet(wb, {
      title: 'DASHBOARD สรุปการผ่อนบ้านและโปะลดต้นลดดอก',
      subtitle: 'จำลองวงเงิน 3,000,000 บาท ดอกเบี้ย 3.75%/ปี (24 งวดแรก)',
      cards: [
        { label: 'ค่างวดมาตรฐาน/เดือน', value: fx('ROUND(-PMT(0.0375/12,360,3000000),2)'), numFmt: '#,##0.00" ฿"', sub: 'สูตร =PMT()' },
        { label: 'ดอกเบี้ยสะสม 24 งวด', value: fx(`SUM(${q}!D8:D31)`), numFmt: '#,##0" ฿"', sub: 'Total Interest Paid', accent: 'FFBE123C' },
        { label: 'ยอดโปะเพิ่มสะสม', value: fx(`SUM(${q}!F8:F31)`), numFmt: '#,##0" ฿"', sub: 'Extra Principal', accent: 'FF0284C7' },
        { label: 'หนี้คงเหลือสิ้นปีที่ 2', value: fx(`${q}!G31`), numFmt: '#,##0" ฿"', sub: 'Ending Balance', accent: 'FF059669' },
      ],
      summarySectionTitle: 'เปรียบเทียบปีที่ 1 vs ปีที่ 2',
      summaryHeaders: ['ช่วงเวลา', 'จ่ายค่างวดรวม', 'จ่ายดอกเบี้ย', 'ตัดเงินต้นปกติ', 'โปะเพิ่มพิเศษ', 'หนี้คงเหลือปลายปี'],
      summaryRows: [
        ['ปีที่ 1 (งวด 1-12)', fx(`SUM(${q}!C8:C19)`), fx(`SUM(${q}!D8:D19)`), fx(`SUM(${q}!E8:E19)`), fx(`SUM(${q}!F8:F19)`), fx(`${q}!G19`)],
        ['ปีที่ 2 (งวด 13-24)', fx(`SUM(${q}!C20:C31)`), fx(`SUM(${q}!D20:D31)`), fx(`SUM(${q}!E20:E31)`), fx(`SUM(${q}!F20:F31)`), fx(`${q}!G31`)],
      ],
      summaryAligns: ['left', 'right', 'right', 'right', 'right', 'right'],
      summaryNumFmts: [undefined, '#,##0', '#,##0', '#,##0', '#,##0', '#,##0'],
    }, t);
    wb.worksheets[1].orderNo = 0;
    addGuideSheet(wb, {
      title: 'Home Loan Amortization Calculator',
      category: 'ที่อยู่อาศัย / บุคคลทั่วไป',
      description: 'คำนวณค่างวดบ้านด้วยสูตร =PMT() แยกดอกเบี้ย-เงินต้น และจำลองการโปะเพิ่มเพื่อลดดอกเบี้ย',
      sheetOverview: [['Dashboard สรุปผล', 'สรุปค่างวด ดอกเบี้ย และหนี้คงเหลือ'], ['ตารางผ่อนบ้าน 24 งวดแรก', 'ตาราง Amortization รายเดือน (ลากลงได้ถึง 360 งวด)']],
      formulasUsed: [['=-PMT(r/12,n,PV)', 'คำนวณค่างวดผ่อนเท่ากันทุกเดือน'], ['=B*(r/12)', 'คำนวณดอกเบี้ยลดต้นลดดอกรายเดือน']],
    }, t);
    return { filename: 'Home_Loan_Amortization.xlsx', mimeType: XLSX_MIME, buffer: await finalizeWorkbook(wb) };
  }

  if (id === 'res-2') {
    return renderSpec({
      filename: 'HOA_Utility_Billing.xlsx',
      title: 'คำนวณค่าส่วนกลางและค่าน้ำ-ไฟ คอนโด/หมู่บ้าน (HOA Utility Billing)',
      category: 'ที่อยู่อาศัย / บุคคลทั่วไป',
      description: 'คำนวณค่าส่วนกลางตามพื้นที่ ตร.ม. (45 บาท/ตร.ม.) ค่าน้ำ 18 บาท/หน่วย และค่าไฟ 7 บาท/หน่วย',
      theme: THEMES.home,
      sheetName: 'แจ้งหนี้ค่าส่วนกลาง-น้ำไฟ',
      subtitle: 'อัตรา: ส่วนกลาง 45 ฿/ตร.ม. | น้ำ 18 ฿/หน่วย | ไฟ 7 ฿/หน่วย',
      columns: [
        { header: 'เลขห้อง/บ้าน', width: 12, align: 'center' },
        { header: 'ชื่อลูกบ้าน', width: 20, isInput: true },
        { header: 'พื้นที่ (ตร.ม.)', width: 13, align: 'right', numFmt: '0.0', isInput: true },
        { header: 'ค่าส่วนกลาง', width: 13, align: 'right', numFmt: '#,##0.00', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'หน่วยน้ำ', width: 10, align: 'right', numFmt: '0', isInput: true },
        { header: 'ค่าน้ำ (18฿)', width: 12, align: 'right', numFmt: '#,##0.00', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'หน่วยไฟ', width: 10, align: 'right', numFmt: '0', isInput: true },
        { header: 'ค่าไฟ (7฿)', width: 12, align: 'right', numFmt: '#,##0.00', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'รวมเรียกเก็บ', width: 15, align: 'right', numFmt: '#,##0.00', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'สถานะชำระ', width: 12, align: 'center', isInput: true },
      ],
      rows: [
        ['A-101', 'คุณสมชาย ใจดี', 32.5, 11, 185, 'ชำระแล้ว'],
        ['A-102', 'คุณวิจิตรา สุขสันต์', 28.0, 8, 142, 'ชำระแล้ว'],
        ['A-103', 'คุณธนาพงศ์ รุ่งเรือง', 45.0, 15, 290, 'รอชำระ'],
        ['B-201', 'คุณพิมพ์ชนก แก้วใส', 35.0, 9, 174, 'ชำระแล้ว'],
        ['B-202', 'คุณอนุสรณ์ วัฒนา', 52.0, 18, 320, 'ค้างชำระ'],
      ].map(([rm, nm, area, w, e, st], i) => {
        const r = 5 + i;
        return [rm, nm, area, fx(`C${r}*45`), w, fx(`E${r}*18`), e, fx(`G${r}*7`), fx(`D${r}+F${r}+H${r}`), st];
      }),
      formulasUsed: [['=พื้นที่*45', 'คำนวณค่าส่วนกลางรายยูนิต'], ['=ส่วนกลาง+น้ำ+ไฟ', 'ยอดเรียกเก็บรวมประจำเดือน']],
    });
  }

  if (id === 'res-3') {
    return renderSpec({
      filename: 'Home_Renovation_Budget.xlsx',
      title: 'งบประมาณตกแต่งและต่อเติมบ้าน (Home Renovation Budget)',
      category: 'ที่อยู่อาศัย / บุคคลทั่วไป',
      description: 'ควบคุมงบค่าวัสดุและค่าช่างแยกตามห้อง (ครัว ห้องน้ำ ห้องนั่งเล่น ระบบไฟ) ป้องกันงบบานปลาย',
      theme: THEMES.home,
      sheetName: 'งบต่อเติมและตกแต่งบ้าน',
      subtitle: 'กรอกงบประมาณ ค่าวัสดุ และค่าแรงช่างจริง เพื่อดูส่วนต่างงบทันที',
      columns: [
        { header: 'โซน / ห้อง', width: 15, align: 'center', isInput: true },
        { header: 'รายการงาน/วัสดุ', width: 28, isInput: true },
        { header: 'งบตั้งไว้', width: 14, align: 'right', numFmt: '#,##0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'ค่าวัสดุจริง', width: 14, align: 'right', numFmt: '#,##0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'ค่าแรงช่างจริง', width: 14, align: 'right', numFmt: '#,##0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'รวมจ่ายจริง', width: 14, align: 'right', numFmt: '#,##0', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'คงเหลือ/(เกิน)', width: 14, align: 'right', numFmt: '#,##0;(#,##0);"-"', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'สถานะ', width: 13, align: 'center', isFormula: true },
      ],
      rows: [
        ['ห้องครัว', 'เคาน์เตอร์ครัวปูน + ท็อปหินแกรนิต', 65000, 42000, 21000],
        ['ห้องครัว', 'ฮู้ดดูดควัน + เตาแก๊ส + ซิงก์ล้างจาน', 28000, 24500, 3000],
        ['ห้องน้ำ', 'กระเบื้องปูพื้น-ผนัง + สุขภัณฑ์', 48000, 31000, 19500],
        ['ห้องนั่งเล่น', 'ฝ้าเพดานฉาบเรียบ + ไฟดาวน์ไลต์ LED', 35000, 16500, 15000],
        ['ห้องนอน', 'บิลต์อินตู้เสื้อผ้า + ผ้าม่าน 2 ชั้น', 72000, 49000, 21500],
        ['ภายนอก', 'หลังคาโรงจอดรถเมทัลชีท PU โฟม', 55000, 34000, 18000],
      ].map(([z, item, bud, mat, lab], i) => {
        const r = 5 + i;
        return [z, item, bud, mat, lab, fx(`D${r}+E${r}`), fx(`C${r}-F${r}`), fx(`IF(G${r}<0,"เกินงบ!","ในงบ")`)];
      }),
      formulasUsed: [['=วัสดุ+ค่าแรง', 'รวมต้นทุนจ่ายจริงแต่ละรายการ'], ['=IF(G<0,"เกินงบ!","ในงบ")', 'แจ้งเตือนงบบานปลาย']],
    });
  }

  if (id === 'res-4') {
    return renderSpec({
      filename: 'Home_Chore_Schedule.xlsx',
      title: 'ตารางจัดระเบียบงานบ้านและการทำความสะอาด (Home Chore Schedule)',
      category: 'ที่อยู่อาศัย / บุคคลทั่วไป',
      description: 'แบ่งเวรงานบ้านประจำวัน/สัปดาห์สำหรับสมาชิกในครอบครัว พร้อมคำนวณ % งานที่ทำสำเร็จ',
      theme: THEMES.home,
      sheetName: 'ตารางเวรงานบ้าน',
      subtitle: 'ใส่ ✓ (หรือ Y) เมื่อทำงานบ้านเสร็จในแต่ละวัน ระบบนับคะแนนความขยันอัตโนมัติ',
      columns: [
        { header: 'พื้นที่', width: 14, align: 'center' },
        { header: 'รายการงานบ้าน', width: 26, isInput: true },
        { header: 'ผู้รับผิดชอบ', width: 14, align: 'center', isInput: true },
        { header: 'ความถี่', width: 12, align: 'center' },
        { header: 'เป้า/สัปดาห์', width: 12, align: 'center', numFmt: '0', isInput: true },
        { header: 'ทำจริง (ครั้ง)', width: 13, align: 'center', numFmt: '0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: '% สำเร็จ', width: 12, align: 'right', numFmt: '0%', isFormula: true, totalFormula: (c, f, l) => fx(`AVERAGE(${c}${f}:${c}${l})`) },
      ],
      rows: [
        ['ห้องครัว', 'ล้างจานและเช็ดเคาน์เตอร์ครัว', 'พ่อ / แม่', 'ทุกวัน', 7, 7],
        ['ห้องนั่งเล่น', 'กวาด-ดูดฝุ่น-ถูพื้นบ้าน', 'ลูกชาย', 'สัปดาห์ละ 3', 3, 3],
        ['ห้องน้ำ', 'ขัดล้างห้องน้ำและเติมสบู่', 'พ่อ', 'สัปดาห์ละ 1', 1, 1],
        ['ซักรีด', 'ซักผ้า ตากผ้า และพับเก็บ', 'แม่', 'สัปดาห์ละ 2', 2, 2],
        ['รอบบ้าน', 'ทิ้งขยะและรดน้ำต้นไม้', 'ลูกสาว', 'ทุกวัน', 7, 6],
      ].map(([area, task, who, freq, tgt, act], i) => {
        const r = 5 + i;
        return [area, task, who, freq, tgt, act, fx(`MIN(1,IFERROR(F${r}/E${r},0))`)];
      }),
      formulasUsed: [['=MIN(1,ทำจริง/เป้า)', 'คำนวณเปอร์เซ็นต์ความสำเร็จรายสัปดาห์']],
    });
  }

  if (id === 'res-5') {
    return renderSpec({
      filename: 'Home_Inventory_Log.xlsx',
      title: 'สมุดทะเบียนทรัพย์สินและของมีค่าในบ้าน (Home Inventory for Insurance)',
      category: 'ที่อยู่อาศัย / บุคคลทั่วไป',
      description: 'บันทึกเครื่องใช้ไฟฟ้า เฟอร์นิเจอร์ เลข Serial Number และมูลค่าเพื่อใช้เคลมประกันอัคคีภัย/โจรกรรม',
      theme: THEMES.home,
      sheetName: 'ทะเบียนทรัพย์สินในบ้าน',
      subtitle: 'เก็บรวบรวม Serial No., วันที่ซื้อ และมูลค่าทดแทนปัจจุบัน',
      columns: [
        { header: 'ห้อง', width: 13, align: 'center', isInput: true },
        { header: 'รายการทรัพย์สิน / ยี่ห้อ', width: 28, isInput: true },
        { header: 'Serial Number', width: 16, align: 'center', isInput: true },
        { header: 'ปีที่ซื้อ', width: 10, align: 'center', isInput: true },
        { header: 'จำนวน', width: 9, align: 'center', numFmt: '0', isInput: true },
        { header: 'ราคาซื้อ/ชิ้น', width: 14, align: 'right', numFmt: '#,##0', isInput: true },
        { header: 'มูลค่ารวม', width: 15, align: 'right', numFmt: '#,##0', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'มูลค่าประกันแนะนำ', width: 16, align: 'right', numFmt: '#,##0', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
      ],
      rows: [
        ['ห้องนั่งเล่น', 'LG OLED TV 65 นิ้ว', 'SN-LG650091', 2025, 1, 54900],
        ['ห้องนั่งเล่น', 'โซฟาหนังแท้ 3 ที่นั่ง', 'SN-SF33201', 2024, 1, 42000],
        ['ห้องครัว', 'ตู้เย็น Side-by-Side 20 คิว', 'SN-SM99102', 2024, 1, 32900],
        ['ห้องทำงาน', 'MacBook Pro 14" + จอ 27"', 'SN-AP88123', 2025, 1, 78500],
        ['ห้องนอน', 'เครื่องปรับอากาศ Inverter 18000 BTU', 'SN-DK44120', 2024, 2, 26500],
        ['ตู้เซฟ', 'ทองคำแท่ง / นาฬิกาสะสม', 'CERT-2023', 2023, 1, 185000],
      ].map(([rm, item, sn, yr, qty, pr], i) => {
        const r = 5 + i;
        return [rm, item, sn, yr, qty, pr, fx(`E${r}*F${r}`), fx(`ROUND(G${r}*0.9,0)`)];
      }),
      formulasUsed: [['=จำนวน*ราคาซื้อ', 'คำนวณมูลค่าทรัพย์สินรวมในบ้าน']],
    });
  }

  // ==================== CALENDAR (cal-1..5) ====================
  if (id === 'cal-1') {
    return renderSpec({
      filename: '2025_Calendar_Thai_Holidays.xlsx',
      title: 'ปฏิทินวันหยุดราชการไทยประจำปี (Thai Holidays & Annual Calendar)',
      category: 'ปฏิทิน',
      description: 'รวบรวมวันหยุดนักขัตฤกษ์ไทย 12 เดือน พร้อมคำนวณวันทำงานสุทธิต่อเดือน (NETWORKDAYS)',
      theme: THEMES.calendar,
      sheetName: 'สรุปวันทำงาน 12 เดือน',
      subtitle: 'คำนวณวันทำงาน จ.-ศ. หักวันหยุดราชการในแต่ละเดือนด้วยสูตร Excel อัตโนมัติ',
      columns: [
        { header: 'เดือน', width: 15 },
        { header: 'จำนวนวันทั้งหมด', width: 15, align: 'center', numFmt: '0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'เสาร์-อาทิตย์', width: 14, align: 'center', numFmt: '0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'วันหยุดนักขัตฯ', width: 14, align: 'center', numFmt: '0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'วันทำงานสุทธิ', width: 14, align: 'center', numFmt: '0', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'ชม.ทำงาน (×8)', width: 14, align: 'center', numFmt: '#,##0', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'วันหยุดสำคัญประจำเดือน', width: 32 },
      ],
      rows: [
        ['มกราคม', 31, 8, 1, 'วันขึ้นปีใหม่ (1 ม.ค.)'],
        ['กุมภาพันธ์', 28, 8, 1, 'วันมาฆบูชา'],
        ['มีนาคม', 31, 10, 0, '-'],
        ['เมษายน', 30, 8, 4, 'วันจักรี + สงกรานต์ (13-15 เม.ย.)'],
        ['พฤษภาคม', 31, 9, 3, 'วันแรงงาน + ฉัตรมงคล + วิสาขบูชา'],
        ['มิถุนายน', 30, 9, 1, 'วันเฉลิมฯ พระราชินี (3 มิ.ย.)'],
        ['กรกฎาคม', 31, 8, 2, 'วันอาสาฬหบูชา + วันเฉลิมฯ ร.10'],
        ['สิงหาคม', 31, 10, 1, 'วันแม่แห่งชาติ (12 ส.ค.)'],
        ['กันยายน', 30, 8, 0, '-'],
        ['ตุลาคม', 31, 8, 2, 'วันนวมินทรมหาราช + วันปิยมหาราช'],
        ['พฤศจิกายน', 30, 10, 0, '-'],
        ['ธันวาคม', 31, 8, 3, 'วันพ่อ + รัฐธรรมนูญ + สิ้นปี'],
      ].map(([m, tot, wk, hol, note], i) => {
        const r = 5 + i;
        return [m, tot, wk, hol, fx(`B${r}-C${r}-D${r}`), fx(`E${r}*8`), note];
      }),
      formulasUsed: [['=วันทั้งหมด-ส.อา.-นักขัตฯ', 'คำนวณวันทำงานสุทธิรายเดือน'], ['=วันทำงาน*8', 'คำนวณชั่วโมงทำงานมาตรฐาน']],
    });
  }

  if (id === 'cal-2') {
    return renderSpec({
      filename: 'Social_Media_Content_Calendar.xlsx',
      title: 'ปฏิทินวางแผนคอนเทนต์โซเชียลมีเดีย (Content Calendar Planner)',
      category: 'ปฏิทิน',
      description: 'วางแผนโพสต์ Facebook, TikTok, YouTube, LINE OA ติดตามสถานะผลิตและยอด Reach/Engagement',
      theme: THEMES.calendar,
      sheetName: 'Content Calendar',
      subtitle: 'คำนวณ Engagement Rate (%) อัตโนมัติจากยอด Reach และ Interaction',
      columns: [
        { header: 'วันโพสต์', width: 12, align: 'center', isInput: true },
        { header: 'แพลตฟอร์ม', width: 13, align: 'center', isInput: true },
        { header: 'รูปแบบ', width: 13, align: 'center', isInput: true },
        { header: 'หัวข้อคอนเทนต์ / Hook', width: 32, isInput: true },
        { header: 'สถานะ', width: 13, align: 'center', isInput: true },
        { header: 'Reach', width: 12, align: 'right', numFmt: '#,##0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'Like/Share/Save', width: 14, align: 'right', numFmt: '#,##0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'Eng. Rate %', width: 12, align: 'right', numFmt: '0.00%', isFormula: true, totalFormula: (_c, f, l) => fx(`IFERROR(SUM(G${f}:G${l})/SUM(F${f}:F${l}),0)`) },
      ],
      rows: [
        ['2026-12-01', 'TikTok', 'Short Video', '3 สูตร Excel ที่ HR ต้องรู้ก่อนปี 2570', 'เผยแพร่แล้ว', 42500, 3180, fx('IFERROR(G5/F5,0)')],
        ['2026-12-03', 'Facebook', 'Carousel', 'สรุปกองทุนสงเคราะห์ลูกจ้าง 1 ม.ค. 70', 'เผยแพร่แล้ว', 28400, 1950, fx('IFERROR(G6/F6,0)')],
        ['2026-12-05', 'YouTube', 'Tutorial', 'สอนสร้าง KPI Dashboard ใน 10 นาที', 'เผยแพร่แล้ว', 15200, 1120, fx('IFERROR(G7/F7,0)')],
        ['2026-12-08', 'LINE OA', 'Broadcast', 'แจกฟรี! ไฟล์คำนวณโบนัส & ภาษีปลายปี', 'รอเผยแพร่', 8600, 940, fx('IFERROR(G8/F8,0)')],
        ['2026-12-12', 'TikTok', 'Short Video', 'วิธีคำนวณ OT 1.5x / 2x / 3x ไม่ให้พลาด', 'กำลังตัดต่อ', 0, 0, fx('IFERROR(G9/F9,0)')],
      ],
      formulasUsed: [['=IFERROR(Engagement/Reach,0)', 'คำนวณ Engagement Rate % อัตโนมัติ']],
    });
  }

  if (id === 'cal-3') {
    return renderSpec({
      filename: 'Marketing_Campaign_Planner.xlsx',
      title: 'ปฏิทินวางแผนการตลาดและแคมเปญ (Marketing Campaign Calendar)',
      category: 'ปฏิทิน',
      description: 'วางแผนแคมเปญ 11.11 / 12.12 / ปีใหม่ คำนวณ ROAS (ผลตอบแทนค่าโฆษณา) และต้นทุนต่อออเดอร์ (CPA)',
      theme: THEMES.calendar,
      sheetName: 'แผนแคมเปญการตลาด',
      subtitle: 'คำนวณ ROAS = ยอดขาย ÷ งบโฆษณา และ CPA = งบโฆษณา ÷ ออเดอร์ อัตโนมัติ',
      columns: [
        { header: 'ชื่อแคมเปญ', width: 24, isInput: true },
        { header: 'ช่วงเวลา', width: 15, align: 'center', isInput: true },
        { header: 'ช่องทางหลัก', width: 14, align: 'center', isInput: true },
        { header: 'งบโฆษณา (฿)', width: 14, align: 'right', numFmt: '#,##0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'ออเดอร์', width: 10, align: 'center', numFmt: '#,##0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'ยอดขายจริง (฿)', width: 15, align: 'right', numFmt: '#,##0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'ROAS (เท่า)', width: 12, align: 'center', numFmt: '0.00"x"', isFormula: true, totalFormula: (_c, f, l) => fx(`IFERROR(SUM(F${f}:F${l})/SUM(D${f}:D${l}),0)`) },
        { header: 'CPA (฿/บิล)', width: 13, align: 'right', numFmt: '#,##0', isFormula: true },
      ],
      rows: [
        ['Payday Mid-Year Sale', '25-31 ก.ค.', 'Facebook Ads', 25000, 145, 118500],
        ['9.9 Super Mega Deal', '7-11 ก.ย.', 'Shopee/TikTok', 40000, 310, 248000],
        ['11.11 Big Festival', '9-13 พ.ย.', 'Multi-Channel', 65000, 520, 442000],
        ['12.12 Year-End Tax Kit', '10-15 ธ.ค.', 'Google/LINE', 45000, 340, 295000],
      ].map(([nm, pd, ch, ad, ord, rev], i) => {
        const r = 5 + i;
        return [nm, pd, ch, ad, ord, rev, fx(`IFERROR(F${r}/D${r},0)`), fx(`IFERROR(D${r}/E${r},0)`)];
      }),
      formulasUsed: [['=ยอดขาย/งบแอด', 'คำนวณ ROAS (Return on Ad Spend)'], ['=งบแอด/ออเดอร์', 'คำนวณ CPA ต่อคำสั่งซื้อ']],
    });
  }

  if (id === 'cal-4') {
    return renderSpec({
      filename: 'Weekly_Appointment_Calendar.xlsx',
      title: 'ปฏิทินนัดหมายและการประชุมประจำสัปดาห์ (Weekly Appointment Schedule)',
      category: 'ปฏิทิน',
      description: 'จัดตารางเวลารายชั่วโมง 08:00–18:00 น. พร้อมนับจำนวนชั่วโมงประชุมในแต่ละวัน',
      theme: THEMES.calendar,
      sheetName: 'ตารางนัดหมายสัปดาห์',
      subtitle: 'กรอกหัวข้อประชุม/ลิงก์ Zoom ในแต่ละช่วงเวลา สูตรด้านล่างนับจำนวนสล็อตที่มีนัดอัตโนมัติ',
      columns: [
        { header: 'เวลา', width: 13, align: 'center' },
        ...['จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์'].map((d) => ({
          header: d,
          width: 21,
          isInput: true,
          totalFormula: (c: string, f: number, l: number) => fx(`COUNTA(${c}${f}:${c}${l})&" นัด"`),
        })),
      ],
      rows: [
        ['08:00-09:00', 'วางแผนงานสัปดาห์', '', 'เช็กอีเมลลูกค้า', '', 'เคลียร์เอกสารด่วน'],
        ['09:00-10:00', 'Weekly Standup (Zoom)', 'รีวิว KPI ทีมขาย', 'ประชุมฝ่าย IT', 'สรุปงบการเงิน', '1-on-1 Coaching'],
        ['10:00-11:00', 'พบลูกค้า บจก. ABC', '', 'วางแผนแคมเปญ', 'ตรวจรับระบบ', ''],
        ['11:00-12:00', '', 'สัมภาษณ์ผู้สมัคร', '', 'สัมภาษณ์ผู้สมัคร', 'สรุปยอดสัปดาห์'],
        ['13:00-14:00', 'Focus Work', 'ประชุมซัพพลายเออร์', 'อบรมออนไลน์', 'Focus Work', 'Demo ลูกค้าใหม่'],
        ['14:00-15:00', 'ติดตามใบเสนอราคา', '', 'ตรวจเอกสาร ISO', '', ''],
        ['15:00-16:00', '', 'รีวิวคอนเทนต์', '', 'ประชุมผู้บริหาร', 'ส่งรายงานสัปดาห์'],
        ['16:00-17:00', 'อัปเดต Task Board', 'ตอบ LINE ลูกค้า', 'สรุป Action Items', '', 'วางแผนสัปดาห์หน้า'],
      ],
      totalLabel: 'จำนวนสล็อตมีนัด',
      formulasUsed: [['=COUNTA(B5:B12)', 'นับจำนวนนัดหมายในแต่ละวันอัตโนมัติ']],
    });
  }

  if (id === 'cal-5') {
    return renderSpec({
      filename: 'Daily_Habit_Tracker_2025.xlsx',
      title: 'ปฏิทินติดตามการสร้างอุปนิสัยประจำวัน (Daily Habit Tracker)',
      category: 'ปฏิทิน',
      description: 'ติดตามนิสัยดี 14 วัน/รอบ (พิมพ์ 1 เมื่อทำสำเร็จ) คำนวณ % ความต่อเนื่องอัตโนมัติ',
      theme: THEMES.calendar,
      sheetName: 'Habit Tracker',
      subtitle: 'พิมพ์เลข 1 ในวันที่ทำสำเร็จ (หรือเว้นว่าง) — ระบบคำนวณ % ความสม่ำเสมอทันที',
      columns: [
        { header: 'อุปนิสัย / เป้าหมาย', width: 24, isInput: true },
        ...Array.from({ length: 10 }, (_, i) => ({ header: `D${i + 1}`, width: 6, align: 'center' as const, numFmt: '0', isInput: true })),
        { header: 'ทำได้ (วัน)', width: 11, align: 'center', numFmt: '0', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: '% สำเร็จ', width: 11, align: 'right', numFmt: '0%', isFormula: true, totalFormula: (c, f, l) => fx(`AVERAGE(${c}${f}:${c}${l})`) },
        { header: 'แถบความคืบหน้า', width: 16, isFormula: true },
      ],
      rows: [
        ['ดื่มน้ำวันละ 2 ลิตร', 1, 1, 1, 1, 0, 1, 1, 1, 1, 1],
        ['ออกกำลังกาย 30 นาที', 1, 0, 1, 1, 0, 1, 0, 1, 1, 1],
        ['อ่านหนังสือ 20 หน้า', 1, 1, 1, 0, 1, 1, 1, 1, 0, 1],
        ['นอนก่อน 23:00 น.', 0, 1, 1, 1, 1, 0, 0, 1, 1, 1],
        ['ไม่ดื่มน้ำหวาน/ชานม', 1, 1, 0, 1, 1, 1, 1, 0, 1, 1],
        ['จดรายรับ-รายจ่าย', 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
      ].map((vals, i) => {
        const r = 5 + i;
        return [...vals, fx(`SUM(B${r}:K${r})`), fx(`L${r}/10`), fx(`REPT("█",L${r})`)];
      }),
      formulasUsed: [['=SUM(B:K)', 'นับจำนวนวันที่ทำนิสัยสำเร็จ'], ['=REPT("█",L)', 'สร้างแถบความคืบหน้าในเซลล์']],
    });
  }

  // ==================== HEALTH (hlt-1..5) ====================
  if (id === 'hlt-1') {
    return renderSpec({
      filename: 'BMI_BMR_TDEE_Calculator.xlsx',
      title: 'คำนวณดัชนีมวลกาย BMI และแคลอรี่ BMR / TDEE (Health Calculator)',
      category: 'สุขภาพ',
      description: 'คำนวณ BMI ตามเกณฑ์คนเอเชีย, BMR (สูตร Mifflin-St Jeor) และ TDEE พร้อมแคลอรี่ลด/เพิ่มน้ำหนัก',
      theme: THEMES.health,
      sheetName: 'คำนวณ BMI BMR TDEE',
      subtitle: 'ตัวคูณกิจกรรม: 1.2=นั่งทำงาน | 1.375=เบา | 1.55=ปานกลาง | 1.725=หนัก',
      columns: [
        { header: 'ชื่อ', width: 16, isInput: true },
        { header: 'เพศ (M/F)', width: 10, align: 'center', isInput: true },
        { header: 'อายุ (ปี)', width: 10, align: 'center', numFmt: '0', isInput: true },
        { header: 'น้ำหนัก (กก.)', width: 13, align: 'right', numFmt: '0.0', isInput: true },
        { header: 'ส่วนสูง (ซม.)', width: 13, align: 'right', numFmt: '0.0', isInput: true },
        { header: 'BMI', width: 9, align: 'center', numFmt: '0.0', isFormula: true },
        { header: 'เกณฑ์เอเชีย', width: 14, align: 'center', isFormula: true },
        { header: 'BMR (kcal)', width: 12, align: 'right', numFmt: '#,##0', isFormula: true },
        { header: 'ตัวคูณกิจกรรม', width: 12, align: 'center', numFmt: '0.000', isInput: true },
        { header: 'TDEE (kcal)', width: 12, align: 'right', numFmt: '#,##0', isFormula: true },
        { header: 'ลดน้ำหนัก (-500)', width: 14, align: 'right', numFmt: '#,##0', isFormula: true },
      ],
      rows: [
        ['สมชาย', 'M', 32, 72, 174, 1.55],
        ['วิจิตรา', 'F', 28, 54, 162, 1.375],
        ['ธนาพงศ์', 'M', 36, 86, 172, 1.2],
        ['พิมพ์ชนก', 'F', 30, 47, 164, 1.375],
      ].map(([nm, sx, age, w, h, act], i) => {
        const r = 5 + i;
        return [
          nm, sx, age, w, h,
          fx(`ROUND(D${r}/((E${r}/100)^2),1)`),
          fx(`IF(F${r}<18.5,"น้ำหนักน้อย",IF(F${r}<23,"ปกติ (สมส่วน)",IF(F${r}<25,"ท้วม",IF(F${r}<30,"อ้วนระดับ 1","อ้วนระดับ 2"))))`),
          fx(`ROUND(10*D${r}+6.25*E${r}-5*C${r}+IF(B${r}="M",5,-161),0)`),
          act,
          fx(`ROUND(H${r}*I${r},0)`),
          fx(`MAX(1200,J${r}-500)`),
        ];
      }),
      formulasUsed: [['=น้ำหนัก/(ส่วนสูงม.^2)', 'สูตรคำนวณ BMI มาตรฐาน'], ['=10W+6.25H-5A+5/-161', 'สูตร Mifflin-St Jeor คำนวณ BMR']],
    });
  }

  if (id === 'hlt-2') {
    return renderSpec({
      filename: 'Daily_Meal_Calorie_Diary.xlsx',
      title: 'บันทึกอาหารและแคลอรี่ประจำวัน (Daily Meal & Macro Diary)',
      category: 'สุขภาพ',
      description: 'จดบันทึกอาหารแต่ละมื้อ คำนวณแคลอรี่รวมจากโปรตีน (×4) คาร์บ (×4) และไขมัน (×9) เทียบเป้า 1,800 kcal',
      theme: THEMES.health,
      sheetName: 'บันทึกอาหารรายวัน',
      subtitle: 'เป้าหมายประจำวัน: 1,800 kcal | โปรตีน 130g | สูตรคำนวณ kcal จาก Macros อัตโนมัติ',
      columns: [
        { header: 'มื้ออาหาร', width: 13, align: 'center', isInput: true },
        { header: 'เมนูอาหาร', width: 28, isInput: true },
        { header: 'โปรตีน (g)', width: 12, align: 'right', numFmt: '0.0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'คาร์บ (g)', width: 11, align: 'right', numFmt: '0.0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'ไขมัน (g)', width: 11, align: 'right', numFmt: '0.0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'แคลอรี่ (kcal)', width: 14, align: 'right', numFmt: '#,##0', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: '% ของเป้า (1800)', width: 15, align: 'right', numFmt: '0.0%', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
      ],
      rows: [
        ['มื้อเช้า', 'ไข่ต้ม 2 ฟอง + ขนมปังโฮลวีต 2 แผ่น + กาแฟดำ', 18, 32, 11],
        ['มื้อเที่ยง', 'ข้าวไรซ์เบอร์รี + อกไก่ย่าง + ผัดผัก', 42, 58, 12],
        ['ของว่าง', 'กรีกโยเกิร์ต + อัลมอนด์ 10 เม็ด', 15, 14, 9],
        ['มื้อเย็น', 'แซลมอนย่าง + สลัดผัก + มันหวาน', 36, 38, 16],
        ['หลังออกกำลัง', 'เวย์โปรตีน 1 สกู๊ป', 24, 3, 1.5],
      ].map(([ml, mn, p, cb, ft], i) => {
        const r = 5 + i;
        return [ml, mn, p, cb, ft, fx(`ROUND(C${r}*4+D${r}*4+E${r}*9,0)`), fx(`IFERROR(F${r}/1800,0)`)];
      }),
      formulasUsed: [['=P*4+C*4+F*9', 'คำนวณพลังงานแคลอรี่จากสารอาหารหลัก (Macros)']],
    });
  }

  if (id === 'hlt-3') {
    return renderSpec({
      filename: 'Blood_Pressure_Log.xlsx',
      title: 'ตารางบันทึกความดันโลหิตและชีพจร (Blood Pressure & Pulse Log)',
      category: 'สุขภาพ',
      description: 'บันทึกค่าความดันตัวบน (SYS) ตัวล่าง (DIA) และชีพจร พร้อมแปลผลระดับความดันอัตโนมัติสำหรับพบแพทย์',
      theme: THEMES.health,
      sheetName: 'บันทึกความดันโลหิต',
      subtitle: 'เกณฑ์อ้างอิง: ปกติ <120/80 | เริ่มสูง 120-129/<80 | สูงระดับ 1: 130-139/80-89 | สูงระดับ 2: >=140/90',
      columns: [
        { header: 'วันที่', width: 12, align: 'center', isInput: true },
        { header: 'เวลา', width: 10, align: 'center', isInput: true },
        { header: 'ตัวบน SYS (mmHg)', width: 16, align: 'center', numFmt: '0', isInput: true, totalFormula: (c, f, l) => fx(`AVERAGE(${c}${f}:${c}${l})`) },
        { header: 'ตัวล่าง DIA (mmHg)', width: 16, align: 'center', numFmt: '0', isInput: true, totalFormula: (c, f, l) => fx(`AVERAGE(${c}${f}:${c}${l})`) },
        { header: 'ชีพจร (bpm)', width: 13, align: 'center', numFmt: '0', isInput: true, totalFormula: (c, f, l) => fx(`AVERAGE(${c}${f}:${c}${l})`) },
        { header: 'แปลผลอัตโนมัติ', width: 18, align: 'center', isFormula: true },
        { header: 'อาการ / การทานยา', width: 26, isInput: true },
      ],
      rows: [
        ['2026-12-01', '07:30', 118, 76, 68, 'ปกติ / ทานยาหลังอาหาร'],
        ['2026-12-02', '07:45', 124, 79, 71, 'ปกติ'],
        ['2026-12-03', '07:30', 132, 84, 74, 'นอนดึกเล็กน้อย'],
        ['2026-12-04', '07:30', 142, 91, 78, 'ปวดศีรษะเบาๆ พักผ่อน'],
        ['2026-12-05', '07:30', 121, 77, 69, 'ปกติ หลังออกกำลังกาย'],
        ['2026-12-06', '07:40', 116, 74, 66, 'ปกติ สดชื่น'],
      ].map(([dt, tm, sys, dia, pul, nt], i) => {
        const r = 5 + i;
        return [dt, tm, sys, dia, pul, fx(`IF(OR(C${r}>=140,D${r}>=90),"สูงระดับ 2 (พบแพทย์)",IF(OR(C${r}>=130,D${r}>=80),"สูงระดับ 1",IF(C${r}>=120,"เริ่มสูง","ปกติ")))`), nt];
      }),
      totalLabel: 'ค่าเฉลี่ยรวม',
      formulasUsed: [['=IF(OR(SYS>=140,DIA>=90),...)', 'แปลผลระดับความดันโลหิตอัตโนมัติ']],
    });
  }

  if (id === 'hlt-4') {
    return renderSpec({
      filename: 'Blood_Glucose_Tracker.xlsx',
      title: 'บันทึกระดับน้ำตาลในเลือด (Blood Glucose Tracker)',
      category: 'สุขภาพ',
      description: 'จดค่าน้ำตาลปลายนิ้ว (mg/dL) ก่อนและหลังอาหาร พร้อมประมาณการค่าเฉลี่ยน้ำตาลสะสม eA1C (%)',
      theme: THEMES.health,
      sheetName: 'บันทึกค่าน้ำตาลในเลือด',
      subtitle: 'สูตรประมาณการ eA1C (%) = (ค่าเฉลี่ยน้ำตาล + 46.7) ÷ 28.7 | เป้าหมายก่อนอาหาร: 80-130 mg/dL',
      columns: [
        { header: 'วันที่', width: 12, align: 'center', isInput: true },
        { header: 'ก่อนอาหารเช้า', width: 14, align: 'center', numFmt: '0', isInput: true, totalFormula: (c, f, l) => fx(`AVERAGE(${c}${f}:${c}${l})`) },
        { header: 'หลังเช้า 2 ชม.', width: 14, align: 'center', numFmt: '0', isInput: true, totalFormula: (c, f, l) => fx(`AVERAGE(${c}${f}:${c}${l})`) },
        { header: 'หลังเที่ยง 2 ชม.', width: 15, align: 'center', numFmt: '0', isInput: true, totalFormula: (c, f, l) => fx(`AVERAGE(${c}${f}:${c}${l})`) },
        { header: 'ก่อนนอน', width: 12, align: 'center', numFmt: '0', isInput: true, totalFormula: (c, f, l) => fx(`AVERAGE(${c}${f}:${c}${l})`) },
        { header: 'เฉลี่ย/วัน', width: 12, align: 'center', numFmt: '0.0', isFormula: true, totalFormula: (c, f, l) => fx(`AVERAGE(${c}${f}:${c}${l})`) },
        { header: 'Est. eA1C (%)', width: 13, align: 'center', numFmt: '0.0"%"', isFormula: true },
        { header: 'สถานะเช้า', width: 14, align: 'center', isFormula: true },
      ],
      rows: [
        ['2026-12-01', 98, 134, 142, 112],
        ['2026-12-02', 105, 145, 138, 118],
        ['2026-12-03', 94, 128, 132, 108],
        ['2026-12-04', 112, 156, 148, 124],
        ['2026-12-05', 99, 131, 135, 110],
      ].map(([dt, b1, b2, l2, bed], i) => {
        const r = 5 + i;
        return [dt, b1, b2, l2, bed, fx(`AVERAGE(B${r}:E${r})`), fx(`ROUND((F${r}+46.7)/28.7,1)`), fx(`IF(B${r}<70,"ต่ำ!",IF(B${r}<=100,"ปกติ",IF(B${r}<=125,"เสี่ยง/คุมอาหาร","สูง")))`)];
      }),
      totalLabel: 'ค่าเฉลี่ยรวม',
      formulasUsed: [['=(Avg+46.7)/28.7', 'ประมาณการน้ำตาลสะสม eA1C (%)']],
    });
  }

  if (id === 'hlt-5') {
    return renderSpec({
      filename: 'Sleep_Quality_Log.xlsx',
      title: 'ตารางบันทึกการนอนหลับและคุณภาพการนอน (Sleep Quality & Hours Log)',
      category: 'สุขภาพ',
      description: 'จดเวลานอน-ตื่น คำนวณชั่วโมงนอนเทียบเป้าหมาย 7.5 ชม./คืน และ Sleep Debt สะสม',
      theme: THEMES.health,
      sheetName: 'บันทึกการนอนหลับ',
      subtitle: 'เป้าหมายการนอน: 7.5 ชม./คืน — คำนวณส่วนต่าง (Sleep Debt) อัตโนมัติ',
      columns: [
        { header: 'วันที่', width: 12, align: 'center', isInput: true },
        { header: 'เข้านอน', width: 11, align: 'center', isInput: true },
        { header: 'ตื่นนอน', width: 11, align: 'center', isInput: true },
        { header: 'นอนจริง (ชม.)', width: 13, align: 'center', numFmt: '0.0', isInput: true, totalFormula: (c, f, l) => fx(`AVERAGE(${c}${f}:${c}${l})`) },
        { header: 'เป้าหมาย (ชม.)', width: 13, align: 'center', numFmt: '0.0', isInput: true },
        { header: 'ขาด/เกิน (ชม.)', width: 13, align: 'center', numFmt: '+0.0;-0.0;0.0', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'คุณภาพ (/5)', width: 12, align: 'center', numFmt: '0', isInput: true, totalFormula: (c, f, l) => fx(`AVERAGE(${c}${f}:${c}${l})`) },
        { header: 'ประเมินผล', width: 14, align: 'center', isFormula: true },
      ],
      rows: [
        ['2026-12-01', '22:45', '06:30', 7.75, 7.5, 5],
        ['2026-12-02', '23:30', '06:30', 7.0, 7.5, 4],
        ['2026-12-03', '00:15', '06:30', 6.25, 7.5, 3],
        ['2026-12-04', '22:30', '06:30', 8.0, 7.5, 5],
        ['2026-12-05', '23:15', '06:45', 7.5, 7.5, 4],
        ['2026-12-06', '23:00', '07:30', 8.5, 7.5, 5],
        ['2026-12-07', '22:45', '06:45', 8.0, 7.5, 5],
      ].map(([dt, bed, wk, hrs, tgt, q], i) => {
        const r = 5 + i;
        return [dt, bed, wk, hrs, tgt, fx(`D${r}-E${r}`), q, fx(`IF(D${r}>=7.5,"เพียงพอ (ดีมาก)",IF(D${r}>=6.5,"พอใช้","นอนน้อย!"))`)];
      }),
      totalLabel: 'เฉลี่ย / ผลต่างสะสม',
      formulasUsed: [['=D-E', 'คำนวณหนี้การนอน (Sleep Debt) สะสม']],
    });
  }

  return null;
}
