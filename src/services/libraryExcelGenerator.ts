import { PROJECT_MANAGEMENT_TEMPLATES } from '../data/projectManagementTemplates.ts';
import { buildBusinessTemplate } from './libraryBizBuilders.ts';
import {
  buildHrOrEmpTemplate,
  type GeneratedTemplateResult,
} from './libraryHrAndEmpBuilders.ts';
import { buildLifestyleTemplate } from './libraryLifeBuilders.ts';
import { buildPmTemplate } from './libraryPmBuilders.ts';
import {
  TIMESHEET_TEMPLATE_IDS,
  buildTimesheetTemplate,
} from './libraryTimesheetBuilders.ts';

export type { GeneratedTemplateResult };

export const GENERAL_TEMPLATE_IDS: string[] = [
  // HR (5)
  'hr-1', 'hr-2', 'hr-3', 'hr-4', 'hr-5',
  // Finance (6)
  'fin-1', 'fin-2', 'fin-3', 'fin-4', 'fin-5', 'fin-6',
  // Invoices (5)
  'inv-1', 'inv-2', 'inv-3', 'inv-4', 'inv-5',
  // Sales & Inventory (5)
  'sal-1', 'sal-2', 'sal-3', 'sal-4', 'sal-5',
  // Travel (5)
  'trv-1', 'trv-2', 'trv-3', 'trv-4', 'trv-5',
  // Education (5)
  'edu-1', 'edu-2', 'edu-3', 'edu-4', 'edu-5',
  // Sports (5)
  'spt-1', 'spt-2', 'spt-3', 'spt-4', 'spt-5',
  // Real Estate & Home (5)
  'res-1', 'res-2', 'res-3', 'res-4', 'res-5',
  // Calendars & Planners (5)
  'cal-1', 'cal-2', 'cal-3', 'cal-4', 'cal-5',
  // Employees & Admin (5)
  'emp-1', 'emp-2', 'emp-3', 'emp-4', 'emp-5',
  // Health & Wellness (5)
  'hlt-1', 'hlt-2', 'hlt-3', 'hlt-4', 'hlt-5',
];

export const PM_TEMPLATE_IDS: string[] = PROJECT_MANAGEMENT_TEMPLATES.map((t) => t.id);

export const ALL_LIBRARY_TEMPLATE_IDS: string[] = [
  ...GENERAL_TEMPLATE_IDS,
  ...PM_TEMPLATE_IDS,
  ...TIMESHEET_TEMPLATE_IDS,
];

const SAFE_ID_RE = /^[a-z0-9-]{2,40}$/;

/**
 * Generates a genuine OOXML .xlsx (via ExcelJS) or .docx (via valid deflated ZIP)
 * buffer for any of the 121 free library templates (56 General + 54 PM + 11 Timesheets).
 */
export async function generateLibraryTemplateBuffer(
  rawId: string
): Promise<GeneratedTemplateResult | null> {
  const id = String(rawId || '').trim().toLowerCase();
  if (!SAFE_ID_RE.test(id)) return null;

  if (id.startsWith('hr-') || id.startsWith('emp-')) {
    return buildHrOrEmpTemplate(id);
  }
  if (id.startsWith('fin-') || id.startsWith('inv-') || id.startsWith('sal-')) {
    return buildBusinessTemplate(id);
  }
  if (
    id.startsWith('trv-') ||
    id.startsWith('edu-') ||
    id.startsWith('spt-') ||
    id.startsWith('res-') ||
    id.startsWith('cal-') ||
    id.startsWith('hlt-')
  ) {
    return buildLifestyleTemplate(id);
  }
  if (id.startsWith('pm-')) {
    return buildPmTemplate(id);
  }
  if (id.startsWith('ts-')) {
    return buildTimesheetTemplate(id);
  }

  return null;
}
