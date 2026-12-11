import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { isValidDateString } from '@jour/shared';
import type { AppEnv } from '../types.js';
import { requireAuth } from '../middleware/auth.js';
import {
  createShare,
  deleteShare,
  listUserShares,
  resolvePublicMediaByToken,
  resolvePublicMediaByUsername,
  resolvePublicProfileByUsername,
  resolvePublicShareByToken,
  updateShare,
} from '../services/sharing.js';
import { sanitizeFilename } from '../services/media.js';

const createShareSchema = z.object({
  shareType: z.enum(['day', 'month', 'profile']),
  date: z.string().refine(isValidDateString, 'Invalid YYYY-MM-DD date').optional(),
  yearMonth: z.string().regex(/^\d{4}-\d{2}$/, 'Invalid YYYY-MM').optional(),
  expiresAt: z.string().datetime().nullable().optional(),
});

const updateShareSchema = z.object({
  isActive: z.boolean(),
});

export const sharesRoutes = new Hono<AppEnv>();
sharesRoutes.use('*', requireAuth);

sharesRoutes.get('/', async (c) => {
  const user = c.get('user');
  const list = await listUserShares(c.get('db'), user.id);
  return c.json({ data: list });
});

sharesRoutes.post('/', zValidator('json', createShareSchema), async (c) => {
  const user = c.get('user');
  const payload = c.req.valid('json');
  if (payload.shareType === 'day' && !payload.date) {
    return c.json({ error: { code: 'VALIDATION_ERROR', message: 'date is required for day share' } }, 400);
  }
  if (payload.shareType === 'month' && !payload.yearMonth) {
    return c.json({ error: { code: 'VALIDATION_ERROR', message: 'yearMonth is required for month share' } }, 400);
  }
  const created = await createShare(c.get('db'), user.id, payload);
  return c.json({ data: created }, 201);
});

sharesRoutes.patch('/:id', zValidator('json', updateShareSchema), async (c) => {
  const user = c.get('user');
  const { isActive } = c.req.valid('json');
  const updated = await updateShare(c.get('db'), user.id, c.req.param('id'), isActive);
  if (!updated) {
    return c.json({ error: { code: 'NOT_FOUND', message: 'Share not found' } }, 404);
  }
  return c.json({ data: updated });
});

sharesRoutes.delete('/:id', async (c) => {
  const user = c.get('user');
  const deleted = await deleteShare(c.get('db'), user.id, c.req.param('id'));
  if (!deleted) {
    return c.json({ error: { code: 'NOT_FOUND', message: 'Share not found' } }, 404);
  }
  return c.json({ data: { deleted: true } });
});

export const publicRoutes = new Hono<AppEnv>();

publicRoutes.get('/u/:username', async (c) => {
  const data = await resolvePublicProfileByUsername(c.get('db'), c.req.param('username'));
  if (!data) {
    return c.json({ error: { code: 'NOT_FOUND', message: 'Public profile not found' } }, 404);
  }
  return c.json({ data });
});

publicRoutes.get('/u/:username/media/:mediaId', async (c) => {
  const record = await resolvePublicMediaByUsername(
    c.get('db'),
    c.req.param('username'),
    c.req.param('mediaId')
  );
  if (!record) {
    return c.json({ error: { code: 'NOT_FOUND', message: 'Shared media not found' } }, 404);
  }

  const object = await c.env.MEDIA_BUCKET.get(record.objectKey);
  if (!object) {
    return c.json({ error: { code: 'NOT_FOUND', message: 'Media object missing' } }, 404);
  }

  return new Response(object.body, {
    status: 200,
    headers: {
      'Content-Type': record.mimeType,
      'Content-Disposition': `inline; filename="${sanitizeFilename(record.originalFilename)}"`,
      'Cache-Control': 'public, max-age=300',
      'X-Content-Type-Options': 'nosniff',
    },
  });
});

publicRoutes.get('/:token', async (c) => {
  const data = await resolvePublicShareByToken(c.get('db'), c.req.param('token'));
  if (!data) {
    return c.json({ error: { code: 'NOT_FOUND', message: 'Shared archive not found or revoked' } }, 404);
  }
  return c.json({ data });
});

publicRoutes.get('/:token/media/:mediaId', async (c) => {
  const record = await resolvePublicMediaByToken(
    c.get('db'),
    c.req.param('token'),
    c.req.param('mediaId')
  );
  if (!record) {
    return c.json({ error: { code: 'NOT_FOUND', message: 'Shared media not found' } }, 404);
  }

  const object = await c.env.MEDIA_BUCKET.get(record.objectKey);
  if (!object) {
    return c.json({ error: { code: 'NOT_FOUND', message: 'Media object missing' } }, 404);
  }

  return new Response(object.body, {
    status: 200,
    headers: {
      'Content-Type': record.mimeType,
      'Content-Disposition': `inline; filename="${sanitizeFilename(record.originalFilename)}"`,
      'Cache-Control': 'public, max-age=300',
      'X-Content-Type-Options': 'nosniff',
    },
  });
});
