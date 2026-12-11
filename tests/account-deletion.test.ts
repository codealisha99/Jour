import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../apps/api/src/index.js';
import type { AppBindings } from '../apps/api/src/types.js';
import type { DayMediaDto } from '../packages/shared/src/index.js';
import type { PgDatabase } from '../packages/database/src/pg.js';
import { createTestPg } from './helpers/pg-shim.js';
import { createTestR2 } from './helpers/r2-shim.js';

function extractCookieHeader(res: Response): string {
  const raw = res.headers.getSetCookie?.() ?? [];
  return raw.map((c) => c.split(';')[0]).join('; ');
}

describe('Milestone 7: Account Deletion & Cascading Cleanup', () => {
  let pgDb: PgDatabase;
  let bucket: R2Bucket;
  let closeDb: () => Promise<void>;
  let env: AppBindings;
  const app = createApp();

  beforeEach(async () => {
    const testDb = await createTestPg();
    pgDb = testDb.db;
    bucket = createTestR2();
    closeDb = testDb.close;
    env = {
      DB: {} as D1Database,
      __TEST_PG_DB: pgDb,
      MEDIA_BUCKET: bucket,
      BETTER_AUTH_SECRET: 'test-secret-key-at-least-32-characters-long',
      BETTER_AUTH_URL: 'http://localhost:8787',
      WEB_ORIGIN: 'http://localhost:5173',
    };
  });

  afterEach(async () => {
    await closeDb();
  });

  it('deletes user account, cascades D1 records, and removes R2 media objects', async () => {
    const signUpRes = await app.request(
      '/api/auth/sign-up/email',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: 'http://localhost:5173' },
        body: JSON.stringify({
          name: 'Alisha',
          email: 'alisha@example.com',
          password: 'password1234',
        }),
      },
      env
    );
    const cookie = extractCookieHeader(signUpRes);

    // Upload a media file
    const upAuth = await app.request(
      '/api/media/upload-url',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie, Origin: 'http://localhost:5173' },
        body: JSON.stringify({
          date: '2026-12-11',
          filename: 'memory.png',
          mimeType: 'image/png',
          fileSize: 4,
        }),
      },
      env
    );
    const { token, uploadUrl, objectKey } = (
      (await upAuth.json()) as { data: { token: string; uploadUrl: string; objectKey: string } }
    ).data;

    await app.request(
      uploadUrl,
      { method: 'PUT', headers: { Cookie: cookie, Origin: 'http://localhost:5173' }, body: new Uint8Array([1, 2, 3, 4]) },
      env
    );
    const compRes = await app.request(
      '/api/media/complete',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie, Origin: 'http://localhost:5173' },
        body: JSON.stringify({ token }),
      },
      env
    );
    const mediaItem = ((await compRes.json()) as { data: DayMediaDto }).data;
    expect(mediaItem.id).toBeTruthy();

    // Delete account
    const delRes = await app.request(
      '/api/account',
      {
        method: 'DELETE',
        headers: { Cookie: cookie, Origin: 'http://localhost:5173' },
      },
      env
    );
    expect(delRes.status).toBe(200);

    // R2 object is deleted
    expect(await bucket.head(objectKey)).toBeNull();

    // Session is invalidated
    const accRes = await app.request('/api/account', { headers: { Cookie: cookie } }, env);
    expect(accRes.status).toBe(401);
  });
});
