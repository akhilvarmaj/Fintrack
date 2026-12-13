export const DEFAULT_TIMEZONE = 'Asia/Kolkata';

export type WorkingDaysRule = 'mon_sat' | 'mon_fri';

export interface ISTDateParts {
  year: number;
  month: number; // 1-12
  day: number; // 1-31
  dateStr: string; // YYYY-MM-DD
  monthKey: string; // YYYY-MM
}

/**
 * Returns today's calendar date parts strictly in Asia/Kolkata (IST) timezone,
 * avoiding UTC midnight shifts from `new Date().toISOString().split('T')[0]`.
 */
export function getISTDateParts(now: Date = new Date(), timeZone: string = DEFAULT_TIMEZONE): ISTDateParts {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const parts = formatter.formatToParts(now);
  const year = Number(parts.find((p) => p.type === 'year')?.value || now.getFullYear());
  const month = Number(parts.find((p) => p.type === 'month')?.value || now.getMonth() + 1);
  const day = Number(parts.find((p) => p.type === 'day')?.value || now.getDate());
  const dateStr = formatDateOnly(year, month, day);
  return {
    year,
    month,
    day,
    dateStr,
    monthKey: `${year}-${String(month).padStart(2, '0')}`,
  };
}

export function getTodayIST(now: Date = new Date()): string {
  return getISTDateParts(now).dateStr;
}

export function getCurrentMonthKeyIST(now: Date = new Date()): string {
  return getISTDateParts(now).monthKey;
}

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function getDaysInMonth(year: number, month1to12: number): number {
  return new Date(Date.UTC(year, month1to12, 0)).getUTCDate();
}

export function clampDayToMonth(year: number, month1to12: number, day: number): number {
  const maxDay = getDaysInMonth(year, month1to12);
  if (!Number.isFinite(day) || day < 1) return 1;
  return Math.min(Math.floor(day), maxDay);
}

export function formatDateOnly(year: number, month1to12: number, day: number): string {
  const clampedDay = clampDayToMonth(year, month1to12, day);
  return `${String(year).padStart(4, '0')}-${String(month1to12).padStart(2, '0')}-${String(clampedDay).padStart(2, '0')}`;
}

export function parseDateOnly(dateStr: string): { year: number; month: number; day: number } | null {
  if (!dateStr || typeof dateStr !== 'string') return null;
  const datePart = dateStr.trim().slice(0, 10);
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(datePart);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > getDaysInMonth(year, month)) {
    return null;
  }
  return { year, month, day };
}

export function isValidDateOnly(dateStr: string): boolean {
  return parseDateOnly(dateStr) !== null;
}

/**
 * Pure calendar day difference: (targetDate - baseDate) in whole days.
 * Positive means targetDate is in the future; negative means in the past.
 */
export function diffCalendarDays(targetDateStr: string, baseDateStr: string): number {
  const t = parseDateOnly(targetDateStr);
  const b = parseDateOnly(baseDateStr);
  if (!t || !b) return 0;
  const tUtc = Date.UTC(t.year, t.month - 1, t.day);
  const bUtc = Date.UTC(b.year, b.month - 1, b.day);
  return Math.round((tUtc - bUtc) / 86400000);
}

export function addDaysToDateOnly(dateStr: string, deltaDays: number): string {
  const parsed = parseDateOnly(dateStr);
  if (!parsed) return dateStr;
  const utc = new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day + deltaDays));
  return formatDateOnly(utc.getUTCFullYear(), utc.getUTCMonth() + 1, utc.getUTCDate());
}

export function addMonthsToMonthKey(monthKey: string, deltaMonths: number): string {
  const match = /^(\d{4})-(\d{2})$/.exec(monthKey);
  if (!match) return monthKey;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const target = new Date(Date.UTC(year, month + deltaMonths, 1));
  return `${target.getUTCFullYear()}-${String(target.getUTCMonth() + 1).padStart(2, '0')}`;
}

export function getMonthLabel(monthKey: string, shortMonth = false): string {
  const match = /^(\d{4})-(\d{2})$/.exec(monthKey);
  if (!match) return monthKey;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const d = new Date(Date.UTC(year, month - 1, 15));
  return d.toLocaleDateString('en-IN', {
    month: shortMonth ? 'short' : 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

/**
 * Calculates the last working day of a given month (month0to11: 0=Jan, 11=Dec).
 * Supports configurable working-day rules ('mon_sat' or 'mon_fri') and manual overrides.
 */
export function getLastWorkingDayOfMonth(
  year: number,
  month0to11: number,
  workingDaysRule: WorkingDaysRule = 'mon_sat',
  manualOverrideDate?: string
): {
  dateStr: string;
  dayName: string;
  dayNum: number;
  isManualOverride: boolean;
} {
  if (manualOverrideDate && parseDateOnly(manualOverrideDate)) {
    const parsed = parseDateOnly(manualOverrideDate)!;
    const utcDate = new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day));
    const dayName = utcDate.toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' });
    return {
      dateStr: manualOverrideDate,
      dayName,
      dayNum: parsed.day,
      isManualOverride: true,
    };
  }

  const month1to12 = month0to11 + 1;
  const lastDay = getDaysInMonth(year, month1to12);
  const utcDate = new Date(Date.UTC(year, month0to11, lastDay));

  while (true) {
    const dow = utcDate.getUTCDay(); // 0=Sun, 6=Sat
    const isOff = workingDaysRule === 'mon_fri' ? dow === 0 || dow === 6 : dow === 0;
    if (!isOff) break;
    utcDate.setUTCDate(utcDate.getUTCDate() - 1);
  }

  const finalDay = utcDate.getUTCDate();
  const dayName = utcDate.toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' });
  const dateStr = formatDateOnly(year, month1to12, finalDay);

  return { dateStr, dayName, dayNum: finalDay, isManualOverride: false };
}

/**
 * Normalizes any ISO timestamp or date-only string into a safe IST YYYY-MM-DD calendar date.
 */
export function normalizeToISTDateOnly(input: string): string {
  if (!input) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(input.trim())) {
    return input.trim();
  }
  const d = new Date(input);
  if (Number.isNaN(d.getTime())) {
    return '';
  }
  return getISTDateParts(d).dateStr;
}

export function formatFriendlyDate(dateOrIsoStr: string, referenceTodayStr: string = getTodayIST()): string {
  if (!dateOrIsoStr) return '';
  const normalized = normalizeToISTDateOnly(dateOrIsoStr);
  const parsed = parseDateOnly(normalized);
  const refParsed = parseDateOnly(referenceTodayStr);
  if (!parsed || !refParsed) return dateOrIsoStr;

  const diffDays = diffCalendarDays(normalized, referenceTodayStr);
  if (diffDays === 0) return 'Today';
  if (diffDays === -1) return 'Yesterday';
  if (diffDays === 1) return 'Tomorrow';

  const utc = new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day));
  return utc.toLocaleDateString('en-IN', {
    month: 'short',
    day: 'numeric',
    year: parsed.year !== refParsed.year ? 'numeric' : undefined,
    timeZone: 'UTC',
  });
}

export function formatDateLong(dateStr: string): string {
  const parsed = parseDateOnly(normalizeToISTDateOnly(dateStr));
  if (!parsed) return dateStr;
  const utc = new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day));
  return utc.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function getISOWeekKey(dateStr: string): string {
  const parsed = parseDateOnly(dateStr);
  if (!parsed) return dateStr;
  const d = new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export function compareDatesDesc(
  dateA: string,
  dateB: string,
  createdAtA: string = '',
  createdAtB: string = ''
): number {
  const a = normalizeToISTDateOnly(dateA);
  const b = normalizeToISTDateOnly(dateB);
  if (a !== b) return b.localeCompare(a);
  return createdAtB.localeCompare(createdAtA);
}
