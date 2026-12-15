import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { isValidDateString } from '@jour/shared';
import type { AppEnv } from '../types.js';
import { requireAuth } from '../middleware/auth.js';
import {
  ALLOWED_MIME_TYPES,
  buildUploadAuthorizationUrl,
  cleanupExpiredReservations,
  createUploadToken,
  deleteOwnedMedia,
  deleteR2KeysSafely,
  getOwnedMedia,
  getStorageUsage,
  isAllowedExtensionForMime,
  MAX_MEDIA_FILE_SIZE,
  recordCompletedMedia,
  releaseUploadReservation,
  reserveUploadQuota,
  resolveStorageConfig,
  sanitizeFilename,
  updateMediaVisibility,
  UPLOAD_RESERVATION_TTL_MS,
  verifySectionOwnership,
  verifyUploadToken,
} from '../services/media.js';

const uploadUrlSchema = z.object({
  date: z.string().refine(isValidDateString, 'Invalid YYYY-MM-DD date'),
  sectionId: z.string().nullable().optional(),
  filename: z.string().min(1).max(255),
  mimeType: z.string().min(1).max(120),
  fileSize: z.number().int().positive().max(MAX_MEDIA_FILE_SIZE),
});

const completeSchema = z.object({
  token: z.string().min(1),
});

const releaseSchema = z.object({
  mediaId: z.string().min(1).optional(),
  token: z.string().min(1).optional(),
});

const patchMediaSchema = z.object({
  isPublic: z.boolean(),
});

export const mediaRoutes = new Hono<AppEnv>();

mediaRoutes.use('*', requireAuth);

mediaRoutes.get('/usage', async (c) => {
  const config = resolveStorageConfig(c.env);
  const usage = await getStorageUsage(c.get('db'), config);
  return c.json({ data: usage });
});

mediaRoutes.post('/cleanup-expired', async (c) => {
  const user = c.get('user');
  const cleaned = await cleanupExpiredReservations(c.get('db'), c.env.MEDIA_BUCKET, user.id);
  return c.json({ data: { cleaned } });
});

mediaRoutes.post('/upload-url', zValidator('json', uploadUrlSchema), async (c) => {
  const user = c.get('user');
  const db = c.get('db');
  const payload = c.req.valid('json');
  const mediaType = ALLOWED_MIME_TYPES[payload.mimeType];

  if (!mediaType) {
    return c.json(
      {
        error: {
          code: 'UNSUPPORTED_MEDIA_TYPE',
          message: `Unsupported file type: ${payload.mimeType}`,
        },
      },
      400
    );
  }

  if (!isAllowedExtensionForMime(payload.filename, payload.mimeType)) {
    return c.json(
      {
        error: {
          code: 'INVALID_FILE_EXTENSION',
          message: `File extension does not match MIME type ${payload.mimeType}`,
        },
      },
      400
    );
  }

  if (payload.sectionId) {
    const ownsSection = await verifySectionOwnership(
      db,
      user.id,
      payload.date,
      payload.sectionId
    );
    if (!ownsSection) {
      return c.json(
        {
          error: {
            code: 'SECTION_NOT_FOUND',
            message: 'Target section not found for this user and date',
          },
        },
        404
      );
    }
  }

  const config = resolveStorageConfig(c.env);
  const mediaId = crypto.randomUUID();
  const safeName = sanitizeFilename(payload.filename);
  const objectKey = `users/${user.id}/${payload.date}/${mediaId}-${safeName}`;
  const exp = Date.now() + UPLOAD_RESERVATION_TTL_MS;

  const tokenPayload = {
    mediaId,
    userId: user.id,
    date: payload.date,
    sectionId: payload.sectionId ?? null,
    objectKey,
    originalFilename: payload.filename,
    mimeType: payload.mimeType,
    fileSize: payload.fileSize,
    mediaType,
    exp,
  };

  let reserved = await reserveUploadQuota(db, tokenPayload, config.limitBytes);
  if (!reserved) {
    // Reclaim any expired reservations before rejecting
    await cleanupExpiredReservations(db, c.env.MEDIA_BUCKET);
    reserved = await reserveUploadQuota(db, tokenPayload, config.limitBytes);
  }

  if (!reserved) {
    return c.json(
      {
        error: {
          code: 'STORAGE_QUOTA_EXCEEDED',
          message: 'Storage budget exceeded for this environment.',
        },
      },
      413
    );
  }

  const token = await createUploadToken(tokenPayload, c.env.BETTER_AUTH_SECRET);
  const authUrl = await buildUploadAuthorizationUrl(c.env, tokenPayload, token, config.bucketName);

  return c.json({
    data: {
      mediaId,
      objectKey,
      token,
      uploadUrl: authUrl.uploadUrl,
      uploadMode: authUrl.uploadMode,
      headers: authUrl.headers,
      expiresAt: new Date(exp).toISOString(),
    },
  });
});

mediaRoutes.put('/upload/:token', async (c) => {
  const user = c.get('user');
  const token = c.req.param('token');
  const verified = await verifyUploadToken(token, c.env.BETTER_AUTH_SECRET);

  if (!verified || verified.userId !== user.id) {
    return c.json(
      { error: { code: 'INVALID_UPLOAD_TOKEN', message: 'Upload token is invalid or expired' } },
      403
    );
  }

  const rawBody = c.req.raw.body;
  if (!rawBody) {
    await releaseUploadReservation(c.get('db'), c.env.MEDIA_BUCKET, user.id, verified.mediaId);
    return c.json(
      { error: { code: 'INVALID_FILE_SIZE', message: 'Empty upload body' } },
      400
    );
  }

  const contentLengthHeader = c.req.header('Content-Length');
  if (contentLengthHeader !== undefined) {
    const declaredLength = Number(contentLengthHeader);
    if (!Number.isFinite(declaredLength) || declaredLength <= 0 || declaredLength > MAX_MEDIA_FILE_SIZE) {
      await releaseUploadReservation(c.get('db'), c.env.MEDIA_BUCKET, user.id, verified.mediaId);
      return c.json(
        { error: { code: 'INVALID_FILE_SIZE', message: 'Uploaded file size is out of bounds' } },
        400
      );
    }
  }

  let receivedBytes = 0;
  const sizeGuardedStream = rawBody.pipeThrough(
    new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, controller) {
        receivedBytes += chunk.byteLength;
        if (receivedBytes > MAX_MEDIA_FILE_SIZE) {
          controller.error(new Error('FILE_TOO_LARGE'));
          return;
        }
        controller.enqueue(chunk);
      },
      flush(controller) {
        if (receivedBytes === 0) {
          controller.error(new Error('EMPTY_FILE'));
        }
      },
    })
  );

  try {
    await c.env.MEDIA_BUCKET.put(verified.objectKey, sizeGuardedStream, {
      httpMetadata: {
        contentType: verified.mimeType,
      },
    });
  } catch (err) {
    await releaseUploadReservation(c.get('db'), c.env.MEDIA_BUCKET, user.id, verified.mediaId);
    const msg = err instanceof Error ? err.message : '';
    if (msg.includes('FILE_TOO_LARGE') || msg.includes('EMPTY_FILE')) {
      return c.json(
        { error: { code: 'INVALID_FILE_SIZE', message: 'Uploaded file size is out of bounds' } },
        400
      );
    }
    throw err;
  }

  return c.json({ data: { uploaded: true, objectKey: verified.objectKey } });
});

mediaRoutes.post('/release', zValidator('json', releaseSchema), async (c) => {
  const user = c.get('user');
  const { mediaId, token } = c.req.valid('json');
  let targetMediaId = mediaId;

  if (!targetMediaId && token) {
    const verified = await verifyUploadToken(token, c.env.BETTER_AUTH_SECRET);
    if (!verified || verified.userId !== user.id) {
      return c.json(
        { error: { code: 'INVALID_UPLOAD_TOKEN', message: 'Upload token is invalid or expired' } },
        403
      );
    }
    targetMediaId = verified.mediaId;
  }

  if (!targetMediaId) {
    return c.json(
      { error: { code: 'VALIDATION_ERROR', message: 'mediaId or token is required' } },
      400
    );
  }

  const released = await releaseUploadReservation(
    c.get('db'),
    c.env.MEDIA_BUCKET,
    user.id,
    targetMediaId
  );
  return c.json({ data: { released } });
});

mediaRoutes.post('/complete', zValidator('json', completeSchema), async (c) => {
  const user = c.get('user');
  const { token } = c.req.valid('json');
  const verified = await verifyUploadToken(token, c.env.BETTER_AUTH_SECRET);

  if (!verified || verified.userId !== user.id) {
    return c.json(
      { error: { code: 'INVALID_UPLOAD_TOKEN', message: 'Upload token is invalid or expired' } },
      403
    );
  }

  const head = await c.env.MEDIA_BUCKET.head(verified.objectKey);
  if (!head) {
    return c.json(
      { error: { code: 'OBJECT_NOT_FOUND', message: 'Uploaded file was not found in storage' } },
      404
    );
  }

  if (head.size <= 0 || head.size > MAX_MEDIA_FILE_SIZE) {
    await deleteR2KeysSafely(c.env.MEDIA_BUCKET, [verified.objectKey]);
    await releaseUploadReservation(c.get('db'), c.env.MEDIA_BUCKET, user.id, verified.mediaId);
    return c.json(
      { error: { code: 'INVALID_FILE_SIZE', message: 'Uploaded file size is out of bounds' } },
      400
    );
  }

  const config = resolveStorageConfig(c.env);
  const result = await recordCompletedMedia(
    c.get('db'),
    {
      ...verified,
      fileSize: head.size,
    },
    config.limitBytes
  );

  if (!result.ok) {
    if (result.code === 'STORAGE_QUOTA_EXCEEDED') {
      await deleteR2KeysSafely(c.env.MEDIA_BUCKET, [verified.objectKey]);
      await releaseUploadReservation(c.get('db'), c.env.MEDIA_BUCKET, user.id, verified.mediaId);
      return c.json(
        { error: { code: 'STORAGE_QUOTA_EXCEEDED', message: 'Storage budget exceeded for this environment.' } },
        413
      );
    }
    return c.json(
      { error: { code: 'RESERVATION_EXPIRED', message: 'Upload reservation is missing or expired' } },
      409
    );
  }

  return c.json({ data: result.media }, 201);
});

mediaRoutes.get('/:id', async (c) => {
  const user = c.get('user');
  const mediaId = c.req.param('id');
  const record = await getOwnedMedia(c.get('db'), user.id, mediaId);

  if (!record) {
    return c.json({ error: { code: 'NOT_FOUND', message: 'Media not found' } }, 404);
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
      'Cache-Control': 'private, max-age=3600',
      'X-Content-Type-Options': 'nosniff',
    },
  });
});

mediaRoutes.patch('/:id', zValidator('json', patchMediaSchema), async (c) => {
  const user = c.get('user');
  const mediaId = c.req.param('id');
  const { isPublic } = c.req.valid('json');
  const updated = await updateMediaVisibility(c.get('db'), user.id, mediaId, isPublic);
  if (!updated) {
    return c.json({ error: { code: 'NOT_FOUND', message: 'Media not found' } }, 404);
  }
  return c.json({ data: { id: updated.id, isPublic: Boolean(updated.isPublic) } });
});

mediaRoutes.delete('/:id', async (c) => {
  const user = c.get('user');
  const mediaId = c.req.param('id');
  const deleted = await deleteOwnedMedia(c.get('db'), c.env.MEDIA_BUCKET, user.id, mediaId);
  if (!deleted) {
    return c.json({ error: { code: 'NOT_FOUND', message: 'Media not found' } }, 404);
  }
  return c.json({ data: { deleted: true } });
});
