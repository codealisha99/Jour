import { and, eq, lt, sql } from 'drizzle-orm';
import {
  days,
  media,
  sections,
  storageUsage,
  uploadReservations,
  type PgDatabase,
} from '@jour/database/pg';
import type { DayMediaDto, MediaType, StorageUsageDto } from '@jour/shared';
import { ensureDay } from './journal.js';
import { createR2PresignedPutUrl } from './r2-presign.js';
import type { AppBindings } from '../types.js';

export const MAX_MEDIA_FILE_SIZE = 50 * 1024 * 1024; // 50 MB
export const COMBINED_FREE_TIER_CAP_BYTES = 9_000_000_000; // 9 GB decimal (< 10 GB free tier)
export const PRODUCTION_DEFAULT_BUDGET_BYTES = 8_000_000_000; // 8 GB decimal
export const STAGING_DEFAULT_BUDGET_BYTES = 1_000_000_000; // 1 GB decimal
export const UPLOAD_RESERVATION_TTL_MS = 10 * 60 * 1000; // 10 minutes

export const ALLOWED_MIME_TYPES: Record<string, MediaType> = {
  'image/jpeg': 'image',
  'image/png': 'image',
  'image/webp': 'image',
  'video/mp4': 'video',
  'video/webm': 'video',
  'audio/mpeg': 'audio',
  'audio/mp4': 'audio',
  'audio/webm': 'audio',
  'audio/wav': 'audio',
  'application/pdf': 'document',
  'text/plain': 'document',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'document',
};

export const ALLOWED_EXTENSIONS_BY_MIME: Record<string, string[]> = {
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
  'image/webp': ['.webp'],
  'video/mp4': ['.mp4'],
  'video/webm': ['.webm'],
  'audio/mpeg': ['.mp3'],
  'audio/mp4': ['.m4a', '.mp4'],
  'audio/webm': ['.webm'],
  'audio/wav': ['.wav'],
  'application/pdf': ['.pdf'],
  'text/plain': ['.txt'],
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
};

export function isAllowedExtensionForMime(filename: string, mimeType: string): boolean {
  const allowed = ALLOWED_EXTENSIONS_BY_MIME[mimeType];
  if (!allowed) return false;
  const lower = filename.trim().toLowerCase();
  return allowed.some((ext) => lower.endsWith(ext));
}

export interface ResolvedStorageConfig {
  environment: string;
  limitBytes: number;
  bucketName: string;
}

export function resolveStorageConfig(
  env: Pick<AppBindings, 'ENVIRONMENT' | 'STORAGE_BUDGET_BYTES' | 'R2_BUCKET_NAME'>
): ResolvedStorageConfig {
  const rawEnv = (env.ENVIRONMENT ?? 'production').trim().toLowerCase();
  const environment =
    rawEnv === 'staging' ? 'staging' : rawEnv === 'development' ? 'development' : 'production';
  const defaultLimit =
    environment === 'staging' ? STAGING_DEFAULT_BUDGET_BYTES : PRODUCTION_DEFAULT_BUDGET_BYTES;

  let limitBytes = defaultLimit;
  if (env.STORAGE_BUDGET_BYTES !== undefined && env.STORAGE_BUDGET_BYTES.trim() !== '') {
    const parsed = Number(env.STORAGE_BUDGET_BYTES);
    if (
      !Number.isSafeInteger(parsed) ||
      parsed <= 0 ||
      parsed > COMBINED_FREE_TIER_CAP_BYTES
    ) {
      throw new Error(
        `Invalid STORAGE_BUDGET_BYTES configuration: must be between 1 and ${COMBINED_FREE_TIER_CAP_BYTES}`
      );
    }
    limitBytes = parsed;
  }

  const bucketName =
    env.R2_BUCKET_NAME?.trim() ||
    (environment === 'staging' ? 'jour-media-staging' : 'jour-media');

  return { environment, limitBytes, bucketName };
}

export interface UploadTokenPayload {
  mediaId: string;
  userId: string;
  date: string;
  sectionId: string | null;
  objectKey: string;
  originalFilename: string;
  mimeType: string;
  fileSize: number;
  mediaType: MediaType;
  exp: number;
}

export function sanitizeFilename(name: string): string {
  const base = name.split(/[/\\]/).pop() ?? 'file';
  const cleaned = base.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 100);
  return cleaned || 'file';
}

function toBase64Url(bytes: Uint8Array): string {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(str: string): Uint8Array {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  const bin = atob(padded);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function getHmacKey(secret: string, usage: 'sign' | 'verify'): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    [usage]
  );
}

export async function createUploadToken(
  payload: UploadTokenPayload,
  secret: string
): Promise<string> {
  const encoded = toBase64Url(new TextEncoder().encode(JSON.stringify(payload)));
  const key = await getHmacKey(secret, 'sign');
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(encoded));
  return `${encoded}.${toBase64Url(new Uint8Array(sig))}`;
}

export async function verifyUploadToken(
  token: string,
  secret: string
): Promise<UploadTokenPayload | null> {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts as [string, string];

  try {
    const key = await getHmacKey(secret, 'verify');
    const sigBytes = fromBase64Url(sig);
    const validSig = await crypto.subtle.verify(
      'HMAC',
      key,
      sigBytes,
      new TextEncoder().encode(encoded)
    );
    if (!validSig) return null;

    const json = new TextDecoder().decode(fromBase64Url(encoded));
    const payload = JSON.parse(json) as UploadTokenPayload;
    if (!payload.exp || Date.now() > payload.exp) return null;
    return payload;
  } catch {
    return null;
  }
}

export async function verifySectionOwnership(
  db: PgDatabase,
  userId: string,
  date: string,
  sectionId: string
): Promise<boolean> {
  const [row] = await db
    .select({ id: sections.id })
    .from(sections)
    .innerJoin(days, eq(sections.dayId, days.id))
    .where(and(eq(sections.id, sectionId), eq(days.userId, userId), eq(days.date, date)))
    .limit(1);
  return Boolean(row);
}

export async function ensureStorageUsageRow(db: PgDatabase): Promise<void> {
  const now = new Date();
  await db
    .insert(storageUsage)
    .values({
      id: 'global',
      usedBytes: 0,
      reservedBytes: 0,
      fileCount: 0,
      updatedAt: now,
    })
    .onConflictDoNothing();
}

export async function getStorageUsage(
  db: PgDatabase,
  config: ResolvedStorageConfig
): Promise<StorageUsageDto> {
  await ensureStorageUsageRow(db);
  const [row] = await db
    .select()
    .from(storageUsage)
    .where(eq(storageUsage.id, 'global'))
    .limit(1);

  const usedBytes = Number(row?.usedBytes ?? 0);
  const reservedBytes = Number(row?.reservedBytes ?? 0);
  const fileCount = Number(row?.fileCount ?? 0);
  const availableBytes = Math.max(0, config.limitBytes - usedBytes - reservedBytes);
  const percentUsed =
    config.limitBytes > 0
      ? Number((((usedBytes + reservedBytes) / config.limitBytes) * 100).toFixed(2))
      : 0;

  return {
    environment: config.environment,
    limitBytes: config.limitBytes,
    usedBytes,
    reservedBytes,
    availableBytes,
    percentUsed,
    fileCount,
  };
}

export async function reserveUploadQuota(
  db: PgDatabase,
  payload: UploadTokenPayload,
  limitBytes: number
): Promise<boolean> {
  await ensureStorageUsageRow(db);
  const nowIso = new Date().toISOString();
  const expiresAtIso = new Date(payload.exp).toISOString();

  const result = await db.execute(sql`
    WITH updated_usage AS (
      UPDATE ${storageUsage}
      SET reserved_bytes = reserved_bytes + ${payload.fileSize}::bigint,
          updated_at = ${nowIso}::timestamptz
      WHERE id = 'global'
        AND used_bytes + reserved_bytes + ${payload.fileSize}::bigint <= ${limitBytes}::bigint
      RETURNING id
    )
    INSERT INTO ${uploadReservations} (
      id, user_id, date, section_id, object_key, original_filename, mime_type,
      reserved_bytes, media_type, status, expires_at, created_at
    )
    SELECT
      ${payload.mediaId},
      ${payload.userId},
      ${payload.date}::date,
      ${payload.sectionId},
      ${payload.objectKey},
      ${payload.originalFilename},
      ${payload.mimeType},
      ${payload.fileSize}::bigint,
      ${payload.mediaType},
      'pending',
      ${expiresAtIso}::timestamptz,
      ${nowIso}::timestamptz
    FROM updated_usage
    RETURNING id
  `);

  const rows = (result as { rows?: Array<{ id: string }> }).rows ?? [];
  return rows.length > 0;
}

export async function buildUploadAuthorizationUrl(
  env: AppBindings,
  payload: UploadTokenPayload,
  token: string,
  bucketName: string
): Promise<{
  uploadUrl: string;
  uploadMode: 'direct-r2' | 'worker-stream';
  headers: Record<string, string>;
}> {
  if (env.R2_ACCOUNT_ID && env.R2_ACCESS_KEY_ID && env.R2_SECRET_ACCESS_KEY) {
    const uploadUrl = await createR2PresignedPutUrl(
      {
        accountId: env.R2_ACCOUNT_ID,
        accessKeyId: env.R2_ACCESS_KEY_ID,
        secretAccessKey: env.R2_SECRET_ACCESS_KEY,
        bucketName,
      },
      {
        objectKey: payload.objectKey,
        contentType: payload.mimeType,
        expiresInSeconds: Math.max(60, Math.floor((payload.exp - Date.now()) / 1000)),
      }
    );
    return {
      uploadUrl,
      uploadMode: 'direct-r2',
      headers: {
        'Content-Type': payload.mimeType,
      },
    };
  }

  return {
    uploadUrl: `/api/media/upload/${token}`,
    uploadMode: 'worker-stream',
    headers: {
      'Content-Type': payload.mimeType,
    },
  };
}

export type CompleteMediaErrorCode =
  | 'RESERVATION_NOT_FOUND'
  | 'RESERVATION_EXPIRED'
  | 'STORAGE_QUOTA_EXCEEDED';

export type CompleteMediaResult =
  | { ok: true; media: DayMediaDto }
  | { ok: false; code: CompleteMediaErrorCode };

export async function recordCompletedMedia(
  db: PgDatabase,
  payload: UploadTokenPayload,
  limitBytes: number = PRODUCTION_DEFAULT_BUDGET_BYTES
): Promise<CompleteMediaResult> {
  const [existing] = await db
    .select()
    .from(media)
    .where(and(eq(media.id, payload.mediaId), eq(media.userId, payload.userId)))
    .limit(1);

  if (existing) {
    return {
      ok: true,
      media: {
        id: existing.id,
        dayId: existing.dayId,
        sectionId: existing.sectionId,
        originalFilename: existing.originalFilename,
        mimeType: existing.mimeType,
        fileSize: existing.fileSize,
        mediaType: existing.mediaType as MediaType,
        isPublic: Boolean(existing.isPublic),
        createdAt:
          existing.createdAt instanceof Date
            ? existing.createdAt.toISOString()
            : new Date(existing.createdAt).toISOString(),
      },
    };
  }

  const [reservation] = await db
    .select()
    .from(uploadReservations)
    .where(
      and(
        eq(uploadReservations.id, payload.mediaId),
        eq(uploadReservations.userId, payload.userId)
      )
    )
    .limit(1);

  if (!reservation) {
    return { ok: false, code: 'RESERVATION_NOT_FOUND' };
  }
  if (reservation.status !== 'pending' || reservation.expiresAt.getTime() < Date.now()) {
    return { ok: false, code: 'RESERVATION_EXPIRED' };
  }

  const day = await ensureDay(db, payload.userId, payload.date);
  const now = new Date();
  const nowIso = now.toISOString();

  const result = await db.execute(sql`
    WITH claimed AS (
      UPDATE ${uploadReservations}
      SET status = 'completed',
          completed_at = ${nowIso}::timestamptz
      WHERE id = ${payload.mediaId}
        AND user_id = ${payload.userId}
        AND status = 'pending'
        AND expires_at >= ${nowIso}::timestamptz
        AND EXISTS (
          SELECT 1 FROM ${storageUsage}
          WHERE ${storageUsage}.id = 'global'
            AND (${storageUsage}.used_bytes + GREATEST(0, ${storageUsage}.reserved_bytes - ${uploadReservations}.reserved_bytes) + ${payload.fileSize}::bigint) <= ${limitBytes}::bigint
        )
      RETURNING reserved_bytes
    ),
    usage_upd AS (
      UPDATE ${storageUsage}
      SET reserved_bytes = GREATEST(0, ${storageUsage}.reserved_bytes - claimed.reserved_bytes),
          used_bytes = used_bytes + ${payload.fileSize}::bigint,
          file_count = file_count + 1,
          updated_at = ${nowIso}::timestamptz
      FROM claimed
      WHERE ${storageUsage}.id = 'global'
      RETURNING ${storageUsage}.id
    )
    INSERT INTO ${media} (
      id, user_id, day_id, section_id, object_key, original_filename,
      mime_type, file_size, media_type, is_public, created_at
    )
    SELECT
      ${payload.mediaId},
      ${payload.userId},
      ${day.id},
      ${payload.sectionId},
      ${payload.objectKey},
      ${payload.originalFilename},
      ${payload.mimeType},
      ${payload.fileSize}::bigint,
      ${payload.mediaType},
      false,
      ${nowIso}::timestamptz
    FROM usage_upd
    ON CONFLICT (id) DO NOTHING
    RETURNING id
  `);

  const rows = (result as { rows?: Array<{ id: string }> }).rows ?? [];
  if (rows.length === 0) {
    // Either another concurrent /complete won the race, or actual size exceeded quota
    const [raced] = await db
      .select()
      .from(media)
      .where(and(eq(media.id, payload.mediaId), eq(media.userId, payload.userId)))
      .limit(1);

    if (raced) {
      return {
        ok: true,
        media: {
          id: raced.id,
          dayId: raced.dayId,
          sectionId: raced.sectionId,
          originalFilename: raced.originalFilename,
          mimeType: raced.mimeType,
          fileSize: raced.fileSize,
          mediaType: raced.mediaType as MediaType,
          isPublic: Boolean(raced.isPublic),
          createdAt:
            raced.createdAt instanceof Date
              ? raced.createdAt.toISOString()
              : new Date(raced.createdAt).toISOString(),
        },
      };
    }

    return { ok: false, code: 'STORAGE_QUOTA_EXCEEDED' };
  }

  return {
    ok: true,
    media: {
      id: payload.mediaId,
      dayId: day.id,
      sectionId: payload.sectionId,
      originalFilename: payload.originalFilename,
      mimeType: payload.mimeType,
      fileSize: payload.fileSize,
      mediaType: payload.mediaType,
      isPublic: false,
      createdAt: now.toISOString(),
    },
  };
}

export async function releaseUploadReservation(
  db: PgDatabase,
  bucket: R2Bucket,
  userId: string,
  mediaId: string,
  nextStatus: 'released' | 'expired' = 'released'
): Promise<boolean> {
  const [reservation] = await db
    .select()
    .from(uploadReservations)
    .where(and(eq(uploadReservations.id, mediaId), eq(uploadReservations.userId, userId)))
    .limit(1);

  if (!reservation || reservation.status !== 'pending') {
    return false;
  }

  const head = await bucket.head(reservation.objectKey);
  if (head) {
    await deleteR2KeysSafely(bucket, [reservation.objectKey]);
  }

  const nowIso = new Date().toISOString();
  const result = await db.execute(sql`
    WITH rel AS (
      UPDATE ${uploadReservations}
      SET status = ${nextStatus}
      WHERE id = ${mediaId}
        AND user_id = ${userId}
        AND status = 'pending'
      RETURNING reserved_bytes
    )
    UPDATE ${storageUsage}
    SET reserved_bytes = GREATEST(0, ${storageUsage}.reserved_bytes - rel.reserved_bytes),
        updated_at = ${nowIso}::timestamptz
    FROM rel
    WHERE ${storageUsage}.id = 'global'
    RETURNING ${storageUsage}.id
  `);

  const rows = (result as { rows?: Array<{ id: string }> }).rows ?? [];
  return rows.length > 0;
}

export async function cleanupExpiredReservations(
  db: PgDatabase,
  bucket: R2Bucket,
  userId?: string
): Promise<number> {
  const now = new Date();
  const expired = await db
    .select()
    .from(uploadReservations)
    .where(
      userId
        ? and(
            eq(uploadReservations.userId, userId),
            eq(uploadReservations.status, 'pending'),
            lt(uploadReservations.expiresAt, now)
          )
        : and(
            eq(uploadReservations.status, 'pending'),
            lt(uploadReservations.expiresAt, now)
          )
    );

  let cleaned = 0;
  for (const res of expired) {
    const released = await releaseUploadReservation(db, bucket, res.userId, res.id, 'expired');
    if (released) cleaned += 1;
  }
  return cleaned;
}

export async function decrementStorageUsage(
  db: PgDatabase,
  deletedBytes: number,
  deletedCount: number
): Promise<void> {
  if (deletedBytes <= 0 && deletedCount <= 0) return;
  await ensureStorageUsageRow(db);
  const nowIso = new Date().toISOString();
  await db.execute(sql`
    UPDATE ${storageUsage}
    SET used_bytes = GREATEST(0, used_bytes - ${deletedBytes}::bigint),
        file_count = GREATEST(0, file_count - ${deletedCount}::integer),
        updated_at = ${nowIso}::timestamptz
    WHERE id = 'global'
  `);
}

export async function releasePendingReservationsForUser(
  db: PgDatabase,
  bucket: R2Bucket,
  userId: string
): Promise<void> {
  const pending = await db
    .select({ id: uploadReservations.id })
    .from(uploadReservations)
    .where(and(eq(uploadReservations.userId, userId), eq(uploadReservations.status, 'pending')));

  for (const row of pending) {
    await releaseUploadReservation(db, bucket, userId, row.id, 'released');
  }
}

export async function getOwnedMedia(db: PgDatabase, userId: string, mediaId: string) {
  const [row] = await db
    .select()
    .from(media)
    .where(and(eq(media.id, mediaId), eq(media.userId, userId)))
    .limit(1);
  return row ?? null;
}

export async function updateMediaVisibility(
  db: PgDatabase,
  userId: string,
  mediaId: string,
  isPublic: boolean
) {
  const existing = await getOwnedMedia(db, userId, mediaId);
  if (!existing) return null;

  const [updated] = await db
    .update(media)
    .set({ isPublic })
    .where(and(eq(media.id, mediaId), eq(media.userId, userId)))
    .returning();

  return updated ?? null;
}

export async function deleteR2KeysSafely(bucket: R2Bucket, keys: string[]): Promise<void> {
  if (keys.length === 0) return;
  const CHUNK_SIZE = 1000;
  for (let i = 0; i < keys.length; i += CHUNK_SIZE) {
    const chunk = keys.slice(i, i + CHUNK_SIZE);
    await bucket.delete(chunk);
  }
}

export async function deleteOwnedMedia(
  db: PgDatabase,
  bucket: R2Bucket,
  userId: string,
  mediaId: string
): Promise<boolean> {
  const existing = await getOwnedMedia(db, userId, mediaId);
  if (!existing) return false;

  // Delete from R2 first so storage accounting never decrements if R2 fails
  await deleteR2KeysSafely(bucket, [existing.objectKey]);

  const nowIso = new Date().toISOString();
  const result = await db.execute(sql`
    WITH del AS (
      DELETE FROM ${media}
      WHERE id = ${mediaId} AND user_id = ${userId}
      RETURNING file_size
    )
    UPDATE ${storageUsage}
    SET used_bytes = GREATEST(0, used_bytes - COALESCE((SELECT SUM(file_size) FROM del), 0)),
        file_count = GREATEST(0, file_count - (SELECT COUNT(*) FROM del)::integer),
        updated_at = ${nowIso}::timestamptz
    WHERE id = 'global' AND EXISTS (SELECT 1 FROM del)
    RETURNING ${storageUsage}.id
  `);

  const rows = (result as { rows?: Array<{ id: string }> }).rows ?? [];
  return rows.length > 0;
}
