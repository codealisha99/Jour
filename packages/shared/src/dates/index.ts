/**
 * Pure calendar & YYYY-MM-DD date utilities.
 * Calendar dates are always represented as user-local YYYY-MM-DD strings,
 * never derived from UTC timestamps.
 */

export const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export function isValidDateString(value: string): boolean {
  if (!DATE_REGEX.test(value)) return false;
  const [yStr, mStr, dStr] = value.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  const day = Number(dStr);
  if (month < 1 || month > 12 || day < 1) return false;
  return day <= getDaysInMonth(year, month);
}

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function getDaysInMonth(year: number, month: number): number {
  if (month < 1 || month > 12) {
    throw new RangeError(`Invalid month: ${month}`);
  }
  const days = [31, isLeapYear(year) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return days[month - 1]!;
}

/**
 * Returns 0 (Sunday) through 6 (Saturday) for the 1st of the given month (1-12).
 */
export function getFirstWeekdayOfMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
}

export function formatDateString(year: number, month: number, day: number): string {
  const y = String(year).padStart(4, '0');
  const m = String(month).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseDateString(dateStr: string): { year: number; month: number; day: number } {
  if (!isValidDateString(dateStr)) {
    throw new RangeError(`Invalid YYYY-MM-DD date string: ${dateStr}`);
  }
  const [y, m, d] = dateStr.split('-').map(Number);
  return { year: y!, month: m!, day: d! };
}

export function getTodayLocalDateString(now: Date = new Date()): string {
  return formatDateString(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

export function addDays(dateStr: string, deltaDays: number): string {
  const { year, month, day } = parseDateString(dateStr);
  const dt = new Date(Date.UTC(year, month - 1, day + deltaDays));
  return formatDateString(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

export interface CalendarGridCell {
  date: string | null; // YYYY-MM-DD for in-month days, null for leading/trailing padding
  dayOfMonth: number | null;
}

/**
 * Builds a 7-column (Sunday-Saturday) grid of cells for a given year and month (1-12).
 */
export function buildMonthGrid(year: number, month: number): CalendarGridCell[] {
  const firstWeekday = getFirstWeekdayOfMonth(year, month);
  const totalDays = getDaysInMonth(year, month);
  const cells: CalendarGridCell[] = [];

  for (let i = 0; i < firstWeekday; i++) {
    cells.push({ date: null, dayOfMonth: null });
  }

  for (let day = 1; day <= totalDays; day++) {
    cells.push({
      date: formatDateString(year, month, day),
      dayOfMonth: day,
    });
  }

  while (cells.length % 7 !== 0) {
    cells.push({ date: null, dayOfMonth: null });
  }

  return cells;
}
