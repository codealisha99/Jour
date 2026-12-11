import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../apps/api/src/index.js';
import type { AppBindings } from '../apps/api/src/types.js';
import type { PgDatabase } from '../packages/database/src/pg.js';
import { createTestPg } from './helpers/pg-shim.js';

function extractCookieHeader(res: Response): string {
  const raw = res.headers.getSetCookie?.() ?? [];
  return raw.map((c) => c.split(';')[0]).join('; ');
}

describe('Milestone 1: Authentication & Protected Account API', () => {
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
      MEDIA_BUCKET: {} as R2Bucket,
      BETTER_AUTH_SECRET: 'test-secret-key-at-least-32-characters-long',
      BETTER_AUTH_URL: 'http://localhost:8787',
      WEB_ORIGIN: 'http://localhost:5173',
    };
  });

  afterEach(async () => {
    await closeDb();
  });

  it('returns health status on GET /api/health', async () => {
    const res = await app.request('/api/health', {}, env);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { data: { status: string } };
    expect(body.data.status).toBe('ok');
  });

  it('rejects unauthenticated access to protected routes', async () => {
    const res = await app.request('/api/account', {}, env);
    expect(res.status).toBe(401);
  });

  it('supports registration, session persistence, account updates, logout, and login', async () => {
    // 1. Register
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
    expect(signUpRes.status).toBe(200);
    const cookie = extractCookieHeader(signUpRes);
    expect(cookie).toContain('better-auth.session_token=');

    // 2. Session persistence -> GET /api/account
    const accountRes = await app.request(
      '/api/account',
      { headers: { Cookie: cookie } },
      env
    );
    expect(accountRes.status).toBe(200);
    const accountBody = (await accountRes.json()) as { data: { email: string; name: string } };
    expect(accountBody.data.email).toBe('alisha@example.com');
    expect(accountBody.data.name).toBe('Alisha');

    // 3. Update account
    const patchRes = await app.request(
      '/api/account',
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Cookie: cookie,
          Origin: 'http://localhost:5173',
        },
        body: JSON.stringify({
          username: 'alisha',
          bio: 'Documenting every day.',
          isPublicProfile: true,
        }),
      },
      env
    );
    expect(patchRes.status).toBe(200);
    const patchBody = (await patchRes.json()) as {
      data: { username: string; bio: string; isPublicProfile: boolean };
    };
    expect(patchBody.data.username).toBe('alisha');
    expect(patchBody.data.isPublicProfile).toBe(true);

    // 4. Logout
    const signOutRes = await app.request(
      '/api/auth/sign-out',
      {
        method: 'POST',
        headers: { Cookie: cookie, Origin: 'http://localhost:5173' },
      },
      env
    );
    expect(signOutRes.status).toBe(200);

    // Old cookie is now invalidated
    const afterLogoutRes = await app.request(
      '/api/account',
      { headers: { Cookie: cookie } },
      env
    );
    expect(afterLogoutRes.status).toBe(401);

    // 5. Login again
    const signInRes = await app.request(
      '/api/auth/sign-in/email',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: 'http://localhost:5173' },
        body: JSON.stringify({
          email: 'alisha@example.com',
          password: 'password1234',
        }),
      },
      env
    );
    expect(signInRes.status).toBe(200);
    const newCookie = extractCookieHeader(signInRes);
    const reAuthRes = await app.request(
      '/api/account',
      { headers: { Cookie: newCookie } },
      env
    );
    expect(reAuthRes.status).toBe(200);
  });
});
