import ExcelJS from 'exceljs';
import {
  addGuideSheet,
  addKpiCard,
  buildDashboardSheet,
  buildStructuredSheet,
  createBaseWorkbook,
  finalizeWorkbook,
  FONT_THAI,
  fx,
  safeSheetName,
  setupPrintLandscape,
  styleBanner,
  styleDataRow,
  styleSectionBar,
  styleTableHeader,
  styleTotalRow,
  THEMES,
} from './libraryExcelHelpers.ts';

export interface GeneratedTemplateResult {
  filename: string;
  mimeType: string;
  buffer: Buffer;
}

export const XLSX_MIME =
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

// Flagship: hr-1 Employee_KPI_Evaluation.xlsx (4 interconnected sheets)
async function buildEmployeeKpiWorkbook(): Promise<Buffer> {
  const theme = THEMES.hr;
  const wb = createBaseWorkbook(
    'ตารางประเมินผลการปฏิบัติงาน KPI พนักงาน (Employee KPI Evaluation)',
    'HR Performance Evaluation & Merit Increase System'
  );

  // Sheet names (<= 31 chars, clean)
  const sDash = safeSheetName(wb, 'Dashboard สรุปผล KPI');
  const wsDash = wb.addWorksheet(sDash, {
    properties: { tabColor: { argb: theme.primary } },
    views: [{ showGridLines: true }],
  });

  const sIndiv = safeSheetName(wb, 'ประเมิน KPI รายบุคคล');
  const wsIndiv = wb.addWorksheet(sIndiv, {
    properties: { tabColor: { argb: 'FF0284C7' } },
    views: [{ state: 'frozen', ySplit: 9, showGridLines: true }],
  });

  const sTeam = safeSheetName(wb, 'สรุปผลและปรับเงินเดือน');
  const wsTeam = wb.addWorksheet(sTeam, {
    properties: { tabColor: { argb: 'FF059669' } },
    views: [{ state: 'frozen', ySplit: 5, showGridLines: true }],
  });

  const sScale = safeSheetName(wb, 'เกณฑ์เกรดและคู่มือ');
  const wsScale = wb.addWorksheet(sScale, {
    properties: { tabColor: { argb: 'FF475569' } },
    views: [{ showGridLines: true }],
  });

  const qTeam = `'${sTeam}'`;
  const qScale = `'${sScale}'`;

  // ==================== SHEET 4: เกณฑ์เกรดและคู่มือ ====================
  wsScale.columns = [
    { width: 14 },
    { width: 22 },
    { width: 15 },
    { width: 15 },
    { width: 18 },
    { width: 18 },
    { width: 34 },
  ];
  styleBanner(
    wsScale,
    7,
    'เกณฑ์ตัดเกรด KPI, การปรับเงินเดือน และโบนัสประจำปี (Rating & Merit Matrix)',
    'ปรับแก้ตัวเลขในช่องสีครีมได้ทันที — สูตรในชีต "สรุปผลและปรับเงินเดือน" และ "Dashboard" จะอัปเดตอัตโนมัติ',
    theme
  );
  wsScale.getRow(3).height = 10;
  styleSectionBar(wsScale, 4, 1, 7, '1. ตารางเกณฑ์เกรดประเมินผล (Editable Grade & Merit Table)', theme.secondary);
  const scH = wsScale.getRow(5);
  scH.values = ['เกรด', 'ระดับผลงาน', 'คะแนนขั้นต่ำ', 'คะแนนสูงสุด', '% ปรับเงินเดือน', 'โบนัส (เดือน)', 'คำอธิบายเกณฑ์การประเมิน'];
  styleTableHeader(scH, 7, theme.primary, theme.borderAccent);

  const gradeDefs: Array<[string, string, number, number, number, number, string]> = [
    ['S', 'ดีเยี่ยม (Outstanding)', 90, 100, 0.08, 3.0, 'ผลงานโดดเด่นเหนือเป้าหมายทุกมิติ เป็นแบบอย่างองค์กร'],
    ['A', 'ดีมาก (Exceeds)', 80, 89.99, 0.06, 2.0, 'ผลงานสูงกว่าเป้าหมายอย่างชัดเจนและสม่ำเสมอ'],
    ['B', 'ดี / ตามเป้า (Meets)', 70, 79.99, 0.04, 1.5, 'ปฏิบัติงานได้ตามมาตรฐานและบรรลุเป้าหมายหลัก'],
    ['C', 'พอใช้ (Needs Improve)', 60, 69.99, 0.02, 1.0, 'บรรลุเป้าหมายบางส่วน ควรวางแผนพัฒนาเพิ่มเติม'],
    ['D', 'ต้องปรับปรุง (Below)', 0, 59.99, 0.0, 0.0, 'ผลงานต่ำกว่าเกณฑ์ ต้องเข้าแผน PIP 90 วัน'],
  ];
  gradeDefs.forEach((g, i) => {
    const r = wsScale.getRow(6 + i);
    r.values = g;
    styleDataRow(r, 7, i % 2 === 1, theme, {
      alignments: ['center', 'left', 'center', 'center', 'right', 'right', 'left'],
      numFmts: [undefined, undefined, '0', '0.00', '0.0%', '0.0', undefined],
      inputCols: [3, 4, 5, 6],
    });
  });

  wsScale.getRow(12).height = 10;
  styleSectionBar(wsScale, 13, 1, 7, '2. สัดส่วนน้ำหนักคะแนนรวม (Score Weighting)', theme.secondary);
  const wtH = wsScale.getRow(14);
  wtH.values = ['องค์ประกอบ', 'คำอธิบาย', 'น้ำหนัก (%)', 'สถานะ', '', '', ''];
  styleTableHeader(wtH, 4, theme.primary, theme.borderAccent);
  const wt1 = wsScale.getRow(15);
  wt1.values = ['KPI ผลงานหลัก', 'ผลลัพธ์เชิงปริมาณตามเป้าหมายงาน (Sheet 2)', 0.7, 'แก้ไขได้'];
  styleDataRow(wt1, 4, false, theme, { alignments: ['left', 'left', 'right', 'center'], numFmts: [undefined, undefined, '0%', undefined], inputCols: [3] });
  const wt2 = wsScale.getRow(16);
  wt2.values = ['Competency สมรรถนะ', 'พฤติกรรมการทำงาน วินัย และการทำงานเป็นทีม', 0.3, 'แก้ไขได้'];
  styleDataRow(wt2, 4, true, theme, { alignments: ['left', 'left', 'right', 'center'], numFmts: [undefined, undefined, '0%', undefined], inputCols: [3] });
  const wtTot = wsScale.getRow(17);
  wtTot.values = ['รวมน้ำหนักทั้งหมด', 'ต้องเท่ากับ 100%', fx('SUM(C15:C16)', 1), fx('IF(ROUND(C17,4)=1,"ครบ 100%","ตรวจสอบ!")', 'ครบ 100%')];
  styleTotalRow(wtTot, 4, theme, ['left', 'left', 'right', 'center'], [undefined, undefined, '0%', undefined]);

  wsScale.getRow(19).height = 10;
  styleSectionBar(wsScale, 20, 1, 7, '3. ระดับคะแนนการประเมินรายข้อ (Rating Scale 1-5)', theme.secondary);
  const rsH = wsScale.getRow(21);
  rsH.values = ['คะแนน', 'ความหมาย', '% บรรลุเป้า', 'คำอธิบายการใช้งาน', '', '', ''];
  styleTableHeader(rsH, 7, theme.primary, theme.borderAccent);
  const scales = [
    [5, 'ดีเยี่ยม (Exceptional)', '>= 115%', 'ทำได้สูงกว่าเป้าหมายมาก สร้างนวัตกรรมหรือลดต้นทุนชัดเจน'],
    [4, 'ดีมาก (Exceeds Target)', '100% - 114%', 'บรรลุหรือเกินเป้าหมาย คุณภาพงานสูง ทำงานเชิงรุก'],
    [3, 'ดี (Meets Target)', '85% - 99%', 'บรรลุเป้าหมายตามมาตรฐานที่กำหนด'],
    [2, 'ควรพัฒนา (Developing)', '70% - 84%', 'ต่ำกว่าเป้าหมายเล็กน้อย ต้องได้รับการโค้ชเพิ่มเติม'],
    [1, 'ต้องเร่งปรับปรุง (Low)', '< 70%', 'ไม่บรรลุเป้าหมายอย่างมีนัยสำคัญ'],
  ];
  scales.forEach((s, i) => {
    const r = wsScale.getRow(22 + i);
    r.getCell(1).value = s[0];
    r.getCell(2).value = s[1];
    r.getCell(3).value = s[2];
    wsScale.mergeCells(22 + i, 4, 22 + i, 7);
    r.getCell(4).value = s[3];
    styleDataRow(r, 7, i % 2 === 1, theme, { alignments: ['center', 'left', 'center', 'left'] });
  });
  setupPrintLandscape(wsScale);

  // ==================== SHEET 3: สรุปผลและปรับเงินเดือน ====================
  wsTeam.columns = [
    { width: 10 }, // A รหัส
    { width: 22 }, // B ชื่อ-นามสกุล
    { width: 16 }, // C แผนก
    { width: 20 }, // D ตำแหน่ง
    { width: 15 }, // E เงินเดือนเดิม
    { width: 13 }, // F คะแนน KPI
    { width: 14 }, // G คะแนน Comp
    { width: 14 }, // H คะแนนรวม
    { width: 10 }, // I เกรด
    { width: 13 }, // J % ปรับ
    { width: 14 }, // K เงินที่ปรับ
    { width: 15 }, // L เงินเดือนใหม่
    { width: 12 }, // M โบนัส(ด.)
    { width: 15 }, // N ยอดโบนัส
  ];
  styleBanner(
    wsTeam,
    14,
    'ทะเบียนสรุปผลประเมิน KPI, การปรับเงินเดือน และโบนัสประจำปี (Master Summary)',
    'รอบประเมินประจำปี 2569 | กรอกข้อมูลเฉพาะช่องสีครีม สูตรเกรด/ปรับเงินเดือน/โบนัส ดึงอัตโนมัติจากชีต "เกณฑ์เกรดและคู่มือ"',
    theme
  );
  wsTeam.getRow(3).height = 8;
  wsTeam.getRow(4).height = 20;
  wsTeam.mergeCells('A4:E4');
  wsTeam.getCell('A4').value = 'ข้อมูลพนักงาน & เงินเดือนปัจจุบัน';
  wsTeam.getCell('A4').font = { name: FONT_THAI, size: 9, bold: true, color: { argb: 'FFFFFFFF' } };
  wsTeam.getCell('A4').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF334155' } };
  wsTeam.getCell('A4').alignment = { vertical: 'middle', horizontal: 'center' };
  wsTeam.mergeCells('F4:I4');
  wsTeam.getCell('F4').value = 'คะแนนประเมิน & เกรดอัตโนมัติ';
  wsTeam.getCell('F4').font = { name: FONT_THAI, size: 9, bold: true, color: { argb: 'FFFFFFFF' } };
  wsTeam.getCell('F4').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: theme.primary } };
  wsTeam.getCell('F4').alignment = { vertical: 'middle', horizontal: 'center' };
  wsTeam.mergeCells('J4:N4');
  wsTeam.getCell('J4').value = 'คำนวณปรับเงินเดือน & โบนัสประจำปี';
  wsTeam.getCell('J4').font = { name: FONT_THAI, size: 9, bold: true, color: { argb: 'FFFFFFFF' } };
  wsTeam.getCell('J4').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF047857' } };
  wsTeam.getCell('J4').alignment = { vertical: 'middle', horizontal: 'center' };

  const tH = wsTeam.getRow(5);
  tH.values = [
    'รหัส',
    'ชื่อ-นามสกุล',
    'แผนก',
    'ตำแหน่ง',
    'เงินเดือนเดิม',
    'KPI (100)',
    'Comp (100)',
    'คะแนนรวม',
    'เกรด',
    '% ปรับขึ้น',
    'ยอดปรับ (บาท)',
    'เงินเดือนใหม่',
    'โบนัส (เดือน)',
    'ยอดโบนัส (บาท)',
  ];
  styleTableHeader(tH, 14, theme.secondary, theme.borderAccent);

  const employees: Array<[string, string, string, string, number, number, number]> = [
    ['EMP-001', 'นายสมชาย ใจดี', 'ฝ่ายขาย', 'Sales Manager', 52000, 94, 90],
    ['EMP-002', 'นางสาววิจิตรา สุขสันต์', 'HR', 'HR Specialist', 34000, 88, 92],
    ['EMP-003', 'นายธนาพงศ์ รุ่งเรือง', 'IT', 'Senior Developer', 58000, 91, 86],
    ['EMP-004', 'นางสาวพิมพ์ชนก แก้วใส', 'บัญชีและการเงิน', 'Senior Accountant', 38000, 84, 85],
    ['EMP-005', 'นายอนุสรณ์ วัฒนา', 'ผลิต/ปฏิบัติการ', 'Production Supervisor', 32000, 78, 80],
    ['EMP-006', 'นางสาวกมลชนก ทองดี', 'ฝ่ายขาย', 'Sales Executive', 26000, 82, 79],
    ['EMP-007', 'นายณัฐพล มั่นคง', 'IT', 'IT Support Engineer', 28000, 75, 78],
    ['EMP-008', 'นางสาวสุภาพร แสงดาว', 'บัญชีและการเงิน', 'Payroll Officer', 29000, 86, 88],
    ['EMP-009', 'นายเกรียงไกร ศรีสุข', 'ผลิต/ปฏิบัติการ', 'QC Technician', 22000, 68, 70],
    ['EMP-010', 'นางสาวอารยา บุญมี', 'HR', 'Recruiter', 27000, 76, 82],
    ['EMP-011', 'นายปรีชา ยอดเยี่ยม', 'ผลิต/ปฏิบัติการ', 'Warehouse Lead', 25000, 58, 62],
    ['EMP-012', 'นางสาวนภัสสร เพชรแท้', 'ฝ่ายขาย', 'Key Account Exec', 35000, 92, 94],
  ];

  const firstEmpRow = 6;
  employees.forEach(([id, name, dept, pos, sal, kpi, comp], idx) => {
    const rNum = firstEmpRow + idx;
    const totalScore = Number((kpi * 0.7 + comp * 0.3).toFixed(2));
    const grade =
      totalScore >= 90 ? 'S' : totalScore >= 80 ? 'A' : totalScore >= 70 ? 'B' : totalScore >= 60 ? 'C' : 'D';
    const pct = grade === 'S' ? 0.08 : grade === 'A' ? 0.06 : grade === 'B' ? 0.04 : grade === 'C' ? 0.02 : 0;
    const bonusMo = grade === 'S' ? 3 : grade === 'A' ? 2 : grade === 'B' ? 1.5 : grade === 'C' ? 1 : 0;
    const inc = Math.round(sal * pct);
    const newSal = sal + inc;
    const bonusAmt = Math.round(sal * bonusMo);

    const r = wsTeam.getRow(rNum);
    r.values = [
      id,
      name,
      dept,
      pos,
      sal,
      kpi,
      comp,
      fx(`ROUND(F${rNum}*${qScale}!$C$15+G${rNum}*${qScale}!$C$16,2)`, totalScore),
      fx(
        `IF(H${rNum}>=${qScale}!$C$6,"S",IF(H${rNum}>=${qScale}!$C$7,"A",IF(H${rNum}>=${qScale}!$C$8,"B",IF(H${rNum}>=${qScale}!$C$9,"C","D"))))`,
        grade
      ),
      fx(`IFERROR(INDEX(${qScale}!$E$6:$E$10,MATCH(I${rNum},${qScale}!$A$6:$A$10,0)),0)`, pct),
      fx(`ROUND(E${rNum}*J${rNum},0)`, inc),
      fx(`E${rNum}+K${rNum}`, newSal),
      fx(`IFERROR(INDEX(${qScale}!$F$6:$F$10,MATCH(I${rNum},${qScale}!$A$6:$A$10,0)),0)`, bonusMo),
      fx(`ROUND(E${rNum}*M${rNum},0)`, bonusAmt),
    ];
    styleDataRow(r, 14, idx % 2 === 1, theme, {
      alignments: ['center', 'left', 'center', 'left', 'right', 'center', 'center', 'center', 'center', 'right', 'right', 'right', 'center', 'right'],
      numFmts: [
        undefined, undefined, undefined, undefined,
        '#,##0', '0.0', '0.0', '0.00', undefined,
        '0.0%', '#,##0', '#,##0', '0.0', '#,##0',
      ],
      inputCols: [5, 6, 7],
      formulaCols: [8, 9, 10, 11, 12, 13, 14],
    });
  });

  const lastEmpRow = firstEmpRow + employees.length - 1; // 17
  const totRow = wsTeam.getRow(lastEmpRow + 1);
  totRow.values = [
    'รวม/เฉลี่ย',
    fx(`COUNTA(A${firstEmpRow}:A${lastEmpRow})&" คน"`, `${employees.length} คน`),
    '',
    '',
    fx(`SUM(E${firstEmpRow}:E${lastEmpRow})`),
    fx(`AVERAGE(F${firstEmpRow}:F${lastEmpRow})`),
    fx(`AVERAGE(G${firstEmpRow}:G${lastEmpRow})`),
    fx(`AVERAGE(H${firstEmpRow}:H${lastEmpRow})`),
    '-',
    fx(`IFERROR(K${lastEmpRow + 1}/E${lastEmpRow + 1},0)`),
    fx(`SUM(K${firstEmpRow}:K${lastEmpRow})`),
    fx(`SUM(L${firstEmpRow}:L${lastEmpRow})`),
    fx(`AVERAGE(M${firstEmpRow}:M${lastEmpRow})`),
    fx(`SUM(N${firstEmpRow}:N${lastEmpRow})`),
  ];
  styleTotalRow(
    totRow,
    14,
    theme,
    ['center', 'center', 'center', 'left', 'right', 'center', 'center', 'center', 'center', 'right', 'right', 'right', 'center', 'right'],
    [undefined, undefined, undefined, undefined, '#,##0', '0.0', '0.0', '0.00', undefined, '0.0%', '#,##0', '#,##0', '0.0', '#,##0']
  );
  wsTeam.autoFilter = `A5:N${lastEmpRow}`;
  setupPrintLandscape(wsTeam);

  // ==================== SHEET 2: ประเมิน KPI รายบุคคล ====================
  wsIndiv.columns = [
    { width: 8 },  // A ข้อ
    { width: 16 }, // B มิติ KPI
    { width: 32 }, // C ตัวชี้วัด (KPI)
    { width: 12 }, // D น้ำหนัก %
    { width: 13 }, // E เป้าหมาย
    { width: 13 }, // F ผลงานจริง
    { width: 12 }, // G หน่วย
    { width: 13 }, // H % สำเร็จ
    { width: 12 }, // I คะแนน 1-5
    { width: 14 }, // J คะแนนสุทธิ
  ];
  styleBanner(
    wsIndiv,
    10,
    'แบบฟอร์มประเมินผลการปฏิบัติงาน KPI รายบุคคล (Individual KPI Scorecard)',
    'พิมพ์หรือคัดลอกชีตนี้สำหรับพนักงานแต่ละคน | กรอกช่องสีครีม ระบบคำนวณ % ความสำเร็จ คะแนนถ่วงน้ำหนัก และเกรดอัตโนมัติ',
    theme
  );
  wsIndiv.getRow(3).height = 8;

  const empInfo: Array<[string, string, string, string]> = [
    ['รหัสพนักงาน:', 'EMP-001', 'รอบการประเมิน:', 'ประจำปี 2569 (ม.ค. - ธ.ค.)'],
    ['ชื่อ-นามสกุล:', 'นายสมชาย ใจดี', 'วันที่ประเมิน:', '2026-12-15'],
    ['ตำแหน่ง:', 'Sales Manager', 'ผู้ประเมิน:', 'คุณธนากร ผู้อำนวยการฝ่ายขาย'],
    ['แผนก / ฝ่าย:', 'ฝ่ายขาย', 'สถานะเอกสาร:', 'รอลงนามอนุมัติ'],
  ];
  empInfo.forEach(([k1, v1, k2, v2], i) => {
    const r = 4 + i;
    wsIndiv.getRow(r).height = 20;
    wsIndiv.mergeCells(r, 1, r, 2);
    wsIndiv.getCell(r, 1).value = k1;
    wsIndiv.getCell(r, 1).font = { name: FONT_THAI, size: 9, bold: true, color: { argb: theme.textOnSoft } };
    wsIndiv.getCell(r, 1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: theme.softBg } };
    wsIndiv.getCell(r, 1).alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };

    wsIndiv.mergeCells(r, 3, r, 5);
    wsIndiv.getCell(r, 3).value = v1;
    wsIndiv.getCell(r, 3).font = { name: FONT_THAI, size: 9.5, color: { argb: 'FF0F172A' } };
    wsIndiv.getCell(r, 3).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: theme.inputBg } };

    wsIndiv.mergeCells(r, 6, r, 7);
    wsIndiv.getCell(r, 6).value = k2;
    wsIndiv.getCell(r, 6).font = { name: FONT_THAI, size: 9, bold: true, color: { argb: theme.textOnSoft } };
    wsIndiv.getCell(r, 6).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: theme.softBg } };
    wsIndiv.getCell(r, 6).alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };

    wsIndiv.mergeCells(r, 8, r, 10);
    wsIndiv.getCell(r, 8).value = v2;
    wsIndiv.getCell(r, 8).font = { name: FONT_THAI, size: 9.5, color: { argb: 'FF0F172A' } };
    wsIndiv.getCell(r, 8).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: theme.inputBg } };
    for (let cc = 1; cc <= 10; cc += 1) {
      wsIndiv.getCell(r, cc).border = {
        top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      };
    }
  });

  wsIndiv.getRow(8).height = 8;
  styleSectionBar(wsIndiv, 9, 1, 10, 'ส่วนที่ 1: ตัวชี้วัดผลงานหลัก (Key Performance Indicators — น้ำหนักรวม 100%)', theme.secondary);
  const kpiH = wsIndiv.getRow(10);
  kpiH.values = ['ข้อ', 'มิติ (BSC)', 'ตัวชี้วัดผลงาน (KPI Description)', 'น้ำหนัก (%)', 'เป้าหมาย', 'ผลงานจริง', 'หน่วย', '% สำเร็จ', 'คะแนน (1-5)', 'คะแนนถ่วงน้ำหนัก'];
  styleTableHeader(kpiH, 10, theme.primary, theme.borderAccent);

  const kpiItems: Array<[number, string, string, number, number, number, string, number]> = [
    [1, 'การเงิน', 'ยอดขายรวมประจำปีตามเป้าหมายทีม', 0.25, 12000000, 13450000, 'บาท', 5],
    [2, 'การเงิน', 'อัตรากำไรขั้นต้นเฉลี่ย (Gross Margin)', 0.15, 32, 34.5, '%', 4],
    [3, 'ลูกค้า', 'จำนวนลูกค้าองค์กรรายใหม่ (New Accounts)', 0.15, 24, 27, 'ราย', 5],
    [4, 'ลูกค้า', 'คะแนนความพึงพอใจลูกค้า (CSAT)', 0.10, 4.5, 4.6, 'คะแนน/5', 4],
    [5, 'กระบวนการ', 'อัตราการปิดการขาย (Win Rate)', 0.10, 28, 31, '%', 5],
    [6, 'กระบวนการ', 'ส่งรายงานพยากรณ์ยอดขายตรงเวลา', 0.10, 12, 12, 'ครั้ง/ปี', 4],
    [7, 'การเรียนรู้', 'ชั่วโมงอบรมพัฒนาทักษะการขาย/AI', 0.08, 30, 36, 'ชม./ปี', 5],
    [8, 'การเรียนรู้', 'จัด Coaching & รีวิวทีมขายรายเดือน', 0.07, 12, 11, 'ครั้ง/ปี', 4],
  ];
  kpiItems.forEach(([no, bsc, desc, w, target, actual, unit, score], i) => {
    const rn = 11 + i;
    const r = wsIndiv.getRow(rn);
    r.values = [
      no, bsc, desc, w, target, actual, unit,
      fx(`IFERROR(F${rn}/E${rn},0)`, actual / target),
      score,
      fx(`ROUND(D${rn}*(I${rn}/5)*100,2)`, Number((w * (score / 5) * 100).toFixed(2))),
    ];
    styleDataRow(r, 10, i % 2 === 1, theme, {
      alignments: ['center', 'center', 'left', 'right', 'right', 'right', 'center', 'right', 'center', 'right'],
      numFmts: ['0', undefined, undefined, '0%', '#,##0.##', '#,##0.##', undefined, '0.0%', '0', '0.00'],
      inputCols: [4, 5, 6, 9],
      formulaCols: [8, 10],
    });
  });

  const kpiTot = wsIndiv.getRow(19);
  kpiTot.values = [
    'รวม',
    fx('IF(ROUND(SUM(D11:D18),4)=1,"น้ำหนักครบ 100%","ตรวจสอบน้ำหนัก!")', 'น้ำหนักครบ 100%'),
    'รวมคะแนนส่วนที่ 1 (KPI เต็ม 100)',
    fx('SUM(D11:D18)', 1),
    '', '', '',
    fx('AVERAGE(H11:H18)'),
    fx('AVERAGE(I11:I18)'),
    fx('SUM(J11:J18)', 91.4),
  ];
  styleTotalRow(
    kpiTot,
    10,
    theme,
    ['center', 'center', 'left', 'right', 'center', 'center', 'center', 'right', 'center', 'right'],
    [undefined, undefined, undefined, '0%', undefined, undefined, undefined, '0.0%', '0.00', '0.00']
  );

  // Part 2: Core Competencies
  wsIndiv.getRow(20).height = 10;
  styleSectionBar(wsIndiv, 21, 1, 10, 'ส่วนที่ 2: สมรรถนะหลักในการทำงาน (Core Competency — น้ำหนักรวม 100%)', theme.secondary);
  const compH = wsIndiv.getRow(22);
  compH.values = ['ข้อ', 'หมวดหมู่', 'พฤติกรรม / สมรรถนะที่ประเมิน', 'น้ำหนัก (%)', 'เต็ม', 'คะแนน (1-5)', 'ระดับ', 'หมายเหตุ', '', 'คะแนนถ่วงน้ำหนัก'];
  styleTableHeader(compH, 10, theme.primary, theme.borderAccent);

  const compItems: Array<[number, string, string, number, number, string]> = [
    [1, 'Core', 'ความรับผิดชอบและมุ่งมั่นสู่ความสำเร็จ (Accountability)', 0.25, 5, 'ส่งมอบงานครบก่อนกำหนด'],
    [2, 'Core', 'การทำงานร่วมกับผู้อื่นและการสื่อสาร (Teamwork)', 0.20, 4, 'ประสานงานระหว่างแผนกได้ดี'],
    [3, 'Core', 'การแก้ปัญหาและการคิดวิเคราะห์ (Problem Solving)', 0.20, 5, 'วางแผนเชิงรุกได้ดี'],
    [4, 'Leadership', 'ภาวะผู้นำและการพัฒนาทีมงาน (Leadership)', 0.20, 4, 'ดูแลน้องใหม่ในทีมสม่ำเสมอ'],
    [5, 'Culture', 'วินัย ตรงต่อเวลา และปฏิบัติตามกฎระเบียบ', 0.15, 5, 'ไม่ขาด ไม่สาย'],
  ];
  compItems.forEach(([no, cat, desc, w, sc, note], i) => {
    const rn = 23 + i;
    const r = wsIndiv.getRow(rn);
    r.getCell(1).value = no;
    r.getCell(2).value = cat;
    r.getCell(3).value = desc;
    r.getCell(4).value = w;
    r.getCell(5).value = 5;
    r.getCell(6).value = sc;
    r.getCell(7).value = fx(`IF(F${rn}>=4.5,"ดีเยี่ยม",IF(F${rn}>=3.5,"ดีมาก",IF(F${rn}>=2.5,"ดี","ควรพัฒนา")))`);
    wsIndiv.mergeCells(rn, 8, rn, 9);
    r.getCell(8).value = note;
    r.getCell(10).value = fx(`ROUND(D${rn}*(F${rn}/5)*100,2)`, Number((w * (sc / 5) * 100).toFixed(2)));
    styleDataRow(r, 10, i % 2 === 1, theme, {
      alignments: ['center', 'center', 'left', 'right', 'center', 'center', 'center', 'left', 'left', 'right'],
      numFmts: ['0', undefined, undefined, '0%', '0', '0', undefined, undefined, undefined, '0.00'],
      inputCols: [4, 6, 8],
      formulaCols: [7, 10],
    });
  });

  const compTot = wsIndiv.getRow(28);
  compTot.values = ['รวม', '', 'รวมคะแนนส่วนที่ 2 (Competency เต็ม 100)', fx('SUM(D23:D27)', 1), '', fx('AVERAGE(F23:F27)'), '', '', '', fx('SUM(J23:J27)', 92)];
  styleTotalRow(compTot, 10, theme, ['center', 'center', 'left', 'right', 'center', 'center', 'center', 'left', 'left', 'right'], [undefined, undefined, undefined, '0%', undefined, '0.00', undefined, undefined, undefined, '0.00']);

  // Final Score Summary Box
  wsIndiv.getRow(29).height = 10;
  styleSectionBar(wsIndiv, 30, 1, 10, 'สรุปผลการประเมินรวมสุทธิ (Final Evaluation Result)', 'FF047857');
  const finRows: Array<[string, ExcelJS.CellValue, string]> = [
    ['คะแนนส่วนที่ 1 (KPI) × น้ำหนัก 70%', fx(`ROUND(J19*${qScale}!$C$15,2)`), '0.00'],
    ['คะแนนส่วนที่ 2 (Competency) × น้ำหนัก 30%', fx(`ROUND(J28*${qScale}!$C$16,2)`), '0.00'],
    ['คะแนนรวมสุทธิ (เต็ม 100 คะแนน)', fx('ROUND(H31+H32,2)'), '0.00'],
    ['เกรดประเมินผลอัตโนมัติ (Grade)', fx(`IF(H33>=${qScale}!$C$6,"S",IF(H33>=${qScale}!$C$7,"A",IF(H33>=${qScale}!$C$8,"B",IF(H33>=${qScale}!$C$9,"C","D"))))`), '@'],
  ];
  finRows.forEach(([label, val, fmt], i) => {
    const rn = 31 + i;
    wsIndiv.mergeCells(rn, 1, rn, 7);
    wsIndiv.getCell(rn, 1).value = label;
    wsIndiv.mergeCells(rn, 8, rn, 10);
    wsIndiv.getCell(rn, 8).value = val;
    const row = wsIndiv.getRow(rn);
    if (i >= 2) {
      styleTotalRow(row, 10, theme, ['left', 'left', 'left', 'left', 'left', 'left', 'left', 'center', 'center', 'center']);
    } else {
      styleDataRow(row, 10, i % 2 === 1, theme, { alignments: ['left', 'left', 'left', 'left', 'left', 'left', 'left', 'center', 'center', 'center'], formulaCols: [8] });
    }
    wsIndiv.getCell(rn, 8).numFmt = fmt;
  });

  // Signatures
  wsIndiv.getRow(36).height = 28;
  wsIndiv.mergeCells('A36:C36');
  wsIndiv.getCell('A36').value = 'ลงชื่อ .......................................';
  wsIndiv.getCell('A36').alignment = { vertical: 'bottom', horizontal: 'center' };
  wsIndiv.mergeCells('D36:G36');
  wsIndiv.getCell('D36').value = 'ลงชื่อ .......................................';
  wsIndiv.getCell('D36').alignment = { vertical: 'bottom', horizontal: 'center' };
  wsIndiv.mergeCells('H36:J36');
  wsIndiv.getCell('H36').value = 'ลงชื่อ .......................................';
  wsIndiv.getCell('H36').alignment = { vertical: 'bottom', horizontal: 'center' };
  wsIndiv.mergeCells('A37:C37');
  wsIndiv.getCell('A37').value = 'พนักงานผู้ถูกประเมิน';
  wsIndiv.getCell('A37').alignment = { horizontal: 'center' };
  wsIndiv.mergeCells('D37:G37');
  wsIndiv.getCell('D37').value = 'หัวหน้างาน / ผู้ประเมิน';
  wsIndiv.getCell('D37').alignment = { horizontal: 'center' };
  wsIndiv.mergeCells('H37:J37');
  wsIndiv.getCell('H37').value = 'ผู้จัดการฝ่ายบุคคล / ผู้อนุมัติ';
  wsIndiv.getCell('H37').alignment = { horizontal: 'center' };
  setupPrintLandscape(wsIndiv);

  // ==================== SHEET 1: DASHBOARD สรุปผล KPI ====================
  wsDash.columns = [
    { width: 22 },
    { width: 14 },
    { width: 14 },
    { width: 14 },
    { width: 18 },
    { width: 16 },
    { width: 16 },
    { width: 16 },
  ];
  styleBanner(
    wsDash,
    8,
    'EXECUTIVE DASHBOARD — สรุปผลประเมิน KPI พนักงานประจำปี',
    'กดแล้วจบ (Kodraewjob) | ข้อมูลทั้งหมดเชื่อมโยงด้วยสูตรอัตโนมัติจากชีต "สรุปผลและปรับเงินเดือน"',
    theme
  );
  wsDash.getRow(3).height = 10;
  wsDash.getRow(4).height = 22;
  wsDash.getRow(5).height = 34;
  wsDash.getRow(6).height = 19;

  addKpiCard(wsDash, 4, 1, 2, 'จำนวนพนักงานที่ประเมิน', fx(`COUNTA(${qTeam}!A6:A17)`, 12), '#,##0" คน"', 'ทั้งหมดในรอบประเมิน', theme, 'FF0F4C81');
  addKpiCard(wsDash, 4, 3, 2, 'คะแนน KPI เฉลี่ยองค์กร', fx(`AVERAGE(${qTeam}!H6:H17)`), '0.00', 'จากคะแนนเต็ม 100', theme, 'FF0284C7');
  addKpiCard(wsDash, 4, 5, 2, 'งบปรับเงินเดือน / เดือน', fx(`SUM(${qTeam}!K6:K17)`), '#,##0" ฿"', 'รวมยอดปรับขึ้นทุกแผนก', theme, 'FF047857');
  addKpiCard(wsDash, 4, 7, 2, 'งบโบนัสประจำปีรวม', fx(`SUM(${qTeam}!N6:N17)`), '#,##0" ฿"', 'คำนวณตามเกรดอัตโนมัติ', theme, 'FFB45309');

  wsDash.getRow(7).height = 12;
  styleSectionBar(wsDash, 8, 1, 8, '1. การกระจายตัวของเกรดประเมินผล (Grade Bell-Curve Distribution)', theme.secondary);
  const gH = wsDash.getRow(9);
  gH.values = ['เกรด', 'ระดับผลงาน', 'จำนวน (คน)', 'สัดส่วน (%)', 'กราฟแท่งเปรียบเทียบ', '% ปรับขึ้น', 'โบนัส (ด.)', 'ยอดโบนัสรวม (บาท)'];
  styleTableHeader(gH, 8, theme.primary, theme.borderAccent);

  const grades = ['S', 'A', 'B', 'C', 'D'];
  grades.forEach((g, i) => {
    const rn = 10 + i;
    const scRow = 6 + i;
    const r = wsDash.getRow(rn);
    r.values = [
      g,
      fx(`${qScale}!B${scRow}`),
      fx(`COUNTIF(${qTeam}!$I$6:$I$17,"${g}")`),
      fx(`IFERROR(C${rn}/$C$15,0)`),
      fx(`REPT("█",ROUND(D${rn}*16,0))`),
      fx(`${qScale}!E${scRow}`),
      fx(`${qScale}!F${scRow}`),
      fx(`SUMIF(${qTeam}!$I$6:$I$17,"${g}",${qTeam}!$N$6:$N$17)`),
    ];
    styleDataRow(r, 8, i % 2 === 1, theme, {
      alignments: ['center', 'left', 'center', 'right', 'left', 'right', 'center', 'right'],
      numFmts: [undefined, undefined, '#,##0', '0.0%', undefined, '0.0%', '0.0', '#,##0'],
      formulaCols: [2, 3, 4, 5, 6, 7, 8],
    });
    r.getCell(5).font = { name: FONT_THAI, size: 10, color: { argb: theme.primary } };
  });
  const gTot = wsDash.getRow(15);
  gTot.values = ['รวมทั้งหมด', '', fx('SUM(C10:C14)'), fx('SUM(D10:D14)'), '', '', '', fx('SUM(H10:H14)')];
  styleTotalRow(gTot, 8, theme, ['center', 'left', 'center', 'right', 'left', 'right', 'center', 'right'], [undefined, undefined, '#,##0', '0.0%', undefined, undefined, undefined, '#,##0']);

  wsDash.getRow(16).height = 12;
  styleSectionBar(wsDash, 17, 1, 8, '2. สรุปผลคะแนนและงบประมาณแยกตามแผนก (Department Summary)', theme.secondary);
  const dH = wsDash.getRow(18);
  dH.values = ['แผนก', 'จำนวน (คน)', 'KPI เฉลี่ย', 'คะแนนรวมเฉลี่ย', 'กราฟคะแนน', 'เงินเดือนเดิมรวม', 'ยอดปรับขึ้น/ด.', 'โบนัสรวม (บาท)'];
  styleTableHeader(dH, 8, theme.primary, theme.borderAccent);

  const depts = ['ฝ่ายขาย', 'HR', 'IT', 'บัญชีและการเงิน', 'ผลิต/ปฏิบัติการ'];
  depts.forEach((dept, i) => {
    const rn = 19 + i;
    const r = wsDash.getRow(rn);
    r.values = [
      dept,
      fx(`COUNTIF(${qTeam}!$C$6:$C$17,A${rn})`),
      fx(`IFERROR(AVERAGEIF(${qTeam}!$C$6:$C$17,A${rn},${qTeam}!$F$6:$F$17),0)`),
      fx(`IFERROR(AVERAGEIF(${qTeam}!$C$6:$C$17,A${rn},${qTeam}!$H$6:$H$17),0)`),
      fx(`REPT("█",ROUND(D${rn}/10,0))`),
      fx(`SUMIF(${qTeam}!$C$6:$C$17,A${rn},${qTeam}!$E$6:$E$17)`),
      fx(`SUMIF(${qTeam}!$C$6:$C$17,A${rn},${qTeam}!$K$6:$K$17)`),
      fx(`SUMIF(${qTeam}!$C$6:$C$17,A${rn},${qTeam}!$N$6:$N$17)`),
    ];
    styleDataRow(r, 8, i % 2 === 1, theme, {
      alignments: ['left', 'center', 'center', 'center', 'left', 'right', 'right', 'right'],
      numFmts: [undefined, '#,##0', '0.0', '0.00', undefined, '#,##0', '#,##0', '#,##0'],
      formulaCols: [2, 3, 4, 5, 6, 7, 8],
    });
    r.getCell(5).font = { name: FONT_THAI, size: 10, color: { argb: 'FF059669' } };
  });
  const dTot = wsDash.getRow(24);
  dTot.values = [
    'รวม / เฉลี่ยทั้งบริษัท',
    fx('SUM(B19:B23)'),
    fx(`AVERAGE(${qTeam}!F6:F17)`),
    fx(`AVERAGE(${qTeam}!H6:H17)`),
    '',
    fx('SUM(F19:F23)'),
    fx('SUM(G19:G23)'),
    fx('SUM(H19:H23)'),
  ];
  styleTotalRow(dTot, 8, theme, ['left', 'center', 'center', 'center', 'left', 'right', 'right', 'right'], [undefined, '#,##0', '0.0', '0.00', undefined, '#,##0', '#,##0', '#,##0']);
  setupPrintLandscape(wsDash);

  return finalizeWorkbook(wb);
}

// Other HR & Employee templates (hr-2..5, emp-1..5)
export async function buildHrOrEmpTemplate(id: string): Promise<GeneratedTemplateResult | null> {
  if (id === 'hr-1') {
    return {
      filename: 'Employee_KPI_Evaluation.xlsx',
      mimeType: XLSX_MIME,
      buffer: await buildEmployeeKpiWorkbook(),
    };
  }

  if (id === 'hr-2') {
    const theme = THEMES.hr;
    const wb = createBaseWorkbook('ระบบติดตามผู้สมัครงาน (ATS)', 'HR Recruitment');
    const data = buildStructuredSheet(
      wb,
      {
        sheetName: 'รายชื่อผู้สมัคร (ATS)',
        bannerTitle: 'ใบสมัครงานและแบบบันทึกสัมภาษณ์งาน (Applicant Tracking System)',
        bannerSubtitle: 'ติดตามผู้สมัคร ตำแหน่ง คะแนนสัมภาษณ์ 3 ด้าน และสถานะการจ้างงานอัตโนมัติ',
        columns: [
          { header: 'รหัส', width: 10, align: 'center' },
          { header: 'ชื่อ-นามสกุลผู้สมัคร', width: 22, isInput: true },
          { header: 'ตำแหน่งที่สมัคร', width: 20, isInput: true },
          { header: 'ช่องทางสมัคร', width: 14, align: 'center', isInput: true },
          { header: 'เงินเดือนคาดหวัง', width: 15, align: 'right', numFmt: '#,##0', isInput: true },
          { header: 'ทักษะงาน (40)', width: 13, align: 'center', numFmt: '0', isInput: true },
          { header: 'สื่อสาร/ทัศนคติ (30)', width: 14, align: 'center', numFmt: '0', isInput: true },
          { header: 'วัฒนธรรมองค์กร (30)', width: 14, align: 'center', numFmt: '0', isInput: true },
          { header: 'คะแนนรวม', width: 12, align: 'center', numFmt: '0', isFormula: true, totalFormula: (c, f, l) => fx(`AVERAGE(${c}${f}:${c}${l})`) },
          { header: 'ผลประเมิน', width: 14, align: 'center', isFormula: true },
          { header: 'สถานะล่าสุด', width: 16, align: 'center', isInput: true },
        ],
        rows: [
          ['APP-01', 'น.ส.กานดา พัฒนา', 'Senior Accountant', 'JobsDB', 42000, 36, 27, 26, fx('SUM(F5:H5)'), fx('IF(I5>=80,"แนะนำรับเข้าทำงาน",IF(I5>=65,"รอพิจารณา","ไม่ผ่าน"))'), 'Offer Accepted'],
          ['APP-02', 'นายภาคิน ศิริวัฒน์', 'Full-Stack Dev', 'LinkedIn', 55000, 38, 25, 25, fx('SUM(F6:H6)'), fx('IF(I6>=80,"แนะนำรับเข้าทำงาน",IF(I6>=65,"รอพิจารณา","ไม่ผ่าน"))'), 'Final Interview'],
          ['APP-03', 'น.ส.ชลธิชา งามตา', 'HR Officer', 'JobThai', 26000, 30, 26, 25, fx('SUM(F7:H7)'), fx('IF(I7>=80,"แนะนำรับเข้าทำงาน",IF(I7>=65,"รอพิจารณา","ไม่ผ่าน"))'), 'Offer Sent'],
          ['APP-04', 'นายวรเมธ แข็งแรง', 'Sales Executive', 'Referral', 30000, 28, 22, 21, fx('SUM(F8:H8)'), fx('IF(I8>=80,"แนะนำรับเข้าทำงาน",IF(I8>=65,"รอพิจารณา","ไม่ผ่าน"))'), '2nd Interview'],
          ['APP-05', 'น.ส.ณัชชา ปัญญาดี', 'Marketing Lead', 'LinkedIn', 48000, 35, 28, 27, fx('SUM(F9:H9)'), fx('IF(I9>=80,"แนะนำรับเข้าทำงาน",IF(I9>=65,"รอพิจารณา","ไม่ผ่าน"))'), 'Hired'],
          ['APP-06', 'นายธนกฤต จริงใจ', 'IT Support', 'JobThai', 24000, 22, 18, 19, fx('SUM(F10:H10)'), fx('IF(I10>=80,"แนะนำรับเข้าทำงาน",IF(I10>=65,"รอพิจารณา","ไม่ผ่าน"))'), 'Rejected'],
          ['APP-07', 'น.ส.ปวีณา มณีรัตน์', 'QC Engineer', 'JobsDB', 35000, 32, 24, 24, fx('SUM(F11:H11)'), fx('IF(I11>=80,"แนะนำรับเข้าทำงาน",IF(I11>=65,"รอพิจารณา","ไม่ผ่าน"))'), '1st Interview'],
          ['APP-08', 'นายศุภชัย รักษ์งาน', 'Logistics Coord.', 'Facebook', 27000, 29, 23, 22, fx('SUM(F12:H12)'), fx('IF(I12>=80,"แนะนำรับเข้าทำงาน",IF(I12>=65,"รอพิจารณา","ไม่ผ่าน"))'), 'Screening'],
        ],
        totalLabel: 'ค่าเฉลี่ย / รวม',
      },
      theme
    );
    const qD = `'${data.ws.name}'`;
    buildDashboardSheet(
      wb,
      {
        title: 'DASHBOARD สรุปการสรรหาบุคลากร (Recruitment Funnel)',
        subtitle: 'เชื่อมสูตรอัตโนมัติจากชีต รายชื่อผู้สมัคร (ATS)',
        cards: [
          { label: 'ผู้สมัครทั้งหมด', value: fx(`COUNTA(${qD}!A5:A12)`), numFmt: '#,##0" คน"', sub: 'Active Pipeline' },
          { label: 'คะแนนสัมภาษณ์เฉลี่ย', value: fx(`AVERAGE(${qD}!I5:I12)`), numFmt: '0.0', sub: 'เต็ม 100 คะแนน', accent: 'FF0284C7' },
          { label: 'ผ่านเกณฑ์ (>=80)', value: fx(`COUNTIF(${qD}!I5:I12,">=80")`), numFmt: '#,##0" คน"', sub: 'แนะนำรับเข้าทำงาน', accent: 'FF059669' },
          { label: 'เงินเดือนคาดหวังเฉลี่ย', value: fx(`AVERAGE(${qD}!E5:E12)`), numFmt: '#,##0" ฿"', sub: 'บาท/เดือน', accent: 'FFB45309' },
        ],
        summarySectionTitle: 'สรุปผู้สมัครตามช่องทาง (Source Breakdown)',
        summaryHeaders: ['ช่องทางรับสมัคร', 'จำนวน (คน)', 'สัดส่วน (%)', 'คะแนนเฉลี่ย', 'เงินเดือนคาดหวังเฉลี่ย'],
        summaryRows: ['JobsDB', 'LinkedIn', 'JobThai', 'Referral', 'Facebook'].map((src, i) => [
          src,
          fx(`COUNTIF(${qD}!$D$5:$D$12,A${10 + i})`),
          fx(`IFERROR(B${10 + i}/SUM($B$10:$B$14),0)`),
          fx(`IFERROR(AVERAGEIF(${qD}!$D$5:$D$12,A${10 + i},${qD}!$I$5:$I$12),0)`),
          fx(`IFERROR(AVERAGEIF(${qD}!$D$5:$D$12,A${10 + i},${qD}!$E$5:$E$12),0)`),
        ]),
        summaryAligns: ['left', 'center', 'right', 'center', 'right'],
        summaryNumFmts: [undefined, '#,##0', '0.0%', '0.0', '#,##0'],
        summaryTotalRow: ['รวมทั้งหมด', fx('SUM(B10:B14)'), fx('SUM(C10:C14)'), fx(`AVERAGE(${qD}!I5:I12)`), fx(`AVERAGE(${qD}!E5:E12)`)],
      },
      theme
    );
    // Move dashboard first
    wb.worksheets[1].orderNo = 0;
    addGuideSheet(wb, {
      title: 'Applicant Tracking System (ATS)',
      category: 'ทรัพยากรบุคคล',
      description: 'ติดตามรายชื่อผู้สมัครงาน คำนวณคะแนนสัมภาษณ์ 3 ด้าน และวิเคราะห์ประสิทธิภาพช่องทางรับสมัครอัตโนมัติ',
      sheetOverview: [
        ['Dashboard สรุปผล', 'สรุปจำนวนผู้สมัคร คะแนนเฉลี่ย และสัดส่วนตามช่องทางรับสมัคร'],
        ['รายชื่อผู้สมัคร (ATS)', 'บันทึกข้อมูลผู้สมัคร คะแนนสัมภาษณ์ และสถานะล่าสุด'],
      ],
      formulasUsed: [
        ['=SUM(F:H)', 'รวมคะแนนสัมภาษณ์ 3 ด้าน (เต็ม 100)'],
        ['=IF(I>=80,...)', 'ประเมินผลผ่าน/รอพิจารณา/ไม่ผ่านอัตโนมัติ'],
        ['=COUNTIF / AVERAGEIF', 'สรุปสถิติแยกตามช่องทางรับสมัคร'],
      ],
    }, theme);
    return { filename: 'Applicant_Tracking_System_ATS.xlsx', mimeType: XLSX_MIME, buffer: await finalizeWorkbook(wb) };
  }

  if (id === 'hr-3') {
    const theme = THEMES.hr;
    const wb = createBaseWorkbook('ตารางสรุปวันลาพนักงาน ประจำปี', 'HR Leave Tracker');
    const bal = buildStructuredSheet(
      wb,
      {
        sheetName: 'สรุปสิทธิ์วันลาคงเหลือ',
        bannerTitle: 'ตารางสรุปวันลาพนักงาน ประจำปี 2569 (Annual Leave Tracker)',
        bannerSubtitle: 'สิทธิ์ลาป่วย 30 วัน / ลากิจ 6 วัน / พักร้อนตามอายุงาน — คำนวณยอดใช้ไปและคงเหลืออัตโนมัติจากชีตบันทึกใบลา',
        columns: [
          { header: 'รหัส', width: 10, align: 'center' },
          { header: 'ชื่อ-นามสกุล', width: 22 },
          { header: 'แผนก', width: 15, align: 'center' },
          { header: 'สิทธิ์ลาป่วย', width: 12, align: 'center', numFmt: '0.0', isInput: true },
          { header: 'ใช้ลาป่วย', width: 11, align: 'center', numFmt: '0.0', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
          { header: 'คงเหลือป่วย', width: 12, align: 'center', numFmt: '0.0', isFormula: true },
          { header: 'สิทธิ์ลากิจ', width: 11, align: 'center', numFmt: '0.0', isInput: true },
          { header: 'ใช้ลากิจ', width: 10, align: 'center', numFmt: '0.0', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
          { header: 'คงเหลือกิจ', width: 11, align: 'center', numFmt: '0.0', isFormula: true },
          { header: 'สิทธิ์พักร้อน', width: 12, align: 'center', numFmt: '0.0', isInput: true },
          { header: 'ใช้พักร้อน', width: 11, align: 'center', numFmt: '0.0', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
          { header: 'คงเหลือพักร้อน', width: 13, align: 'center', numFmt: '0.0', isFormula: true },
          { header: 'รวมลาทั้งหมด', width: 13, align: 'center', numFmt: '0.0', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        ],
        rows: [
          ['EMP-001', 'นายสมชาย ใจดี', 'ฝ่ายขาย', 30, 0, 0, 6, 0, 0, 10, 0, 0, 0],
          ['EMP-002', 'น.ส.วิจิตรา สุขสันต์', 'HR', 30, 0, 0, 6, 0, 0, 8, 0, 0, 0],
          ['EMP-003', 'นายธนาพงศ์ รุ่งเรือง', 'IT', 30, 0, 0, 6, 0, 0, 10, 0, 0, 0],
          ['EMP-004', 'น.ส.พิมพ์ชนก แก้วใส', 'บัญชี', 30, 0, 0, 6, 0, 0, 8, 0, 0, 0],
          ['EMP-005', 'นายอนุสรณ์ วัฒนา', 'ผลิต', 30, 0, 0, 6, 0, 0, 6, 0, 0, 0],
          ['EMP-006', 'น.ส.กมลชนก ทองดี', 'ฝ่ายขาย', 30, 0, 0, 6, 0, 0, 6, 0, 0, 0],
          ['EMP-007', 'นายณัฐพล มั่นคง', 'IT', 30, 0, 0, 6, 0, 0, 6, 0, 0, 0],
          ['EMP-008', 'น.ส.สุภาพร แสงดาว', 'บัญชี', 30, 0, 0, 6, 0, 0, 8, 0, 0, 0],
        ],
        totalLabel: 'รวมวันลาใช้ไป',
      },
      theme
    );

    const log = buildStructuredSheet(
      wb,
      {
        sheetName: 'บันทึกใบลา (Leave Log)',
        bannerTitle: 'ทะเบียนบันทึกใบลารายครั้ง (Leave Transaction Log)',
        bannerSubtitle: 'กรอกใบลาที่อนุมัติแล้ว ระบบจะ SUMIFS ยอดไปหักสิทธิ์ในชีต "สรุปสิทธิ์วันลาคงเหลือ" ทันที',
        columns: [
          { header: 'เลขที่ใบลา', width: 12, align: 'center' },
          { header: 'รหัสพนักงาน', width: 13, align: 'center', isInput: true },
          { header: 'ชื่อ-นามสกุล', width: 22, isInput: true },
          { header: 'ประเภทการลา', width: 14, align: 'center', isInput: true },
          { header: 'วันที่เริ่มลา', width: 14, align: 'center', isInput: true },
          { header: 'วันที่สิ้นสุด', width: 14, align: 'center', isInput: true },
          { header: 'จำนวน (วัน)', width: 12, align: 'center', numFmt: '0.0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
          { header: 'สถานะ', width: 13, align: 'center', isInput: true },
          { header: 'เหตุผลการลา / หมายเหตุ', width: 28, isInput: true },
        ],
        rows: [
          ['LV-001', 'EMP-001', 'นายสมชาย ใจดี', 'ลาพักร้อน', '2026-02-12', '2026-02-13', 2, 'อนุมัติ', 'เดินทางต่างจังหวัดกับครอบครัว'],
          ['LV-002', 'EMP-002', 'น.ส.วิจิตรา สุขสันต์', 'ลาป่วย', '2026-03-04', '2026-03-04', 1, 'อนุมัติ', 'ไข้หวัด มีใบรับรองแพทย์'],
          ['LV-003', 'EMP-003', 'นายธนาพงศ์ รุ่งเรือง', 'ลาพักร้อน', '2026-04-09', '2026-04-10', 2, 'อนุมัติ', 'พักผ่อนก่อนสงกรานต์'],
          ['LV-004', 'EMP-004', 'น.ส.พิมพ์ชนก แก้วใส', 'ลากิจ', '2026-05-18', '2026-05-18', 1, 'อนุมัติ', 'ติดต่อราชการทำบัตรประชาชน'],
          ['LV-005', 'EMP-005', 'นายอนุสรณ์ วัฒนา', 'ลาป่วย', '2026-06-02', '2026-06-03', 2, 'อนุมัติ', 'อาหารเป็นพิษ'],
          ['LV-006', 'EMP-001', 'นายสมชาย ใจดี', 'ลากิจ', '2026-07-15', '2026-07-15', 0.5, 'อนุมัติ', 'ธุระธนาคาร (ครึ่งวันบ่าย)'],
          ['LV-007', 'EMP-006', 'น.ส.กมลชนก ทองดี', 'ลาพักร้อน', '2026-08-14', '2026-08-14', 1, 'อนุมัติ', 'พักผ่อน'],
          ['LV-008', 'EMP-007', 'นายณัฐพล มั่นคง', 'ลาป่วย', '2026-09-21', '2026-09-21', 1, 'อนุมัติ', 'ปวดศีรษะไมเกรน'],
          ['LV-009', 'EMP-008', 'น.ส.สุภาพร แสงดาว', 'ลาพักร้อน', '2026-10-22', '2026-10-22', 1, 'อนุมัติ', 'หยุดยาววันปิยมหาราช'],
          ['LV-010', 'EMP-002', 'น.ส.วิจิตรา สุขสันต์', 'ลาพักร้อน', '2026-11-05', '2026-11-06', 2, 'รออนุมัติ', 'รอหัวหน้าอนุมัติ (ยังไม่หักยอด)'],
        ],
        totalLabel: 'รวมวันลาที่ยื่น',
      },
      theme
    );

    const qLog = `'${log.ws.name}'`;
    for (let rn = bal.firstDataRow; rn <= bal.lastDataRow; rn += 1) {
      const r = bal.ws.getRow(rn);
      r.getCell(5).value = fx(`SUMIFS(${qLog}!$G$5:$G$100,${qLog}!$B$5:$B$100,A${rn},${qLog}!$D$5:$D$100,"ลาป่วย",${qLog}!$H$5:$H$100,"อนุมัติ")`);
      r.getCell(6).value = fx(`D${rn}-E${rn}`);
      r.getCell(8).value = fx(`SUMIFS(${qLog}!$G$5:$G$100,${qLog}!$B$5:$B$100,A${rn},${qLog}!$D$5:$D$100,"ลากิจ",${qLog}!$H$5:$H$100,"อนุมัติ")`);
      r.getCell(9).value = fx(`G${rn}-H${rn}`);
      r.getCell(11).value = fx(`SUMIFS(${qLog}!$G$5:$G$100,${qLog}!$B$5:$B$100,A${rn},${qLog}!$D$5:$D$100,"ลาพักร้อน",${qLog}!$H$5:$H$100,"อนุมัติ")`);
      r.getCell(12).value = fx(`J${rn}-K${rn}`);
      r.getCell(13).value = fx(`E${rn}+H${rn}+K${rn}`);
    }

    addGuideSheet(wb, {
      title: 'Annual Leave Tracker (สรุปวันลาประจำปี)',
      category: 'ทรัพยากรบุคคล',
      description: 'เชื่อมสูตร SUMIFS ดึงเฉพาะใบลาที่สถานะ "อนุมัติ" จากชีตบันทึกใบลามาหักโควตาอัตโนมัติ',
      sheetOverview: [
        ['สรุปสิทธิ์วันลาคงเหลือ', 'ตารางโควตาและวันลาคงเหลือของพนักงานทุกคน'],
        ['บันทึกใบลา (Leave Log)', 'บันทึกใบลารายครั้ง (รองรับลาครึ่งวัน 0.5)'],
      ],
      formulasUsed: [
        ['=SUMIFS(...)', 'รวมจำนวนวันลาแยกตามรหัสพนักงาน ประเภทการลา และสถานะอนุมัติ'],
        ['=สิทธิ์ - ใช้ไป', 'คำนวณโควตาวันลาคงเหลือทันที'],
      ],
    }, theme);
    return { filename: 'Annual_Leave_Tracker.xlsx', mimeType: XLSX_MIME, buffer: await finalizeWorkbook(wb) };
  }

  if (id === 'hr-4') {
    const theme = THEMES.hr;
    const wb = createBaseWorkbook('แผนการฝึกอบรมและพัฒนาบุคลากร', 'HR Training Plan');
    const tr = buildStructuredSheet(
      wb,
      {
        sheetName: 'แผนฝึกอบรมประจำปี',
        bannerTitle: 'แผนการฝึกอบรมและพัฒนาบุคลากรประจำปี (Training & Development Plan)',
        bannerSubtitle: 'คำนวณงบประมาณต่อหัว ค่าใช้จ่ายจริง ผลต่างงบ และชั่วโมงอบรมตาม พ.ร.บ. ส่งเสริมการพัฒนาฝีมือแรงงาน',
        columns: [
          { header: 'รหัส', width: 10, align: 'center' },
          { header: 'ชื่อหลักสูตรฝึกอบรม', width: 30, isInput: true },
          { header: 'แผนกเป้าหมาย', width: 14, align: 'center', isInput: true },
          { header: 'ไตรมาส', width: 10, align: 'center', isInput: true },
          { header: 'ผู้เข้าอบรม (คน)', width: 13, align: 'center', numFmt: '#,##0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
          { header: 'ชม./หลักสูตร', width: 12, align: 'center', numFmt: '0.0', isInput: true },
          { header: 'Man-Hours รวม', width: 13, align: 'right', numFmt: '#,##0', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
          { header: 'งบประมาณ (บาท)', width: 15, align: 'right', numFmt: '#,##0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
          { header: 'จ่ายจริง (บาท)', width: 15, align: 'right', numFmt: '#,##0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
          { header: 'ต้นทุน/หัว', width: 13, align: 'right', numFmt: '#,##0', isFormula: true },
          { header: 'ผลประเมิน (/5)', width: 12, align: 'center', numFmt: '0.0', isInput: true, totalFormula: (c, f, l) => fx(`AVERAGE(${c}${f}:${c}${l})`) },
          { header: 'สถานะ', width: 13, align: 'center', isInput: true },
        ],
        rows: [
          ['TR-01', 'กฎหมายแรงงาน & กองทุนสงเคราะห์ลูกจ้าง 2570', 'HR', 'Q1', 8, 6, fx('E5*F5'), 24000, 22500, fx('IFERROR(I5/E5,0)'), 4.8, 'เสร็จสิ้น'],
          ['TR-02', 'Excel Dashboard & AI สำหรับงานออฟฟิศ', 'ทุกแผนก', 'Q1', 25, 6, fx('E6*F6'), 45000, 42000, fx('IFERROR(I6/E6,0)'), 4.9, 'เสร็จสิ้น'],
          ['TR-03', 'ความปลอดภัยในการทำงาน (จป. หัวหน้างาน)', 'ผลิต', 'Q2', 18, 12, fx('E7*F7'), 36000, 35400, fx('IFERROR(I7/E7,0)'), 4.6, 'เสร็จสิ้น'],
          ['TR-04', 'Consultative B2B Sales Mastery', 'ฝ่ายขาย', 'Q2', 12, 6, fx('E8*F8'), 38000, 38000, fx('IFERROR(I8/E8,0)'), 4.7, 'เสร็จสิ้น'],
          ['TR-05', 'ภาษีหัก ณ ที่จ่าย & e-Tax Invoice ฉบับปฏิบัติ', 'บัญชี', 'Q3', 10, 6, fx('E9*F9'), 28000, 26000, fx('IFERROR(I9/E9,0)'), 4.5, 'กำลังดำเนินการ'],
          ['TR-06', 'Cybersecurity Awareness & PDPA', 'ทุกแผนก', 'Q3', 40, 3, fx('E10*F10'), 20000, 18500, fx('IFERROR(I10/E10,0)'), 4.4, 'วางแผน'],
          ['TR-07', 'ภาวะผู้นำและการโค้ชทีมงาน (Leadership)', 'ผู้บริหาร', 'Q4', 10, 12, fx('E11*F11'), 65000, 0, fx('IFERROR(I11/E11,0)'), 0, 'วางแผน'],
        ],
        totalLabel: 'รวมทั้งหมด',
      },
      theme
    );
    const qT = `'${tr.ws.name}'`;
    buildDashboardSheet(wb, {
      title: 'DASHBOARD สรุปงบและชั่วโมงฝึกอบรมประจำปี',
      subtitle: 'เชื่อมสูตรจากชีต แผนฝึกอบรมประจำปี',
      cards: [
        { label: 'จำนวนหลักสูตร', value: fx(`COUNTA(${qT}!A5:A11)`), numFmt: '#,##0" คอร์ส"', sub: 'แผนปี 2569' },
        { label: 'Man-Hours รวม', value: fx(`SUM(${qT}!G5:G11)`), numFmt: '#,##0" ชม."', sub: 'ชั่วโมงอบรมสะสม', accent: 'FF0284C7' },
        { label: 'งบประมาณรวม', value: fx(`SUM(${qT}!H5:H11)`), numFmt: '#,##0" ฿"', sub: 'ที่ได้รับอนุมัติ', accent: 'FF059669' },
        { label: 'งบคงเหลือ', value: fx(`SUM(${qT}!H5:H11)-SUM(${qT}!I5:I11)`), numFmt: '#,##0" ฿"', sub: 'Budget Remaining', accent: 'FFB45309' },
      ],
      summarySectionTitle: 'สรุปตามไตรมาส (Quarterly Budget)',
      summaryHeaders: ['ไตรมาส', 'จำนวนคอร์ส', 'ผู้เข้าอบรม', 'งบประมาณ', 'จ่ายจริง', 'คงเหลือ'],
      summaryRows: ['Q1', 'Q2', 'Q3', 'Q4'].map((q, i) => [
        q,
        fx(`COUNTIF(${qT}!$D$5:$D$11,A${10 + i})`),
        fx(`SUMIF(${qT}!$D$5:$D$11,A${10 + i},${qT}!$E$5:$E$11)`),
        fx(`SUMIF(${qT}!$D$5:$D$11,A${10 + i},${qT}!$H$5:$H$11)`),
        fx(`SUMIF(${qT}!$D$5:$D$11,A${10 + i},${qT}!$I$5:$I$11)`),
        fx(`D${10 + i}-E${10 + i}`),
      ]),
      summaryAligns: ['center', 'center', 'center', 'right', 'right', 'right'],
      summaryNumFmts: [undefined, '0', '#,##0', '#,##0', '#,##0', '#,##0'],
      summaryTotalRow: ['รวมทั้งปี', fx('SUM(B10:B13)'), fx('SUM(C10:C13)'), fx('SUM(D10:D13)'), fx('SUM(E10:E13)'), fx('SUM(F10:F13)')],
    }, theme);
    wb.worksheets[1].orderNo = 0;
    addGuideSheet(wb, {
      title: 'Employee Training & Development Plan',
      category: 'ทรัพยากรบุคคล',
      description: 'วางแผนหลักสูตรฝึกอบรมประจำปี ควบคุมงบประมาณ และสรุป Man-Hours ส่งกรมพัฒนาฝีมือแรงงาน',
      sheetOverview: [
        ['Dashboard สรุปผล', 'สรุปงบประมาณและจำนวนชั่วโมงอบรมรายไตรมาส'],
        ['แผนฝึกอบรมประจำปี', 'รายละเอียดแต่ละคอร์สพร้อมสูตรคำนวณต้นทุนต่อหัว'],
      ],
      formulasUsed: [['=E*F', 'คำนวณ Man-Hours รวม'], ['=IFERROR(I/E,0)', 'คำนวณค่าอบรมเฉลี่ยต่อหัว']],
    }, theme);
    return { filename: 'Employee_Training_Plan.xlsx', mimeType: XLSX_MIME, buffer: await finalizeWorkbook(wb) };
  }

  if (id === 'hr-5') {
    const theme = THEMES.hr;
    const wb = createBaseWorkbook('เช็กลิสต์ Onboarding & Offboarding', 'HR Checklist');
    const onb = buildStructuredSheet(wb, {
      sheetName: 'Onboarding รับเข้าใหม่',
      bannerTitle: 'เช็กลิสต์รับพนักงานใหม่ (Employee Onboarding Checklist)',
      bannerSubtitle: 'เปลี่ยนสถานะเป็น "เสร็จสิ้น" เพื่ออัปเดต % ความคืบหน้าอัตโนมัติ',
      metaPairs: [['ชื่อพนักงานใหม่:', 'น.ส.กานดา พัฒนา'], ['วันเริ่มงาน:', '2026-01-05'], ['ตำแหน่ง / แผนก:', 'Senior Accountant / บัญชี'], ['ผู้ดูแล (Buddy):', 'น.ส.พิมพ์ชนก แก้วใส']],
      columns: [
        { header: 'ข้อ', width: 7, align: 'center' },
        { header: 'ช่วงเวลา', width: 15, align: 'center' },
        { header: 'รายการที่ต้องดำเนินการ', width: 38 },
        { header: 'ฝ่ายรับผิดชอบ', width: 14, align: 'center' },
        { header: 'กำหนดเสร็จ', width: 13, align: 'center', isInput: true },
        { header: 'สถานะ', width: 14, align: 'center', isInput: true },
        { header: 'คะแนนเสร็จ', width: 12, align: 'center', numFmt: '0%', isFormula: true, totalFormula: (c, f, l) => fx(`AVERAGE(${c}${f}:${c}${l})`) },
      ],
      rows: [
        [1, 'ก่อนเริ่มงาน', 'จัดเตรียมสัญญาจ้างและเก็บเอกสารส่วนบุคคลครบถ้วน', 'HR', '2025-12-26', 'เสร็จสิ้น', fx('IF(F8="เสร็จสิ้น",1,0)')],
        [2, 'ก่อนเริ่มงาน', 'ขึ้นทะเบียนผู้ประกันตน (สปส. 1-03) ในระบบ e-Service', 'HR', '2026-01-05', 'เสร็จสิ้น', fx('IF(F9="เสร็จสิ้น",1,0)')],
        [3, 'ก่อนเริ่มงาน', 'จัดเตรียมโน้ตบุ๊ก อีเมลองค์กร และสิทธิ์เข้าใช้ระบบ', 'IT', '2026-01-02', 'เสร็จสิ้น', fx('IF(F10="เสร็จสิ้น",1,0)')],
        [4, 'วันแรก', 'ปฐมนิเทศวัฒนธรรมองค์กร กฎระเบียบ และสวัสดิการ', 'HR', '2026-01-05', 'เสร็จสิ้น', fx('IF(F11="เสร็จสิ้น",1,0)')],
        [5, 'วันแรก', 'มอบบัตรพนักงาน คีย์การ์ด และแนะนำทีมงาน', 'Admin', '2026-01-05', 'เสร็จสิ้น', fx('IF(F12="เสร็จสิ้น",1,0)')],
        [6, 'สัปดาห์แรก', 'ตั้งค่าเป้าหมาย KPI ช่วงทดลองงาน 119 วัน', 'หัวหน้างาน', '2026-01-09', 'กำลังทำ', fx('IF(F13="เสร็จสิ้น",1,0)')],
        [7, 'เดือนที่ 1', 'Check-in ประเมินการปรับตัว 30 วันแรก', 'HR / หัวหน้า', '2026-02-05', 'รอดำเนินการ', fx('IF(F14="เสร็จสิ้น",1,0)')],
        [8, 'เดือนที่ 3', 'ประเมินผลผ่านทดลองงาน (ก่อนครบ 119 วัน)', 'หัวหน้างาน', '2026-04-20', 'รอดำเนินการ', fx('IF(F15="เสร็จสิ้น",1,0)')],
      ],
      totalLabel: 'ความคืบหน้ารวม',
      signatures: [{ role: 'พนักงานใหม่', line: '...................................' }, { role: 'เจ้าหน้าที่ HR', line: '...................................' }],
    }, theme);
    buildStructuredSheet(wb, {
      sheetName: 'Offboarding ลาออก',
      bannerTitle: 'เช็กลิสต์การพ้นสภาพพนักงาน (Offboarding & Clearance Checklist)',
      bannerSubtitle: 'ตรวจสอบการส่งมอบงาน คืนทรัพย์สิน และปิดสิทธิ์ระบบก่อนจ่ายเงินเดือนงวดสุดท้าย',
      columns: [
        { header: 'ข้อ', width: 7, align: 'center' },
        { header: 'หมวดงาน', width: 16, align: 'center' },
        { header: 'รายการตรวจสอบ Clearance', width: 38 },
        { header: 'ฝ่ายตรวจรับ', width: 14, align: 'center' },
        { header: 'สถานะ', width: 14, align: 'center', isInput: true },
        { header: 'เสร็จ (%)', width: 11, align: 'center', numFmt: '0%', isFormula: true, totalFormula: (c, f, l) => fx(`AVERAGE(${c}${f}:${c}${l})`) },
      ],
      rows: [
        [1, 'เอกสาร HR', 'รับใบลาออกลงนามอนุมัติและแจ้งวันทำงานวันสุดท้าย', 'HR', 'เสร็จสิ้น', fx('IF(E5="เสร็จสิ้น",1,0)')],
        [2, 'ส่งมอบงาน', 'ส่งมอบเอกสาร ไฟล์งาน และรหัสผ่านงานให้ผู้รับช่วงต่อ', 'หัวหน้างาน', 'เสร็จสิ้น', fx('IF(E6="เสร็จสิ้น",1,0)')],
        [3, 'ทรัพย์สิน IT', 'คืนโน้ตบุ๊ก สายชาร์จ โทรศัพท์ และปิดบัญชี Email/ERP', 'IT', 'รอดำเนินการ', fx('IF(E7="เสร็จสิ้น",1,0)')],
        [4, 'ทรัพย์สินบริษัท', 'คืนบัตรพนักงาน คีย์การ์ด ชุดยูนิฟอร์ม และกุญแจ', 'Admin', 'รอดำเนินการ', fx('IF(E8="เสร็จสิ้น",1,0)')],
        [5, 'การเงิน', 'เคลียร์เงินสดย่อย/เงินทดรองจ่าย และคำนวณงวดสุดท้าย', 'บัญชี', 'รอดำเนินการ', fx('IF(E9="เสร็จสิ้น",1,0)')],
        [6, 'กฎหมาย', 'แจ้งลาออกประกันสังคม (สปส. 6-09) ภายในวันที่ 15 เดือนถัดไป', 'HR', 'รอดำเนินการ', fx('IF(E10="เสร็จสิ้น",1,0)')],
        [7, 'เอกสารออก', 'ออกหนังสือรับรองการทำงาน & หนังสือรับรองหัก ณ ที่จ่าย 50 ทวิ', 'HR / บัญชี', 'รอดำเนินการ', fx('IF(E11="เสร็จสิ้น",1,0)')],
      ],
      totalLabel: 'ความคืบหน้า Clearance',
    }, theme);
    addGuideSheet(wb, {
      title: 'HR Onboarding & Offboarding Checklist',
      category: 'ทรัพยากรบุคคล',
      description: 'เช็กลิสต์มาตรฐานสำหรับรับพนักงานใหม่และส่งมอบงานเมื่อพ้นสภาพ ลดความเสี่ยงลืมแจ้งประกันสังคมหรือคืนอุปกรณ์',
      sheetOverview: [
        [onb.ws.name, '8 ขั้นตอนหลักรับพนักงานใหม่พร้อมสูตร % ความคืบหน้า'],
        ['Offboarding ลาออก', '7 รายการ Clearance ก่อนอนุมัติจ่ายเงินเดือนงวดสุดท้าย'],
      ],
      formulasUsed: [['=IF(สถานะ="เสร็จสิ้น",1,0)', 'คำนวณเปอร์เซ็นต์ความคืบหน้าอัตโนมัติ']],
    }, theme);
    return { filename: 'HR_Onboarding_Offboarding.xlsx', mimeType: XLSX_MIME, buffer: await finalizeWorkbook(wb) };
  }

  // ==================== EMPLOYEE (emp-1..5) ====================
  if (id === 'emp-1') {
    const theme = THEMES.employee;
    const wb = createBaseWorkbook('บันทึกเวลาทำงานและคำนวณ OT', 'Timesheet & OT');
    const ts = buildStructuredSheet(wb, {
      sheetName: 'บันทึกเวลาและ OT',
      bannerTitle: 'ตารางบันทึกเวลาทำงานและคำนวณค่าล่วงเวลา OT (1x / 1.5x / 2x / 3x)',
      bannerSubtitle: 'ฐานเงินเดือน 24,000 บาท → อัตราค่าแรง/ชม. = เงินเดือน ÷ 30 ÷ 8 = 100.00 บาท/ชม. (ตามกฎหมายแรงงานไทย)',
      metaPairs: [['พนักงาน:', 'นายอนุสรณ์ วัฒนา (EMP-005)'], ['เงินเดือนฐาน (บาท):', 24000], ['แผนก:', 'ผลิต/ปฏิบัติการ'], ['งวดเดือน:', 'ธันวาคม 2569']],
      columns: [
        { header: 'วันที่', width: 12, align: 'center' },
        { header: 'ประเภทวัน', width: 12, align: 'center', isInput: true },
        { header: 'เวลาเข้า', width: 10, align: 'center', isInput: true },
        { header: 'เวลาออก', width: 10, align: 'center', isInput: true },
        { header: 'ชม.ปกติ', width: 10, align: 'center', numFmt: '0.0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'OT 1.0x', width: 9, align: 'center', numFmt: '0.0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'OT 1.5x', width: 9, align: 'center', numFmt: '0.0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'OT 2.0x', width: 9, align: 'center', numFmt: '0.0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'OT 3.0x', width: 9, align: 'center', numFmt: '0.0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'ค่าแรง/ชม.', width: 11, align: 'right', numFmt: '#,##0.00', isFormula: true },
        { header: 'ค่า OT รวม (บาท)', width: 15, align: 'right', numFmt: '#,##0.00', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
      ],
      rows: [
        ['2026-12-01', 'วันทำงาน', '08:00', '19:00', 8, 0, 2, 0, 0, 0, 0],
        ['2026-12-02', 'วันทำงาน', '08:00', '17:00', 8, 0, 0, 0, 0, 0, 0],
        ['2026-12-03', 'วันทำงาน', '08:00', '20:00', 8, 0, 3, 0, 0, 0, 0],
        ['2026-12-04', 'วันทำงาน', '08:00', '18:30', 8, 0, 1.5, 0, 0, 0, 0],
        ['2026-12-05', 'วันหยุดนักขัตฯ', '08:00', '19:00', 0, 8, 0, 0, 2, 0, 0],
        ['2026-12-06', 'วันหยุดสัปดาห์', '08:00', '17:00', 0, 0, 0, 8, 0, 0, 0],
        ['2026-12-07', 'วันทำงาน', '08:00', '17:00', 8, 0, 0, 0, 0, 0, 0],
        ['2026-12-08', 'วันทำงาน', '08:00', '19:30', 8, 0, 2.5, 0, 0, 0, 0],
        ['2026-12-09', 'วันทำงาน', '08:00', '17:00', 8, 0, 0, 0, 0, 0, 0],
        ['2026-12-10', 'วันหยุดนักขัตฯ', '08:00', '17:00', 0, 8, 0, 0, 0, 0, 0],
      ],
      totalLabel: 'รวมทั้งงวด',
      signatures: [{ role: 'พนักงานผู้บันทึก', line: '...................................' }, { role: 'หัวหน้างานอนุมัติ', line: '...................................' }, { role: 'ฝ่ายบุคคล (Payroll)', line: '...................................' }],
    }, theme);
    for (let rn = ts.firstDataRow; rn <= ts.lastDataRow; rn += 1) {
      ts.ws.getRow(rn).getCell(10).value = fx('ROUND(24000/30/8,2)');
      ts.ws.getRow(rn).getCell(11).value = fx(`ROUND(J${rn}*(F${rn}*1+G${rn}*1.5+H${rn}*2+I${rn}*3),2)`);
    }
    const qTs = `'${ts.ws.name}'`;
    const fTs = ts.firstDataRow;
    const lTs = ts.lastDataRow;
    buildDashboardSheet(wb, {
      title: 'DASHBOARD สรุปชั่วโมงทำงานและค่าล่วงเวลา OT',
      subtitle: 'แยกตามอัตรา OT 1x / 1.5x / 2x / 3x ตาม พ.ร.บ. คุ้มครองแรงงาน',
      cards: [
        { label: 'ชม.ทำงานปกติ', value: fx(`SUM(${qTs}!E${fTs}:E${lTs})`), numFmt: '0.0" ชม."', sub: 'Regular Hours' },
        { label: 'OT 1.5x (วันทำงาน)', value: fx(`SUM(${qTs}!G${fTs}:G${lTs})`), numFmt: '0.0" ชม."', sub: '1.5 เท่า', accent: 'FF0284C7' },
        { label: 'OT วันหยุด (1x/2x/3x)', value: fx(`SUM(${qTs}!F${fTs}:F${lTs})+SUM(${qTs}!H${fTs}:H${lTs})+SUM(${qTs}!I${fTs}:I${lTs})`), numFmt: '0.0" ชม."', sub: 'Holiday Hours', accent: 'FFB45309' },
        { label: 'ยอดค่า OT สุทธิ', value: fx(`SUM(${qTs}!K${fTs}:K${lTs})`), numFmt: '#,##0.00" ฿"', sub: 'รวมจ่ายงวดนี้', accent: 'FF059669' },
      ],
      summarySectionTitle: 'สรุปค่า OT แยกตามตัวคูณ (OT Rate Breakdown)',
      summaryHeaders: ['ประเภท OT', 'ตัวคูณ', 'จำนวนชั่วโมง', 'อัตรา/ชม. (บาท)', 'รวมเป็นเงิน (บาท)'],
      summaryRows: [
        ['ทำงานวันหยุด (รายเดือน)', 1.0, fx(`SUM(${qTs}!F${fTs}:F${lTs})`), 100, fx('B10*C10*D10')],
        ['ล่วงเวลาวันทำงานปกติ', 1.5, fx(`SUM(${qTs}!G${fTs}:G${lTs})`), 100, fx('B11*C11*D11')],
        ['ทำงานวันหยุด (รายวัน)', 2.0, fx(`SUM(${qTs}!H${fTs}:H${lTs})`), 100, fx('B12*C12*D12')],
        ['ล่วงเวลาในวันหยุด', 3.0, fx(`SUM(${qTs}!I${fTs}:I${lTs})`), 100, fx('B13*C13*D13')],
      ],
      summaryAligns: ['left', 'center', 'center', 'right', 'right'],
      summaryNumFmts: [undefined, '0.0"x"', '0.0', '#,##0.00', '#,##0.00'],
      summaryTotalRow: ['รวมค่าล่วงเวลาทั้งหมด', '', fx('SUM(C10:C13)'), '', fx('SUM(E10:E13)')],
    }, theme);
    wb.worksheets[1].orderNo = 0;
    addGuideSheet(wb, {
      title: 'Employee Timesheet & OT Calculator',
      category: 'พนักงาน',
      description: 'บันทึกเวลาเข้า-ออกงานและคำนวณ OT ครบ 4 อัตรา (1x, 1.5x, 2x, 3x) ตาม พ.ร.บ. คุ้มครองแรงงานไทย',
      sheetOverview: [['Dashboard สรุปผล', 'สรุปชั่วโมงและยอด OT แยกตามตัวคูณ'], ['บันทึกเวลาและ OT', 'ตารางลงเวลารายวันพร้อมสูตรคำนวณ OT']],
      formulasUsed: [['=เงินเดือน/30/8', 'สูตรคำนวณค่าแรงต่อชั่วโมงมาตรฐาน'], ['=Rate*(1x+1.5x+2x+3x)', 'คำนวณยอดค่า OT รายวัน']],
    }, theme);
    return { filename: 'Employee_Timesheet_OT_Calculator.xlsx', mimeType: XLSX_MIME, buffer: await finalizeWorkbook(wb) };
  }

  if (id === 'emp-2') {
    const theme = THEMES.employee;
    const wb = createBaseWorkbook('สลิปเงินเดือนและใบจ่ายค่าจ้าง', 'Payroll & Payslip');
    const pr = buildStructuredSheet(wb, {
      sheetName: 'ทะเบียนเงินเดือน (Payroll)',
      bannerTitle: 'ทะเบียนจ่ายเงินเดือนประจำเดือน (Monthly Payroll Register)',
      bannerSubtitle: 'คำนวณรายได้รวม ประกันสังคม 5% (เพดาน 750 บาท) PVD 3% ภาษีหัก ณ ที่จ่าย และเงินเดือนสุทธิอัตโนมัติ',
      columns: [
        { header: 'รหัส', width: 10, align: 'center' },
        { header: 'ชื่อ-นามสกุล', width: 22 },
        { header: 'ตำแหน่ง', width: 18 },
        { header: 'เงินเดือน', width: 13, align: 'right', numFmt: '#,##0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'ค่าตำแหน่ง/เบี้ยขยัน', width: 14, align: 'right', numFmt: '#,##0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'ค่า OT', width: 12, align: 'right', numFmt: '#,##0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'รวมรายได้', width: 13, align: 'right', numFmt: '#,##0', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'ประกันสังคม 5%', width: 13, align: 'right', numFmt: '#,##0', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'PVD 3%', width: 11, align: 'right', numFmt: '#,##0', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'ภาษี ภ.ง.ด.1', width: 12, align: 'right', numFmt: '#,##0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'รวมหัก', width: 12, align: 'right', numFmt: '#,##0', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'รับสุทธิ (Net Pay)', width: 15, align: 'right', numFmt: '#,##0', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
      ],
      rows: [
        ['EMP-001', 'นายสมชาย ใจดี', 'Sales Manager', 52000, 5000, 0, fx('SUM(D5:F5)'), fx('MIN(ROUND(D5*0.05,0),750)'), fx('ROUND(D5*0.03,0)'), 3150, fx('SUM(H5:J5)'), fx('G5-K5')],
        ['EMP-002', 'น.ส.วิจิตรา สุขสันต์', 'HR Specialist', 34000, 2000, 1200, fx('SUM(D6:F6)'), fx('MIN(ROUND(D6*0.05,0),750)'), fx('ROUND(D6*0.03,0)'), 920, fx('SUM(H6:J6)'), fx('G6-K6')],
        ['EMP-003', 'นายธนาพงศ์ รุ่งเรือง', 'Senior Dev', 58000, 3000, 0, fx('SUM(D7:F7)'), fx('MIN(ROUND(D7*0.05,0),750)'), fx('ROUND(D7*0.03,0)'), 3850, fx('SUM(H7:J7)'), fx('G7-K7')],
        ['EMP-004', 'น.ส.พิมพ์ชนก แก้วใส', 'Accountant', 38000, 1500, 800, fx('SUM(D8:F8)'), fx('MIN(ROUND(D8*0.05,0),750)'), fx('ROUND(D8*0.03,0)'), 1340, fx('SUM(H8:J8)'), fx('G8-K8')],
        ['EMP-005', 'นายอนุสรณ์ วัฒนา', 'Supervisor', 24000, 1000, 3550, fx('SUM(D9:F9)'), fx('MIN(ROUND(D9*0.05,0),750)'), fx('ROUND(D9*0.03,0)'), 250, fx('SUM(H9:J9)'), fx('G9-K9')],
        ['EMP-006', 'นายเกรียงไกร ศรีสุข', 'Technician', 14500, 1000, 2400, fx('SUM(D10:F10)'), fx('MIN(ROUND(D10*0.05,0),750)'), fx('ROUND(D10*0.03,0)'), 0, fx('SUM(H10:J10)'), fx('G10-K10')],
      ],
      totalLabel: 'รวมจ่ายทั้งเดือน',
    }, theme);

    // Printable Payslip Sheet using INDEX/MATCH
    const wsSlip = wb.addWorksheet(safeSheetName(wb, 'สลิปเงินเดือน (พิมพ์)'), {
      properties: { tabColor: { argb: 'FF059669' } },
      views: [{ showGridLines: true }],
    });
    const qP = `'${pr.ws.name}'`;
    wsSlip.columns = [{ width: 24 }, { width: 16 }, { width: 4 }, { width: 24 }, { width: 16 }];
    styleBanner(wsSlip, 5, 'ใบแจ้งเงินเดือน / PAYSLIP — บริษัท ตัวอย่าง จำกัด', 'เปลี่ยนรหัสพนักงานในช่อง B4 เพื่อดึงสลิปอัตโนมัติ (EMP-001 ถึง EMP-006)', theme);
    wsSlip.getRow(4).values = ['เลือกรหัสพนักงาน:', 'EMP-001', '', 'งวดจ่าย:', 'ธันวาคม 2569'];
    wsSlip.getCell('B4').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: theme.inputBg } };
    wsSlip.getCell('B4').font = { name: FONT_THAI, size: 11, bold: true, color: { argb: theme.primary } };
    wsSlip.getRow(5).values = ['ชื่อ-นามสกุล:', fx(`IFERROR(INDEX(${qP}!B5:B10,MATCH(B4,${qP}!A5:A10,0)),"-")`), '', 'ตำแหน่ง:', fx(`IFERROR(INDEX(${qP}!C5:C10,MATCH(B4,${qP}!A5:A10,0)),"-")`)];
    styleTableHeader(wsSlip.getRow(7), 2, 'FF047857');
    wsSlip.getRow(7).getCell(1).value = 'รายการรายได้ (Earnings)';
    wsSlip.getRow(7).getCell(2).value = 'จำนวนเงิน (บาท)';
    wsSlip.getRow(7).getCell(4).value = 'รายการหัก (Deductions)';
    wsSlip.getRow(7).getCell(5).value = 'จำนวนเงิน (บาท)';
    wsSlip.getRow(7).getCell(4).font = { name: FONT_THAI, size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
    wsSlip.getRow(7).getCell(4).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFBE123C' } };
    wsSlip.getRow(7).getCell(4).alignment = { horizontal: 'center', vertical: 'middle' };
    wsSlip.getRow(7).getCell(5).font = { name: FONT_THAI, size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
    wsSlip.getRow(7).getCell(5).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFBE123C' } };
    wsSlip.getRow(7).getCell(5).alignment = { horizontal: 'center', vertical: 'middle' };

    const slipLines: Array<[string, string, string, string]> = [
      ['เงินเดือนพื้นฐาน', 'D', 'ประกันสังคม (5%)', 'H'],
      ['ค่าตำแหน่ง / เบี้ยขยัน', 'E', 'กองทุนสำรองเลี้ยงชีพ (3%)', 'I'],
      ['ค่าล่วงเวลา (OT)', 'F', 'ภาษีหัก ณ ที่จ่าย (ภ.ง.ด.1)', 'J'],
    ];
    slipLines.forEach(([lName, lCol, rName, rCol], i) => {
      const r = wsSlip.getRow(8 + i);
      r.getCell(1).value = lName;
      r.getCell(2).value = fx(`IFERROR(INDEX(${qP}!${lCol}5:${lCol}10,MATCH($B$4,${qP}!$A$5:$A$10,0)),0)`);
      r.getCell(2).numFmt = '#,##0.00';
      r.getCell(4).value = rName;
      r.getCell(5).value = fx(`IFERROR(INDEX(${qP}!${rCol}5:${rCol}10,MATCH($B$4,${qP}!$A$5:$A$10,0)),0)`);
      r.getCell(5).numFmt = '#,##0.00';
      styleDataRow(r, 5, i % 2 === 1, theme, { alignments: ['left', 'right', 'center', 'left', 'right'], numFmts: [undefined, '#,##0.00', undefined, undefined, '#,##0.00'] });
    });
    const st = wsSlip.getRow(11);
    st.values = ['รวมรายได้ (Total Earnings)', fx('SUM(B8:B10)'), '', 'รวมรายการหัก (Deductions)', fx('SUM(E8:E10)')];
    styleTotalRow(st, 5, theme, ['left', 'right', 'center', 'left', 'right'], [undefined, '#,##0.00', undefined, undefined, '#,##0.00']);
    wsSlip.mergeCells('A13:D13');
    wsSlip.getCell('A13').value = 'เงินได้สุทธิโอนเข้าบัญชี (NET PAY)';
    wsSlip.getCell('E13').value = fx('B11-E11');
    styleTotalRow(wsSlip.getRow(13), 5, theme, ['right', 'right', 'right', 'right', 'right'], [undefined, undefined, undefined, undefined, '#,##0.00" ฿"']);
    setupPrintLandscape(wsSlip);

    addGuideSheet(wb, {
      title: 'Payslip & Payroll Register',
      category: 'พนักงาน',
      description: 'ทะเบียนจ่ายเงินเดือนพร้อมใบสลิปเงินเดือนพิมพ์อัตโนมัติด้วยสูตร INDEX/MATCH',
      sheetOverview: [
        ['ทะเบียนเงินเดือน (Payroll)', 'บันทึกเงินเดือน ค่าตำแหน่ง OT และภาษีของทุกคน'],
        ['สลิปเงินเดือน (พิมพ์)', 'พิมพ์รหัสพนักงานที่ช่อง B4 เพื่อออกสลิปพร้อมพิมพ์'],
      ],
      formulasUsed: [['=MIN(ROUND(D*0.05,0),750)', 'คำนวณประกันสังคมตามเพดาน 750 บาท (ปรับเพดานได้)'], ['=INDEX/MATCH', 'ดึงข้อมูลสลิปรายบุคคลอัตโนมัติ']],
    }, theme);
    return { filename: 'Payslip_Payroll_Template.xlsx', mimeType: XLSX_MIME, buffer: await finalizeWorkbook(wb) };
  }

  if (id === 'emp-3') {
    const theme = THEMES.employee;
    const wb = createBaseWorkbook('ตารางจัดกะการทำงานพนักงาน', 'Shift Roster');
    const roster = buildStructuredSheet(wb, {
      sheetName: 'ตารางกะรายสัปดาห์',
      bannerTitle: 'ตารางจัดกะการทำงานพนักงาน (Shift Roster Schedule)',
      bannerSubtitle: 'รหัสกะ: M = เช้า (07-16) | A = บ่าย (14-23) | N = ดึก (22-07) | OFF = วันหยุด — นับวันทำงาน/กำลังคนอัตโนมัติ',
      columns: [
        { header: 'รหัส', width: 9, align: 'center' },
        { header: 'ชื่อ-นามสกุล', width: 20 },
        { header: 'ตำแหน่ง', width: 14, align: 'center' },
        { header: 'จ.', width: 8, align: 'center', isInput: true },
        { header: 'อ.', width: 8, align: 'center', isInput: true },
        { header: 'พ.', width: 8, align: 'center', isInput: true },
        { header: 'พฤ.', width: 8, align: 'center', isInput: true },
        { header: 'ศ.', width: 8, align: 'center', isInput: true },
        { header: 'ส.', width: 8, align: 'center', isInput: true },
        { header: 'อา.', width: 8, align: 'center', isInput: true },
        { header: 'วันทำงาน', width: 11, align: 'center', numFmt: '0', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'วันหยุด', width: 10, align: 'center', numFmt: '0', isFormula: true },
        { header: 'ชม.รวม', width: 10, align: 'center', numFmt: '0', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
      ],
      rows: [
        ['S-01', 'นายกิตติ ใจสู้', 'หัวหน้ากะ', 'M', 'M', 'M', 'M', 'M', 'OFF', 'M', fx('7-COUNTIF(D5:J5,"OFF")'), fx('COUNTIF(D5:J5,"OFF")'), fx('K5*8')],
        ['S-02', 'น.ส.มาลี สดใส', 'แคชเชียร์', 'M', 'M', 'OFF', 'M', 'M', 'M', 'M', fx('7-COUNTIF(D6:J6,"OFF")'), fx('COUNTIF(D6:J6,"OFF")'), fx('K6*8')],
        ['S-03', 'นายสมปอง แข็งแรง', 'ปฏิบัติการ', 'A', 'A', 'A', 'OFF', 'A', 'A', 'A', fx('7-COUNTIF(D7:J7,"OFF")'), fx('COUNTIF(D7:J7,"OFF")'), fx('K7*8')],
        ['S-04', 'น.ส.สุดา รักงาน', 'บริการ', 'OFF', 'A', 'A', 'A', 'A', 'A', 'A', fx('7-COUNTIF(D8:J8,"OFF")'), fx('COUNTIF(D8:J8,"OFF")'), fx('K8*8')],
        ['S-05', 'นายวีระ มั่นใจ', 'ปฏิบัติการ', 'N', 'OFF', 'N', 'N', 'N', 'N', 'N', fx('7-COUNTIF(D9:J9,"OFF")'), fx('COUNTIF(D9:J9,"OFF")'), fx('K9*8')],
        ['S-06', 'นายเอกชัย ดวงดี', 'ช่างเทคนิค', 'N', 'N', 'N', 'N', 'OFF', 'N', 'N', fx('7-COUNTIF(D10:J10,"OFF")'), fx('COUNTIF(D10:J10,"OFF")'), fx('K10*8')],
      ],
      totalLabel: 'รวมทั้งทีม',
    }, theme);
    // Add Headcount per shift check below
    const ws = roster.ws;
    styleSectionBar(ws, 13, 1, 10, 'สรุปกำลังคนแต่ละกะรายวัน (Daily Headcount Check)', theme.secondary);
    [['กะเช้า (M)', 'M'], ['กะบ่าย (A)', 'A'], ['กะดึก (N)', 'N'], ['หยุด (OFF)', 'OFF']].forEach(([lbl, code], i) => {
      const r = ws.getRow(14 + i);
      ws.mergeCells(14 + i, 1, 14 + i, 3);
      r.getCell(1).value = lbl;
      ['D', 'E', 'F', 'G', 'H', 'I', 'J'].forEach((col, ci) => {
        r.getCell(4 + ci).value = fx(`COUNTIF(${col}5:${col}10,"${code}")`);
      });
      styleDataRow(r, 10, i % 2 === 1, theme, { alignments: ['left', 'left', 'left', 'center', 'center', 'center', 'center', 'center', 'center', 'center'], formulaCols: [4, 5, 6, 7, 8, 9, 10] });
    });
    addGuideSheet(wb, {
      title: 'Employee Shift Roster Schedule',
      category: 'พนักงาน',
      description: 'ตารางจัดกะเช้า-บ่าย-ดึก ตรวจสอบวันหยุดและนับจำนวนคนต่อกะรายวันอัตโนมัติด้วย COUNTIF',
      sheetOverview: [['ตารางกะรายสัปดาห์', 'กรอกรหัส M/A/N/OFF ระบบนับกำลังคนแต่ละวันทันที']],
      formulasUsed: [['=COUNTIF(D5:D10,"M")', 'นับจำนวนพนักงานกะเช้าในแต่ละวัน']],
    }, theme);
    return { filename: 'Employee_Shift_Roster.xlsx', mimeType: XLSX_MIME, buffer: await finalizeWorkbook(wb) };
  }

  if (id === 'emp-4') {
    const theme = THEMES.employee;
    const wb = createBaseWorkbook('ทะเบียนประวัติพนักงาน', 'Employee Directory');
    const dir = buildStructuredSheet(wb, {
      sheetName: 'ฐานข้อมูลพนักงาน',
      bannerTitle: 'ทะเบียนประวัติพนักงานและข้อมูลติดต่อฉุกเฉิน (Employee Directory)',
      bannerSubtitle: 'คำนวณอายุงานอัตโนมัติเป็นปี พร้อมข้อมูลผู้ติดต่อฉุกเฉินและสิทธิ์ประกันสังคม',
      columns: [
        { header: 'รหัส', width: 10, align: 'center' },
        { header: 'ชื่อ-นามสกุล', width: 22, isInput: true },
        { header: 'ชื่อเล่น', width: 10, align: 'center', isInput: true },
        { header: 'แผนก', width: 15, align: 'center', isInput: true },
        { header: 'ตำแหน่ง', width: 19, isInput: true },
        { header: 'วันเริ่มงาน', width: 13, align: 'center', numFmt: 'yyyy-mm-dd', isInput: true },
        { header: 'อายุงาน (ปี)', width: 12, align: 'center', numFmt: '0.0', isFormula: true, totalFormula: (c, f, l) => fx(`AVERAGE(${c}${f}:${c}${l})`) },
        { header: 'เบอร์โทรศัพท์', width: 15, align: 'center', isInput: true },
        { header: 'อีเมลองค์กร', width: 24, isInput: true },
        { header: 'ผู้ติดต่อฉุกเฉิน & เบอร์', width: 24, isInput: true },
        { header: 'สถานะ', width: 12, align: 'center', isInput: true },
      ],
      rows: [
        ['EMP-001', 'นายสมชาย ใจดี', 'ชาย', 'ฝ่ายขาย', 'Sales Manager', new Date('2021-03-01'), fx('ROUND((TODAY()-F5)/365.25,1)'), '081-234-5678', 'somchai@company.co.th', 'นางสมหญิง (081-999-1111)', 'ทำงานอยู่'],
        ['EMP-002', 'น.ส.วิจิตรา สุขสันต์', 'วิ', 'HR', 'HR Specialist', new Date('2022-07-15'), fx('ROUND((TODAY()-F6)/365.25,1)'), '082-345-6789', 'wijitra@company.co.th', 'นายประเสริฐ (082-888-2222)', 'ทำงานอยู่'],
        ['EMP-003', 'นายธนาพงศ์ รุ่งเรือง', 'พงศ์', 'IT', 'Senior Developer', new Date('2020-11-01'), fx('ROUND((TODAY()-F7)/365.25,1)'), '083-456-7890', 'thanapong@company.co.th', 'นางมาลี (083-777-3333)', 'ทำงานอยู่'],
        ['EMP-004', 'น.ส.พิมพ์ชนก แก้วใส', 'พิมพ์', 'บัญชี', 'Senior Accountant', new Date('2023-02-01'), fx('ROUND((TODAY()-F8)/365.25,1)'), '084-567-8901', 'pimchanok@company.co.th', 'นายอำนาจ (084-666-4444)', 'ทำงานอยู่'],
        ['EMP-005', 'นายอนุสรณ์ วัฒนา', 'สรณ์', 'ผลิต', 'Supervisor', new Date('2019-06-10'), fx('ROUND((TODAY()-F9)/365.25,1)'), '085-678-9012', 'anusorn@company.co.th', 'นางนวลจันทร์ (085-555-5555)', 'ทำงานอยู่'],
        ['EMP-006', 'น.ส.กานดา พัฒนา', 'ดา', 'บัญชี', 'Accountant', new Date('2026-01-05'), fx('ROUND((TODAY()-F10)/365.25,1)'), '086-789-0123', 'kanda@company.co.th', 'นายสุรชัย (086-444-6666)', 'ทดลองงาน'],
      ],
      totalLabel: 'อายุงานเฉลี่ย',
    }, theme);
    const qD = `'${dir.ws.name}'`;
    buildDashboardSheet(wb, {
      title: 'DASHBOARD สรุปกำลังคนตามแผนก (Headcount Summary)',
      subtitle: 'อัปเดตอัตโนมัติจากชีต ฐานข้อมูลพนักงาน',
      cards: [
        { label: 'พนักงานทั้งหมด', value: fx(`COUNTA(${qD}!A5:A10)`), numFmt: '#,##0" คน"', sub: 'Total Headcount' },
        { label: 'พนักงานประจำ', value: fx(`COUNTIF(${qD}!K5:K10,"ทำงานอยู่")`), numFmt: '#,##0" คน"', sub: 'Active', accent: 'FF059669' },
        { label: 'ทดลองงาน', value: fx(`COUNTIF(${qD}!K5:K10,"ทดลองงาน")`), numFmt: '#,##0" คน"', sub: 'Probation', accent: 'FFB45309' },
        { label: 'อายุงานเฉลี่ย', value: fx(`AVERAGE(${qD}!G5:G10)`), numFmt: '0.0" ปี"', sub: 'Average Tenure', accent: 'FF0284C7' },
      ],
      summarySectionTitle: 'จำนวนพนักงานแยกตามแผนก',
      summaryHeaders: ['แผนก', 'จำนวน (คน)', 'สัดส่วน (%)', 'อายุงานเฉลี่ย (ปี)'],
      summaryRows: ['ฝ่ายขาย', 'HR', 'IT', 'บัญชี', 'ผลิต'].map((d, i) => [
        d,
        fx(`COUNTIF(${qD}!$D$5:$D$10,A${10 + i})`),
        fx(`IFERROR(B${10 + i}/SUM($B$10:$B$14),0)`),
        fx(`IFERROR(AVERAGEIF(${qD}!$D$5:$D$10,A${10 + i},${qD}!$G$5:$G$10),0)`),
      ]),
      summaryAligns: ['left', 'center', 'right', 'center'],
      summaryNumFmts: [undefined, '#,##0', '0.0%', '0.0'],
      summaryTotalRow: ['รวมทั้งหมด', fx('SUM(B10:B14)'), fx('SUM(C10:C14)'), fx(`AVERAGE(${qD}!G5:G10)`)],
    }, theme);
    wb.worksheets[1].orderNo = 0;
    addGuideSheet(wb, {
      title: 'Employee Directory & Profile Database',
      category: 'พนักงาน',
      description: 'ทะเบียนประวัติพนักงานพร้อมสูตรคำนวณอายุงานอัตโนมัติและสรุปกำลังคนตามแผนก',
      sheetOverview: [['Dashboard สรุปผล', 'สรุปจำนวนพนักงานและอายุงานเฉลี่ย'], ['ฐานข้อมูลพนักงาน', 'ข้อมูลติดต่อ วันเริ่มงาน และผู้ติดต่อฉุกเฉิน']],
      formulasUsed: [['=ROUND((TODAY()-F)/365.25,1)', 'คำนวณอายุงานปัจจุบันเป็นปีอัตโนมัติ']],
    }, theme);
    return { filename: 'Employee_Directory_Database.xlsx', mimeType: XLSX_MIME, buffer: await finalizeWorkbook(wb) };
  }

  if (id === 'emp-5') {
    const theme = THEMES.employee;
    const wb = createBaseWorkbook('ระบบเบิกเงินสดย่อย Petty Cash', 'Petty Cash');
    const pc = buildStructuredSheet(wb, {
      sheetName: 'สมุดคุมเงินสดย่อย',
      bannerTitle: 'สมุดคุมเงินสดย่อยและใบสำคัญจ่าย (Petty Cash Voucher System)',
      bannerSubtitle: 'วงเงินสดย่อยตั้งต้น (Imprest Fund): 20,000.00 บาท — คำนวณยอดคงเหลือสะสมและยอดขอเบิกชดเชยอัตโนมัติ',
      metaPairs: [['วงเงินตั้งต้น (บาท):', 20000], ['ผู้รักษาเงินสดย่อย:', 'น.ส.สุภาพร แสงดาว'], ['งวดเดือน:', 'ธันวาคม 2569'], ['จุดเบิกชดเชย:', 'ต่ำกว่า 5,000 บาท']],
      columns: [
        { header: 'เลขที่ PCV', width: 12, align: 'center' },
        { header: 'วันที่', width: 12, align: 'center', isInput: true },
        { header: 'ผู้ขอเบิก', width: 18, isInput: true },
        { header: 'หมวดค่าใช้จ่าย', width: 16, align: 'center', isInput: true },
        { header: 'รายละเอียดรายการ', width: 28, isInput: true },
        { header: 'รับเข้า / ชดเชย', width: 14, align: 'right', numFmt: '#,##0.00', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'จ่ายออก (บาท)', width: 14, align: 'right', numFmt: '#,##0.00', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'คงเหลือสะสม', width: 15, align: 'right', numFmt: '#,##0.00', isFormula: true },
        { header: 'ใบเสร็จ', width: 11, align: 'center', isInput: true },
      ],
      rows: [
        ['OPEN', '2026-12-01', 'ฝ่ายการเงิน', 'ยอดยกมา', 'ตั้งวงเงินสดย่อยประจำเดือน (Imprest)', 20000, 0, fx('F8-G8'), 'มี'],
        ['PCV-001', '2026-12-02', 'นายสมชาย ใจดี', 'ค่าเดินทาง', 'ค่าทางด่วนและที่จอดรถพบลูกค้า', 0, 480, fx('H8+F9-G9'), 'มี'],
        ['PCV-002', '2026-12-04', 'น.ส.วิจิตรา', 'วัสดุสำนักงาน', 'กระดาษ A4 5 รีม และปากกาไวท์บอร์ด', 0, 725, fx('H9+F10-G10'), 'มี'],
        ['PCV-003', '2026-12-06', 'Admin', 'ค่ารับรอง', 'น้ำดื่ม กาแฟ และของว่างประชุมลูกค้า', 0, 650, fx('H10+F11-G11'), 'มี'],
        ['PCV-004', '2026-12-09', 'ฝ่ายจัดส่ง', 'ค่าขนส่ง', 'ส่งเอกสารด่วนไปรษณีย์ EMS / Flash', 0, 340, fx('H11+F12-G12'), 'มี'],
        ['PCV-005', '2026-12-12', 'ช่างอาคาร', 'ค่าซ่อมบำรุง', 'หลอดไฟ LED และอุปกรณ์ซ่อมก๊อกน้ำ', 0, 1290, fx('H12+F13-G13'), 'มี'],
        ['PCV-006', '2026-12-15', 'นายธนาพงศ์', 'วัสดุสำนักงาน', 'สาย HDMI และถ่านเมาส์', 0, 560, fx('H13+F14-G14'), 'มี'],
      ],
      totalLabel: 'รวมรับ-จ่าย',
      signatures: [{ role: 'ผู้จัดทำ / รักษาเงินสดย่อย', line: '...................................' }, { role: 'ผู้ตรวจสอบ (บัญชี)', line: '...................................' }, { role: 'ผู้อนุมัติเบิกชดเชย', line: '...................................' }],
    }, theme);
    pc.ws.getRow(pc.totalRow).getCell(8).value = fx(`F${pc.totalRow}-G${pc.totalRow}`);
    const qPc = `'${pc.ws.name}'`;
    const fPc = pc.firstDataRow;
    const lPc = pc.lastDataRow;
    buildDashboardSheet(wb, {
      title: 'DASHBOARD สรุปสถานะเงินสดย่อย (Petty Cash Summary)',
      subtitle: 'ตรวจสอบยอดคงเหลือและจำนวนเงินที่ต้องขอเบิกชดเชย (Replenishment)',
      cards: [
        { label: 'วงเงินตั้งต้น', value: 20000, numFmt: '#,##0.00" ฿"', sub: 'Imprest Fund' },
        { label: 'จ่ายออกรวม', value: fx(`SUM(${qPc}!G${fPc}:G${lPc})`), numFmt: '#,##0.00" ฿"', sub: 'ยอดขอเบิกชดเชย', accent: 'FFBE123C' },
        { label: 'เงินสดคงเหลือในมือ', value: fx(`SUM(${qPc}!F${fPc}:F${lPc})-SUM(${qPc}!G${fPc}:G${lPc})`), numFmt: '#,##0.00" ฿"', sub: 'Cash on Hand', accent: 'FF059669' },
        { label: 'สถานะวงเงิน', value: fx('IF(E5<5000,"ควรเบิกชดเชย","ปกติ")'), sub: 'เกณฑ์เตือน 5,000 ฿', accent: 'FFB45309' },
      ],
      summarySectionTitle: 'สรุปค่าใช้จ่ายตามหมวดหมู่',
      summaryHeaders: ['หมวดค่าใช้จ่าย', 'จำนวนบิล', 'ยอดรวม (บาท)', 'สัดส่วน (%)'],
      summaryRows: ['ค่าเดินทาง', 'วัสดุสำนักงาน', 'ค่ารับรอง', 'ค่าขนส่ง', 'ค่าซ่อมบำรุง'].map((cat, i) => [
        cat,
        fx(`COUNTIF(${qPc}!$D$${fPc}:$D$${lPc},A${10 + i})`),
        fx(`SUMIF(${qPc}!$D$${fPc}:$D$${lPc},A${10 + i},${qPc}!$G$${fPc}:$G$${lPc})`),
        fx(`IFERROR(C${10 + i}/SUM($C$10:$C$14),0)`),
      ]),
      summaryAligns: ['left', 'center', 'right', 'right'],
      summaryNumFmts: [undefined, '0', '#,##0.00', '0.0%'],
      summaryTotalRow: ['รวมขอเบิกชดเชย', fx('SUM(B10:B14)'), fx('SUM(C10:C14)'), fx('SUM(D10:D14)')],
    }, theme);
    wb.worksheets[1].orderNo = 0;
    addGuideSheet(wb, {
      title: 'Petty Cash Voucher System',
      category: 'พนักงาน',
      description: 'บันทึกการเบิกจ่ายเงินสดย่อยแบบ Running Balance พร้อมสรุปยอดขอเบิกชดเชยรายหมวด',
      sheetOverview: [['Dashboard สรุปผล', 'สรุปเงินสดคงเหลือและยอดเบิกชดเชย'], ['สมุดคุมเงินสดย่อย', 'บันทึกรายการรับ-จ่ายรายวัน']],
      formulasUsed: [['=Hก่อนหน้า+รับ-จ่าย', 'คำนวณยอดเงินสดคงเหลือสะสมทุกบรรทัด'], ['=SUMIF', 'สรุปค่าใช้จ่ายตามหมวดหมู่']],
    }, theme);
    return { filename: 'Petty_Cash_Voucher_System.xlsx', mimeType: XLSX_MIME, buffer: await finalizeWorkbook(wb) };
  }

  return null;
}
