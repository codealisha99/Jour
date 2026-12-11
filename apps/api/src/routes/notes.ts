import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import type { AppEnv } from '../types.js';
import { requireAuth } from '../middleware/auth.js';
import { deleteNote, updateNote } from '../services/journal.js';

const updateNoteSchema = z.object({
  content: z.string().max(50000).optional(),
  contentFormat: z.enum(['markdown', 'html', 'json']).optional(),
  sortOrder: z.number().int().min(0).optional(),
});

export const notesRoutes = new Hono<AppEnv>();

notesRoutes.use('*', requireAuth);

notesRoutes.patch('/:id', zValidator('json', updateNoteSchema), async (c) => {
  const user = c.get('user');
  const noteId = c.req.param('id');
  const payload = c.req.valid('json');
  const updated = await updateNote(c.get('db'), user.id, noteId, payload);
  if (!updated) {
    return c.json({ error: { code: 'NOT_FOUND', message: 'Note not found' } }, 404);
  }
  return c.json({ data: updated });
});

notesRoutes.delete('/:id', async (c) => {
  const user = c.get('user');
  const noteId = c.req.param('id');
  const deleted = await deleteNote(c.get('db'), user.id, noteId);
  if (!deleted) {
    return c.json({ error: { code: 'NOT_FOUND', message: 'Note not found' } }, 404);
  }
  return c.json({ data: { deleted: true } });
});
