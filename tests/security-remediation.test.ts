import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../apps/api/src/index.js';
import { resetRateLimitStoreForTests } from '../apps/api/src/middleware/rate-limit.js';
import { ensureDay } from '../apps/api/src/services/journal.js';
import { createUploadToken } from '../apps/api/src/services/media.js';
import type { AppBindings } from '../apps/api/src/types.js';
import type {
  DayDetailDto,
  DayMediaDto,
  PublicShareViewDto,
  ShareDto,
} from '../packages/shared/src/index.js';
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
): Promise<{ cookie: string; userId: string }> {
  const res = await app.request(
    '/api/auth/sign-up/email',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: 'http://localhost:5173' },
      body: JSON.stringify({ name, email, password: 'password1234' }),
    },
    env
  );
  const body = (await res.json()) as { user: { id: string } };
  return { cookie: extractCookieHeader(res), userId: body.user.id };
}

describe('Remediation Security & Reliability Suite', () => {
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
      DB: {} as D1Database,
      __TEST_PG_DB: pgDb,
      MEDIA_BUCKET: bucket,
      BETTER_AUTH_SECRET: 'test-secret-key-at-least-32-characters-long',
      BETTER_AUTH_URL: 'http://localhost:8787',
      WEB_ORIGIN: 'http://localhost:5173',
    };
  });

  afterEach(async () => {
    resetRateLimitStoreForTests();
    await closeDb();
  });

  it('rejects unauthorized or nonexistent sectionId on upload-url', async () => {
    const userA = await registerUser(app, env, 'Alisha', 'alisha@example.com');
    const userB = await registerUser(app, env, 'Bob', 'bob@example.com');

    const dayRes = await app.request(
      '/api/days',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: userA.cookie, Origin: 'http://localhost:5173' },
        body: JSON.stringify({ date: '2026-12-11' }),
      },
      env
    );
    const dayA = ((await dayRes.json()) as { data: DayDetailDto }).data;

    // Nonexistent sectionId
    const missingSec = await app.request(
      '/api/media/upload-url',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: userA.cookie, Origin: 'http://localhost:5173' },
        body: JSON.stringify({
          date: '2026-12-11',
          sectionId: 'non-existent-id',
          filename: 'photo.png',
          mimeType: 'image/png',
          fileSize: 100,
        }),
      },
      env
    );
    expect(missingSec.status).toBe(404);

    // Bob tries to attach upload to Alisha's sectionId
    const crossUserSec = await app.request(
      '/api/media/upload-url',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: userB.cookie, Origin: 'http://localhost:5173' },
        body: JSON.stringify({
          date: '2026-12-11',
          sectionId: dayA.sections[0]!.id,
          filename: 'photo.png',
          mimeType: 'image/png',
          fileSize: 100,
        }),
      },
      env
    );
    expect(crossUserSec.status).toBe(404);
  });

  it('rejects tampered and expired upload tokens', async () => {
    const userA = await registerUser(app, env, 'Alisha', 'alisha@example.com');

    const expiredToken = await createUploadToken(
      {
        mediaId: 'm1',
        userId: userA.userId,
        date: '2026-12-11',
        sectionId: null,
        objectKey: 'users/a/2026-12-11/m1-test.png',
        originalFilename: 'test.png',
        mimeType: 'image/png',
        fileSize: 4,
        mediaType: 'image',
        exp: Date.now() - 10_000,
      },
      env.BETTER_AUTH_SECRET
    );

    const expiredRes = await app.request(
      `/api/media/upload/${expiredToken}`,
      {
        method: 'PUT',
        headers: { Cookie: userA.cookie, Origin: 'http://localhost:5173' },
        body: new Uint8Array([1, 2, 3, 4]),
      },
      env
    );
    expect(expiredRes.status).toBe(403);

    const tamperedRes = await app.request(
      `/api/media/upload/${expiredToken}tampered`,
      {
        method: 'PUT',
        headers: { Cookie: userA.cookie, Origin: 'http://localhost:5173' },
        body: new Uint8Array([1, 2, 3, 4]),
      },
      env
    );
    expect(tamperedRes.status).toBe(403);
  });

  it('supports idempotent media completion, nosniff header, and R2 cleanup on day deletion', async () => {
    const userA = await registerUser(app, env, 'Alisha', 'alisha@example.com');

    const upAuth = await app.request(
      '/api/media/upload-url',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: userA.cookie, Origin: 'http://localhost:5173' },
        body: JSON.stringify({
          date: '2026-12-11',
          filename: 'photo.png',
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
      { method: 'PUT', headers: { Cookie: userA.cookie, Origin: 'http://localhost:5173' }, body: new Uint8Array([1, 2, 3, 4]) },
      env
    );

    const comp1 = await app.request(
      '/api/media/complete',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: userA.cookie, Origin: 'http://localhost:5173' },
        body: JSON.stringify({ token }),
      },
      env
    );
    expect(comp1.status).toBe(201);
    const media1 = ((await comp1.json()) as { data: DayMediaDto }).data;

    // Idempotent second call
    const comp2 = await app.request(
      '/api/media/complete',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: userA.cookie, Origin: 'http://localhost:5173' },
        body: JSON.stringify({ token }),
      },
      env
    );
    expect(comp2.status).toBe(201);
    const media2 = ((await comp2.json()) as { data: DayMediaDto }).data;
    expect(media2.id).toBe(media1.id);

    // Check X-Content-Type-Options: nosniff
    const fetchMedia = await app.request(`/api/media/${media1.id}`, { headers: { Cookie: userA.cookie } }, env);
    expect(fetchMedia.headers.get('X-Content-Type-Options')).toBe('nosniff');

    // Delete day -> R2 object must be deleted
    const delDay = await app.request(
      '/api/days/2026-12-11',
      { method: 'DELETE', headers: { Cookie: userA.cookie, Origin: 'http://localhost:5173' } },
      env
    );
    expect(delDay.status).toBe(200);
    expect(await bucket.head(objectKey)).toBeNull();
  });

  it('supports username-based public media while blocking private media and handles month shares', async () => {
    const userA = await registerUser(app, env, 'Alisha', 'alisha@example.com');

    await app.request(
      '/api/account',
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Cookie: userA.cookie, Origin: 'http://localhost:5173' },
        body: JSON.stringify({ username: 'alisha', isPublicProfile: true }),
      },
      env
    );

    // Upload two media items on 2026-12-11 and one on 2026-11-05
    async function uploadForDate(date: string, name: string, makePublic: boolean) {
      const auth = await app.request(
        '/api/media/upload-url',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Cookie: userA.cookie, Origin: 'http://localhost:5173' },
          body: JSON.stringify({ date, filename: name, mimeType: 'image/png', fileSize: 4 }),
        },
        env
      );
      const { token, uploadUrl } = ((await auth.json()) as { data: { token: string; uploadUrl: string } }).data;
      await app.request(
        uploadUrl,
        { method: 'PUT', headers: { Cookie: userA.cookie, Origin: 'http://localhost:5173' }, body: new Uint8Array([1, 2, 3, 4]) },
        env
      );
      const comp = await app.request(
        '/api/media/complete',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Cookie: userA.cookie, Origin: 'http://localhost:5173' },
          body: JSON.stringify({ token }),
        },
        env
      );
      const item = ((await comp.json()) as { data: DayMediaDto }).data;
      if (makePublic) {
        await app.request(
          `/api/media/${item.id}`,
          {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json', Cookie: userA.cookie, Origin: 'http://localhost:5173' },
            body: JSON.stringify({ isPublic: true }),
          },
          env
        );
      }
      return item;
    }

    const pubDec = await uploadForDate('2026-12-11', 'pub.png', true);
    const privDec = await uploadForDate('2026-12-11', 'priv.png', false);
    const pubNov = await uploadForDate('2026-11-05', 'nov.png', true);

    // Username profile returns only public media
    const profRes = await app.request('/api/public/u/alisha', {}, env);
    expect(profRes.status).toBe(200);
    const prof = ((await profRes.json()) as { data: PublicShareViewDto }).data;
    expect(prof.days).toHaveLength(2);

    // Username media route allows public, rejects private
    const allowRes = await app.request(`/api/public/u/alisha/media/${pubDec.id}`, {}, env);
    expect(allowRes.status).toBe(200);
    expect(allowRes.headers.get('X-Content-Type-Options')).toBe('nosniff');

    const denyRes = await app.request(`/api/public/u/alisha/media/${privDec.id}`, {}, env);
    expect(denyRes.status).toBe(404);

    // Month share for 2026-12 allows pubDec, rejects pubNov
    const monthShareRes = await app.request(
      '/api/shares',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: userA.cookie, Origin: 'http://localhost:5173' },
        body: JSON.stringify({ shareType: 'month', yearMonth: '2026-12' }),
      },
      env
    );
    const monthShare = ((await monthShareRes.json()) as { data: ShareDto }).data;
    const novViaDecToken = await app.request(
      `/api/public/${monthShare.publicToken}/media/${pubNov.id}`,
      {},
      env
    );
    expect(novViaDecToken.status).toBe(404);
  });

  it('handles concurrent ensureDay calls, validates search query params, and enforces rate limits', async () => {
    const userA = await registerUser(app, env, 'Alisha', 'alisha@example.com');

    // Concurrent ensureDay for same user & date
    const [d1Res, d2Res] = await Promise.all([
      ensureDay(pgDb, userA.userId, '2026-12-11', { title: 'Concurrent' }),
      ensureDay(pgDb, userA.userId, '2026-12-11', { title: 'Concurrent' }),
    ]);
    expect(d1Res.id).toBe(d2Res.id);
    expect(d1Res.sections).toHaveLength(5);

    // Search query validation
    const badSearch = await app.request(
      '/api/search?limit=notanumber',
      { headers: { Cookie: userA.cookie } },
      env
    );
    expect(badSearch.status).toBe(400);

    // Rate limiting on /api/auth/* (20 POSTs/min)
    let hit429 = false;
    for (let i = 0; i < 22; i++) {
      const r = await app.request(
        '/api/auth/sign-in/email',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Origin: 'http://localhost:5173', 'CF-Connecting-IP': '1.2.3.4' },
          body: JSON.stringify({ email: 'nobody@example.com', password: 'wrongpassword' }),
        },
        env
      );
      if (r.status === 429) {
        hit429 = true;
        expect(r.headers.get('Retry-After')).toBeTruthy();
        break;
      }
    }
    expect(hit429).toBe(true);
  });

  it('preserves D1 records when R2 deletion fails so day deletion remains retryable', async () => {
    const userA = await registerUser(app, env, 'Alisha', 'alisha@example.com');

    const upAuth = await app.request(
      '/api/media/upload-url',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: userA.cookie, Origin: 'http://localhost:5173' },
        body: JSON.stringify({
          date: '2026-12-11',
          filename: 'retry.png',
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
      { method: 'PUT', headers: { Cookie: userA.cookie, Origin: 'http://localhost:5173' }, body: new Uint8Array([1, 2, 3, 4]) },
      env
    );
    await app.request(
      '/api/media/complete',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: userA.cookie, Origin: 'http://localhost:5173' },
        body: JSON.stringify({ token }),
      },
      env
    );

    // Simulate transient R2 deletion failure
    const originalDelete = bucket.delete.bind(bucket);
    bucket.delete = async () => {
      throw new Error('R2_TRANSIENT_FAILURE');
    };

    const failedDelete = await app.request(
      '/api/days/2026-12-11',
      { method: 'DELETE', headers: { Cookie: userA.cookie, Origin: 'http://localhost:5173' } },
      env
    );
    expect(failedDelete.status).toBe(500);

    // D1 day and media records remain intact
    const dayStillExists = await app.request('/api/days/2026-12-11', { headers: { Cookie: userA.cookie } }, env);
    expect(dayStillExists.status).toBe(200);
    const dayData = ((await dayStillExists.json()) as { data: DayDetailDto | null }).data;
    expect(dayData).not.toBeNull();
    expect(dayData?.media).toHaveLength(1);

    // Restore R2 and retry -> succeeds and cleans up both R2 and D1
    bucket.delete = originalDelete;
    const retryDelete = await app.request(
      '/api/days/2026-12-11',
      { method: 'DELETE', headers: { Cookie: userA.cookie, Origin: 'http://localhost:5173' } },
      env
    );
    expect(retryDelete.status).toBe(200);
    expect(await bucket.head(objectKey)).toBeNull();
  });
});
