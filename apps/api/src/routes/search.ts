import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { isValidDateString, type SectionType } from '@jour/shared';
import type { AppEnv } from '../types.js';
import { requireAuth } from '../middleware/auth.js';
import {
  attachTagToDay,
  createOrGetTag,
  deleteUserTag,
  detachTagFromDay,
  listUserTags,
  searchJournal,
} from '../services/search.js';

const createTagSchema = z.object({
  name: z.string().trim().min(1).max(40),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
});

const attachDayTagSchema = z.object({
  tagId: z.string().optional(),
  name: z.string().trim().min(1).max(40).optional(),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
});

export const tagsRoutes = new Hono<AppEnv>();
tagsRoutes.use('*', requireAuth);

tagsRoutes.get('/', async (c) => {
  const user = c.get('user');
  const list = await listUserTags(c.env.DB, user.id);
  return c.json({ data: list });
});

tagsRoutes.post('/', zValidator('json', createTagSchema), async (c) => {
  const user = c.get('user');
  const { name, color } = c.req.valid('json');
  const tag = await createOrGetTag(c.env.DB, user.id, name, color);
  return c.json({ data: tag }, 201);
});

tagsRoutes.delete('/:id', async (c) => {
  const user = c.get('user');
  const deleted = await deleteUserTag(c.env.DB, user.id, c.req.param('id'));
  if (!deleted) {
    return c.json({ error: { code: 'NOT_FOUND', message: 'Tag not found' } }, 404);
  }
  return c.json({ data: { deleted: true } });
});

export const dayTagsRoutes = new Hono<AppEnv>();
dayTagsRoutes.use('*', requireAuth);

dayTagsRoutes.post('/:date/tags', zValidator('json', attachDayTagSchema), async (c) => {
  const date = c.req.param('date');
  if (!isValidDateString(date)) {
    return c.json({ error: { code: 'INVALID_DATE', message: 'Invalid YYYY-MM-DD date' } }, 400);
  }
  const user = c.get('user');
  const payload = c.req.valid('json');
  const tag = await attachTagToDay(c.env.DB, user.id, date, payload);
  if (!tag) {
    return c.json({ error: { code: 'NOT_FOUND', message: 'Tag not found' } }, 404);
  }
  return c.json({ data: tag }, 201);
});

dayTagsRoutes.delete('/:date/tags/:tagId', async (c) => {
  const date = c.req.param('date');
  if (!isValidDateString(date)) {
    return c.json({ error: { code: 'INVALID_DATE', message: 'Invalid YYYY-MM-DD date' } }, 400);
  }
  const user = c.get('user');
  await detachTagFromDay(c.env.DB, user.id, date, c.req.param('tagId'));
  return c.json({ data: { deleted: true } });
});

export const searchRoutes = new Hono<AppEnv>();
searchRoutes.use('*', requireAuth);

searchRoutes.get('/', async (c) => {
  const user = c.get('user');
  const q = c.req.query('q');
  const yearRaw = c.req.query('year');
  const monthRaw = c.req.query('month');
  const categoryRaw = c.req.query('category') as SectionType | undefined;
  const tag = c.req.query('tag');
  const limitRaw = c.req.query('limit');
  const offsetRaw = c.req.query('offset');

  const result = await searchJournal(c.env.DB, user.id, {
    q,
    year: yearRaw ? Number(yearRaw) : undefined,
    month: monthRaw ? Number(monthRaw) : undefined,
    category: categoryRaw,
    tag,
    limit: limitRaw ? Math.min(Number(limitRaw), 100) : 30,
    offset: offsetRaw ? Number(offsetRaw) : 0,
  });

  return c.json({ data: result });
});
