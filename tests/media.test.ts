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

describe('Milestone 4: R2 Media Upload, Ownership & Private Access Control', () => {
  let pgDb: PgDatabase;
  let closeDb: () => Promise<void>;
  let env: AppBindings;
  const app = createApp();

  beforeEach(async () => {
    const testDb = await createTestPg();
    pgDb = testDb.db;
    closeDb = testDb.close;
    env = {
      DB: {} as D1Database,
      __TEST_PG_DB: pgDb,
      MEDIA_BUCKET: createTestR2(),
      BETTER_AUTH_SECRET: 'test-secret-key-at-least-32-characters-long',
      BETTER_AUTH_URL: 'http://localhost:8787',
      WEB_ORIGIN: 'http://localhost:5173',
    };
  });

  afterEach(async () => {
    await closeDb();
  });

  it('rejects unsupported MIME types', async () => {
    const cookie = await registerUser(app, env, 'Alisha', 'alisha@example.com');
    const res = await app.request(
      '/api/media/upload-url',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie, Origin: 'http://localhost:5173' },
        body: JSON.stringify({
          date: '2026-12-11',
          filename: 'malware.exe',
          mimeType: 'application/x-msdownload',
          fileSize: 1024,
        }),
      },
      env
    );
    expect(res.status).toBe(400);
  });

  it('uploads, completes, serves to owner, blocks other users, and deletes media', async () => {
    const cookieA = await registerUser(app, env, 'Alisha', 'alisha@example.com');
    const cookieB = await registerUser(app, env, 'Bob', 'bob@example.com');

    // 1. Request upload URL
    const authRes = await app.request(
      '/api/media/upload-url',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookieA, Origin: 'http://localhost:5173' },
        body: JSON.stringify({
          date: '2026-12-11',
          filename: '../sunset photo.png',
          mimeType: 'image/png',
          fileSize: 12,
        }),
      },
      env
    );
    expect(authRes.status).toBe(200);
    const { token, uploadUrl, objectKey } = (
      (await authRes.json()) as { data: { token: string; uploadUrl: string; objectKey: string } }
    ).data;
    expect(objectKey).not.toContain('..');

    // 2. Bob cannot use Alisha's upload token
    const bobUpload = await app.request(
      uploadUrl,
      {
        method: 'PUT',
        headers: { Cookie: cookieB, Origin: 'http://localhost:5173' },
        body: new Uint8Array([1, 2, 3, 4]),
      },
      env
    );
    expect(bobUpload.status).toBe(403);

    // 3. Alisha uploads bytes
    const uploadRes = await app.request(
      uploadUrl,
      {
        method: 'PUT',
        headers: { Cookie: cookieA, Origin: 'http://localhost:5173' },
        body: new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]),
      },
      env
    );
    expect(uploadRes.status).toBe(200);

    // 4. Complete upload
    const completeRes = await app.request(
      '/api/media/complete',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookieA, Origin: 'http://localhost:5173' },
        body: JSON.stringify({ token }),
      },
      env
    );
    expect(completeRes.status).toBe(201);
    const mediaItem = ((await completeRes.json()) as { data: DayMediaDto }).data;

    // 5. Owner can fetch media
    const getOwner = await app.request(
      `/api/media/${mediaItem.id}`,
      { headers: { Cookie: cookieA } },
      env
    );
    expect(getOwner.status).toBe(200);
    expect(getOwner.headers.get('Content-Type')).toBe('image/png');

    // 6. Other user and unauthenticated user cannot access private media
    const getUnauth = await app.request(`/api/media/${mediaItem.id}`, {}, env);
    expect(getUnauth.status).toBe(401);

    const getOther = await app.request(
      `/api/media/${mediaItem.id}`,
      { headers: { Cookie: cookieB } },
      env
    );
    expect(getOther.status).toBe(404);

    // 7. Owner deletes media
    const delRes = await app.request(
      `/api/media/${mediaItem.id}`,
      { method: 'DELETE', headers: { Cookie: cookieA, Origin: 'http://localhost:5173' } },
      env
    );
    expect(delRes.status).toBe(200);

    const getAfterDel = await app.request(
      `/api/media/${mediaItem.id}`,
      { headers: { Cookie: cookieA } },
      env
    );
    expect(getAfterDel.status).toBe(404);
  });
});
