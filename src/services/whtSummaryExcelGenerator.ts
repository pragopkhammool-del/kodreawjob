import ExcelJS from 'exceljs';

export interface WhtSummaryExportRow {
  name: string;
  typeLabel: string;
  formType: string;
  taxBearingLabel: string;
  grossAmount: number;
  ssoAmount: number;
  pvdAmount: number;
  ewfAmount: number;
  whtAmount: number;
  effectiveRatePct: number;
  netPayAmount: number;
  employerSsoAmount: number;
  pp36VatAmount: number;
  totalCompanyCost: number;
  note?: string;
}

const FONT_NAME = 'Tahoma';
const BRAND_DARK = 'FF1E1B18';
const BRAND_ORANGE = 'FFEA580C';
const BRAND_CREAM = 'FFFFF7ED';
const RESULT_BG = 'FFECFDF5';
const RESULT_TEXT = 'FF047857';
const TAX_BG = 'FFFEF2F2';
const TAX_TEXT = 'FFB91C1C';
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

export async function generateWhtSummaryWorkbook(params: {
  periodLabel: string;
  rows: WhtSummaryExportRow[];
}): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'กดแล้วจบ (Kodraewjob Payroll & Tax Toolkit)';
  wb.created = new Date();
  wb.modified = new Date();
  wb.calcProperties.fullCalcOnLoad = true;

  const ws = wb.addWorksheet('สรุปภาษี_WHT');
  ws.views = [{ showGridLines: true }];
  ws.pageSetup = {
    paperSize: 9,
    orientation: 'landscape',
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 0,
    margins: { left: 0.3, right: 0.3, top: 0.35, bottom: 0.35, header: 0.15, footer: 0.15 },
  };

  ws.columns = [
    { width: 6 },
    { width: 22 },
    { width: 20 },
    { width: 10 },
    { width: 16 },
    { width: 15 },
    { width: 11 },
    { width: 11 },
    { width: 11 },
    { width: 15 },
    { width: 11 },
    { width: 15 },
    { width: 12 },
    { width: 12 },
    { width: 16 },
  ];

  ws.mergeCells('A1:O1');
  const titleCell = ws.getCell('A1');
  titleCell.value = `ตารางสรุปภาษีหัก ณ ที่จ่าย (Withholding Tax) พนักงานไทย & ชาวต่างชาติ (${params.periodLabel})`;
  titleCell.font = { name: FONT_NAME, size: 14, bold: true, color: { argb: 'FFFFFFFF' } };
  titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: BRAND_DARK } };
  titleCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  ws.getRow(1).height = 34;

  ws.mergeCells('A2:O2');
  const subCell = ws.getCell('A2');
  subCell.value = `จัดทำโดยเครื่องมือคำนวณภาษี กดแล้วจบ (Kodraewjob) · วันที่ส่งออก ${new Date().toLocaleDateString('th-TH')} · อ้างอิง ป.รัษฎากร ม.50(1) / ภ.ง.ด.1 / ภ.ง.ด.54 / ภ.พ.36`;
  subCell.font = { name: FONT_NAME, size: 9, italic: true, color: { argb: 'FF44403C' } };
  subCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: BRAND_CREAM } };
  subCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  subCell.border = { bottom: { style: 'medium', color: { argb: BRAND_ORANGE } } };
  ws.getRow(2).height = 22;

  ws.getRow(3).height = 8;

  const headerRow = ws.getRow(4);
  headerRow.values = [
    'ลำดับ',
    'ชื่อพนักงาน / ผู้รับเงิน',
    'ประเภทผู้รับเงิน',
    'แบบยื่น',
    'ผู้รับภาระภาษี',
    'รายได้พึงประเมิน\n(Gross)',
    'ปกส.\n(ลูกจ้าง)',
    'PVD\n(ลูกจ้าง)',
    'สกล.\n(0.25%)',
    'ภาษีหัก ณ ที่จ่าย\n(WHT)',
    'อัตราแท้จริง\n(%)',
    'รายได้สุทธิ\n(Net Pay)',
    'ปกส. สมทบ\n(นายจ้าง)',
    'VAT ภ.พ.36\n(7%)',
    'ต้นทุนบริษัท\nรวมสุทธิ',
  ];
  headerRow.height = 32;
  for (let c = 1; c <= 15; c++) {
    const cell = headerRow.getCell(c);
    cell.font = { name: FONT_NAME, size: 9, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: BRAND_ORANGE } };
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    cell.border = THIN_BORDER;
  }

  const safeRows = params.rows.slice(0, 100);
  safeRows.forEach((row, idx) => {
    const r = 5 + idx;
    const xlRow = ws.getRow(r);
    xlRow.height = 23;
    const rowBg = idx % 2 === 1 ? 'FFFAF9F7' : 'FFFFFFFF';

    xlRow.getCell(1).value = idx + 1;
    xlRow.getCell(2).value = String(row.name || '').slice(0, 120);
    xlRow.getCell(3).value = String(row.typeLabel || '').slice(0, 80);
    xlRow.getCell(4).value = String(row.formType || '').slice(0, 20);
    xlRow.getCell(5).value = String(row.taxBearingLabel || '').slice(0, 40);
    xlRow.getCell(6).value = Number(row.grossAmount) || 0;
    xlRow.getCell(7).value = Number(row.ssoAmount) || 0;
    xlRow.getCell(8).value = Number(row.pvdAmount) || 0;
    xlRow.getCell(9).value = Number(row.ewfAmount) || 0;
    xlRow.getCell(10).value = Number(row.whtAmount) || 0;
    xlRow.getCell(11).value = { formula: `IF(F${r}>0,J${r}/F${r},0)` };
    xlRow.getCell(12).value = Number(row.netPayAmount) || 0;
    xlRow.getCell(13).value = Number(row.employerSsoAmount) || 0;
    xlRow.getCell(14).value = Number(row.pp36VatAmount) || 0;
    xlRow.getCell(15).value = Number(row.totalCompanyCost) || 0;

    for (let c = 1; c <= 15; c++) {
      const cell = xlRow.getCell(c);
      cell.border = THIN_BORDER;
      cell.font = {
        name: FONT_NAME,
        size: 9,
        bold: c === 2 || c === 10 || c === 12 || c === 15,
        color: {
          argb: c === 10 ? TAX_TEXT : c === 12 ? RESULT_TEXT : BRAND_DARK,
        },
      };
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: {
          argb: c === 10 ? TAX_BG : c === 12 ? RESULT_BG : rowBg,
        },
      };
      if (c === 1 || c === 4) {
        cell.alignment = { vertical: 'middle', horizontal: 'center' };
      } else if (c <= 5) {
        cell.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };
      } else {
        cell.alignment = { vertical: 'middle', horizontal: 'right' };
        cell.numFmt = c === 11 ? '0.00%' : '#,##0.00';
      }
    }
  });

  const lastDataRow = 4 + Math.max(1, safeRows.length);
  const totalRowIdx = lastDataRow + 1;
  const totalRow = ws.getRow(totalRowIdx);
  totalRow.height = 28;
  ws.mergeCells(`A${totalRowIdx}:E${totalRowIdx}`);
  const lbl = totalRow.getCell(1);
  lbl.value = `รวมทั้งสิ้น (${safeRows.length} รายการ)`;
  lbl.font = { name: FONT_NAME, size: 9.5, bold: true, color: { argb: BRAND_DARK } };
  lbl.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: SUBHEADER_BG } };
  lbl.alignment = { vertical: 'middle', horizontal: 'right' };
  lbl.border = DOUBLE_BOTTOM_BORDER;

  for (let c = 6; c <= 15; c++) {
    const colLetter = ws.getColumn(c).letter;
    const cell = totalRow.getCell(c);
    if (c === 11) {
      cell.value = { formula: `IF(F${totalRowIdx}>0,J${totalRowIdx}/F${totalRowIdx},0)` };
      cell.numFmt = '0.00%';
    } else {
      cell.value = {
        formula: safeRows.length > 0 ? `SUM(${colLetter}5:${colLetter}${lastDataRow})` : '0',
      };
      cell.numFmt = '#,##0.00';
    }
    cell.font = {
      name: FONT_NAME,
      size: 9.5,
      bold: true,
      color: { argb: c === 10 ? TAX_TEXT : c === 12 ? RESULT_TEXT : BRAND_DARK },
    };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: c === 10 ? TAX_BG : c === 12 ? RESULT_BG : SUBHEADER_BG },
    };
    cell.alignment = { vertical: 'middle', horizontal: 'right' };
    cell.border = DOUBLE_BOTTOM_BORDER;
  }

  // Sheet 2: สรุปแยกตามแบบยื่นภาษี (ภ.ง.ด.1 vs ภ.ง.ด.54)
  const wsForm = wb.addWorksheet('สรุปแยกแบบยื่น');
  wsForm.views = [{ showGridLines: true }];
  wsForm.columns = [
    { width: 22 },
    { width: 14 },
    { width: 18 },
    { width: 18 },
    { width: 18 },
    { width: 24 },
  ];
  wsForm.mergeCells('A1:F1');
  const ft = wsForm.getCell('A1');
  ft.value = 'สรุปยอดภาษีหัก ณ ที่จ่ายแยกตามแบบยื่นกรมสรรพากร';
  ft.font = { name: FONT_NAME, size: 13, bold: true, color: { argb: 'FFFFFFFF' } };
  ft.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: BRAND_DARK } };
  ft.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  wsForm.getRow(1).height = 30;

  const fh = wsForm.getRow(3);
  fh.values = ['แบบยื่นภาษี', 'จำนวนราย', 'รวมฐาน Gross (บ.)', 'รวมภาษี WHT (บ.)', 'รวมรายได้สุทธิ (บ.)', 'กำหนดยื่น (ออนไลน์)'];
  fh.height = 26;
  for (let c = 1; c <= 6; c++) {
    const cell = fh.getCell(c);
    cell.font = { name: FONT_NAME, size: 9.5, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: BRAND_ORANGE } };
    cell.alignment = { vertical: 'middle', horizontal: 'center' };
    cell.border = THIN_BORDER;
  }

  const formMeta: Array<[string, string]> = [
    ['ภ.ง.ด.1', 'ภายในวันที่ 15 ของเดือนถัดไป'],
    ['ภ.ง.ด.54', 'ภายในวันที่ 15 ของเดือนถัดไป'],
  ];
  formMeta.forEach(([formCode, due], i) => {
    const r = 4 + i;
    const row = wsForm.getRow(r);
    row.height = 24;
    row.getCell(1).value = formCode;
    row.getCell(2).value = { formula: `COUNTIF('สรุปภาษี_WHT'!D5:D${lastDataRow},"${formCode}")` };
    row.getCell(3).value = { formula: `SUMIF('สรุปภาษี_WHT'!D5:D${lastDataRow},"${formCode}",'สรุปภาษี_WHT'!F5:F${lastDataRow})` };
    row.getCell(4).value = { formula: `SUMIF('สรุปภาษี_WHT'!D5:D${lastDataRow},"${formCode}",'สรุปภาษี_WHT'!J5:J${lastDataRow})` };
    row.getCell(5).value = { formula: `SUMIF('สรุปภาษี_WHT'!D5:D${lastDataRow},"${formCode}",'สรุปภาษี_WHT'!L5:L${lastDataRow})` };
    row.getCell(6).value = due;
    for (let c = 1; c <= 6; c++) {
      const cell = row.getCell(c);
      cell.border = THIN_BORDER;
      cell.font = { name: FONT_NAME, size: 9.5, bold: c === 1 || c === 4 };
      cell.alignment = {
        vertical: 'middle',
        horizontal: c === 1 || c === 6 ? 'left' : 'right',
      };
      if (c === 2) cell.numFmt = '#,##0';
      if (c >= 3 && c <= 5) cell.numFmt = '#,##0.00';
    }
  });

  const buf = await wb.xlsx.writeBuffer();
  return Buffer.from(buf);
}
