import {
  PROJECT_MANAGEMENT_TEMPLATES,
  type ProjectManagementTemplate,
} from '../data/projectManagementTemplates.ts';
import {
  THEMES,
  addGuideSheet,
  buildDashboardSheet,
  buildStructuredSheet,
  colLetter,
  createBaseWorkbook,
  finalizeWorkbook,
  fx,
  generateValidDocxBuffer,
  quoteSheet,
  safeSheetName,
  setupPrintLandscape,
  styleBanner,
  styleDataRow,
  styleTableHeader,
  FONT_THAI,
} from './libraryExcelHelpers.ts';
import { XLSX_MIME, type GeneratedTemplateResult } from './libraryHrAndEmpBuilders.ts';

export const DOCX_MIME =
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

const PM_BY_ID = new Map<string, ProjectManagementTemplate>(
  PROJECT_MANAGEMENT_TEMPLATES.map((t) => [t.id, t])
);

const outXlsx = (filename: string, buffer: Buffer): GeneratedTemplateResult => ({
  filename,
  mimeType: XLSX_MIME,
  buffer,
});

function buildPmDocx(tpl: ProjectManagementTemplate): GeneratedTemplateResult {
  const specs: Record<
    string,
    {
      docCode: string;
      metaRows: Array<[string, string]>;
      sections: Array<{
        heading: string;
        paragraphs?: string[];
        table?: { headers: string[]; rows: string[][] };
      }>;
    }
  > = {
    'pm-17': {
      docCode: 'PM-PLN-2026-001',
      metaRows: [
        ['ชื่อโครงการ (Project Name)', 'โครงการพัฒนาระบบ ERP & Digital Workflow องค์กร'],
        ['ผู้จัดการโครงการ (PM)', 'นายธนกฤต วงศ์สวัสดิ์ | โทร. 081-234-5678'],
        ['ผู้สนับสนุนโครงการ (Sponsor)', 'นางสาวสุภาวดี เจริญกิจ (COO)'],
        ['ระยะเวลาดำเนินงาน', '1 ม.ค. 2569 – 30 มิ.ย. 2569 (6 เดือน / 26 สัปดาห์)'],
        ['งบประมาณที่อนุมัติ', '2,450,000 บาท (รวม Contingency 10%)'],
        ['เวอร์ชัน / วันที่จัดทำ', 'v1.0 — 8 ธันวาคม 2569'],
      ],
      sections: [
        {
          heading: '1. บทสรุปผู้บริหารและวัตถุประสงค์โครงการ (Executive Summary & Objectives)',
          paragraphs: [
            'เอกสารแผนโครงการฉบับนี้จัดทำขึ้นตามกรอบมาตรฐาน PMBOK เพื่อกำหนดทิศทาง ขอบเขต ตารางเวลา งบประมาณ บทบาททีมงาน และการบริหารความเสี่ยงให้ทุกหน่วยงานปฏิบัติไปในแนวทางเดียวกัน',
            'เป้าหมายหลัก: ลดระยะเวลาการทำงานเอกสารซ้ำซ้อนลง 45%, เชื่อมโยงข้อมูลบัญชี-คลังสินค้า-HR แบบเรียลไทม์ และเพิ่มความแม่นยำของรายงานผู้บริหารเป็น 99.5% ภายในไตรมาส 2/2569',
          ],
        },
        {
          heading: '2. ขอบเขตงานและผลส่งมอบหลัก (Scope & Key Deliverables)',
          table: {
            headers: ['รหัส WBS', 'เฟสงาน / ผลส่งมอบหลัก', 'ผู้รับผิดชอบ', 'กำหนดส่งมอบ'],
            rows: [
              ['1.0', 'Initiation & Project Charter (อนุมัติเริ่มโครงการ)', 'Project Manager', '15 ม.ค. 2569'],
              ['2.0', 'Requirement Analysis & System Blueprint (SRS)', 'Business Analyst', '15 ก.พ. 2569'],
              ['3.0', 'System Configuration, Development & Data Migration', 'Lead Engineer', '30 เม.ย. 2569'],
              ['4.0', 'User Acceptance Testing (UAT) & Training', 'QA & HR Lead', '31 พ.ค. 2569'],
              ['5.0', 'Go-Live, Hypercare & Project Handover', 'PM & Ops Team', '30 มิ.ย. 2569'],
            ],
          },
        },
        {
          heading: '3. แผนงบประมาณโครงการ (Budget Baseline)',
          table: {
            headers: ['หมวดงบประมาณ', 'งบประมาณ (บาท)', 'สัดส่วน (%)', 'หมายเหตุ'],
            rows: [
              ['ค่าซอฟต์แวร์และไลเซนส์คลาวด์', '850,000', '34.7%', 'สัญญารายปี 100 ผู้ใช้งาน'],
              ['ค่าที่ปรึกษาและพัฒนาระบบ', '980,000', '40.0%', 'แบ่งจ่าย 4 งวดตาม Milestone'],
              ['ค่าฮาร์ดแวร์และโครงสร้างพื้นฐาน', '240,000', '9.8%', 'เซิร์ฟเวอร์สำรอง & บาร์โค้ด'],
              ['ค่าฝึกอบรมและสื่อสารภายใน', '150,000', '6.1%', 'อบรม 5 รุ่นทั่วองค์กร'],
              ['งบสำรองฉุกเฉิน (Contingency)', '230,000', '9.4%', 'เบิกใช้เมื่อ CCB อนุมัติ'],
            ],
          },
        },
        {
          heading: '4. ความเสี่ยงหลักและแผนรับมือ (Top Risks & Mitigation)',
          table: {
            headers: ['รหัส', 'ความเสี่ยงที่อาจเกิดขึ้น', 'ระดับ', 'มาตรการป้องกัน / ลดผลกระทบ'],
            rows: [
              ['R-01', 'ข้อมูลเดิมไม่สมบูรณ์ก่อนย้ายระบบ', 'สูง', 'ทำ Data Cleansing ล่วงหน้า 3 สัปดาห์พร้อมสุ่มตรวจ 100%'],
              ['R-02', 'ผู้ใช้งานต่อต้านการเปลี่ยนระบบ', 'กลาง', 'แต่งตั้ง Change Champion ทุกแผนกและอบรมภาคปฏิบัติ'],
              ['R-03', 'ขยายขอบเขตงานกลางคัน (Scope Creep)', 'สูง', 'บังคับใช้แบบฟอร์ม Change Request ผ่าน CCB ทุกกรณี'],
            ],
          },
        },
      ],
    },
    'pm-33': {
      docCode: 'PM-CRF-2026-014',
      metaRows: [
        ['เลขที่คำขอเปลี่ยนแปลง (CR ID)', 'CR-2026-014'],
        ['ชื่อโครงการ', 'โครงการพัฒนาระบบ ERP & Digital Workflow'],
        ['ผู้ยื่นคำขอ (Requester)', 'นางสาวพิมพ์ชนก รัตนกุล (ฝ่ายบัญชีและการเงิน)'],
        ['วันที่ยื่นคำขอ', '8 ธันวาคม 2569'],
        ['ระดับความเร่งด่วน', 'สูง (High) — กระทบกำหนดส่งรายงานภาษี'],
        ['ประเภทการเปลี่ยนแปลง', '☑ ขอบเขตงาน (Scope)  ☑ ตารางเวลา  ☑ งบประมาณ'],
      ],
      sections: [
        {
          heading: '1. รายละเอียดการเปลี่ยนแปลงที่เสนอ (Description of Proposed Change)',
          paragraphs: [
            'ขอเพิ่มฟังก์ชันส่งออกรายงานภาษีหัก ณ ที่จ่าย (ภ.ง.ด.1 / ภ.ง.ด.3 / ภ.ง.ด.53) และไฟล์ e-Withholding Tax ในรูปแบบ Text/Excel ตามโครงสร้างล่าสุดของกรมสรรพากร พร้อมหน้าจอตรวจสอบเลขผู้เสียภาษีอัตโนมัติ',
          ],
        },
        {
          heading: '2. เหตุผลและความจำเป็นทางธุรกิจ (Business Justification)',
          paragraphs: [
            'ช่วยลดเวลาจัดทำและตรวจทานแบบยื่นภาษีประจำเดือนของฝ่ายบัญชีจาก 3 วันทำงาน เหลือไม่เกิน 2 ชั่วโมง ลดความเสี่ยงค่าปรับจากการกรอกข้อมูลคลาดเคลื่อน',
          ],
        },
        {
          heading: '3. การวิเคราะห์ผลกระทบ (Impact Analysis)',
          table: {
            headers: ['มิติที่ได้รับผลกระทบ', 'แผนเดิม (Baseline)', 'ผลกระทบจากการเปลี่ยนแปลง', 'ค่าใช้จ่าย / เวลาเพิ่ม'],
            rows: [
              ['ขอบเขตงาน (Scope)', 'รายงานบัญชีพื้นฐาน 8 ชุด', 'เพิ่มรายงานภาษี 4 ชุด + ตัวตรวจเลขผู้เสียภาษี', 'Medium Impact'],
              ['ตารางเวลา (Schedule)', 'UAT เสร็จ 31 พ.ค. 2569', 'ขยายเวลาพัฒนาและทดสอบส่วนภาษีเพิ่ม', '+7 วันทำการ'],
              ['งบประมาณ (Budget)', '2,450,000 บาท', 'ค่าพัฒนาและทดสอบเพิ่มเติม (เบิกจาก Contingency)', '+85,000 บาท'],
              ['ความเสี่ยง / คุณภาพ', 'ความเสี่ยงต่ำ', 'ต้องทดสอบร่วมกับระบบ e-Filing กรมสรรพากร', 'ต่ำ (ควบคุมได้)'],
            ],
          },
        },
        {
          heading: '4. มติคณะกรรมการควบคุมการเปลี่ยนแปลง (CCB Decision)',
          table: {
            headers: ['สถานะการพิจารณา', 'รายละเอียด / เงื่อนไขประกอบการอนุมัติ'],
            rows: [
              ['☐ อนุมัติ (Approved)', 'ดำเนินการได้ทันทีตามงบประมาณและเวลาที่ปรับปรุง'],
              ['☐ อนุมัติแบบมีเงื่อนไข', 'ระบุเงื่อนไข: ....................................................................'],
              ['☐ ชะลอไว้เฟสถัดไป (Deferred)', 'บรรจุเข้า Phase 2 หลัง Go-Live เรียบร้อยแล้ว'],
              ['☐ ไม่อนุมัติ (Rejected)', 'เหตุผล: ..........................................................................'],
            ],
          },
        },
      ],
    },
    'pm-51': {
      docCode: 'PM-BRIEF-2026-005',
      metaRows: [
        ['หัวข้อการนำเสนอ', 'Executive Brief: สรุปแผนและผลตอบแทนโครงการปี 2569'],
        ['ผู้นำเสนอ (Presenter)', 'ทีม PMO & ผู้จัดการโครงการ'],
        ['กลุ่มเป้าหมาย', 'คณะกรรมการบริหาร (Executive Board) / ผู้ถือหุ้น'],
        ['วันที่นำเสนอ', '8 ธันวาคม 2569 | เวลา 10:00 – 11:00 น.'],
      ],
      sections: [
        {
          heading: 'Slide 1–2: ภาพรวมและปัญหาที่ต้องการแก้ไข (Problem Statement & Vision)',
          paragraphs: [
            '• ปัญหาปัจจุบัน: ข้อมูลแยกส่วนกันใน 6 แผนก ทำให้ปิดงบช้ากว่าเป้าหมาย 5 วัน และเกิดสต็อกขาด/เกินเฉลี่ย 14% ต่อเดือน',
            '• วิสัยทัศน์โครงการ: สร้างศูนย์กลางข้อมูลเดียว (Single Source of Truth) ที่เชื่อมต่อทุกฝ่ายงานแบบอัตโนมัติภายใน 6 เดือน',
          ],
        },
        {
          heading: 'Slide 3–4: สรุปตัวเลขทางการเงินและความคุ้มค่า (Financial Highlights)',
          table: {
            headers: ['ตัวชี้วัดทางการเงิน', 'ค่าประมาณการ', 'เกณฑ์เป้าหมายบริษัท', 'ผลการประเมิน'],
            rows: [
              ['เงินลงทุนเริ่มต้น (CAPEX + OPEX ปี 1)', '2,450,000 บาท', '≤ 3,000,000 บาท', 'ผ่านเกณฑ์'],
              ['ผลประโยชน์สุทธิต่อปี (Cost Saving)', '1,680,000 บาท/ปี', '≥ 1,200,000 บาท/ปี', 'สูงกว่าเป้า +40%'],
              ['ผลตอบแทนการลงทุน (ROI 3 ปี)', '105.7%', '≥ 50%', 'คุ้มค่ามาก'],
              ['ระยะเวลาคืนทุน (Payback Period)', '17.5 เดือน', '≤ 24 เดือน', 'คืนทุนเร็ว'],
            ],
          },
        },
        {
          heading: 'Slide 5–6: ไทม์ไลน์หลักและมติที่ขออนุมัติ (Roadmap & Decisions Requested)',
          table: {
            headers: ['ไตรมาส', 'หมุดหมายสำคัญ (Key Milestones)', 'มติ / การสนับสนุนที่ต้องการจากผู้บริหาร'],
            rows: [
              ['Q1/2569', 'ลงนาม Charter & สรุป Requirements ครบทุกฝ่าย', 'อนุมัติงบลงทุน 2.45 ล้านบาท'],
              ['Q2/2569', 'พัฒนา เชื่อมต่อระบบ อบรม และ Go-Live', 'แต่งตั้งตัวแทนหัวหน้าแผนกเข้าทีม UAT'],
              ['Q3/2569', 'วัดผล KPI หลังใช้งาน 90 วัน & ปิดโครงการ', 'ทบทวนผลประหยัดต้นทุนรายไตรมาส'],
            ],
          },
        },
      ],
    },
    'pm-53': {
      docCode: 'PM-REQ-2026-009',
      metaRows: [
        ['รหัสข้อเสนอโครงการ', 'PROP-2026-009'],
        ['ชื่อโครงการที่เสนอ', 'โครงการระบบแจ้งเตือนซ่อมบำรุงเครื่องจักรเชิงป้องกัน (Smart CMMS)'],
        ['หน่วยงานที่เสนอ', 'ฝ่ายวิศวกรรมและซ่อมบำรุง (Plant Engineering)'],
        ['ผู้เสนอโครงการ', 'นายกิตติพงษ์ ช่างเก่ง (ผู้จัดการฝ่ายวิศวกรรม)'],
        ['วันที่ยื่นข้อเสนอ', '8 ธันวาคม 2569'],
        ['งบประมาณโดยประมาณ', '680,000 บาท (ระยะเวลาดำเนินงาน 4 เดือน)'],
      ],
      sections: [
        {
          heading: '1. วัตถุประสงค์และเหตุผลในการริเริ่มโครงการ (Business Case)',
          paragraphs: [
            'ในช่วง 12 เดือนที่ผ่านมา เครื่องจักรสายการผลิตหลักเกิดเหตุหยุดชะงักฉุกเฉิน (Unplanned Downtime) รวม 142 ชั่วโมง ส่งผลให้สูญเสียกำลังการผลิตมูลค่ากว่า 1.4 ล้านบาท/ปี การนำระบบ Preventive Maintenance มาใช้จะช่วยลด Downtime ลงอย่างน้อย 55%',
          ],
        },
        {
          heading: '2. ความสอดคล้องกับยุทธศาสตร์องค์กร (Strategic Alignment)',
          table: {
            headers: ['ยุทธศาสตร์หลัก', 'ระดับความสอดคล้อง', 'ตัวชี้วัดความสำเร็จ (KPI)'],
            rows: [
              ['Operational Excellence (ลดต้นทุนผลิต)', 'สูงมาก (5/5)', 'ลด Unplanned Downtime ≥ 55%'],
              ['Digital Transformation', 'สูง (4/5)', 'ลดงานกระดาษใบแจ้งซ่อม 90%'],
              ['Safety & ISO Compliance', 'สูงมาก (5/5)', 'ผ่านการตรวจ ISO 9001 / 45001 100%'],
            ],
          },
        },
        {
          heading: '3. ประมาณการทรัพยากรและงบประมาณเบื้องต้น (High-Level Resources)',
          table: {
            headers: ['รายการ', 'จำนวน / ระยะเวลา', 'งบประมาณ (บาท)'],
            rows: [
              ['ระบบซอฟต์แวร์ CMMS & QR Code Asset Tag', '1 ระบบ / 150 เครื่องจักร', '380,000'],
              ['แท็บเล็ตสำหรับช่างหน้างาน', '6 เครื่อง', '120,000'],
              ['ค่าติดตั้ง ฐานข้อมูลอะไหล่ และอบรมช่าง', '4 เดือน', '130,000'],
              ['งบสำรอง (Contingency ~8%)', 'ตลอดโครงการ', '50,000'],
            ],
          },
        },
      ],
    },
  };

  const s = specs[tpl.id] || specs['pm-17'];
  const buf = generateValidDocxBuffer({
    title: tpl.title,
    subtitle: `${tpl.subGroup} — ${tpl.recommendedFor}`,
    docCode: s.docCode,
    metaRows: s.metaRows,
    sections: s.sections,
  });
  return { filename: tpl.filename, mimeType: DOCX_MIME, buffer: buf };
}

export async function buildPmTemplate(id: string): Promise<GeneratedTemplateResult | null> {
  const tpl = PM_BY_ID.get(id);
  if (!tpl) return null;

  if (tpl.filename.toLowerCase().endsWith('.docx')) {
    return buildPmDocx(tpl);
  }

  const t = THEMES.pm;
  const wb = createBaseWorkbook(tpl.title, tpl.subGroup);
  const metaHeader = `${tpl.subGroup} | สำหรับ: ${tpl.recommendedFor} | แก้ไขช่องสีครีม สูตรคำนวณอัตโนมัติ`;

  const finish = async (
    sheets: Array<[string, string]>,
    formulas: Array<[string, string]>
  ): Promise<GeneratedTemplateResult> => {
    addGuideSheet(
      wb,
      {
        title: tpl.title,
        category: `${tpl.category} › ${tpl.subGroup}`,
        description: tpl.description,
        sheetOverview: sheets,
        formulasUsed: formulas,
        tips: tpl.keyFeatures.concat([
          'กด Ctrl + P เพื่อพิมพ์รายงานขนาด A4 แนวนอน ระบบจัด Fit to 1 Page Wide ไว้เรียบร้อยแล้ว',
        ]),
      },
      t
    );
    return outXlsx(tpl.filename, await finalizeWorkbook(wb));
  };

  // ---------- 1. GANTT / TIMELINE / MILESTONE (pm-1, pm-25, pm-50) ----------
  if (id === 'pm-1' || id === 'pm-25' || id === 'pm-50') {
    const isMilestone = id === 'pm-50';
    const ws = wb.addWorksheet(
      safeSheetName(wb, isMilestone ? 'แผนภูมิหมุดหมาย (Milestones)' : 'Gantt Timeline Chart'),
      { properties: { tabColor: { argb: t.primary } }, views: [{ state: 'frozen', xSplit: 6, ySplit: 6 }] }
    );
    const weeks = 12;
    const totalCols = 7 + weeks;
    ws.columns = [
      { width: 8 }, { width: 16 }, { width: 28 }, { width: 14 },
      { width: 8 }, { width: 8 }, { width: 10 },
      ...Array.from({ length: weeks }, () => ({ width: 5.2 })),
    ];
    styleBanner(ws, totalCols, tpl.title, metaHeader, t);
    ws.getRow(3).height = 8;

    // Meta row 4
    ws.mergeCells('A4:G4');
    const m1 = ws.getCell('A4');
    m1.value = 'โครงการ: ERP & Digital Transformation 2569  |  PM: นายธนกฤต วงศ์สวัสดิ์  |  หน่วยไทม์ไลน์: สัปดาห์ที่ 1–12';
    m1.font = { name: FONT_THAI, size: 9.5, bold: true, color: { argb: t.textOnSoft } };
    m1.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: t.softBg } };
    m1.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
    ws.mergeCells(`H4:${colLetter(totalCols)}4`);
    const m2 = ws.getCell('H4');
    m2.value = isMilestone ? '◆ = หมุดหมายสำคัญ (Milestone)' : '■ = ช่วงเวลาดำเนินงานอัตโนมัติจากสูตร';
    m2.font = { name: FONT_THAI, size: 9, bold: true, color: { argb: 'FFFFFFFF' } };
    m2.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: t.primary } };
    m2.alignment = { vertical: 'middle', horizontal: 'center' };
    ws.getRow(4).height = 22;
    ws.getRow(5).height = 6;

    const hdr = ws.getRow(6);
    const baseHeaders = ['รหัส', 'เฟสงาน', isMilestone ? 'หมุดหมายสำคัญ (Milestone)' : 'กิจกรรม / งานย่อย', 'ผู้รับผิดชอบ', 'เริ่ม (W)', isMilestone ? 'เสร็จจริง' : 'นาน (W)', '% เสร็จ'];
    baseHeaders.forEach((h, i) => { hdr.getCell(i + 1).value = h; });
    for (let w = 1; w <= weeks; w += 1) hdr.getCell(7 + w).value = `W${w}`;
    styleTableHeader(hdr, totalCols, t.secondary, t.borderAccent);

    const tasks: Array<[string, string, string, string, number, number, number]> = [
      ['T-01', '1. Initiation', 'อนุมัติ Project Charter & Kickoff', 'ธนกฤต', 1, 1, 1.0],
      ['T-02', '1. Initiation', 'แต่งตั้งคณะทำงาน & Stakeholder Map', 'สุภาวดี', 1, 2, 1.0],
      ['T-03', '2. Planning', 'เก็บความต้องการผู้ใช้งาน (SRS)', 'พิมพ์ชนก', 2, 2, 1.0],
      ['T-04', '2. Planning', 'ออกแบบสถาปัตยกรรมระบบ & UI', 'ณัฐพล', 3, 2, 0.9],
      ['T-05', '2. Planning', 'สรุปงบประมาณและแผนจัดซื้อ', 'วราภรณ์', 4, 1, 1.0],
      ['T-06', '3. Execution', 'พัฒนาโมดูลฐานข้อมูลและ API', 'ณัฐพล', 5, 3, 0.75],
      ['T-07', '3. Execution', 'พัฒนาหน้าจอ Dashboard & รายงาน', 'กิตติพงษ์', 6, 3, 0.6],
      ['T-08', '3. Execution', 'ทำความสะอาดและย้ายข้อมูลเดิม', 'พิมพ์ชนก', 7, 2, 0.45],
      ['T-09', '4. Testing', 'ทดสอบระบบรวม (SIT) และแก้บั๊ก', 'อารียา', 9, 2, 0.2],
      ['T-10', '4. Testing', 'ทดสอบยอมรับงาน (UAT) โดยผู้ใช้', 'สุภาวดี', 10, 1, 0.0],
      ['T-11', '5. Closing', 'ฝึกอบรมผู้ใช้งาน 5 รุ่น', 'วราภรณ์', 11, 1, 0.0],
      ['T-12', '5. Closing', 'Go-Live & ส่งมอบโครงการทางการ', 'ธนกฤต', 12, 1, 0.0],
    ];

    tasks.forEach((row, idx) => {
      const rNum = 7 + idx;
      const r = ws.getRow(rNum);
      row.forEach((val, ci) => { r.getCell(ci + 1).value = val; });
      for (let w = 1; w <= weeks; w += 1) {
        const cell = r.getCell(7 + w);
        cell.value = isMilestone
          ? fx(`IF(${w}=E${rNum},"◆","")`)
          : fx(`IF(AND(${w}>=E${rNum},${w}<E${rNum}+F${rNum}),"■","")`);
      }
      styleDataRow(r, totalCols, idx % 2 === 1, t, {
        alignments: ['center', 'left', 'left', 'center', 'center', 'center', 'right', ...Array(weeks).fill('center')],
        numFmts: [undefined, undefined, undefined, undefined, '0', '0', '0%'],
        inputCols: [5, 6, 7],
      });
      for (let w = 1; w <= weeks; w += 1) {
        const cell = r.getCell(7 + w);
        const active = isMilestone ? w === row[4] : w >= row[4] && w < row[4] + row[5];
        if (active) {
          cell.font = { name: FONT_THAI, size: 11, bold: true, color: { argb: row[6] >= 1 ? 'FF059669' : row[6] > 0 ? 'FF0284C7' : 'FFD97706' } };
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: row[6] >= 1 ? 'FFD1FAE5' : row[6] > 0 ? 'FFE0F2FE' : 'FFFEF3C7' } };
        }
      }
    });

    const tot = ws.getRow(19);
    tot.getCell(1).value = 'รวม / เฉลี่ย';
    tot.getCell(3).value = fx('COUNTA(A7:A18)&" รายการ"');
    tot.getCell(5).value = fx('MIN(E7:E18)');
    tot.getCell(6).value = isMilestone ? fx('MAX(E7:E18)') : fx('SUM(F7:F18)');
    tot.getCell(7).value = fx('AVERAGE(G7:G18)');
    tot.getCell(7).numFmt = '0.0%';
    for (let w = 1; w <= weeks; w += 1) {
      const cl = colLetter(7 + w);
      tot.getCell(7 + w).value = fx(`COUNTIF(${cl}7:${cl}18,"<>")`);
    }
    styleDataRow(tot, totalCols, false, t, {
      alignments: ['center', 'left', 'left', 'center', 'center', 'center', 'right', ...Array(weeks).fill('center')],
      numFmts: [undefined, undefined, undefined, undefined, '0', '0', '0.0%'],
      formulaCols: Array.from({ length: totalCols }, (_, i) => i + 1),
      height: 25,
    });
    setupPrintLandscape(ws);

    const q = quoteSheet(ws.name);
    buildDashboardSheet(wb, {
      title: `DASHBOARD — ${tpl.title}`,
      subtitle: 'สรุปความคืบหน้าและปริมาณงานรายเฟสอัตโนมัติจากไทม์ไลน์',
      cards: [
        { label: 'จำนวนงานทั้งหมด', value: fx(`COUNTA(${q}!A7:A18)`), numFmt: '0" งาน"', sub: 'Total Activities' },
        { label: 'เสร็จสมบูรณ์ (100%)', value: fx(`COUNTIF(${q}!G7:G18,">=1")`), numFmt: '0" งาน"', sub: 'Completed', accent: 'FF059669' },
        { label: 'กำลังดำเนินการ', value: fx(`COUNTIFS(${q}!G7:G18,">0",${q}!G7:G18,"<1")`), numFmt: '0" งาน"', sub: 'In Progress', accent: 'FF0284C7' },
        { label: 'ความคืบหน้าเฉลี่ย', value: fx(`AVERAGE(${q}!G7:G18)`), numFmt: '0.0%', sub: 'Overall Progress', accent: 'FFD97706' },
      ],
      summarySectionTitle: 'สรุปความคืบหน้าแยกตามเฟสโครงการ (Phase Breakdown)',
      summaryHeaders: ['เฟสโครงการ', 'จำนวนงาน', 'งานเสร็จแล้ว', 'ความคืบหน้าเฉลี่ย', 'กราฟแท่งสถานะ'],
      summaryRows: ['1. Initiation', '2. Planning', '3. Execution', '4. Testing', '5. Closing'].map((ph, i) => [
        ph,
        fx(`COUNTIF(${q}!B7:B18,"${ph}")`),
        fx(`COUNTIFS(${q}!B7:B18,"${ph}",${q}!G7:G18,">=1")`),
        fx(`IFERROR(AVERAGEIF(${q}!B7:B18,"${ph}",${q}!G7:G18),0)`),
        fx(`REPT("█",ROUND(D${10 + i}*12,0))`),
      ]),
      summaryAligns: ['left', 'center', 'center', 'right', 'left'],
      summaryNumFmts: [undefined, '0', '0', '0.0%', undefined],
    }, t);
    wb.worksheets[1].orderNo = 0;

    return finish(
      [['Dashboard สรุปผล', 'KPI 4 การ์ด และสรุปความคืบหน้าแยกตามเฟส'], [ws.name, 'ตาราง Gantt / ไทม์ไลน์ 12 สัปดาห์พร้อมสูตรวาดแท่งอัตโนมัติ']],
      [['=IF(AND(W>=Start,W<Start+Dur),"■","")', 'วาดแถบไทม์ไลน์อัตโนมัติเมื่อแก้สัปดาห์เริ่มหรือระยะเวลา'], ['=AVERAGEIF(...)', 'คำนวณ % ความคืบหน้าเฉลี่ยรายเฟส']]
    );
  }

  // ---------- 2. NETWORK DIAGRAM & CPM (pm-7, pm-10) ----------
  if (id === 'pm-7' || id === 'pm-10') {
    const cpm = buildStructuredSheet(wb, {
      sheetName: id === 'pm-10' ? 'CPM Critical Path' : 'Network Diagram AON',
      bannerTitle: tpl.title,
      bannerSubtitle: 'คำนวณ ES, EF, LS, LF, Total Float อัตโนมัติ | งานที่ Float = 0 คือเส้นทางวิกฤต (CRITICAL)',
      columns: [
        { header: 'รหัส', width: 8, align: 'center' },
        { header: 'กิจกรรม (Activity)', width: 28 },
        { header: 'งานก่อนหน้า', width: 12, align: 'center', isInput: true },
        { header: 'ความสัมพันธ์', width: 10, align: 'center', isInput: true },
        { header: 'ระยะเวลา (วัน)', width: 11, align: 'center', numFmt: '0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'ES (เริ่มเร็ว)', width: 10, align: 'center', numFmt: '0', isFormula: true },
        { header: 'EF (เสร็จเร็ว)', width: 10, align: 'center', numFmt: '0', isFormula: true },
        { header: 'LS (เริ่มช้า)', width: 10, align: 'center', numFmt: '0', isFormula: true },
        { header: 'LF (เสร็จช้า)', width: 10, align: 'center', numFmt: '0', isFormula: true },
        { header: 'Total Float', width: 11, align: 'center', numFmt: '0', isFormula: true },
        { header: 'สถานะเส้นทาง', width: 14, align: 'center', isFormula: true },
      ],
      rows: [
        ['A', 'สำรวจพื้นที่และอนุมัติแผน', '-', 'FS', 5, 0, fx('F5+E5'), fx('I5-E5'), fx('MIN(H6,H7)'), fx('H5-F5'), fx('IF(J5=0,"CRITICAL","Non-Critical")')],
        ['B', 'ออกแบบวิศวกรรมและโครงสร้าง', 'A', 'FS', 10, fx('G5'), fx('F6+E6'), fx('I6-E6'), fx('H8'), fx('H6-F6'), fx('IF(J6=0,"CRITICAL","Non-Critical")')],
        ['C', 'จัดซื้อวัสดุและคัดเลือกผู้รับเหมา', 'A', 'FS', 7, fx('G5'), fx('F7+E7'), fx('I7-E7'), fx('H9'), fx('H7-F7'), fx('IF(J7=0,"CRITICAL","Non-Critical")')],
        ['D', 'งานก่อสร้าง/พัฒนาหลัก', 'B', 'FS', 14, fx('G6'), fx('F8+E8'), fx('I8-E8'), fx('H10'), fx('H8-F8'), fx('IF(J8=0,"CRITICAL","Non-Critical")')],
        ['E', 'ติดตั้งระบบประกอบและอุปกรณ์', 'C', 'FS', 8, fx('G7'), fx('F9+E9'), fx('I9-E9'), fx('H10'), fx('H9-F9'), fx('IF(J9=0,"CRITICAL","Non-Critical")')],
        ['F', 'ทดสอบระบบรวม (Integration Test)', 'D, E', 'FS', 6, fx('MAX(G8,G9)'), fx('F10+E10'), fx('I10-E10'), fx('H11'), fx('H10-F10'), fx('IF(J10=0,"CRITICAL","Non-Critical")')],
        ['G', 'ตรวจรับและส่งมอบโครงการ', 'F', 'FS', 4, fx('G10'), fx('F11+E11'), fx('I11-E11'), fx('G11'), fx('H11-F11'), fx('IF(J11=0,"CRITICAL","Non-Critical")')],
      ],
      totalLabel: 'รวมวันทำงานสะสม',
      footerNotes: ['สูตร Forward Pass: EF = ES + Duration | Backward Pass: LS = LF - Duration | Total Float = LS - ES (ค่า 0 = ห้ามล่าช้า)'],
    }, t);
    const q = quoteSheet(cpm.ws.name);
    buildDashboardSheet(wb, {
      title: `DASHBOARD — ${tpl.title}`,
      subtitle: 'สรุประยะเวลาโครงการรวมและจำนวนกิจกรรมวิกฤต (Critical Path)',
      cards: [
        { label: 'ระยะเวลาโครงการรวม', value: fx(`MAX(${q}!G5:G11)`), numFmt: '0" วัน"', sub: 'Project Duration' },
        { label: 'กิจกรรมทั้งหมด', value: fx(`COUNTA(${q}!A5:A11)`), numFmt: '0" งาน"', sub: 'Total Nodes', accent: 'FF0284C7' },
        { label: 'งานเส้นทางวิกฤต', value: fx(`COUNTIF(${q}!K5:K11,"CRITICAL")`), numFmt: '0" งาน"', sub: 'Float = 0 Days', accent: 'FFBE123C' },
        { label: 'งานมีเวลายืดหยุ่น', value: fx(`COUNTIF(${q}!K5:K11,"Non-Critical")`), numFmt: '0" งาน"', sub: 'Has Slack/Float', accent: 'FF059669' },
      ],
      summarySectionTitle: 'สรุปประเภทความสัมพันธ์ (Relationship Reference)',
      summaryHeaders: ['รหัส', 'ชื่อเต็ม', 'คำอธิบายการใช้งาน', 'จำนวนงานที่ใช้'],
      summaryRows: [
        ['FS', 'Finish-to-Start', 'งานหลังเริ่มได้เมื่องานก่อนหน้าเสร็จสิ้น', fx(`COUNTIF(${q}!D5:D11,"FS")`)],
        ['SS', 'Start-to-Start', 'งานหลังเริ่มพร้อมกับงานก่อนหน้า', fx(`COUNTIF(${q}!D5:D11,"SS")`)],
        ['FF', 'Finish-to-Finish', 'งานหลังเสร็จพร้อมงานก่อนหน้า', fx(`COUNTIF(${q}!D5:D11,"FF")`)],
        ['SF', 'Start-to-Finish', 'งานหลังเสร็จได้เมื่องานก่อนหน้าเริ่ม', fx(`COUNTIF(${q}!D5:D11,"SF")`)],
      ],
      summaryAligns: ['center', 'left', 'left', 'center'],
    }, t);
    wb.worksheets[1].orderNo = 0;
    return finish(
      [['Dashboard สรุปผล', 'สรุประยะเวลาโครงการรวมและงานวิกฤต'], [cpm.ws.name, 'ตารางคำนวณ ES, EF, LS, LF และ Total Float']],
      [['=F+E', 'คำนวณ EF = ES + Duration'], ['=H-F', 'คำนวณ Total Float = LS - ES'], ['=IF(J=0,"CRITICAL",...)', 'ระบุกิจกรรมเส้นทางวิกฤตอัตโนมัติ']]
    );
  }

  // ---------- 3. PERT 3-POINT ESTIMATE (pm-11) ----------
  if (id === 'pm-11') {
    const pert = buildStructuredSheet(wb, {
      sheetName: 'PERT 3-Point Estimate',
      bannerTitle: tpl.title,
      bannerSubtitle: 'สูตร PERT: Expected (TE) = (O + 4M + P) / 6 | SD = (P - O) / 6 | Variance = SD²',
      columns: [
        { header: 'รหัส', width: 8, align: 'center' },
        { header: 'กิจกรรม / งานวิจัย', width: 28 },
        { header: 'Optimistic (O)', width: 13, align: 'right', numFmt: '0.0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'Most Likely (M)', width: 14, align: 'right', numFmt: '0.0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'Pessimistic (P)', width: 14, align: 'right', numFmt: '0.0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'Expected (TE)', width: 13, align: 'right', numFmt: '0.00', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'Std Dev (SD)', width: 12, align: 'right', numFmt: '0.00', isFormula: true, totalFormula: (_c, f, l) => fx(`SQRT(SUM(H${f}:H${l}))`) },
        { header: 'Variance (σ²)', width: 13, align: 'right', numFmt: '0.00', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'ช่วงมั่นใจ 95% (TE+2SD)', width: 18, align: 'right', numFmt: '0.00', isFormula: true, totalFormula: (_c, _f, l) => fx(`F${l + 1}+2*G${l + 1}`) },
      ],
      rows: [
        ['P-01', 'ศึกษาความเป็นไปได้และตลาด', 4, 6, 10],
        ['P-02', 'ออกแบบต้นแบบ (Prototype Design)', 6, 9, 15],
        ['P-03', 'พัฒนาและประกอบชิ้นงานทดลอง', 10, 14, 24],
        ['P-04', 'ทดสอบในห้องปฏิบัติการ (Lab Test)', 5, 8, 14],
        ['P-05', 'ปรับปรุงตามผลทดสอบ', 3, 5, 11],
        ['P-06', 'ขอรับรองมาตรฐานและเอกสาร', 6, 10, 18],
        ['P-07', 'เตรียมความพร้อมผลิตจริง', 4, 6, 9],
      ].map(([code, name, o, m, p], i) => {
        const r = 5 + i;
        return [code, name, o, m, p, fx(`(C${r}+4*D${r}+E${r})/6`), fx(`(E${r}-C${r})/6`), fx(`G${r}^2`), fx(`F${r}+2*G${r}`)];
      }),
      totalLabel: 'รวมโครงการ (วัน)',
    }, t);
    const q = quoteSheet(pert.ws.name);
    const tr = pert.totalRow;
    buildDashboardSheet(wb, {
      title: 'DASHBOARD — สรุปความน่าจะเป็น PERT',
      subtitle: 'ช่วงความเชื่อมั่นระยะเวลาโครงการตามหลักสถิติ (68% / 95% / 99.7%)',
      cards: [
        { label: 'เวลาคาดหวัง (TE)', value: fx(`${q}!F${tr}`), numFmt: '0.0" วัน"', sub: '50% Probability' },
        { label: 'ส่วนเบี่ยงเบน (SD รวม)', value: fx(`${q}!G${tr}`), numFmt: '0.00" วัน"', sub: 'SQRT(Sum Variance)', accent: 'FF0284C7' },
        { label: 'แผนมั่นใจ 95% (+2σ)', value: fx(`${q}!F${tr}+2*${q}!G${tr}`), numFmt: '0.0" วัน"', sub: 'Recommended Target', accent: 'FFD97706' },
        { label: 'แผนมั่นใจ 99.7% (+3σ)', value: fx(`${q}!F${tr}+3*${q}!G${tr}`), numFmt: '0.0" วัน"', sub: 'Conservative Buffer', accent: 'FFBE123C' },
      ],
      summarySectionTitle: 'ช่วงความเชื่อมั่นระยะเวลาโครงการ (Confidence Intervals)',
      summaryHeaders: ['ระดับความเชื่อมั่น', 'สูตรช่วงเวลา', 'เร็วสุด (วัน)', 'ช้าสุด (วัน)', 'คำแนะนำ'],
      summaryRows: [
        ['68.3% (±1σ)', 'TE ± 1×SD', fx(`${q}!F${tr}-${q}!G${tr}`), fx(`${q}!F${tr}+${q}!G${tr}`), 'เหมาะกับงานความเสี่ยงต่ำ'],
        ['95.5% (±2σ)', 'TE ± 2×SD', fx(`${q}!F${tr}-2*${q}!G${tr}`), fx(`${q}!F${tr}+2*${q}!G${tr}`), 'มาตรฐานแจ้งกำหนดลูกค้า'],
        ['99.7% (±3σ)', 'TE ± 3×SD', fx(`${q}!F${tr}-3*${q}!G${tr}`), fx(`${q}!F${tr}+3*${q}!G${tr}`), 'เหมาะกับโครงการที่มีค่าปรับสูง'],
      ],
      summaryAligns: ['center', 'center', 'right', 'right', 'left'],
      summaryNumFmts: [undefined, undefined, '0.0', '0.0', undefined],
    }, t);
    wb.worksheets[1].orderNo = 0;
    return finish(
      [['Dashboard สรุปผล', 'ช่วงความเชื่อมั่น 68% / 95% / 99.7%'], [pert.ws.name, 'คำนวณ 3-Point Estimate ทุกกิจกรรม']],
      [['=(O+4*M+P)/6', 'คำนวณเวลาคาดหวัง PERT Expected Time'], ['=SQRT(SUM(Variance))', 'คำนวณ SD รวมของทั้งโครงการ']]
    );
  }

  // ---------- 4. WBS 4-LEVEL HIERARCHY (pm-12) ----------
  if (id === 'pm-12') {
    const wbs = buildStructuredSheet(wb, {
      sheetName: 'WBS Hierarchy',
      bannerTitle: tpl.title,
      bannerSubtitle: 'โครงสร้างแบ่งงานระดับ 1–4 พร้อมน้ำหนักงานรวม 100% และความคืบหน้าถ่วงน้ำหนักอัตโนมัติ',
      columns: [
        { header: 'WBS Code', width: 11, align: 'center' },
        { header: 'ระดับ', width: 8, align: 'center' },
        { header: 'ชื่องาน / แพ็กเกจงาน (Work Package)', width: 32 },
        { header: 'ผลส่งมอบ (Deliverable)', width: 24 },
        { header: 'ผู้รับผิดชอบ', width: 13, align: 'center' },
        { header: 'ชั่วโมงงาน', width: 11, align: 'right', numFmt: '#,##0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'งบประมาณ (฿)', width: 14, align: 'right', numFmt: '#,##0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'น้ำหนัก (%)', width: 11, align: 'right', numFmt: '0.0%', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: '% เสร็จ', width: 10, align: 'right', numFmt: '0%', isInput: true },
        { header: 'คืบหน้าถ่วงน้ำหนัก', width: 15, align: 'right', numFmt: '0.0%', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
      ],
      rows: [
        ['1.1.1', 'L3', 'จัดทำ Project Charter', 'เอกสาร Charter อนุมัติ', 'ธนกฤต', 24, 45000, 1.0],
        ['1.1.2', 'L3', 'วิเคราะห์ Stakeholder & Kickoff', 'รายงานประชุม Kickoff', 'สุภาวดี', 16, 30000, 1.0],
        ['1.2.1', 'L3', 'เก็บ Requirement ทุกแผนก', 'เอกสาร SRS v1.0', 'พิมพ์ชนก', 60, 120000, 1.0],
        ['1.2.2', 'L3', 'ออกแบบฐานข้อมูลและ UX/UI', 'Prototype & ERD', 'ณัฐพล', 80, 180000, 0.85],
        ['1.3.1', 'L3', 'พัฒนาโมดูล Backend & API', 'Source Code & API Docs', 'ณัฐพล', 160, 420000, 0.7],
        ['1.3.2', 'L3', 'พัฒนาหน้าเว็บและ Dashboard', 'Web App Beta', 'กิตติพงษ์', 140, 350000, 0.55],
        ['1.3.3', 'L3', 'เตรียมข้อมูลและ Migration', 'ฐานข้อมูลที่ตรวจสอบแล้ว', 'พิมพ์ชนก', 50, 95000, 0.4],
        ['1.4.1', 'L3', 'ทดสอบระบบ SIT & Security', 'Test Report ผ่านเกณฑ์', 'อารียา', 60, 130000, 0.15],
        ['1.4.2', 'L3', 'ทดสอบ UAT & ฝึกอบรมผู้ใช้', 'UAT Sign-off & คู่มือ', 'วราภรณ์', 50, 110000, 0.0],
        ['1.5.1', 'L3', 'Go-Live & ปิดโครงการ', 'ใบส่งมอบงานทางการ', 'ธนกฤต', 30, 70000, 0.0],
      ].map(([code, lvl, name, deliv, owner, hrs, cost, pct], i) => {
        const r = 5 + i;
        return [code, lvl, name, deliv, owner, hrs, cost, fx(`IFERROR(G${r}/SUM($G$5:$G$14),0)`), pct, fx(`H${r}*I${r}`)];
      }),
      totalLabel: 'รวมทั้งโครงการ',
    }, t);
    return finish(
      [[wbs.ws.name, 'โครงสร้าง WBS คำนวณน้ำหนักงานตามงบประมาณและ % ถ่วงน้ำหนักอัตโนมัติ']],
      [['=G/SUM($G$5:$G$14)', 'คำนวณน้ำหนักงาน (Weight %) รวม 100%'], ['=H*I', 'คำนวณความคืบหน้าถ่วงน้ำหนักสุทธิ']]
    );
  }

  // ---------- 5. 12-MONTH CALENDAR (pm-13) & WEEKLY SCHEDULE (pm-32) ----------
  if (id === 'pm-13' || id === 'pm-32') {
    const isAnnual = id === 'pm-13';
    const periods = isAnnual
      ? ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.']
      : ['จันทร์', 'อังคาร', 'พุธ', 'พฤหัสฯ', 'ศุกร์', 'เสาร์', 'อาทิตย์'];
    const cal = buildStructuredSheet(wb, {
      sheetName: isAnnual ? 'ปฏิทินโครงการ 12 เดือน' : 'ตารางงานรายสัปดาห์',
      bannerTitle: tpl.title,
      bannerSubtitle: isAnnual ? 'กรอกจำนวนวัน/กิจกรรมในแต่ละเดือนเพื่อสรุปภาระงานรายปี' : 'กรอกชั่วโมงทำงานรายวัน (จ.-อา.) เพื่อคำนวณชั่วโมงรวมและค่าแรงอัตโนมัติ',
      columns: [
        { header: isAnnual ? 'กิจกรรม / หมุดหมาย' : 'ชื่อพนักงาน', width: 24 },
        { header: isAnnual ? 'ผู้รับผิดชอบ' : 'ตำแหน่ง / กะ', width: 15, align: 'center' },
        ...periods.map((p) => ({
          header: p,
          width: isAnnual ? 7.5 : 9,
          align: 'center' as const,
          numFmt: '0.#',
          isInput: true,
          totalFormula: (c: string, f: number, l: number) => fx(`SUM(${c}${f}:${c}${l})`),
        })),
        {
          header: isAnnual ? 'รวม (วัน)' : 'รวม (ชม.)',
          width: 11,
          align: 'right',
          numFmt: '#,##0.0',
          isFormula: true,
          totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`),
        },
        ...(isAnnual
          ? []
          : [
              { header: 'เรท/ชม. (฿)', width: 11, align: 'right' as const, numFmt: '#,##0', isInput: true },
              {
                header: 'ค่าแรงรวม (฿)',
                width: 13,
                align: 'right' as const,
                numFmt: '#,##0',
                isFormula: true,
                totalFormula: (c: string, f: number, l: number) => fx(`SUM(${c}${f}:${c}${l})`),
              },
            ]),
      ],
      rows: isAnnual
        ? [
            ['วางแผน & Kickoff', 'PM', 10, 5, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
            ['เก็บ Requirement & ออกแบบ', 'BA/UX', 5, 18, 12, 0, 0, 0, 0, 0, 0, 0, 0, 0],
            ['จัดซื้อ & คัดเลือกคู่ค้า', 'จัดซื้อ', 0, 8, 10, 5, 0, 0, 0, 0, 0, 0, 0, 0],
            ['พัฒนา / ดำเนินการหลัก', 'Tech', 0, 0, 10, 20, 22, 20, 15, 0, 0, 0, 0, 0],
            ['ทดสอบคุณภาพ (QA/UAT)', 'QA', 0, 0, 0, 0, 0, 5, 15, 18, 10, 0, 0, 0],
            ['ฝึกอบรม & Go-Live', 'Ops/HR', 0, 0, 0, 0, 0, 0, 0, 0, 10, 18, 8, 0],
            ['ประเมินผล & ปิดโครงการ', 'PMO', 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 10, 12],
          ].map((r, i) => [...r, fx(`SUM(C${5 + i}:N${5 + i})`)])
        : [
            ['นายธนกฤต วงศ์สวัสดิ์', 'PM (09-18)', 8, 8, 8, 8, 8, 0, 0, 450],
            ['น.ส.พิมพ์ชนก รัตนกุล', 'BA (09-18)', 8, 9, 8, 8, 8, 0, 0, 380],
            ['นายณัฐพล ศรีสุข', 'Dev (10-19)', 8, 8, 10, 8, 8, 4, 0, 420],
            ['น.ส.อารียา ใจงาม', 'QA (09-18)', 8, 8, 8, 9, 8, 0, 0, 320],
            ['นายกิตติพงษ์ ช่างเก่ง', 'Support', 8, 8, 8, 8, 8, 4, 0, 280],
            ['น.ส.วราภรณ์ สุขใจ', 'Coord', 8, 8, 8, 8, 7, 0, 0, 260],
          ].map((r, i) => {
            const rn = 5 + i;
            const rate = r[r.length - 1];
            return [...r.slice(0, -1), fx(`SUM(C${rn}:I${rn})`), rate, fx(`J${rn}*K${rn}`)];
          }),
      totalLabel: 'รวมทั้งหมด',
    }, t);
    return finish(
      [[cal.ws.name, isAnnual ? 'ปฏิทินกิจกรรม 12 เดือน' : 'ตารางกะและชั่วโมงทำงานรายสัปดาห์พร้อมค่าแรง']],
      [['=SUM(C:...)', 'รวมวัน/ชั่วโมงทำงานอัตโนมัติ']]
    );
  }

  // ---------- 6. MASTER PRODUCTION SCHEDULE MPS (pm-29) ----------
  if (id === 'pm-29') {
    const mps = buildStructuredSheet(wb, {
      sheetName: 'MPS ตารางการผลิต',
      bannerTitle: tpl.title,
      bannerSubtitle: 'สมดุลสต็อกต้นงวด-ความต้องการ-ยอดผลิต-สต็อกปลายงวด และอัตราการใช้กำลังการผลิต (Capacity %)',
      columns: [
        { header: 'รหัสสินค้า', width: 11, align: 'center' },
        { header: 'ชื่อสินค้า / รุ่น', width: 22 },
        { header: 'สถานี/ไลน์ผลิต', width: 12, align: 'center' },
        { header: 'สต็อกต้นงวด', width: 12, align: 'right', numFmt: '#,##0', isInput: true },
        { header: 'ยอดสั่งซื้อ/พยากรณ์', width: 14, align: 'right', numFmt: '#,##0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'แผนผลิต (MPS)', width: 13, align: 'right', numFmt: '#,##0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'ผลิตได้จริง', width: 12, align: 'right', numFmt: '#,##0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: '% สำเร็จแผน', width: 12, align: 'right', numFmt: '0.0%', isFormula: true, totalFormula: (_c, f, l) => fx(`IFERROR(SUM(G${f}:G${l})/SUM(F${f}:F${l}),0)`) },
        { header: 'สต็อกปลายงวด', width: 13, align: 'right', numFmt: '#,##0', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'กำลังผลิตสูงสุด', width: 13, align: 'right', numFmt: '#,##0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'Utilization %', width: 12, align: 'right', numFmt: '0.0%', isFormula: true, totalFormula: (_c, f, l) => fx(`IFERROR(SUM(F${f}:F${l})/SUM(J${f}:J${l}),0)`) },
      ],
      rows: [
        ['FG-101', 'ชิ้นส่วนอลูมิเนียม A1', 'Line 1', 320, 1200, 1100, 1080, 1250],
        ['FG-102', 'ชุดเฟืองส่งกำลัง B2', 'Line 1', 150, 800, 850, 840, 1000],
        ['FG-201', 'แผงวงจรควบคุม C1', 'Line 2', 200, 950, 900, 915, 1100],
        ['FG-205', 'กล่องบรรจุภัณฑ์ D5', 'Line 3', 500, 2400, 2200, 2150, 2500],
        ['FG-301', 'มอเตอร์ไฟฟ้า 220V', 'Line 2', 80, 450, 450, 420, 500],
        ['FG-308', 'เซนเซอร์วัดอุณหภูมิ', 'Line 3', 140, 600, 600, 600, 750],
      ].map(([code, name, line, beg, dem, plan, act, cap], i) => {
        const r = 5 + i;
        return [code, name, line, beg, dem, plan, act, fx(`IFERROR(G${r}/F${r},0)`), fx(`D${r}+G${r}-E${r}`), cap, fx(`IFERROR(F${r}/J${r},0)`)];
      }),
      totalLabel: 'รวมทั้งหมด',
    }, t);
    return finish(
      [[mps.ws.name, 'ตารางวางแผนผลิต MPS คำนวณสต็อกปลายงวดและ Utilization % อัตโนมัติ']],
      [['=D+G-E', 'คำนวณสต็อกปลายงวด = ต้นงวด + ผลิตจริง - ความต้องการ'], ['=F/J', 'คำนวณอัตราการใช้กำลังการผลิต (Utilization %)']]
    );
  }

  // ---------- 7. BUDGET / ESTIMATION / BUDGET DASHBOARD (pm-9, pm-14, pm-38) ----------
  if (id === 'pm-9' || id === 'pm-14' || id === 'pm-38') {
    const bud = buildStructuredSheet(wb, {
      sheetName: id === 'pm-14' ? 'ประมาณการต้นทุน' : 'งบประมาณโครงการ',
      bannerTitle: tpl.title,
      bannerSubtitle: metaHeader,
      columns: [
        { header: 'รหัส', width: 9, align: 'center' },
        { header: 'หมวดค่าใช้จ่าย', width: 16, align: 'center' },
        { header: 'รายการต้นทุน', width: 28 },
        { header: 'งบตามแผน (฿)', width: 15, align: 'right', numFmt: '#,##0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'ผูกพัน PO (฿)', width: 14, align: 'right', numFmt: '#,##0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'จ่ายจริง Actual (฿)', width: 16, align: 'right', numFmt: '#,##0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'ส่วนต่าง (Variance)', width: 16, align: 'right', numFmt: '#,##0;(#,##0);"-"', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: '% ใช้ไป', width: 11, align: 'right', numFmt: '0.0%', isFormula: true, totalFormula: (_c, f, l) => fx(`IFERROR(SUM(F${f}:F${l})/SUM(D${f}:D${l}),0)`) },
        { header: 'สถานะงบ', width: 14, align: 'center', isFormula: true },
      ],
      rows: [
        ['B-01', 'ค่าแรง', 'ทีมบริหารโครงการ (PM / BA)', 420000, 420000, 385000],
        ['B-02', 'ค่าแรง', 'ทีมวิศวกรและพัฒนาระบบ', 680000, 680000, 715000],
        ['B-03', 'ซอฟต์แวร์', 'ไลเซนส์ระบบคลาวด์และฐานข้อมูล', 350000, 340000, 340000],
        ['B-04', 'อุปกรณ์', 'เซิร์ฟเวอร์สำรองและฮาร์ดแวร์', 240000, 225000, 210000],
        ['B-05', 'ผู้รับเหมา', 'ที่ปรึกษาความปลอดภัยไซเบอร์', 280000, 280000, 260000],
        ['B-06', 'ฝึกอบรม', 'จัดอบรมผู้ใช้งานและเอกสารคู่มือ', 150000, 110000, 82000],
        ['B-07', 'วัสดุ/อื่นๆ', 'ค่าเดินทางและอุปกรณ์สำนักงาน', 100000, 65000, 58000],
        ['B-08', 'งบสำรอง', 'Contingency Reserve (~10%)', 230000, 0, 0],
      ].map(([code, cat, item, plan, po, act], i) => {
        const r = 5 + i;
        return [
          code, cat, item, plan, po, act,
          fx(`D${r}-F${r}`),
          fx(`IFERROR(F${r}/D${r},0)`),
          fx(`IF(F${r}>D${r},"เกินงบ!",IF(H${r}>=0.85,"ใกล้เต็มงบ","ปกติ"))`),
        ];
      }),
      totalLabel: 'รวมงบประมาณโครงการ',
    }, t);
    const q = quoteSheet(bud.ws.name);
    const tr = bud.totalRow;
    buildDashboardSheet(wb, {
      title: `DASHBOARD — ${tpl.title}`,
      subtitle: 'เปรียบเทียบงบประมาณตามแผน vs รายจ่ายจริง พร้อมดัชนี CPI',
      cards: [
        { label: 'งบประมาณอนุมัติ', value: fx(`${q}!D${tr}`), numFmt: '#,##0" ฿"', sub: 'Total Baseline' },
        { label: 'รายจ่ายจริงสะสม', value: fx(`${q}!F${tr}`), numFmt: '#,##0" ฿"', sub: 'Actual Cost (AC)', accent: 'FF0284C7' },
        { label: 'คงเหลือ / ส่วนต่าง', value: fx(`${q}!G${tr}`), numFmt: '#,##0" ฿"', sub: 'Variance (Plan - AC)', accent: 'FF059669' },
        { label: 'อัตราการใช้งบ (%)', value: fx(`${q}!H${tr}`), numFmt: '0.0%', sub: 'Burn Rate', accent: 'FFD97706' },
      ],
      summarySectionTitle: 'สรุปงบประมาณแยกตามหมวดหมู่ (Category Breakdown)',
      summaryHeaders: ['หมวดค่าใช้จ่าย', 'งบตามแผน (฿)', 'จ่ายจริง (฿)', 'คงเหลือ (฿)', '% ใช้ไป'],
      summaryRows: ['ค่าแรง', 'ซอฟต์แวร์', 'อุปกรณ์', 'ผู้รับเหมา', 'ฝึกอบรม', 'วัสดุ/อื่นๆ', 'งบสำรอง'].map((cat, i) => [
        cat,
        fx(`SUMIF(${q}!B5:B12,"${cat}",${q}!D5:D12)`),
        fx(`SUMIF(${q}!B5:B12,"${cat}",${q}!F5:F12)`),
        fx(`B${10 + i}-C${10 + i}`),
        fx(`IFERROR(C${10 + i}/B${10 + i},0)`),
      ]),
      summaryAligns: ['left', 'right', 'right', 'right', 'right'],
      summaryNumFmts: [undefined, '#,##0', '#,##0', '#,##0;(#,##0);"-"', '0.0%'],
      summaryTotalRow: ['รวมทั้งหมด', fx('SUM(B10:B16)'), fx('SUM(C10:C16)'), fx('SUM(D10:D16)'), fx('IFERROR(C17/B17,0)')],
    }, t);
    wb.worksheets[1].orderNo = 0;
    return finish(
      [['Dashboard สรุปผล', 'KPI งบประมาณและสรุปรายหมวดหมู่'], [bud.ws.name, 'ตารางคุมต้นทุน Planned vs PO vs Actual']],
      [['=D-F', 'คำนวณส่วนต่างงบประมาณ (Cost Variance)'], ['=IF(F>D,"เกินงบ!",...)', 'แจ้งเตือนรายการที่เกินงบอัตโนมัติ']]
    );
  }

  // ---------- 8. COST-BENEFIT ANALYSIS CBA / ROI / NPV (pm-37) ----------
  if (id === 'pm-37') {
    const cba = buildStructuredSheet(wb, {
      sheetName: 'CBA วิเคราะห์ความคุ้มค่า',
      bannerTitle: tpl.title,
      bannerSubtitle: 'วิเคราะห์กระแสเงินสด 5 ปี คำนวณ NPV, ROI %, Benefit-Cost Ratio (BCR) และระยะเวลาคืนทุน',
      metaPairs: [
        ['ชื่อโครงการ:', 'ระบบ ERP & Digital Automation'],
        ['อัตราคิดลด (Discount Rate):', 0.08],
      ],
      columns: [
        { header: 'ปีที่ (Year)', width: 12, align: 'center' },
        { header: 'ต้นทุนลงทุน/ดำเนินงาน (฿)', width: 22, align: 'right', numFmt: '#,##0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'ผลประโยชน์/ประหยัดได้ (฿)', width: 22, align: 'right', numFmt: '#,##0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'กระแสเงินสดสุทธิ (NCF)', width: 20, align: 'right', numFmt: '#,##0;(#,##0);"-"', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'กระแสเงินสดสะสม', width: 18, align: 'right', numFmt: '#,##0;(#,##0);"-"', isFormula: true },
        { header: 'PV ของต้นทุน', width: 16, align: 'right', numFmt: '#,##0', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'PV ของผลประโยชน์', width: 18, align: 'right', numFmt: '#,##0', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'PV สุทธิ (Discounted)', width: 18, align: 'right', numFmt: '#,##0;(#,##0);"-"', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
      ],
      rows: [
        [0, 1800000, 0],
        [1, 250000, 1100000],
        [2, 260000, 1350000],
        [3, 270000, 1550000],
        [4, 280000, 1700000],
        [5, 290000, 1850000],
      ].map(([yr, cost, ben], i) => {
        const r = 6 + i; // 2 metaPairs -> headerRow = 5? wait: 4 + ceil(2/2) + 1 = 6 -> firstDataRow = 7!
        void r;
        const dr = 7 + i;
        return [
          yr, cost, ben,
          fx(`C${dr}-B${dr}`),
          i === 0 ? fx(`D${dr}`) : fx(`E${dr - 1}+D${dr}`),
          fx(`ROUND(B${dr}/((1+$F$4)^A${dr}),0)`),
          fx(`ROUND(C${dr}/((1+$F$4)^A${dr}),0)`),
          fx(`G${dr}-F${dr}`),
        ];
      }),
      totalLabel: 'รวมตลอด 5 ปี',
      enableAutoFilter: false,
    }, t);
    // Ensure Discount Rate cell ($F$4 -> rightLabelCol = 1+3+1=5, val col = 6 = F4) formatted as %
    cba.ws.getCell('F4').numFmt = '0.0%';
    const q = quoteSheet(cba.ws.name);
    const tr = cba.totalRow; // row 13
    buildDashboardSheet(wb, {
      title: 'DASHBOARD — สรุปผลตอบแทนการลงทุน (ROI & NPV)',
      subtitle: 'ตัวชี้วัดประกอบการตัดสินใจอนุมัติโครงการลงทุน',
      cards: [
        { label: 'มูลค่าปัจจุบันสุทธิ (NPV)', value: fx(`${q}!H${tr}`), numFmt: '#,##0" ฿"', sub: 'Discounted @ 8%', accent: 'FF059669' },
        { label: 'ROI สุทธิ (5 ปี)', value: fx(`IFERROR(${q}!D${tr}/${q}!B${tr},0)`), numFmt: '0.0%', sub: 'Net Return / Total Cost', accent: 'FF0284C7' },
        { label: 'BCR (Benefit/Cost)', value: fx(`IFERROR(${q}!G${tr}/${q}!F${tr},0)`), numFmt: '0.00"x"', sub: 'เกณฑ์คุ้มค่า > 1.0x', accent: 'FFD97706' },
        { label: 'ผลการพิจารณา', value: fx(`IF(${q}!H${tr}>0,"คุ้มค่า — ควรลงทุน","ไม่คุ้มค่า")`), sub: 'NPV Decision Rule', accent: 'FF047857' },
      ],
      summarySectionTitle: 'สรุปตัวชี้วัดทางการเงินหลัก',
      summaryHeaders: ['ตัวชี้วัด', 'มูลค่า', 'เกณฑ์อนุมัติ', 'สถานะ'],
      summaryRows: [
        ['ต้นทุนรวมตลอดโครงการ (Undiscounted)', fx(`${q}!B${tr}`), '≤ 3,500,000 ฿', fx(`IF(${q}!B${tr}<=3500000,"ผ่าน","เกินกรอบ")`)],
        ['ผลประโยชน์รวมตลอดโครงการ', fx(`${q}!C${tr}`), '> ต้นทุนรวม', fx(`IF(${q}!C${tr}>${q}!B${tr},"ผ่าน","ต่ำกว่าทุน")`)],
        ['กำไรสุทธิสะสม (Net Benefit)', fx(`${q}!D${tr}`), '> 0 ฿', fx(`IF(${q}!D${tr}>0,"ผ่าน","ขาดทุน")`)],
        ['มูลค่าปัจจุบันสุทธิ (NPV)', fx(`${q}!H${tr}`), '> 0 ฿', fx(`IF(${q}!H${tr}>0,"ผ่าน","ไม่ผ่าน")`)],
      ],
      summaryAligns: ['left', 'right', 'center', 'center'],
      summaryNumFmts: [undefined, '#,##0" ฿"', undefined, undefined],
    }, t);
    wb.worksheets[1].orderNo = 0;
    return finish(
      [['Dashboard สรุปผล', 'สรุป NPV, ROI %, BCR และผลการตัดสินใจ'], [cba.ws.name, 'ตารางกระแสเงินสดและคิดลด PV 5 ปี']],
      [['=ROUND(C/((1+$F$4)^Year),0)', 'คิดลดมูลค่าปัจจุบัน (Present Value)'], ['=PV_Ben/PV_Cost', 'คำนวณอัตราส่วน Benefit-Cost Ratio (BCR)']]
    );
  }

  // ---------- 9. RISK REGISTER & 5x5 HEATMAP (pm-18, pm-41) ----------
  if (id === 'pm-18' || id === 'pm-41') {
    const reg = buildStructuredSheet(wb, {
      sheetName: 'ทะเบียนความเสี่ยง (Risk Log)',
      bannerTitle: tpl.title,
      bannerSubtitle: 'คะแนนความเสี่ยง = โอกาสเกิด (1–5) × ผลกระทบ (1–5) | 15–25 วิกฤต, 10–14 สูง, 5–9 ปานกลาง, 1–4 ต่ำ',
      columns: [
        { header: 'รหัส', width: 8, align: 'center' },
        { header: 'หมวดหมู่', width: 13, align: 'center' },
        { header: 'รายละเอียดความเสี่ยง', width: 28 },
        { header: 'โอกาส (1-5)', width: 11, align: 'center', numFmt: '0', isInput: true },
        { header: 'ผลกระทบ (1-5)', width: 12, align: 'center', numFmt: '0', isInput: true },
        { header: 'คะแนน (L×I)', width: 11, align: 'center', numFmt: '0', isFormula: true },
        { header: 'ระดับความเสี่ยง', width: 13, align: 'center', isFormula: true },
        { header: 'กลยุทธ์', width: 12, align: 'center' },
        { header: 'แผนลดผลกระทบ / รับมือ', width: 26 },
        { header: 'ผู้รับผิดชอบ', width: 12, align: 'center' },
        { header: 'สถานะ', width: 12, align: 'center' },
      ],
      rows: [
        ['R-01', 'ข้อมูล', 'ข้อมูลเก่าไม่สมบูรณ์ก่อน Migration', 4, 5, 'Mitigate', 'ทำ Data Cleansing ล่วงหน้า 3 สัปดาห์', 'พิมพ์ชนก', 'กำลังเฝ้าระวัง'],
        ['R-02', 'ขอบเขต', 'Scope Creep จากการขอเพิ่มฟีเจอร์', 4, 4, 'Avoid', 'บังคับใช้ Change Request ผ่าน CCB', 'ธนกฤต', 'เปิดอยู่'],
        ['R-03', 'เทคนิค', 'API ระบบบัญชีเดิมเชื่อมต่อช้า', 3, 4, 'Mitigate', 'ทำ Load Test & Queue สำรอง', 'ณัฐพล', 'กำลังแก้ไข'],
        ['R-04', 'บุคลากร', 'ทีมงานหลักลาออกกลางโครงการ', 2, 5, 'Transfer', 'ทำ Knowledge Sharing & คู่มือคู่ขนาน', 'สุภาวดี', 'เฝ้าระวัง'],
        ['R-05', 'ผู้ขาย', 'ส่งมอบฮาร์ดแวร์ล่าช้ากว่าสัญญา', 3, 3, 'Transfer', 'กำหนดค่าปรับ SLA และมีคู่ค้าสำรอง', 'วราภรณ์', 'ปิดแล้ว'],
        ['R-06', 'ผู้ใช้', 'พนักงานต่อต้านระบบใหม่', 3, 3, 'Mitigate', 'อบรมภาคปฏิบัติ + Change Champion', 'วราภรณ์', 'กำลังเฝ้าระวัง'],
        ['R-07', 'งบประมาณ', 'อัตราแลกเปลี่ยนค่าไลเซนส์ผันผวน', 2, 2, 'Accept', 'กันงบสำรอง Contingency 10%', 'ธนกฤต', 'เฝ้าระวัง'],
        ['R-08', 'ความปลอดภัย', 'ช่องโหว่การเข้าถึงข้อมูลสำคัญ', 1, 5, 'Mitigate', 'ทำ Penetration Test & 2FA ก่อน Go-Live', 'อารียา', 'เปิดอยู่'],
      ].map(([code, cat, desc, l, imp, strat, plan, owner, st], i) => {
        const r = 5 + i;
        return [
          code, cat, desc, l, imp,
          fx(`D${r}*E${r}`),
          fx(`IF(F${r}>=15,"วิกฤต",IF(F${r}>=10,"สูง",IF(F${r}>=5,"ปานกลาง","ต่ำ")))`),
          strat, plan, owner, st,
        ];
      }),
      totalLabel: 'สรุปทะเบียนความเสี่ยง',
    }, t);

    // 5x5 Heatmap sheet
    const hm = wb.addWorksheet(safeSheetName(wb, 'Risk Matrix 5x5 Heatmap'), {
      properties: { tabColor: { argb: 'FFDC2626' } },
      views: [{ showGridLines: true }],
    });
    hm.columns = [{ width: 22 }, { width: 14 }, { width: 14 }, { width: 14 }, { width: 14 }, { width: 14 }];
    styleBanner(hm, 6, 'เมทริกซ์ความเสี่ยง 5×5 (Risk Assessment Heatmap)', 'นับจำนวนความเสี่ยงจริงในแต่ละช่องอัตโนมัติด้วย COUNTIFS จากทะเบียนความเสี่ยง', t);
    hm.getRow(3).height = 10;
    const hRow = hm.getRow(4);
    ['โอกาสเกิด \\ ผลกระทบ', '1 - น้อยมาก', '2 - น้อย', '3 - ปานกลาง', '4 - มาก', '5 - ร้ายแรง'].forEach((h, i) => { hRow.getCell(i + 1).value = h; });
    styleTableHeader(hRow, 6, t.secondary);
    const q = quoteSheet(reg.ws.name);
    const lLabels = ['5 - เกิดเกือบแน่นอน', '4 - มีโอกาสสูง', '3 - ปานกลาง', '2 - น้อย', '1 - น้อยมาก'];
    for (let li = 0; li < 5; li += 1) {
      const lVal = 5 - li;
      const r = hm.getRow(5 + li);
      r.height = 38;
      const lc = r.getCell(1);
      lc.value = lLabels[li];
      lc.font = { name: FONT_THAI, size: 9.5, bold: true, color: { argb: 'FFFFFFFF' } };
      lc.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: t.secondary } };
      lc.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
      for (let imp = 1; imp <= 5; imp += 1) {
        const score = lVal * imp;
        const c = r.getCell(1 + imp);
        c.value = fx(`"${score} ("&COUNTIFS(${q}!$D$5:$D$12,${lVal},${q}!$E$5:$E$12,${imp})&")"`);
        const bg = score >= 15 ? 'FFFECACA' : score >= 10 ? 'FFFED7AA' : score >= 5 ? 'FFFEF08A' : 'FFBBF7D0';
        const fg = score >= 15 ? 'FF991B1B' : score >= 10 ? 'FF9A3412' : score >= 5 ? 'FF854D0E' : 'FF166534';
        c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };
        c.font = { name: FONT_THAI, size: 10.5, bold: true, color: { argb: fg } };
        c.alignment = { vertical: 'middle', horizontal: 'center' };
        c.border = { top: { style: 'thin', color: { argb: 'FF94A3B8' } }, bottom: { style: 'thin', color: { argb: 'FF94A3B8' } }, left: { style: 'thin', color: { argb: 'FF94A3B8' } }, right: { style: 'thin', color: { argb: 'FF94A3B8' } } };
      }
    }
    setupPrintLandscape(hm);
    if (id === 'pm-41') hm.orderNo = 0;

    return finish(
      [[reg.ws.name, 'ทะเบียนความเสี่ยงคำนวณคะแนน L×I อัตโนมัติ'], [hm.name, 'แผนที่ความร้อน 5×5 นับจำนวนความเสี่ยงด้วย COUNTIFS']],
      [['=D*E', 'คำนวณคะแนนความเสี่ยง (Likelihood × Impact)'], ['=COUNTIFS(...)', 'นับจำนวนความเสี่ยงลงใน Heatmap 5×5 อัตโนมัติ']]
    );
  }

  // ---------- 10. RAID LOG 4 TABS (pm-42) ----------
  if (id === 'pm-42') {
    const rTab = buildStructuredSheet(wb, {
      sheetName: '1. Risks (ความเสี่ยง)',
      bannerTitle: 'RAID Log — Risks (ความเสี่ยงโครงการ)',
      bannerSubtitle: 'ติดตามความเสี่ยงและคะแนน L×I อัตโนมัติ',
      columns: [
        { header: 'ID', width: 8, align: 'center' }, { header: 'ความเสี่ยง', width: 32 },
        { header: 'L (1-5)', width: 9, align: 'center', isInput: true }, { header: 'I (1-5)', width: 9, align: 'center', isInput: true },
        { header: 'คะแนน', width: 9, align: 'center', isFormula: true }, { header: 'ผู้ดูแล', width: 13, align: 'center' },
        { header: 'แผนรับมือ', width: 28 }, { header: 'สถานะ', width: 12, align: 'center' },
      ],
      rows: [
        ['R-01', 'ข้อมูลเดิมซ้ำซ้อนก่อนย้ายระบบ', 4, 5, fx('C5*D5'), 'พิมพ์ชนก', 'ล้างข้อมูลล่วงหน้า', 'Open'],
        ['R-02', 'ผู้ขายส่งอุปกรณ์ล่าช้า', 3, 4, fx('C6*D6'), 'วราภรณ์', 'สำรองคู่ค้าเจ้าที่ 2', 'Open'],
        ['R-03', 'ผู้ใช้ไม่คุ้นเคยระบบใหม่', 2, 3, fx('C7*D7'), 'สุภาวดี', 'จัดอบรม 5 รุ่น', 'Closed'],
      ],
    }, t);
    const aTab = buildStructuredSheet(wb, {
      sheetName: '2. Assumptions (สมมติฐาน)',
      bannerTitle: 'RAID Log — Assumptions (สมมติฐานโครงการ)',
      bannerSubtitle: 'บันทึกสมมติฐานที่ใช้วางแผนและยืนยันความถูกต้อง',
      columns: [
        { header: 'ID', width: 8, align: 'center' }, { header: 'สมมติฐาน', width: 36 },
        { header: 'ผลกระทบหากไม่เป็นจริง', width: 26 }, { header: 'ผู้ยืนยัน', width: 14, align: 'center' },
        { header: 'สถานะ', width: 12, align: 'center' },
      ],
      rows: [
        ['A-01', 'ทุกแผนกส่งตัวแทนเข้าร่วม UAT ได้ครบ 100%', 'UAT ล่าช้า 2 สัปดาห์', 'COO', 'Validated'],
        ['A-02', 'อินเทอร์เน็ตสำนักงานมีความเร็ว ≥ 500 Mbps', 'ระบบคลาวด์หน่วง', 'IT Lead', 'Open'],
        ['A-03', 'งบประมาณได้รับอนุมัติก่อน 1 ม.ค. 2569', 'เริ่มโครงการล่าช้า', 'CFO', 'Validated'],
      ],
    }, t);
    const iTab = buildStructuredSheet(wb, {
      sheetName: '3. Issues (ประเด็นปัญหา)',
      bannerTitle: 'RAID Log — Issues (ปัญหาที่เกิดขึ้นจริง)',
      bannerSubtitle: 'บันทึกและติดตามการแก้ไขปัญหาเร่งด่วน',
      columns: [
        { header: 'ID', width: 8, align: 'center' }, { header: 'ประเด็นปัญหา', width: 34 },
        { header: 'ความเร่งด่วน', width: 12, align: 'center' }, { header: 'ผู้แก้ไข', width: 13, align: 'center' },
        { header: 'กำหนดเสร็จ', width: 12, align: 'center' }, { header: 'สถานะ', width: 12, align: 'center' },
      ],
      rows: [
        ['I-01', 'สิทธิ์เข้าถึง Server ทดสอบยังไม่เปิด', 'High', 'ณัฐพล', '2026-12-12', 'Open'],
        ['I-02', 'แบบฟอร์มใบกำกับภาษียังไม่สรุปโลโก้', 'Medium', 'พิมพ์ชนก', '2026-12-15', 'Open'],
        ['I-03', 'ไฟล์รายชื่อพนักงานมีรหัสซ้ำ 3 รายการ', 'Low', 'HR', '2026-12-06', 'Closed'],
      ],
    }, t);
    const dTab = buildStructuredSheet(wb, {
      sheetName: '4. Dependencies (การพึ่งพา)',
      bannerTitle: 'RAID Log — Dependencies (การพึ่งพาระหว่างงาน)',
      bannerSubtitle: 'ติดตามงานภายนอกหรือหน่วยงานอื่นที่ต้องเสร็จก่อน',
      columns: [
        { header: 'ID', width: 8, align: 'center' }, { header: 'งานที่ต้องพึ่งพา', width: 32 },
        { header: 'หน่วยงาน/ผู้ส่งมอบ', width: 18, align: 'center' }, { header: 'ประเภท', width: 12, align: 'center' },
        { header: 'วันที่ต้องการ', width: 12, align: 'center' }, { header: 'สถานะ', width: 12, align: 'center' },
      ],
      rows: [
        ['D-01', 'API เชื่อมต่อธนาคาร (Payment Gateway)', 'ธนาคารคู่ค้า', 'External', '2026-12-20', 'Open'],
        ['D-02', 'อนุมัตินโยบาย PDPA จากฝ่ายกฎหมาย', 'Legal Dept', 'Internal', '2026-12-18', 'Open'],
        ['D-03', 'จัดส่งเครื่องสแกนบาร์โค้ด 10 เครื่อง', 'Vendor B', 'External', '2026-12-05', 'Closed'],
      ],
    }, t);
    buildDashboardSheet(wb, {
      title: 'DASHBOARD — RAID LOG MASTER SUMMARY',
      subtitle: 'สรุปสถานะ Risks, Assumptions, Issues, Dependencies จาก 4 แท็บอัตโนมัติ',
      cards: [
        { label: 'Risks เปิดอยู่', value: fx(`COUNTIF(${quoteSheet(rTab.ws.name)}!H5:H7,"Open")`), numFmt: '0" รายการ"', sub: 'Open Risks', accent: 'FFBE123C' },
        { label: 'Assumptions รอยืนยัน', value: fx(`COUNTIF(${quoteSheet(aTab.ws.name)}!E5:E7,"Open")`), numFmt: '0" รายการ"', sub: 'Pending Check', accent: 'FFD97706' },
        { label: 'Issues เปิดอยู่', value: fx(`COUNTIF(${quoteSheet(iTab.ws.name)}!F5:F7,"Open")`), numFmt: '0" รายการ"', sub: 'Active Issues', accent: 'FFDC2626' },
        { label: 'Dependencies รอส่งมอบ', value: fx(`COUNTIF(${quoteSheet(dTab.ws.name)}!F5:F7,"Open")`), numFmt: '0" รายการ"', sub: 'Open Dependencies', accent: 'FF0284C7' },
      ],
      summarySectionTitle: 'ภาพรวม RAID ทั้ง 4 หมวดหมู่',
      summaryHeaders: ['หมวดหมู่', 'ทั้งหมด', 'เปิดอยู่ (Open)', 'ปิด/ยืนยันแล้ว', '% ปิดงาน'],
      summaryRows: [
        ['Risks (ความเสี่ยง)', fx(`COUNTA(${quoteSheet(rTab.ws.name)}!A5:A7)`), fx(`COUNTIF(${quoteSheet(rTab.ws.name)}!H5:H7,"Open")`), fx(`COUNTIF(${quoteSheet(rTab.ws.name)}!H5:H7,"Closed")`), fx('IFERROR(D10/B10,0)')],
        ['Assumptions (สมมติฐาน)', fx(`COUNTA(${quoteSheet(aTab.ws.name)}!A5:A7)`), fx(`COUNTIF(${quoteSheet(aTab.ws.name)}!E5:E7,"Open")`), fx(`COUNTIF(${quoteSheet(aTab.ws.name)}!E5:E7,"Validated")`), fx('IFERROR(D11/B11,0)')],
        ['Issues (ประเด็นปัญหา)', fx(`COUNTA(${quoteSheet(iTab.ws.name)}!A5:A7)`), fx(`COUNTIF(${quoteSheet(iTab.ws.name)}!F5:F7,"Open")`), fx(`COUNTIF(${quoteSheet(iTab.ws.name)}!F5:F7,"Closed")`), fx('IFERROR(D12/B12,0)')],
        ['Dependencies (การพึ่งพา)', fx(`COUNTA(${quoteSheet(dTab.ws.name)}!A5:A7)`), fx(`COUNTIF(${quoteSheet(dTab.ws.name)}!F5:F7,"Open")`), fx(`COUNTIF(${quoteSheet(dTab.ws.name)}!F5:F7,"Closed")`), fx('IFERROR(D13/B13,0)')],
      ],
      summaryAligns: ['left', 'center', 'center', 'center', 'right'],
      summaryNumFmts: [undefined, '0', '0', '0', '0.0%'],
      summaryTotalRow: ['รวมทั้งหมด', fx('SUM(B10:B13)'), fx('SUM(C10:C13)'), fx('SUM(D10:D13)'), fx('IFERROR(D14/B14,0)')],
    }, t);
    wb.worksheets[4].orderNo = 0;
    return finish(
      [
        ['Dashboard สรุปผล', 'รวมสถิติจากทั้ง 4 แท็บ RAID'],
        [rTab.ws.name, 'ทะเบียนความเสี่ยง'], [aTab.ws.name, 'สมมติฐานโครงการ'],
        [iTab.ws.name, 'ประเด็นปัญหาจริง'], [dTab.ws.name, 'การพึ่งพาระหว่างงาน'],
      ],
      [['=COUNTIF(...,"Open")', 'นับรายการที่ยังเปิดอยู่ข้ามชีตอัตโนมัติ']]
    );
  }

  // ---------- 11. RACI / RASCI / ROLES (pm-20, pm-47, pm-49) ----------
  if (id === 'pm-20' || id === 'pm-49' || id === 'pm-47') {
    const isRasci = id === 'pm-49';
    const mat = buildStructuredSheet(wb, {
      sheetName: isRasci ? 'RASCI Matrix' : id === 'pm-20' ? 'RACI Matrix' : 'Roles & Responsibilities',
      bannerTitle: tpl.title,
      bannerSubtitle: isRasci
        ? 'R = Responsible | A = Accountable (ต้องมี 1 คนต่องาน!) | S = Support | C = Consulted | I = Informed'
        : 'R = ผู้ลงมือทำ | A = ผู้อนุมัติรับผิดชอบหลัก (ต้องมี 1 คนต่องาน!) | C = ที่ปรึกษา | I = ผู้รับทราบ',
      columns: [
        { header: 'รหัส', width: 8, align: 'center' },
        { header: 'เฟสงาน', width: 13, align: 'center' },
        { header: 'กิจกรรม / ผลส่งมอบ', width: 28 },
        { header: 'Sponsor', width: 10, align: 'center', isInput: true },
        { header: 'PM', width: 10, align: 'center', isInput: true },
        { header: 'BA / Analyst', width: 11, align: 'center', isInput: true },
        { header: 'Dev / Eng', width: 10, align: 'center', isInput: true },
        { header: 'QA / QC', width: 10, align: 'center', isInput: true },
        { header: 'Ops / User', width: 10, align: 'center', isInput: true },
        { header: 'ตรวจจำนวน A', width: 12, align: 'center', isFormula: true },
        { header: 'ตรวจจำนวน R', width: 12, align: 'center', isFormula: true },
      ],
      rows: [
        ['1.1', 'Initiation', 'จัดทำและอนุมัติ Project Charter', 'A', 'R', 'C', 'I', 'I', 'C'],
        ['1.2', 'Initiation', 'ประชุม Kickoff โครงการ', 'I', 'A', isRasci ? 'S' : 'R', 'I', 'I', 'I'],
        ['2.1', 'Planning', 'เก็บความต้องการ (SRS)', 'I', 'A', 'R', 'C', 'C', 'C'],
        ['2.2', 'Planning', 'วางแผนงบประมาณและไทม์ไลน์', 'A', 'R', isRasci ? 'S' : 'C', 'C', 'I', 'I'],
        ['3.1', 'Execution', 'ออกแบบและพัฒนาระบบหลัก', 'I', 'A', 'C', 'R', 'C', 'I'],
        ['3.2', 'Execution', 'ย้ายข้อมูลและตั้งค่าสิทธิ์', 'I', 'A', isRasci ? 'S' : 'R', 'R', 'C', 'C'],
        ['4.1', 'Testing', 'ทดสอบระบบ SIT & UAT', 'I', 'A', 'C', isRasci ? 'S' : 'C', 'R', 'R'],
        ['5.1', 'Closing', 'อบรมและส่งมอบโครงการ', 'A', 'R', isRasci ? 'S' : 'C', 'I', 'C', 'I'],
      ].map((row, i) => {
        const r = 5 + i;
        return [
          ...row,
          fx(`IF(COUNTIF(D${r}:I${r},"A")=1,"OK (1)","ต้องมี A=1!")`),
          fx(`IF(COUNTIF(D${r}:I${r},"R")>=1,"OK ("&COUNTIF(D${r}:I${r},"R")&")","ขาด R!")`),
        ];
      }),
      enableAutoFilter: true,
      footerNotes: ['หลักการสากล: ทุกกิจกรรมต้องมีผู้รับผิดชอบหลัก (A) เพียง 1 คน และมีผู้ลงมือทำ (R) อย่างน้อย 1 คน'],
    }, t);
    return finish(
      [[mat.ws.name, 'ตาราง RACI/RASCI พร้อมสูตรตรวจสอบความถูกต้องของบทบาท A และ R']],
      [['=COUNTIF(D:I,"A")=1', 'ตรวจสอบว่าแต่ละงานมีผู้อนุมัติ A เพียง 1 คน'], ['=COUNTIF(D:I,"R")>=1', 'ตรวจสอบว่าทุกงานมีผู้ลงมือทำจริง']]
    );
  }

  // ---------- 12. RESOURCE CAPACITY PLAN (pm-22) ----------
  if (id === 'pm-22') {
    const res = buildStructuredSheet(wb, {
      sheetName: 'Resource Capacity Plan',
      bannerTitle: tpl.title,
      bannerSubtitle: 'ตรวจสอบชั่วโมงว่าง vs ชั่วโมงที่จัดสรร | แจ้งเตือน Overallocated อัตโนมัติเมื่อเกิน 100%',
      columns: [
        { header: 'ชื่อสมาชิก / ทรัพยากร', width: 22 },
        { header: 'ตำแหน่ง', width: 15, align: 'center' },
        { header: 'เรท/ชม. (฿)', width: 11, align: 'right', numFmt: '#,##0', isInput: true },
        { header: 'ชม.ว่าง/เดือน', width: 12, align: 'right', numFmt: '#,##0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'W1 (ชม.)', width: 9, align: 'center', isInput: true },
        { header: 'W2 (ชม.)', width: 9, align: 'center', isInput: true },
        { header: 'W3 (ชม.)', width: 9, align: 'center', isInput: true },
        { header: 'W4 (ชม.)', width: 9, align: 'center', isInput: true },
        { header: 'จัดสรรรวม', width: 11, align: 'right', numFmt: '#,##0', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'Utilization %', width: 12, align: 'right', numFmt: '0.0%', isFormula: true, totalFormula: (_c, f, l) => fx(`IFERROR(SUM(I${f}:I${l})/SUM(D${f}:D${l}),0)`) },
        { header: 'ต้นทุนรวม (฿)', width: 14, align: 'right', numFmt: '#,##0', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'สถานะโหลดงาน', width: 15, align: 'center', isFormula: true },
      ],
      rows: [
        ['นายธนกฤต วงศ์สวัสดิ์', 'PM', 550, 160, 36, 40, 38, 36],
        ['น.ส.พิมพ์ชนก รัตนกุล', 'Business Analyst', 420, 160, 42, 44, 40, 42],
        ['นายณัฐพล ศรีสุข', 'Lead Developer', 480, 160, 45, 48, 46, 40],
        ['นายกิตติพงษ์ ช่างเก่ง', 'Frontend Dev', 390, 160, 35, 38, 40, 38],
        ['น.ส.อารียา ใจงาม', 'QA Engineer', 350, 160, 24, 30, 40, 44],
        ['น.ส.วราภรณ์ สุขใจ', 'Coordinator', 300, 160, 32, 32, 30, 32],
      ].map(([name, role, rate, cap, w1, w2, w3, w4], i) => {
        const r = 5 + i;
        return [
          name, role, rate, cap, w1, w2, w3, w4,
          fx(`SUM(E${r}:H${r})`),
          fx(`IFERROR(I${r}/D${r},0)`),
          fx(`I${r}*C${r}`),
          fx(`IF(J${r}>1,"Overallocated!",IF(J${r}>=0.85,"กำลังเต็ม","มีเวลาว่าง"))`),
        ];
      }),
      totalLabel: 'รวมทั้งทีม',
    }, t);
    return finish(
      [[res.ws.name, 'วางแผนชั่วโมงกำลังคน 4 สัปดาห์พร้อมแจ้งเตือนโหลดงานเกิน 100%']],
      [['=I/D', 'คำนวณอัตราการใช้กำลังคน (Utilization %)'], ['=IF(J>1,"Overallocated!",...)', 'แจ้งเตือนเมื่อจัดสรรงานเกินกำลัง']]
    );
  }

  // ---------- 13. PROJECT TIMESHEET & LABOR COST (pm-19) ----------
  if (id === 'pm-19') {
    const ts = buildStructuredSheet(wb, {
      sheetName: 'Project Timesheet',
      bannerTitle: tpl.title,
      bannerSubtitle: 'บันทึกชั่วโมงทำงานปกติและ OT 1.5x เพื่อสรุปต้นทุนค่าแรงโครงการอัตโนมัติ',
      metaPairs: [
        ['โครงการ:', 'ERP & Digital Workflow 2569'], ['รอบสัปดาห์:', '8 – 14 ธ.ค. 2569'],
        ['ผู้จัดการโครงการ:', 'นายธนกฤต วงศ์สวัสดิ์'], ['รหัสต้นทุน (Cost Code):', 'PRJ-2026-ERP'],
      ],
      columns: [
        { header: 'พนักงาน', width: 20 }, { header: 'รหัสงาน WBS', width: 11, align: 'center' },
        { header: 'จ.', width: 6.5, align: 'center', isInput: true }, { header: 'อ.', width: 6.5, align: 'center', isInput: true },
        { header: 'พ.', width: 6.5, align: 'center', isInput: true }, { header: 'พฤ.', width: 6.5, align: 'center', isInput: true },
        { header: 'ศ.', width: 6.5, align: 'center', isInput: true }, { header: 'ส.', width: 6.5, align: 'center', isInput: true },
        { header: 'อา.', width: 6.5, align: 'center', isInput: true },
        { header: 'ชม.ปกติ', width: 9, align: 'right', numFmt: '0.0', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'ชม. OT', width: 9, align: 'right', numFmt: '0.0', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'เรท/ชม.', width: 10, align: 'right', numFmt: '#,##0', isInput: true },
        { header: 'ต้นทุนรวม (฿)', width: 14, align: 'right', numFmt: '#,##0.00', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
      ],
      rows: [
        ['นายธนกฤต วงศ์สวัสดิ์', '1.1', 8, 8, 8, 8, 8, 0, 0, 550],
        ['น.ส.พิมพ์ชนก รัตนกุล', '1.2', 8, 9, 8, 9, 8, 0, 0, 420],
        ['นายณัฐพล ศรีสุข', '1.3', 8, 8, 10, 9, 8, 4, 0, 480],
        ['นายกิตติพงษ์ ช่างเก่ง', '1.3', 8, 8, 8, 8, 8, 0, 0, 390],
        ['น.ส.อารียา ใจงาม', '1.4', 8, 8, 8, 8, 8, 2, 0, 350],
      ].map((r, i) => {
        const rn = 8 + i; // 4 metaPairs -> headerRow = 7, firstDataRow = 8
        const rate = r[r.length - 1];
        return [
          ...r.slice(0, -1),
          fx(`MIN(40,SUM(C${rn}:I${rn}))`),
          fx(`MAX(0,SUM(C${rn}:I${rn})-40)`),
          rate,
          fx(`J${rn}*L${rn}+K${rn}*L${rn}*1.5`),
        ];
      }),
      totalLabel: 'รวมค่าแรงสัปดาห์นี้',
      signatures: [{ role: 'ผู้บันทึก / พนักงาน', line: '............................' }, { role: 'Project Manager (อนุมัติ)', line: '............................' }],
    }, t);
    return finish(
      [[ts.ws.name, 'ใบบันทึกเวลาโครงการแยก ชม.ปกติ / OT 1.5x และต้นทุนค่าแรง']],
      [['=MIN(40,SUM(C:I))', 'แยกชั่วโมงปกติไม่เกิน 40 ชม./สัปดาห์'], ['=J*L+K*L*1.5', 'คำนวณค่าแรงรวม OT 1.5 เท่า']]
    );
  }

  // ---------- 14. PRIORITIZATION / GAP / DECISION MATRIX (pm-34, pm-35, pm-45) ----------
  if (id === 'pm-34' || id === 'pm-45') {
    const isDec = id === 'pm-45';
    const dm = buildStructuredSheet(wb, {
      sheetName: isDec ? 'Decision Matrix' : 'Prioritization Matrix',
      bannerTitle: tpl.title,
      bannerSubtitle: 'ให้คะแนน 1–5 ในแต่ละเกณฑ์ | คำนวณคะแนนถ่วงน้ำหนัก (Weighted Score) และจัดอันดับ RANK อัตโนมัติ',
      metaPairs: [
        ['น้ำหนักรวมต้อง = 100%:', '35% + 25% + 20% + 20%'],
        ['ระดับคะแนน:', '1 = ต่ำมาก | 3 = ปานกลาง | 5 = สูงมาก'],
      ],
      columns: [
        { header: isDec ? 'ทางเลือก / ข้อเสนอ' : 'ชื่อโครงการ / งาน', width: 28 },
        { header: 'คุณค่าธุรกิจ (35%)', width: 15, align: 'center', numFmt: '0.0', isInput: true },
        { header: 'ความคุ้มค่าต้นทุน (25%)', width: 16, align: 'center', numFmt: '0.0', isInput: true },
        { header: 'ความเร่งด่วน (20%)', width: 15, align: 'center', numFmt: '0.0', isInput: true },
        { header: 'ความพร้อมทีม (20%)', width: 15, align: 'center', numFmt: '0.0', isInput: true },
        { header: 'คะแนนรวม (/5)', width: 14, align: 'right', numFmt: '0.00', isFormula: true },
        { header: 'อันดับ (Rank)', width: 12, align: 'center', numFmt: '0', isFormula: true },
        { header: 'ข้อเสนอแนะ', width: 16, align: 'center', isFormula: true },
      ],
      rows: [
        [isDec ? 'ทางเลือก A: Cloud ERP SaaS' : 'โครงการ ERP & Automation', 4.8, 4.2, 4.5, 4.4],
        [isDec ? 'ทางเลือก B: On-Premise ERP' : 'โครงการ Smart CMMS โรงงาน', 4.2, 3.4, 3.8, 3.9],
        [isDec ? 'ทางเลือก C: พัฒนาเองทั้งหมด' : 'โครงการปรับปรุงเว็บไซต์ขาย', 4.5, 4.6, 4.0, 4.2],
        [isDec ? 'ทางเลือก D: อัปเกรดระบบเดิม' : 'โครงการอบรม AI ทั้งองค์กร', 3.6, 4.8, 3.5, 4.5],
        [isDec ? 'ทางเลือก E: Hybrid Module' : 'โครงการคลังสินค้าบาร์โค้ด', 4.0, 3.8, 4.2, 3.6],
      ].map(([name, s1, s2, s3, s4], i) => {
        const r = 7 + i; // 2 metaPairs -> firstDataRow = 7
        return [
          name, s1, s2, s3, s4,
          fx(`B${r}*0.35+C${r}*0.25+D${r}*0.20+E${r}*0.20`),
          fx(`RANK(F${r},$F$7:$F$11)`),
          fx(`IF(G${r}<=2,"ทำทันที (Top)",IF(G${r}<=4,"วางแผนเฟสถัดไป","พิจารณาทบทวน"))`),
        ];
      }),
      enableAutoFilter: true,
    }, t);
    return finish(
      [[dm.ws.name, 'ตารางคะแนนถ่วงน้ำหนักพร้อมจัดอันดับ RANK อัตโนมัติ']],
      [['=B*0.35+C*0.25+D*0.2+E*0.2', 'คำนวณคะแนนถ่วงน้ำหนักรวม'], ['=RANK(F,$F$7:$F$11)', 'จัดอันดับอัตโนมัติ']]
    );
  }

  if (id === 'pm-35') {
    const gap = buildStructuredSheet(wb, {
      sheetName: 'Gap Analysis',
      bannerTitle: tpl.title,
      bannerSubtitle: 'เปรียบเทียบสถานะปัจจุบัน (Current) กับเป้าหมายอนาคต (Future State) และคำนวณ % ช่องว่างอัตโนมัติ',
      columns: [
        { header: 'มิติ / ด้านที่ประเมิน', width: 18, align: 'center' },
        { header: 'หัวข้อ / ตัวชี้วัด KPI', width: 26 },
        { header: 'ปัจจุบัน (Current)', width: 14, align: 'right', numFmt: '0.0', isInput: true },
        { header: 'เป้าหมาย (Target)', width: 14, align: 'right', numFmt: '0.0', isInput: true },
        { header: 'ช่องว่าง (Gap)', width: 13, align: 'right', numFmt: '0.0', isFormula: true },
        { header: '% ที่ต้องพัฒนา', width: 13, align: 'right', numFmt: '0.0%', isFormula: true },
        { header: 'สาเหตุหลัก (Root Cause)', width: 24 },
        { header: 'แผนปฏิบัติการปิดช่องว่าง', width: 26 },
        { header: 'ผู้รับผิดชอบ', width: 12, align: 'center' },
      ],
      rows: [
        ['กระบวนการ', 'ความแม่นยำสต็อกสินค้า (%)', 84, 99, 'บันทึกด้วยมือล่าช้า', 'นำระบบบาร์โค้ดและตรวจนับรายสัปดาห์มาใช้', 'คลังสินค้า'],
        ['การเงิน', 'ปิดงบการเงินทันกำหนด (%)', 65, 100, 'รอเอกสารข้ามแผนก', 'เชื่อมระบบ ERP & e-Approval', 'บัญชี'],
        ['เทคโนโลยี', 'อัตโนมัติในงานเอกสาร (%)', 35, 85, 'ยังใช้แบบฟอร์มกระดาษ', 'เปลี่ยนเป็น Online Form + Workflow', 'IT'],
        ['บุคลากร', 'ทักษะวิเคราะห์ข้อมูล (เต็ม 5)', 2.8, 4.5, 'ขาดหลักสูตรอบรม', 'จัด Workshop Excel & BI รายไตรมาส', 'HR'],
        ['ลูกค้า', 'ความพึงพอใจ CSAT (%)', 78, 92, 'ตอบกลับล่าช้า', 'ตั้ง SLA ตอบกลับภายใน 2 ชม.', 'ฝ่ายบริการ'],
        ['การผลิต', 'ประสิทธิภาพเครื่องจักร OEE (%)', 68, 85, 'ซ่อมฉุกเฉินบ่อย', 'ใช้แผน PM เชิงป้องกัน (CMMS)', 'วิศวกรรม'],
      ].map(([area, kpi, cur, tgt, root, act, owner], i) => {
        const r = 5 + i;
        return [area, kpi, cur, tgt, fx(`D${r}-C${r}`), fx(`IFERROR((D${r}-C${r})/D${r},0)`), root, act, owner];
      }),
      totalLabel: 'สรุปเฉลี่ย',
    }, t);
    return finish(
      [[gap.ws.name, 'วิเคราะห์ช่องว่าง Current vs Future State พร้อม Action Plan']],
      [['=D-C', 'คำนวณขนาดช่องว่าง (Gap)'], ['=(D-C)/D', 'คำนวณเปอร์เซ็นต์ที่ต้องพัฒนาเพิ่ม']]
    );
  }

  // ---------- 15. STAKEHOLDERS & COMMUNICATION (pm-36, pm-40, pm-43, pm-46) ----------
  if (id === 'pm-36' || id === 'pm-40' || id === 'pm-43' || id === 'pm-46') {
    if (id === 'pm-46') {
      const com = buildStructuredSheet(wb, {
        sheetName: 'Communication Plan',
        bannerTitle: tpl.title,
        bannerSubtitle: 'แผนการสื่อสารโครงการ: ส่งอะไร ให้ใคร ช่องทางใด ความถี่เท่าไร และใครรับผิดชอบ',
        columns: [
          { header: 'รหัส', width: 8, align: 'center' },
          { header: 'หัวข้อการสื่อสาร / รายงาน', width: 26 },
          { header: 'วัตถุประสงค์', width: 24 },
          { header: 'กลุ่มเป้าหมาย', width: 18 },
          { header: 'ช่องทาง', width: 14, align: 'center' },
          { header: 'ความถี่', width: 12, align: 'center' },
          { header: 'ผู้ส่ง / เจ้าของ', width: 13, align: 'center' },
          { header: 'ครั้ง/ไตรมาส', width: 11, align: 'center', numFmt: '0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
          { header: 'สถานะ', width: 12, align: 'center' },
        ],
        rows: [
          ['C-01', 'Executive Status Report', 'สรุป KPI/งบ/ความเสี่ยงวิกฤต', 'CEO & Board', 'Email + Meeting', 'รายเดือน', 'PM', 3, 'Active'],
          ['C-02', 'Weekly Team Standup', 'ติดตามงานและปัญหาประจำสัปดาห์', 'Core Team', 'MS Teams', 'รายสัปดาห์', 'PM', 12, 'Active'],
          ['C-03', 'Steering Committee Review', 'ขออนุมัติ Change & Milestone', 'Sponsor / VP', 'ประชุมห้องใหญ่', 'รายเดือน', 'PMO', 3, 'Active'],
          ['C-04', 'Daily Dev Sync', 'อัปเดตงานพัฒนาและแก้บั๊ก', 'Dev & QA', 'Chat / Standup', 'รายวัน', 'Tech Lead', 60, 'Active'],
          ['C-05', 'User Newsletter / Rollout', 'ประชาสัมพันธ์วันอบรมและ Go-Live', 'พนักงานทุกคน', 'Line OA / Email', '2 สัปดาห์', 'HR / Coord', 6, 'Active'],
          ['C-06', 'Vendor SLA Review', 'ตรวจรับงานคู่ค้าและงวดจ่าย', 'Vendor A/B', 'Online Call', 'รายเดือน', 'จัดซื้อ', 3, 'Active'],
        ],
        totalLabel: 'รวมรอบการสื่อสาร/ไตรมาส',
      }, t);
      return finish(
        [[com.ws.name, 'เมทริกซ์แผนการสื่อสารโครงการครบทุกกลุ่มเป้าหมาย']],
        [['=SUM(H5:H10)', 'สรุปจำนวนรอบการสื่อสารรวมต่อไตรมาส']]
      );
    }

    const st = buildStructuredSheet(wb, {
      sheetName: 'Stakeholder Register',
      bannerTitle: tpl.title,
      bannerSubtitle: 'คำนวณกลยุทธ์การบริหารผู้มีส่วนได้ส่วนเสีย 4 ควอดรันต์อัตโนมัติจาก Power (1–5) × Interest (1–5)',
      columns: [
        { header: 'รหัส', width: 8, align: 'center' },
        { header: 'ชื่อ / ตำแหน่ง', width: 22 },
        { header: 'หน่วยงาน / ฝ่าย', width: 15, align: 'center' },
        { header: 'อีเมล / โทรติดต่อ', width: 20 },
        { header: 'อำนาจ (1-5)', width: 11, align: 'center', isInput: true },
        { header: 'ความสนใจ (1-5)', width: 12, align: 'center', isInput: true },
        { header: 'ทัศนคติ', width: 12, align: 'center' },
        { header: 'กลยุทธ์ 4 ควอดรันต์', width: 20, align: 'center', isFormula: true },
        { header: 'ความคาดหวังหลัก', width: 24 },
      ],
      rows: [
        ['S-01', 'คุณสุภาวดี (COO)', 'ผู้บริหารระดับสูง', 'coo@company.co.th', 5, 5, 'สนับสนุน', 'ลดต้นทุนและปิดงบเร็วขึ้น'],
        ['S-02', 'คุณสมศักดิ์ (CFO)', 'การเงินและบัญชี', 'cfo@company.co.th', 5, 3, 'เป็นกลาง', 'คุมงบไม่เกิน 2.45 ล้านบาท'],
        ['S-03', 'คุณพิมพ์ชนก (ผจก.บัญชี)', 'ฝ่ายบัญชี', 'acc@company.co.th', 3, 5, 'สนับสนุน', 'ออกรายงานภาษีอัตโนมัติ'],
        ['S-04', 'คุณณัฐพล (IT Lead)', 'ฝ่ายไอที', 'it@company.co.th', 4, 4, 'สนับสนุน', 'ระบบเสถียรและปลอดภัย'],
        ['S-05', 'คุณประเสริฐ (ผจก.คลัง)', 'คลังสินค้า', 'wh@company.co.th', 3, 4, 'กังวล', 'ใช้งานง่ายไม่เพิ่มงานซ้ำ'],
        ['S-06', 'ตัวแทนผู้จำหน่าย A', 'ภายนอก', 'sales@vendor.co.th', 2, 3, 'เป็นกลาง', 'ส่งมอบตรงเวลาและจ่ายตามงวด'],
        ['S-07', 'พนักงานทั่วไป', 'ทุกแผนก', 'all@company.co.th', 1, 2, 'เป็นกลาง', 'มีการอบรมและคู่มือชัดเจน'],
      ].map(([code, name, dept, contact, pwr, intr, att, exp], i) => {
        const r = 5 + i;
        return [
          code, name, dept, contact, pwr, intr, att,
          fx(`IF(AND(E${r}>=4,F${r}>=4),"Manage Closely",IF(AND(E${r}>=4,F${r}<4),"Keep Satisfied",IF(AND(E${r}<4,F${r}>=4),"Keep Informed","Monitor")))`),
          exp,
        ];
      }),
    }, t);
    const q = quoteSheet(st.ws.name);
    buildDashboardSheet(wb, {
      title: '4-QUADRANT STAKEHOLDER MAP SUMMARY',
      subtitle: 'จัดกลุ่มผู้มีส่วนได้ส่วนเสียอัตโนมัติตาม Power vs Interest',
      cards: [
        { label: 'Manage Closely', value: fx(`COUNTIF(${q}!H5:H11,"Manage Closely")`), numFmt: '0" คน"', sub: 'High Power / High Interest', accent: 'FFBE123C' },
        { label: 'Keep Satisfied', value: fx(`COUNTIF(${q}!H5:H11,"Keep Satisfied")`), numFmt: '0" คน"', sub: 'High Power / Low Interest', accent: 'FFD97706' },
        { label: 'Keep Informed', value: fx(`COUNTIF(${q}!H5:H11,"Keep Informed")`), numFmt: '0" คน"', sub: 'Low Power / High Interest', accent: 'FF0284C7' },
        { label: 'Monitor', value: fx(`COUNTIF(${q}!H5:H11,"Monitor")`), numFmt: '0" คน"', sub: 'Low Power / Low Interest', accent: 'FF059669' },
      ],
      summarySectionTitle: 'แนวทางการบริหารแต่ละควอดรันต์',
      summaryHeaders: ['ควอดรันต์', 'เกณฑ์คะแนน', 'จำนวน (คน)', 'แนวทางสื่อสารแนะนำ'],
      summaryRows: [
        ['Manage Closely', 'Power ≥ 4 & Interest ≥ 4', fx(`COUNTIF(${q}!H5:H11,"Manage Closely")`), 'ประชุมใกล้ชิดและขอความเห็นทุก Milestone'],
        ['Keep Satisfied', 'Power ≥ 4 & Interest < 4', fx(`COUNTIF(${q}!H5:H11,"Keep Satisfied")`), 'ส่งรายงานสรุปผู้บริหารสั้นกระชับรายเดือน'],
        ['Keep Informed', 'Power < 4 & Interest ≥ 4', fx(`COUNTIF(${q}!H5:H11,"Keep Informed")`), 'อัปเดตความคืบหน้าและชวนร่วมทดสอบ UAT'],
        ['Monitor', 'Power < 4 & Interest < 4', fx(`COUNTIF(${q}!H5:H11,"Monitor")`), 'แจ้งข่าวสารสำคัญผ่านอีเมล/ประกาศทั่วไป'],
      ],
      summaryAligns: ['left', 'center', 'center', 'left'],
    }, t);
    if (id === 'pm-40') wb.worksheets[1].orderNo = 0;
    return finish(
      [[st.ws.name, 'ทะเบียนผู้มีส่วนได้ส่วนเสียพร้อมสูตรจัดกลุ่ม 4 ควอดรันต์'], ['Dashboard สรุปผล', 'สรุปจำนวนผู้มีส่วนได้ส่วนเสียในแต่ละควอดรันต์']],
      [['=IF(AND(Power>=4,Interest>=4),...)', 'จำแนกกลยุทธ์ 4 ควอดรันต์อัตโนมัติ']]
    );
  }

  // ---------- 16. KANBAN BOARD (pm-26) ----------
  if (id === 'pm-26') {
    const log = buildStructuredSheet(wb, {
      sheetName: 'Kanban Task Log',
      bannerTitle: 'ฐานข้อมูลการ์ดงาน Kanban (Task Backlog & Status)',
      bannerSubtitle: 'เปลี่ยนคอลัมน์ "สถานะคัมบัง" เพื่ออัปเดตตัวนับและเช็ค WIP Limit อัตโนมัติ',
      columns: [
        { header: 'Card ID', width: 9, align: 'center' },
        { header: 'ชื่องาน (User Story / Task)', width: 32 },
        { header: 'สถานะคัมบัง', width: 14, align: 'center', isInput: true },
        { header: 'ความสำคัญ', width: 12, align: 'center', isInput: true },
        { header: 'ผู้รับผิดชอบ', width: 14, align: 'center' },
        { header: 'Story Points', width: 12, align: 'center', numFmt: '0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'กำหนดเสร็จ', width: 12, align: 'center' },
      ],
      rows: [
        ['KB-01', 'ออกแบบหน้า Dashboard ผู้บริหาร', 'Done', 'High', 'ณัฐพล', 5, '2026-12-03'],
        ['KB-02', 'สร้างระบบ Login & สิทธิ์ RBAC', 'Done', 'High', 'กิตติพงษ์', 8, '2026-12-05'],
        ['KB-03', 'เชื่อม API ส่งออกไฟล์ Excel', 'In Review', 'High', 'ณัฐพล', 5, '2026-12-09'],
        ['KB-04', 'เขียน Test Case สำหรับ UAT', 'Doing', 'Medium', 'อารียา', 3, '2026-12-11'],
        ['KB-05', 'นำเข้าข้อมูลพนักงาน 120 คน', 'Doing', 'High', 'พิมพ์ชนก', 5, '2026-12-12'],
        ['KB-06', 'จัดทำคู่มือการใช้งานภาษาไทย', 'Doing', 'Low', 'วราภรณ์', 3, '2026-12-14'],
        ['KB-07', 'ตั้งค่าแจ้งเตือนอีเมลอัตโนมัติ', 'To-Do', 'Medium', 'กิตติพงษ์', 5, '2026-12-16'],
        ['KB-08', 'ปรับแต่งหน้าจอสำหรับมือถือ', 'To-Do', 'Medium', 'ณัฐพล', 5, '2026-12-18'],
        ['KB-09', 'เชื่อมต่อระบบ Line Notify / Push', 'Backlog', 'Low', 'กิตติพงษ์', 8, '2026-12-22'],
        ['KB-10', 'รายงานเปรียบเทียบรายปี 3 ปี', 'Backlog', 'Low', 'พิมพ์ชนก', 5, '2026-12-28'],
      ],
      totalLabel: 'รวม Story Points',
    }, t);
    const q = quoteSheet(log.ws.name);
    buildDashboardSheet(wb, {
      sheetName: 'Kanban Board Summary',
      title: 'AGILE KANBAN BOARD — 5 COLUMNS & WIP LIMITS',
      subtitle: 'สรุปจำนวนการ์ดงาน Story Points และแจ้งเตือน WIP Limit เกินกำหนดอัตโนมัติ',
      cards: [
        { label: 'การ์ดงานทั้งหมด', value: fx(`COUNTA(${q}!A5:A14)`), numFmt: '0" การ์ด"', sub: 'Total Cards' },
        { label: 'กำลังทำ (Doing)', value: fx(`COUNTIF(${q}!C5:C14,"Doing")`), numFmt: '0" / WIP 4"', sub: 'Work In Progress', accent: 'FF0284C7' },
        { label: 'รอตรวจ (In Review)', value: fx(`COUNTIF(${q}!C5:C14,"In Review")`), numFmt: '0" / WIP 3"', sub: 'Review Queue', accent: 'FFD97706' },
        { label: 'เสร็จสิ้น (Done)', value: fx(`COUNTIF(${q}!C5:C14,"Done")`), numFmt: '0" การ์ด"', sub: 'Completed', accent: 'FF059669' },
      ],
      summarySectionTitle: 'สรุป 5 คอลัมน์คัมบัง & ตรวจสอบ WIP Limit',
      summaryHeaders: ['คอลัมน์ Kanban', 'จำนวนการ์ด', 'Story Points', 'WIP Limit', 'สถานะ WIP'],
      summaryRows: [
        ['Backlog', 99], ['To-Do', 6], ['Doing', 4], ['In Review', 3], ['Done', 99],
      ].map(([colName, wip], i) => [
        colName,
        fx(`COUNTIF(${q}!C5:C14,"${colName}")`),
        fx(`SUMIF(${q}!C5:C14,"${colName}",${q}!F5:F14)`),
        wip === 99 ? '-' : wip,
        wip === 99 ? 'ไม่จำกัด' : fx(`IF(B${10 + i}>D${10 + i},"เกิน WIP!","ปกติ")`),
      ]),
      summaryAligns: ['left', 'center', 'center', 'center', 'center'],
      summaryTotalRow: ['รวมทั้งหมด', fx('SUM(B10:B14)'), fx('SUM(C10:C14)'), '', ''],
    }, t);
    wb.worksheets[1].orderNo = 0;
    return finish(
      [['Kanban Board Summary', 'สรุป 5 คอลัมน์ Agile พร้อมเช็ค WIP Limit'], [log.ws.name, 'ตารางรายการการ์ดงานทั้งหมด']],
      [['=COUNTIF(Status,"Doing")', 'นับจำนวนงานในแต่ละคอลัมน์'], ['=IF(Count>WIP,"เกิน WIP!","ปกติ")', 'เตือนเมื่อเปิดงานพร้อมกันเกินกำหนด']]
    );
  }

  // ---------- 17. ISSUE / CHANGE LOG / PUNCH LIST (pm-21, pm-23, pm-30) ----------
  if (id === 'pm-21' || id === 'pm-23' || id === 'pm-30') {
    const cfg = {
      'pm-21': {
        sName: 'Issue Tracker Log',
        cols: ['Issue ID', 'หมวดหมู่', 'รายละเอียดปัญหา', 'ความรุนแรง', 'ผู้แก้ไข', 'วันที่พบ', 'ผลกระทบ (฿)', 'สถานะ'],
        rows: [
          ['ISS-01', 'ระบบ', 'ส่งออกรายงาน PDF ภาษาไทยสระลอย', 'High', 'ณัฐพล', '2026-12-01', 0, 'กำลังแก้ไข'],
          ['ISS-02', 'ข้อมูล', 'ยอดสต็อกตั้งต้นต่างจากบัญชี 4 รายการ', 'High', 'พิมพ์ชนก', '2026-12-02', 18500, 'เปิดอยู่'],
          ['ISS-03', 'เครือข่าย', 'Wi-Fi คลังสินค้าอับสัญญาณโซน C', 'Medium', 'IT Support', '2026-12-03', 12000, 'แก้ไขแล้ว'],
          ['ISS-04', 'สิทธิ์', 'พนักงานใหม่เข้าเมนูอนุมัติไม่ได้', 'Low', 'แอดมิน', '2026-12-05', 0, 'แก้ไขแล้ว'],
          ['ISS-05', 'อุปกรณ์', 'เครื่องพิมพ์บาร์โค้ดติดขัด', 'Medium', 'ช่างเทคนิค', '2026-12-07', 4500, 'กำลังแก้ไข'],
        ],
        doneWord: 'แก้ไขแล้ว',
      },
      'pm-23': {
        sName: 'Change Request Log',
        cols: ['CR ID', 'ผู้ขอ', 'รายละเอียดการเปลี่ยนแปลง', 'ความสำคัญ', 'ผู้พิจารณา', 'วันที่ยื่น', 'งบเพิ่ม (฿)', 'สถานะ CCB'],
        rows: [
          ['CR-01', 'บัญชี', 'เพิ่มรายงาน ภ.ง.ด.1/3/53 อัตโนมัติ', 'High', 'CCB', '2026-11-20', 85000, 'อนุมัติแล้ว'],
          ['CR-02', 'ฝ่ายขาย', 'เพิ่มช่องส่วนลด 2 ชั้นในใบเสนอราคา', 'Medium', 'PM / Sponsor', '2026-11-28', 32000, 'อนุมัติแล้ว'],
          ['CR-03', 'คลังสินค้า', 'รองรับการสแกน QR ล็อตหมดอายุ', 'High', 'CCB', '2026-12-03', 65000, 'รอพิจารณา'],
          ['CR-04', 'HR', 'เชื่อมต่อเครื่องสแกนหน้าสาขาใหม่', 'Medium', 'IT / HR', '2026-12-05', 45000, 'รอพิจารณา'],
          ['CR-05', 'การตลาด', 'เปลี่ยนธีมสีรายงานพิเศษเทศกาล', 'Low', 'PM', '2026-12-07', 15000, 'ไม่อนุมัติ'],
        ],
        doneWord: 'อนุมัติแล้ว',
      },
      'pm-30': {
        sName: 'Quality Punch List',
        cols: ['PL ID', 'ตำแหน่ง/ห้อง', 'จุดบกพร่อง / งานเก็บรายละเอียด', 'ความเร่งด่วน', 'ผู้รับเหมา', 'วันที่ตรวจ', 'มูลค่าค้ำ (฿)', 'สถานะตรวจรับ'],
        rows: [
          ['PL-01', 'ชั้น 1 โถงต้อนรับ', 'สีผนังเป็นรอยด่างบริเวณเสา A2', 'Low', 'ทีมสี A', '2026-12-01', 5000, 'ผ่านแล้ว'],
          ['PL-02', 'ชั้น 2 ห้องประชุม', 'ปลั๊กไฟพื้นหลวม 2 จุด', 'High', 'ทีมไฟฟ้า B', '2026-12-02', 8000, 'กำลังแก้ไข'],
          ['PL-03', 'ชั้น 2 ห้องน้ำชาย', 'ยาแนวกระเบื้องรั่วซึมมุมอ่าง', 'High', 'ทีมประปา C', '2026-12-03', 12000, 'รอแก้ไข'],
          ['PL-04', 'ชั้น 3 สำนักงาน', 'บานประตูหนีไฟปิดไม่สนิท', 'High', 'ทีมอลูมิเนียม', '2026-12-04', 15000, 'ผ่านแล้ว'],
          ['PL-05', 'ดาดฟ้า', 'เก็บคราบปูนและทากันซึมรอบท่อ', 'Medium', 'ทีมโครงสร้าง', '2026-12-06', 20000, 'กำลังแก้ไข'],
          ['PL-06', 'ลานจอดรถ', 'ตีเส้นจอดรถผู้พิการเพิ่ม 2 ช่อง', 'Medium', 'ทีมงานนอก', '2026-12-07', 9000, 'ผ่านแล้ว'],
        ],
        doneWord: 'ผ่านแล้ว',
      },
    }[id]!;

    const sheet = buildStructuredSheet(wb, {
      sheetName: cfg.sName,
      bannerTitle: tpl.title,
      bannerSubtitle: metaHeader,
      columns: [
        { header: cfg.cols[0], width: 10, align: 'center' },
        { header: cfg.cols[1], width: 16, align: 'center' },
        { header: cfg.cols[2], width: 32 },
        { header: cfg.cols[3], width: 12, align: 'center', isInput: true },
        { header: cfg.cols[4], width: 14, align: 'center' },
        { header: cfg.cols[5], width: 12, align: 'center' },
        { header: cfg.cols[6], width: 14, align: 'right', numFmt: '#,##0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: cfg.cols[7], width: 14, align: 'center', isInput: true },
      ],
      rows: cfg.rows,
      totalLabel: 'รวมมูลค่าทั้งหมด',
    }, t);
    const q = quoteSheet(sheet.ws.name);
    const lr = sheet.lastDataRow;
    buildDashboardSheet(wb, {
      title: `DASHBOARD — ${tpl.title}`,
      subtitle: 'สรุปสถานะและมูลค่าผลกระทบอัตโนมัติ',
      cards: [
        { label: 'รายการทั้งหมด', value: fx(`COUNTA(${q}!A5:A${lr})`), numFmt: '0" รายการ"', sub: 'Total Logged' },
        { label: cfg.doneWord, value: fx(`COUNTIF(${q}!H5:H${lr},"${cfg.doneWord}")`), numFmt: '0" รายการ"', sub: 'Closed / Approved', accent: 'FF059669' },
        { label: 'คงค้าง / รอดำเนินการ', value: fx(`COUNTA(${q}!A5:A${lr})-COUNTIF(${q}!H5:H${lr},"${cfg.doneWord}")`), numFmt: '0" รายการ"', sub: 'Remaining Open', accent: 'FFDC2626' },
        { label: 'มูลค่าผลกระทบรวม', value: fx(`SUM(${q}!G5:G${lr})`), numFmt: '#,##0" ฿"', sub: 'Cost Impact', accent: 'FFD97706' },
      ],
      summarySectionTitle: 'สรุปตามระดับความสำคัญ / ความเร่งด่วน',
      summaryHeaders: ['ระดับ', 'จำนวนรายการ', 'มูลค่ารวม (฿)', 'สัดส่วน (%)'],
      summaryRows: ['High', 'Medium', 'Low'].map((lv, i) => [
        lv,
        fx(`COUNTIF(${q}!D5:D${lr},"${lv}")`),
        fx(`SUMIF(${q}!D5:D${lr},"${lv}",${q}!G5:G${lr})`),
        fx(`IFERROR(B${10 + i}/COUNTA(${q}!A5:A${lr}),0)`),
      ]),
      summaryAligns: ['center', 'center', 'right', 'right'],
      summaryNumFmts: [undefined, '0', '#,##0', '0.0%'],
    }, t);
    wb.worksheets[1].orderNo = 0;
    return finish(
      [['Dashboard สรุปผล', 'KPI สถานะคงค้างและมูลค่าผลกระทบ'], [sheet.ws.name, 'ทะเบียนบันทึกรายการทั้งหมด']],
      [['=COUNTIF(Status,...)', 'นับรายการที่ปิดแล้วและคงค้างอัตโนมัติ'], ['=SUMIF(Priority,...)', 'รวมมูลค่าแยกตามความเร่งด่วน']]
    );
  }

  // ---------- 18. MULTI-PROJECT PORTFOLIO (pm-24) ----------
  if (id === 'pm-24') {
    const pf = buildStructuredSheet(wb, {
      sheetName: 'Portfolio Tracker',
      bannerTitle: tpl.title,
      bannerSubtitle: 'ติดตามหลายโครงการพร้อมกันทั้งความคืบหน้า งบประมาณ ส่วนต่าง และสัญญาณไฟ RAG',
      columns: [
        { header: 'รหัส', width: 9, align: 'center' },
        { header: 'ชื่อโครงการ', width: 26 },
        { header: 'PM ผู้รับผิดชอบ', width: 14, align: 'center' },
        { header: 'แผนก', width: 12, align: 'center' },
        { header: 'งบอนุมัติ (฿)', width: 14, align: 'right', numFmt: '#,##0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'ใช้จริง (฿)', width: 14, align: 'right', numFmt: '#,##0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'คงเหลือ (฿)', width: 14, align: 'right', numFmt: '#,##0;(#,##0);"-"', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: '% แผน', width: 10, align: 'right', numFmt: '0%', isInput: true },
        { header: '% จริง', width: 10, align: 'right', numFmt: '0%', isInput: true, totalFormula: (c, f, l) => fx(`AVERAGE(${c}${f}:${c}${l})`) },
        { header: 'RAG สถานะ', width: 13, align: 'center', isFormula: true },
      ],
      rows: [
        ['PRJ-01', 'อัปเกรดระบบ ERP องค์กร', 'ธนกฤต', 'IT/All', 2450000, 1680000, 0.72, 0.70],
        ['PRJ-02', 'ระบบซ่อมบำรุง Smart CMMS', 'กิตติพงษ์', 'วิศวกรรม', 680000, 410000, 0.60, 0.65],
        ['PRJ-03', 'ขยายคลังสินค้าบางนา เฟส 2', 'ประเสริฐ', 'คลังสินค้า', 3200000, 2950000, 0.85, 0.71],
        ['PRJ-04', 'เว็บไซต์ E-Commerce ใหม่', 'ณัฐพล', 'การตลาด', 550000, 520000, 0.95, 0.95],
        ['PRJ-05', 'ระบบ e-Tax Invoice & Receipt', 'พิมพ์ชนก', 'บัญชี', 420000, 190000, 0.50, 0.48],
        ['PRJ-06', 'ISO 9001:2015 Re-Certify', 'อารียา', 'QA/QC', 300000, 285000, 1.0, 1.0],
      ].map(([code, name, pm, dept, bud, act, pPlan, pAct], i) => {
        const r = 5 + i;
        return [
          code, name, pm, dept, bud, act, fx(`E${r}-F${r}`), pPlan, pAct,
          fx(`IF(OR(F${r}>E${r},H${r}-I${r}>=0.1),"RED (เสี่ยง)",IF(H${r}-I${r}>=0.05,"AMBER (เฝ้าระวัง)","GREEN (ปกติ)"))`),
        ];
      }),
      totalLabel: 'รวมพอร์ตโฟลิโอ',
    }, t);
    const q = quoteSheet(pf.ws.name);
    buildDashboardSheet(wb, {
      title: 'PORTFOLIO EXECUTIVE DASHBOARD',
      subtitle: 'ภาพรวมงบประมาณและสถานะ RAG ทุกโครงการในองค์กร',
      cards: [
        { label: 'จำนวนโครงการ', value: fx(`COUNTA(${q}!A5:A10)`), numFmt: '0" โครงการ"', sub: 'Active Portfolio' },
        { label: 'งบประมาณรวมพอร์ต', value: fx(`${q}!E11`), numFmt: '#,##0" ฿"', sub: 'Total Budget', accent: 'FF0284C7' },
        { label: 'ความคืบหน้าเฉลี่ย', value: fx(`${q}!I11`), numFmt: '0.0%', sub: 'Avg Actual %', accent: 'FF059669' },
        { label: 'โครงการสีแดง (RED)', value: fx(`COUNTIF(${q}!J5:J10,"RED*")`), numFmt: '0" โครงการ"', sub: 'Needs Attention', accent: 'FFDC2626' },
      ],
      summarySectionTitle: 'สรุปสุขภาพโครงการตามสัญญาณไฟ RAG',
      summaryHeaders: ['สถานะ RAG', 'จำนวนโครงการ', 'งบประมาณรวม (฿)', 'สัดส่วน (%)'],
      summaryRows: [
        ['GREEN (ปกติ)', fx(`COUNTIF(${q}!J5:J10,"GREEN*")`), fx(`SUMIF(${q}!J5:J10,"GREEN*",${q}!E5:E10)`), fx('IFERROR(B10/6,0)')],
        ['AMBER (เฝ้าระวัง)', fx(`COUNTIF(${q}!J5:J10,"AMBER*")`), fx(`SUMIF(${q}!J5:J10,"AMBER*",${q}!E5:E10)`), fx('IFERROR(B11/6,0)')],
        ['RED (เสี่ยง)', fx(`COUNTIF(${q}!J5:J10,"RED*")`), fx(`SUMIF(${q}!J5:J10,"RED*",${q}!E5:E10)`), fx('IFERROR(B12/6,0)')],
      ],
      summaryAligns: ['left', 'center', 'right', 'right'],
      summaryNumFmts: [undefined, '0', '#,##0', '0.0%'],
    }, t);
    wb.worksheets[1].orderNo = 0;
    return finish(
      [['Dashboard สรุปผล', 'สรุปงบประมาณและสัญญาณไฟ RAG ทั้งพอร์ต'], [pf.ws.name, 'ตารางติดตามทุกโครงการพร้อมสูตร RAG']],
      [['=IF(OR(Actual>Budget,Plan%-Act%>=10%),"RED",...)', 'ประเมินสถานะไฟจราจร RAG อัตโนมัติ']]
    );
  }

  // ---------- 19. CHARTER / CANVAS / STATUS / HANDOVER / DOCS / LESSONS / RTM ----------
  if (id === 'pm-4' || id === 'pm-48') {
    const ch = buildStructuredSheet(wb, {
      sheetName: id === 'pm-4' ? 'Project Charter' : 'Project Canvas 1-Page',
      bannerTitle: tpl.title,
      bannerSubtitle: 'เอกสารสรุปองค์ประกอบสำคัญของโครงการในหน้าเดียวพร้อมช่องลงนามอนุมัติ',
      metaPairs: [
        ['ชื่อโครงการ:', 'โครงการ ERP & Digital Transformation 2569'], ['รหัสโครงการ:', 'PRJ-2026-001'],
        ['Project Sponsor:', 'นางสาวสุภาวดี เจริญกิจ (COO)'], ['Project Manager:', 'นายธนกฤต วงศ์สวัสดิ์'],
        ['วันเริ่มต้น:', '2026-01-01'], ['วันสิ้นสุดเป้าหมาย:', '2026-06-30'],
      ],
      columns: [
        { header: 'หัวข้อสำคัญ', width: 24 },
        { header: 'รายละเอียด / ข้อตกลงของโครงการ (แก้ไขได้)', width: 52, isInput: true },
        { header: 'ตัวชี้วัด / มูลค่า', width: 18, align: 'right', numFmt: '#,##0', isInput: true },
        { header: 'สถานะ', width: 14, align: 'center', isInput: true },
      ],
      rows: [
        ['1. วัตถุประสงค์ (Objectives)', 'ลดงานเอกสารซ้ำซ้อน 45% และเชื่อมโยงข้อมูลทุกแผนกแบบเรียลไทม์', 45, 'อนุมัติแล้ว'],
        ['2. เหตุผลทางธุรกิจ (Business Case)', 'ประหยัดต้นทุนดำเนินงานเฉลี่ย 1.68 ล้านบาท/ปี (คืนทุน 17.5 เดือน)', 1680000, 'อนุมัติแล้ว'],
        ['3. ขอบเขตงาน (In-Scope)', 'โมดูล บัญชี, การเงิน, คลังสินค้า, จัดซื้อ, HR, Dashboard ผู้บริหาร', 6, 'อนุมัติแล้ว'],
        ['4. นอกขอบเขต (Out-of-Scope)', 'ระบบ POS หน้าร้านสาขาต่างประเทศ (จัดอยู่ใน Phase 2)', 0, 'อนุมัติแล้ว'],
        ['5. งบประมาณที่อนุมัติ (บาท)', 'รวมค่าซอฟต์แวร์ พัฒนา ฮาร์ดแวร์ อบรม และ Contingency 10%', 2450000, 'อนุมัติแล้ว'],
        ['6. ความเสี่ยงสำคัญ (Top Risks)', 'คุณภาพข้อมูลเดิมก่อนย้าย, Scope Creep, การปรับตัวของผู้ใช้', 3, 'กำลังติดตาม'],
        ['7. เกณฑ์ความสำเร็จ (Success Criteria)', 'Go-Live ตรงเวลา, งบคลาดเคลื่อน < ±5%, CSAT ผู้ใช้ ≥ 85%', 85, 'กำหนดแล้ว'],
      ],
      enableAutoFilter: false,
      signatures: [
        { role: 'Project Manager (ผู้จัดทำ)', line: '...................................' },
        { role: 'Department Head (ผู้ทบทวน)', line: '...................................' },
        { role: 'Project Sponsor (ผู้อนุมัติ)', line: '...................................' },
      ],
    }, t);
    const ms = buildStructuredSheet(wb, {
      sheetName: 'Key Milestones & Budget',
      bannerTitle: 'หมุดหมายสำคัญและงวดงบประมาณ (Milestone Payment Schedule)',
      bannerSubtitle: 'เชื่อมโยงงวดงานกับงบประมาณรวมของโครงการ',
      columns: [
        { header: 'งวด', width: 8, align: 'center' }, { header: 'หมุดหมายหลัก', width: 32 },
        { header: 'กำหนดเสร็จ', width: 14, align: 'center' },
        { header: 'งบประมาณ (฿)', width: 16, align: 'right', numFmt: '#,##0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
        { header: 'สัดส่วน (%)', width: 12, align: 'right', numFmt: '0.0%', isFormula: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
      ],
      rows: [
        [1, 'Kickoff & อนุมัติ Project Charter', '2026-01-15', 245000, fx('D5/SUM($D$5:$D$9)')],
        [2, 'ส่งมอบเอกสาร SRS & Blueprint', '2026-02-15', 490000, fx('D6/SUM($D$5:$D$9)')],
        [3, 'พัฒนาและติดตั้งระบบ Beta', '2026-04-30', 735000, fx('D7/SUM($D$5:$D$9)')],
        [4, 'ผ่านการทดสอบ UAT & ฝึกอบรม', '2026-05-31', 490000, fx('D8/SUM($D$5:$D$9)')],
        [5, 'Go-Live & ส่งมอบโครงการสมบูรณ์', '2026-06-30', 490000, fx('D9/SUM($D$5:$D$9)')],
      ],
      totalLabel: 'รวมงบโครงการ',
    }, t);
    return finish(
      [[ch.ws.name, 'หน้าอนุมัติโครงการพร้อมช่องเซ็นชื่อ 3 ฝ่าย'], [ms.ws.name, 'ตารางหมุดหมายและสัดส่วนงวดงบประมาณ']],
      [['=D/SUM($D$5:$D$9)', 'คำนวณสัดส่วนงวดจ่ายรวม 100%']]
    );
  }

  if (id === 'pm-27' || id === 'pm-28' || id === 'pm-44' || id === 'pm-54') {
    const map = {
      'pm-27': {
        sName: 'Handover Checklist',
        headers: ['รหัส', 'หมวดส่งมอบ', 'รายการตรวจสอบส่งมอบงาน', 'ผู้ส่งมอบ', 'ผู้รับมอบ', 'ความครบ (%)', 'สถานะ'],
        rows: [
          ['HO-01', 'ระบบงาน', 'Source Code, Repository & Deployment Guide', 'Dev Lead', 'IT Ops', 1.0],
          ['HO-02', 'เอกสาร', 'คู่มือผู้ใช้งาน (User Manual) ภาษาไทย', 'BA', 'HR/Admin', 1.0],
          ['HO-03', 'สิทธิ์เข้าถึง', 'บัญชี Admin, API Keys & SSL Certificates', 'DevOps', 'Security', 0.8],
          ['HO-04', 'การอบรม', 'วิดีโอบันทึกการอบรม 5 รุ่น + แบบทดสอบ', 'HR', 'ทุกแผนก', 1.0],
          ['HO-05', 'สัญญา', 'เอกสารรับประกัน SLA 12 เดือน & ช่องทางแจ้งซ่อม', 'จัดซื้อ', 'PMO', 0.5],
          ['HO-06', 'ฐานข้อมูล', 'แผน Backup & Disaster Recovery Test', 'DBA', 'IT Ops', 0.0],
        ],
      },
      'pm-28': {
        sName: 'Documentation Index',
        headers: ['รหัสเอกสาร', 'เฟสโครงการ', 'ชื่อเอกสารทางการ', 'เจ้าของ', 'เวอร์ชัน', 'ความสมบูรณ์', 'สถานะ'],
        rows: [
          ['DOC-001', 'Initiation', 'Project Charter & Business Case', 'PM', 'v1.2', 1.0],
          ['DOC-002', 'Planning', 'System Requirements Specification (SRS)', 'BA', 'v2.0', 1.0],
          ['DOC-003', 'Planning', 'Work Breakdown Structure (WBS) & Schedule', 'PM', 'v1.5', 1.0],
          ['DOC-004', 'Execution', 'Database ERD & API Integration Manual', 'Dev Lead', 'v1.1', 0.85],
          ['DOC-005', 'Testing', 'UAT Test Plan & Sign-Off Sheet', 'QA Lead', 'v1.0', 0.6],
          ['DOC-006', 'Closing', 'Project Closure & Lessons Learned Report', 'PMO', 'v0.3', 0.25],
        ],
      },
      'pm-44': {
        sName: 'Lessons Learned Log',
        headers: ['รหัส', 'ประเภท', 'บทเรียน / สิ่งที่พบและข้อเสนอแนะ', 'เฟส', 'ผู้บันทึก', 'ระดับประโยชน์', 'สถานะ'],
        rows: [
          ['LL-01', 'Success', 'ประชุม Kickoff ร่วมผู้บริหารช่วยให้ทุกฝ่ายร่วมมือเร็ว', 'Initiation', 'ธนกฤต', 1.0],
          ['LL-02', 'Problem', 'ควรทำ Data Cleansing ก่อนเริ่มพัฒนาอย่างน้อย 3 สัปดาห์', 'Execution', 'พิมพ์ชนก', 1.0],
          ['LL-03', 'Success', 'แต่งตั้ง Change Champion ประจำแผนกลดแรงต้านได้มาก', 'Closing', 'วราภรณ์', 0.9],
          ['LL-04', 'Problem', 'การไม่ล็อก Scope ทำให้เกิดงานแก้ซ้ำ — ต้องใช้ CCB เข้มงวด', 'Planning', 'ณัฐพล', 1.0],
          ['LL-05', 'Best Practice', 'ทำ Automated Regression Test ลดเวลาตรวจบั๊กลง 60%', 'Testing', 'อารียา', 0.8],
        ],
      },
      'pm-54': {
        sName: 'RTM Traceability Matrix',
        headers: ['Req ID', 'MoSCoW', 'ข้อกำหนดความต้องการ (Requirement)', 'แหล่งที่มา', 'Test Case', '% ผ่านทดสอบ', 'สถานะ'],
        rows: [
          ['REQ-01', 'Must Have', 'ระบบคำนวณภาษีหัก ณ ที่จ่าย ภ.ง.ด.1/3/53 อัตโนมัติ', 'ฝ่ายบัญชี', 'TC-001', 1.0],
          ['REQ-02', 'Must Have', 'ระบบควบคุมสิทธิ์ผู้ใช้งานตามบทบาท (RBAC)', 'IT Security', 'TC-002', 1.0],
          ['REQ-03', 'Must Have', 'แจ้งเตือนสต็อกต่ำกว่าจุดสั่งซื้อ (Reorder Point)', 'คลังสินค้า', 'TC-003', 0.85],
          ['REQ-04', 'Should Have', 'ส่งออกรายงาน Dashboard เป็น Excel / PDF ได้', 'ผู้บริหาร', 'TC-004', 0.7],
          ['REQ-05', 'Could Have', 'แจ้งเตือน Desktop Push เมื่อมีเอกสารรออนุมัติ', 'ทุกแผนก', 'TC-005', 0.4],
          ['REQ-06', 'Won\'t (P1)', 'รองรับหลายสกุลเงินสาขาต่างประเทศ (ยกไป Phase 2)', 'CFO', 'TC-006', 0.0],
        ],
      },
    }[id]!;

    const sheet = buildStructuredSheet(wb, {
      sheetName: map.sName,
      bannerTitle: tpl.title,
      bannerSubtitle: metaHeader,
      columns: [
        { header: map.headers[0], width: 11, align: 'center' },
        { header: map.headers[1], width: 14, align: 'center' },
        { header: map.headers[2], width: 38 },
        { header: map.headers[3], width: 13, align: 'center' },
        { header: map.headers[4], width: 12, align: 'center' },
        { header: map.headers[5], width: 13, align: 'right', numFmt: '0%', isInput: true, totalFormula: (c, f, l) => fx(`AVERAGE(${c}${f}:${c}${l})`) },
        { header: map.headers[6], width: 14, align: 'center', isFormula: true },
      ],
      rows: map.rows.map((r, i) => [
        ...r,
        fx(`IF(F${5 + i}>=1,"เสร็จสมบูรณ์",IF(F${5 + i}>0,"กำลังดำเนินการ","รอดำเนินการ"))`),
      ]),
      totalLabel: 'ความสมบูรณ์เฉลี่ย',
      signatures: id === 'pm-27'
        ? [{ role: 'ผู้ส่งมอบ (Project Manager)', line: '..............................' }, { role: 'ผู้รับมอบ (Operations / Client)', line: '..............................' }]
        : undefined,
    }, t);
    return finish(
      [[sheet.ws.name, tpl.description.slice(0, 90)]],
      [['=AVERAGE(F5:F...)', 'คำนวณเปอร์เซ็นต์ความสมบูรณ์เฉลี่ย'], ['=IF(F>=1,"เสร็จสมบูรณ์",...)', 'อัปเดตสถานะอัตโนมัติตามเปอร์เซ็นต์']]
    );
  }

  // ---------- 20. PLANS / EXECUTION / ACTION / STATUS / TRACKERS / DASHBOARDS / TO-DO ----------
  // Covers: pm-2, pm-3, pm-5, pm-6, pm-8, pm-15, pm-16, pm-31, pm-39, pm-52
  const isStatus = id === 'pm-8' || id === 'pm-16' || id === 'pm-52';
  const main = buildStructuredSheet(wb, {
    sheetName: isStatus ? 'รายงานสถานะ (RAG)' : id === 'pm-31' ? 'To-Do Checklist' : 'แผนและติดตามงาน',
    bannerTitle: tpl.title,
    bannerSubtitle: metaHeader,
    metaPairs: [
      ['ชื่อโครงการ:', 'ERP & Digital Workflow 2569'],
      ['ผู้จัดการโครงการ:', 'นายธนกฤต วงศ์สวัสดิ์'],
      ['รอบอัปเดต:', 'สัปดาห์ที่ 49 (8 ธ.ค. 2569)'],
      ['สถานะรวม:', 'ON TRACK (GREEN)'],
    ],
    columns: [
      { header: 'รหัส', width: 8, align: 'center' },
      { header: 'เฟส / หมวดงาน', width: 15, align: 'center' },
      { header: 'รายการงาน / ผลส่งมอบ', width: 30 },
      { header: 'ผู้รับผิดชอบ', width: 13, align: 'center' },
      { header: 'ความสำคัญ', width: 11, align: 'center', isInput: true },
      { header: 'วันแผน', width: 9, align: 'center', numFmt: '0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
      { header: 'วันจริง', width: 9, align: 'center', numFmt: '0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
      { header: 'งบแผน (฿)', width: 13, align: 'right', numFmt: '#,##0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
      { header: 'งบจริง (฿)', width: 13, align: 'right', numFmt: '#,##0', isInput: true, totalFormula: (c, f, l) => fx(`SUM(${c}${f}:${c}${l})`) },
      { header: '% สำเร็จ', width: 10, align: 'right', numFmt: '0%', isInput: true, totalFormula: (c, f, l) => fx(`AVERAGE(${c}${f}:${c}${l})`) },
      { header: 'สถานะ / RAG', width: 14, align: 'center', isFormula: true },
    ],
    rows: [
      ['T-01', 'Initiation', 'จัดทำและอนุมัติ Project Charter', 'ธนกฤต', 'High', 5, 5, 45000, 42000, 1.0],
      ['T-02', 'Planning', 'เก็บความต้องการทุกแผนก (SRS)', 'พิมพ์ชนก', 'High', 10, 11, 120000, 125000, 1.0],
      ['T-03', 'Planning', 'ออกแบบ UX/UI และฐานข้อมูล', 'ณัฐพล', 'High', 12, 12, 180000, 172000, 1.0],
      ['T-04', 'Execution', 'พัฒนาโมดูล Backend & API', 'ณัฐพล', 'High', 20, 18, 420000, 390000, 0.85],
      ['T-05', 'Execution', 'พัฒนาหน้าจอ Dashboard ผู้บริหาร', 'กิตติพงษ์', 'Medium', 15, 14, 310000, 295000, 0.70],
      ['T-06', 'Execution', 'ทำความสะอาดและย้ายข้อมูลเดิม', 'พิมพ์ชนก', 'High', 10, 13, 95000, 110000, 0.45],
      ['T-07', 'Testing', 'ทดสอบระบบรวม SIT & Security', 'อารียา', 'High', 10, 4, 130000, 48000, 0.30],
      ['T-08', 'Testing', 'ทดสอบ UAT ร่วมกับผู้ใช้งาน', 'สุภาวดี', 'Medium', 8, 0, 80000, 0, 0.0],
      ['T-09', 'Closing', 'ฝึกอบรมผู้ใช้งาน 5 รุ่น', 'วราภรณ์', 'Medium', 6, 0, 90000, 0, 0.0],
      ['T-10', 'Closing', 'Go-Live & ส่งมอบโครงการ', 'ธนกฤต', 'High', 4, 0, 60000, 0, 0.0],
    ].map((row, i) => {
      const r = 8 + i; // 4 metaPairs -> firstDataRow = 8
      return [
        ...row,
        fx(`IF(J${r}>=1,"GREEN (เสร็จ)",IF(OR(I${r}>H${r},G${r}>F${r}),"RED (ล่าช้า/เกินงบ)",IF(J${r}>0,"AMBER (กำลังทำ)","ยังไม่เริ่ม")))`),
      ];
    }),
    totalLabel: 'รวม / เฉลี่ยโครงการ',
  }, t);

  const q = quoteSheet(main.ws.name);
  buildDashboardSheet(wb, {
    title: `DASHBOARD — ${tpl.title}`,
    subtitle: 'สรุปสถานะงาน ความคืบหน้า งบประมาณ และสัญญาณไฟ RAG แบบเรียลไทม์',
    cards: [
      { label: 'ความคืบหน้าเฉลี่ย', value: fx(`AVERAGE(${q}!J8:J17)`), numFmt: '0.0%', sub: 'Overall Completion', accent: 'FF059669' },
      { label: 'เสร็จสิ้นแล้ว', value: fx(`COUNTIF(${q}!J8:J17,">=1")`), numFmt: '0" / 10 งาน"', sub: 'Completed Tasks', accent: 'FF0284C7' },
      { label: 'งานเสี่ยง (RED)', value: fx(`COUNTIF(${q}!K8:K17,"RED*")`), numFmt: '0" งาน"', sub: 'Over Budget / Delay', accent: 'FFDC2626' },
      { label: 'งบคงเหลือสุทธิ', value: fx(`SUM(${q}!H8:H17)-SUM(${q}!I8:I17)`), numFmt: '#,##0" ฿"', sub: 'Budget Variance', accent: 'FFD97706' },
    ],
    summarySectionTitle: 'สรุปภาระงานและความคืบหน้าตามผู้รับผิดชอบ',
    summaryHeaders: ['ผู้รับผิดชอบ', 'จำนวนงาน', 'เสร็จแล้ว', 'งบที่ดูแล (฿)', 'คืบหน้าเฉลี่ย', 'แถบสถานะ'],
    summaryRows: ['ธนกฤต', 'พิมพ์ชนก', 'ณัฐพล', 'กิตติพงษ์', 'อารียา', 'สุภาวดี', 'วราภรณ์'].map((owner, i) => [
      owner,
      fx(`COUNTIF(${q}!D8:D17,"${owner}")`),
      fx(`COUNTIFS(${q}!D8:D17,"${owner}",${q}!J8:J17,">=1")`),
      fx(`SUMIF(${q}!D8:D17,"${owner}",${q}!H8:H17)`),
      fx(`IFERROR(AVERAGEIF(${q}!D8:D17,"${owner}",${q}!J8:J17),0)`),
      fx(`REPT("█",ROUND(E${10 + i}*10,0))`),
    ]),
    summaryAligns: ['left', 'center', 'center', 'right', 'right', 'left'],
    summaryNumFmts: [undefined, '0', '0', '#,##0', '0.0%', undefined],
  }, t);
  wb.worksheets[1].orderNo = 0;

  return finish(
    [['Dashboard สรุปผล', 'KPI 4 การ์ด และสรุปภาระงานรายบุคคล'], [main.ws.name, 'ตารางวางแผนและติดตามงาน Planned vs Actual พร้อม RAG Alert']],
    [
      ['=IF(OR(งบจริง>งบแผน,วันจริง>วันแผน),"RED",...)', 'ระบบแจ้งเตือน RAG อัตโนมัติ'],
      ['=AVERAGEIF(Owner,...)', 'คำนวณความคืบหน้าเฉลี่ยรายบุคคล'],
      ['=REPT("█",ROUND(pct*10,0))', 'สร้างกราฟแท่งสถานะภายในเซลล์'],
    ]
  );
}
