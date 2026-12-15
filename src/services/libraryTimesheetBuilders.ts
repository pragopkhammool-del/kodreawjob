import {
  THEMES,
  addGuideSheet,
  buildDashboardSheet,
  buildStructuredSheet,
  createBaseWorkbook,
  finalizeWorkbook,
  fx,
  quoteSheet,
} from './libraryExcelHelpers.ts';
import { XLSX_MIME, type GeneratedTemplateResult } from './libraryHrAndEmpBuilders.ts';

const out = (filename: string, buffer: Buffer): GeneratedTemplateResult => ({
  filename,
  mimeType: XLSX_MIME,
  buffer,
});

export const TIMESHEET_TEMPLATE_IDS = [
  'ts-weekly',
  'ts-multi-employee',
  'ts-project-weekly',
  'ts-construction',
  'ts-consultant',
  'ts-biweekly',
  'ts-lunch-break',
  'ts-monthly',
  'ts-volunteer',
  'ts-daily',
  'ts-cloud-auto',
] as const;

export async function buildTimesheetTemplate(id: string): Promise<GeneratedTemplateResult | null> {
  const t = THEMES.employee;

  // 1. ts-weekly: Weekly Work Schedule Timesheet (7 days + Regular/OT + Rate)
  if (id === 'ts-weekly') {
    const wb = createBaseWorkbook('ใบบันทึกเวลารายสัปดาห์ (Weekly Timesheet)', 'Timesheet');
    const sh = buildStructuredSheet(wb, {
      sheetName: 'บันทึกเวลารายสัปดาห์',
      bannerTitle: 'ใบบันทึกเวลาทำงานรายสัปดาห์ (Weekly Work Schedule Timesheet)',
      bannerSubtitle: 'กรอกเวลาเข้า-ออก (รูปแบบทศนิยม 24 ชม. เช่น 8.5 = 08:30) และพักกลางวัน เพื่อคำนวณชั่วโมงปกติ/OT อัตโนมัติ',
      metaPairs: [
        ['ชื่อพนักงาน:', 'นายสมชาย ใจดี (EMP-001)'], ['รอบสัปดาห์:', '8 – 14 ธ.ค. 2569'],
        ['แผนก / ตำแหน่ง:', 'ฝ่ายปฏิบัติการ / เจ้าหน้าที่อาวุโส'], ['อัตราค่าจ้าง/ชม. (฿):', 180],
      ],
      columns: [
        { header: 'วัน / วันที่', width: 18, align: 'center' },
        { header: 'เข้างาน (ชม.)', width: 12, align: 'center', numFmt: '0.00', isInput: true },
        { header: 'พัก (ชม.)', width: 10, align: 'center', numFmt: '0.00', isInput: true },
        { header: 'ออกงาน (ชม.)', width: 12, align: 'center', numFmt: '0.00', isInput: true },
        { header: 'รวมทำงาน', width: 11, align: 'right', numFmt: '0.00', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'ชม.ปกติ (≤8)', width: 12, align: 'right', numFmt: '0.00', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'ชม. OT (>8)', width: 11, align: 'right', numFmt: '0.00', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'ค่าแรงรวม (฿)', width: 14, align: 'right', numFmt: '#,##0.00', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'หมายเหตุงาน', width: 22, isInput: true },
      ],
      rows: [
        ['จันทร์ 08/12', 8.5, 1, 17.5, 'งานประจำ & ประชุมทีม'],
        ['อังคาร 09/12', 8.5, 1, 19.0, 'OT เร่งสรุปรายงาน'],
        ['พุธ 10/12', 8.5, 1, 17.5, 'งานประจำ'],
        ['พฤหัสฯ 11/12', 8.5, 1, 18.5, 'OT ตรวจรับสินค้า'],
        ['ศุกร์ 12/12', 8.5, 1, 17.5, 'สรุปงานประจำสัปดาห์'],
        ['เสาร์ 13/12', 9.0, 1, 13.0, 'OT วันเสาร์ครึ่งวัน'],
        ['อาทิตย์ 14/12', 0, 0, 0, 'วันหยุดประจำสัปดาห์'],
      ].map(([day, tin, brk, tout, note], i) => {
        const r = 8 + i; // 4 metaPairs -> headerRow = 7, firstDataRow = 8
        const isSat = i === 5;
        return [
          day, tin, brk, tout,
          fx(`MAX(0,D${r}-B${r}-C${r})`),
          isSat ? 0 : fx(`MIN(8,E${r})`),
          isSat ? fx(`E${r}`) : fx(`MAX(0,E${r}-8)`),
          fx(`F${r}*$F$5+G${r}*$F$5*1.5`),
          note,
        ];
      }),
      totalLabel: 'รวมทั้งสัปดาห์',
      signatures: [
        { role: 'พนักงานผู้บันทึก', line: '...................................' },
        { role: 'หัวหน้างาน (ผู้อนุมัติ)', line: '...................................' },
      ],
    }, t);
    sh.ws.getCell('F5').numFmt = '#,##0.00';
    addGuideSheet(wb, {
      title: 'Weekly Work Schedule Timesheet',
      category: 'Timesheet & Attendance',
      description: 'ใบบันทึกเวลาทำงานรายสัปดาห์ 7 วัน คำนวณชั่วโมงปกติ, OT 1.5x และค่าแรงรวมอัตโนมัติพร้อมช่องลงนาม',
      sheetOverview: [[sh.ws.name, 'บันทึกเวลาเข้า-ออก จันทร์–อาทิตย์ พร้อมคำนวณค่าแรง']],
      formulasUsed: [['=MAX(0,Out-In-Break)', 'คำนวณชั่วโมงทำงานสุทธิต่อวัน'], ['=F*$F$5+G*$F$5*1.5', 'คำนวณค่าแรงปกติ + OT 1.5 เท่า']],
    }, t);
    return out('Weekly_Work_Schedule_Timesheet.xlsx', await finalizeWorkbook(wb));
  }

  // 2. ts-multi-employee: Multi-Employee Weekly Timesheet
  if (id === 'ts-multi-employee') {
    const wb = createBaseWorkbook('ใบบันทึกเวลาทีมหลายคนรายสัปดาห์', 'Timesheet');
    const sh = buildStructuredSheet(wb, {
      sheetName: 'รวมเวลาทีมรายสัปดาห์',
      bannerTitle: 'ตารางบันทึกเวลาทำงานพนักงานหลายคนรายสัปดาห์ (Multi-Employee Weekly)',
      bannerSubtitle: 'สรุปชั่วโมงทำงาน จ.–อา., ชั่วโมงปกติ (≤40), OT (1.5x) และยอดจ่ายรวมทั้งแผนกในหน้าเดียว',
      columns: [
        { header: 'รหัส', width: 9, align: 'center' },
        { header: 'ชื่อ-สกุลพนักงาน', width: 22 },
        { header: 'แผนก', width: 12, align: 'center' },
        { header: 'จ.', width: 6, align: 'center', isInput: true },
        { header: 'อ.', width: 6, align: 'center', isInput: true },
        { header: 'พ.', width: 6, align: 'center', isInput: true },
        { header: 'พฤ.', width: 6, align: 'center', isInput: true },
        { header: 'ศ.', width: 6, align: 'center', isInput: true },
        { header: 'ส.', width: 6, align: 'center', isInput: true },
        { header: 'อา.', width: 6, align: 'center', isInput: true },
        { header: 'ปกติ', width: 8, align: 'right', numFmt: '0.0', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'OT', width: 8, align: 'right', numFmt: '0.0', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'เรท/ชม.', width: 10, align: 'right', numFmt: '#,##0', isInput: true },
        { header: 'ยอดจ่ายรวม (฿)', width: 14, align: 'right', numFmt: '#,##0.00', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
      ],
      rows: [
        ['E-01', 'นายสมชาย ใจดี', 'ผลิต', 8, 9, 8, 9, 8, 4, 0, 140],
        ['E-02', 'น.ส.นภัสสร เพชรแท้', 'ผลิต', 8, 8, 8, 8, 8, 4, 0, 135],
        ['E-03', 'นายกิตติพงษ์ ช่างเก่ง', 'ซ่อมบำรุง', 8, 10, 8, 8, 9, 6, 0, 180],
        ['E-04', 'น.ส.กมลชนก ทองดี', 'คลังสินค้า', 8, 8, 9, 8, 8, 0, 0, 130],
        ['E-05', 'นายวรเมธ แข็งแรง', 'จัดส่ง', 9, 9, 8, 8, 8, 4, 0, 125],
        ['E-06', 'น.ส.ปิยะนุช มากมี', 'QC', 8, 8, 8, 8, 8, 0, 0, 150],
        ['E-07', 'นายธนพล ศรีวิชัย', 'คลังสินค้า', 8, 8, 8, 9, 8, 4, 0, 130],
        ['E-08', 'น.ส.อารียา ใจงาม', 'แอดมิน', 8, 8, 8, 8, 8, 0, 0, 145],
      ].map((r, i) => {
        const rn = 5 + i;
        const rate = r[r.length - 1];
        return [...r.slice(0, -1), fx(`MIN(40,SUM(D${rn}:J${rn}))`), fx(`MAX(0,SUM(D${rn}:J${rn})-40)`), rate, fx(`K${rn}*M${rn}+L${rn}*M${rn}*1.5`)];
      }),
      totalLabel: 'รวมทั้งทีม (8 คน)',
      signatures: [{ role: 'หัวหน้าแผนก', line: '..........................' }, { role: 'ฝ่าย HR / Payroll', line: '..........................' }],
    }, t);
    addGuideSheet(wb, {
      title: 'Multi-Employee Weekly Timesheet',
      category: 'Timesheet & Attendance',
      description: 'สรุปชั่วโมงทำงานและค่าแรงพนักงานหลายคนในหน้าเดียว แยกชั่วโมงปกติ (≤40) และ OT 1.5x อัตโนมัติ',
      sheetOverview: [[sh.ws.name, 'ตารางชั่วโมงและค่าแรงทีม 8 คน (เพิ่มแถวได้ไม่จำกัด)']],
      formulasUsed: [['=MIN(40,SUM(D:J))', 'แยกชั่วโมงปกติไม่เกิน 40 ชม.'], ['=MAX(0,SUM(D:J)-40)', 'คำนวณชั่วโมง OT ส่วนเกิน']],
    }, t);
    return out('Multi_Employee_Weekly_Timesheet.xlsx', await finalizeWorkbook(wb));
  }

  // 3. ts-project-weekly
  if (id === 'ts-project-weekly') {
    const wb = createBaseWorkbook('ใบบันทึกเวลาตามโครงการรายสัปดาห์', 'Project Timesheet');
    const sh = buildStructuredSheet(wb, {
      sheetName: 'Project Weekly Log',
      bannerTitle: 'ใบบันทึกเวลาทำงานแยกตามโครงการ/งานย่อย (Project Weekly Timesheet)',
      bannerSubtitle: 'ติดตามชั่วโมงที่ใช้จริงแยกตามรหัสโครงการ เปรียบเทียบงบชั่วโมง (Budget Hours) อัตโนมัติ',
      columns: [
        { header: 'รหัสโครงการ', width: 12, align: 'center' },
        { header: 'ชื่อโครงการ / กิจกรรม', width: 26 },
        { header: 'งบชม./สัปดาห์', width: 12, align: 'right', numFmt: '0.0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'จ.', width: 6, align: 'center', isInput: true },
        { header: 'อ.', width: 6, align: 'center', isInput: true },
        { header: 'พ.', width: 6, align: 'center', isInput: true },
        { header: 'พฤ.', width: 6, align: 'center', isInput: true },
        { header: 'ศ.', width: 6, align: 'center', isInput: true },
        { header: 'รวมใช้จริง', width: 11, align: 'right', numFmt: '0.0', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'คงเหลือ (ชม.)', width: 12, align: 'right', numFmt: '0.0;-0.0;"-"', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'ต้นทุน/ชม.', width: 11, align: 'right', numFmt: '#,##0', isInput: true },
        { header: 'ต้นทุนรวม (฿)', width: 13, align: 'right', numFmt: '#,##0', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
      ],
      rows: [
        ['PRJ-A', 'ERP Module บัญชี & ภาษี', 16, 4, 4, 3, 4, 3, 450],
        ['PRJ-B', 'Web E-Commerce Redesign', 12, 2, 2, 3, 2, 2, 420],
        ['PRJ-C', 'ระบบแจ้งเตือน Push Notify', 8, 2, 2, 2, 1, 2, 480],
        ['INT-01', 'ประชุมภายใน & วางแผนทีม', 4, 0, 1, 0, 1, 1, 350],
      ].map((r, i) => {
        const rn = 5 + i;
        const rate = r[r.length - 1];
        return [...r.slice(0, -1), fx(`SUM(D${rn}:H${rn})`), fx(`C${rn}-I${rn}`), rate, fx(`I${rn}*K${rn}`)];
      }),
      totalLabel: 'รวมทุกโครงการ',
    }, t);
    addGuideSheet(wb, {
      title: 'Project Weekly Schedule Timesheet',
      category: 'Timesheet & Attendance',
      description: 'บันทึกชั่วโมงทำงานแยกตามรหัสโครงการ เปรียบเทียบงบชั่วโมงและคำนวณต้นทุนโครงการอัตโนมัติ',
      sheetOverview: [[sh.ws.name, 'ตารางชั่วโมงและต้นทุนรายโครงการ']],
      formulasUsed: [['=C-I', 'ส่วนต่างงบชั่วโมงคงเหลือ'], ['=I*K', 'คำนวณต้นทุนโครงการตามชั่วโมงจริง']],
    }, t);
    return out('Project_Weekly_Schedule_Timesheet.xlsx', await finalizeWorkbook(wb));
  }

  // 4. ts-construction
  if (id === 'ts-construction') {
    const wb = createBaseWorkbook('ใบบันทึกเวลาช่างก่อสร้างและหน้างาน', 'Construction Timesheet');
    const sh = buildStructuredSheet(wb, {
      sheetName: 'Construction Timesheet',
      bannerTitle: 'ใบบันทึกเวลาทำงานไซต์ก่อสร้าง (Construction Weekly Timesheet)',
      bannerSubtitle: 'คำนวณค่าแรงปกติ, OT 1.5x, OT วันหยุด 2x และเบี้ยเลี้ยงกะดึก/ค่าเสี่ยงภัยหน้างานอัตโนมัติ',
      metaPairs: [
        ['โครงการ / ไซต์งาน:', 'อาคารสำนักงานบางนา เฟส 2'], ['โฟร์แมนผู้คุมงาน:', 'นายประเสริฐ มั่นคง'],
        ['รอบจ่ายค่าแรง:', '8 – 14 ธ.ค. 2569'], ['ผู้รับเหมาหลัก:', 'บจก. สยามวิศวกรรม จำกัด'],
      ],
      columns: [
        { header: 'รหัสช่าง', width: 9, align: 'center' },
        { header: 'ชื่อ-สกุล', width: 20 },
        { header: 'ประเภทช่าง', width: 13, align: 'center' },
        { header: 'ชม.ปกติ', width: 9, align: 'right', numFmt: '0.0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'OT 1.5x', width: 9, align: 'right', numFmt: '0.0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'OT วันหยุด 2x', width: 12, align: 'right', numFmt: '0.0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'กะดึก (วัน)', width: 10, align: 'center', isInput: true },
        { header: 'ค่าแรง/ชม.', width: 11, align: 'right', numFmt: '#,##0', isInput: true },
        { header: 'ค่าเบี้ยเลี้ยง (฿)', width: 13, align: 'right', numFmt: '#,##0', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'ยอดรับสุทธิ (฿)', width: 14, align: 'right', numFmt: '#,##0.00', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
      ],
      rows: [
        ['CW-01', 'นายสมหมาย เก่งงาน', 'ช่างไฟฟ้า', 48, 6, 4, 2, 95],
        ['CW-02', 'นายบุญมี ใจซื่อ', 'ช่างปูน', 48, 4, 0, 0, 80],
        ['CW-03', 'นายวีระชัย ทองคำ', 'ช่างเชื่อม', 48, 8, 8, 3, 110],
        ['CW-04', 'นายมานะ อดทน', 'ช่างประปา', 44, 2, 0, 0, 85],
        ['CW-05', 'นายสุชาติ ขยันดี', 'กรรมกรทั่วไป', 48, 6, 4, 1, 60],
        ['CW-06', 'นายอำนาจ แข็งแกร่ง', 'ผู้ควบคุมเครน', 48, 10, 4, 2, 130],
      ].map(([code, name, trade, reg, ot15, ot2, night, rate], i) => {
        const r = 8 + i;
        return [
          code, name, trade, reg, ot15, ot2, night, rate,
          fx(`G${r}*150`),
          fx(`D${r}*H${r}+E${r}*H${r}*1.5+F${r}*H${r}*2+I${r}`),
        ];
      }),
      totalLabel: 'รวมค่าแรงไซต์งาน',
      footerNotes: ['เบี้ยเลี้ยงกะดึกคำนวณอัตโนมัติ 150 บาท/คืน (แก้ไขได้ในสูตรคอลัมน์ I)'],
      signatures: [{ role: 'โฟร์แมนผู้คุมงาน', line: '........................' }, { role: 'วิศวกรโครงการ (อนุมัติ)', line: '........................' }],
    }, t);
    addGuideSheet(wb, {
      title: 'Construction Weekly Timesheet',
      category: 'Timesheet & Attendance',
      description: 'ใบบันทึกเวลาและเบิกค่าแรงช่างหน้างานก่อสร้าง รองรับ OT 1.5x, วันหยุด 2x และเบี้ยเลี้ยงกะดึก',
      sheetOverview: [[sh.ws.name, 'ตารางคำนวณค่าแรงช่าง 6 รายการพร้อมช่องเซ็นอนุมัติ']],
      formulasUsed: [['=D*H+E*H*1.5+F*H*2+I', 'รวมค่าแรงปกติ + OT 1.5x + OT 2x + เบี้ยเลี้ยง']],
    }, t);
    return out('Construction_Weekly_Timesheet.xlsx', await finalizeWorkbook(wb));
  }

  // 5. ts-consultant (Billable vs Non-Billable)
  if (id === 'ts-consultant') {
    const wb = createBaseWorkbook('ใบบันทึกเวลาที่ปรึกษา (Billable Hours)', 'Consultant Timesheet');
    const sh = buildStructuredSheet(wb, {
      sheetName: 'Billable Hours Log',
      bannerTitle: 'ใบบันทึกชั่วโมงที่ปรึกษา / ฟรีแลนซ์ (Billable vs Non-Billable)',
      bannerSubtitle: 'แยกชั่วโมงเรียกเก็บเงินลูกค้า (Billable) กับงานภายใน เพื่อสรุปยอดวางบิลและ Utilization %',
      columns: [
        { header: 'วันที่', width: 12, align: 'center' },
        { header: 'ลูกค้า / บริษัท', width: 22 },
        { header: 'รายละเอียดงานที่ปรึกษา', width: 28 },
        { header: 'ประเภท (Billable?)', width: 16, align: 'center', isInput: true },
        { header: 'ชั่วโมง', width: 10, align: 'right', numFmt: '0.00', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'เรท/ชม. (฿)', width: 12, align: 'right', numFmt: '#,##0', isInput: true },
        { header: 'ยอดเรียกเก็บ (฿)', width: 15, align: 'right', numFmt: '#,##0.00', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
      ],
      rows: [
        ['2026-12-08', 'บจก. อัลฟ่า คอร์ป', 'วิเคราะห์โครงสร้างภาษีและวางแผน Payroll', 'Billable', 5.5, 2500],
        ['2026-12-08', 'งานภายใน (Internal)', 'เตรียม Proposal เสนอลูกค้าใหม่', 'Non-Billable', 2.0, 0],
        ['2026-12-09', 'บจก. อัลฟ่า คอร์ป', 'ออกแบบสูตร Dashboard Excel ผู้บริหาร', 'Billable', 6.5, 2500],
        ['2026-12-10', 'บจก. เบต้า เทรดดิ้ง', 'ตรวจประเมินระบบควบคุมสต็อกสินค้า', 'Billable', 7.0, 2800],
        ['2026-12-11', 'บจก. เบต้า เทรดดิ้ง', 'จัดทำรายงานสรุปและนำเสนอผู้บริหาร', 'Billable', 4.5, 2800],
        ['2026-12-11', 'งานภายใน (Internal)', 'ประชุมทีมประจำสัปดาห์และงานเอกสาร', 'Non-Billable', 2.5, 0],
        ['2026-12-12', 'บจก. แกมม่า กรุ๊ป', 'Workshop อบรมทีมบัญชี 3 ชม.', 'Billable', 4.0, 3200],
      ].map(([dt, client, desc, kind, hrs, rate], i) => {
        const r = 5 + i;
        return [dt, client, desc, kind, hrs, rate, fx(`IF(D${r}="Billable",E${r}*F${r},0)`)];
      }),
      totalLabel: 'รวมทั้งหมด',
    }, t);
    const q = quoteSheet(sh.ws.name);
    buildDashboardSheet(wb, {
      title: 'DASHBOARD — BILLABLE UTILIZATION & INVOICE SUMMARY',
      subtitle: 'สรุปชั่วโมงเรียกเก็บเงินลูกค้าและยอดวางบิลแยกตามบริษัท',
      cards: [
        { label: 'ชั่วโมง Billable', value: fx(`SUMIF(${q}!D5:D11,"Billable",${q}!E5:E11)`), numFmt: '0.0" ชม."', sub: 'Chargeable Hours', accent: 'FF059669' },
        { label: 'ชั่วโมง Non-Billable', value: fx(`SUMIF(${q}!D5:D11,"Non-Billable",${q}!E5:E11)`), numFmt: '0.0" ชม."', sub: 'Internal Hours', accent: 'FF64748B' },
        { label: 'Billable Ratio %', value: fx(`IFERROR(SUMIF(${q}!D5:D11,"Billable",${q}!E5:E11)/SUM(${q}!E5:E11),0)`), numFmt: '0.0%', sub: 'Target ≥ 75%', accent: 'FF0284C7' },
        { label: 'ยอดวางบิลรวม (ก่อน VAT)', value: fx(`SUM(${q}!G5:G11)`), numFmt: '#,##0" ฿"', sub: 'Total Invoiceable', accent: 'FFD97706' },
      ],
      summarySectionTitle: 'สรุปยอดวางบิลแยกรายลูกค้า',
      summaryHeaders: ['ลูกค้า', 'ชม.รวม', 'ยอดก่อน VAT (฿)', 'VAT 7% (฿)', 'ยอดรวมสุทธิ (฿)'],
      summaryRows: ['บจก. อัลฟ่า คอร์ป', 'บจก. เบต้า เทรดดิ้ง', 'บจก. แกมม่า กรุ๊ป'].map((cl, i) => [
        cl,
        fx(`SUMIF(${q}!B5:B11,"${cl}",${q}!E5:E11)`),
        fx(`SUMIF(${q}!B5:B11,"${cl}",${q}!G5:G11)`),
        fx(`ROUND(C${10 + i}*0.07,2)`),
        fx(`C${10 + i}+D${10 + i}`),
      ]),
      summaryAligns: ['left', 'right', 'right', 'right', 'right'],
      summaryNumFmts: [undefined, '0.00', '#,##0.00', '#,##0.00', '#,##0.00'],
      summaryTotalRow: ['รวมวางบิลทั้งหมด', fx('SUM(B10:B12)'), fx('SUM(C10:C12)'), fx('SUM(D10:D12)'), fx('SUM(E10:E12)')],
    }, t);
    wb.worksheets[1].orderNo = 0;
    addGuideSheet(wb, {
      title: 'Consultant Billable Hours Timesheet',
      category: 'Timesheet & Attendance',
      description: 'ใบบันทึกเวลาที่ปรึกษาแยก Billable / Non-Billable พร้อม Dashboard สรุปยอดวางบิลรวม VAT 7%',
      sheetOverview: [['Dashboard สรุปผล', 'สรุป Billable % และยอดวางบิลรายลูกค้า'], [sh.ws.name, 'บันทึกชั่วโมงงานรายวัน']],
      formulasUsed: [['=IF(D="Billable",E*F,0)', 'คำนวณยอดเรียกเก็บเฉพาะงาน Billable'], ['=SUMIF(Client,...)', 'รวมยอดวางบิลรายบริษัทอัตโนมัติ']],
    }, t);
    return out('Consultant_Billable_Hours_Timesheet.xlsx', await finalizeWorkbook(wb));
  }

  // 6. ts-biweekly (14 days!)
  if (id === 'ts-biweekly') {
    const wb = createBaseWorkbook('ใบบันทึกเวลาราย 2 สัปดาห์ (Bi-Weekly 14 วัน)', 'Bi-Weekly Timesheet');
    const dayNames = ['จันทร์', 'อังคาร', 'พุธ', 'พฤหัสฯ', 'ศุกร์', 'เสาร์', 'อาทิตย์'];
    const sh = buildStructuredSheet(wb, {
      sheetName: 'Bi-Weekly 14 วัน',
      bannerTitle: 'ใบบันทึกเวลาทำงานรายปักษ์ / 2 สัปดาห์ (Bi-Weekly 14 Days)',
      bannerSubtitle: 'เหมาะกับรอบจ่ายค่าจ้างทุก 14 วัน คำนวณชั่วโมงปกติ, OT 1.5x และยอดจ่ายสุทธิอัตโนมัติ',
      metaPairs: [
        ['พนักงาน:', 'น.ส.สุนิสา รุ่งเรือง (EMP-014)'], ['งวดวันที่:', '1 – 14 ธ.ค. 2569 (14 วัน)'],
        ['แผนก:', 'บริการลูกค้า / Call Center'], ['อัตราค่าจ้าง/ชม. (฿):', 160],
      ],
      columns: [
        { header: 'สัปดาห์', width: 9, align: 'center' },
        { header: 'วัน / วันที่', width: 16, align: 'center' },
        { header: 'เข้างาน', width: 10, align: 'center', numFmt: '0.00', isInput: true },
        { header: 'พัก (ชม.)', width: 9, align: 'center', numFmt: '0.00', isInput: true },
        { header: 'ออกงาน', width: 10, align: 'center', numFmt: '0.00', isInput: true },
        { header: 'ชม.ปกติ', width: 10, align: 'right', numFmt: '0.00', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'ชม. OT', width: 10, align: 'right', numFmt: '0.00', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'รวม (ชม.)', width: 10, align: 'right', numFmt: '0.00', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'ค่าแรง (฿)', width: 13, align: 'right', numFmt: '#,##0.00', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
      ],
      rows: Array.from({ length: 14 }, (_, i) => {
        const wk = i < 7 ? 'W1' : 'W2';
        const dow = i % 7;
        const isOff = dow >= 5;
        const tin = isOff ? 0 : 9;
        const brk = isOff ? 0 : 1;
        const tout = isOff ? 0 : i === 2 || i === 9 ? 19.5 : 18;
        const r = 8 + i;
        return [
          wk,
          `${dayNames[dow]} ${String(i + 1).padStart(2, '0')}/12`,
          tin, brk, tout,
          fx(`MIN(8,MAX(0,E${r}-C${r}-D${r}))`),
          fx(`MAX(0,E${r}-C${r}-D${r}-8)`),
          fx(`F${r}+G${r}`),
          fx(`F${r}*$F$5+G${r}*$F$5*1.5`),
        ];
      }),
      totalLabel: 'รวม 14 วัน',
      signatures: [{ role: 'พนักงาน', line: '.........................' }, { role: 'ผู้อนุมัติ', line: '.........................' }],
    }, t);
    sh.ws.getCell('F5').numFmt = '#,##0.00';
    addGuideSheet(wb, {
      title: 'Bi-Weekly Work Timesheet (14 Days)',
      category: 'Timesheet & Attendance',
      description: 'ใบบันทึกเวลาราย 2 สัปดาห์ (14 แถวครบ W1–W2) พร้อมสูตรแยก OT 1.5x และยอดจ่ายสุทธิ',
      sheetOverview: [[sh.ws.name, 'บันทึกเวลา 14 วันครบ 2 สัปดาห์']],
      formulasUsed: [['=MIN(8,MAX(0,Out-In-Break))', 'ชั่วโมงปกติไม่เกิน 8 ชม./วัน'], ['=F*$F$5+G*$F$5*1.5', 'คำนวณค่าแรงสุทธิรายวัน']],
    }, t);
    return out('BiWeekly_Work_Timesheet.xlsx', await finalizeWorkbook(wb));
  }

  // 7. ts-lunch-break (Lunch + 2 Breaks deduction!)
  if (id === 'ts-lunch-break') {
    const wb = createBaseWorkbook('ใบบันทึกเวลาพร้อมหักพักเที่ยงและเบรก', 'Lunch Break Timesheet');
    const sh = buildStructuredSheet(wb, {
      sheetName: 'Timesheet + หักเวลาพัก',
      bannerTitle: 'ใบบันทึกเวลาทำงานพร้อมหักพักเที่ยง + เบรกเช้า/บ่าย (Lunch & Breaks)',
      bannerSubtitle: 'กรอกเวลาพักเป็นนาที ระบบหักลบพักเที่ยงและเบรก 2 รอบเพื่อหาชั่วโมงทำงานจริงสุทธิอัตโนมัติ',
      columns: [
        { header: 'วัน / วันที่', width: 16, align: 'center' },
        { header: 'เข้างาน (ชม.)', width: 12, align: 'center', numFmt: '0.00', isInput: true },
        { header: 'ออกงาน (ชม.)', width: 12, align: 'center', numFmt: '0.00', isInput: true },
        { header: 'เบรกเช้า (นาที)', width: 13, align: 'center', numFmt: '0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'พักเที่ยง (นาที)', width: 13, align: 'center', numFmt: '0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'เบรกบ่าย (นาที)', width: 13, align: 'center', numFmt: '0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'รวมพัก (ชม.)', width: 12, align: 'right', numFmt: '0.00', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'ทำงานสุทธิ (ชม.)', width: 14, align: 'right', numFmt: '0.00', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'OT เกิน 8 ชม.', width: 12, align: 'right', numFmt: '0.00', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
      ],
      rows: [
        ['จันทร์ 08/12', 8.0, 17.5, 15, 60, 15],
        ['อังคาร 09/12', 8.0, 18.5, 15, 60, 15],
        ['พุธ 10/12', 8.0, 17.5, 15, 60, 15],
        ['พฤหัสฯ 11/12', 8.0, 19.0, 15, 60, 15],
        ['ศุกร์ 12/12', 8.0, 17.5, 15, 60, 15],
        ['เสาร์ 13/12', 8.5, 13.0, 15, 0, 0],
        ['อาทิตย์ 14/12', 0, 0, 0, 0, 0],
      ].map(([day, tin, tout, b1, lunch, b2], i) => {
        const r = 5 + i;
        return [day, tin, tout, b1, lunch, b2, fx(`ROUND((D${r}+E${r}+F${r})/60,2)`), fx(`MAX(0,C${r}-B${r}-G${r})`), fx(`MAX(0,H${r}-8)`)];
      }),
      totalLabel: 'รวมทั้งสัปดาห์',
    }, t);
    addGuideSheet(wb, {
      title: 'Timesheet With Lunch & Breaks',
      category: 'Timesheet & Attendance',
      description: 'หักเวลาเบรกเช้า พักเที่ยง และเบรกบ่าย (หน่วยนาที) อัตโนมัติเพื่อคำนวณชั่วโมงทำงานสุทธิอย่างแม่นยำ',
      sheetOverview: [[sh.ws.name, 'ตารางคำนวณหักพักเที่ยงและเบรก 2 รอบ']],
      formulasUsed: [['=ROUND((D+E+F)/60,2)', 'แปลงเวลาพักรวมจากนาทีเป็นชั่วโมง'], ['=MAX(0,Out-In-BreakHrs)', 'ชั่วโมงทำงานสุทธิหลังหักพักทั้งหมด']],
    }, t);
    return out('Timesheet_With_Lunch_Breaks.xlsx', await finalizeWorkbook(wb));
  }

  // 8. ts-monthly (31 days!)
  if (id === 'ts-monthly') {
    const wb = createBaseWorkbook('ใบบันทึกเวลารายเดือน (31 วัน)', 'Monthly Timesheet');
    const sh = buildStructuredSheet(wb, {
      sheetName: 'บันทึกเวลารายเดือน 31 วัน',
      bannerTitle: 'ใบบันทึกเวลาทำงานประจำเดือน (Monthly Attendance Timesheet — 31 วัน)',
      bannerSubtitle: 'ครบ 31 วันประจำเดือน ธ.ค. 2569 สรุปวันมาทำงาน, วันลา, สาย และ OT รวมทั้งเดือนอัตโนมัติ',
      metaPairs: [
        ['พนักงาน:', 'นายภาคิน พัฒนากุล (EMP-022)'], ['เดือน / ปี:', 'ธันวาคม 2569 (31 วัน)'],
        ['แผนก:', 'บัญชีและการเงิน'], ['เงินเดือนฐาน (฿):', 32000],
      ],
      columns: [
        { header: 'วันที่', width: 10, align: 'center' },
        { header: 'สถานะวัน', width: 13, align: 'center', isInput: true },
        { header: 'เข้างาน', width: 10, align: 'center', numFmt: '0.00', isInput: true },
        { header: 'ออกงาน', width: 10, align: 'center', numFmt: '0.00', isInput: true },
        { header: 'พัก (ชม.)', width: 9, align: 'center', numFmt: '0.00', isInput: true },
        { header: 'สาย (นาที)', width: 10, align: 'center', numFmt: '0', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'ชม.ปกติ', width: 10, align: 'right', numFmt: '0.00', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'ชม. OT', width: 10, align: 'right', numFmt: '0.00', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'หมายเหตุ', width: 20, isInput: true },
      ],
      rows: Array.from({ length: 31 }, (_, i) => {
        const d = i + 1;
        const r = 8 + i;
        const isWeekend = d % 7 === 5 || d % 7 === 6;
        const isHoliday = d === 5 || d === 10 || d === 31;
        const isLeave = d === 18;
        const st = isHoliday ? 'นักขัตฤกษ์' : isWeekend ? 'วันหยุด' : isLeave ? 'ลาพักร้อน' : 'มาทำงาน';
        const tin = st === 'มาทำงาน' ? (d === 9 ? 9.25 : 8.5) : 0;
        const tout = st === 'มาทำงาน' ? (d === 15 || d === 28 ? 19.5 : 17.5) : 0;
        const brk = st === 'มาทำงาน' ? 1 : 0;
        return [
          `${String(d).padStart(2, '0')}/12/69`,
          st, tin, tout, brk,
          fx(`IF(B${r}="มาทำงาน",MAX(0,ROUND((C${r}-9)*60,0)),0)`),
          fx(`IF(B${r}="มาทำงาน",MIN(8,MAX(0,D${r}-C${r}-E${r})),0)`),
          fx(`IF(B${r}="มาทำงาน",MAX(0,D${r}-C${r}-E${r}-8),0)`),
          isHoliday ? 'วันหยุดราชการ' : isLeave ? 'อนุมัติแล้ว' : '',
        ];
      }),
      totalLabel: 'รวมทั้งเดือน (31 วัน)',
      signatures: [{ role: 'พนักงาน', line: '........................' }, { role: 'หัวหน้าแผนก / HR', line: '........................' }],
    }, t);
    sh.ws.getCell('F5').numFmt = '#,##0';
    addGuideSheet(wb, {
      title: 'Monthly Attendance Timesheet (31 Days)',
      category: 'Timesheet & Attendance',
      description: 'บันทึกเวลาเข้า-ออกครบ 31 วันต่อเดือน พร้อมสูตรคำนวณนาทีสาย, ชั่วโมงปกติ และ OT รวมทั้งเดือน',
      sheetOverview: [[sh.ws.name, 'ตารางเวลาทำงาน 31 วันเต็มเดือน']],
      formulasUsed: [['=MAX(0,ROUND((In-9)*60,0))', 'คำนวณนาทีที่มาสายหลัง 09:00 น.'], ['=MAX(0,Out-In-Break-8)', 'คำนวณ OT อัตโนมัติ']],
    }, t);
    return out('Monthly_Attendance_Timesheet.xlsx', await finalizeWorkbook(wb));
  }

  // 9. ts-volunteer (Target vs Actual Remaining Hours)
  if (id === 'ts-volunteer') {
    const wb = createBaseWorkbook('ใบบันทึกเวลาจิตอาสา (Volunteer Hours)', 'Volunteer Timesheet');
    const sh = buildStructuredSheet(wb, {
      sheetName: 'บันทึกชั่วโมงจิตอาสา',
      bannerTitle: 'ใบบันทึกชั่วโมงจิตอาสา / กยศ. / CSR (Volunteer Monthly Timesheet)',
      bannerSubtitle: 'เปรียบเทียบชั่วโมงเป้าหมาย (36 ชม.) กับชั่วโมงสะสมจริง และคำนวณชั่วโมงคงเหลืออัตโนมัติ',
      metaPairs: [
        ['ชื่ออาสาสมัคร:', 'น.ส.กัญญารัตน์ ใจบุญ'], ['หน่วยงาน / มูลนิธิ:', 'มูลนิธิพัฒนาชุมชนไทย'],
        ['เป้าหมายชั่วโมงสะสม:', 36], ['ผู้ประสานงาน:', 'คุณอภิชาติ เมตตา'],
      ],
      columns: [
        { header: 'ครั้งที่', width: 8, align: 'center' },
        { header: 'วันที่กิจกรรม', width: 13, align: 'center' },
        { header: 'ชื่อกิจกรรมจิตอาสา', width: 32 },
        { header: 'สถานที่', width: 20 },
        { header: 'ชั่วโมงที่ทำ', width: 12, align: 'right', numFmt: '0.0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'สะสม (ชม.)', width: 12, align: 'right', numFmt: '0.0', isFormula: true },
        { header: 'ขาดอีก (ชม.)', width: 12, align: 'right', numFmt: '0.0', isFormula: true },
        { header: '% สำเร็จเป้า', width: 12, align: 'right', numFmt: '0.0%', isFormula: true },
        { header: 'ผู้รับรอง', width: 14, align: 'center' },
      ],
      rows: [
        [1, '2026-11-05', 'บริจาคโลหิตและช่วยคัดกรองผู้บริจาค', 'สภากาชาดไทย', 6, 'พญ.สุภาพร'],
        [2, '2026-11-12', 'ปลูกป่าชายเลนฟื้นฟูระบบนิเวศ', 'บางปู สมุทรปราการ', 8, 'คุณอภิชาติ'],
        [3, '2026-11-21', 'สอนพิเศษคอมพิวเตอร์เบื้องต้นเยาวชน', 'โรงเรียนชุมชน 2', 6, 'ครูวิมล'],
        [4, '2026-12-01', 'จัดเตรียมถุงยังชีพและคัดแยกสิ่งของ', 'ศูนย์อาสากรุงเทพฯ', 7, 'คุณอภิชาติ'],
        [5, '2026-12-07', 'กิจกรรมทำความสะอาดวัดและสาธารณประโยชน์', 'วัดพระราม 9', 5, 'คุณสมศักดิ์'],
      ].map(([no, dt, act, loc, hrs, cert], i) => {
        const r = 8 + i;
        return [
          no, dt, act, loc, hrs,
          i === 0 ? fx(`E${r}`) : fx(`F${r - 1}+E${r}`),
          fx(`MAX(0,$B$5-F${r})`),
          fx(`IFERROR(F${r}/$B$5,0)`),
          cert,
        ];
      }),
      totalLabel: 'รวมชั่วโมงสะสม',
      signatures: [{ role: 'อาสาสมัครผู้บันทึก', line: '..........................' }, { role: 'ผู้รับรองชั่วโมง (มูลนิธิ)', line: '..........................' }],
    }, t);
    sh.ws.getCell('B5').numFmt = '0.0" ชม."';
    addGuideSheet(wb, {
      title: 'Volunteer Monthly Timesheet',
      category: 'Timesheet & Attendance',
      description: 'บันทึกชั่วโมงจิตอาสา/กยศ./CSR คำนวณยอดสะสม ชั่วโมงที่ยังขาด และ % เป้าหมายอัตโนมัติ',
      sheetOverview: [[sh.ws.name, 'ตารางสะสมชั่วโมงจิตอาสาพร้อมช่องผู้รับรอง']],
      formulasUsed: [['=MAX(0,$B$5-F)', 'คำนวณชั่วโมงที่ยังขาดจากเป้าหมาย'], ['=F/$B$5', 'คำนวณ % ความสำเร็จเป้าหมาย']],
    }, t);
    return out('Volunteer_Monthly_Timesheet.xlsx', await finalizeWorkbook(wb));
  }

  // 10. ts-daily (Daily Shift Work Timesheet)
  if (id === 'ts-daily') {
    const wb = createBaseWorkbook('ใบบันทึกเวลารายวันและกะงาน', 'Daily Shift Timesheet');
    const sh = buildStructuredSheet(wb, {
      sheetName: 'Daily Shift Log',
      bannerTitle: 'ใบบันทึกเวลาทำงานรายวันแบบละเอียด (Daily Shift Work Timesheet)',
      bannerSubtitle: 'ติดตามงานรายช่วงเวลาใน 1 วัน พร้อมคำนวณระยะเวลารายกิจกรรมและสัดส่วนเวลา (%)',
      metaPairs: [
        ['วันที่:', '2026-12-08 (วันอังคาร)'], ['กะการทำงาน:', 'กะเช้า (08:30 – 17:30)'],
        ['ชื่อพนักงาน:', 'นายณัฐพล ศรีสุข'], ['หัวหน้างาน:', 'นายธนกฤต วงศ์สวัสดิ์'],
      ],
      columns: [
        { header: 'ช่วงที่', width: 8, align: 'center' },
        { header: 'เริ่ม (ชม.)', width: 11, align: 'center', numFmt: '0.00', isInput: true },
        { header: 'สิ้นสุด (ชม.)', width: 11, align: 'center', numFmt: '0.00', isInput: true },
        { header: 'ระยะเวลา (ชม.)', width: 13, align: 'right', numFmt: '0.00', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'สัดส่วน (%)', width: 11, align: 'right', numFmt: '0.0%', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'หมวดกิจกรรม', width: 15, align: 'center' },
        { header: 'รายละเอียดงานที่ดำเนินการ', width: 32 },
        { header: 'ผลลัพธ์ / สถานะ', width: 14, align: 'center' },
      ],
      rows: [
        [1, 8.5, 9.0, 'ประชุม', 'Daily Standup อัปเดตงานทีมเช้า', 'เสร็จสิ้น'],
        [2, 9.0, 12.0, 'งานหลัก', 'พัฒนาระบบสร้างไฟล์ Excel อัตโนมัติ (API)', 'เสร็จสิ้น'],
        [3, 13.0, 15.0, 'งานหลัก', 'ทดสอบสูตร Excel และตรวจสอบความถูกต้อง', 'เสร็จสิ้น'],
        [4, 15.0, 16.5, 'สนับสนุน', 'ตอบ Ticket และช่วยเหลือผู้ใช้งานสาขา', 'เสร็จสิ้น'],
        [5, 16.5, 17.5, 'เอกสาร', 'อัปเดตเอกสารคู่มือและสรุปรายงานประจำวัน', 'เสร็จสิ้น'],
        [6, 17.5, 19.0, 'OT เร่งด่วน', 'Deploy ระบบขึ้น Production & Verify', 'เสร็จสิ้น'],
      ].map(([no, s, e, cat, desc, st], i) => {
        const r = 8 + i;
        return [no, s, e, fx(`MAX(0,C${r}-B${r})`), fx(`IFERROR(D${r}/SUM($D$8:$D$13),0)`), cat, desc, st];
      }),
      totalLabel: 'รวมชั่วโมงทั้งวัน',
    }, t);
    addGuideSheet(wb, {
      title: 'Daily Shift Work Timesheet',
      category: 'Timesheet & Attendance',
      description: 'บันทึกกิจกรรมรายช่วงเวลาใน 1 วัน คำนวณชั่วโมงและสัดส่วนเวลาแต่ละงานอัตโนมัติ',
      sheetOverview: [[sh.ws.name, 'ตาราง Time Blocking รายวัน']],
      formulasUsed: [['=MAX(0,End-Start)', 'คำนวณระยะเวลารายช่วงงาน'], ['=D/SUM($D$8:$D$13)', 'คำนวณสัดส่วนเวลาที่ใช้ (%)']],
    }, t);
    return out('Daily_Shift_Work_Timesheet.xlsx', await finalizeWorkbook(wb));
  }

  // 11. ts-cloud-auto (Cloud Project Timesheet Automation + Approval Workflow)
  if (id === 'ts-cloud-auto') {
    const wb = createBaseWorkbook('ระบบบันทึกเวลาคลาวด์และอนุมัติอัตโนมัติ', 'Cloud Timesheet Automation');
    const sh = buildStructuredSheet(wb, {
      sheetName: 'Timesheet Approval Log',
      bannerTitle: 'ระบบบันทึกเวลาโครงการและสถานะอนุมัติ (Cloud Timesheet Automation)',
      bannerSubtitle: 'ออกแบบสำหรับ Google Sheets / Excel Online รองรับสถานะ Draft → Pending → Approved พร้อม Dashboard',
      columns: [
        { header: 'TS ID', width: 9, align: 'center' },
        { header: 'พนักงาน', width: 19 },
        { header: 'รหัสโครงการ', width: 11, align: 'center' },
        { header: 'งวดสัปดาห์', width: 13, align: 'center' },
        { header: 'ชม.ปกติ', width: 9, align: 'right', numFmt: '0.0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'ชม. OT', width: 9, align: 'right', numFmt: '0.0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'เรท/ชม.', width: 10, align: 'right', numFmt: '#,##0', isInput: true },
        { header: 'ยอดเงินรวม (฿)', width: 14, align: 'right', numFmt: '#,##0.00', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'สถานะอนุมัติ', width: 13, align: 'center', isInput: true },
        { header: 'ผู้อนุมัติ', width: 13, align: 'center' },
      ],
      rows: [
        ['TS-101', 'นายธนกฤต วงศ์สวัสดิ์', 'PRJ-ERP', '2026-W49', 40, 2, 500, 'Approved', 'COO'],
        ['TS-102', 'น.ส.พิมพ์ชนก รัตนกุล', 'PRJ-ERP', '2026-W49', 40, 4, 420, 'Approved', 'PM'],
        ['TS-103', 'นายณัฐพล ศรีสุข', 'PRJ-WEB', '2026-W49', 40, 6, 480, 'Pending', 'PM'],
        ['TS-104', 'นายกิตติพงษ์ ช่างเก่ง', 'PRJ-CMMS', '2026-W49', 40, 0, 390, 'Approved', 'Eng Head'],
        ['TS-105', 'น.ส.อารียา ใจงาม', 'PRJ-ERP', '2026-W49', 38, 0, 350, 'Pending', 'PM'],
        ['TS-106', 'น.ส.วราภรณ์ สุขใจ', 'PRJ-WEB', '2026-W49', 40, 2, 300, 'Rejected', 'PM'],
        ['TS-107', 'นายสมชาย ใจดี', 'PRJ-CMMS', '2026-W49', 40, 4, 280, 'Draft', 'Eng Head'],
      ].map(([code, emp, prj, wk, reg, ot, rate, st, appr], i) => {
        const r = 5 + i;
        return [code, emp, prj, wk, reg, ot, rate, fx(`E${r}*G${r}+F${r}*G${r}*1.5`), st, appr];
      }),
      totalLabel: 'รวมทั้งหมด',
    }, t);
    const q = quoteSheet(sh.ws.name);
    buildDashboardSheet(wb, {
      title: 'DASHBOARD — TIMESHEET APPROVAL WORKFLOW',
      subtitle: 'สรุปสถานะการอนุมัติและยอดพร้อมจ่าย Payroll อัตโนมัติ',
      cards: [
        { label: 'อนุมัติแล้ว (Approved)', value: fx(`COUNTIF(${q}!I5:I11,"Approved")`), numFmt: '0" รายการ"', sub: 'Ready for Payroll', accent: 'FF059669' },
        { label: 'รออนุมัติ (Pending)', value: fx(`COUNTIF(${q}!I5:I11,"Pending")`), numFmt: '0" รายการ"', sub: 'Needs Review', accent: 'FFD97706' },
        { label: 'ยอดอนุมัติพร้อมจ่าย', value: fx(`SUMIF(${q}!I5:I11,"Approved",${q}!H5:H11)`), numFmt: '#,##0" ฿"', sub: 'Approved Payout', accent: 'FF0284C7' },
        { label: 'ส่งกลับแก้ไข / Draft', value: fx(`COUNTIF(${q}!I5:I11,"Rejected")+COUNTIF(${q}!I5:I11,"Draft")`), numFmt: '0" รายการ"', sub: 'Action Needed', accent: 'FFDC2626' },
      ],
      summarySectionTitle: 'สรุปตามสถานะการอนุมัติ (Approval Status Summary)',
      summaryHeaders: ['สถานะ', 'จำนวนใบ', 'ชม.ปกติรวม', 'ชม. OT รวม', 'มูลค่ารวม (฿)'],
      summaryRows: ['Approved', 'Pending', 'Rejected', 'Draft'].map((st) => [
        st,
        fx(`COUNTIF(${q}!I5:I11,"${st}")`),
        fx(`SUMIF(${q}!I5:I11,"${st}",${q}!E5:E11)`),
        fx(`SUMIF(${q}!I5:I11,"${st}",${q}!F5:F11)`),
        fx(`SUMIF(${q}!I5:I11,"${st}",${q}!H5:H11)`),
      ]),
      summaryAligns: ['center', 'center', 'right', 'right', 'right'],
      summaryNumFmts: [undefined, '0', '0.0', '0.0', '#,##0.00'],
      summaryTotalRow: ['รวมทั้งหมด', fx('SUM(B10:B13)'), fx('SUM(C10:C13)'), fx('SUM(D10:D13)'), fx('SUM(E10:E13)')],
    }, t);
    wb.worksheets[1].orderNo = 0;
    addGuideSheet(wb, {
      title: 'Cloud Project Timesheet Automation',
      category: 'Timesheet & Attendance',
      description: 'ระบบบันทึกเวลาและเวิร์กโฟลว์อนุมัติ (Draft/Pending/Approved/Rejected) พร้อม Dashboard สรุปยอดจ่ายจริง',
      sheetOverview: [['Dashboard สรุปผล', 'สรุปจำนวนใบและยอดเงินพร้อมจ่ายตามสถานะ'], [sh.ws.name, 'ตารางบันทึกเวลาและสถานะอนุมัติ']],
      formulasUsed: [['=SUMIF(Status,"Approved",Amount)', 'คำนวณเฉพาะยอดที่ได้รับอนุมัติแล้ว'], ['=E*G+F*G*1.5', 'คำนวณยอดปกติ + OT 1.5x']],
    }, t);
    return out('Cloud_Project_Timesheet_Automation.xlsx', await finalizeWorkbook(wb));
  }

  return null;
}
