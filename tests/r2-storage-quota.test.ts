import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../apps/api/src/index.js';
import {
  MAX_MEDIA_FILE_SIZE,
  resolveStorageConfig,
} from '../apps/api/src/services/media.js';
import { resetRateLimitStoreForTests } from '../apps/api/src/middleware/rate-limit.js';
import type { AppBindings } from '../apps/api/src/types.js';
import {
  pgEq as eq,
  storageUsage,
  uploadReservations,
  type PgDatabase,
} from '../packages/database/src/pg.js';
import type { DayMediaDto, StorageUsageDto } from '../packages/shared/src/index.js';
import { createTestPg } from './helpers/pg-shim.js';
import { createTestR2 } from './helpers/r2-shim.js';

function extractCookieHeader(res: Response): string {
  const raw = res.headers.getSetCookie?.() ?? [];
  return raw.map((c) => c.split(';')[0]).join('; ');
}

async function registerUser(
  app: ReturnType<typeof createApp>,
  env: AppBindings,
  name: string,
  email: string
): Promise<string> {
  const res = await app.request(
    '/api/auth/sign-up/email',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: 'http://localhost:5173' },
      body: JSON.stringify({ name, email, password: 'password1234' }),
    },
    env
  );
  return extractCookieHeader(res);
}

describe('R2 Storage Integration & 9 GB Free-Tier Protection', () => {
  let pgDb: PgDatabase;
  let bucket: R2Bucket;
  let closeDb: () => Promise<void>;
  let env: AppBindings;
  const app = createApp();

  beforeEach(async () => {
    resetRateLimitStoreForTests();
    const testDb = await createTestPg();
    pgDb = testDb.db;
    bucket = createTestR2();
    closeDb = testDb.close;
    env = {
      __TEST_PG_DB: pgDb,
      MEDIA_BUCKET: bucket,
      BETTER_AUTH_SECRET: 'test-secret-key-at-least-32-characters-long',
      BETTER_AUTH_URL: 'http://localhost:8787',
      WEB_ORIGIN: 'http://localhost:5173',
      ENVIRONMENT: 'staging',
      STORAGE_BUDGET_BYTES: '1000', // 1,000 decimal bytes for deterministic boundary tests
      R2_BUCKET_NAME: 'jour-media-staging',
    };
  });

  afterEach(async () => {
    resetRateLimitStoreForTests();
    await closeDb();
  });

  it('enforces production (8 GB) and staging (1 GB) budgets and rejects budgets above 9 GB', () => {
    const prod = resolveStorageConfig({ ENVIRONMENT: 'production' });
    expect(prod.environment).toBe('production');
    expect(prod.limitBytes).toBe(8_000_000_000);
    expect(prod.bucketName).toBe('jour-media');

    const staging = resolveStorageConfig({ ENVIRONMENT: 'staging' });
    expect(staging.environment).toBe('staging');
    expect(staging.limitBytes).toBe(1_000_000_000);
    expect(staging.bucketName).toBe('jour-media-staging');

    expect(prod.limitBytes + staging.limitBytes).toBe(9_000_000_000);
    expect(() =>
      resolveStorageConfig({ ENVIRONMENT: 'production', STORAGE_BUDGET_BYTES: '9000000001' })
    ).toThrow();
  });

  it('generates short-lived SigV4 presigned PUT URLs when R2 S3 credentials are configured', async () => {
    const cookie = await registerUser(app, env, 'Alisha', 'alisha@example.com');
    const presignEnv: AppBindings = {
      ...env,
      R2_ACCOUNT_ID: '865c4558cfd8ff508f2b90582781cb98',
      R2_ACCESS_KEY_ID: 'test-r2-access-key',
      R2_SECRET_ACCESS_KEY: 'test-r2-secret-key',
    };

    const res = await app.request(
      '/api/media/upload-url',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({
          date: '2026-12-14',
          filename: 'sunset.png',
          mimeType: 'image/png',
          fileSize: 256,
        }),
      },
      presignEnv
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      data: { uploadUrl: string; uploadMode: string; objectKey: string };
    };
    expect(body.data.uploadMode).toBe('direct-r2');
    expect(body.data.uploadUrl).toContain(
      'https://865c4558cfd8ff508f2b90582781cb98.r2.cloudflarestorage.com/jour-media-staging/'
    );
    expect(body.data.uploadUrl).toContain('X-Amz-Algorithm=AWS4-HMAC-SHA256');
    expect(body.data.uploadUrl).toContain('X-Amz-Signature=');
  });

  it('rejects invalid MIME types, mismatched extensions, and oversized files', async () => {
    const cookie = await registerUser(app, env, 'Alisha', 'alisha@example.com');

    const badMime = await app.request(
      '/api/media/upload-url',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({
          date: '2026-12-14',
          filename: 'script.html',
          mimeType: 'text/html',
          fileSize: 100,
        }),
      },
      env
    );
    expect(badMime.status).toBe(400);

    const badExt = await app.request(
      '/api/media/upload-url',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({
          date: '2026-12-14',
          filename: 'evil.exe',
          mimeType: 'image/png',
          fileSize: 100,
        }),
      },
      env
    );
    expect(badExt.status).toBe(400);

    const tooBig = await app.request(
      '/api/media/upload-url',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({
          date: '2026-12-14',
          filename: 'huge.png',
          mimeType: 'image/png',
          fileSize: MAX_MEDIA_FILE_SIZE + 1,
        }),
      },
      env
    );
    expect(tooBig.status).toBe(400);
  });

  it('prevents concurrent upload reservations from oversubscribing the storage budget', async () => {
    const cookie = await registerUser(app, env, 'Alisha', 'alisha@example.com');

    // Budget is 1000 bytes; two concurrent 600-byte reservations cannot both succeed
    const [r1, r2] = await Promise.all([
      app.request(
        '/api/media/upload-url',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Cookie: cookie },
          body: JSON.stringify({
            date: '2026-12-14',
            filename: 'a.png',
            mimeType: 'image/png',
            fileSize: 600,
          }),
        },
        env
      ),
      app.request(
        '/api/media/upload-url',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Cookie: cookie },
          body: JSON.stringify({
            date: '2026-12-14',
            filename: 'b.png',
            mimeType: 'image/png',
            fileSize: 600,
          }),
        },
        env
      ),
    ]);

    const statuses = [r1.status, r2.status].sort();
    expect(statuses).toEqual([200, 413]);

    const usageRes = await app.request('/api/media/usage', { headers: { Cookie: cookie } }, env);
    expect(usageRes.status).toBe(200);
    const usage = ((await usageRes.json()) as { data: StorageUsageDto }).data;
    expect(usage.reservedBytes).toBe(600);
    expect(usage.availableBytes).toBe(400);
  });

  it('reconciles actual R2 object size on completion, handles duplicate completions, and decrements on deletion', async () => {
    const cookie = await registerUser(app, env, 'Alisha', 'alisha@example.com');

    // Declare 500 bytes, actually upload 12 bytes
    const initRes = await app.request(
      '/api/media/upload-url',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({
          date: '2026-12-14',
          filename: 'photo.png',
          mimeType: 'image/png',
          fileSize: 500,
        }),
      },
      env
    );
    expect(initRes.status).toBe(200);
    const initBody = (await initRes.json()) as {
      data: { mediaId: string; token: string; uploadUrl: string };
    };

    const bytes = new Uint8Array(12).fill(7);
    const putRes = await app.request(
      initBody.data.uploadUrl,
      {
        method: 'PUT',
        headers: { Cookie: cookie, 'Content-Type': 'image/png' },
        body: bytes,
      },
      env
    );
    expect(putRes.status).toBe(200);

    // Complete twice (idempotent)
    const comp1 = await app.request(
      '/api/media/complete',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({ token: initBody.data.token }),
      },
      env
    );
    expect(comp1.status).toBe(201);
    const mediaDto = ((await comp1.json()) as { data: DayMediaDto }).data;
    expect(mediaDto.fileSize).toBe(12);

    const comp2 = await app.request(
      '/api/media/complete',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({ token: initBody.data.token }),
      },
      env
    );
    expect(comp2.status).toBe(201);

    const usageAfterComplete = ((await (
      await app.request('/api/media/usage', { headers: { Cookie: cookie } }, env)
    ).json()) as { data: StorageUsageDto }).data;
    expect(usageAfterComplete.usedBytes).toBe(12);
    expect(usageAfterComplete.reservedBytes).toBe(0);
    expect(usageAfterComplete.fileCount).toBe(1);
    expect(usageAfterComplete.availableBytes).toBe(988);

    // Delete twice (second returns 404; usage decrements only once)
    const del1 = await app.request(
      `/api/media/${mediaDto.id}`,
      { method: 'DELETE', headers: { Cookie: cookie } },
      env
    );
    expect(del1.status).toBe(200);

    const del2 = await app.request(
      `/api/media/${mediaDto.id}`,
      { method: 'DELETE', headers: { Cookie: cookie } },
      env
    );
    expect(del2.status).toBe(404);

    const usageAfterDelete = ((await (
      await app.request('/api/media/usage', { headers: { Cookie: cookie } }, env)
    ).json()) as { data: StorageUsageDto }).data;
    expect(usageAfterDelete.usedBytes).toBe(0);
    expect(usageAfterDelete.fileCount).toBe(0);
  });

  it('rejects completion when actual R2 object size exceeds budget and cleans up the object', async () => {
    const cookie = await registerUser(app, env, 'Alisha', 'alisha@example.com');

    // Reserve 500 bytes, but upload 1200 bytes (> 1000 budget)
    const initRes = await app.request(
      '/api/media/upload-url',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({
          date: '2026-12-14',
          filename: 'oversize-actual.png',
          mimeType: 'image/png',
          fileSize: 500,
        }),
      },
      env
    );
    const initBody = (await initRes.json()) as {
      data: { objectKey: string; token: string; uploadUrl: string };
    };

    await app.request(
      initBody.data.uploadUrl,
      {
        method: 'PUT',
        headers: { Cookie: cookie, 'Content-Type': 'image/png' },
        body: new Uint8Array(1200).fill(1),
      },
      env
    );

    const compRes = await app.request(
      '/api/media/complete',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({ token: initBody.data.token }),
      },
      env
    );
    expect(compRes.status).toBe(413);
    expect(await bucket.head(initBody.data.objectKey)).toBeNull();

    const [usageRow] = await pgDb.select().from(storageUsage).where(eq(storageUsage.id, 'global'));
    expect(usageRow?.usedBytes).toBe(0);
    expect(usageRow?.reservedBytes).toBe(0);
  });

  it('releases failed uploads, reclaims expired reservations with R2 cleanup, and isolates users', async () => {
    const cookieA = await registerUser(app, env, 'Alisha', 'alisha@example.com');
    const cookieB = await registerUser(app, env, 'Bob', 'bob@example.com');

    // User A reserves 900 bytes
    const initA = await app.request(
      '/api/media/upload-url',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookieA },
        body: JSON.stringify({
          date: '2026-12-14',
          filename: 'a.png',
          mimeType: 'image/png',
          fileSize: 900,
        }),
      },
      env
    );
    const bodyA = (await initA.json()) as { data: { mediaId: string; objectKey: string } };

    // User B cannot release User A's reservation
    const stealRel = await app.request(
      '/api/media/release',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookieB },
        body: JSON.stringify({ mediaId: bodyA.data.mediaId }),
      },
      env
    );
    expect(stealRel.status).toBe(200);
    expect(((await stealRel.json()) as { data: { released: boolean } }).data.released).toBe(false);

    // Simulate expired reservation with an orphaned R2 object
    await bucket.put(bodyA.data.objectKey, new Uint8Array(900));
    await pgDb
      .update(uploadReservations)
      .set({ expiresAt: new Date(Date.now() - 60_000) })
      .where(eq(uploadReservations.id, bodyA.data.mediaId));

    // User B's 500-byte upload opportunistically reclaims the expired reservation and succeeds
    const initB = await app.request(
      '/api/media/upload-url',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookieB },
        body: JSON.stringify({
          date: '2026-12-14',
          filename: 'b.png',
          mimeType: 'image/png',
          fileSize: 500,
        }),
      },
      env
    );
    expect(initB.status).toBe(200);
    expect(await bucket.head(bodyA.data.objectKey)).toBeNull();
  });

  it('does not decrement used_bytes when R2 deletion fails', async () => {
    const cookie = await registerUser(app, env, 'Alisha', 'alisha@example.com');
    const initRes = await app.request(
      '/api/media/upload-url',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({
          date: '2026-12-14',
          filename: 'keep.png',
          mimeType: 'image/png',
          fileSize: 100,
        }),
      },
      env
    );
    const initBody = (await initRes.json()) as { data: { token: string; uploadUrl: string } };
    await app.request(
      initBody.data.uploadUrl,
      { method: 'PUT', headers: { Cookie: cookie, 'Content-Type': 'image/png' }, body: new Uint8Array(50) },
      env
    );
    const comp = await app.request(
      '/api/media/complete',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({ token: initBody.data.token }),
      },
      env
    );
    const mediaDto = ((await comp.json()) as { data: DayMediaDto }).data;

    const failingEnv: AppBindings = {
      ...env,
      MEDIA_BUCKET: {
        ...bucket,
        delete: async () => {
          throw new Error('R2_DELETE_FAILED');
        },
      } as unknown as R2Bucket,
    };

    const delFail = await app.request(
      `/api/media/${mediaDto.id}`,
      { method: 'DELETE', headers: { Cookie: cookie } },
      failingEnv
    );
    expect(delFail.status).toBe(500);

    const [usageRow] = await pgDb.select().from(storageUsage).where(eq(storageUsage.id, 'global'));
    expect(usageRow?.usedBytes).toBe(50);
    expect(usageRow?.fileCount).toBe(1);
  });
});
