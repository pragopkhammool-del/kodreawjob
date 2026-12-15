import {
  THEMES,
  addGuideSheet,
  buildDashboardSheet,
  buildStructuredSheet,
  colLetter,
  createBaseWorkbook,
  finalizeWorkbook,
  FONT_THAI,
  fx,
  quoteSheet,
  safeSheetName,
  setupPrintLandscape,
  styleBanner,
  styleDataRow,
  styleTableHeader,
  styleTotalRow,
} from './libraryExcelHelpers.ts';

interface EmpSample {
  id: string; // 13-digit Thai ID stored strictly as text
  name: string;
  role: string;
  baseSalary: number;
  baseTax: number;
  startMonth: number; // 1-12
  endMonth: number; // 1-12
  decBonus: number;
  decBonusTax: number;
}

const THAI_MONTHS = [
  'ม.ค.',
  'ก.พ.',
  'มี.ค.',
  'เม.ย.',
  'พ.ค.',
  'มิ.ย.',
  'ก.ค.',
  'ส.ค.',
  'ก.ย.',
  'ต.ค.',
  'พ.ย.',
  'ธ.ค.',
] as const;

const SAMPLE_EMPLOYEES: EmpSample[] = [
  { id: '1100400123451', name: 'นายสมชาย ใจดี', role: 'ผู้จัดการฝ่ายขาย', baseSalary: 58000, baseTax: 2450, startMonth: 1, endMonth: 12, decBonus: 58000, decBonusTax: 5800 },
  { id: '1100800543219', name: 'น.ส.สุภาวดี เจริญกิจ', role: 'หัวหน้าฝ่ายบัญชี', baseSalary: 48000, baseTax: 1420, startMonth: 1, endMonth: 12, decBonus: 48000, decBonusTax: 3600 },
  { id: '3101200887654', name: 'นายธนกฤต วงศ์สวัสดิ์', role: 'วิศวกรโครงการ', baseSalary: 42000, baseTax: 980, startMonth: 1, endMonth: 12, decBonus: 42000, decBonusTax: 2520 },
  { id: '1509900441122', name: 'น.ส.พิมพ์ชนก รัตนกุล', role: 'นักวิเคราะห์ระบบ', baseSalary: 36000, baseTax: 540, startMonth: 1, endMonth: 12, decBonus: 36000, decBonusTax: 1800 },
  { id: '0100500998877', name: 'นายกิตติพงษ์ ช่างเก่ง', role: 'หัวหน้าช่างเทคนิค', baseSalary: 32000, baseTax: 320, startMonth: 1, endMonth: 12, decBonus: 32000, decBonusTax: 1280 },
  { id: '1101400332215', name: 'น.ส.อารียา ใจงาม', role: 'เจ้าหน้าที่ HR อาวุโส', baseSalary: 28000, baseTax: 180, startMonth: 1, endMonth: 12, decBonus: 28000, decBonusTax: 840 },
  { id: '1400700665543', name: 'นายณัฐพล ศรีสุข', role: 'นักพัฒนาซอฟต์แวร์ (เข้า เม.ย.)', baseSalary: 38000, baseTax: 680, startMonth: 4, endMonth: 12, decBonus: 28500, decBonusTax: 1425 },
  { id: '1102000771188', name: 'น.ส.วราภรณ์ สุขใจ', role: 'ประสานงานขาย (เข้า ก.ค.)', baseSalary: 25000, baseTax: 90, startMonth: 7, endMonth: 12, decBonus: 12500, decBonusTax: 250 },
  { id: '3500400229910', name: 'นายประเสริฐ มั่นคง', role: 'หัวหน้าคลัง (ลาออก ส.ค.)', baseSalary: 34000, baseTax: 410, startMonth: 1, endMonth: 8, decBonus: 0, decBonusTax: 0 },
  { id: '1103700112299', name: 'น.ส.กัญญารัตน์ ใจบุญ', role: 'การตลาดดิจิทัล (เข้า พ.ค.)', baseSalary: 30000, baseTax: 240, startMonth: 5, endMonth: 12, decBonus: 20000, decBonusTax: 600 },
];

/**
 * 1) PND1K_Auto_Pull_PND1_12Months.xlsx
 * Complete 16-sheet workbook demonstrating how an empty 12-month PND.1Kor table
 * automatically pulls Income & WHT from 12 monthly PND.1 sheets via VLOOKUP + INDIRECT + IFERROR.
 */
export async function buildPnd1kAutoVlookupWorkbook(): Promise<Buffer> {
  const t = THEMES.finance;
  const wb = createBaseWorkbook(
    'ตัวอย่างสอนทำ ภ.ง.ด.1ก ดึงข้อมูลจาก ภ.ง.ด.1 ทั้ง 12 เดือนอัตโนมัติ (VLOOKUP + INDIRECT)',
    'PND.1 Monthly to PND.1Kor Annual Auto Lookup Tutorial'
  );

  // Create sheets in logical order: Summary -> Income 12M -> Tax 12M -> 12 Monthly Sheets -> Guide
  const wsSummary = wb.addWorksheet(safeSheetName(wb, '1_สรุป_ภงด1ก_ทั้งปี'), {
    properties: { tabColor: { argb: t.primary } },
    views: [{ state: 'frozen', xSplit: 3, ySplit: 6 }],
  });
  const wsInc12 = wb.addWorksheet(safeSheetName(wb, '2_ดึงเงินได้_12เดือน'), {
    properties: { tabColor: { argb: 'FF0284C7' } },
    views: [{ state: 'frozen', xSplit: 3, ySplit: 5 }],
  });
  const wsTax12 = wb.addWorksheet(safeSheetName(wb, '3_ดึงภาษี_12เดือน'), {
    properties: { tabColor: { argb: 'FFD97706' } },
    views: [{ state: 'frozen', xSplit: 3, ySplit: 5 }],
  });

  // Build 12 monthly PND.1 source sheets ('ม.ค.' .. 'ธ.ค.')
  // Fixed structure: Row 5 = Header, Rows 6..30 = Employee rows
  // Col A: ลำดับ | Col B: เลขบัตร 13 หลัก (Text) | Col C: ชื่อ-สกุล | Col D: ตำแหน่ง | Col E: เงินได้ 40(1) | Col F: ภาษี ภ.ง.ด.1
  THAI_MONTHS.forEach((mName, mIdx) => {
    const monthNum = mIdx + 1;
    const mWs = wb.addWorksheet(safeSheetName(wb, mName), {
      properties: { tabColor: { argb: 'FF64748B' } },
      views: [{ state: 'frozen', ySplit: 5 }],
    });
    mWs.columns = [
      { width: 8 },
      { width: 18 },
      { width: 26 },
      { width: 26 },
      { width: 16 },
      { width: 15 },
      { width: 22 },
    ];
    styleBanner(
      mWs,
      7,
      `ข้อมูลแบบยื่น ภ.ง.ด.1 ประจำเดือน ${mName} 2569 (ไฟล์ต้นทางรายเดือน)`,
      'คอลัมน์ B = เลขบัตร 13 หลัก (Text) | คอลัมน์ E = เงินได้ 40(1) [คอลัมน์ที่ 4 จาก B] | คอลัมน์ F = ภาษี [คอลัมน์ที่ 5 จาก B]',
      t
    );
    mWs.getRow(3).height = 8;
    mWs.mergeCells('A4:G4');
    const info = mWs.getCell('A4');
    info.value = `งวดเดือนที่ ${monthNum}/2569 — สังเกตว่าพนักงานที่เข้าใหม่หรือลาออกจะไม่มีชื่อในเดือนนั้น (สูตร ภ.ง.ด.1ก จะคืนค่า 0 อัตโนมัติ)`;
    info.font = { name: FONT_THAI, size: 9, italic: true, color: { argb: t.textOnSoft } };
    info.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: t.softBg } };
    mWs.getRow(4).height = 20;

    const hRow = mWs.getRow(5);
    ['ลำดับ', 'เลขบัตร 13 หลัก (คีย์)', 'ชื่อ-นามสกุล', 'ตำแหน่ง', 'เงินได้ 40(1) (฿)', 'ภาษี ภ.ง.ด.1 (฿)', 'หมายเหตุงวด'].forEach(
      (h, ci) => {
        hRow.getCell(ci + 1).value = h;
      }
    );
    styleTableHeader(hRow, 7, t.secondary, t.borderAccent);

    const activeEmps = SAMPLE_EMPLOYEES.filter(
      (e) => monthNum >= e.startMonth && monthNum <= e.endMonth
    );

    activeEmps.forEach((emp, rIdx) => {
      const r = mWs.getRow(6 + rIdx);
      const isDec = monthNum === 12;
      const income = emp.baseSalary + (isDec ? emp.decBonus : 0);
      const tax = emp.baseTax + (isDec ? emp.decBonusTax : 0);
      const note =
        isDec && emp.decBonus > 0
          ? 'รวมโบนัสประจำปี'
          : monthNum === emp.startMonth && emp.startMonth > 1
            ? 'เริ่มงานเดือนแรก'
            : monthNum === emp.endMonth && emp.endMonth < 12
              ? 'งวดสุดท้ายก่อนลาออก'
              : 'ปกติ';

      r.getCell(1).value = rIdx + 1;
      const idCell = r.getCell(2);
      idCell.value = emp.id;
      idCell.numFmt = '@';
      r.getCell(3).value = emp.name;
      r.getCell(4).value = emp.role;
      r.getCell(5).value = income;
      r.getCell(6).value = tax;
      r.getCell(7).value = note;

      styleDataRow(r, 7, rIdx % 2 === 1, t, {
        alignments: ['center', 'center', 'left', 'left', 'right', 'right', 'center'],
        numFmts: ['0', '@', undefined, undefined, '#,##0.00', '#,##0.00', undefined],
        inputCols: [2, 5, 6],
      });
    });

    const lastDataRow = 5 + activeEmps.length;
    const totRowNum = lastDataRow + 1;
    const tot = mWs.getRow(totRowNum);
    tot.getCell(1).value = 'รวม';
    tot.getCell(3).value = fx(`COUNTA(B6:B${lastDataRow})&" คน"`);
    tot.getCell(5).value = fx(`SUM(E6:E${lastDataRow})`);
    tot.getCell(6).value = fx(`SUM(F6:F${lastDataRow})`);
    styleTotalRow(
      tot,
      7,
      t,
      ['center', 'center', 'left', 'left', 'right', 'right', 'center'],
      [undefined, undefined, undefined, undefined, '#,##0.00', '#,##0.00', undefined]
    );
    setupPrintLandscape(mWs);
  });

  // Helper to build the 12-month pull sheet (used for both Income [colIdx 4] & Tax [colIdx 5])
  const build12MonthPullSheet = (
    ws: typeof wsInc12,
    title: string,
    subtitle: string,
    vlookupColIdx: number,
    monthlySourceColLetter: 'E' | 'F'
  ) => {
    const totalCols = 16; // A..C + 12 months (D..O) + P (Total)
    ws.columns = [
      { width: 7 },
      { width: 17 },
      { width: 24 },
      ...THAI_MONTHS.map(() => ({ width: 12.5 })),
      { width: 16 },
    ];
    styleBanner(ws, totalCols, title, subtitle, t);
    ws.getRow(3).height = 8;

    // Row 4: Exact sheet names for INDIRECT dynamic lookup
    const r4 = ws.getRow(4);
    r4.height = 21;
    ws.mergeCells('A4:C4');
    const lbl4 = ws.getCell('A4');
    lbl4.value = 'ชื่อแท็บชีต ภ.ง.ด.1 ต้นทาง (ใช้อ้างอิงกับสูตร INDIRECT) →';
    lbl4.font = { name: FONT_THAI, size: 8.5, bold: true, color: { argb: t.textOnSoft } };
    lbl4.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: t.softBg } };
    lbl4.alignment = { vertical: 'middle', horizontal: 'right' };

    THAI_MONTHS.forEach((m, i) => {
      const c = r4.getCell(4 + i);
      c.value = m;
      c.font = { name: FONT_THAI, size: 9, bold: true, color: { argb: 'FF0F172A' } };
      c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: t.inputBg } };
      c.alignment = { vertical: 'middle', horizontal: 'center' };
      c.border = {
        top: { style: 'thin', color: { argb: t.borderAccent } },
        bottom: { style: 'thin', color: { argb: t.borderAccent } },
        left: { style: 'thin', color: { argb: t.borderAccent } },
        right: { style: 'thin', color: { argb: t.borderAccent } },
      };
    });
    const p4 = r4.getCell(16);
    p4.value = '12 เดือน';
    p4.font = { name: FONT_THAI, size: 8.5, bold: true, color: { argb: 'FF475569' } };
    p4.alignment = { vertical: 'middle', horizontal: 'center' };

    // Row 5: Table Header
    const hRow = ws.getRow(5);
    ['ลำดับ', 'เลขบัตร 13 หลัก', 'ชื่อ-นามสกุล', ...THAI_MONTHS, 'รวมทั้งปี (฿)'].forEach((h, i) => {
      hRow.getCell(i + 1).value = h;
    });
    styleTableHeader(hRow, totalCols, t.secondary, t.borderAccent);

    // Rows 6..15: Employees + live INDIRECT(VLOOKUP)
    SAMPLE_EMPLOYEES.forEach((emp, idx) => {
      const rn = 6 + idx;
      const r = ws.getRow(rn);
      r.getCell(1).value = idx + 1;
      const idCell = r.getCell(2);
      idCell.value = emp.id;
      idCell.numFmt = '@';
      r.getCell(3).value = emp.name;

      for (let m = 0; m < 12; m += 1) {
        const mc = colLetter(4 + m); // D..O
        r.getCell(4 + m).value = fx(
          `IFERROR(VLOOKUP($B${rn},INDIRECT("'"&${mc}$4&"'!$B$5:$F$30"),${vlookupColIdx},FALSE),0)`
        );
      }
      r.getCell(16).value = fx(`SUM(D${rn}:O${rn})`);

      styleDataRow(r, totalCols, idx % 2 === 1, t, {
        alignments: ['center', 'center', 'left', ...Array(13).fill('right')],
        numFmts: ['0', '@', undefined, ...Array(13).fill('#,##0.00')],
        inputCols: [2],
        formulaCols: Array.from({ length: 13 }, (_, k) => 4 + k),
      });
    });

    // Row 16: Monthly Totals in ภ.ง.ด.1ก
    const r16 = ws.getRow(16);
    r16.getCell(1).value = 'รวม';
    r16.getCell(3).value = 'รวมยอดที่ดึงได้ (ภ.ง.ด.1ก)';
    for (let c = 4; c <= 16; c += 1) {
      const cl = colLetter(c);
      r16.getCell(c).value = fx(`SUM(${cl}6:${cl}15)`);
    }
    styleTotalRow(
      r16,
      totalCols,
      t,
      ['center', 'center', 'left', ...Array(13).fill('right')],
      [undefined, undefined, undefined, ...Array(13).fill('#,##0.00')]
    );

    // Row 17: Cross-check sum directly from each monthly sheet (numeric ลำดับ > 0 excludes the total row 'รวม')
    const r17 = ws.getRow(17);
    r17.getCell(1).value = 'เช็ก';
    r17.getCell(3).value = 'ยอดจริงในชีต ภ.ง.ด.1 รายเดือน';
    for (let m = 0; m < 12; m += 1) {
      const mc = colLetter(4 + m);
      r17.getCell(4 + m).value = fx(
        `SUMIF(INDIRECT("'"&${mc}$4&"'!$A$6:$A$30"),">0",INDIRECT("'"&${mc}$4&"'!$${monthlySourceColLetter}$6:$${monthlySourceColLetter}$30"))`
      );
    }
    r17.getCell(16).value = fx('SUM(D17:O17)');
    styleDataRow(r17, totalCols, false, t, {
      alignments: ['center', 'center', 'left', ...Array(13).fill('right')],
      numFmts: [undefined, undefined, undefined, ...Array(13).fill('#,##0.00')],
      formulaCols: Array.from({ length: 13 }, (_, k) => 4 + k),
    });

    // Row 18: Diff check (Must equal 0.00)
    const r18 = ws.getRow(18);
    r18.getCell(1).value = 'Diff';
    r18.getCell(3).value = 'ผลต่าง (ต้อง = 0.00 ทุกเดือน)';
    for (let c = 4; c <= 16; c += 1) {
      const cl = colLetter(c);
      r18.getCell(c).value = fx(`${cl}16-${cl}17`);
    }
    styleDataRow(r18, totalCols, true, t, {
      alignments: ['center', 'center', 'left', ...Array(13).fill('right')],
      numFmts: [undefined, undefined, undefined, ...Array(13).fill('#,##0.00;(#,##0.00);"0.00 ✓"')],
      formulaCols: Array.from({ length: 13 }, (_, k) => 4 + k),
    });

    setupPrintLandscape(ws);
  };

  const qInc = quoteSheet(wsInc12.name);
  const qTax = quoteSheet(wsTax12.name);

  build12MonthPullSheet(
    wsInc12,
    'ภ.ง.ด.1ก — ตารางดึง "เงินได้พึงประเมิน" ทั้ง 12 เดือนอัตโนมัติ',
    'สูตรหลัก: =IFERROR(VLOOKUP($B6,INDIRECT("\'"&D$4&"\'!$B$5:$F$30"),4,FALSE),0) — ไม่พบชื่อคืนค่า 0',
    4,
    'E'
  );
  build12MonthPullSheet(
    wsTax12,
    'ภ.ง.ด.1ก — ตารางดึง "ภาษีหัก ณ ที่จ่าย" ทั้ง 12 เดือนอัตโนมัติ',
    'สูตรหลัก: =IFERROR(VLOOKUP($B6,INDIRECT("\'"&D$4&"\'!$B$5:$F$30"),5,FALSE),0) — ไม่พบชื่อคืนค่า 0',
    5,
    'F'
  );

  // Build Sheet 1: Master ภ.ง.ด.1ก Annual Summary
  wsSummary.columns = [
    { width: 8 },
    { width: 18 },
    { width: 25 },
    { width: 26 },
    { width: 14 },
    { width: 18 },
    { width: 18 },
    { width: 13 },
    { width: 18 },
  ];
  styleBanner(
    wsSummary,
    9,
    'สรุปแบบยื่นประจำปี ภ.ง.ด.1ก (ดึงยอดรวม 12 เดือนจาก ภ.ง.ด.1 รายเดือนอัตโนมัติ)',
    'ตัวอย่างสอนทำจริง: กรอกข้อมูลในแท็บ ม.ค.–ธ.ค. → ชีต 2 & 3 ดึงยอดรายเดือน → ชีตนี้สรุปยอดทั้งปีพร้อมออก 50 ทวิ',
    t
  );
  wsSummary.getRow(3).height = 8;
  wsSummary.mergeCells('A4:I4');
  const s4 = wsSummary.getCell('A4');
  s4.value =
    'สถานะระบบ: เชื่อมโยงสูตร VLOOKUP + INDIRECT + IFERROR ครบ 12 เดือนเรียบร้อย | ผลต่างรวมทั้งปี = 0.00 บาท ✓';
  s4.font = { name: FONT_THAI, size: 9.5, bold: true, color: { argb: t.primary } };
  s4.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: t.softBg } };
  wsSummary.getRow(4).height = 22;

  const hSum = wsSummary.getRow(6);
  [
    'ลำดับ',
    'เลขบัตร 13 หลัก',
    'ชื่อ-นามสกุล',
    'ตำแหน่ง / สถานะ',
    'เดือนที่จ่าย',
    'เงินได้ทั้งปี (฿)',
    'ภาษีหักรวมทั้งปี (฿)',
    'ภาษีเฉลี่ย %',
    'สถานะ 50 ทวิ',
  ].forEach((h, i) => {
    hSum.getCell(i + 1).value = h;
  });
  styleTableHeader(hSum, 9, t.secondary, t.borderAccent);

  SAMPLE_EMPLOYEES.forEach((emp, i) => {
    const srcRow = 6 + i; // matches row 6..15 in wsInc12 & wsTax12
    const rn = 7 + i;
    const r = wsSummary.getRow(rn);
    r.getCell(1).value = i + 1;
    const idC = r.getCell(2);
    idC.value = emp.id;
    idC.numFmt = '@';
    r.getCell(3).value = emp.name;
    r.getCell(4).value = emp.role;
    r.getCell(5).value = fx(`COUNTIF(${qInc}!D${srcRow}:O${srcRow},">0")`);
    r.getCell(6).value = fx(`${qInc}!P${srcRow}`);
    r.getCell(7).value = fx(`${qTax}!P${srcRow}`);
    r.getCell(8).value = fx(`IFERROR(G${rn}/F${rn},0)`);
    r.getCell(9).value = fx(`IF(F${rn}>0,"พร้อมออก 50 ทวิ","ไม่มีเงินได้")`);

    styleDataRow(r, 9, i % 2 === 1, t, {
      alignments: ['center', 'center', 'left', 'left', 'center', 'right', 'right', 'right', 'center'],
      numFmts: ['0', '@', undefined, undefined, '0" ด."', '#,##0.00', '#,##0.00', '0.00%', undefined],
      inputCols: [2],
      formulaCols: [5, 6, 7, 8, 9],
    });
  });

  const sumTot = wsSummary.getRow(17);
  sumTot.getCell(1).value = 'รวม';
  sumTot.getCell(3).value = fx('COUNTA(B7:B16)&" คน"');
  sumTot.getCell(5).value = fx('AVERAGE(E7:E16)');
  sumTot.getCell(6).value = fx('SUM(F7:F16)');
  sumTot.getCell(7).value = fx('SUM(G7:G16)');
  sumTot.getCell(8).value = fx('IFERROR(G17/F17,0)');
  sumTot.getCell(9).value = fx(`IF(AND(${qInc}!P18=0,${qTax}!P18=0),"ยอดตรง 100% ✓","ตรวจสอบ Diff!")`);
  styleTotalRow(
    sumTot,
    9,
    t,
    ['center', 'center', 'left', 'left', 'center', 'right', 'right', 'right', 'center'],
    [undefined, undefined, undefined, undefined, '0.0', '#,##0.00', '#,##0.00', '0.00%', undefined]
  );
  setupPrintLandscape(wsSummary);

  addGuideSheet(
    wb,
    {
      title: 'คู่มือสอนทำ ภ.ง.ด.1ก ดึงข้อมูล ภ.ง.ด.1 ทั้ง 12 เดือนอัตโนมัติ',
      category: 'Excel & ภาษีเงินเดือน (คู่มือบทความ)',
      description:
        'ไฟล์ Workshop ฝึกทำจริง 16 ชีต สอนวิธีดึงยอดเงินได้และภาษีหัก ณ ที่จ่ายจากชีต ภ.ง.ด.1 รายเดือนทั้ง 12 เดือน มาลงแบบ ภ.ง.ด.1ก โดยค้นหาจากเลขบัตรประชาชน 13 หลักอัตโนมัติ',
      sheetOverview: [
        ['1_สรุป_ภงด1ก_ทั้งปี', 'ตารางสรุปยอดเงินได้-ภาษีทั้งปี ภ.ง.ด.1ก พร้อมเช็กผลต่าง 50 ทวิ'],
        ['2_ดึงเงินได้_12เดือน', 'ตาราง 12 เดือนที่ว่างไว้ → ดึงเงินได้อัตโนมัติด้วย VLOOKUP + INDIRECT'],
        ['3_ดึงภาษี_12เดือน', 'ตาราง 12 เดือน → ดึงภาษีหัก ณ ที่จ่ายอัตโนมัติจากคอลัมน์ที่ 5'],
        ['ม.ค. ถึง ธ.ค. (12 ชีต)', 'ข้อมูล ภ.ง.ด.1 รายเดือนต้นทาง (มีเคสเข้าใหม่/ลาออกระหว่างปีให้ทดสอบจริง)'],
      ],
      formulasUsed: [
        ['=IFERROR(VLOOKUP($B6,INDIRECT("\'"&D$4&"\'!$B$5:$F$30"),4,FALSE),0)', 'ดึงเงินได้จากชีตประจำเดือนด้วยเลขบัตร 13 หลัก (ไม่พบให้เป็น 0)'],
        ['=IFERROR(VLOOKUP($B6,INDIRECT("\'"&D$4&"\'!$B$5:$F$30"),5,FALSE),0)', 'ดึงภาษีหัก ณ ที่จ่ายจากคอลัมน์ที่ 5 ของชีตประจำเดือน'],
        ['=COUNTIF(D6:O6,">0")', 'นับจำนวนเดือนที่พนักงานได้รับเงินได้จริง'],
        ['=SUM(D6:O6)', 'รวมยอดเงินได้/ภาษีทั้งปีเพื่อนำไปกรอก ภ.ง.ด.1ก และ 50 ทวิ'],
      ],
      tips: [
        'จัดเก็บเลขบัตรประชาชน 13 หลักเป็น Text (Format @) ให้เหมือนกันทุกชีต เพื่อไม่ให้ Excel ตัดเลข 0 ตัวหน้าทิ้ง',
        'หาก 1 คนมีหลายบรรทัดในเดือนเดียวกัน (เช่น แยกบรรทัดเงินเดือนและโบนัส) ให้ใช้สูตร SUMIFS แทน VLOOKUP (ดูได้ในไฟล์ EWF/PND Workshop ไฟล์ที่ 2)',
        'ชื่อเดือนในแถวที่ 4 (ม.ค., ก.พ., ...) ต้องสะกดตรงกับชื่อแท็บชีตด้านล่างทุกตัวอักษร เพื่อให้ INDIRECT อ้างอิงถูกต้อง',
      ],
    },
    t
  );

  return finalizeWorkbook(wb);
}

/**
 * 2) PND1K_SUMIFS_MultiRow_ID_Cleaner.xlsx
 * Demonstrates SUMIFS (when an employee has multiple rows per month in PND.1)
 * + National ID formatting cleaner (TRIM / SUBSTITUTE / TEXT 13 digits).
 */
export async function buildPnd1kSumifsCleanerWorkbook(): Promise<Buffer> {
  const t = THEMES.hr;
  const wb = createBaseWorkbook(
    'ตัวอย่างสอนทำ ภ.ง.ด.1ก แบบ SUMIFS (1 คนหลายรายการ/เดือน) & สูตรล้างเลขบัตร 13 หลัก',
    'PND.1Kor SUMIFS & ID Cleaner Tutorial'
  );

  // Sheet 2: Combined 12-month source transactions (with multiple entries per person in same month)
  const rawRows: Array<Array<string | number>> = [
    ['1100400123451', 'นายสมชาย ใจดี', 'ม.ค.', 'เงินเดือน 40(1)', 58000, 2450],
    ['1100400123451', 'นายสมชาย ใจดี', 'ม.ค.', 'ค่าคอมมิชชั่น', 12000, 1200],
    ['1100400123451', 'นายสมชาย ใจดี', 'ก.พ.', 'เงินเดือน 40(1)', 58000, 2450],
    ['1100400123451', 'นายสมชาย ใจดี', 'มี.ค.', 'เงินเดือน 40(1)', 58000, 2450],
    ['1100400123451', 'นายสมชาย ใจดี', 'มี.ค.', 'โบนัสไตรมาส 1', 25000, 2500],
    ['1100400123451', 'นายสมชาย ใจดี', 'ธ.ค.', 'เงินเดือน + โบนัส', 116000, 8250],
    ['1100800543219', 'น.ส.สุภาวดี เจริญกิจ', 'ม.ค.', 'เงินเดือน 40(1)', 48000, 1420],
    ['1100800543219', 'น.ส.สุภาวดี เจริญกิจ', 'ก.พ.', 'เงินเดือน 40(1)', 48000, 1420],
    ['1100800543219', 'น.ส.สุภาวดี เจริญกิจ', 'ก.พ.', 'ค่าปิดงบประจำปี', 15000, 750],
    ['1100800543219', 'น.ส.สุภาวดี เจริญกิจ', 'มี.ค.', 'เงินเดือน 40(1)', 48000, 1420],
    ['1100800543219', 'น.ส.สุภาวดี เจริญกิจ', 'ธ.ค.', 'เงินเดือน + โบนัส', 96000, 5020],
    ['0100500998877', 'นายกิตติพงษ์ ช่างเก่ง', 'ม.ค.', 'เงินเดือน 40(1)', 32000, 320],
    ['0100500998877', 'นายกิตติพงษ์ ช่างเก่ง', 'ก.พ.', 'เงินเดือน 40(1)', 32000, 320],
    ['0100500998877', 'นายกิตติพงษ์ ช่างเก่ง', 'ก.พ.', 'OT/เบี้ยเลี้ยงหน้างาน', 8500, 255],
    ['0100500998877', 'นายกิตติพงษ์ ช่างเก่ง', 'มี.ค.', 'เงินเดือน 40(1)', 32000, 320],
    ['0100500998877', 'นายกิตติพงษ์ ช่างเก่ง', 'ธ.ค.', 'เงินเดือน + โบนัส', 64000, 1600],
    ['1400700665543', 'นายณัฐพล ศรีสุข', 'ก.พ.', 'เงินเดือน 40(1)', 38000, 680],
    ['1400700665543', 'นายณัฐพล ศรีสุข', 'มี.ค.', 'เงินเดือน 40(1)', 38000, 680],
    ['1400700665543', 'นายณัฐพล ศรีสุข', 'ธ.ค.', 'เงินเดือน + โบนัส', 66500, 2105],
  ];

  const srcSheet = buildStructuredSheet(
    wb,
    {
      sheetName: '2_ข้อมูล_ภงด1_รวมรายการ',
      bannerTitle: 'ฐานข้อมูลรายการจ่าย ภ.ง.ด.1 รายเดือน (กรณี 1 คนมีหลายบรรทัดในเดือนเดียว)',
      bannerSubtitle: 'สังเกตว่า นายสมชาย เดือน ม.ค. มี 2 บรรทัด (เงินเดือน + ค่าคอมฯ) — หากใช้ VLOOKUP จะได้แค่บรรทัดแรก ต้องใช้ SUMIFS',
      columns: [
        { header: 'ลำดับ', width: 8, align: 'center' },
        { header: 'เลขบัตร 13 หลัก', width: 18, align: 'center', numFmt: '@', isInput: true },
        { header: 'ชื่อ-นามสกุล', width: 24 },
        { header: 'เดือนที่ยื่น', width: 11, align: 'center', isInput: true },
        { header: 'ประเภทรายการจ่าย', width: 22 },
        {
          header: 'เงินได้พึงประเมิน (฿)',
          width: 18,
          align: 'right',
          numFmt: '#,##0.00',
          isInput: true,
          totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`),
        },
        {
          header: 'ภาษีหัก ณ ที่จ่าย (฿)',
          width: 17,
          align: 'right',
          numFmt: '#,##0.00',
          isInput: true,
          totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`),
        },
      ],
      rows: rawRows.map((r, i) => [i + 1, ...r]),
      totalLabel: 'รวมทุกรายการ',
    },
    t
  );

  // Sheet 1: SUMIFS Pivot-style Annual Table
  const wsMain = wb.addWorksheet(safeSheetName(wb, '1_สรุป_SUMIFS_หลายบรรทัด'), {
    properties: { tabColor: { argb: t.primary } },
    views: [{ state: 'frozen', xSplit: 3, ySplit: 5 }],
  });
  const qSrc = quoteSheet(srcSheet.ws.name);
  const srcFirst = srcSheet.firstDataRow; // 5
  const srcLast = srcSheet.lastDataRow; // 23
  const selMonths = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'ธ.ค.'];
  const totalCols = 9;

  wsMain.columns = [
    { width: 8 },
    { width: 18 },
    { width: 24 },
    { width: 15 },
    { width: 15 },
    { width: 15 },
    { width: 15 },
    { width: 18 },
    { width: 18 },
  ];
  styleBanner(
    wsMain,
    totalCols,
    'ดึงข้อมูล ภ.ง.ด.1ก ด้วยสูตร SUMIFS (บวกรวมให้อัตโนมัติแม้ 1 คนมีหลายบรรทัดในเดือนเดียวกัน)',
    `สูตรที่ใช้ในช่องเดือน: =SUMIFS(${qSrc}!$F$${srcFirst}:$F$${srcLast}, ${qSrc}!$B$${srcFirst}:$B$${srcLast}, $B6, ${qSrc}!$D$${srcFirst}:$D$${srcLast}, D$5)`,
    t
  );
  wsMain.getRow(3).height = 8;
  wsMain.mergeCells('A4:I4');
  const note4 = wsMain.getCell('A4');
  note4.value =
    'เทียบผลลัพธ์: ช่อง ม.ค. ของนายสมชาย = 70,000 บาท (รวม 58,000 + 12,000 ให้อัตโนมัติ!) ไม่ตกหล่นเหมือน VLOOKUP';
  note4.font = { name: FONT_THAI, size: 9, bold: true, color: { argb: 'FF047857' } };
  note4.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFECFDF5' } };
  wsMain.getRow(4).height = 22;

  const hRow = wsMain.getRow(5);
  ['ลำดับ', 'เลขบัตร 13 หลัก', 'ชื่อ-นามสกุล', ...selMonths, 'รวมเงินได้ (฿)', 'รวมภาษี (฿)'].forEach((h, i) => {
    hRow.getCell(i + 1).value = h;
  });
  styleTableHeader(hRow, totalCols, t.secondary, t.borderAccent);

  const emps = [
    ['1100400123451', 'นายสมชาย ใจดี'],
    ['1100800543219', 'น.ส.สุภาวดี เจริญกิจ'],
    ['0100500998877', 'นายกิตติพงษ์ ช่างเก่ง'],
    ['1400700665543', 'นายณัฐพล ศรีสุข'],
  ];
  emps.forEach(([eid, ename], idx) => {
    const rn = 6 + idx;
    const r = wsMain.getRow(rn);
    r.getCell(1).value = idx + 1;
    const idc = r.getCell(2);
    idc.value = eid;
    idc.numFmt = '@';
    r.getCell(3).value = ename;
    selMonths.forEach((_m, mi) => {
      const col = colLetter(4 + mi);
      r.getCell(4 + mi).value = fx(
        `SUMIFS(${qSrc}!$F$${srcFirst}:$F$${srcLast},${qSrc}!$B$${srcFirst}:$B$${srcLast},$B${rn},${qSrc}!$D$${srcFirst}:$D$${srcLast},${col}$5)`
      );
    });
    r.getCell(8).value = fx(`SUM(D${rn}:G${rn})`);
    r.getCell(9).value = fx(`SUMIF(${qSrc}!$B$${srcFirst}:$B$${srcLast},$B${rn},${qSrc}!$G$${srcFirst}:$G$${srcLast})`);

    styleDataRow(r, totalCols, idx % 2 === 1, t, {
      alignments: ['center', 'center', 'left', 'right', 'right', 'right', 'right', 'right', 'right'],
      numFmts: ['0', '@', undefined, '#,##0.00', '#,##0.00', '#,##0.00', '#,##0.00', '#,##0.00', '#,##0.00'],
      inputCols: [2],
      formulaCols: [4, 5, 6, 7, 8, 9],
    });
  });

  const totM = wsMain.getRow(10);
  totM.getCell(1).value = 'รวม';
  totM.getCell(3).value = 'รวมยอดทั้งหมด';
  for (let c = 4; c <= 9; c += 1) {
    const cl = colLetter(c);
    totM.getCell(c).value = fx(`SUM(${cl}6:${cl}9)`);
  }
  styleTotalRow(
    totM,
    totalCols,
    t,
    ['center', 'center', 'left', 'right', 'right', 'right', 'right', 'right', 'right'],
    [undefined, undefined, undefined, '#,##0.00', '#,##0.00', '#,##0.00', '#,##0.00', '#,##0.00', '#,##0.00']
  );
  setupPrintLandscape(wsMain);
  wsMain.orderNo = 0;

  // Sheet 3: Messy ID Cleaner Workshop
  const cleanRows = [
    ['1-1004-00123-45-1', 'ขีดคั่น (จากโปรแกรมเก่า)'],
    [' 1100800543219 ', 'มีช่องว่างหัว-ท้าย'],
    [100500998877, 'ถูกตัดเลข 0 ตัวหน้า (เป็นตัวเลข 12 หลัก)'],
    ['1-4007-00665-54-3 ', 'มีขีดคั่น + ช่องว่างท้าย'],
    ['1100400123451', 'ซ้ำกับแถวที่ 1 (ทดสอบตรวจเลขซ้ำ)'],
  ];
  buildStructuredSheet(
    wb,
    {
      sheetName: '3_ล้างเลขบัตรประชาชน',
      bannerTitle: 'Workshop แก้ปัญหาเลขบัตร 13 หลักไม่แมตช์ (#N/A) ก่อนดึงข้อมูล ภ.ง.ด.1ก',
      bannerSubtitle: 'ใช้ TRIM + SUBSTITUTE ลบขีด/ช่องว่าง และ TEXT(..., "0000000000000") เติมเลข 0 ตัวหน้าให้ครบ 13 หลัก',
      columns: [
        { header: 'เลขบัตรดิบ (มีปัญหา)', width: 24, isInput: true },
        { header: 'สาเหตุที่ทำให้สูตร #N/A', width: 30 },
        { header: 'ตัดขีด & ช่องว่าง (สูตร)', width: 22, align: 'center', numFmt: '@', isFormula: true },
        { header: 'บังคับครบ 13 หลัก (สูตร)', width: 22, align: 'center', numFmt: '@', isFormula: true },
        { header: 'จำนวนตัวอักษร', width: 14, align: 'center', numFmt: '0', isFormula: true },
        { header: 'ตรวจเลขซ้ำ', width: 15, align: 'center', isFormula: true },
      ],
      rows: cleanRows.map(([raw, reason], i) => {
        const rn = 5 + i;
        return [
          raw,
          reason,
          fx(`TRIM(SUBSTITUTE(A${rn},"-",""))`),
          fx(`TEXT(C${rn},"0000000000000")`),
          fx(`LEN(D${rn})`),
          fx(`IF(COUNTIF($D$5:$D$9,D${rn})>1,"พบเลขซ้ำ!","ไม่ซ้ำ ✓")`),
        ];
      }),
      footerNotes: [
        'เมื่อได้เลขบัตรสะอาดในคอลัมน์ D แล้ว ให้ Copy → Paste Values (วางเฉพาะค่า) เพื่อนำไปใช้เป็นคีย์หลักใน ภ.ง.ด.1 และ ภ.ง.ด.1ก',
      ],
    },
    t
  );

  addGuideSheet(
    wb,
    {
      title: 'คู่มือสอนทำ ภ.ง.ด.1ก แบบ SUMIFS & ล้างเลขบัตร 13 หลัก',
      category: 'Excel & ภาษีเงินเดือน (คู่มือบทความ)',
      description:
        'สอนวิธีใช้ SUMIFS เมื่อพนักงาน 1 คนมีหลายรายการจ่ายในเดือนเดียว และสอนล้างฟอร์แมตเลขบัตรประชาชนที่ไม่ตรงกันจนเกิด #N/A',
      sheetOverview: [
        ['1_สรุป_SUMIFS_หลายบรรทัด', 'สรุปเงินได้รายเดือนด้วย SUMIFS ไม่พลาดยอดโบนัส/ค่าคอมฯ'],
        ['2_ข้อมูล_ภงด1_รวมรายการ', 'ตารางรายการจ่ายที่มีหลายบรรทัดต่อคนใน 1 เดือน'],
        ['3_ล้างเลขบัตรประชาชน', 'รวมสูตรแก้ขีดคั่น ช่องว่าง และเลข 0 หน้าหาย'],
      ],
      formulasUsed: [
        ['=SUMIFS(ยอดเงิน,คอลัมน์เลขบัตร,เลขบัตรเรา,คอลัมน์เดือน,เดือน)', 'ดึงและบวกรวมยอดทุกบรรทัดที่ตรงทั้งเลขบัตรและเดือน'],
        ['=TRIM(SUBSTITUTE(A5,"-",""))', 'ลบขีดกลาง - และช่องว่างส่วนเกินทั้งหมด'],
        ['=TEXT(C5,"0000000000000")', 'แปลงเลขให้ครบ 13 หลักโดยไม่ตัดเลข 0 ตัวหน้าทิ้ง'],
      ],
    },
    t
  );

  return finalizeWorkbook(wb);
}

/**
 * 3) HR_Accounting_Formula_Workshop.xlsx
 * Companion practice file for HR/Accounting formulas article: VLOOKUP, INDEX/MATCH, SUMIFS, COUNTIFS, ROUND, BAHTTEXT.
 */
export async function buildHrLookupWorkshopWorkbook(): Promise<Buffer> {
  const t = THEMES.employee;
  const wb = createBaseWorkbook(
    'ไฟล์ฝึกปฏิบัติสูตร Excel งาน HR & บัญชี (VLOOKUP, INDEX/MATCH, SUMIFS, BAHTTEXT)',
    'HR & Accounting Excel Formulas Workshop'
  );

  const dbSheet = buildStructuredSheet(
    wb,
    {
      sheetName: '1_ฐานข้อมูลพนักงาน',
      bannerTitle: 'ฐานข้อมูลพนักงานหลัก (Master Employee Table)',
      bannerSubtitle: 'ใช้เป็นตารางต้นทางให้สูตร VLOOKUP, INDEX/MATCH และ SUMIFS ดึงข้อมูลไปคำนวณ',
      columns: [
        { header: 'รหัสพนักงาน', width: 13, align: 'center', isInput: true },
        { header: 'เลขบัตร 13 หลัก', width: 17, align: 'center', numFmt: '@', isInput: true },
        { header: 'ชื่อ-นามสกุล', width: 22 },
        { header: 'แผนก', width: 15, align: 'center' },
        { header: 'เงินเดือนฐาน (฿)', width: 15, align: 'right', numFmt: '#,##0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'ค่าตำแหน่ง (฿)', width: 14, align: 'right', numFmt: '#,##0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'รายได้รวม/ด. (฿)', width: 15, align: 'right', numFmt: '#,##0', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'ปกส. 5% (เพดาน 750)', width: 16, align: 'right', numFmt: '#,##0', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
      ],
      rows: [
        ['EMP-001', '1100400123451', 'นายสมชาย ใจดี', 'ฝ่ายขาย', 45000, 8000],
        ['EMP-002', '1100800543219', 'น.ส.สุภาวดี เจริญกิจ', 'บัญชีและการเงิน', 42000, 6000],
        ['EMP-003', '3101200887654', 'นายธนกฤต วงศ์สวัสดิ์', 'วิศวกรรม', 38000, 4000],
        ['EMP-004', '1509900441122', 'น.ส.พิมพ์ชนก รัตนกุล', 'ไอที', 36000, 3000],
        ['EMP-005', '0100500998877', 'นายกิตติพงษ์ ช่างเก่ง', 'วิศวกรรม', 29000, 2000],
        ['EMP-006', '1101400332215', 'น.ส.อารียา ใจงาม', 'ฝ่ายบุคคล (HR)', 28000, 2000],
        ['EMP-007', '1400700665543', 'นายณัฐพล ศรีสุข', 'ไอที', 35000, 2500],
        ['EMP-008', '1102000771188', 'น.ส.วราภรณ์ สุขใจ', 'ฝ่ายขาย', 24000, 1500],
      ].map(([code, nid, name, dept, sal, pos], i) => {
        const rn = 5 + i;
        return [
          code,
          nid,
          name,
          dept,
          sal,
          pos,
          fx(`E${rn}+F${rn}`),
          fx(`ROUND(MIN(E${rn},15000)*0.05,0)`),
        ];
      }),
      totalLabel: 'รวมทั้งองค์กร (8 คน)',
    },
    t
  );

  const qDb = quoteSheet(dbSheet.ws.name);
  const lookupSheet = buildStructuredSheet(
    wb,
    {
      sheetName: '2_ฝึก_VLOOKUP_INDEX',
      bannerTitle: 'Workshop เปรียบเทียบ VLOOKUP vs INDEX/MATCH และ BAHTTEXT',
      bannerSubtitle: 'ลองเปลี่ยนรหัสพนักงานในคอลัมน์ A (เช่น EMP-001 ถึง EMP-008) แล้วดูผลลัพธ์เปลี่ยนอัตโนมัติ',
      columns: [
        { header: 'รหัสที่ค้นหา (พิมพ์แก้ได้)', width: 20, align: 'center', isInput: true },
        { header: 'ชื่อ-สกุล (VLOOKUP)', width: 22, isFormula: true },
        { header: 'แผนก (INDEX/MATCH)', width: 17, align: 'center', isFormula: true },
        { header: 'รายได้รวม (VLOOKUP)', width: 17, align: 'right', numFmt: '#,##0', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'ปกส. (INDEX/MATCH)', width: 17, align: 'right', numFmt: '#,##0', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'รับสุทธิก่อนภาษี (฿)', width: 17, align: 'right', numFmt: '#,##0', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'อ่านเป็นภาษาไทย (BAHTTEXT)', width: 34, isFormula: true },
      ],
      rows: ['EMP-001', 'EMP-003', 'EMP-005', 'EMP-007', 'EMP-999'].map((empId, i) => {
        const rn = 5 + i;
        return [
          empId,
          fx(`IFERROR(VLOOKUP(A${rn},${qDb}!$A$5:$H$12,3,FALSE),"ไม่พบรหัสพนักงาน")`),
          fx(`IFERROR(INDEX(${qDb}!$D$5:$D$12,MATCH(A${rn},${qDb}!$A$5:$A$12,0)),"-")`),
          fx(`IFERROR(VLOOKUP(A${rn},${qDb}!$A$5:$H$12,7,FALSE),0)`),
          fx(`IFERROR(INDEX(${qDb}!$H$5:$H$12,MATCH(A${rn},${qDb}!$A$5:$A$12,0)),0)`),
          fx(`D${rn}-E${rn}`),
          fx(`BAHTTEXT(F${rn})`),
        ];
      }),
      totalLabel: 'รวมยอดตัวอย่าง',
      footerNotes: [
        'แถวสุดท้าย (EMP-999) ใส่ไว้ทดสอบสูตร IFERROR — แทนที่จะขึ้น #N/A สูตรจะแจ้งข้อความอ่านง่ายและคืนเลข 0 เพื่อให้ SUM รวมยอดต่อได้',
      ],
    },
    t
  );

  buildDashboardSheet(
    wb,
    {
      sheetName: '3_สรุปแผนก_SUMIFS',
      title: 'DASHBOARD — สรุปค่าใช้จ่ายเงินเดือนแยกตามแผนก (COUNTIF / SUMIF / AVERAGEIF)',
      subtitle: 'ผูกสูตรดึงจากแท็บ 1_ฐานข้อมูลพนักงาน อัปเดตอัตโนมัติเมื่อแก้ไขเงินเดือน',
      cards: [
        { label: 'จำนวนพนักงานรวม', value: fx(`COUNTA(${qDb}!A5:A12)`), numFmt: '0" คน"', sub: 'COUNTA' },
        { label: 'งบเงินเดือน+ตำแหน่ง/ด.', value: fx(`SUM(${qDb}!G5:G12)`), numFmt: '#,##0" ฿"', sub: 'SUM', accent: 'FF059669' },
        { label: 'ประกันสังคมหักรวม/ด.', value: fx(`SUM(${qDb}!H5:H12)`), numFmt: '#,##0" ฿"', sub: 'ROUND + MIN', accent: 'FF0284C7' },
        { label: 'รายได้เฉลี่ย/คน', value: fx(`AVERAGE(${qDb}!G5:G12)`), numFmt: '#,##0" ฿"', sub: 'AVERAGE', accent: 'FFD97706' },
      ],
      summarySectionTitle: 'สรุปรายแผนกด้วยสูตร COUNTIF, SUMIF และ AVERAGEIF',
      summaryHeaders: ['แผนก', 'จำนวนคน (COUNTIF)', 'งบเงินเดือนรวม (SUMIF)', 'ค่าเฉลี่ย/คน (AVERAGEIF)', 'สัดส่วน (%)'],
      summaryRows: ['ฝ่ายขาย', 'บัญชีและการเงิน', 'วิศวกรรม', 'ไอที', 'ฝ่ายบุคคล (HR)'].map((dept, i) => [
        dept,
        fx(`COUNTIF(${qDb}!D5:D12,"${dept}")`),
        fx(`SUMIF(${qDb}!D5:D12,"${dept}",${qDb}!G5:G12)`),
        fx(`IFERROR(AVERAGEIF(${qDb}!D5:D12,"${dept}",${qDb}!G5:G12),0)`),
        fx(`IFERROR(C${10 + i}/SUM($C$10:$C$14),0)`),
      ]),
      summaryAligns: ['left', 'center', 'right', 'right', 'right'],
      summaryNumFmts: [undefined, '0', '#,##0', '#,##0', '0.0%'],
      summaryTotalRow: ['รวมทุกแผนก', fx('SUM(B10:B14)'), fx('SUM(C10:C14)'), fx('IFERROR(C15/B15,0)'), fx('SUM(E10:E14)')],
    },
    t
  );

  addGuideSheet(
    wb,
    {
      title: 'HR & Accounting Excel Formula Workshop',
      category: 'Excel & ภาษีเงินเดือน (คู่มือบทความ)',
      description:
        'ไฟล์ฝึกทำสูตร Excel ยอดนิยมสำหรับงาน HR และบัญชี: VLOOKUP, INDEX/MATCH, IFERROR, SUMIF, COUNTIF, AVERAGEIF, ROUND, BAHTTEXT',
      sheetOverview: [
        ['1_ฐานข้อมูลพนักงาน', 'ตารางข้อมูลพนักงานหลัก (แก้ไขตัวเลขเงินเดือนทดสอบได้)'],
        [lookupSheet.ws.name, 'เปรียบเทียบ VLOOKUP vs INDEX/MATCH และ BAHTTEXT ในตารางเดียว'],
        ['3_สรุปแผนก_SUMIFS', 'สรุปงบเงินเดือนรายแผนกอัตโนมัติด้วย COUNTIF / SUMIF'],
      ],
      formulasUsed: [
        ['=IFERROR(VLOOKUP(A5,ตาราง,คอลัมน์,FALSE),0)', 'ค้นหาจากรหัสและป้องกัน Error #N/A'],
        ['=INDEX(คอลัมน์ผลลัพธ์,MATCH(A5,คอลัมน์คีย์,0))', 'ค้นหาแบบยืดหยุ่น (ดึงข้ามซ้าย-ขวาได้อิสระ)'],
        ['=SUMIF(ช่วงแผนก,"ฝ่ายขาย",ช่วงเงินเดือน)', 'รวมยอดเงินเดือนเฉพาะแผนกที่กำหนด'],
        ['=ROUND(MIN(E5,15000)*0.05,0)', 'คำนวณประกันสังคม 5% เพดานฐาน 15,000 บาท'],
        ['=BAHTTEXT(F5)', 'แปลงตัวเลขยอดเงินเป็นตัวอักษรภาษาไทย'],
      ],
    },
    t
  );

  return finalizeWorkbook(wb);
}
