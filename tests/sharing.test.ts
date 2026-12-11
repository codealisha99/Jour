import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../apps/api/src/index.js';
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

describe('Milestone 6: Public Sharing, Granular Permissions & Revocation', () => {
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

  it('exposes only public sections and public media on a shared day, and blocks access when revoked', async () => {
    const cookie = await registerUser(app, env, 'Alisha', 'alisha@example.com');

    // Create day with default sections
    const dayRes = await app.request(
      '/api/days',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie, Origin: 'http://localhost:5173' },
        body: JSON.stringify({ date: '2026-12-11', title: 'Public Story' }),
      },
      env
    );
    const day = ((await dayRes.json()) as { data: DayDetailDto }).data;
    const publicSec = day.sections[0]!; // learning
    const privateSec = day.sections[4]!; // journal

    // Add notes to both
    await app.request(
      `/api/sections/${publicSec.id}/notes`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie, Origin: 'http://localhost:5173' },
        body: JSON.stringify({ content: 'Public learning note' }),
      },
      env
    );
    await app.request(
      `/api/sections/${privateSec.id}/notes`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie, Origin: 'http://localhost:5173' },
        body: JSON.stringify({ content: 'Deeply private diary note' }),
      },
      env
    );

    // Mark only the first section public
    await app.request(
      `/api/sections/${publicSec.id}`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Cookie: cookie, Origin: 'http://localhost:5173' },
        body: JSON.stringify({ isPublic: true }),
      },
      env
    );

    // Upload a private media file
    const upAuth = await app.request(
      '/api/media/upload-url',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie, Origin: 'http://localhost:5173' },
        body: JSON.stringify({
          date: '2026-12-11',
          filename: 'private.png',
          mimeType: 'image/png',
          fileSize: 8,
        }),
      },
      env
    );
    const { token: upToken, uploadUrl } = (
      (await upAuth.json()) as { data: { token: string; uploadUrl: string } }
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
        body: JSON.stringify({ token: upToken }),
      },
      env
    );
    const privateMedia = ((await compRes.json()) as { data: DayMediaDto }).data;

    // Create day share
    const shareRes = await app.request(
      '/api/shares',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie, Origin: 'http://localhost:5173' },
        body: JSON.stringify({ shareType: 'day', date: '2026-12-11' }),
      },
      env
    );
    expect(shareRes.status).toBe(201);
    const share = ((await shareRes.json()) as { data: ShareDto }).data;

    // Visitor fetches public share (no auth cookie)
    const pubRes = await app.request(`/api/public/${share.publicToken}`, {}, env);
    expect(pubRes.status).toBe(200);
    const pubJson = ((await pubRes.json()) as { data: PublicShareViewDto }).data;
    expect(pubJson.days).toHaveLength(1);
    expect(pubJson.days[0]!.sections).toHaveLength(1);
    expect(pubJson.days[0]!.sections[0]!.notes[0]!.content).toBe('Public learning note');
    expect(pubJson.days[0]!.media).toHaveLength(0); // private media excluded

    // Visitor cannot fetch private media via public token
    const pubMediaBlocked = await app.request(
      `/api/public/${share.publicToken}/media/${privateMedia.id}`,
      {},
      env
    );
    expect(pubMediaBlocked.status).toBe(404);

    // Mark media public -> now accessible
    await app.request(
      `/api/media/${privateMedia.id}`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Cookie: cookie, Origin: 'http://localhost:5173' },
        body: JSON.stringify({ isPublic: true }),
      },
      env
    );
    const pubMediaAllowed = await app.request(
      `/api/public/${share.publicToken}/media/${privateMedia.id}`,
      {},
      env
    );
    expect(pubMediaAllowed.status).toBe(200);

    // Revoke share
    const revokeRes = await app.request(
      `/api/shares/${share.id}`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Cookie: cookie, Origin: 'http://localhost:5173' },
        body: JSON.stringify({ isActive: false }),
      },
      env
    );
    expect(revokeRes.status).toBe(200);

    // Visitor is now blocked
    const afterRevoke = await app.request(`/api/public/${share.publicToken}`, {}, env);
    expect(afterRevoke.status).toBe(404);
  });
});
