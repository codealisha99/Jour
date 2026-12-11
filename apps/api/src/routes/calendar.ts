import { Hono } from 'hono';
import { formatDateString, getDaysInMonth } from '@jour/shared';
import type { AppEnv } from '../types.js';
import { requireAuth } from '../middleware/auth.js';
import { getCalendarSummariesInRange } from '../services/calendar.js';

export const calendarRoutes = new Hono<AppEnv>();

calendarRoutes.use('*', requireAuth);

function parseYear(raw: string): number | null {
  if (!/^\d{4}$/.test(raw)) return null;
  const year = Number(raw);
  if (year < 1900 || year > 2100) return null;
  return year;
}

function parseMonth(raw: string): number | null {
  if (!/^\d{1,2}$/.test(raw)) return null;
  const month = Number(raw);
  if (month < 1 || month > 12) return null;
  return month;
}

calendarRoutes.get('/:year/:month', async (c) => {
  const year = parseYear(c.req.param('year'));
  const month = parseMonth(c.req.param('month'));

  if (year === null || month === null) {
    return c.json(
      {
        error: {
          code: 'INVALID_DATE_RANGE',
          message: 'Year must be 1900-2100 and month must be 1-12.',
        },
      },
      400
    );
  }

  const user = c.get('user');
  const startDate = formatDateString(year, month, 1);
  const endDate = formatDateString(year, month, getDaysInMonth(year, month));
  const days = await getCalendarSummariesInRange(c.get('db'), user.id, startDate, endDate);

  return c.json({
    data: {
      year,
      month,
      days,
    },
  });
});

calendarRoutes.get('/:year', async (c) => {
  const year = parseYear(c.req.param('year'));

  if (year === null) {
    return c.json(
      {
        error: {
          code: 'INVALID_DATE_RANGE',
          message: 'Year must be 1900-2100.',
        },
      },
      400
    );
  }

  const user = c.get('user');
  const startDate = formatDateString(year, 1, 1);
  const endDate = formatDateString(year, 12, 31);
  const days = await getCalendarSummariesInRange(c.get('db'), user.id, startDate, endDate);

  return c.json({
    data: {
      year,
      days,
    },
  });
});
