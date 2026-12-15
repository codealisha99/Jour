import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { eq } from 'drizzle-orm';
import { media as mediaTable, user as userTable } from '@jour/database/pg';
import type { AppEnv } from '../types.js';
import { requireAuth } from '../middleware/auth.js';
import {
  decrementStorageUsage,
  deleteR2KeysSafely,
  releasePendingReservationsForUser,
} from '../services/media.js';

const updateAccountSchema = z.object({
  name: z.string().trim().min(1).max(100).optional(),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9_-]{3,30}$/, 'Username must be 3-30 lowercase alphanumeric characters, hyphens, or underscores')
    .nullable()
    .optional(),
  bio: z.string().trim().max(500).nullable().optional(),
  isPublicProfile: z.boolean().optional(),
});

export const accountRoutes = new Hono<AppEnv>();

accountRoutes.use('*', requireAuth);

accountRoutes.get('/', async (c) => {
  const currentUser = c.get('user');
  const db = c.get('db');
  const [record] = await db
    .select({
      id: userTable.id,
      name: userTable.name,
      email: userTable.email,
      emailVerified: userTable.emailVerified,
      image: userTable.image,
      username: userTable.username,
      bio: userTable.bio,
      isPublicProfile: userTable.isPublicProfile,
      createdAt: userTable.createdAt,
      updatedAt: userTable.updatedAt,
    })
    .from(userTable)
    .where(eq(userTable.id, currentUser.id))
    .limit(1);

  if (!record) {
    return c.json({ error: { code: 'NOT_FOUND', message: 'Account not found' } }, 404);
  }

  return c.json({ data: record });
});

accountRoutes.patch('/', zValidator('json', updateAccountSchema), async (c) => {
  const currentUser = c.get('user');
  const payload = c.req.valid('json');
  const db = c.get('db');

  const updates: Partial<typeof userTable.$inferInsert> = {
    updatedAt: new Date(),
  };

  if (payload.name !== undefined) updates.name = payload.name;
  if (payload.username !== undefined) updates.username = payload.username;
  if (payload.bio !== undefined) updates.bio = payload.bio;
  if (payload.isPublicProfile !== undefined) updates.isPublicProfile = payload.isPublicProfile;

  try {
    const [updated] = await db
      .update(userTable)
      .set(updates)
      .where(eq(userTable.id, currentUser.id))
      .returning({
        id: userTable.id,
        name: userTable.name,
        email: userTable.email,
        emailVerified: userTable.emailVerified,
        image: userTable.image,
        username: userTable.username,
        bio: userTable.bio,
        isPublicProfile: userTable.isPublicProfile,
        createdAt: userTable.createdAt,
        updatedAt: userTable.updatedAt,
      });

    return c.json({ data: updated });
  } catch (err) {
    const pgCode =
      (err as { code?: string; cause?: { code?: string } })?.code ??
      (err as { cause?: { code?: string } })?.cause?.code;
    const message = err instanceof Error ? err.message : 'Failed to update account';
    if (pgCode === '23505' || message.toUpperCase().includes('UNIQUE')) {
      return c.json(
        { error: { code: 'CONFLICT', message: 'That username is already taken' } },
        409
      );
    }
    throw err;
  }
});

accountRoutes.delete('/', async (c) => {
  const currentUser = c.get('user');
  const db = c.get('db');

  // 1. Release any pending upload reservations owned by this user
  await releasePendingReservationsForUser(db, c.env.MEDIA_BUCKET, currentUser.id);

  // 2. Delete all R2 media objects owned by this user
  const userMedia = await db
    .select({ objectKey: mediaTable.objectKey, fileSize: mediaTable.fileSize })
    .from(mediaTable)
    .where(eq(mediaTable.userId, currentUser.id));

  await deleteR2KeysSafely(
    c.env.MEDIA_BUCKET,
    userMedia.map((m) => m.objectKey)
  );

  // 3. Delete user row (cascades sessions, accounts, days, sections, notes, tags, shares)
  await db.delete(userTable).where(eq(userTable.id, currentUser.id));
  const totalDeletedBytes = userMedia.reduce((sum, m) => sum + Number(m.fileSize), 0);
  await decrementStorageUsage(db, totalDeletedBytes, userMedia.length);

  return c.json({ data: { deleted: true } });
});
