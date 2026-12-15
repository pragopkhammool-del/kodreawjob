import ExcelJS from 'exceljs';
import zlib from 'zlib';

declare module 'exceljs' {
  interface Worksheet {
    orderNo: number;
  }
}

export interface ThemePalette {
  primary: string;      // ARGB e.g. 'FF0F4C81'
  secondary: string;    // ARGB darker accent
  softBg: string;       // ARGB subtle banner/zebra tint
  borderAccent: string; // ARGB light border matching theme
  textOnSoft: string;   // ARGB text color on softBg
  totalBg: string;      // ARGB totals row fill
  inputBg: string;      // ARGB editable input cell hint fill
  tabColor: string;     // 6-char hex without FF or 8-char ARGB
}

export const THEMES: Record<string, ThemePalette> = {
  hr: {
    primary: 'FF0F4C81',
    secondary: 'FF1E293B',
    softBg: 'FFEFF6FF',
    borderAccent: 'FF93C5FD',
    textOnSoft: 'FF1E3A8A',
    totalBg: 'FFDBEAFE',
    inputBg: 'FFFFFBEB',
    tabColor: 'FF0F4C81',
  },
  finance: {
    primary: 'FF065F46',
    secondary: 'FF0F172A',
    softBg: 'FFECFDF5',
    borderAccent: 'FF6EE7B7',
    textOnSoft: 'FF064E3B',
    totalBg: 'FFD1FAE5',
    inputBg: 'FFFFFBEB',
    tabColor: 'FF059669',
  },
  invoice: {
    primary: 'FF9A3412',
    secondary: 'FF1C1917',
    softBg: 'FFFFF7ED',
    borderAccent: 'FFFDBA74',
    textOnSoft: 'FF7C2D12',
    totalBg: 'FFFFEDD5',
    inputBg: 'FFFEFCE8',
    tabColor: 'FFEA580C',
  },
  sales: {
    primary: 'FF7C2D12',
    secondary: 'FF1E293B',
    softBg: 'FFFFF7ED',
    borderAccent: 'FFFDBA74',
    textOnSoft: 'FF9A3412',
    totalBg: 'FFFED7AA',
    inputBg: 'FFFFFBEB',
    tabColor: 'FFD97706',
  },
  travel: {
    primary: 'FF0369A1',
    secondary: 'FF0C4A6E',
    softBg: 'FFF0F9FF',
    borderAccent: 'FF7DD3FC',
    textOnSoft: 'FF075985',
    totalBg: 'FFE0F2FE',
    inputBg: 'FFFFFBEB',
    tabColor: 'FF0284C7',
  },
  education: {
    primary: 'FF4338CA',
    secondary: 'FF1E1B4B',
    softBg: 'FFEEF2FF',
    borderAccent: 'FFA5B4FC',
    textOnSoft: 'FF312E81',
    totalBg: 'FFE0E7FF',
    inputBg: 'FFFFFBEB',
    tabColor: 'FF4F46E5',
  },
  sports: {
    primary: 'FFB45309',
    secondary: 'FF1C1917',
    softBg: 'FFFFFBEB',
    borderAccent: 'FFFCD34D',
    textOnSoft: 'FF78350F',
    totalBg: 'FFFEF3C7',
    inputBg: 'FFF0FDF4',
    tabColor: 'FFD97706',
  },
  home: {
    primary: 'FF0F766E',
    secondary: 'FF134E4A',
    softBg: 'FFF0FDFA',
    borderAccent: 'FF5EEAD4',
    textOnSoft: 'FF115E59',
    totalBg: 'FFCCFBF1',
    inputBg: 'FFFFFBEB',
    tabColor: 'FF0D9488',
  },
  calendar: {
    primary: 'FF6D28D9',
    secondary: 'FF2E1065',
    softBg: 'FFF5F3FF',
    borderAccent: 'FFC4B5FD',
    textOnSoft: 'FF4C1D95',
    totalBg: 'FFEDE9FE',
    inputBg: 'FFFFFBEB',
    tabColor: 'FF7C3AED',
  },
  employee: {
    primary: 'FF1D4ED8',
    secondary: 'FF0F172A',
    softBg: 'FFEFF6FF',
    borderAccent: 'FF93C5FD',
    textOnSoft: 'FF1E40AF',
    totalBg: 'FFDBEAFE',
    inputBg: 'FFFFFBEB',
    tabColor: 'FF2563EB',
  },
  health: {
    primary: 'FFBE123C',
    secondary: 'FF4C0519',
    softBg: 'FFFFF1F2',
    borderAccent: 'FFFDA4AF',
    textOnSoft: 'FF881337',
    totalBg: 'FFFFE4E6',
    inputBg: 'FFFFFBEB',
    tabColor: 'FFE11D48',
  },
  pm: {
    primary: 'FF047857',
    secondary: 'FF0F172A',
    softBg: 'FFECFDF5',
    borderAccent: 'FF6EE7B7',
    textOnSoft: 'FF065F46',
    totalBg: 'FFD1FAE5',
    inputBg: 'FFFFFBEB',
    tabColor: 'FF059669',
  },
};

export function createBaseWorkbook(title: string, subject: string): ExcelJS.Workbook {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Kodraewjob (กดแล้วจบ)';
  wb.lastModifiedBy = 'Kodraewjob Template Engine';
  wb.created = new Date();
  wb.modified = new Date();
  wb.title = title;
  wb.subject = subject;
  wb.company = 'กดแล้วจบ (Kodraewjob Digital Marketplace)';
  wb.calcProperties.fullCalcOnLoad = true;
  return wb;
}

/**
 * Ensures Excel sheet name obeys strict OOXML limits:
 * <= 31 chars, no forbidden chars (\ / ? * [ ] :), no leading/trailing apostrophe, unique inside wb.
 */
export function safeSheetName(wb: ExcelJS.Workbook, raw: string): string {
  let clean = raw
    .replace(/[\\/?*[\]:]/g, ' ')
    .replace(/^'+|'+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!clean) clean = 'Sheet';
  if (clean.length > 31) clean = clean.slice(0, 31).trim();

  let candidate = clean;
  let counter = 2;
  while (wb.worksheets.some((w) => w.name.toLowerCase() === candidate.toLowerCase())) {
    const suffix = ` ${counter}`;
    candidate = clean.slice(0, 31 - suffix.length).trim() + suffix;
    counter += 1;
  }
  return candidate;
}

export function colLetter(colIndex1Based: number): string {
  let n = colIndex1Based;
  let result = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    result = String.fromCharCode(65 + rem) + result;
    n = Math.floor((n - 1) / 26);
  }
  return result;
}

export function quoteSheet(sheetName: string): string {
  return `'${sheetName.replace(/'/g, "''")}'`;
}

/** Helper creating a clean ExcelJS formula cell WITHOUT leading '=' */
export function fx(formula: string, result?: number | string | boolean): ExcelJS.CellFormulaValue {
  const cleaned = formula.trim().replace(/^=+/, '');
  if (result !== undefined) {
    return { formula: cleaned, result };
  }
  return { formula: cleaned };
}

export const FONT_THAI = 'Tahoma';

const THIN_GRAY: ExcelJS.Border = { style: 'thin', color: { argb: 'FFCBD5E1' } };
const MED_BOTTOM: ExcelJS.Border = { style: 'medium', color: { argb: 'FF0F172A' } };

export function styleBanner(
  ws: ExcelJS.Worksheet,
  lastCol: number,
  title: string,
  subtitle: string,
  theme: ThemePalette
): void {
  const endCol = colLetter(Math.max(1, lastCol));

  ws.mergeCells(`A1:${endCol}1`);
  const c1 = ws.getCell('A1');
  c1.value = title;
  c1.font = { name: FONT_THAI, size: 14, bold: true, color: { argb: 'FFFFFFFF' } };
  c1.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: theme.primary } };
  c1.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  ws.getRow(1).height = 36;

  ws.mergeCells(`A2:${endCol}2`);
  const c2 = ws.getCell('A2');
  c2.value = subtitle;
  c2.font = { name: FONT_THAI, size: 9.5, italic: true, color: { argb: theme.textOnSoft } };
  c2.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: theme.softBg } };
  c2.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  c2.border = { bottom: { style: 'thin', color: { argb: theme.borderAccent } } };
  ws.getRow(2).height = 22;
}

export function styleSectionBar(
  ws: ExcelJS.Worksheet,
  rowNum: number,
  startCol: number,
  endCol: number,
  label: string,
  bgHex: string
): void {
  const range = `${colLetter(startCol)}${rowNum}:${colLetter(endCol)}${rowNum}`;
  if (endCol > startCol) {
    ws.mergeCells(range);
  }
  const cell = ws.getCell(rowNum, startCol);
  cell.value = label;
  cell.font = { name: FONT_THAI, size: 10.5, bold: true, color: { argb: 'FFFFFFFF' } };
  cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bgHex } };
  cell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  ws.getRow(rowNum).height = 25;
}

export function styleTableHeader(
  row: ExcelJS.Row,
  colCount: number,
  bgHex: string,
  borderHex = 'FF94A3B8'
): void {
  row.height = 29;
  for (let c = 1; c <= colCount; c += 1) {
    const cell = row.getCell(c);
    cell.font = { name: FONT_THAI, size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bgHex } };
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    cell.border = {
      top: { style: 'thin', color: { argb: borderHex } },
      bottom: { style: 'medium', color: { argb: borderHex } },
      left: { style: 'thin', color: { argb: borderHex } },
      right: { style: 'thin', color: { argb: borderHex } },
    };
  }
}

export function styleDataRow(
  row: ExcelJS.Row,
  colCount: number,
  isAlt: boolean,
  theme: ThemePalette,
  options?: {
    alignments?: Array<'left' | 'center' | 'right'>;
    numFmts?: Array<string | undefined>;
    inputCols?: number[];
    formulaCols?: number[];
    height?: number;
  }
): void {
  row.height = options?.height ?? 22;
  const inputSet = new Set(options?.inputCols || []);
  const formulaSet = new Set(options?.formulaCols || []);

  for (let c = 1; c <= colCount; c += 1) {
    const cell = row.getCell(c);
    const isInput = inputSet.has(c);
    const isFormula = formulaSet.has(c);
    cell.font = {
      name: FONT_THAI,
      size: 9.5,
      bold: isFormula,
      color: { argb: isFormula ? theme.textOnSoft : 'FF1E293B' },
    };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: {
        argb: isInput ? theme.inputBg : isAlt ? theme.softBg : 'FFFFFFFF',
      },
    };
    cell.alignment = {
      vertical: 'middle',
      horizontal: options?.alignments?.[c - 1] ?? 'left',
      wrapText: true,
    };
    cell.border = {
      top: THIN_GRAY,
      bottom: THIN_GRAY,
      left: THIN_GRAY,
      right: THIN_GRAY,
    };
    const fmt = options?.numFmts?.[c - 1];
    if (fmt) {
      cell.numFmt = fmt;
    }
  }
}

export function styleTotalRow(
  row: ExcelJS.Row,
  colCount: number,
  theme: ThemePalette,
  alignments?: Array<'left' | 'center' | 'right'>,
  numFmts?: Array<string | undefined>
): void {
  row.height = 26;
  for (let c = 1; c <= colCount; c += 1) {
    const cell = row.getCell(c);
    cell.font = { name: FONT_THAI, size: 10, bold: true, color: { argb: theme.secondary } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: theme.totalBg } };
    cell.alignment = {
      vertical: 'middle',
      horizontal: alignments?.[c - 1] ?? (c === 1 ? 'left' : 'right'),
      wrapText: true,
    };
    cell.border = {
      top: { style: 'thin', color: { argb: theme.primary } },
      bottom: MED_BOTTOM,
      left: THIN_GRAY,
      right: THIN_GRAY,
    };
    const fmt = numFmts?.[c - 1];
    if (fmt) {
      cell.numFmt = fmt;
    }
  }
}

export function setupPrintLandscape(ws: ExcelJS.Worksheet, fitToWidth = 1, fitToHeight = 0): void {
  ws.pageSetup = {
    paperSize: 9, // A4
    orientation: 'landscape',
    fitToPage: true,
    fitToWidth,
    fitToHeight,
    margins: {
      left: 0.4,
      right: 0.4,
      top: 0.5,
      bottom: 0.5,
      header: 0.2,
      footer: 0.2,
    },
  };
}

export function addKpiCard(
  ws: ExcelJS.Worksheet,
  startRow: number,
  startCol: number,
  spanCols: number,
  label: string,
  value: ExcelJS.CellValue,
  numFmt: string | undefined,
  subLabel: string,
  theme: ThemePalette,
  accentHex?: string
): void {
  const cStart = colLetter(startCol);
  const cEnd = colLetter(startCol + spanCols - 1);
  const color = accentHex || theme.primary;

  if (spanCols > 1) {
    ws.mergeCells(`${cStart}${startRow}:${cEnd}${startRow}`);
    ws.mergeCells(`${cStart}${startRow + 1}:${cEnd}${startRow + 1}`);
    ws.mergeCells(`${cStart}${startRow + 2}:${cEnd}${startRow + 2}`);
  }

  const topCell = ws.getCell(startRow, startCol);
  topCell.value = label;
  topCell.font = { name: FONT_THAI, size: 9, bold: true, color: { argb: 'FFFFFFFF' } };
  topCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: color } };
  topCell.alignment = { vertical: 'middle', horizontal: 'center' };

  const valCell = ws.getCell(startRow + 1, startCol);
  valCell.value = value;
  valCell.font = { name: FONT_THAI, size: 14, bold: true, color: { argb: color } };
  valCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFFFFF' } };
  valCell.alignment = { vertical: 'middle', horizontal: 'center' };
  if (numFmt) valCell.numFmt = numFmt;

  const subCell = ws.getCell(startRow + 2, startCol);
  subCell.value = subLabel;
  subCell.font = { name: FONT_THAI, size: 8.5, italic: true, color: { argb: 'FF64748B' } };
  subCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: theme.softBg } };
  subCell.alignment = { vertical: 'middle', horizontal: 'center' };

  // Apply clean outer border across merged card cells
  for (let r = startRow; r <= startRow + 2; r += 1) {
    for (let c = startCol; c < startCol + spanCols; c += 1) {
      ws.getCell(r, c).border = {
        top: r === startRow ? { style: 'thin', color: { argb: color } } : undefined,
        bottom:
          r === startRow + 2 ? { style: 'thin', color: { argb: color } } : undefined,
        left: c === startCol ? { style: 'thin', color: { argb: color } } : undefined,
        right:
          c === startCol + spanCols - 1 ? { style: 'thin', color: { argb: color } } : undefined,
      };
    }
  }
}

export interface ColumnSpec {
  header: string;
  width: number;
  align?: 'left' | 'center' | 'right';
  numFmt?: string;
  isInput?: boolean;
  isFormula?: boolean;
  totalFormula?: (col: string, firstRow: number, lastRow: number) => ExcelJS.CellValue;
}

export interface TableSheetSpec {
  sheetName: string;
  bannerTitle: string;
  bannerSubtitle: string;
  columns: ColumnSpec[];
  rows: Array<Array<ExcelJS.CellValue>>;
  metaPairs?: Array<[string, string | number]>;
  totalLabel?: string;
  footerNotes?: string[];
  enableAutoFilter?: boolean;
  signatures?: Array<{ role: string; line: string }>;
}

/**
 * Builds a structured, styled operational sheet with banner, optional info block,
 * frozen header row, autoFilter, alternating rows, formula totals, and signature block.
 * Returns { ws, firstDataRow, lastDataRow, totalRow }.
 */
export function buildStructuredSheet(
  wb: ExcelJS.Workbook,
  spec: TableSheetSpec,
  theme: ThemePalette
): {
  ws: ExcelJS.Worksheet;
  headerRow: number;
  firstDataRow: number;
  lastDataRow: number;
  totalRow: number;
} {
  const name = safeSheetName(wb, spec.sheetName);
  const colCount = spec.columns.length;

  let headerRow = 4;
  if (spec.metaPairs && spec.metaPairs.length > 0) {
    const pairRows = Math.ceil(spec.metaPairs.length / 2);
    headerRow = 4 + pairRows + 1;
  }

  const ws = wb.addWorksheet(name, {
    properties: { tabColor: { argb: theme.tabColor } },
    views: [{ state: 'frozen', ySplit: headerRow, showGridLines: true }],
  });

  ws.columns = spec.columns.map((c) => ({ width: c.width }));
  styleBanner(ws, colCount, spec.bannerTitle, spec.bannerSubtitle, theme);
  ws.getRow(3).height = 8;

  // Optional 2-column metadata grid above the table
  if (spec.metaPairs && spec.metaPairs.length > 0) {
    const leftValSpan = Math.max(1, Math.floor(colCount / 2) - 1);
    const rightLabelCol = Math.min(colCount - 1, 1 + leftValSpan + 1);
    for (let i = 0; i < spec.metaPairs.length; i += 2) {
      const rIdx = 4 + Math.floor(i / 2);
      const row = ws.getRow(rIdx);
      row.height = 21;

      const [lKey, lVal] = spec.metaPairs[i];
      const lkCell = ws.getCell(rIdx, 1);
      lkCell.value = lKey;
      lkCell.font = { name: FONT_THAI, size: 9, bold: true, color: { argb: theme.textOnSoft } };
      lkCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: theme.softBg } };
      lkCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
      lkCell.border = { top: THIN_GRAY, bottom: THIN_GRAY, left: THIN_GRAY, right: THIN_GRAY };

      if (leftValSpan > 1 && colCount >= 4) {
        ws.mergeCells(rIdx, 2, rIdx, 1 + leftValSpan);
      }
      const lvCell = ws.getCell(rIdx, 2);
      lvCell.value = lVal;
      lvCell.font = { name: FONT_THAI, size: 9.5, color: { argb: 'FF0F172A' } };
      lvCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: theme.inputBg } };
      lvCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
      for (let cc = 2; cc <= 1 + leftValSpan && cc <= colCount; cc += 1) {
        ws.getCell(rIdx, cc).border = {
          top: THIN_GRAY,
          bottom: THIN_GRAY,
          left: THIN_GRAY,
          right: THIN_GRAY,
        };
      }

      if (spec.metaPairs[i + 1] && colCount >= 4 && rightLabelCol < colCount) {
        const [rKey, rVal] = spec.metaPairs[i + 1];
        const rkCell = ws.getCell(rIdx, rightLabelCol);
        rkCell.value = rKey;
        rkCell.font = { name: FONT_THAI, size: 9, bold: true, color: { argb: theme.textOnSoft } };
        rkCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: theme.softBg } };
        rkCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
        rkCell.border = { top: THIN_GRAY, bottom: THIN_GRAY, left: THIN_GRAY, right: THIN_GRAY };

        if (colCount > rightLabelCol + 1) {
          ws.mergeCells(rIdx, rightLabelCol + 1, rIdx, colCount);
        }
        const rvCell = ws.getCell(rIdx, rightLabelCol + 1);
        rvCell.value = rVal;
        rvCell.font = { name: FONT_THAI, size: 9.5, color: { argb: 'FF0F172A' } };
        rvCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: theme.inputBg } };
        rvCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
        for (let cc = rightLabelCol + 1; cc <= colCount; cc += 1) {
          ws.getCell(rIdx, cc).border = {
            top: THIN_GRAY,
            bottom: THIN_GRAY,
            left: THIN_GRAY,
            right: THIN_GRAY,
          };
        }
      }
    }
    ws.getRow(headerRow - 1).height = 8;
  }

  // Table header
  const hRow = ws.getRow(headerRow);
  spec.columns.forEach((col, i) => {
    hRow.getCell(i + 1).value = col.header;
  });
  styleTableHeader(hRow, colCount, theme.secondary, theme.borderAccent);

  const alignments = spec.columns.map((c) => c.align || 'left');
  const numFmts = spec.columns.map((c) => c.numFmt);
  const inputCols = spec.columns
    .map((c, i) => (c.isInput ? i + 1 : -1))
    .filter((n) => n > 0);
  const formulaCols = spec.columns
    .map((c, i) => (c.isFormula ? i + 1 : -1))
    .filter((n) => n > 0);

  const firstDataRow = headerRow + 1;
  spec.rows.forEach((rowVals, idx) => {
    const r = ws.getRow(firstDataRow + idx);
    for (let c = 0; c < colCount; c += 1) {
      r.getCell(c + 1).value = rowVals[c] ?? '';
    }
    styleDataRow(r, colCount, idx % 2 === 1, theme, {
      alignments,
      numFmts,
      inputCols,
      formulaCols,
    });
  });

  const lastDataRow = firstDataRow + Math.max(0, spec.rows.length - 1);
  const hasAnyTotal =
    Boolean(spec.totalLabel) || spec.columns.some((c) => typeof c.totalFormula === 'function');
  let totalRow = lastDataRow;

  if (hasAnyTotal && spec.rows.length > 0) {
    totalRow = lastDataRow + 1;
    const tRow = ws.getRow(totalRow);
    tRow.getCell(1).value = spec.totalLabel || 'รวมทั้งหมด (Total)';
    spec.columns.forEach((col, i) => {
      if (col.totalFormula) {
        tRow.getCell(i + 1).value = col.totalFormula(colLetter(i + 1), firstDataRow, lastDataRow);
      } else if (i > 0) {
        tRow.getCell(i + 1).value = '';
      }
    });
    styleTotalRow(tRow, colCount, theme, alignments, numFmts);
  }

  if (spec.enableAutoFilter !== false && spec.rows.length > 0) {
    ws.autoFilter = `A${headerRow}:${colLetter(colCount)}${lastDataRow}`;
  }

  let cursorRow = totalRow + 2;
  if (spec.footerNotes && spec.footerNotes.length > 0) {
    spec.footerNotes.forEach((note) => {
      ws.mergeCells(cursorRow, 1, cursorRow, colCount);
      const nc = ws.getCell(cursorRow, 1);
      nc.value = note;
      nc.font = { name: FONT_THAI, size: 8.5, italic: true, color: { argb: 'FF475569' } };
      nc.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
      ws.getRow(cursorRow).height = 18;
      cursorRow += 1;
    });
    cursorRow += 1;
  }

  if (spec.signatures && spec.signatures.length > 0 && colCount >= 3) {
    const count = spec.signatures.length;
    const span = Math.max(1, Math.floor(colCount / count));
    spec.signatures.forEach((sig, i) => {
      const sc = 1 + i * span;
      const ec = i === count - 1 ? colCount : Math.min(colCount, sc + span - 1);
      if (ec > sc) {
        ws.mergeCells(cursorRow, sc, cursorRow, ec);
        ws.mergeCells(cursorRow + 1, sc, cursorRow + 1, ec);
        ws.mergeCells(cursorRow + 2, sc, cursorRow + 2, ec);
      }
      const r1 = ws.getCell(cursorRow, sc);
      r1.value = sig.line;
      r1.font = { name: FONT_THAI, size: 9, color: { argb: 'FF475569' } };
      r1.alignment = { vertical: 'bottom', horizontal: 'center' };
      ws.getRow(cursorRow).height = 28;

      const r2 = ws.getCell(cursorRow + 1, sc);
      r2.value = sig.role;
      r2.font = { name: FONT_THAI, size: 9, bold: true, color: { argb: theme.secondary } };
      r2.alignment = { vertical: 'middle', horizontal: 'center' };
      ws.getRow(cursorRow + 1).height = 19;

      const r3 = ws.getCell(cursorRow + 2, sc);
      r3.value = 'วันที่ ........ / ........ / 25....';
      r3.font = { name: FONT_THAI, size: 8.5, color: { argb: 'FF64748B' } };
      r3.alignment = { vertical: 'middle', horizontal: 'center' };
      ws.getRow(cursorRow + 2).height = 18;
    });
  }

  setupPrintLandscape(ws);
  return { ws, headerRow, firstDataRow, lastDataRow, totalRow };
}

export function addGuideSheet(
  wb: ExcelJS.Workbook,
  info: {
    title: string;
    category: string;
    description: string;
    sheetOverview: Array<[string, string]>;
    formulasUsed: Array<[string, string]>;
    tips?: string[];
  },
  theme: ThemePalette
): void {
  const ws = wb.addWorksheet(safeSheetName(wb, 'คู่มือการใช้งาน'), {
    properties: { tabColor: { argb: 'FF475569' } },
    views: [{ showGridLines: true }],
  });

  ws.columns = [{ width: 28 }, { width: 46 }, { width: 24 }, { width: 24 }];
  styleBanner(
    ws,
    4,
    `คู่มือการใช้งาน — ${info.title}`,
    `หมวดหมู่: ${info.category} | สร้างโดย กดแล้วจบ (Kodraewjob) | เปิดได้ทั้ง Microsoft Excel & Google Sheets`,
    theme
  );

  ws.getRow(3).height = 10;
  styleSectionBar(ws, 4, 1, 4, '1. ภาพรวมเทมเพลต (Template Overview)', theme.secondary);
  ws.mergeCells('A5:D5');
  const desc = ws.getCell('A5');
  desc.value = info.description;
  desc.font = { name: FONT_THAI, size: 10, color: { argb: 'FF1E293B' } };
  desc.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: theme.softBg } };
  desc.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true, indent: 1 };
  desc.border = { top: THIN_GRAY, bottom: THIN_GRAY, left: THIN_GRAY, right: THIN_GRAY };
  ws.getRow(5).height = 38;

  // Color legend
  ws.getRow(6).height = 10;
  styleSectionBar(ws, 7, 1, 4, '2. สัญลักษณ์สีของเซลล์ (Color Legend)', theme.secondary);
  const legends: Array<[string, string, string]> = [
    ['ช่องสีครีม / เหลืองอ่อน', 'ช่องสำหรับกรอกหรือแก้ไขข้อมูลได้เอง (Editable Input)', theme.inputBg],
    ['ช่องตัวอักษรสีเข้ม / หนา', 'ช่องสูตรคำนวณอัตโนมัติ (ห้ามพิมพ์ทับเพื่อป้องกันสูตรหาย)', theme.softBg],
    ['แถบสีสรุปด้านล่างตาราง', 'แถวยอดรวม / ค่าเฉลี่ย (Total & Summary Formula)', theme.totalBg],
  ];
  legends.forEach(([label, meaning, bg], idx) => {
    const r = 8 + idx;
    ws.getRow(r).height = 22;
    const c1 = ws.getCell(r, 1);
    c1.value = label;
    c1.font = { name: FONT_THAI, size: 9.5, bold: true, color: { argb: 'FF0F172A' } };
    c1.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };
    c1.alignment = { vertical: 'middle', horizontal: 'center' };
    c1.border = { top: THIN_GRAY, bottom: THIN_GRAY, left: THIN_GRAY, right: THIN_GRAY };

    ws.mergeCells(r, 2, r, 4);
    const c2 = ws.getCell(r, 2);
    c2.value = meaning;
    c2.font = { name: FONT_THAI, size: 9.5, color: { argb: 'FF334155' } };
    c2.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
    for (let cc = 2; cc <= 4; cc += 1) {
      ws.getCell(r, cc).border = { top: THIN_GRAY, bottom: THIN_GRAY, left: THIN_GRAY, right: THIN_GRAY };
    }
  });

  // Sheets overview
  let cur = 12;
  styleSectionBar(ws, cur, 1, 4, '3. โครงสร้างแผ่นงาน (Worksheets Structure)', theme.secondary);
  cur += 1;
  info.sheetOverview.forEach(([sName, sDesc], idx) => {
    ws.getRow(cur).height = 22;
    const c1 = ws.getCell(cur, 1);
    c1.value = `${idx + 1}. ${sName}`;
    c1.font = { name: FONT_THAI, size: 9.5, bold: true, color: { argb: theme.textOnSoft } };
    c1.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: idx % 2 === 0 ? 'FFFFFFFF' : theme.softBg } };
    c1.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
    c1.border = { top: THIN_GRAY, bottom: THIN_GRAY, left: THIN_GRAY, right: THIN_GRAY };

    ws.mergeCells(cur, 2, cur, 4);
    const c2 = ws.getCell(cur, 2);
    c2.value = sDesc;
    c2.font = { name: FONT_THAI, size: 9.5, color: { argb: 'FF1E293B' } };
    c2.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: idx % 2 === 0 ? 'FFFFFFFF' : theme.softBg } };
    c2.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
    for (let cc = 2; cc <= 4; cc += 1) {
      ws.getCell(cur, cc).border = { top: THIN_GRAY, bottom: THIN_GRAY, left: THIN_GRAY, right: THIN_GRAY };
    }
    cur += 1;
  });

  // Formulas reference
  cur += 1;
  styleSectionBar(ws, cur, 1, 4, '4. สูตร Excel อัตโนมัติที่ผูกไว้ในไฟล์ (Key Formulas)', theme.secondary);
  cur += 1;
  info.formulasUsed.forEach(([formulaName, explanation], idx) => {
    ws.getRow(cur).height = 22;
    const c1 = ws.getCell(cur, 1);
    c1.value = formulaName;
    c1.font = { name: 'Consolas', size: 9.5, bold: true, color: { argb: theme.primary } };
    c1.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: idx % 2 === 0 ? 'FFFFFFFF' : theme.softBg } };
    c1.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
    c1.border = { top: THIN_GRAY, bottom: THIN_GRAY, left: THIN_GRAY, right: THIN_GRAY };

    ws.mergeCells(cur, 2, cur, 4);
    const c2 = ws.getCell(cur, 2);
    c2.value = explanation;
    c2.font = { name: FONT_THAI, size: 9.5, color: { argb: 'FF1E293B' } };
    c2.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: idx % 2 === 0 ? 'FFFFFFFF' : theme.softBg } };
    c2.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
    for (let cc = 2; cc <= 4; cc += 1) {
      ws.getCell(cur, cc).border = { top: THIN_GRAY, bottom: THIN_GRAY, left: THIN_GRAY, right: THIN_GRAY };
    }
    cur += 1;
  });

  // Tips
  const tips = info.tips || [
    'หากต้องการเพิ่มแถวข้อมูลใหม่ ให้แทรกแถว (Insert Row) ก่อนแถวสุดท้ายของข้อมูล แล้วลากสูตรจากแถวก่อนหน้าลงมา',
    'สามารถอัปโหลดไฟล์ .xlsx นี้เข้า Google Drive → เปิดด้วย Google Sheets เพื่อแชร์ทำงานออนไลน์ร่วมกับทีมได้ทันที',
    'กด Ctrl + P เพื่อพิมพ์รายงานขนาด A4 แนวนอน ระบบตั้งค่าหน้ากระดาษ (Fit to 1 Page Wide) ไว้เรียบร้อยแล้ว',
  ];
  cur += 1;
  styleSectionBar(ws, cur, 1, 4, '5. คำแนะนำเพิ่มเติม (Pro Tips)', theme.primary);
  cur += 1;
  tips.forEach((tip, i) => {
    ws.mergeCells(cur, 1, cur, 4);
    const c = ws.getCell(cur, 1);
    c.value = `• (${i + 1}) ${tip}`;
    c.font = { name: FONT_THAI, size: 9.5, color: { argb: 'FF334155' } };
    c.alignment = { vertical: 'middle', horizontal: 'left', indent: 1, wrapText: true };
    ws.getRow(cur).height = 22;
    for (let cc = 1; cc <= 4; cc += 1) {
      ws.getCell(cur, cc).border = { top: THIN_GRAY, bottom: THIN_GRAY, left: THIN_GRAY, right: THIN_GRAY };
    }
    cur += 1;
  });

  setupPrintLandscape(ws);
}

/**
 * Helper to create a clean summary Dashboard sheet with up to 4 KPI cards and a breakdown table.
 */
export function buildDashboardSheet(
  wb: ExcelJS.Workbook,
  opts: {
    sheetName?: string;
    title: string;
    subtitle: string;
    cards: Array<{
      label: string;
      value: ExcelJS.CellValue;
      numFmt?: string;
      sub: string;
      accent?: string;
    }>;
    summarySectionTitle: string;
    summaryHeaders: string[];
    summaryRows: Array<Array<ExcelJS.CellValue>>;
    summaryAligns?: Array<'left' | 'center' | 'right'>;
    summaryNumFmts?: Array<string | undefined>;
    summaryTotalRow?: Array<ExcelJS.CellValue>;
    secondSection?: {
      title: string;
      headers: string[];
      rows: Array<Array<ExcelJS.CellValue>>;
      aligns?: Array<'left' | 'center' | 'right'>;
      numFmts?: Array<string | undefined>;
    };
    colWidths?: number[];
  },
  theme: ThemePalette
): ExcelJS.Worksheet {
  const ws = wb.addWorksheet(safeSheetName(wb, opts.sheetName || 'Dashboard สรุปผล'), {
    properties: { tabColor: { argb: theme.primary } },
    views: [{ showGridLines: true }],
  });

  const totalCols = Math.max(8, opts.summaryHeaders.length);
  ws.columns = (opts.colWidths || [26, 16, 16, 16, 16, 16, 16, 16])
    .slice(0, totalCols)
    .map((w) => ({ width: w }));
  while (ws.columns.length < totalCols) {
    ws.columns.push({ width: 16 });
  }

  styleBanner(ws, totalCols, opts.title, opts.subtitle, theme);
  ws.getRow(3).height = 10;

  // Row 4-6: KPI Cards (up to 4 cards across 8 columns)
  ws.getRow(4).height = 22;
  ws.getRow(5).height = 34;
  ws.getRow(6).height = 19;
  const cardCount = Math.min(4, opts.cards.length);
  const span = Math.max(1, Math.floor(totalCols / Math.max(1, cardCount)));
  opts.cards.slice(0, cardCount).forEach((card, i) => {
    const startCol = 1 + i * span;
    const actualSpan = i === cardCount - 1 ? totalCols - startCol + 1 : span;
    addKpiCard(
      ws,
      4,
      startCol,
      actualSpan,
      card.label,
      card.value,
      card.numFmt,
      card.sub,
      theme,
      card.accent
    );
  });

  ws.getRow(7).height = 12;

  // Primary Summary Table
  const sCols = opts.summaryHeaders.length;
  styleSectionBar(ws, 8, 1, sCols, opts.summarySectionTitle, theme.secondary);
  const hRow = ws.getRow(9);
  opts.summaryHeaders.forEach((h, i) => {
    hRow.getCell(i + 1).value = h;
  });
  styleTableHeader(hRow, sCols, theme.primary, theme.borderAccent);

  opts.summaryRows.forEach((vals, idx) => {
    const r = ws.getRow(10 + idx);
    vals.forEach((v, ci) => {
      r.getCell(ci + 1).value = v;
    });
    styleDataRow(r, sCols, idx % 2 === 1, theme, {
      alignments: opts.summaryAligns,
      numFmts: opts.summaryNumFmts,
    });
  });

  let curRow = 10 + opts.summaryRows.length;
  if (opts.summaryTotalRow) {
    const tr = ws.getRow(curRow);
    opts.summaryTotalRow.forEach((v, ci) => {
      tr.getCell(ci + 1).value = v;
    });
    styleTotalRow(tr, sCols, theme, opts.summaryAligns, opts.summaryNumFmts);
    curRow += 1;
  }

  if (opts.secondSection) {
    curRow += 1;
    const sec = opts.secondSection;
    const sc = sec.headers.length;
    styleSectionBar(ws, curRow, 1, sc, sec.title, theme.secondary);
    curRow += 1;
    const sh = ws.getRow(curRow);
    sec.headers.forEach((h, i) => {
      sh.getCell(i + 1).value = h;
    });
    styleTableHeader(sh, sc, theme.primary, theme.borderAccent);
    curRow += 1;
    sec.rows.forEach((vals, idx) => {
      const r = ws.getRow(curRow + idx);
      vals.forEach((v, ci) => {
        r.getCell(ci + 1).value = v;
      });
      styleDataRow(r, sc, idx % 2 === 1, theme, {
        alignments: sec.aligns,
        numFmts: sec.numFmts,
      });
    });
  }

  setupPrintLandscape(ws);
  return ws;
}

export async function finalizeWorkbook(wb: ExcelJS.Workbook): Promise<Buffer> {
  const arr = await wb.xlsx.writeBuffer();
  return Buffer.from(arr);
}

// ============================================================================
// Pure-Node Valid OOXML .docx Generator (with real CRC32 + Deflate ZIP structure)
// Ensures the 4 Word (.docx) templates in the 54 PM library also open cleanly!
// ============================================================================

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let c = i;
    for (let j = 0; j < 8; j += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    c = CRC32_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function buildZipBuffer(entries: Array<{ name: string; content: string | Buffer }>): Buffer {
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name, 'utf8');
    const dataBuf = Buffer.isBuffer(entry.content)
      ? entry.content
      : Buffer.from(entry.content, 'utf8');
    const compressed = zlib.deflateRawSync(dataBuf);
    const checksum = crc32(dataBuf);

    // Local file header (30 bytes)
    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4); // version needed
    localHeader.writeUInt16LE(0x0800, 6); // UTF-8 flag
    localHeader.writeUInt16LE(8, 8); // deflate
    localHeader.writeUInt16LE(0, 10); // mod time
    localHeader.writeUInt16LE(0x5421, 12); // mod date
    localHeader.writeUInt32LE(checksum, 14);
    localHeader.writeUInt32LE(compressed.length, 18);
    localHeader.writeUInt32LE(dataBuf.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);

    localParts.push(localHeader, nameBuf, compressed);

    // Central directory header (46 bytes)
    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4); // version made by
    centralHeader.writeUInt16LE(20, 6); // version needed
    centralHeader.writeUInt16LE(0x0800, 8); // UTF-8 flag
    centralHeader.writeUInt16LE(8, 10); // deflate
    centralHeader.writeUInt16LE(0, 12);
    centralHeader.writeUInt16LE(0x5421, 14);
    centralHeader.writeUInt32LE(checksum, 16);
    centralHeader.writeUInt32LE(compressed.length, 20);
    centralHeader.writeUInt32LE(dataBuf.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);

    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + compressed.length;
  }

  const centralBuf = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralBuf, eocd]);
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export interface DocxSectionSpec {
  heading: string;
  paragraphs?: string[];
  table?: {
    headers: string[];
    rows: string[][];
  };
}

export function generateValidDocxBuffer(doc: {
  title: string;
  subtitle: string;
  docCode: string;
  metaRows: Array<[string, string]>;
  sections: DocxSectionSpec[];
}): Buffer {
  const pXml = (text: string, opts?: { bold?: boolean; size?: number; color?: string; spaceAfter?: number; fill?: string }) => {
    const sz = (opts?.size ?? 11) * 2;
    const color = opts?.color ?? '1E293B';
    const boldTag = opts?.bold ? '<w:b/><w:bCs/>' : '';
    const shd = opts?.fill ? `<w:shd w:val="clear" w:color="auto" w:fill="${opts.fill}"/>` : '';
    const spAfter = opts?.spaceAfter ?? 120;
    return `<w:p><w:pPr>${shd}<w:spacing w:before="60" w:after="${spAfter}"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Tahoma" w:hAnsi="Tahoma" w:cs="Tahoma"/>${boldTag}<w:color w:val="${color}"/><w:sz w:val="${sz}"/><w:szCs w:val="${sz}"/></w:rPr><w:t xml:space="preserve">${escapeXml(text)}</w:t></w:r></w:p>`;
  };

  const tableXml = (headers: string[], rows: string[][], headerFill = '047857') => {
    const colW = Math.floor(9600 / Math.max(1, headers.length));
    const gridCols = headers.map(() => `<w:gridCol w:w="${colW}"/>`).join('');
    const borders = `<w:tblBorders><w:top w:val="single" w:sz="4" w:space="0" w:color="CBD5E1"/><w:bottom w:val="single" w:sz="6" w:space="0" w:color="${headerFill}"/><w:left w:val="single" w:sz="4" w:space="0" w:color="CBD5E1"/><w:right w:val="single" w:sz="4" w:space="0" w:color="CBD5E1"/><w:insideH w:val="single" w:sz="4" w:space="0" w:color="E2E8F0"/><w:insideV w:val="single" w:sz="4" w:space="0" w:color="E2E8F0"/></w:tblBorders>`;
    const cellMargins = `<w:tblCellMar><w:top w:w="90" w:type="dxa"/><w:bottom w:w="90" w:type="dxa"/><w:left w:w="120" w:type="dxa"/><w:right w:w="120" w:type="dxa"/></w:tblCellMar>`;

    const hdrRow = `<w:tr>${headers
      .map(
        (h) =>
          `<w:tc><w:tcPr><w:tcW w:w="${colW}" w:type="dxa"/><w:shd w:val="clear" w:color="auto" w:fill="${headerFill}"/></w:tcPr>${pXml(h, { bold: true, size: 10, color: 'FFFFFF', spaceAfter: 40 })}</w:tc>`
      )
      .join('')}</w:tr>`;

    const bodyRows = rows
      .map((r, rIdx) => {
        const fill = rIdx % 2 === 1 ? 'ECFDF5' : 'FFFFFF';
        return `<w:tr>${r
          .map(
            (val, ci) =>
              `<w:tc><w:tcPr><w:tcW w:w="${colW}" w:type="dxa"/><w:shd w:val="clear" w:color="auto" w:fill="${fill}"/></w:tcPr>${pXml(val, { bold: ci === 0, size: 9.5, color: '1E293B', spaceAfter: 30 })}</w:tc>`
          )
          .join('')}</w:tr>`;
      })
      .join('');

    return `<w:tbl><w:tblPr><w:tblW w:w="9600" w:type="dxa"/>${borders}${cellMargins}</w:tblPr><w:tblGrid>${gridCols}</w:tblGrid>${hdrRow}${bodyRows}</w:tbl>`;
  };

  const parts: string[] = [];
  parts.push(pXml(`  ${doc.title}`, { bold: true, size: 16, color: 'FFFFFF', fill: '047857', spaceAfter: 80 }));
  parts.push(pXml(`  ${doc.subtitle}  |  รหัสเอกสาร: ${doc.docCode}  |  กดแล้วจบ (Kodraewjob)`, { size: 9.5, color: '065F46', fill: 'ECFDF5', spaceAfter: 200 }));
  parts.push(tableXml(['รายการข้อมูลเอกสาร (Document Info)', 'รายละเอียด (กรอก/แก้ไขได้)'], doc.metaRows, '0F172A'));
  parts.push(pXml('', { spaceAfter: 120 }));

  for (const sec of doc.sections) {
    parts.push(pXml(`  ${sec.heading}`, { bold: true, size: 12, color: '047857', fill: 'F1F5F9', spaceAfter: 100 }));
    if (sec.paragraphs) {
      for (const para of sec.paragraphs) {
        parts.push(pXml(para, { size: 10, color: '334155', spaceAfter: 100 }));
      }
    }
    if (sec.table) {
      parts.push(tableXml(sec.table.headers, sec.table.rows, '047857'));
      parts.push(pXml('', { spaceAfter: 140 }));
    }
  }

  parts.push(pXml('การลงนามอนุมัติเอกสาร (Approval Sign-Off)', { bold: true, size: 11, color: '0F172A', spaceAfter: 100 }));
  parts.push(
    tableXml(
      ['ผู้จัดทำเอกสาร (Prepared By)', 'ผู้ตรวจสอบ (Reviewed By)', 'ผู้อนุมัติ (Approved By)'],
      [
        ['ลงชื่อ .......................................', 'ลงชื่อ .......................................', 'ลงชื่อ .......................................'],
        ['ตำแหน่ง: Project Manager', 'ตำแหน่ง: Department Head', 'ตำแหน่ง: Project Sponsor / CEO'],
        ['วันที่: ........ / ........ / 25....', 'วันที่: ........ / ........ / 25....', 'วันที่: ........ / ........ / 25....'],
      ],
      '1E293B'
    )
  );

  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    ${parts.join('\n    ')}
    <w:sectPr>
      <w:pgSz w:w="11906" w:h="16838"/>
      <w:pgMar w:top="1008" w:right="1008" w:bottom="1008" w:left="1008" w:header="720" w:footer="720" w:gutter="0"/>
    </w:sectPr>
  </w:body>
</w:document>`;

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`;

  const rootRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;

  const docRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"/>`;

  return buildZipBuffer([
    { name: '[Content_Types].xml', content: contentTypesXml },
    { name: '_rels/.rels', content: rootRelsXml },
    { name: 'word/document.xml', content: documentXml },
    { name: 'word/_rels/document.xml.rels', content: docRelsXml },
  ]);
}
