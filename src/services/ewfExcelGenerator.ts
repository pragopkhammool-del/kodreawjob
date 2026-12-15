import ExcelJS from 'exceljs';
import {
  buildHrLookupWorkshopWorkbook,
  buildPnd1kAutoVlookupWorkbook,
  buildPnd1kSumifsCleanerWorkbook,
} from './pndArticleExcelGenerator.ts';

export interface GeneratedArticleFile {
  slug: string;
  filename: string;
  buffer: Buffer;
}

const FONT_NAME = 'Tahoma';
const BRAND_ORANGE = 'FFEA580C';
const BRAND_DARK = 'FF1E1B18';
const BRAND_CREAM = 'FFFFF7ED';
const INPUT_BG = 'FFFFFBEB';
const RESULT_BG = 'FFECFDF5';
const RESULT_TEXT = 'FF047857';
const WARN_BG = 'FFFEF2F2';
const WARN_TEXT = 'FFB91C1C';
const SUBHEADER_BG = 'FFF5F5F4';
const BORDER_COLOR = 'FFD6D3D1';

const THIN_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: 'thin', color: { argb: BORDER_COLOR } },
  left: { style: 'thin', color: { argb: BORDER_COLOR } },
  bottom: { style: 'thin', color: { argb: BORDER_COLOR } },
  right: { style: 'thin', color: { argb: BORDER_COLOR } },
};

const DOUBLE_BOTTOM_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: 'thin', color: { argb: BRAND_DARK } },
  left: { style: 'thin', color: { argb: BORDER_COLOR } },
  bottom: { style: 'double', color: { argb: BRAND_DARK } },
  right: { style: 'thin', color: { argb: BORDER_COLOR } },
};

function setupSheetPrint(ws: ExcelJS.Worksheet, landscape = true) {
  ws.views = [{ showGridLines: true }];
  ws.pageSetup = {
    paperSize: 9, // A4
    orientation: landscape ? 'landscape' : 'portrait',
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 0,
    margins: { left: 0.35, right: 0.35, top: 0.4, bottom: 0.4, header: 0.2, footer: 0.2 },
  };
}

function addBanner(
  ws: ExcelJS.Worksheet,
  lastCol: string,
  title: string,
  subtitle: string
) {
  ws.mergeCells(`A1:${lastCol}1`);
  const c1 = ws.getCell('A1');
  c1.value = title;
  c1.font = { name: FONT_NAME, size: 15, bold: true, color: { argb: 'FFFFFFFF' } };
  c1.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: BRAND_DARK } };
  c1.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  ws.getRow(1).height = 34;

  ws.mergeCells(`A2:${lastCol}2`);
  const c2 = ws.getCell('A2');
  c2.value = subtitle;
  c2.font = { name: FONT_NAME, size: 9.5, italic: true, color: { argb: 'FF44403C' } };
  c2.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: BRAND_CREAM } };
  c2.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  c2.border = { bottom: { style: 'medium', color: { argb: BRAND_ORANGE } } };
  ws.getRow(2).height = 22;
}

function styleHeaderRow(row: ExcelJS.Row, colCount: number, bg = BRAND_ORANGE) {
  row.height = 28;
  for (let i = 1; i <= colCount; i++) {
    const cell = row.getCell(i);
    cell.font = { name: FONT_NAME, size: 9.5, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    cell.border = THIN_BORDER;
  }
}

function setCellBase(
  cell: ExcelJS.Cell,
  opts?: {
    bold?: boolean;
    size?: number;
    align?: 'left' | 'center' | 'right';
    bg?: string;
    color?: string;
    numFmt?: string;
    border?: Partial<ExcelJS.Borders>;
    wrap?: boolean;
  }
) {
  cell.font = {
    name: FONT_NAME,
    size: opts?.size ?? 9.5,
    bold: opts?.bold ?? false,
    color: { argb: opts?.color ?? BRAND_DARK },
  };
  if (opts?.bg) {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: opts.bg } };
  }
  cell.alignment = {
    vertical: 'middle',
    horizontal: opts?.align ?? 'left',
    wrapText: opts?.wrap ?? true,
  };
  if (opts?.numFmt) {
    cell.numFmt = opts.numFmt;
  }
  cell.border = opts?.border ?? THIN_BORDER;
}

function buildWorkbookMeta(title: string): ExcelJS.Workbook {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'กดแล้วจบ (HR & Payroll Toolkit)';
  wb.created = new Date();
  wb.modified = new Date();
  wb.title = title;
  wb.calcProperties.fullCalcOnLoad = true;
  return wb;
}

/**
 * 1. ตารางคำนวณและเตรียมข้อมูลนำส่งเงินกองทุนสงเคราะห์ลูกจ้าง (สกล.3 / สกล.4) รายเดือน ปี 2570
 */
async function buildSkl3MonthlyWorkbook(): Promise<Buffer> {
  const wb = buildWorkbookMeta('ตารางคำนวณนำส่งกองทุนสงเคราะห์ลูกจ้าง สกล.3 ปี 2570');

  // --- Sheet 1: ตั้งค่า & สรุปยอดนำส่ง ---
  const wsSum = wb.addWorksheet('1_สรุปยอดนำส่ง');
  setupSheetPrint(wsSum, false);
  wsSum.columns = [
    { width: 6 },
    { width: 34 },
    { width: 24 },
    { width: 18 },
    { width: 30 },
  ];

  addBanner(
    wsSum,
    'E',
    'ใบสรุปการนำส่งเงินกองทุนสงเคราะห์ลูกจ้าง (สกล.3 / EwFund) ประจำเดือน',
    'เริ่มบังคับใช้ 1 มกราคม 2570 · อัตราเริ่มต้น 0.25% + 0.25% · กำหนดนำส่งภายในวันที่ 15 ของเดือนถัดไป · ช่องสีเหลืองอ่อนแก้ไขได้'
  );

  wsSum.getRow(3).height = 10;

  wsSum.mergeCells('A4:E4');
  setCellBase(wsSum.getCell('A4'), {
    bold: true,
    size: 10.5,
    bg: SUBHEADER_BG,
    align: 'left',
  });
  wsSum.getCell('A4').value = 'ส่วนที่ 1: ข้อมูลนายจ้างและการตั้งค่างวดนำส่ง (แก้ไขในช่องสีเหลืองอ่อน)';
  wsSum.getRow(4).height = 24;

  const settingsRows: Array<[string, string | number, string, string]> = [
    ['ชื่อสถานประกอบการ / บริษัท', 'บริษัท ตัวอย่าง จำกัด (สำนักงานใหญ่)', 'text', 'ตรงตามหนังสือรับรองบริษัท'],
    ['เลขทะเบียนนิติบุคคล (13 หลัก)', '0105560012345', 'text', 'ใช้ผูกบัญชี EwFund e-Service'],
    ['เลขบัญชีนายจ้าง / สาขา', '000000 (สำนักงานใหญ่)', 'text', 'แยกสาขาหากยื่นแยกพื้นที่'],
    ['งวดค่าจ้างประจำเดือน / ปี พ.ศ.', 'มกราคม 2570', 'text', 'งวดแรกที่เริ่มหักตามกฎหมาย'],
    ['กำหนดชำระวันสุดท้าย', '15 กุมภาพันธ์ 2570', 'text', 'ภายในวันที่ 15 ของเดือนถัดไป'],
    ['อัตราเงินสะสมฝั่งลูกจ้าง (%)', 0.0025, 'pct', '1 ม.ค. 70 = 0.25% | 1 ต.ค. 74 = 0.50%'],
    ['อัตราเงินสมทบฝั่งนายจ้าง (%)', 0.0025, 'pct', '1 ม.ค. 70 = 0.25% | 1 ต.ค. 74 = 0.50%'],
  ];

  settingsRows.forEach((item, idx) => {
    const r = 5 + idx;
    wsSum.getRow(r).height = 22;
    wsSum.getCell(`A${r}`).value = idx + 1;
    setCellBase(wsSum.getCell(`A${r}`), { align: 'center' });
    wsSum.getCell(`B${r}`).value = item[0];
    setCellBase(wsSum.getCell(`B${r}`), { bold: true });
    wsSum.mergeCells(`C${r}:D${r}`);
    const valCell = wsSum.getCell(`C${r}`);
    valCell.value = item[1];
    setCellBase(valCell, {
      bg: INPUT_BG,
      align: item[2] === 'pct' ? 'right' : 'left',
      bold: item[2] === 'pct',
      numFmt: item[2] === 'pct' ? '0.00%' : '@',
    });
    wsSum.getCell(`D${r}`).border = THIN_BORDER;
    wsSum.getCell(`E${r}`).value = item[3];
    setCellBase(wsSum.getCell(`E${r}`), { size: 8.5, color: 'FF57534E' });
  });

  wsSum.getRow(12).height = 12;

  wsSum.mergeCells('A13:E13');
  setCellBase(wsSum.getCell('A13'), {
    bold: true,
    size: 10.5,
    bg: SUBHEADER_BG,
  });
  wsSum.getCell('A13').value = 'ส่วนที่ 2: สรุปยอดนำส่งอัตโนมัติ (ดึงจากชีต 2_คำนวณรายบุคคล_สกล3)';
  wsSum.getRow(13).height = 24;

  const sumHeaders = wsSum.getRow(14);
  sumHeaders.values = ['#', 'รายการสรุป', 'จำนวน / ยอดเงิน', 'หน่วย', 'หมายเหตุทางบัญชี / EwFund'];
  styleHeaderRow(sumHeaders, 5, BRAND_DARK);

  const summaryFormulaRows: Array<[string, ExcelJS.CellFormulaValue, string, string, string, boolean]> = [
    [
      'จำนวนพนักงานทั้งหมดในตาราง',
      { formula: "COUNTA('2_คำนวณรายบุคคล_สกล3'!C5:C54)" },
      '#,##0',
      'คน',
      'นับเฉพาะแถวที่มีชื่อ-สกุล',
      false,
    ],
    [
      'จำนวนผู้มีสิทธิต้องนำส่งกองทุนฯ',
      { formula: `COUNTIF('2_คำนวณรายบุคคล_สกล3'!E5:E54,"ต้องนำส่ง")` },
      '#,##0',
      'คน',
      'ลูกจ้างที่ไม่ได้เป็นสมาชิก PVD',
      false,
    ],
    [
      'จำนวนผู้ได้รับยกเว้น (อยู่ PVD แล้ว)',
      { formula: `COUNTIF('2_คำนวณรายบุคคล_สกล3'!E5:E54,"ยกเว้น-PVD")` },
      '#,##0',
      'คน',
      'ไม่ต้องหัก 0.25% ซ้ำซ้อน',
      false,
    ],
    [
      'รวมฐานค่าจ้างที่นำมาคำนวณทั้งสิ้น',
      { formula: "SUM('2_คำนวณรายบุคคล_สกล3'!J5:J54)" },
      '#,##0.00',
      'บาท',
      'ค่าจ้างตาม ม.5 พ.ร.บ. คุ้มครองแรงงาน',
      false,
    ],
    [
      'รวมเงินสะสม (หักจากลูกจ้าง 0.25%)',
      { formula: "SUM('2_คำนวณรายบุคคล_สกล3'!K5:K54)" },
      '#,##0.00',
      'บาท',
      'Cr. เงินกองทุนสงเคราะห์ค้างจ่าย (ฝั่งลูกจ้าง)',
      false,
    ],
    [
      'รวมเงินสมทบ (นายจ้างจ่าย 0.25%)',
      { formula: "SUM('2_คำนวณรายบุคคล_สกล3'!L5:L54)" },
      '#,##0.00',
      'บาท',
      'Dr. ค่าใช้จ่ายสวัสดิการ/เงินสมทบกองทุนฯ',
      false,
    ],
    [
      'ยอดรวมที่ต้องโอน/ชำระเข้ากองทุนฯ สุทธิ',
      { formula: "SUM('2_คำนวณรายบุคคล_สกล3'!M5:M54)" },
      '#,##0.00',
      'บาท',
      'ตรงกับยอดบนใบ Pay-in Slip / QR Code',
      true,
    ],
  ];

  summaryFormulaRows.forEach((row, idx) => {
    const r = 15 + idx;
    wsSum.getRow(r).height = row[5] ? 28 : 23;
    wsSum.getCell(`A${r}`).value = idx + 1;
    setCellBase(wsSum.getCell(`A${r}`), { align: 'center', bg: row[5] ? RESULT_BG : undefined, bold: row[5] });
    wsSum.getCell(`B${r}`).value = row[0];
    setCellBase(wsSum.getCell(`B${r}`), { bold: true, bg: row[5] ? RESULT_BG : undefined, color: row[5] ? RESULT_TEXT : BRAND_DARK });
    wsSum.getCell(`C${r}`).value = row[1];
    setCellBase(wsSum.getCell(`C${r}`), {
      align: 'right',
      bold: true,
      numFmt: row[2],
      bg: row[5] ? RESULT_BG : 'FFFFFFFF',
      color: row[5] ? RESULT_TEXT : BRAND_DARK,
      border: row[5] ? DOUBLE_BOTTOM_BORDER : THIN_BORDER,
    });
    wsSum.getCell(`D${r}`).value = row[3];
    setCellBase(wsSum.getCell(`D${r}`), { align: 'center', bg: row[5] ? RESULT_BG : undefined });
    wsSum.getCell(`E${r}`).value = row[4];
    setCellBase(wsSum.getCell(`E${r}`), { size: 8.5, color: 'FF57534E', bg: row[5] ? RESULT_BG : undefined });
  });

  wsSum.getRow(23).height = 10;
  wsSum.mergeCells('A24:E26');
  const noteCell = wsSum.getCell('A24');
  noteCell.value =
    'หมายเหตุสำคัญในการนำส่งและจ่ายเงิน:\n' +
    '1. เข้าสู่ระบบ EwFund e-Service ที่เว็บไซต์ www.labour.go.th (กรมสวัสดิการและคุ้มครองแรงงาน) เพื่ออัปโหลดรายชื่อและกดยืนยันแบบ\n' +
    '2. สามารถเลือกสแกน QR Code จ่ายออนไลน์ หรือพิมพ์ใบ Pay-in Slip (Bill Payment) จากระบบไปชำระเงินสดที่เคาน์เตอร์ธนาคารที่ร่วมโครงการได้\n' +
    '3. หลังชำระแล้ว อย่าลืมดาวน์โหลดใบเสร็จรับเงินอิเล็กทรอนิกส์ (e-Receipt) แนบคู่กับไฟล์สรุปนี้เพื่อส่งฝ่ายบัญชี · หากล่าช้ามีเงินเพิ่ม 5% ต่อเดือน';
  setCellBase(noteCell, { bg: BRAND_CREAM, size: 9, color: 'FF44403C' });

  // --- Sheet 2: ตารางคำนวณรายบุคคล สกล.3 ---
  const wsEmp = wb.addWorksheet('2_คำนวณรายบุคคล_สกล3');
  setupSheetPrint(wsEmp, true);
  wsEmp.columns = [
    { width: 6 },
    { width: 17 },
    { width: 22 },
    { width: 14 },
    { width: 14 },
    { width: 13 },
    { width: 12 },
    { width: 12 },
    { width: 12 },
    { width: 14 },
    { width: 13 },
    { width: 13 },
    { width: 14 },
  ];

  addBanner(
    wsEmp,
    'M',
    'ตารางคำนวณเงินสะสมและเงินสมทบกองทุนสงเคราะห์ลูกจ้างรายบุคคล (เตรียมยื่น สกล.3)',
    'สูตรคำนวณดึงอัตราจากชีต 1_สรุปยอดนำส่ง อัตโนมัติ (ช่อง C10 = ลูกจ้าง, C11 = นายจ้าง) · กองทุนฯ ไม่มีเพดานค่าจ้าง 15,000 บาทเหมือนประกันสังคม'
  );
  wsEmp.getRow(3).height = 8;

  const hEmp = wsEmp.getRow(4);
  hEmp.values = [
    'ลำดับ',
    'เลขบัตรประชาชน (13 หลัก)',
    'ชื่อ - นามสกุล',
    'แผนก / สถานะ',
    'สถานะกองทุนฯ',
    'เงินเดือนประจำ',
    'ค่าตำแหน่ง (คงที่)',
    'ค่าครองชีพ (คงที่)',
    'OT / โบนัส (ไม่นับ)',
    'ฐานค่าจ้างคำนวณ',
    'เงินสะสมลูกจ้าง',
    'เงินสมทบนายจ้าง',
    'รวมนำส่ง (บาท)',
  ];
  styleHeaderRow(hEmp, 13, BRAND_ORANGE);

  const sampleEmployees: Array<[string, string, string, string, number, number, number, number]> = [
    ['1100400123451', 'นายสมชาย ใจดี', 'บัญชี/การเงิน', 'ต้องนำส่ง', 28000, 2000, 1000, 1500],
    ['1100700234562', 'นางสาวสมหญิง รักงาน', 'บุคคล (HR)', 'ต้องนำส่ง', 24000, 0, 1000, 0],
    ['1101400345673', 'นายกิตติพงษ์ แสงทอง', 'ฝ่ายขาย', 'ต้องนำส่ง', 18000, 0, 1000, 3500],
    ['1200100456784', 'นางสาวพิมพ์ชนก สุขสันต์', 'การตลาด', 'ยกเว้น-PVD', 35000, 3000, 1000, 0],
    ['1309900567895', 'นายธนกฤต มั่นคง', 'IT / ระบบ', 'ต้องนำส่ง', 42000, 3000, 0, 2000],
    ['1400200678906', 'นางสาวนภัสสร แก้วใส', 'ทดลองงาน', 'ต้องนำส่ง', 17500, 0, 500, 800],
    ['1500900789017', 'นายอนุชา เจริญสุข', 'คลังสินค้า', 'ต้องนำส่ง', 14500, 0, 1000, 2400],
    ['1600300890128', 'นางสาวสุภาพร ดวงดี', 'ธุรการ', 'ต้องนำส่ง', 16000, 0, 1000, 600],
    ['1700800901239', 'นายณัฐพล พงษ์ไพศาล', 'ผู้จัดการ', 'ยกเว้น-PVD', 65000, 5000, 0, 0],
    ['1800501012340', 'นางสาวชลธิชา บุญมี', 'บริการลูกค้า', 'ต้องนำส่ง', 19000, 1000, 1000, 1200],
    ['1900101123451', 'นายปรีชา วิริยะ', 'จัดส่ง (รายวัน)', 'ต้องนำส่ง', 11700, 0, 0, 1800],
    ['1102201234562', 'นางสาววิภาดา ศรีสุข', 'ทดลองงาน', 'ต้องนำส่ง', 21000, 0, 1000, 0],
  ];

  sampleEmployees.forEach((emp, i) => {
    const r = 5 + i;
    wsEmp.getRow(r).height = 22;
    wsEmp.getCell(`A${r}`).value = i + 1;
    setCellBase(wsEmp.getCell(`A${r}`), { align: 'center' });
    wsEmp.getCell(`B${r}`).value = emp[0];
    setCellBase(wsEmp.getCell(`B${r}`), { align: 'center', numFmt: '@', bg: INPUT_BG });
    wsEmp.getCell(`C${r}`).value = emp[1];
    setCellBase(wsEmp.getCell(`C${r}`), { bg: INPUT_BG });
    wsEmp.getCell(`D${r}`).value = emp[2];
    setCellBase(wsEmp.getCell(`D${r}`), { align: 'center', bg: INPUT_BG });
    wsEmp.getCell(`E${r}`).value = emp[3];
    setCellBase(wsEmp.getCell(`E${r}`), {
      align: 'center',
      bg: emp[3] === 'ต้องนำส่ง' ? INPUT_BG : SUBHEADER_BG,
      bold: true,
      color: emp[3] === 'ต้องนำส่ง' ? 'FF9A3412' : 'FF57534E',
    });
    wsEmp.getCell(`F${r}`).value = emp[4];
    setCellBase(wsEmp.getCell(`F${r}`), { align: 'right', numFmt: '#,##0.00', bg: INPUT_BG });
    wsEmp.getCell(`G${r}`).value = emp[5];
    setCellBase(wsEmp.getCell(`G${r}`), { align: 'right', numFmt: '#,##0.00', bg: INPUT_BG });
    wsEmp.getCell(`H${r}`).value = emp[6];
    setCellBase(wsEmp.getCell(`H${r}`), { align: 'right', numFmt: '#,##0.00', bg: INPUT_BG });
    wsEmp.getCell(`I${r}`).value = emp[7];
    setCellBase(wsEmp.getCell(`I${r}`), { align: 'right', numFmt: '#,##0.00', bg: 'FFF5F5F4', color: 'FF78716C' });

    wsEmp.getCell(`J${r}`).value = { formula: `IF(E${r}="ต้องนำส่ง",SUM(F${r}:H${r}),0)` };
    setCellBase(wsEmp.getCell(`J${r}`), { align: 'right', numFmt: '#,##0.00', bold: true });

    wsEmp.getCell(`K${r}`).value = { formula: `ROUND(J${r}*'1_สรุปยอดนำส่ง'!$C$10,2)` };
    setCellBase(wsEmp.getCell(`K${r}`), { align: 'right', numFmt: '#,##0.00', bg: BRAND_CREAM });

    wsEmp.getCell(`L${r}`).value = { formula: `ROUND(J${r}*'1_สรุปยอดนำส่ง'!$C$11,2)` };
    setCellBase(wsEmp.getCell(`L${r}`), { align: 'right', numFmt: '#,##0.00', bg: BRAND_CREAM });

    wsEmp.getCell(`M${r}`).value = { formula: `K${r}+L${r}` };
    setCellBase(wsEmp.getCell(`M${r}`), { align: 'right', numFmt: '#,##0.00', bold: true, bg: RESULT_BG, color: RESULT_TEXT });
  });

  // Add blank ready-to-fill rows 17..24 so HR can immediately type more employees
  for (let r = 17; r <= 24; r++) {
    wsEmp.getRow(r).height = 20;
    wsEmp.getCell(`A${r}`).value = r - 4;
    setCellBase(wsEmp.getCell(`A${r}`), { align: 'center', color: 'FFA8A29E' });
    ['B', 'C', 'D', 'E'].forEach((col) => {
      setCellBase(wsEmp.getCell(`${col}${r}`), { bg: INPUT_BG, align: col === 'C' ? 'left' : 'center' });
    });
    ['F', 'G', 'H'].forEach((col) => {
      setCellBase(wsEmp.getCell(`${col}${r}`), { bg: INPUT_BG, align: 'right', numFmt: '#,##0.00' });
    });
    setCellBase(wsEmp.getCell(`I${r}`), { bg: SUBHEADER_BG, align: 'right', numFmt: '#,##0.00' });
    wsEmp.getCell(`J${r}`).value = { formula: `IF(E${r}="ต้องนำส่ง",SUM(F${r}:H${r}),0)` };
    setCellBase(wsEmp.getCell(`J${r}`), { align: 'right', numFmt: '#,##0.00' });
    wsEmp.getCell(`K${r}`).value = { formula: `ROUND(J${r}*'1_สรุปยอดนำส่ง'!$C$10,2)` };
    setCellBase(wsEmp.getCell(`K${r}`), { align: 'right', numFmt: '#,##0.00' });
    wsEmp.getCell(`L${r}`).value = { formula: `ROUND(J${r}*'1_สรุปยอดนำส่ง'!$C$11,2)` };
    setCellBase(wsEmp.getCell(`L${r}`), { align: 'right', numFmt: '#,##0.00' });
    wsEmp.getCell(`M${r}`).value = { formula: `K${r}+L${r}` };
    setCellBase(wsEmp.getCell(`M${r}`), { align: 'right', numFmt: '#,##0.00', bold: true });
  }

  // Dropdown validation for status column E5:E24
  for (let r = 5; r <= 24; r++) {
    wsEmp.getCell(`E${r}`).dataValidation = {
      type: 'list',
      allowBlank: true,
      formulae: ['"ต้องนำส่ง,ยกเว้น-PVD,ลาออกแล้ว"'],
    };
  }

  const totalRow = 25;
  wsEmp.getRow(totalRow).height = 26;
  wsEmp.mergeCells(`A${totalRow}:E${totalRow}`);
  wsEmp.getCell(`A${totalRow}`).value = 'รวมยอดทั้งสิ้น (เฉพาะแถวพนักงานด้านบน)';
  setCellBase(wsEmp.getCell(`A${totalRow}`), { bold: true, align: 'right', bg: SUBHEADER_BG, border: DOUBLE_BOTTOM_BORDER });
  ['F', 'G', 'H', 'I', 'J', 'K', 'L', 'M'].forEach((col) => {
    const cell = wsEmp.getCell(`${col}${totalRow}`);
    cell.value = { formula: `SUM(${col}5:${col}24)` };
    setCellBase(cell, {
      align: 'right',
      bold: true,
      numFmt: '#,##0.00',
      bg: col === 'M' ? RESULT_BG : SUBHEADER_BG,
      color: col === 'M' ? RESULT_TEXT : BRAND_DARK,
      border: DOUBLE_BOTTOM_BORDER,
    });
  });

  // --- Sheet 3: คู่มือฐานค่าจ้าง (อะไรนับ / ไม่นับ) ---
  const wsGuide = wb.addWorksheet('3_คู่มือฐานค่าจ้าง');
  setupSheetPrint(wsGuide, true);
  wsGuide.columns = [
    { width: 6 },
    { width: 28 },
    { width: 16 },
    { width: 44 },
  ];
  addBanner(
    wsGuide,
    'D',
    'คู่มือแยกประเภทรายได้: รายการใด "นับ" / "ไม่นับ" เป็นฐานค่าจ้างกองทุนสงเคราะห์ลูกจ้าง',
    'อ้างอิงนิยาม "ค่าจ้าง" ตามมาตรา 5 แห่ง พ.ร.บ. คุ้มครองแรงงาน พ.ศ. 2541 (เทียบเคียงแนวคำพิพากษาศาลฎีกา)'
  );
  wsGuide.getRow(3).height = 8;
  const hg = wsGuide.getRow(4);
  hg.values = ['#', 'ประเภทรายได้ / เงินจ่ายพนักงาน', 'รวมในฐานหรือไม่?', 'เหตุผลและข้อควรระวังสำหรับ HR'];
  styleHeaderRow(hg, 4, BRAND_DARK);

  const wageItems: Array<[string, string, string]> = [
    ['เงินเดือน / ค่าจ้างรายวัน / รายชั่วโมง', 'นับรวม', 'เป็นค่าตอบแทนการทำงานปกติตามสัญญาจ้าง (ไม่มีเพดาน 15,000 บาท)'],
    ['ค่าตำแหน่ง (จ่ายเท่ากันทุกเดือน)', 'นับรวม', 'จ่ายตอบแทนความรับผิดชอบของงานประจำโดยไม่ผูกเงื่อนไขใบเสร็จ'],
    ['ค่าครองชีพ (จ่ายคงที่ทุกเดือน)', 'นับรวม', 'จ่ายประจำทุกงวดโดยไม่พิสูจน์การจ่ายจริง ถือเป็นค่าจ้าง'],
    ['ค่าภาษา / ค่าวิชาชีพ / ค่าใบอนุญาตคงที่', 'นับรวม', 'จ่ายตอบแทนความรู้ความสามารถในการทำงานปกติเป็นประจำ'],
    ['ค่าคอมมิชชันจากยอดขายตามหน้าที่ปกติ', 'นับรวม', 'หากเป็นส่วนหนึ่งของค่าตอบแทนการทำงานประจำ (เช็กเงื่อนไขสัญญา)'],
    ['ค่าล่วงเวลา (OT) / ค่าทำงานในวันหยุด', 'ไม่นับรวม', 'เป็นเงินค่าตอบแทนนอกเวลาทำงานปกติ ไม่ใช่ค่าจ้างฐานคำนวณ'],
    ['โบนัสประจำปี / เงินรางวัลตามผลประกอบการ', 'ไม่นับรวม', 'เป็นเงินจูงใจพิเศษ ไม่ใช่ค่าตอบแทนการทำงานปกติ'],
    ['เบี้ยขยัน (มีเงื่อนไขไม่ขาด ไม่ลา ไม่สาย)', 'ไม่นับรวม', 'เป็นเงินสวัสดิการจูงใจการทำงาน ไม่จ่ายหากขาดเงื่อนไข'],
    ['ค่าเดินทาง / ค่าน้ำมัน / ค่าโทรศัพท์ (เบิกตามจริง)', 'ไม่นับรวม', 'เป็นการชดเชยค่าใช้จ่ายในการปฏิบัติงาน มีใบเสร็จหรือเหมาเพื่อสวัสดิการ'],
    ['เงินช่วยเหลือสวัสดิการ (ค่าอาหาร/ค่าเช่าบ้านสวัสดิการ)', 'ไม่นับรวม', 'หากกำหนดชัดเจนในระเบียบว่าเป็นสวัสดิการช่วยเหลือลูกจ้าง (ไม่จ่ายแทนค่าจ้าง)'],
  ];

  wageItems.forEach((w, i) => {
    const r = 5 + i;
    wsGuide.getRow(r).height = 24;
    wsGuide.getCell(`A${r}`).value = i + 1;
    setCellBase(wsGuide.getCell(`A${r}`), { align: 'center' });
    wsGuide.getCell(`B${r}`).value = w[0];
    setCellBase(wsGuide.getCell(`B${r}`), { bold: true });
    wsGuide.getCell(`C${r}`).value = w[1];
    const isIncluded = w[1] === 'นับรวม';
    setCellBase(wsGuide.getCell(`C${r}`), {
      align: 'center',
      bold: true,
      bg: isIncluded ? RESULT_BG : WARN_BG,
      color: isIncluded ? RESULT_TEXT : WARN_TEXT,
    });
    wsGuide.getCell(`D${r}`).value = w[2];
    setCellBase(wsGuide.getCell(`D${r}`), { size: 9 });
  });

  const buf = await wb.xlsx.writeBuffer();
  return Buffer.from(buf);
}

/**
 * 2. ทะเบียนคัดกรองสมาชิกกองทุนสงเคราะห์ลูกจ้าง (ตรวจสิทธิ PVD / ทดลองงาน / แจ้งเข้า-ออก สกล.3/2)
 */
async function buildMemberRegisterWorkbook(): Promise<Buffer> {
  const wb = buildWorkbookMeta('ทะเบียนคัดกรองสมาชิกกองทุนสงเคราะห์ลูกจ้างและตรวจสิทธิ PVD ปี 2570');

  const ws = wb.addWorksheet('ทะเบียนตรวจสิทธิ_สกล3');
  setupSheetPrint(ws, true);
  ws.columns = [
    { width: 6 },
    { width: 12 },
    { width: 17 },
    { width: 22 },
    { width: 13 },
    { width: 13 },
    { width: 14 },
    { width: 15 },
    { width: 15 },
    { width: 16 },
    { width: 24 },
  ];

  addBanner(
    ws,
    'K',
    'ทะเบียนคัดกรองรายชื่อสมาชิกกองทุนสงเคราะห์ลูกจ้าง (สกล.3 / สกล.3/2) & ตรวจสิทธิ PVD',
    'ใช้คัดกรองพนักงานก่อนเริ่ม 1 ม.ค. 2570 โดยเฉพาะบริษัทที่มี PVD อยู่แล้วแต่มีพนักงานบางส่วน "ไม่สมัคร PVD" หรือ "อยู่ช่วงทดลองงาน"'
  );
  ws.getRow(3).height = 8;

  const h = ws.getRow(4);
  h.values = [
    'ลำดับ',
    'รหัสพนักงาน',
    'เลขบัตรประชาชน',
    'ชื่อ - นามสกุล',
    'วันเริ่มงาน',
    'ประเภทการจ้าง',
    'เป็นสมาชิก PVD?',
    'ผลคัดกรองอัตโนมัติ',
    'แบบ สกล.5 (ผู้รับผลฯ)',
    'ความเคลื่อนไหว (สกล.3/2)',
    'หมายเหตุ / เอกสารแนบ',
  ];
  styleHeaderRow(h, 11, BRAND_ORANGE);

  const rows: Array<[string, string, string, string, string, string, string, string, string]> = [
    ['EMP001', '1100400123451', 'นายสมชาย ใจดี', '2022-03-01', 'ประจำ', 'ไม่เป็น', 'เก็บเอกสารแล้ว', 'คงอยู่', 'ไม่สมัคร PVD ต้องนำส่ง EWF'],
    ['EMP002', '1100700234562', 'นางสาวสมหญิง รักงาน', '2023-06-15', 'ประจำ', 'ไม่เป็น', 'รอพนักงานกรอก', 'คงอยู่', 'นัดส่ง สกล.5 ก่อน 15 ม.ค. 70'],
    ['EMP003', '1200100456784', 'นางสาวพิมพ์ชนก สุขสันต์', '2020-01-10', 'ประจำ', 'เป็นสมาชิก PVD', 'ไม่ต้องใช้', 'ยกเว้น', 'หัก PVD 3% อยู่แล้ว'],
    ['EMP004', '1400200678906', 'นางสาวนภัสสร แก้วใส', '2026-11-01', 'ทดลองงาน', 'ไม่เป็น', 'รอพนักงานกรอก', 'แจ้งเข้าใหม่', 'ผ่านโปรค่อยโอนเข้า PVD ได้'],
    ['EMP005', '1900101123451', 'นายปรีชา วิริยะ', '2025-02-01', 'รายวัน', 'ไม่เป็น', 'เก็บเอกสารแล้ว', 'คงอยู่', 'ลูกจ้างรายวันก็อยู่ในบังคับ'],
    ['EMP006', '1700800901239', 'นายณัฐพล พงษ์ไพศาล', '2019-05-01', 'ประจำ', 'เป็นสมาชิก PVD', 'ไม่ต้องใช้', 'ยกเว้น', 'สมาชิก PVD 5%'],
    ['EMP007', '1102201234562', 'นางสาววิภาดา ศรีสุข', '2026-12-01', 'ทดลองงาน', 'ไม่เป็น', 'รอพนักงานกรอก', 'แจ้งเข้าใหม่', 'เริ่มหักงวด ม.ค. 2570'],
    ['EMP008', '1309900567895', 'นายธนกฤต มั่นคง', '2024-08-01', 'สัญญาจ้าง', 'ไม่เป็น', 'เก็บเอกสารแล้ว', 'คงอยู่', 'สัญญาจ้างมีกำหนดเวลาก็ต้องนำส่ง'],
  ];

  rows.forEach((item, idx) => {
    const r = 5 + idx;
    ws.getRow(r).height = 23;
    ws.getCell(`A${r}`).value = idx + 1;
    setCellBase(ws.getCell(`A${r}`), { align: 'center' });
    ws.getCell(`B${r}`).value = item[0];
    setCellBase(ws.getCell(`B${r}`), { align: 'center', bg: INPUT_BG });
    ws.getCell(`C${r}`).value = item[1];
    setCellBase(ws.getCell(`C${r}`), { align: 'center', numFmt: '@', bg: INPUT_BG });
    ws.getCell(`D${r}`).value = item[2];
    setCellBase(ws.getCell(`D${r}`), { bg: INPUT_BG });
    ws.getCell(`E${r}`).value = item[3];
    setCellBase(ws.getCell(`E${r}`), { align: 'center', bg: INPUT_BG });
    ws.getCell(`F${r}`).value = item[4];
    setCellBase(ws.getCell(`F${r}`), { align: 'center', bg: INPUT_BG });
    ws.getCell(`G${r}`).value = item[5];
    setCellBase(ws.getCell(`G${r}`), { align: 'center', bg: INPUT_BG, bold: true });

    ws.getCell(`H${r}`).value = {
      formula: `IF(D${r}="","",IF(G${r}="เป็นสมาชิก PVD","ยกเว้น (อยู่ PVD)","ต้องขึ้นทะเบียน EWF"))`,
    };
    const isPvd = item[5] === 'เป็นสมาชิก PVD';
    setCellBase(ws.getCell(`H${r}`), {
      align: 'center',
      bold: true,
      bg: isPvd ? SUBHEADER_BG : RESULT_BG,
      color: isPvd ? 'FF57534E' : RESULT_TEXT,
    });

    ws.getCell(`I${r}`).value = item[6];
    setCellBase(ws.getCell(`I${r}`), {
      align: 'center',
      bg: item[6] === 'รอพนักงานกรอก' ? WARN_BG : INPUT_BG,
      color: item[6] === 'รอพนักงานกรอก' ? WARN_TEXT : BRAND_DARK,
    });
    ws.getCell(`J${r}`).value = item[7];
    setCellBase(ws.getCell(`J${r}`), { align: 'center', bg: INPUT_BG });
    ws.getCell(`K${r}`).value = item[8];
    setCellBase(ws.getCell(`K${r}`), { size: 8.5, bg: INPUT_BG });
  });

  for (let r = 5; r <= 20; r++) {
    ws.getCell(`G${r}`).dataValidation = {
      type: 'list',
      allowBlank: true,
      formulae: ['"ไม่เป็น,เป็นสมาชิก PVD"'],
    };
    ws.getCell(`I${r}`).dataValidation = {
      type: 'list',
      allowBlank: true,
      formulae: ['"เก็บเอกสารแล้ว,รอพนักงานกรอก,ไม่ต้องใช้"'],
    };
    ws.getCell(`J${r}`).dataValidation = {
      type: 'list',
      allowBlank: true,
      formulae: ['"คงอยู่,แจ้งเข้าใหม่,แจ้งลาออก,โอนเข้า PVD,ยกเว้น"'],
    };
    if (r >= 13) {
      ws.getRow(r).height = 20;
      ws.getCell(`A${r}`).value = r - 4;
      setCellBase(ws.getCell(`A${r}`), { align: 'center', color: 'FFA8A29E' });
      ['B', 'C', 'D', 'E', 'F', 'G', 'I', 'J', 'K'].forEach((c) => {
        setCellBase(ws.getCell(`${c}${r}`), { bg: INPUT_BG, align: c === 'D' || c === 'K' ? 'left' : 'center' });
      });
      ws.getCell(`H${r}`).value = {
        formula: `IF(D${r}="","",IF(G${r}="เป็นสมาชิก PVD","ยกเว้น (อยู่ PVD)","ต้องขึ้นทะเบียน EWF"))`,
      };
      setCellBase(ws.getCell(`H${r}`), { align: 'center', bold: true });
    }
  }

  // Summary Sheet
  const wsKpi = wb.addWorksheet('สรุปจำนวนผู้มีสิทธิ');
  setupSheetPrint(wsKpi, false);
  wsKpi.columns = [{ width: 6 }, { width: 38 }, { width: 16 }, { width: 28 }];
  addBanner(
    wsKpi,
    'D',
    'สรุปจำนวนพนักงานคัดกรองเข้ากองทุนสงเคราะห์ลูกจ้าง (เกณฑ์ 10 คนขึ้นไป)',
    'สูตรเชื่อมโยงอัตโนมัติจากชีต ทะเบียนตรวจสิทธิ_สกล3'
  );
  wsKpi.getRow(3).height = 8;
  const hk = wsKpi.getRow(4);
  hk.values = ['#', 'หัวข้อสรุป', 'จำนวน (คน)', 'คำแนะนำสำหรับ HR'];
  styleHeaderRow(hk, 4, BRAND_DARK);

  const kpiRows: Array<[string, string, string]> = [
    ['จำนวนพนักงานทั้งหมดในทะเบียน', `COUNTA('ทะเบียนตรวจสิทธิ_สกล3'!D5:D20)`, 'หาก ≥ 10 คน อยู่ในบังคับกฎหมาย'],
    ['ต้องขึ้นทะเบียนและนำส่งกองทุนสงเคราะห์ฯ (EWF)', `COUNTIF('ทะเบียนตรวจสิทธิ_สกล3'!H5:H20,"ต้องขึ้นทะเบียน EWF")`, 'ยื่นผ่านแบบ สกล.3 ใน EwFund'],
    ['ได้รับยกเว้น (เป็นสมาชิก PVD อยู่แล้ว)', `COUNTIF('ทะเบียนตรวจสิทธิ_สกล3'!H5:H20,"ยกเว้น (อยู่ PVD)")`, 'เก็บทะเบียนสมาชิก PVD ไว้ตรวจสอบ'],
    ['ยังรอเก็บแบบ สกล.5 (ระบุผู้รับผลประโยชน์)', `COUNTIF('ทะเบียนตรวจสิทธิ_สกล3'!I5:I20,"รอพนักงานกรอก")`, 'ติดตามให้พนักงานลงนามให้ครบ'],
    ['พนักงานแจ้งเข้าใหม่ (ต้องยื่น สกล.3 / สกล.3/2)', `COUNTIF('ทะเบียนตรวจสิทธิ_สกล3'!J5:J20,"แจ้งเข้าใหม่")`, 'อัปเดตก่อนปิดงวดนำส่งประจำเดือน'],
  ];

  kpiRows.forEach((k, i) => {
    const r = 5 + i;
    wsKpi.getRow(r).height = 24;
    wsKpi.getCell(`A${r}`).value = i + 1;
    setCellBase(wsKpi.getCell(`A${r}`), { align: 'center' });
    wsKpi.getCell(`B${r}`).value = k[0];
    setCellBase(wsKpi.getCell(`B${r}`), { bold: true });
    wsKpi.getCell(`C${r}`).value = { formula: k[1] };
    setCellBase(wsKpi.getCell(`C${r}`), { align: 'right', bold: true, numFmt: '#,##0', bg: i === 1 ? RESULT_BG : BRAND_CREAM });
    wsKpi.getCell(`D${r}`).value = k[2];
    setCellBase(wsKpi.getCell(`D${r}`), { size: 8.5, color: 'FF57534E' });
  });

  const buf = await wb.xlsx.writeBuffer();
  return Buffer.from(buf);
}

/**
 * 3. เช็กลิสต์เตรียมความพร้อม HR + ปฏิทินนำส่งทั้งปี 2570 + คำนวณเงินเพิ่ม 5% ต่อเดือน
 */
async function buildChecklistCalendarWorkbook(): Promise<Buffer> {
  const wb = buildWorkbookMeta('เช็กลิสต์ HR และปฏิทินนำส่งกองทุนสงเคราะห์ลูกจ้าง ปี 2570');

  // Sheet 1: ปฏิทินนำส่ง 12 งวด ปี 2570
  const wsCal = wb.addWorksheet('ปฏิทินนำส่ง_ปี2570');
  setupSheetPrint(wsCal, true);
  wsCal.columns = [
    { width: 7 },
    { width: 17 },
    { width: 18 },
    { width: 13 },
    { width: 15 },
    { width: 15 },
    { width: 16 },
    { width: 16 },
    { width: 16 },
    { width: 18 },
  ];

  addBanner(
    wsCal,
    'J',
    'ปฏิทินติดตามการนำส่งเงินกองทุนสงเคราะห์ลูกจ้าง 12 งวด ประจำปี 2570',
    'กำหนดนำส่งภายในวันที่ 15 ของเดือนถัดไป · งวดแรก ม.ค. 2570 ครบกำหนด 15 ก.พ. 2570 · เงินเพิ่มล่าช้า 5% ต่อเดือน'
  );
  wsCal.getRow(3).height = 8;

  const hc = wsCal.getRow(4);
  hc.values = [
    'งวดที่',
    'งวดค่าจ้างประจำเดือน',
    'ครบกำหนดส่ง (ภายใน)',
    'อัตรา (ฝั่งละ)',
    'เงินสะสมลูกจ้าง',
    'เงินสมทบนายจ้าง',
    'รวมนำส่ง (บาท)',
    'ช่องทางชำระ',
    'เลขที่ e-Receipt',
    'สถานะการนำส่ง',
  ];
  styleHeaderRow(hc, 10, BRAND_ORANGE);

  const months2570: Array<[string, string]> = [
    ['มกราคม 2570', '15 ก.พ. 2570'],
    ['กุมภาพันธ์ 2570', '15 มี.ค. 2570'],
    ['มีนาคม 2570', '15 เม.ย. 2570'],
    ['เมษายน 2570', '15 พ.ค. 2570'],
    ['พฤษภาคม 2570', '15 มิ.ย. 2570'],
    ['มิถุนายน 2570', '15 ก.ค. 2570'],
    ['กรกฎาคม 2570', '15 ส.ค. 2570'],
    ['สิงหาคม 2570', '15 ก.ย. 2570'],
    ['กันยายน 2570', '15 ต.ค. 2570'],
    ['ตุลาคม 2570', '15 พ.ย. 2570'],
    ['พฤศจิกายน 2570', '15 ธ.ค. 2570'],
    ['ธันวาคม 2570', '15 ม.ค. 2571'],
  ];

  months2570.forEach((m, i) => {
    const r = 5 + i;
    wsCal.getRow(r).height = 22;
    wsCal.getCell(`A${r}`).value = i + 1;
    setCellBase(wsCal.getCell(`A${r}`), { align: 'center' });
    wsCal.getCell(`B${r}`).value = m[0];
    setCellBase(wsCal.getCell(`B${r}`), { bold: true });
    wsCal.getCell(`C${r}`).value = m[1];
    setCellBase(wsCal.getCell(`C${r}`), { align: 'center', color: 'FF9A3412', bold: true });
    wsCal.getCell(`D${r}`).value = 0.0025;
    setCellBase(wsCal.getCell(`D${r}`), { align: 'center', numFmt: '0.00%' });
    wsCal.getCell(`E${r}`).value = i === 0 ? 558.0 : 0;
    setCellBase(wsCal.getCell(`E${r}`), { align: 'right', numFmt: '#,##0.00', bg: INPUT_BG });
    wsCal.getCell(`F${r}`).value = i === 0 ? 558.0 : 0;
    setCellBase(wsCal.getCell(`F${r}`), { align: 'right', numFmt: '#,##0.00', bg: INPUT_BG });
    wsCal.getCell(`G${r}`).value = { formula: `E${r}+F${r}` };
    setCellBase(wsCal.getCell(`G${r}`), { align: 'right', numFmt: '#,##0.00', bold: true, bg: RESULT_BG, color: RESULT_TEXT });
    wsCal.getCell(`H${r}`).value = i === 0 ? 'QR Mobile Banking' : '';
    setCellBase(wsCal.getCell(`H${r}`), { align: 'center', bg: INPUT_BG });
    wsCal.getCell(`I${r}`).value = '';
    setCellBase(wsCal.getCell(`I${r}`), { align: 'center', bg: INPUT_BG });
    wsCal.getCell(`J${r}`).value = 'รอดำเนินการ';
    setCellBase(wsCal.getCell(`J${r}`), { align: 'center', bg: INPUT_BG });

    wsCal.getCell(`H${r}`).dataValidation = {
      type: 'list',
      allowBlank: true,
      formulae: ['"QR Mobile Banking,Corporate Banking,Bill Payment ธนาคาร,สำนักงานสวัสดิการฯ"'],
    };
    wsCal.getCell(`J${r}`).dataValidation = {
      type: 'list',
      allowBlank: true,
      formulae: ['"รอดำเนินการ,ยื่นแบบแล้ว-รอจ่าย,ชำระแล้ว-รอใบเสร็จ,เสร็จสมบูรณ์"'],
    };
  });

  wsCal.getRow(17).height = 25;
  wsCal.mergeCells('A17:D17');
  wsCal.getCell('A17').value = 'รวมยอดนำส่งทั้งปี 2570';
  setCellBase(wsCal.getCell('A17'), { bold: true, align: 'right', bg: SUBHEADER_BG, border: DOUBLE_BOTTOM_BORDER });
  ['E', 'F', 'G'].forEach((c) => {
    wsCal.getCell(`${c}17`).value = { formula: `SUM(${c}5:${c}16)` };
    setCellBase(wsCal.getCell(`${c}17`), {
      align: 'right',
      bold: true,
      numFmt: '#,##0.00',
      bg: c === 'G' ? RESULT_BG : SUBHEADER_BG,
      border: DOUBLE_BOTTOM_BORDER,
    });
  });
  wsCal.mergeCells('H17:J17');
  setCellBase(wsCal.getCell('H17'), { bg: SUBHEADER_BG, align: 'center', size: 8.5 });
  wsCal.getCell('H17').value = 'หมายเหตุ: หากวันที่ 15 ตรงวันหยุดราชการ เลื่อนเป็นวันทำการถัดไป';

  // Late surcharge calculator box
  wsCal.getRow(19).height = 24;
  wsCal.mergeCells('A19:F19');
  wsCal.getCell('A19').value = 'เครื่องคำนวณเงินเพิ่มกรณีนำส่งล่าช้า / ขาดส่ง (อัตรากฎหมาย 5% ต่อเดือน)';
  setCellBase(wsCal.getCell('A19'), { bold: true, bg: WARN_BG, color: WARN_TEXT });

  const penRows: Array<[string, string | number | ExcelJS.CellFormulaValue, string, boolean]> = [
    ['ยอดเงินสะสม+สมทบที่ค้างชำระ (บาท)', 10000, '#,##0.00', true],
    ['จำนวนเดือนที่ค้างชำระ (เศษของเดือน ≥15 วัน นับ 1 เดือน)', 2, '#,##0', true],
    ['อัตราเงินเพิ่มตามกฎหมาย (ต่อเดือน)', 0.05, '0.00%', false],
    ['เงินเพิ่มที่ต้องจ่ายเพิ่ม (บาท)', { formula: 'ROUND(E20*E21*E22,2)' }, '#,##0.00', false],
    ['รวมยอดต้องชำระทั้งสิ้น (เงินต้น + เงินเพิ่ม)', { formula: 'E20+E23' }, '#,##0.00', false],
  ];

  penRows.forEach((p, idx) => {
    const r = 20 + idx;
    wsCal.getRow(r).height = 22;
    wsCal.mergeCells(`A${r}:D${r}`);
    wsCal.getCell(`A${r}`).value = p[0];
    setCellBase(wsCal.getCell(`A${r}`), { bold: idx >= 3 });
    wsCal.mergeCells(`E${r}:F${r}`);
    wsCal.getCell(`E${r}`).value = p[1];
    setCellBase(wsCal.getCell(`E${r}`), {
      align: 'right',
      numFmt: p[2],
      bold: true,
      bg: p[3] ? INPUT_BG : idx >= 3 ? WARN_BG : SUBHEADER_BG,
      color: idx >= 3 ? WARN_TEXT : BRAND_DARK,
      border: idx === 4 ? DOUBLE_BOTTOM_BORDER : THIN_BORDER,
    });
  });

  // Sheet 2: เช็กลิสต์เตรียมพร้อมก่อน 1 ม.ค. 70
  const wsChk = wb.addWorksheet('เช็กลิสต์เตรียมพร้อม_HR');
  setupSheetPrint(wsChk, true);
  wsChk.columns = [{ width: 7 }, { width: 16 }, { width: 42 }, { width: 16 }, { width: 14 }, { width: 22 }];
  addBanner(
    wsChk,
    'F',
    'เช็กลิสต์เตรียมความพร้อมฝ่าย HR และบัญชี ก่อนเริ่มนำส่ง 1 มกราคม 2570',
    'ไล่ติ๊กครบทั้ง 10 ข้อ ช่วยให้ยื่นงวดแรก (ครบกำหนด 15 ก.พ. 2570) ผ่านฉลุยไม่โดนเงินเพิ่ม 5%'
  );
  wsChk.getRow(3).height = 8;
  const hch = wsChk.getRow(4);
  hch.values = ['ข้อ', 'หมวดงาน', 'รายการที่ต้องดำเนินการ', 'ผู้รับผิดชอบ', 'สถานะ', 'กำหนดเสร็จ'];
  styleHeaderRow(hch, 6, BRAND_DARK);

  const checklist: Array<[string, string, string, string]> = [
    ['1. คัดกรอง', 'นับจำนวนลูกจ้างทั้งกิจการ (ประจำ + รายวัน + ทดลองงาน + สัญญาจ้าง) ว่าถึง 10 คนหรือไม่', 'HR', 'ธ.ค. 2569'],
    ['1. คัดกรอง', 'ตรวจสอบว่าบริษัทมี PVD หรือไม่ และแยกชื่อพนักงานที่ "ไม่ได้อยู่ PVD" ออกมาทั้งหมด', 'HR', 'ธ.ค. 2569'],
    ['2. ระบบออนไลน์', 'สมัครบัญชี e-Service กรมสวัสดิการและคุ้มครองแรงงาน (www.labour.go.th) และขอ PIN Code EwFund', 'HR / ธุรการ', 'ธ.ค. 2569'],
    ['2. ระบบออนไลน์', 'ดาวน์โหลดไฟล์ Template Excel ทางการล่าสุดจากหน้า EwFund เพื่อเทียบคอลัมน์', 'HR', 'ธ.ค. 2569'],
    ['3. เอกสาร', 'แจกและเก็บแบบ สกล.5 (หนังสือระบุผู้รับผลประโยชน์กรณีเสียชีวิต) จากพนักงานที่เข้ากองทุน', 'HR', '15 ม.ค. 2570'],
    ['3. เอกสาร', 'ประกาศสื่อสารพนักงานล่วงหน้าเรื่องการหักเงินสะสม 0.25% และบริษัทสมทบให้อีก 0.25%', 'HR / ผู้บริหาร', 'ธ.ค. 2569'],
    ['4. เงินเดือน', 'เพิ่มช่องรายการหัก "กองทุนสงเคราะห์ลูกจ้าง 0.25%" ในโปรแกรม Payroll และสลิปเงินเดือน', 'Payroll / IT', 'ม.ค. 2570'],
    ['4. บัญชี', 'ผูกผังบัญชีสำหรับเงินสมทบนายจ้าง (Dr. ค่าใช้จ่าย) และเงินกองทุนค้างจ่าย (Cr. หนี้สินหมุนเวียน)', 'บัญชี', 'ม.ค. 2570'],
    ['5. นำส่ง', 'อัปโหลดรายชื่อ สกล.3 งวด ม.ค. 2570 ในระบบ EwFund และสร้าง QR Code / Pay-in Slip', 'HR / Payroll', '1–10 ก.พ. 2570'],
    ['5. ชำระเงิน', 'ชำระเงินและดาวน์โหลด e-Receipt เก็บแฟ้มบัญชี ภายในวันที่ 15 กุมภาพันธ์ 2570', 'การเงิน / บัญชี', '15 ก.พ. 2570'],
  ];

  checklist.forEach((c, i) => {
    const r = 5 + i;
    wsChk.getRow(r).height = 24;
    wsChk.getCell(`A${r}`).value = i + 1;
    setCellBase(wsChk.getCell(`A${r}`), { align: 'center', bold: true });
    wsChk.getCell(`B${r}`).value = c[0];
    setCellBase(wsChk.getCell(`B${r}`), { align: 'center', bg: BRAND_CREAM, bold: true });
    wsChk.getCell(`C${r}`).value = c[1];
    setCellBase(wsChk.getCell(`C${r}`));
    wsChk.getCell(`D${r}`).value = c[2];
    setCellBase(wsChk.getCell(`D${r}`), { align: 'center', bg: INPUT_BG });
    wsChk.getCell(`E${r}`).value = 'ยังไม่เริ่ม';
    setCellBase(wsChk.getCell(`E${r}`), { align: 'center', bg: INPUT_BG });
    wsChk.getCell(`F${r}`).value = c[3];
    setCellBase(wsChk.getCell(`F${r}`), { align: 'center', bg: INPUT_BG });

    wsChk.getCell(`E${r}`).dataValidation = {
      type: 'list',
      allowBlank: true,
      formulae: ['"ยังไม่เริ่ม,กำลังทำ,เสร็จแล้ว"'],
    };
  });

  const buf = await wb.xlsx.writeBuffer();
  return Buffer.from(buf);
}

/**
 * 4. ตัวอย่างสลิปเงินเดือนและเปรียบเทียบผลกระทบเงินรับสุทธิ (ภาษี + ปกส. + กองทุนสงเคราะห์ฯ 0.25%)
 */
async function buildPayslipSampleWorkbook(): Promise<Buffer> {
  const wb = buildWorkbookMeta('ตัวอย่างสลิปเงินเดือนแยกช่องหัก กองทุนสงเคราะห์ลูกจ้าง 0.25%');

  const ws = wb.addWorksheet('ตัวอย่างสลิปเงินเดือน');
  setupSheetPrint(ws, false);
  ws.columns = [{ width: 6 }, { width: 32 }, { width: 16 }, { width: 16 }, { width: 28 }];

  addBanner(
    ws,
    'E',
    'ตัวอย่างสลิปเงินเดือน (Pay Slip) แสดงช่องหักกองทุนสงเคราะห์ลูกจ้าง 0.25%',
    'เปรียบเทียบก่อน vs หลังเริ่มหักวันที่ 1 ม.ค. 2570 · แก้ไขตัวเลขในช่องสีเหลืองอ่อนได้ทันที'
  );
  ws.getRow(3).height = 8;

  const hp = ws.getRow(4);
  hp.values = ['#', 'รายการรายได้ / รายการหัก', 'ก่อน 1 ม.ค. 70', 'ตั้งแต่ 1 ม.ค. 70', 'สูตร / อ้างอิงกฎหมาย'];
  styleHeaderRow(hp, 5, BRAND_DARK);

  const slipRows: Array<[string, number | ExcelJS.CellFormulaValue, number | ExcelJS.CellFormulaValue, string, boolean, string?]> = [
    ['เงินเดือนประจำ (ฐานคำนวณ)', 25000, { formula: 'C5' }, 'ค่าจ้างตาม ม.5 พ.ร.บ. คุ้มครองแรงงาน', true],
    ['ค่าตำแหน่งคงที่ (ฐานคำนวณ)', 3000, { formula: 'C6' }, 'รวมเป็นฐานคำนวณ EWF', true],
    ['ค่าครองชีพคงที่ (ฐานคำนวณ)', 1000, { formula: 'C7' }, 'รวมเป็นฐานคำนวณ EWF', true],
    ['ค่าล่วงเวลา OT (ไม่รวมฐาน EWF)', 2000, { formula: 'C8' }, 'ไม่นำมาคำนวณ 0.25%', true],
    ['รวมรายได้ทั้งสิ้น (Gross Pay)', { formula: 'SUM(C5:C8)' }, { formula: 'SUM(D5:D8)' }, 'รายได้ก่อนหักรายการ', false, SUBHEADER_BG],
    ['หัก: ประกันสังคม (ม.33 — 5% ตามเพดาน)', 750, 750, 'ปรับตามเพดานฐานค่าจ้าง ปกส. ปีนั้นๆ', true],
    ['หัก: ภาษีหัก ณ ที่จ่าย (ภ.ง.ด.1)', 450, 450, 'คำนวณตามอัตราก้าวหน้า (ปรับค่าได้)', true],
    ['หัก: กองทุนสงเคราะห์ลูกจ้าง (0.25%)', 0, { formula: 'ROUND(SUM(D5:D7)*0.0025,2)' }, 'เฉพาะฐานค่าจ้าง (C5:C7) × 0.25%', false, BRAND_CREAM],
    ['รวมรายการหักทั้งหมด', { formula: 'SUM(C10:C12)' }, { formula: 'SUM(D10:D12)' }, 'หักโดยชอบด้วยกฎหมาย ม.76', false, SUBHEADER_BG],
    ['เงินได้สุทธิที่พนักงานรับ (Net Pay)', { formula: 'C9-C13' }, { formula: 'D9-D13' }, 'ต่างกันเพียงยอด 0.25% เท่านั้น', false, RESULT_BG],
    ['ผลต่างเงินรับสุทธิต่อเดือน (บาท)', 0, { formula: 'D14-C14' }, 'เงินสะสมของลูกจ้างเอง (ได้คืนเมื่อออก)', false, WARN_BG],
    ['+ เงินสมทบที่บริษัทจ่ายเพิ่มให้ (0.25%)', 0, { formula: 'ROUND(SUM(D5:D7)*0.0025,2)' }, 'ไม่หักจากสลิป นายจ้างจ่ายเพิ่มให้', false, RESULT_BG],
    ['รวมเงินออมเข้าบัญชีกองทุนฯ ของลูกจ้าง/เดือน', 0, { formula: 'D12+D16' }, 'สะสม 0.25% + สมทบ 0.25% = 0.50%', false, RESULT_BG],
  ];

  slipRows.forEach((row, i) => {
    const r = 5 + i;
    ws.getRow(r).height = r === 14 || r === 17 ? 26 : 22;
    ws.getCell(`A${r}`).value = i + 1;
    setCellBase(ws.getCell(`A${r}`), { align: 'center', bg: row[5] });
    ws.getCell(`B${r}`).value = row[0];
    setCellBase(ws.getCell(`B${r}`), { bold: !row[4] || r === 14 || r === 17, bg: row[5] });
    ws.getCell(`C${r}`).value = row[1];
    setCellBase(ws.getCell(`C${r}`), {
      align: 'right',
      numFmt: '#,##0.00',
      bg: row[4] ? INPUT_BG : row[5],
      bold: !row[4],
      border: r === 14 || r === 17 ? DOUBLE_BOTTOM_BORDER : THIN_BORDER,
    });
    ws.getCell(`D${r}`).value = row[2];
    setCellBase(ws.getCell(`D${r}`), {
      align: 'right',
      numFmt: '#,##0.00',
      bg: row[5] ?? (typeof row[2] === 'number' ? INPUT_BG : 'FFFFFFFF'),
      bold: !row[4],
      color: r === 14 || r === 17 ? RESULT_TEXT : r === 15 ? WARN_TEXT : BRAND_DARK,
      border: r === 14 || r === 17 ? DOUBLE_BOTTOM_BORDER : THIN_BORDER,
    });
    ws.getCell(`E${r}`).value = row[3];
    setCellBase(ws.getCell(`E${r}`), { size: 8.5, color: 'FF57534E', bg: row[5] });
  });

  // Sheet 2: ตารางเปรียบเทียบตามช่วงเงินเดือน (15,000 - 100,000)
  const wsTier = wb.addWorksheet('เทียบช่วงเงินเดือน');
  setupSheetPrint(wsTier, true);
  wsTier.columns = [
    { width: 16 },
    { width: 16 },
    { width: 16 },
    { width: 18 },
    { width: 16 },
    { width: 16 },
    { width: 18 },
  ];
  addBanner(
    wsTier,
    'G',
    'ตารางเปรียบเทียบยอดหักกองทุนสงเคราะห์ลูกจ้างตามฐานเงินเดือน (ระยะ 0.25% และระยะ 0.50%)',
    'ช่วยให้ HR ตอบคำถามพนักงานได้ทันทีว่าเงินเดือนเท่านี้จะถูกหักกี่บาท และบริษัทสมทบให้กี่บาทต่อเดือน'
  );
  wsTier.getRow(3).height = 8;
  const ht = wsTier.getRow(4);
  ht.values = [
    'ฐานค่าจ้าง (บาท)',
    'ลูกจ้าง 0.25%',
    'นายจ้าง 0.25%',
    'รวม/เดือน (0.50%)',
    'ลูกจ้าง 0.50% (ต.ค.74)',
    'นายจ้าง 0.50% (ต.ค.74)',
    'รวม/เดือน (1.00%)',
  ];
  styleHeaderRow(ht, 7, BRAND_ORANGE);

  const salaries = [12000, 15000, 18000, 20000, 25000, 30000, 40000, 50000, 75000, 100000];
  salaries.forEach((sal, i) => {
    const r = 5 + i;
    wsTier.getRow(r).height = 22;
    wsTier.getCell(`A${r}`).value = sal;
    setCellBase(wsTier.getCell(`A${r}`), { align: 'right', numFmt: '#,##0', bold: true, bg: INPUT_BG });
    wsTier.getCell(`B${r}`).value = { formula: `ROUND(A${r}*0.0025,2)` };
    setCellBase(wsTier.getCell(`B${r}`), { align: 'right', numFmt: '#,##0.00' });
    wsTier.getCell(`C${r}`).value = { formula: `ROUND(A${r}*0.0025,2)` };
    setCellBase(wsTier.getCell(`C${r}`), { align: 'right', numFmt: '#,##0.00' });
    wsTier.getCell(`D${r}`).value = { formula: `B${r}+C${r}` };
    setCellBase(wsTier.getCell(`D${r}`), { align: 'right', numFmt: '#,##0.00', bold: true, bg: RESULT_BG, color: RESULT_TEXT });
    wsTier.getCell(`E${r}`).value = { formula: `ROUND(A${r}*0.005,2)` };
    setCellBase(wsTier.getCell(`E${r}`), { align: 'right', numFmt: '#,##0.00', bg: BRAND_CREAM });
    wsTier.getCell(`F${r}`).value = { formula: `ROUND(A${r}*0.005,2)` };
    setCellBase(wsTier.getCell(`F${r}`), { align: 'right', numFmt: '#,##0.00', bg: BRAND_CREAM });
    wsTier.getCell(`G${r}`).value = { formula: `E${r}+F${r}` };
    setCellBase(wsTier.getCell(`G${r}`), { align: 'right', numFmt: '#,##0.00', bold: true, bg: SUBHEADER_BG });
  });

  const buf = await wb.xlsx.writeBuffer();
  return Buffer.from(buf);
}

const ARTICLE_FILE_BUILDERS: Record<
  string,
  { filename: string; build: () => Promise<Buffer> }
> = {
  'ewf-skl3-monthly-2570': {
    filename: 'EWF_SKL3_Monthly_0.25pct_2570.xlsx',
    build: buildSkl3MonthlyWorkbook,
  },
  'ewf-member-register-pvd-check': {
    filename: 'EWF_Member_Register_PVD_Check_2570.xlsx',
    build: buildMemberRegisterWorkbook,
  },
  'ewf-calendar-checklist-2570': {
    filename: 'EWF_HR_Checklist_Calendar_2570.xlsx',
    build: buildChecklistCalendarWorkbook,
  },
  'ewf-payslip-comparison-2570': {
    filename: 'EWF_Payslip_Impact_Sample_2570.xlsx',
    build: buildPayslipSampleWorkbook,
  },
  'pnd1k-auto-vlookup-12months': {
    filename: 'PND1K_Auto_Pull_PND1_12Months.xlsx',
    build: buildPnd1kAutoVlookupWorkbook,
  },
  'pnd1k-sumifs-id-cleaner': {
    filename: 'PND1K_SUMIFS_MultiRow_ID_Cleaner.xlsx',
    build: buildPnd1kSumifsCleanerWorkbook,
  },
  'hr-accounting-formula-workshop': {
    filename: 'HR_Accounting_Formula_Workshop.xlsx',
    build: buildHrLookupWorkshopWorkbook,
  },
};

export async function generateArticleFileBuffer(
  slug: string
): Promise<GeneratedArticleFile | null> {
  const entry = ARTICLE_FILE_BUILDERS[slug];
  if (!entry) return null;
  const buffer = await entry.build();
  return {
    slug,
    filename: entry.filename,
    buffer,
  };
}
