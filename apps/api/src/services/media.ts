import { and, eq } from 'drizzle-orm';
import { createDb, days, media, sections } from '@jour/database';
import type { DayMediaDto, MediaType } from '@jour/shared';
import { ensureDay } from './journal.js';

export const MAX_MEDIA_FILE_SIZE = 50 * 1024 * 1024; // 50 MB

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
  d1: D1Database,
  userId: string,
  date: string,
  sectionId: string
): Promise<boolean> {
  const db = createDb(d1);
  const [row] = await db
    .select({ id: sections.id })
    .from(sections)
    .innerJoin(days, eq(sections.dayId, days.id))
    .where(and(eq(sections.id, sectionId), eq(days.userId, userId), eq(days.date, date)))
    .limit(1);
  return Boolean(row);
}

export async function recordCompletedMedia(
  d1: D1Database,
  payload: UploadTokenPayload
): Promise<DayMediaDto> {
  const db = createDb(d1);
  const [existing] = await db
    .select()
    .from(media)
    .where(and(eq(media.id, payload.mediaId), eq(media.userId, payload.userId)))
    .limit(1);

  if (existing) {
    return {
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
    };
  }

  const day = await ensureDay(d1, payload.userId, payload.date);
  const now = new Date();

  await db
    .insert(media)
    .values({
      id: payload.mediaId,
      userId: payload.userId,
      dayId: day.id,
      sectionId: payload.sectionId,
      objectKey: payload.objectKey,
      originalFilename: payload.originalFilename,
      mimeType: payload.mimeType,
      fileSize: payload.fileSize,
      mediaType: payload.mediaType,
      isPublic: false,
      createdAt: now,
    })
    .onConflictDoNothing();

  return {
    id: payload.mediaId,
    dayId: day.id,
    sectionId: payload.sectionId,
    originalFilename: payload.originalFilename,
    mimeType: payload.mimeType,
    fileSize: payload.fileSize,
    mediaType: payload.mediaType,
    isPublic: false,
    createdAt: now.toISOString(),
  };
}

export async function getOwnedMedia(d1: D1Database, userId: string, mediaId: string) {
  const db = createDb(d1);
  const [row] = await db
    .select()
    .from(media)
    .where(and(eq(media.id, mediaId), eq(media.userId, userId)))
    .limit(1);
  return row ?? null;
}

export async function updateMediaVisibility(
  d1: D1Database,
  userId: string,
  mediaId: string,
  isPublic: boolean
) {
  const existing = await getOwnedMedia(d1, userId, mediaId);
  if (!existing) return null;

  const db = createDb(d1);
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
  d1: D1Database,
  bucket: R2Bucket,
  userId: string,
  mediaId: string
): Promise<boolean> {
  const existing = await getOwnedMedia(d1, userId, mediaId);
  if (!existing) return false;

  await deleteR2KeysSafely(bucket, [existing.objectKey]);
  const db = createDb(d1);
  await db.delete(media).where(and(eq(media.id, mediaId), eq(media.userId, userId)));
  return true;
}
