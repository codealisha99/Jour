import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import type { AppEnv } from '../types.js';
import { requireAuth } from '../middleware/auth.js';
import { createNote, deleteSection, updateSection } from '../services/journal.js';

const updateSectionSchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
  sortOrder: z.number().int().min(0).optional(),
  isPublic: z.boolean().optional(),
});

const createNoteSchema = z.object({
  content: z.string().max(50000).default(''),
  contentFormat: z.enum(['markdown', 'html', 'json']).default('markdown'),
});

export const sectionsRoutes = new Hono<AppEnv>();

sectionsRoutes.use('*', requireAuth);

sectionsRoutes.patch('/:id', zValidator('json', updateSectionSchema), async (c) => {
  const user = c.get('user');
  const sectionId = c.req.param('id');
  const payload = c.req.valid('json');
  const updated = await updateSection(c.get('db'), user.id, sectionId, payload);
  if (!updated) {
    return c.json({ error: { code: 'NOT_FOUND', message: 'Section not found' } }, 404);
  }
  return c.json({ data: updated });
});

sectionsRoutes.delete('/:id', async (c) => {
  const user = c.get('user');
  const sectionId = c.req.param('id');
  const deleted = await deleteSection(c.get('db'), user.id, sectionId);
  if (!deleted) {
    return c.json({ error: { code: 'NOT_FOUND', message: 'Section not found' } }, 404);
  }
  return c.json({ data: { deleted: true } });
});

sectionsRoutes.post('/:id/notes', zValidator('json', createNoteSchema), async (c) => {
  const user = c.get('user');
  const sectionId = c.req.param('id');
  const payload = c.req.valid('json');
  const note = await createNote(c.get('db'), user.id, sectionId, payload);
  if (!note) {
    return c.json({ error: { code: 'NOT_FOUND', message: 'Section not found' } }, 404);
  }
  return c.json({ data: note }, 201);
});
