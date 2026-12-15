import {
  addGuideSheet,
  buildDashboardSheet,
  buildStructuredSheet,
  createBaseWorkbook,
  finalizeWorkbook,
  fx,
  THEMES,
} from './libraryExcelHelpers.ts';
import { GeneratedTemplateResult, XLSX_MIME } from './libraryHrAndEmpBuilders.ts';

function out(filename: string, buffer: Buffer): GeneratedTemplateResult {
  return { filename, mimeType: XLSX_MIME, buffer };
}

export async function buildBusinessTemplate(id: string): Promise<GeneratedTemplateResult | null> {
  // ==================== FINANCE (fin-1..6) ====================
  if (id === 'fin-1') {
    const t = THEMES.finance;
    const wb = createBaseWorkbook('บัญชีรายรับ-รายจ่ายส่วนบุคคลรายเดือน', 'Personal Finance');
    const tx = buildStructuredSheet(wb, {
      sheetName: 'บันทึกรายรับ-รายจ่าย',
      bannerTitle: 'บัญชีรายรับ-รายจ่ายส่วนบุคคลรายเดือน (Monthly Expense Tracker)',
      bannerSubtitle: 'กรอกรายการในช่องสีครีม ระบบคำนวณยอดคงเหลือสะสมและสรุปตามหมวดหมู่บน Dashboard อัตโนมัติ',
      columns: [
        { header: 'วันที่', width: 12, align: 'center', isInput: true },
        { header: 'ประเภท', width: 11, align: 'center', isInput: true },
        { header: 'หมวดหมู่', width: 16, align: 'center', isInput: true },
        { header: 'รายละเอียดรายการ', width: 28, isInput: true },
        { header: 'ช่องทาง', width: 12, align: 'center', isInput: true },
        { header: 'รายรับ (บาท)', width: 14, align: 'right', numFmt: '#,##0.00', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'รายจ่าย (บาท)', width: 14, align: 'right', numFmt: '#,##0.00', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'คงเหลือสะสม', width: 15, align: 'right', numFmt: '#,##0.00', isFormula: true },
      ],
      rows: [
        ['2026-12-01', 'รายรับ', 'เงินเดือน', 'เงินเดือนประจำเดือน ธ.ค.', 'โอนธนาคาร', 45000, 0, fx('F5-G5')],
        ['2026-12-02', 'รายจ่าย', 'ที่อยู่อาศัย', 'ค่าเช่าคอนโด / ผ่อนบ้าน', 'โอนธนาคาร', 0, 12000, fx('H5+F6-G6')],
        ['2026-12-03', 'รายจ่าย', 'อาหาร', 'ซื้อของสดและอาหารสัปดาห์ที่ 1', 'QR PromptPay', 0, 2450, fx('H6+F7-G7')],
        ['2026-12-05', 'รายจ่าย', 'สาธารณูปโภค', 'ค่าน้ำ ค่าไฟ ค่าอินเทอร์เน็ต', 'โอนธนาคาร', 0, 2890, fx('H7+F8-G8')],
        ['2026-12-08', 'รายรับ', 'รายได้เสริม', 'ค่าจ้างงานออกแบบฟรีแลนซ์', 'โอนธนาคาร', 8500, 0, fx('H8+F9-G9')],
        ['2026-12-10', 'รายจ่าย', 'เดินทาง', 'ค่าน้ำมันรถและทางด่วน', 'บัตรเครดิต', 0, 2200, fx('H9+F10-G10')],
        ['2026-12-14', 'รายจ่าย', 'ออม/ลงทุน', 'ออมกองทุนรวม DCA รายเดือน', 'หักอัตโนมัติ', 0, 6000, fx('H10+F11-G11')],
        ['2026-12-18', 'รายจ่าย', 'อาหาร', 'อาหารกลางวัน/มื้อพิเศษ', 'QR PromptPay', 0, 3100, fx('H11+F12-G12')],
        ['2026-12-22', 'รายจ่าย', 'สุขภาพ/ส่วนตัว', 'ฟิตเนสและของใช้ส่วนตัว', 'บัตรเครดิต', 0, 1850, fx('H12+F13-G13')],
        ['2026-12-26', 'รายจ่าย', 'เดินทาง', 'ค่าโดยสาร BTS / MRT', 'QR PromptPay', 0, 1150, fx('H13+F14-G14')],
      ],
      totalLabel: 'รวมทั้งเดือน',
    }, t);
    tx.ws.getRow(tx.totalRow).getCell(8).value = fx(`F${tx.totalRow}-G${tx.totalRow}`);
    const q = `'${tx.ws.name}'`;
    buildDashboardSheet(wb, {
      title: 'DASHBOARD สรุปรายรับ-รายจ่ายส่วนบุคคล',
      subtitle: 'วิเคราะห์สัดส่วนค่าใช้จ่ายและอัตราการออมประจำเดือนอัตโนมัติ',
      cards: [
        { label: 'รายรับรวม', value: fx(`SUM(${q}!F5:F14)`), numFmt: '#,##0.00" ฿"', sub: 'Total Income', accent: 'FF059669' },
        { label: 'รายจ่ายรวม', value: fx(`SUM(${q}!G5:G14)`), numFmt: '#,##0.00" ฿"', sub: 'Total Expense', accent: 'FFBE123C' },
        { label: 'คงเหลือสุทธิ', value: fx(`SUM(${q}!F5:F14)-SUM(${q}!G5:G14)`), numFmt: '#,##0.00" ฿"', sub: 'Net Cash Balance', accent: 'FF0F4C81' },
        { label: 'อัตราการออม/คงเหลือ', value: fx(`IFERROR((SUM(${q}!F5:F14)-SUM(${q}!G5:G14))/SUM(${q}!F5:F14),0)`), numFmt: '0.0%', sub: 'Savings Rate', accent: 'FFB45309' },
      ],
      summarySectionTitle: 'สรุปรายจ่ายแยกตามหมวดหมู่เทียบงบประมาณ',
      summaryHeaders: ['หมวดหมู่', 'งบประมาณ (บาท)', 'ใช้จริง (บาท)', 'คงเหลืองบ', 'สัดส่วน (%)', 'กราฟแท่ง'],
      summaryRows: [
        ['ที่อยู่อาศัย', 12000], ['อาหาร', 7500], ['สาธารณูปโภค', 3500],
        ['เดินทาง', 4000], ['ออม/ลงทุน', 6000], ['สุขภาพ/ส่วนตัว', 3000],
      ].map(([cat, bud], i) => {
        const r = 10 + i;
        return [
          cat, bud,
          fx(`SUMIF(${q}!$C$5:$C$14,A${r},${q}!$G$5:$G$14)`),
          fx(`B${r}-C${r}`),
          fx(`IFERROR(C${r}/SUM($C$10:$C$15),0)`),
          fx(`REPT("█",ROUND(E${r}*16,0))`),
        ];
      }),
      summaryAligns: ['left', 'right', 'right', 'right', 'right', 'left'],
      summaryNumFmts: [undefined, '#,##0', '#,##0', '#,##0', '0.0%', undefined],
      summaryTotalRow: ['รวมรายจ่ายทั้งหมด', fx('SUM(B10:B15)'), fx('SUM(C10:C15)'), fx('SUM(D10:D15)'), fx('SUM(E10:E15)'), ''],
    }, t);
    wb.worksheets[1].orderNo = 0;
    addGuideSheet(wb, {
      title: 'Monthly Income & Expense Tracker',
      category: 'การเงินและการบัญชี',
      description: 'บันทึกบัญชีรายรับ-รายจ่ายส่วนบุคคลรายวัน พร้อมสรุปงบประมาณและอัตราการออมอัตโนมัติ',
      sheetOverview: [['Dashboard สรุปผล', 'สรุปรายรับ รายจ่าย คงเหลือ และเทียบงบแต่ละหมวด'], ['บันทึกรายรับ-รายจ่าย', 'บันทึกรายการรายวันพร้อม Running Balance']],
      formulasUsed: [['=SUMIF', 'รวมค่าใช้จ่ายแยกตามหมวดหมู่อัตโนมัติ'], ['=Hก่อนหน้า+รับ-จ่าย', 'คำนวณยอดเงินคงเหลือสะสม']],
    }, t);
    return out('Monthly_Income_Expense_2025.xlsx', await finalizeWorkbook(wb));
  }

  if (id === 'fin-2') {
    const t = THEMES.finance;
    const wb = createBaseWorkbook('งบกำไรขาดทุน SME (Income Statement)', 'SME P&L');
    const pnl = buildStructuredSheet(wb, {
      sheetName: 'งบกำไรขาดทุน (P&L)',
      bannerTitle: 'งบกำไรขาดทุนเบื้องต้นสำหรับธุรกิจ SME (Annual Income Statement)',
      bannerSubtitle: 'เปรียบเทียบรายไตรมาส Q1–Q4 คำนวณกำไรขั้นต้น (GP) EBIT และกำไรสุทธิ (Net Profit) พร้อม % Margin',
      columns: [
        { header: 'หมวดบัญชี', width: 16, align: 'center' },
        { header: 'รายการทางบัญชี', width: 32 },
        { header: 'Q1 (บาท)', width: 14, align: 'right', numFmt: '#,##0', isInput: true },
        { header: 'Q2 (บาท)', width: 14, align: 'right', numFmt: '#,##0', isInput: true },
        { header: 'Q3 (บาท)', width: 14, align: 'right', numFmt: '#,##0', isInput: true },
        { header: 'Q4 (บาท)', width: 14, align: 'right', numFmt: '#,##0', isInput: true },
        { header: 'รวมทั้งปี (บาท)', width: 16, align: 'right', numFmt: '#,##0', isFormula: true },
        { header: '% ต่อรายได้', width: 13, align: 'right', numFmt: '0.0%', isFormula: true },
      ],
      rows: [
        ['รายได้', 'รายได้จากการขายสินค้า', 850000, 920000, 980000, 1250000, fx('SUM(C5:F5)'), fx('IFERROR(G5/$G$7,0)')],
        ['รายได้', 'รายได้จากการให้บริการ', 210000, 240000, 260000, 310000, fx('SUM(C6:F6)'), fx('IFERROR(G6/$G$7,0)')],
        ['สรุปรายได้', 'รวมรายได้ทั้งหมด (Total Revenue)', fx('SUM(C5:C6)'), fx('SUM(D5:D6)'), fx('SUM(E5:E6)'), fx('SUM(F5:F6)'), fx('SUM(C7:F7)'), fx('IFERROR(G7/$G$7,0)')],
        ['ต้นทุนขาย', 'ต้นทุนสินค้าและวัตถุดิบ (COGS)', 490000, 520000, 555000, 710000, fx('SUM(C8:F8)'), fx('IFERROR(G8/$G$7,0)')],
        ['กำไรขั้นต้น', 'กำไรขั้นต้น (Gross Profit)', fx('C7-C8'), fx('D7-D8'), fx('E7-E8'), fx('F7-F8'), fx('SUM(C9:F9)'), fx('IFERROR(G9/$G$7,0)')],
        ['ค่าใช้จ่าย', 'เงินเดือน สวัสดิการ และประกันสังคม', 240000, 240000, 255000, 285000, fx('SUM(C10:F10)'), fx('IFERROR(G10/$G$7,0)')],
        ['ค่าใช้จ่าย', 'ค่าเช่าสำนักงาน ค่าน้ำ ค่าไฟ', 75000, 75000, 78000, 78000, fx('SUM(C11:F11)'), fx('IFERROR(G11/$G$7,0)')],
        ['ค่าใช้จ่าย', 'ค่าการตลาดและโฆษณาออนไลน์', 65000, 80000, 85000, 120000, fx('SUM(C12:F12)'), fx('IFERROR(G12/$G$7,0)')],
        ['ค่าใช้จ่าย', 'ค่าเสื่อมราคาและบริหารทั่วไป', 42000, 42000, 44000, 46000, fx('SUM(C13:F13)'), fx('IFERROR(G13/$G$7,0)')],
        ['สรุป คชจ.', 'รวมค่าใช้จ่ายดำเนินงาน (OPEX)', fx('SUM(C10:C13)'), fx('SUM(D10:D13)'), fx('SUM(E10:E13)'), fx('SUM(F10:F13)'), fx('SUM(C14:F14)'), fx('IFERROR(G14/$G$7,0)')],
        ['กำไรก่อนภาษี', 'กำไรก่อนภาษีเงินได้ (EBT)', fx('C9-C14'), fx('D9-D14'), fx('E9-E14'), fx('F9-F14'), fx('SUM(C15:F15)'), fx('IFERROR(G15/$G$7,0)')],
        ['ภาษี', 'ภาษีเงินได้นิติบุคคล (ประมาณการ 15%)', fx('MAX(ROUND(C15*0.15,0),0)'), fx('MAX(ROUND(D15*0.15,0),0)'), fx('MAX(ROUND(E15*0.15,0),0)'), fx('MAX(ROUND(F15*0.15,0),0)'), fx('SUM(C16:F16)'), fx('IFERROR(G16/$G$7,0)')],
        ['กำไรสุทธิ', 'กำไรสุทธิประจำงวด (Net Profit)', fx('C15-C16'), fx('D15-D16'), fx('E15-E16'), fx('F15-F16'), fx('SUM(C17:F17)'), fx('IFERROR(G17/$G$7,0)')],
      ],
      enableAutoFilter: false,
    }, t);
    const q = `'${pnl.ws.name}'`;
    buildDashboardSheet(wb, {
      title: 'EXECUTIVE P&L DASHBOARD — สรุปงบกำไรขาดทุน SME',
      subtitle: 'เชื่อมสูตรอัตโนมัติจากชีต งบกำไรขาดทุน (P&L)',
      cards: [
        { label: 'รายได้รวมทั้งปี', value: fx(`${q}!G7`), numFmt: '#,##0" ฿"', sub: 'Total Revenue' },
        { label: 'กำไรขั้นต้น (GP)', value: fx(`${q}!G9`), numFmt: '#,##0" ฿"', sub: 'Gross Profit', accent: 'FF0284C7' },
        { label: 'กำไรสุทธิ (Net Profit)', value: fx(`${q}!G17`), numFmt: '#,##0" ฿"', sub: 'หลังหักภาษีประมาณการ', accent: 'FF059669' },
        { label: 'อัตรากำไรสุทธิ (%)', value: fx(`${q}!H17`), numFmt: '0.0%', sub: 'Net Profit Margin', accent: 'FFB45309' },
      ],
      summarySectionTitle: 'เปรียบเทียบผลประกอบการรายไตรมาส',
      summaryHeaders: ['ไตรมาส', 'รายได้รวม', 'ต้นทุนขาย', 'กำไรขั้นต้น', 'OPEX', 'กำไรสุทธิ', 'Net Margin'],
      summaryRows: [['Q1', 'C'], ['Q2', 'D'], ['Q3', 'E'], ['Q4', 'F']].map(([ql, col], i) => [
        ql, fx(`${q}!${col}7`), fx(`${q}!${col}8`), fx(`${q}!${col}9`), fx(`${q}!${col}14`), fx(`${q}!${col}17`), fx(`IFERROR(F${10 + i}/B${10 + i},0)`),
      ]),
      summaryAligns: ['center', 'right', 'right', 'right', 'right', 'right', 'right'],
      summaryNumFmts: [undefined, '#,##0', '#,##0', '#,##0', '#,##0', '#,##0', '0.0%'],
      summaryTotalRow: ['รวมทั้งปี', fx('SUM(B10:B13)'), fx('SUM(C10:C13)'), fx('SUM(D10:D13)'), fx('SUM(E10:E13)'), fx('SUM(F10:F13)'), fx('IFERROR(F14/B14,0)')],
    }, t);
    wb.worksheets[1].orderNo = 0;
    addGuideSheet(wb, {
      title: 'SME Income Statement (งบกำไรขาดทุน)',
      category: 'การเงินและการบัญชี',
      description: 'วิเคราะห์รายได้ ต้นทุนขาย กำไรขั้นต้น ค่าใช้จ่ายดำเนินงาน และกำไรสุทธิรายไตรมาสและรายปี',
      sheetOverview: [['Dashboard สรุปผล', 'สรุปตัวชี้วัด GP, Net Profit และ Net Margin'], ['งบกำไรขาดทุน (P&L)', 'กรอกตัวเลขรายไตรมาสในช่องสีครีม']],
      formulasUsed: [['=C7-C8', 'คำนวณกำไรขั้นต้น (Gross Profit)'], ['=IFERROR(G/G7,0)', 'คำนวณสัดส่วน % ต่อรายได้รวม']],
    }, t);
    return out('SME_Income_Statement_Template.xlsx', await finalizeWorkbook(wb));
  }

  if (id === 'fin-3') {
    const t = THEMES.finance;
    const wb = createBaseWorkbook('งบกระแสเงินสด 12 เดือน', 'Cash Flow 12M');
    const months = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
    const cashIn = [420000, 440000, 480000, 460000, 510000, 530000, 520000, 550000, 580000, 610000, 650000, 720000];
    const cashOut = [360000, 355000, 390000, 410000, 405000, 420000, 430000, 445000, 460000, 480000, 510000, 540000];
    const investOut = [50000, 0, 0, 80000, 0, 0, 40000, 0, 0, 60000, 0, 0];
    const cf = buildStructuredSheet(wb, {
      sheetName: 'กระแสเงินสด 12 เดือน',
      bannerTitle: 'แผนงบกระแสเงินสด 12 เดือน (12-Month Cash Flow Forecast)',
      bannerSubtitle: 'เงินสดยกมาต้นปี: 350,000 บาท — คำนวณกระแสเงินสดสุทธิและเงินสดปลายงวดเชื่อมต่อเนื่องทุกเดือน',
      columns: [
        { header: 'เดือน', width: 10, align: 'center' },
        { header: 'เงินสดต้นงวด', width: 15, align: 'right', numFmt: '#,##0', isFormula: true },
        { header: 'เงินสดรับ (ขาย/บริการ)', width: 17, align: 'right', numFmt: '#,##0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'เงินสดจ่ายดำเนินงาน', width: 17, align: 'right', numFmt: '#,##0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'จ่ายลงทุน/อุปกรณ์', width: 15, align: 'right', numFmt: '#,##0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'กระแสเงินสดสุทธิ', width: 16, align: 'right', numFmt: '#,##0', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'เงินสดปลายงวด', width: 16, align: 'right', numFmt: '#,##0', isFormula: true },
        { header: 'สถานะสภาพคล่อง', width: 15, align: 'center', isFormula: true },
      ],
      rows: months.map((m, i) => {
        const rn = 5 + i;
        return [
          m,
          i === 0 ? 350000 : fx(`G${rn - 1}`),
          cashIn[i],
          cashOut[i],
          investOut[i],
          fx(`C${rn}-D${rn}-E${rn}`),
          fx(`B${rn}+F${rn}`),
          fx(`IF(G${rn}<200000,"เตือนสภาพคล่อง","ปลอดภัย")`),
        ];
      }),
      totalLabel: 'รวมทั้งปี',
    }, t);
    cf.ws.getRow(cf.totalRow).getCell(7).value = fx('G16');
    const q = `'${cf.ws.name}'`;
    buildDashboardSheet(wb, {
      title: 'DASHBOARD พยากรณ์สภาพคล่อง 12 เดือน (Cash Flow)',
      subtitle: 'ตรวจจับเดือนที่เงินสดต่ำสุดและเงินสดคงเหลือปลายปีอัตโนมัติ',
      cards: [
        { label: 'เงินสดรับรวมทั้งปี', value: fx(`SUM(${q}!C5:C16)`), numFmt: '#,##0" ฿"', sub: 'Total Cash Inflow' },
        { label: 'เงินสดจ่ายรวมทั้งปี', value: fx(`SUM(${q}!D5:D16)+SUM(${q}!E5:E16)`), numFmt: '#,##0" ฿"', sub: 'Operating + Investing', accent: 'FFBE123C' },
        { label: 'เงินสดต่ำสุดในรอบปี', value: fx(`MIN(${q}!G5:G16)`), numFmt: '#,##0" ฿"', sub: 'Lowest Cash Point', accent: 'FFB45309' },
        { label: 'เงินสดปลายปี (ธ.ค.)', value: fx(`${q}!G16`), numFmt: '#,##0" ฿"', sub: 'Ending Cash Balance', accent: 'FF059669' },
      ],
      summarySectionTitle: 'สรุปกระแสเงินสดรายไตรมาส',
      summaryHeaders: ['ไตรมาส', 'เงินสดรับ', 'จ่ายดำเนินงาน', 'จ่ายลงทุน', 'เงินสดสุทธิ'],
      summaryRows: [['Q1 (ม.ค.-มี.ค.)', 5, 7], ['Q2 (เม.ย.-มิ.ย.)', 8, 10], ['Q3 (ก.ค.-ก.ย.)', 11, 13], ['Q4 (ต.ค.-ธ.ค.)', 14, 16]].map(([lbl, r1, r2]) => [
        lbl, fx(`SUM(${q}!C${r1}:C${r2})`), fx(`SUM(${q}!D${r1}:D${r2})`), fx(`SUM(${q}!E${r1}:E${r2})`), fx(`SUM(${q}!F${r1}:F${r2})`),
      ]),
      summaryAligns: ['left', 'right', 'right', 'right', 'right'],
      summaryNumFmts: [undefined, '#,##0', '#,##0', '#,##0', '#,##0'],
      summaryTotalRow: ['รวมทั้งปี', fx('SUM(B10:B13)'), fx('SUM(C10:C13)'), fx('SUM(D10:D13)'), fx('SUM(E10:E13)')],
    }, t);
    wb.worksheets[1].orderNo = 0;
    addGuideSheet(wb, {
      title: '12-Month Cash Flow Forecast',
      category: 'การเงินและการบัญชี',
      description: 'วางแผนกระแสเงินสดรับ-จ่ายล่วงหน้า 12 เดือน พร้อมแจ้งเตือนเมื่อยอดต่ำกว่าเกณฑ์ปลอดภัย',
      sheetOverview: [['Dashboard สรุปผล', 'ดูยอดรับ-จ่าย เงินสดต่ำสุด และรายไตรมาส'], ['กระแสเงินสด 12 เดือน', 'ตารางรายเดือนเชื่อมเงินสดต้น-ปลายงวดอัตโนมัติ']],
      formulasUsed: [['=Gก่อนหน้า', 'ยกยอดเงินสดปลายงวดมาเป็นต้นงวดเดือนถัดไป'], ['=IF(G<200000,...)', 'เตือนสภาพคล่องต่ำ']],
    }, t);
    return out('Cash_Flow_12_Months.xlsx', await finalizeWorkbook(wb));
  }

  if (id === 'fin-4') {
    const t = THEMES.finance;
    const wb = createBaseWorkbook('คำนวณจุดคุ้มทุน (Break-Even Analysis)', 'Break-Even');
    const be = buildStructuredSheet(wb, {
      sheetName: 'วิเคราะห์จุดคุ้มทุน',
      bannerTitle: 'เครื่องมือคำนวณจุดคุ้มทุน (Break-Even Point Analysis Calculator)',
      bannerSubtitle: 'เปรียบเทียบจุดคุ้มทุนหลายสินค้า/แพ็กเกจ คำนวณ Contribution Margin และยอดขายขั้นต่ำต่อเดือน',
      columns: [
        { header: 'สินค้า / บริการ', width: 26, isInput: true },
        { header: 'ต้นทุนคงที่/ด. (FC)', width: 16, align: 'right', numFmt: '#,##0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'ราคาขาย/หน่วย (P)', width: 15, align: 'right', numFmt: '#,##0.00', isInput: true },
        { header: 'ต้นทุนผันแปร/หน่วย (VC)', width: 17, align: 'right', numFmt: '#,##0.00', isInput: true },
        { header: 'กำไรส่วนเกิน/หน่วย', width: 16, align: 'right', numFmt: '#,##0.00', isFormula: true },
        { header: 'CM Ratio (%)', width: 13, align: 'right', numFmt: '0.0%', isFormula: true },
        { header: 'คุ้มทุน (หน่วย/ด.)', width: 15, align: 'right', numFmt: '#,##0', isFormula: true },
        { header: 'คุ้มทุน (บาท/ด.)', width: 16, align: 'right', numFmt: '#,##0', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'เป้าขายจริง (หน่วย)', width: 15, align: 'right', numFmt: '#,##0', isInput: true },
        { header: 'กำไรคาดการณ์/ด.', width: 16, align: 'right', numFmt: '#,##0', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
      ],
      rows: [
        ['กาแฟสด Specialty (แก้ว)', 85000, 85, 28, fx('C5-D5'), fx('IFERROR(E5/C5,0)'), fx('IFERROR(ROUNDUP(B5/E5,0),0)'), fx('G5*C5'), 2200, fx('(I5*E5)-B5')],
        ['เบเกอรี่โฮมเมด (ชิ้น)', 45000, 120, 48, fx('C6-D6'), fx('IFERROR(E6/C6,0)'), fx('IFERROR(ROUNDUP(B6/E6,0),0)'), fx('G6*C6'), 900, fx('(I6*E6)-B6')],
        ['คอร์สเรียนออนไลน์ (ที่นั่ง)', 35000, 1990, 290, fx('C7-D7'), fx('IFERROR(E7/C7,0)'), fx('IFERROR(ROUNDUP(B7/E7,0),0)'), fx('G7*C7'), 45, fx('(I7*E7)-B7')],
        ['เทมเพลต Excel Pro (ชุด)', 18000, 299, 25, fx('C8-D8'), fx('IFERROR(E8/C8,0)'), fx('IFERROR(ROUNDUP(B8/E8,0),0)'), fx('G8*C8'), 160, fx('(I8*E8)-B8')],
        ['เสื้อยืดแบรนด์ SME (ตัว)', 62000, 390, 165, fx('C9-D9'), fx('IFERROR(E9/C9,0)'), fx('IFERROR(ROUNDUP(B9/E9,0),0)'), fx('G9*C9'), 420, fx('(I9*E9)-B9')],
      ],
      totalLabel: 'รวมทุกสินค้า',
    }, t);
    const q = `'${be.ws.name}'`;
    buildDashboardSheet(wb, {
      title: 'DASHBOARD สรุปจุดคุ้มทุน (Break-Even Simulation)',
      subtitle: 'จำลองกำไร-ขาดทุนตามปริมาณการขายสำหรับสินค้าหลัก (แก้วกาแฟ)',
      cards: [
        { label: 'ต้นทุนคงที่รวม/ด.', value: fx(`SUM(${q}!B5:B9)`), numFmt: '#,##0" ฿"', sub: 'Fixed Costs' },
        { label: 'ยอดขายคุ้มทุนรวม/ด.', value: fx(`SUM(${q}!H5:H9)`), numFmt: '#,##0" ฿"', sub: 'Break-Even Revenue', accent: 'FFB45309' },
        { label: 'กำไรคาดการณ์รวม/ด.', value: fx(`SUM(${q}!J5:J9)`), numFmt: '#,##0" ฿"', sub: 'ตามเป้าขายจริง', accent: 'FF059669' },
        { label: 'CM Ratio เฉลี่ย', value: fx(`AVERAGE(${q}!F5:F9)`), numFmt: '0.0%', sub: 'Contribution Margin', accent: 'FF0284C7' },
      ],
      summarySectionTitle: 'ตารางจำลองปริมาณขายสินค้าแถวที่ 1 (Sensitivity Analysis)',
      summaryHeaders: ['ปริมาณขาย (หน่วย)', 'ยอดขายรวม', 'ต้นทุนคงที่', 'ต้นทุนผันแปร', 'ต้นทุนรวม', 'กำไร / (ขาดทุน)', 'สถานะ'],
      summaryRows: [500, 1000, 1492, 1800, 2200, 2800].map((qty, i) => {
        const r = 10 + i;
        return [
          qty,
          fx(`A${r}*${q}!$C$5`),
          fx(`${q}!$B$5`),
          fx(`A${r}*${q}!$D$5`),
          fx(`C${r}+D${r}`),
          fx(`B${r}-E${r}`),
          fx(`IF(F${r}>0,"กำไร",IF(F${r}=0,"คุ้มทุน","ขาดทุน"))`),
        ];
      }),
      summaryAligns: ['right', 'right', 'right', 'right', 'right', 'right', 'center'],
      summaryNumFmts: ['#,##0', '#,##0', '#,##0', '#,##0', '#,##0', '#,##0;(#,##0);"-"', undefined],
    }, t);
    wb.worksheets[1].orderNo = 0;
    addGuideSheet(wb, {
      title: 'Break-Even Analysis Calculator',
      category: 'การเงินและการบัญชี',
      description: 'คำนวณจุดคุ้มทุนทั้งจำนวนหน่วยและยอดเงิน พร้อมตารางจำลอง Sensitivity Analysis',
      sheetOverview: [['Dashboard สรุปผล', 'ตารางจำลองยอดขายและกำไร-ขาดทุน'], ['วิเคราะห์จุดคุ้มทุน', 'กรอก FC, ราคาขาย, VC ได้หลายสินค้าพร้อมกัน']],
      formulasUsed: [['=ROUNDUP(FC/(P-VC),0)', 'สูตรจุดคุ้มทุนเป็นจำนวนหน่วย'], ['=IFERROR((P-VC)/P,0)', 'สูตร Contribution Margin Ratio']],
    }, t);
    return out('Break_Even_Analysis_Calculator.xlsx', await finalizeWorkbook(wb));
  }

  if (id === 'fin-5') {
    const t = THEMES.finance;
    const wb = createBaseWorkbook('ทะเบียนทรัพย์สินและค่าเสื่อมราคา', 'Fixed Assets');
    const fa = buildStructuredSheet(wb, {
      sheetName: 'ทะเบียนทรัพย์สินถาวร',
      bannerTitle: 'สมุดบันทึกทรัพย์สินถาวรและคำนวณค่าเสื่อมราคา (Fixed Assets Register)',
      bannerSubtitle: 'คำนวณค่าเสื่อมราคาวิธีเส้นตรง (Straight-Line) รายปี รายเดือน สะสม และมูลค่าสุทธิทางบัญชี (NBV)',
      columns: [
        { header: 'รหัสทรัพย์สิน', width: 13, align: 'center' },
        { header: 'หมวดหมู่', width: 15, align: 'center', isInput: true },
        { header: 'รายการทรัพย์สิน / เครื่องจักร', width: 28, isInput: true },
        { header: 'วันที่ซื้อ', width: 12, align: 'center', isInput: true },
        { header: 'ราคาทุน (บาท)', width: 14, align: 'right', numFmt: '#,##0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'มูลค่าซาก', width: 11, align: 'right', numFmt: '#,##0', isInput: true },
        { header: 'อายุ (ปี)', width: 10, align: 'center', numFmt: '0', isInput: true },
        { header: 'อัตราเสื่อม/ปี', width: 12, align: 'right', numFmt: '0.0%', isFormula: true },
        { header: 'เสื่อม/ปี (บาท)', width: 14, align: 'right', numFmt: '#,##0.00', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'เสื่อม/เดือน', width: 13, align: 'right', numFmt: '#,##0.00', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'ใช้ไปแล้ว (ปี)', width: 12, align: 'center', numFmt: '0.0', isInput: true },
        { header: 'เสื่อมสะสม', width: 14, align: 'right', numFmt: '#,##0.00', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'มูลค่าสุทธิ (NBV)', width: 15, align: 'right', numFmt: '#,##0.00', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
      ],
      rows: [
        ['FA-001', 'คอมพิวเตอร์', 'MacBook Pro M4 (ทีม IT 3 เครื่อง)', '2025-01-15', 210000, 1, 3, fx('IFERROR(1/G5,0)'), fx('ROUND((E5-F5)/G5,2)'), fx('ROUND(I5/12,2)'), 1.5, fx('MIN(E5-F5,ROUND(I5*K5,2))'), fx('E5-L5')],
        ['FA-002', 'เครื่องจักร', 'เครื่องบรรจุอัตโนมัติ Auto-Packer', '2024-03-01', 680000, 1, 5, fx('IFERROR(1/G6,0)'), fx('ROUND((E6-F6)/G6,2)'), fx('ROUND(I6/12,2)'), 2.5, fx('MIN(E6-F6,ROUND(I6*K6,2))'), fx('E6-L6')],
        ['FA-003', 'ยานพาหนะ', 'รถกระบะขนส่งสินค้า (กท-4589)', '2023-07-01', 790000, 1, 5, fx('IFERROR(1/G7,0)'), fx('ROUND((E7-F7)/G7,2)'), fx('ROUND(I7/12,2)'), 3.5, fx('MIN(E7-F7,ROUND(I7*K7,2))'), fx('E7-L7')],
        ['FA-004', 'อุปกรณ์ สนง.', 'เครื่องปรับอากาศ Inverter 4 เครื่อง', '2024-06-10', 148000, 1, 5, fx('IFERROR(1/G8,0)'), fx('ROUND((E8-F8)/G8,2)'), fx('ROUND(I8/12,2)'), 2.0, fx('MIN(E8-F8,ROUND(I8*K8,2))'), fx('E8-L8')],
        ['FA-005', 'เฟอร์นิเจอร์', 'ชุดโต๊ะประชุมและเก้าอี้ Ergonomic', '2025-04-01', 96000, 1, 5, fx('IFERROR(1/G9,0)'), fx('ROUND((E9-F9)/G9,2)'), fx('ROUND(I9/12,2)'), 1.0, fx('MIN(E9-F9,ROUND(I9*K9,2))'), fx('E9-L9')],
        ['FA-006', 'คอมพิวเตอร์', 'Server Rack & UPS Backup', '2022-01-10', 185000, 1, 3, fx('IFERROR(1/G10,0)'), fx('ROUND((E10-F10)/G10,2)'), fx('ROUND(I10/12,2)'), 4.0, fx('MIN(E10-F10,ROUND(I10*K10,2))'), fx('E10-L10')],
      ],
      totalLabel: 'รวมทั้งหมด',
    }, t);
    const q = `'${fa.ws.name}'`;
    buildDashboardSheet(wb, {
      title: 'DASHBOARD สรุปมูลค่าทรัพย์สินและค่าเสื่อมราคา',
      subtitle: 'จำแนกตามหมวดทรัพย์สิน พร้อมตรวจสอบมูลค่าสุทธิ (NBV)',
      cards: [
        { label: 'ราคาทุนรวม', value: fx(`SUM(${q}!E5:E10)`), numFmt: '#,##0" ฿"', sub: 'Historical Cost' },
        { label: 'ค่าเสื่อม/เดือน', value: fx(`SUM(${q}!J5:J10)`), numFmt: '#,##0" ฿"', sub: 'Monthly Depr.', accent: 'FFB45309' },
        { label: 'ค่าเสื่อมสะสมรวม', value: fx(`SUM(${q}!L5:L10)`), numFmt: '#,##0" ฿"', sub: 'Accumulated Depr.', accent: 'FFBE123C' },
        { label: 'มูลค่าสุทธิ (NBV)', value: fx(`SUM(${q}!M5:M10)`), numFmt: '#,##0" ฿"', sub: 'Net Book Value', accent: 'FF059669' },
      ],
      summarySectionTitle: 'สรุปตามหมวดทรัพย์สิน',
      summaryHeaders: ['หมวดหมู่', 'จำนวนรายการ', 'ราคาทุนรวม', 'เสื่อม/ปี', 'เสื่อมสะสม', 'NBV คงเหลือ'],
      summaryRows: ['คอมพิวเตอร์', 'เครื่องจักร', 'ยานพาหนะ', 'อุปกรณ์ สนง.', 'เฟอร์นิเจอร์'].map((c, i) => [
        c,
        fx(`COUNTIF(${q}!$B$5:$B$10,A${10 + i})`),
        fx(`SUMIF(${q}!$B$5:$B$10,A${10 + i},${q}!$E$5:$E$10)`),
        fx(`SUMIF(${q}!$B$5:$B$10,A${10 + i},${q}!$I$5:$I$10)`),
        fx(`SUMIF(${q}!$B$5:$B$10,A${10 + i},${q}!$L$5:$L$10)`),
        fx(`SUMIF(${q}!$B$5:$B$10,A${10 + i},${q}!$M$5:$M$10)`),
      ]),
      summaryAligns: ['left', 'center', 'right', 'right', 'right', 'right'],
      summaryNumFmts: [undefined, '0', '#,##0', '#,##0', '#,##0', '#,##0'],
      summaryTotalRow: ['รวมทั้งหมด', fx('SUM(B10:B14)'), fx('SUM(C10:C14)'), fx('SUM(D10:D14)'), fx('SUM(E10:E14)'), fx('SUM(F10:F14)')],
    }, t);
    wb.worksheets[1].orderNo = 0;
    addGuideSheet(wb, {
      title: 'Fixed Assets & Depreciation Register',
      category: 'การเงินและการบัญชี',
      description: 'สมุดทะเบียนทรัพย์สินถาวร คำนวณค่าเสื่อมราคาวิธีเส้นตรงพร้อมคงมูลค่าซาก 1 บาทตามมาตรฐานบัญชีไทย',
      sheetOverview: [['Dashboard สรุปผล', 'สรุปราคาทุน ค่าเสื่อมสะสม และ NBV รายหมวด'], ['ทะเบียนทรัพย์สินถาวร', 'รายละเอียดทรัพย์สินทุกชิ้น']],
      formulasUsed: [['=(ราคาทุน-ซาก)/อายุ', 'ค่าเสื่อมราคาต่อปีวิธีเส้นตรง'], ['=MIN(ราคาทุน-ซาก, เสื่อม*ปี)', 'ป้องกันค่าเสื่อมเกินมูลค่าทุน']],
    }, t);
    return out('Fixed_Assets_Depreciation.xlsx', await finalizeWorkbook(wb));
  }

  if (id === 'fin-6') {
    const t = THEMES.finance;
    const wb = createBaseWorkbook('งบดุล / งบแสดงฐานะการเงินประจำปี', 'Balance Sheet');
    const bs = buildStructuredSheet(wb, {
      sheetName: 'งบแสดงฐานะการเงิน',
      bannerTitle: 'งบดุลยภาพประจำปี (Annual Balance Sheet — เปรียบเทียบ 2 ปี)',
      bannerSubtitle: 'ตรวจสอบความสมดุลอัตโนมัติ: สินทรัพย์ = หนี้สิน + ส่วนของเจ้าของ (Assets = Liabilities + Equity)',
      columns: [
        { header: 'หมวดหลัก', width: 20, align: 'center' },
        { header: 'รายการในงบดุล', width: 34 },
        { header: 'ปี 2568 (บาท)', width: 16, align: 'right', numFmt: '#,##0', isInput: true },
        { header: 'ปี 2569 (บาท)', width: 16, align: 'right', numFmt: '#,##0', isInput: true },
        { header: 'เปลี่ยนแปลง (บาท)', width: 16, align: 'right', numFmt: '#,##0;(#,##0);"-"', isFormula: true },
        { header: '% เปลี่ยนแปลง', width: 14, align: 'right', numFmt: '0.0%', isFormula: true },
      ],
      rows: [
        ['สินทรัพย์หมุนเวียน', 'เงินสดและรายการเทียบเท่าเงินสด', 620000, 940000, fx('D5-C5'), fx('IFERROR(E5/C5,0)')],
        ['สินทรัพย์หมุนเวียน', 'ลูกหนี้การค้าและลูกหนี้อื่น', 410000, 485000, fx('D6-C6'), fx('IFERROR(E6/C6,0)')],
        ['สินทรัพย์หมุนเวียน', 'สินค้าคงเหลือ (Inventory)', 380000, 420000, fx('D7-C7'), fx('IFERROR(E7/C7,0)')],
        ['สินทรัพย์ไม่หมุนเวียน', 'ที่ดิน อาคาร และอุปกรณ์ (สุทธิ)', 1850000, 1720000, fx('D8-C8'), fx('IFERROR(E8/C8,0)')],
        ['รวมสินทรัพย์', 'รวมสินทรัพย์ทั้งหมด (Total Assets)', fx('SUM(C5:C8)'), fx('SUM(D5:D8)'), fx('D9-C9'), fx('IFERROR(E9/C9,0)')],
        ['หนี้สินหมุนเวียน', 'เจ้าหนี้การค้าและค่าใช้จ่ายค้างจ่าย', 310000, 345000, fx('D10-C10'), fx('IFERROR(E10/C10,0)')],
        ['หนี้สินหมุนเวียน', 'เงินกู้ยืมระยะสั้น / ภาษีค้างจ่าย', 150000, 120000, fx('D11-C11'), fx('IFERROR(E11/C11,0)')],
        ['หนี้สินไม่หมุนเวียน', 'เงินกู้ยืมธนาคารระยะยาว', 800000, 650000, fx('D12-C12'), fx('IFERROR(E12/C12,0)')],
        ['รวมหนี้สิน', 'รวมหนี้สินทั้งหมด (Total Liabilities)', fx('SUM(C10:C12)'), fx('SUM(D10:D12)'), fx('D13-C13'), fx('IFERROR(E13/C13,0)')],
        ['ส่วนของเจ้าของ', 'ทุนจดทะเบียนชำระแล้ว', 1500000, 1500000, fx('D14-C14'), fx('IFERROR(E14/C14,0)')],
        ['ส่วนของเจ้าของ', 'กำไรสะสม (Retained Earnings)', 500000, 950000, fx('D15-C15'), fx('IFERROR(E15/C15,0)')],
        ['รวมส่วนเจ้าของ', 'รวมส่วนของเจ้าของ (Total Equity)', fx('SUM(C14:C15)'), fx('SUM(D14:D15)'), fx('D16-C16'), fx('IFERROR(E16/C16,0)')],
        ['เช็คสมดุล', 'รวมหนี้สิน + ส่วนของเจ้าของ', fx('C13+C16'), fx('D13+D16'), fx('D17-C17'), fx('IFERROR(E17/C17,0)')],
        ['ผลต่าง (Diff)', 'ตรวจสอบสมดุล (ต้อง = 0)', fx('C9-C17'), fx('D9-D17'), fx('IF(AND(C18=0,D18=0),"สมดุล 100%","ไม่สมดุล!")'), ''],
      ],
      enableAutoFilter: false,
    }, t);
    const q = `'${bs.ws.name}'`;
    buildDashboardSheet(wb, {
      title: 'DASHBOARD อัตราส่วนทางการเงิน (Financial Ratios)',
      subtitle: 'วิเคราะห์สภาพคล่องและโครงสร้างหนี้จากงบดุลปี 2569',
      cards: [
        { label: 'สินทรัพย์รวม (2569)', value: fx(`${q}!D9`), numFmt: '#,##0" ฿"', sub: 'Total Assets' },
        { label: 'หนี้สินรวม (2569)', value: fx(`${q}!D13`), numFmt: '#,##0" ฿"', sub: 'Total Liabilities', accent: 'FFBE123C' },
        { label: 'ส่วนของเจ้าของ', value: fx(`${q}!D16`), numFmt: '#,##0" ฿"', sub: 'Total Equity', accent: 'FF059669' },
        { label: 'สถานะสมดุลงบดุล', value: fx(`IF(${q}!D18=0,"สมดุล 100%","ตรวจสอบ!")`), sub: 'A = L + E Check', accent: 'FF0284C7' },
      ],
      summarySectionTitle: 'อัตราส่วนทางการเงินที่สำคัญ (Key Ratios)',
      summaryHeaders: ['อัตราส่วน', 'สูตรคำนวณ', 'ปี 2568', 'ปี 2569', 'เกณฑ์แนะนำ'],
      summaryRows: [
        ['Current Ratio (สภาพคล่อง)', 'CA / CL', fx(`IFERROR(SUM(${q}!C5:C7)/SUM(${q}!C10:C11),0)`), fx(`IFERROR(SUM(${q}!D5:D7)/SUM(${q}!D10:D11),0)`), '> 1.50 เท่า'],
        ['Quick Ratio (สภาพคล่องเร็ว)', '(CA - Inv) / CL', fx(`IFERROR((${q}!C5+${q}!C6)/SUM(${q}!C10:C11),0)`), fx(`IFERROR((${q}!D5+${q}!D6)/SUM(${q}!D10:D11),0)`), '> 1.00 เท่า'],
        ['D/E Ratio (หนี้สินต่อทุน)', 'Liabilities / Equity', fx(`IFERROR(${q}!C13/${q}!C16,0)`), fx(`IFERROR(${q}!D13/${q}!D16,0)`), '< 2.00 เท่า'],
        ['Debt Ratio (หนี้สินต่อสินทรัพย์)', 'Liabilities / Assets', fx(`IFERROR(${q}!C13/${q}!C9,0)`), fx(`IFERROR(${q}!D13/${q}!D9,0)`), '< 0.60 เท่า'],
      ],
      summaryAligns: ['left', 'center', 'center', 'center', 'center'],
      summaryNumFmts: [undefined, undefined, '0.00', '0.00', undefined],
    }, t);
    wb.worksheets[1].orderNo = 0;
    addGuideSheet(wb, {
      title: 'Annual Balance Sheet Template',
      category: 'การเงินและการบัญชี',
      description: 'งบแสดงฐานะการเงินเปรียบเทียบ 2 ปี พร้อมสูตรเช็คสมดุลและอัตราส่วน Current/Quick/D-E Ratio',
      sheetOverview: [['Dashboard สรุปผล', 'อัตราส่วนสภาพคล่องและหนี้สินต่อทุน'], ['งบแสดงฐานะการเงิน', 'สินทรัพย์ หนี้สิน และส่วนของเจ้าของ']],
      formulasUsed: [['=C9-C17', 'เช็คสมดุลงบดุล (ต้องเท่ากับ 0)'], ['=D13/D16', 'คำนวณ Debt-to-Equity Ratio']],
    }, t);
    return out('Annual_Balance_Sheet_Template.xlsx', await finalizeWorkbook(wb));
  }

  // ==================== INVOICES (inv-1..5) ====================
  if (id === 'inv-1' || id === 'inv-2' || id === 'inv-3' || id === 'inv-5') {
    const t = THEMES.invoice;
    const map = {
      'inv-1': { file: 'Professional_Quotation_VAT.xlsx', doc: 'ใบเสนอราคา / QUOTATION', code: 'QT-2026-0124', sName: 'ใบเสนอราคา (QT)', hasVat: true, hasWht: false, sig1: 'ผู้เสนอราคา / ฝ่ายขาย', sig2: 'ผู้อนุมัติสั่งซื้อ (ลูกค้า)' },
      'inv-2': { file: 'Invoice_Billing_Note_Template.xlsx', doc: 'ใบแจ้งหนี้ / ใบวางบิล (INVOICE)', code: 'INV-2026-0418', sName: 'ใบแจ้งหนี้ (INV)', hasVat: true, hasWht: true, sig1: 'ผู้วางบิล / ฝ่ายบัญชี', sig2: 'ผู้รับวางบิล (ลูกค้า)' },
      'inv-3': { file: 'Tax_Invoice_Receipt.xlsx', doc: 'ใบเสร็จรับเงิน / ใบกำกับภาษี (TAX INVOICE)', code: 'RC-2026-0892', sName: 'ใบเสร็จรับเงิน (RC)', hasVat: true, hasWht: true, sig1: 'ผู้รับเงิน', sig2: 'ผู้มีอำนาจลงนาม' },
      'inv-5': { file: 'Delivery_Order_Template.xlsx', doc: 'ใบส่งของ / ใบกำกับสินค้า (DELIVERY ORDER)', code: 'DO-2026-0512', sName: 'ใบส่งสินค้า (DO)', hasVat: false, hasWht: false, sig1: 'ผู้ส่งสินค้า / พนักงานขับรถ', sig2: 'ผู้ตรวจรับสินค้า (ครบถ้วน)' },
    }[id]!;

    const wb = createBaseWorkbook(map.doc, 'Business Document');
    const docSheet = buildStructuredSheet(wb, {
      sheetName: map.sName,
      bannerTitle: `${map.doc} — บริษัท กดแล้วจบ ดิจิทัล จำกัด (สำนักงานใหญ่)`,
      bannerSubtitle: 'เลขประจำตัวผู้เสียภาษี: 0105568001234 | โทร. 02-123-4567 | แก้ไขข้อมูลในช่องสีครีมพร้อมพิมพ์ A4',
      metaPairs: [
        ['เลขที่เอกสาร:', map.code], ['วันที่เอกสาร:', '2026-12-08'],
        ['ลูกค้า / บริษัท:', 'บริษัท ลูกค้าตัวอย่าง จำกัด'], ['เงื่อนไขชำระ / เครดิต:', 'เครดิต 30 วัน (โอนธนาคาร)'],
        ['เลขผู้เสียภาษีลูกค้า:', '0105560009876'], ['ผู้ติดต่อ / โทร:', 'คุณณัฐธิดา (089-555-4321)'],
      ],
      columns: [
        { header: 'ลำดับ', width: 8, align: 'center' },
        { header: 'รหัสสินค้า', width: 12, align: 'center', isInput: true },
        { header: 'รายละเอียดสินค้า / บริการ', width: 34, isInput: true },
        { header: 'จำนวน', width: 10, align: 'center', numFmt: '#,##0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'หน่วย', width: 10, align: 'center', isInput: true },
        { header: 'ราคา/หน่วย', width: 14, align: 'right', numFmt: '#,##0.00', isInput: true },
        { header: 'ส่วนลด (%)', width: 11, align: 'right', numFmt: '0.0%', isInput: true },
        { header: 'จำนวนเงิน (บาท)', width: 16, align: 'right', numFmt: '#,##0.00', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
      ],
      rows: [
        [1, 'PRD-001', 'ชุดระบบ Excel Payroll & ภาษีเงินเดือน Pro', 2, 'ชุด', 4500, 0, fx('ROUND(D9*F9*(1-G9),2)')],
        [2, 'PRD-002', 'เทมเพลตระบบสต็อกสินค้าและแจ้งเตือน Reorder', 3, 'ชุด', 2800, 0.05, fx('ROUND(D10*F10*(1-G10),2)')],
        [3, 'SRV-001', 'บริการติดตั้งระบบและปรับแต่งสูตรเฉพาะองค์กร', 1, 'งาน', 15000, 0, fx('ROUND(D11*F11*(1-G11),2)')],
        [4, 'SRV-002', 'ฝึกอบรมออนไลน์สำหรับทีมงาน (3 ชั่วโมง)', 2, 'รอบ', 6000, 0.1, fx('ROUND(D12*F12*(1-G12),2)')],
        [5, 'PRD-003', 'คู่มือการใช้งานและไฟล์ Dashboard ผู้บริหาร', 1, 'ชุด', 3200, 0, fx('ROUND(D13*F13*(1-G13),2)')],
      ],
      totalLabel: 'รวมเงินก่อนภาษี',
      enableAutoFilter: false,
    }, t);

    const ws = docSheet.ws;
    const subR = docSheet.totalRow; // row 14
    if (map.hasVat) {
      ws.mergeCells(subR + 1, 1, subR + 1, 5);
      ws.getCell(subR + 1, 1).value = fx(`"ตัวอักษร: "&BAHTTEXT(H${subR + 2})`);
      ws.getCell(subR + 1, 6).value = 'ภาษีมูลค่าเพิ่ม 7%';
      ws.mergeCells(subR + 1, 6, subR + 1, 7);
      ws.getCell(subR + 1, 8).value = fx(`ROUND(H${subR}*0.07,2)`);
      ws.getCell(subR + 1, 8).numFmt = '#,##0.00';

      ws.mergeCells(subR + 2, 1, subR + 2, 5);
      ws.getCell(subR + 2, 1).value = 'โอนเงิน: ธ.กสิกรไทย เลขที่ 012-3-45678-9 บจก. กดแล้วจบ ดิจิทัล';
      ws.mergeCells(subR + 2, 6, subR + 2, 7);
      ws.getCell(subR + 2, 6).value = 'จำนวนเงินรวมทั้งสิ้น';
      ws.getCell(subR + 2, 8).value = fx(`H${subR}+H${subR + 1}`);
      ws.getCell(subR + 2, 8).numFmt = '#,##0.00" ฿"';
      ws.getCell(subR + 2, 8).font = { name: 'Tahoma', size: 11, bold: true, color: { argb: t.primary } };

      if (map.hasWht) {
        ws.mergeCells(subR + 3, 6, subR + 3, 7);
        ws.getCell(subR + 3, 6).value = 'หัก ณ ที่จ่าย 3% (ค่าบริการ)';
        ws.getCell(subR + 3, 8).value = fx(`ROUND((H11+H12)*0.03,2)`);
        ws.getCell(subR + 3, 8).numFmt = '#,##0.00';
        ws.mergeCells(subR + 4, 6, subR + 4, 7);
        ws.getCell(subR + 4, 6).value = 'ยอดชำระสุทธิ (Net Pay)';
        ws.getCell(subR + 4, 8).value = fx(`H${subR + 2}-H${subR + 3}`);
        ws.getCell(subR + 4, 8).numFmt = '#,##0.00" ฿"';
        ws.getCell(subR + 4, 8).font = { name: 'Tahoma', size: 11, bold: true, color: { argb: 'FF059669' } };
      }
    }

    buildStructuredSheet(wb, {
      sheetName: 'ทะเบียนเลขที่เอกสาร',
      bannerTitle: `ทะเบียนคุมเลขที่ ${map.doc} (Document Log)`,
      bannerSubtitle: 'บันทึกรายการเอกสารที่ออกทั้งหมดเพื่อติดตามสถานะและยอดรวมรายเดือน',
      columns: [
        { header: 'เลขที่เอกสาร', width: 15, align: 'center' },
        { header: 'วันที่', width: 12, align: 'center' },
        { header: 'ชื่อลูกค้า', width: 26 },
        { header: 'ยอดก่อน VAT', width: 15, align: 'right', numFmt: '#,##0.00', totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'VAT 7%', width: 13, align: 'right', numFmt: '#,##0.00', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'ยอดรวมสุทธิ', width: 15, align: 'right', numFmt: '#,##0.00', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'สถานะ', width: 14, align: 'center' },
      ],
      rows: [
        [map.code, '2026-12-08', 'บจก. ลูกค้าตัวอย่าง', fx(`'${map.sName}'!H${subR}`), fx('ROUND(D5*0.07,2)'), fx('D5+E5'), 'รอดำเนินการ'],
        ['DOC-2026-0123', '2026-12-05', 'บจก. สยามเทค เอ็นจิเนียริ่ง', 38500, fx('ROUND(D6*0.07,2)'), fx('D6+E6'), 'เสร็จสิ้น'],
        ['DOC-2026-0122', '2026-12-02', 'หจก. เจริญรุ่งเรือง การค้า', 24000, fx('ROUND(D7*0.07,2)'), fx('D7+E7'), 'เสร็จสิ้น'],
      ],
      totalLabel: 'รวมทั้งหมด',
    }, t);

    addGuideSheet(wb, {
      title: map.doc,
      category: 'อินวอยซ์',
      description: 'แบบฟอร์มเอกสารธุรกิจพร้อมสูตรคำนวณส่วนลด VAT 7% หัก ณ ที่จ่าย 3% แปลงบาทไทย BAHTTEXT และทะเบียนคุมเอกสาร',
      sheetOverview: [[map.sName, 'หน้าแบบฟอร์มพร้อมพิมพ์ A4'], ['ทะเบียนเลขที่เอกสาร', 'สรุปประวัติเอกสารที่ออกทั้งหมด']],
      formulasUsed: [['=ROUND(D*F*(1-G),2)', 'คำนวณยอดต่อบรรทัดหลังหักส่วนลด'], ['=BAHTTEXT(...)', 'แปลงตัวเลขยอดรวมเป็นภาษาไทยอัตโนมัติ']],
    }, t);
    return out(map.file, await finalizeWorkbook(wb));
  }

  if (id === 'inv-4') {
    const t = THEMES.invoice;
    const wb = createBaseWorkbook('ทะเบียนหัก ณ ที่จ่าย (WHT Log)', 'Withholding Tax');
    const wht = buildStructuredSheet(wb, {
      sheetName: 'ทะเบียนหัก ณ ที่จ่าย',
      bannerTitle: 'สมุดคุมภาษีหัก ณ ที่จ่าย 1% / 2% / 3% / 5% (ภ.ง.ด.3 & ภ.ง.ด.53)',
      bannerSubtitle: 'สรุปยอดภาษีที่ต้องนำส่งกรมสรรพากรภายในวันที่ 7 (ยื่นกระดาษ) หรือวันที่ 15 (e-Filing) ของเดือนถัดไป',
      columns: [
        { header: 'เลขที่ 50 ทวิ', width: 13, align: 'center' },
        { header: 'วันที่จ่าย', width: 12, align: 'center', isInput: true },
        { header: 'แบบยื่น', width: 11, align: 'center', isInput: true },
        { header: 'ชื่อผู้รับเงิน / บริษัท', width: 25, isInput: true },
        { header: 'ประเภทเงินได้', width: 18, align: 'center', isInput: true },
        { header: 'ยอดก่อน VAT', width: 14, align: 'right', numFmt: '#,##0.00', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'อัตรา (%)', width: 10, align: 'right', numFmt: '0.0%', isInput: true },
        { header: 'ภาษีหัก ณ ที่จ่าย', width: 15, align: 'right', numFmt: '#,##0.00', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'VAT 7% (ถ้ามี)', width: 13, align: 'right', numFmt: '#,##0.00', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'ยอดโอนสุทธิ', width: 15, align: 'right', numFmt: '#,##0.00', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
      ],
      rows: [
        ['WHT-001', '2026-12-02', 'ภ.ง.ด.53', 'บจก. ขนส่งด่วนไทย', 'ค่าขนส่ง', 18000, 0.01, fx('ROUND(F5*G5,2)'), 0, fx('F5+I5-H5')],
        ['WHT-002', '2026-12-05', 'ภ.ง.ด.53', 'บจก. มีเดียแอด เอเจนซี่', 'ค่าโฆษณา', 45000, 0.02, fx('ROUND(F6*G6,2)'), 3150, fx('F6+I6-H6')],
        ['WHT-003', '2026-12-08', 'ภ.ง.ด.53', 'บจก. ไอที โซลูชั่น', 'ค่าบริการ/จ้างทำของ', 60000, 0.03, fx('ROUND(F7*G7,2)'), 4200, fx('F7+I7-H7')],
        ['WHT-004', '2026-12-10', 'ภ.ง.ด.3', 'นายธนพล ดีไซน์ (ฟรีแลนซ์)', 'ค่าจ้างทำของ', 15000, 0.03, fx('ROUND(F8*G8,2)'), 0, fx('F8+I8-H8')],
        ['WHT-005', '2026-12-15', 'ภ.ง.ด.53', 'บจก. อาคารสำนักงาน ABC', 'ค่าเช่าสถานที่', 55000, 0.05, fx('ROUND(F9*G9,2)'), 0, fx('F9+I9-H9')],
        ['WHT-006', '2026-12-18', 'ภ.ง.ด.3', 'น.ส.สุมาลี บัญชีอิสระ', 'ค่าสอบบัญชี/ที่ปรึกษา', 22000, 0.03, fx('ROUND(F10*G10,2)'), 0, fx('F10+I10-H10')],
      ],
      totalLabel: 'รวมนำส่งเดือนนี้',
    }, t);
    const q = `'${wht.ws.name}'`;
    buildDashboardSheet(wb, {
      title: 'DASHBOARD สรุปยอดนำส่ง ภ.ง.ด.3 และ ภ.ง.ด.53',
      subtitle: 'แยกรายแบบยื่นอัตโนมัติพร้อมเตรียมยื่นผ่าน e-Filing กรมสรรพากร',
      cards: [
        { label: 'จำนวนหนังสือ 50 ทวิ', value: fx(`COUNTA(${q}!A5:A10)`), numFmt: '0" ฉบับ"', sub: 'เดือน ธ.ค. 2569' },
        { label: 'ยอดนำส่ง ภ.ง.ด.3', value: fx(`SUMIF(${q}!C5:C10,"ภ.ง.ด.3",${q}!H5:H10)`), numFmt: '#,##0.00" ฿"', sub: 'บุคคลธรรมดา', accent: 'FF0284C7' },
        { label: 'ยอดนำส่ง ภ.ง.ด.53', value: fx(`SUMIF(${q}!C5:C10,"ภ.ง.ด.53",${q}!H5:H10)`), numFmt: '#,##0.00" ฿"', sub: 'นิติบุคคล', accent: 'FF9A3412' },
        { label: 'รวมภาษีนำส่งทั้งหมด', value: fx(`SUM(${q}!H5:H10)`), numFmt: '#,##0.00" ฿"', sub: 'Total WHT', accent: 'FF059669' },
      ],
      summarySectionTitle: 'สรุปตามแบบยื่นสรรพากร',
      summaryHeaders: ['แบบยื่น', 'จำนวนฉบับ', 'ฐานเงินได้รวม', 'ภาษีหัก ณ ที่จ่ายรวม'],
      summaryRows: ['ภ.ง.ด.3', 'ภ.ง.ด.53'].map((fm, i) => [
        fm,
        fx(`COUNTIF(${q}!$C$5:$C$10,A${10 + i})`),
        fx(`SUMIF(${q}!$C$5:$C$10,A${10 + i},${q}!$F$5:$F$10)`),
        fx(`SUMIF(${q}!$C$5:$C$10,A${10 + i},${q}!$H$5:$H$10)`),
      ]),
      summaryAligns: ['center', 'center', 'right', 'right'],
      summaryNumFmts: [undefined, '0', '#,##0.00', '#,##0.00'],
      summaryTotalRow: ['รวมทั้งหมด', fx('SUM(B10:B11)'), fx('SUM(C10:C11)'), fx('SUM(D10:D11)')],
    }, t);
    wb.worksheets[1].orderNo = 0;
    addGuideSheet(wb, {
      title: 'Withholding Tax Certificate Log',
      category: 'อินวอยซ์',
      description: 'บันทึกและสรุปยอดภาษีหัก ณ ที่จ่าย ภ.ง.ด.3 และ ภ.ง.ด.53 อัตรา 1%/2%/3%/5% พร้อมยอดโอนสุทธิ',
      sheetOverview: [['Dashboard สรุปผล', 'แยกยอดนำส่ง ภ.ง.ด.3 และ ภ.ง.ด.53'], ['ทะเบียนหัก ณ ที่จ่าย', 'บันทึกรายการ 50 ทวิ ทุกฉบับ']],
      formulasUsed: [['=ROUND(F*G,2)', 'คำนวณภาษีหัก ณ ที่จ่าย'], ['=F+VAT-WHT', 'คำนวณยอดโอนสุทธิให้คู่ค้า']],
    }, t);
    return out('Withholding_Tax_Tracker.xlsx', await finalizeWorkbook(wb));
  }

  // ==================== SALES & INVENTORY (sal-1..5) ====================
  if (id === 'sal-1') {
    const t = THEMES.sales;
    const wb = createBaseWorkbook('ระบบสต็อกสินค้าและแจ้งเตือน Reorder', 'Inventory');
    const inv = buildStructuredSheet(wb, {
      sheetName: 'สต็อกสินค้าคงคลัง',
      bannerTitle: 'ตารางบันทึกสต็อกสินค้าคงคลังและแจ้งเตือนสินค้าใกล้หมด (Inventory Tracker)',
      bannerSubtitle: 'คำนวณคงเหลือ มูลค่าสต็อก และแจ้งเตือน "ต้องสั่งซื้อ!" อัตโนมัติเมื่อต่ำกว่าจุดสั่งซื้อ (Reorder Point)',
      columns: [
        { header: 'SKU', width: 11, align: 'center' },
        { header: 'ชื่อสินค้า', width: 26, isInput: true },
        { header: 'หมวดหมู่', width: 13, align: 'center', isInput: true },
        { header: 'ต้นทุน/หน่วย', width: 13, align: 'right', numFmt: '#,##0.00', isInput: true },
        { header: 'ยกมา', width: 9, align: 'right', numFmt: '#,##0', isInput: true },
        { header: 'รับเข้า (IN)', width: 11, align: 'right', numFmt: '#,##0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'เบิกออก (OUT)', width: 12, align: 'right', numFmt: '#,##0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'คงเหลือ', width: 11, align: 'right', numFmt: '#,##0', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'จุดสั่งซื้อ (ROP)', width: 12, align: 'right', numFmt: '#,##0', isInput: true },
        { header: 'มูลค่าคงคลัง', width: 15, align: 'right', numFmt: '#,##0', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'สถานะแจ้งเตือน', width: 15, align: 'center', isFormula: true },
      ],
      rows: [
        ['SKU-001', 'เมล็ดกาแฟคั่วกลาง 1kg', 'วัตถุดิบ', 420, 45, 60, 82, fx('E5+F5-G5'), 30, fx('H5*D5'), fx('IF(H5<=0,"สินค้าหมด!",IF(H5<=I5,"ต้องสั่งซื้อ!","ปกติ"))')],
        ['SKU-002', 'แก้วพลาสติก 16oz (แพ็ค 50)', 'บรรจุภัณฑ์', 65, 120, 100, 140, fx('E6+F6-G6'), 50, fx('H6*D6'), fx('IF(H6<=0,"สินค้าหมด!",IF(H6<=I6,"ต้องสั่งซื้อ!","ปกติ"))')],
        ['SKU-003', 'ผงมัทฉะเกรดพรีเมียม 500g', 'วัตถุดิบ', 690, 20, 15, 29, fx('E7+F7-G7'), 10, fx('H7*D7'), fx('IF(H7<=0,"สินค้าหมด!",IF(H7<=I7,"ต้องสั่งซื้อ!","ปกติ"))')],
        ['SKU-004', 'นมสดพาสเจอร์ไรส์ 2L', 'วัตถุดิบ', 92, 60, 120, 165, fx('E8+F8-G8'), 25, fx('H8*D8'), fx('IF(H8<=0,"สินค้าหมด!",IF(H8<=I8,"ต้องสั่งซื้อ!","ปกติ"))')],
        ['SKU-005', 'หลอดกระดาษรักษ์โลก (กล่อง)', 'บรรจุภัณฑ์', 110, 40, 30, 22, fx('E9+F9-G9'), 20, fx('H9*D9'), fx('IF(H9<=0,"สินค้าหมด!",IF(H9<=I9,"ต้องสั่งซื้อ!","ปกติ"))')],
        ['SKU-006', 'ไซรัปวานิลลา 750ml', 'วัตถุดิบ', 245, 18, 12, 30, fx('E10+F10-G10'), 8, fx('H10*D10'), fx('IF(H10<=0,"สินค้าหมด!",IF(H10<=I10,"ต้องสั่งซื้อ!","ปกติ"))')],
        ['SKU-007', 'กล่องเบเกอรี่พิมพ์ลาย (100 ใบ)', 'บรรจุภัณฑ์', 320, 35, 25, 28, fx('E11+F11-G11'), 15, fx('H11*D11'), fx('IF(H11<=0,"สินค้าหมด!",IF(H11<=I11,"ต้องสั่งซื้อ!","ปกติ"))')],
      ],
      totalLabel: 'รวมทั้งคลัง',
    }, t);
    const q = `'${inv.ws.name}'`;
    buildDashboardSheet(wb, {
      title: 'DASHBOARD ควบคุมสต็อกและแจ้งเตือน Reorder',
      subtitle: 'ตรวจจับ SKU ที่ใกล้หมดหรือสินค้าหมดทันที',
      cards: [
        { label: 'จำนวน SKU ทั้งหมด', value: fx(`COUNTA(${q}!A5:A11)`), numFmt: '0" รายการ"', sub: 'Active SKUs' },
        { label: 'มูลค่าสต็อกรวม', value: fx(`SUM(${q}!J5:J11)`), numFmt: '#,##0" ฿"', sub: 'Inventory Value', accent: 'FF059669' },
        { label: 'ต้องสั่งซื้อด่วน', value: fx(`COUNTIF(${q}!K5:K11,"ต้องสั่งซื้อ!")`), numFmt: '0" SKU"', sub: 'ต่ำกว่า ROP', accent: 'FFB45309' },
        { label: 'สินค้าหมด (Out of Stock)', value: fx(`COUNTIF(${q}!K5:K11,"สินค้าหมด!")`), numFmt: '0" SKU"', sub: 'สต็อก = 0', accent: 'FFBE123C' },
      ],
      summarySectionTitle: 'สรุปมูลค่าสต็อกแยกตามหมวดหมู่',
      summaryHeaders: ['หมวดหมู่', 'จำนวน SKU', 'จำนวนชิ้นคงเหลือ', 'มูลค่าคงคลัง (บาท)', 'สัดส่วน (%)'],
      summaryRows: ['วัตถุดิบ', 'บรรจุภัณฑ์'].map((cat, i) => [
        cat,
        fx(`COUNTIF(${q}!$C$5:$C$11,A${10 + i})`),
        fx(`SUMIF(${q}!$C$5:$C$11,A${10 + i},${q}!$H$5:$H$11)`),
        fx(`SUMIF(${q}!$C$5:$C$11,A${10 + i},${q}!$J$5:$J$11)`),
        fx(`IFERROR(D${10 + i}/SUM($D$10:$D$11),0)`),
      ]),
      summaryAligns: ['left', 'center', 'right', 'right', 'right'],
      summaryNumFmts: [undefined, '0', '#,##0', '#,##0', '0.0%'],
      summaryTotalRow: ['รวมทั้งหมด', fx('SUM(B10:B11)'), fx('SUM(C10:C11)'), fx('SUM(D10:D11)'), fx('SUM(E10:E11)')],
    }, t);
    wb.worksheets[1].orderNo = 0;
    addGuideSheet(wb, {
      title: 'Inventory Stock Tracker & Reorder Alert',
      category: 'การขายและสินค้าคงคลัง',
      description: 'ควบคุมรับเข้า-เบิกออกสินค้า คำนวณมูลค่าคงคลัง และแจ้งเตือนจุดสั่งซื้อ (Reorder Point) อัตโนมัติ',
      sheetOverview: [['Dashboard สรุปผล', 'ภาพรวมมูลค่าคลังและจำนวน SKU ใกล้หมด'], ['สต็อกสินค้าคงคลัง', 'ตารางรับ-จ่ายและแจ้งเตือนราย SKU']],
      formulasUsed: [['=ยกมา+รับเข้า-เบิกออก', 'คำนวณยอดคงเหลือ'], ['=IF(H<=0,"สินค้าหมด!",IF(H<=ROP,...))', 'แจ้งเตือนสถานะสต็อก']],
    }, t);
    return out('Inventory_Stock_Reorder_Alert.xlsx', await finalizeWorkbook(wb));
  }

  if (id === 'sal-2') {
    const t = THEMES.sales;
    const wb = createBaseWorkbook('รายงานสรุปยอดขาย Dashboard', 'Sales Report');
    const sr = buildStructuredSheet(wb, {
      sheetName: 'บันทึกยอดขายรายวัน',
      bannerTitle: 'รายงานบันทึกยอดขายประจำวัน/เดือน (Daily & Monthly Sales Report)',
      bannerSubtitle: 'สรุปยอดขาย ต้นทุน กำไรขั้นต้น และ % Margin แยกตามพนักงานขายและช่องทาง',
      columns: [
        { header: 'วันที่', width: 12, align: 'center', isInput: true },
        { header: 'เลขที่ออเดอร์', width: 13, align: 'center' },
        { header: 'พนักงานขาย', width: 16, align: 'center', isInput: true },
        { header: 'ช่องทาง', width: 13, align: 'center', isInput: true },
        { header: 'สินค้า/แพ็กเกจ', width: 22, isInput: true },
        { header: 'จำนวน', width: 9, align: 'center', numFmt: '#,##0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'ราคาขาย/หน่วย', width: 13, align: 'right', numFmt: '#,##0', isInput: true },
        { header: 'ต้นทุน/หน่วย', width: 13, align: 'right', numFmt: '#,##0', isInput: true },
        { header: 'ยอดขายรวม', width: 14, align: 'right', numFmt: '#,##0', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'กำไรขั้นต้น', width: 14, align: 'right', numFmt: '#,##0', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'Margin %', width: 11, align: 'right', numFmt: '0.0%', isFormula: true },
      ],
      rows: [
        ['2026-12-01', 'SO-1001', 'สมชาย', 'LINE OA', 'ERP Starter Pack', 3, 4500, 1800, fx('F5*G5'), fx('I5-(F5*H5)'), fx('IFERROR(J5/I5,0)')],
        ['2026-12-02', 'SO-1002', 'กมลชนก', 'Shopee', 'Payroll Excel Pro', 8, 1290, 420, fx('F6*G6'), fx('I6-(F6*H6)'), fx('IFERROR(J6/I6,0)')],
        ['2026-12-04', 'SO-1003', 'นภัสสร', 'B2B Direct', 'Enterprise Suite', 1, 28000, 11000, fx('F7*G7'), fx('I7-(F7*H7)'), fx('IFERROR(J7/I7,0)')],
        ['2026-12-06', 'SO-1004', 'สมชาย', 'Facebook', 'Stock Tracker', 6, 1590, 500, fx('F8*G8'), fx('I8-(F8*H8)'), fx('IFERROR(J8/I8,0)')],
        ['2026-12-09', 'SO-1005', 'กมลชนก', 'TikTok', 'Quotation VAT Kit', 12, 690, 200, fx('F9*G9'), fx('I9-(F9*H9)'), fx('IFERROR(J9/I9,0)')],
        ['2026-12-12', 'SO-1006', 'นภัสสร', 'LINE OA', 'Custom Dashboard', 2, 12500, 5200, fx('F10*G10'), fx('I10-(F10*H10)'), fx('IFERROR(J10/I10,0)')],
        ['2026-12-15', 'SO-1007', 'สมชาย', 'B2B Direct', 'Corporate Training', 1, 18000, 6500, fx('F11*G11'), fx('I11-(F11*H11)'), fx('IFERROR(J11/I11,0)')],
      ],
      totalLabel: 'รวมยอดขาย',
    }, t);
    const q = `'${sr.ws.name}'`;
    buildDashboardSheet(wb, {
      title: 'SALES DASHBOARD — สรุปยอดขายและกำไรตามทีม/ช่องทาง',
      subtitle: 'เชื่อมสูตร SUMIF / COUNTIF จากชีต บันทึกยอดขายรายวัน',
      cards: [
        { label: 'จำนวนออเดอร์', value: fx(`COUNTA(${q}!B5:B11)`), numFmt: '0" บิล"', sub: 'Total Orders' },
        { label: 'ยอดขายรวม', value: fx(`SUM(${q}!I5:I11)`), numFmt: '#,##0" ฿"', sub: 'Gross Revenue', accent: 'FF059669' },
        { label: 'กำไรขั้นต้นรวม', value: fx(`SUM(${q}!J5:J11)`), numFmt: '#,##0" ฿"', sub: 'Gross Profit', accent: 'FF0284C7' },
        { label: 'Margin เฉลี่ย', value: fx(`IFERROR(SUM(${q}!J5:J11)/SUM(${q}!I5:I11),0)`), numFmt: '0.0%', sub: 'GP %', accent: 'FFB45309' },
      ],
      summarySectionTitle: 'ผลงานแยกตามพนักงานขาย (Sales Rep Performance)',
      summaryHeaders: ['พนักงานขาย', 'จำนวนบิล', 'ยอดขายรวม', 'กำไรขั้นต้น', 'สัดส่วน (%)', 'กราฟแท่ง'],
      summaryRows: ['สมชาย', 'กมลชนก', 'นภัสสร'].map((rep, i) => [
        rep,
        fx(`COUNTIF(${q}!$C$5:$C$11,A${10 + i})`),
        fx(`SUMIF(${q}!$C$5:$C$11,A${10 + i},${q}!$I$5:$I$11)`),
        fx(`SUMIF(${q}!$C$5:$C$11,A${10 + i},${q}!$J$5:$J$11)`),
        fx(`IFERROR(C${10 + i}/SUM($C$10:$C$12),0)`),
        fx(`REPT("█",ROUND(E${10 + i}*18,0))`),
      ]),
      summaryAligns: ['left', 'center', 'right', 'right', 'right', 'left'],
      summaryNumFmts: [undefined, '0', '#,##0', '#,##0', '0.0%', undefined],
      summaryTotalRow: ['รวมทั้งหมด', fx('SUM(B10:B12)'), fx('SUM(C10:C12)'), fx('SUM(D10:D12)'), fx('SUM(E10:E12)'), ''],
    }, t);
    wb.worksheets[1].orderNo = 0;
    addGuideSheet(wb, {
      title: 'Daily & Monthly Sales Report Dashboard',
      category: 'การขายและสินค้าคงคลัง',
      description: 'สรุปยอดขาย กำไรขั้นต้น และเปรียบเทียบผลงานพนักงานขาย/ช่องทางอัตโนมัติ',
      sheetOverview: [['Dashboard สรุปผล', 'สรุปยอดขายตามพนักงานขาย'], ['บันทึกยอดขายรายวัน', 'รายละเอียดแต่ละออเดอร์']],
      formulasUsed: [['=SUMIF', 'รวมยอดขายและกำไรตามพนักงานขาย'], ['=IFERROR(กำไร/ยอดขาย,0)', 'คำนวณ GP Margin %']],
    }, t);
    return out('Sales_Report_Dashboard.xlsx', await finalizeWorkbook(wb));
  }

  if (id === 'sal-3') {
    const t = THEMES.sales;
    const wb = createBaseWorkbook('คำนวณค่าคอมมิชชั่นฝ่ายขาย', 'Sales Commission');
    const cm = buildStructuredSheet(wb, {
      sheetName: 'คำนวณค่าคอมมิชชั่น',
      bannerTitle: 'ตารางคำนวณค่าคอมมิชชั่นฝ่ายขายแบบขั้นบันได (Tiered Commission)',
      bannerSubtitle: 'เกณฑ์: <80% = 2% | 80-99% = 3% | 100-119% = 5% | >=120% = 7% + โบนัสพิเศษ 5,000 บาท',
      columns: [
        { header: 'รหัส', width: 9, align: 'center' },
        { header: 'พนักงานขาย', width: 20 },
        { header: 'เป้าหมาย/เดือน', width: 15, align: 'right', numFmt: '#,##0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'ยอดขายทำได้จริง', width: 15, align: 'right', numFmt: '#,##0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: '% ทำได้ตามเป้า', width: 14, align: 'right', numFmt: '0.0%', isFormula: true },
        { header: 'อัตราคอม (%)', width: 12, align: 'right', numFmt: '0.0%', isFormula: true },
        { header: 'ค่าคอมมิชชั่น', width: 14, align: 'right', numFmt: '#,##0', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'โบนัสทะลุเป้า', width: 13, align: 'right', numFmt: '#,##0', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'รวมรับพิเศษ', width: 15, align: 'right', numFmt: '#,##0', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
      ],
      rows: [
        ['SL-01', 'นายสมชาย ใจดี', 500000, 640000],
        ['SL-02', 'น.ส.นภัสสร เพชรแท้', 450000, 510000],
        ['SL-03', 'น.ส.กมลชนก ทองดี', 350000, 325000],
        ['SL-04', 'นายวรเมธ แข็งแรง', 300000, 220000],
        ['SL-05', 'น.ส.ปิยะนุช มากมี', 400000, 495000],
      ].map(([code, name, tgt, act], i) => {
        const r = 5 + i;
        return [
          code, name, tgt, act,
          fx(`IFERROR(D${r}/C${r},0)`),
          fx(`IF(E${r}>=1.2,0.07,IF(E${r}>=1,0.05,IF(E${r}>=0.8,0.03,0.02)))`),
          fx(`ROUND(D${r}*F${r},0)`),
          fx(`IF(E${r}>=1.2,5000,0)`),
          fx(`G${r}+H${r}`),
        ];
      }),
      totalLabel: 'รวมทีมขาย',
    }, t);
    addGuideSheet(wb, {
      title: 'Sales Commission Calculator',
      category: 'การขายและสินค้าคงคลัง',
      description: 'คำนวณค่าคอมมิชชั่นแบบขั้นบันไดตาม % เป้าหมายและโบนัสทะลุเป้า 120% อัตโนมัติ',
      sheetOverview: [[cm.ws.name, 'กรอกเป้าและยอดขายจริง ระบบเลือกเรทคอมฯ อัตโนมัติ']],
      formulasUsed: [['=IF(E>=1.2,0.07,...)', 'เลือกอัตราคอมมิชชั่นขั้นบันได 2%–7%']],
    }, t);
    return out('Sales_Commission_Calculator.xlsx', await finalizeWorkbook(wb));
  }

  if (id === 'sal-4') {
    const t = THEMES.sales;
    const wb = createBaseWorkbook('ใบสั่งซื้อสินค้า (Purchase Order)', 'Purchase Order');
    const po = buildStructuredSheet(wb, {
      sheetName: 'ใบสั่งซื้อ (PO)',
      bannerTitle: 'ใบสั่งซื้อสินค้า / วัตถุดิบ (PURCHASE ORDER — PO)',
      bannerSubtitle: 'บริษัท กดแล้วจบ ดิจิทัล จำกัด | เลขผู้เสียภาษี 0105568001234',
      metaPairs: [
        ['เลขที่ PO:', 'PO-2026-0309'], ['วันที่สั่งซื้อ:', '2026-12-08'],
        ['ผู้จำหน่าย (Vendor):', 'บจก. ซัพพลายเชน ไทยแลนด์'], ['กำหนดส่งมอบ:', '2026-12-15'],
        ['เครดิตเทอม:', '30 วัน หลังตรวจรับ'], ['สถานที่จัดส่ง:', 'คลังสินค้าบางนา กรุงเทพฯ'],
      ],
      columns: [
        { header: 'ลำดับ', width: 8, align: 'center' },
        { header: 'รหัสสินค้า', width: 12, align: 'center', isInput: true },
        { header: 'รายการสั่งซื้อ / สเปก', width: 32, isInput: true },
        { header: 'จำนวน', width: 10, align: 'right', numFmt: '#,##0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'หน่วย', width: 10, align: 'center', isInput: true },
        { header: 'ราคา/หน่วย', width: 14, align: 'right', numFmt: '#,##0.00', isInput: true },
        { header: 'รวมเงิน (บาท)', width: 16, align: 'right', numFmt: '#,##0.00', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
      ],
      rows: [
        [1, 'RM-101', 'เมล็ดกาแฟคั่วกลาง Arabica 100% (1kg)', 80, 'ถุง', 395, fx('D9*F9')],
        [2, 'PK-202', 'แก้วพลาสติก 16oz พิมพ์โลโก้ (แพ็ค 50)', 150, 'แพ็ค', 62, fx('D10*F10')],
        [3, 'PK-205', 'ฝาโดมใส 98mm (แพ็ค 50)', 150, 'แพ็ค', 35, fx('D11*F11')],
        [4, 'RM-109', 'ผงมัทฉะเกรดพิธี Uji 500g', 25, 'ถุง', 660, fx('D12*F12')],
      ],
      totalLabel: 'รวมก่อน VAT',
      enableAutoFilter: false,
    }, t);
    const sr = po.totalRow;
    po.ws.mergeCells(sr + 1, 1, sr + 1, 5);
    po.ws.getCell(sr + 1, 1).value = fx(`"ตัวอักษร: "&BAHTTEXT(G${sr + 2})`);
    po.ws.getCell(sr + 1, 1).font = { name: 'Tahoma', size: 9.5, italic: true, color: { argb: 'FF334155' } };
    po.ws.getCell(sr + 1, 6).value = 'VAT 7%';
    po.ws.getCell(sr + 1, 6).alignment = { horizontal: 'right', vertical: 'middle' };
    po.ws.getCell(sr + 1, 6).font = { name: 'Tahoma', size: 9.5, bold: true };
    po.ws.getCell(sr + 1, 7).value = fx(`ROUND(G${sr}*0.07,2)`);
    po.ws.getCell(sr + 1, 7).numFmt = '#,##0.00';
    po.ws.getCell(sr + 1, 7).font = { name: 'Tahoma', size: 9.5, bold: true };

    po.ws.getCell(sr + 2, 6).value = 'ยอดสั่งซื้อสุทธิ';
    po.ws.getCell(sr + 2, 6).alignment = { horizontal: 'right', vertical: 'middle' };
    po.ws.getCell(sr + 2, 6).font = { name: 'Tahoma', size: 10.5, bold: true, color: { argb: t.primary } };
    po.ws.getCell(sr + 2, 7).value = fx(`G${sr}+G${sr + 1}`);
    po.ws.getCell(sr + 2, 7).numFmt = '#,##0.00" ฿"';
    po.ws.getCell(sr + 2, 7).font = { name: 'Tahoma', size: 10.5, bold: true, color: { argb: t.primary } };

    const sigRow = sr + 4;
    const poSigs: Array<[number, number, string]> = [
      [1, 2, 'ผู้จัดทำ (ฝ่ายจัดซื้อ)'],
      [3, 5, 'ผู้ตรวจสอบ'],
      [6, 7, 'ผู้อนุมัติสั่งซื้อ'],
    ];
    po.ws.getRow(sigRow).height = 28;
    po.ws.getRow(sigRow + 1).height = 19;
    po.ws.getRow(sigRow + 2).height = 18;
    poSigs.forEach(([sc, ec, role]) => {
      po.ws.mergeCells(sigRow, sc, sigRow, ec);
      po.ws.mergeCells(sigRow + 1, sc, sigRow + 1, ec);
      po.ws.mergeCells(sigRow + 2, sc, sigRow + 2, ec);
      const l = po.ws.getCell(sigRow, sc);
      l.value = '...............................................';
      l.alignment = { horizontal: 'center', vertical: 'bottom' };
      l.font = { name: 'Tahoma', size: 9, color: { argb: 'FF475569' } };
      const r = po.ws.getCell(sigRow + 1, sc);
      r.value = role;
      r.alignment = { horizontal: 'center', vertical: 'middle' };
      r.font = { name: 'Tahoma', size: 9, bold: true, color: { argb: t.secondary } };
      const d = po.ws.getCell(sigRow + 2, sc);
      d.value = 'วันที่ ........ / ........ / 25....';
      d.alignment = { horizontal: 'center', vertical: 'middle' };
      d.font = { name: 'Tahoma', size: 8.5, color: { argb: 'FF64748B' } };
    });
    addGuideSheet(wb, {
      title: 'Purchase Order (PO) Template',
      category: 'การขายและสินค้าคงคลัง',
      description: 'แบบฟอร์มใบสั่งซื้อมาตรฐาน คำนวณยอดก่อน VAT, VAT 7% และยอดสั่งซื้อสุทธิพร้อมช่องลงนาม 3 ฝ่าย',
      sheetOverview: [['ใบสั่งซื้อ (PO)', 'แบบฟอร์มสั่งซื้อพร้อมพิมพ์ A4']],
      formulasUsed: [['=จำนวน*ราคา', 'คำนวณยอดต่อรายการ'], ['=ROUND(รวม*0.07,2)', 'คำนวณ VAT 7%']],
    }, t);
    return out('Purchase_Order_PO_Template.xlsx', await finalizeWorkbook(wb));
  }

  if (id === 'sal-5') {
    const t = THEMES.sales;
    const wb = createBaseWorkbook('เปรียบเทียบราคาซัพพลายเออร์', 'Vendor Comparison');
    const vc = buildStructuredSheet(wb, {
      sheetName: 'เปรียบเทียบราคา 3 เจ้า',
      bannerTitle: 'ตารางเปรียบเทียบราคาและคะแนนซัพพลายเออร์ (Vendor Price Comparison)',
      bannerSubtitle: 'เปรียบเทียบราคาเสนอ 3 ราย + ค้นหาราคาต่ำสุด (MIN) และผู้ชนะการประมูลอัตโนมัติ',
      columns: [
        { header: 'รายการสินค้า/บริการ', width: 26, isInput: true },
        { header: 'จำนวน', width: 9, align: 'center', numFmt: '#,##0', isInput: true },
        { header: 'เจ้า A (ราคา/หน่วย)', width: 15, align: 'right', numFmt: '#,##0', isInput: true },
        { header: 'เจ้า B (ราคา/หน่วย)', width: 15, align: 'right', numFmt: '#,##0', isInput: true },
        { header: 'เจ้า C (ราคา/หน่วย)', width: 15, align: 'right', numFmt: '#,##0', isInput: true },
        { header: 'ราคาต่ำสุด', width: 13, align: 'right', numFmt: '#,##0', isFormula: true },
        { header: 'ผู้เสนอถูกสุด', width: 13, align: 'center', isFormula: true },
        { header: 'รวมถูกสุด (บาท)', width: 15, align: 'right', numFmt: '#,##0', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'ประหยัดได้สูงสุด', width: 15, align: 'right', numFmt: '#,##0', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
      ],
      rows: [
        ['โน้ตบุ๊กทำงาน 16GB RAM', 10, 26900, 25400, 26200],
        ['จอมอนิเตอร์ 27" IPS', 10, 6400, 6800, 5950],
        ['เครื่องพิมพ์เลเซอร์สี', 2, 18500, 17900, 19200],
        ['ชุดเมาส์-คีย์บอร์ดไร้สาย', 15, 890, 950, 820],
        ['UPS สำรองไฟ 1000VA', 10, 2950, 2780, 3100],
      ].map(([item, qty, a, b, c], i) => {
        const r = 5 + i;
        return [
          item, qty, a, b, c,
          fx(`MIN(C${r}:E${r})`),
          fx(`IF(F${r}=C${r},"เจ้า A",IF(F${r}=D${r},"เจ้า B","เจ้า C"))`),
          fx(`B${r}*F${r}`),
          fx(`B${r}*(MAX(C${r}:E${r})-F${r})`),
        ];
      }),
      totalLabel: 'รวมทั้งโครงการ',
    }, t);
    buildStructuredSheet(wb, {
      sheetName: 'คะแนนถ่วงน้ำหนัก (Weighted)',
      bannerTitle: 'ตารางให้คะแนนคัดเลือกคู่ค้าแบบถ่วงน้ำหนัก (Weighted Vendor Scoring)',
      bannerSubtitle: 'ให้คะแนน 1–5 ในแต่ละเกณฑ์ สูตร SUMPRODUCT คำนวณคะแนนรวมสุทธิอัตโนมัติ',
      columns: [
        { header: 'เกณฑ์การประเมิน', width: 28 },
        { header: 'น้ำหนัก (%)', width: 13, align: 'right', numFmt: '0%', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'เจ้า A (1-5)', width: 13, align: 'center', numFmt: '0.0', isInput: true, totalFormula: (_c, f, l) => fx(`SUMPRODUCT(B${f}:B${l},C${f}:C${l})`) },
        { header: 'เจ้า B (1-5)', width: 13, align: 'center', numFmt: '0.0', isInput: true, totalFormula: (_c, f, l) => fx(`SUMPRODUCT(B${f}:B${l},D${f}:D${l})`) },
        { header: 'เจ้า C (1-5)', width: 13, align: 'center', numFmt: '0.0', isInput: true, totalFormula: (_c, f, l) => fx(`SUMPRODUCT(B${f}:B${l},E${f}:E${l})`) },
      ],
      rows: [
        ['ความคุ้มค่าของราคาเสนอ', 0.40, 3.8, 4.7, 4.3],
        ['คุณภาพสินค้าและมาตรฐานรับรอง', 0.25, 4.5, 4.4, 4.0],
        ['ระยะเวลาจัดส่งและ SLA', 0.15, 4.0, 4.5, 3.5],
        ['เครดิตเทอมและเงื่อนไขการชำระ', 0.10, 4.0, 4.5, 3.8],
        ['บริการหลังการขายและการรับประกัน', 0.10, 4.2, 4.6, 4.0],
      ],
      totalLabel: 'คะแนนถ่วงน้ำหนักสุทธิ (/5)',
      enableAutoFilter: false,
    }, t);
    addGuideSheet(wb, {
      title: 'Vendor Price Comparison & Scoring',
      category: 'การขายและสินค้าคงคลัง',
      description: 'เปรียบเทียบราคาซัพพลายเออร์ 3 ราย พร้อมคะแนนถ่วงน้ำหนักด้วย SUMPRODUCT',
      sheetOverview: [[vc.ws.name, 'หาราคาต่ำสุดและยอดประหยัดอัตโนมัติ'], ['คะแนนถ่วงน้ำหนัก (Weighted)', 'เปรียบเทียบคุณภาพและเงื่อนไข']],
      formulasUsed: [['=MIN(C:E)', 'หาราคาต่ำสุดต่อรายการ'], ['=SUMPRODUCT(น้ำหนัก,คะแนน)', 'คำนวณคะแนนคัดเลือกคู่ค้า']],
    }, t);
    return out('Vendor_Price_Comparison.xlsx', await finalizeWorkbook(wb));
  }

  return null;
}
