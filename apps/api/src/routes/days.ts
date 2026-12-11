import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { isValidDateString } from '@jour/shared';
import type { AppEnv } from '../types.js';
import { requireAuth } from '../middleware/auth.js';
import {
  createSection,
  deleteDay,
  ensureDay,
  getDayDetail,
  updateDay,
} from '../services/journal.js';

const createDaySchema = z.object({
  date: z.string().refine(isValidDateString, 'Invalid YYYY-MM-DD date'),
  title: z.string().max(200).optional(),
  summary: z.string().max(2000).optional(),
  initializeDefaults: z.boolean().optional(),
});

const updateDaySchema = z.object({
  title: z.string().max(200).optional(),
  summary: z.string().max(2000).optional(),
});

const createSectionSchema = z.object({
  sectionType: z.enum(['learning', 'work', 'memories', 'media', 'journal', 'custom']).default('custom'),
  title: z.string().trim().min(1).max(120),
  sortOrder: z.number().int().min(0).optional(),
});

export const daysRoutes = new Hono<AppEnv>();

daysRoutes.use('*', requireAuth);

daysRoutes.get('/:date', async (c) => {
  const date = c.req.param('date');
  if (!isValidDateString(date)) {
    return c.json({ error: { code: 'INVALID_DATE', message: 'Invalid YYYY-MM-DD date' } }, 400);
  }
  const user = c.get('user');
  const day = await getDayDetail(c.get('db'), user.id, date);
  return c.json({ data: day });
});

daysRoutes.post('/', zValidator('json', createDaySchema), async (c) => {
  const user = c.get('user');
  const payload = c.req.valid('json');
  const day = await ensureDay(c.get('db'), user.id, payload.date, {
    title: payload.title,
    summary: payload.summary,
    initializeDefaults: payload.initializeDefaults,
  });
  return c.json({ data: day }, 201);
});

daysRoutes.patch('/:date', zValidator('json', updateDaySchema), async (c) => {
  const date = c.req.param('date');
  if (!isValidDateString(date)) {
    return c.json({ error: { code: 'INVALID_DATE', message: 'Invalid YYYY-MM-DD date' } }, 400);
  }
  const user = c.get('user');
  const payload = c.req.valid('json');
  const day = await updateDay(c.get('db'), user.id, date, payload);
  return c.json({ data: day });
});

daysRoutes.delete('/:date', async (c) => {
  const date = c.req.param('date');
  if (!isValidDateString(date)) {
    return c.json({ error: { code: 'INVALID_DATE', message: 'Invalid YYYY-MM-DD date' } }, 400);
  }
  const user = c.get('user');
  const deleted = await deleteDay(c.get('db'), c.env.MEDIA_BUCKET, user.id, date);
  if (!deleted) {
    return c.json({ error: { code: 'NOT_FOUND', message: 'Day entry not found' } }, 404);
  }
  return c.json({ data: { deleted: true } });
});

daysRoutes.post('/:date/sections', zValidator('json', createSectionSchema), async (c) => {
  const date = c.req.param('date');
  if (!isValidDateString(date)) {
    return c.json({ error: { code: 'INVALID_DATE', message: 'Invalid YYYY-MM-DD date' } }, 400);
  }
  const user = c.get('user');
  const payload = c.req.valid('json');
  const section = await createSection(c.get('db'), user.id, date, payload);
  return c.json({ data: section }, 201);
});
