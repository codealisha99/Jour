import { describe, expect, it } from 'vitest';
import {
  addDays,
  buildMonthGrid,
  formatDateString,
  getDaysInMonth,
  getFirstWeekdayOfMonth,
  isLeapYear,
  isValidDateString,
} from '../packages/shared/src/dates/index.js';

describe('Calendar & Date Utilities', () => {
  it('handles leap years accurately', () => {
    expect(isLeapYear(2024)).toBe(true);
    expect(isLeapYear(2026)).toBe(false);
    expect(isLeapYear(2000)).toBe(true);
    expect(isLeapYear(1900)).toBe(false);
    expect(getDaysInMonth(2024, 2)).toBe(29);
    expect(getDaysInMonth(2026, 2)).toBe(28);
  });

  it('validates YYYY-MM-DD strings including month boundaries', () => {
    expect(isValidDateString('2026-12-11')).toBe(true);
    expect(isValidDateString('2024-02-29')).toBe(true);
    expect(isValidDateString('2026-02-29')).toBe(false);
    expect(isValidDateString('2026-04-31')).toBe(false);
    expect(isValidDateString('2026-13-01')).toBe(false);
  });

  it('computes weekday alignment and day arithmetic', () => {
    // December 1, 2026 is a Tuesday (2)
    expect(getFirstWeekdayOfMonth(2026, 12)).toBe(2);
    expect(formatDateString(2026, 12, 1)).toBe('2026-12-01');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2024-02-28', 1)).toBe('2024-02-29');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('builds 7-column month grids for leap and non-leap years', () => {
    const dec2026 = buildMonthGrid(2026, 12);
    expect(dec2026.length % 7).toBe(0);
    // Dec 1, 2026 is Tuesday -> 2 leading empty cells
    expect(dec2026[0]?.date).toBeNull();
    expect(dec2026[1]?.date).toBeNull();
    expect(dec2026[2]).toEqual({ date: '2026-12-01', dayOfMonth: 1 });

    const feb2024 = buildMonthGrid(2024, 2).filter((c) => c.date !== null);
    expect(feb2024).toHaveLength(29);

    const feb2026 = buildMonthGrid(2026, 2).filter((c) => c.date !== null);
    expect(feb2026).toHaveLength(28);
  });
});
