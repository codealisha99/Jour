import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../apps/api/src/index.js';
import type { AppBindings } from '../apps/api/src/types.js';
import type { DayDetailDto, SearchResponse } from '../packages/shared/src/index.js';
import type { PgDatabase } from '../packages/database/src/pg.js';
import { createTestPg } from './helpers/pg-shim.js';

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

describe('Milestone 5: Tags, Search & Filtering', () => {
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

  it('filters journal entries by text query, year, month, category, and tag with tenant isolation', async () => {
    const cookieA = await registerUser(app, env, 'Alisha', 'alisha@example.com');
    const cookieB = await registerUser(app, env, 'Bob', 'bob@example.com');

    // Alisha creates two days
    const d1Res = await app.request(
      '/api/days',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookieA, Origin: 'http://localhost:5173' },
        body: JSON.stringify({ date: '2026-12-11', title: 'Cloudflare Workers Day' }),
      },
      env
    );
    const day1 = ((await d1Res.json()) as { data: DayDetailDto }).data;
    await app.request(
      `/api/sections/${day1.sections[0]!.id}/notes`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookieA, Origin: 'http://localhost:5173' },
        body: JSON.stringify({ content: 'Studied Drizzle ORM and D1 migrations.' }),
      },
      env
    );
    await app.request(
      '/api/days/2026-12-11/tags',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookieA, Origin: 'http://localhost:5173' },
        body: JSON.stringify({ name: 'engineering' }),
      },
      env
    );

    await app.request(
      '/api/days',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookieA, Origin: 'http://localhost:5173' },
        body: JSON.stringify({ date: '2025-07-04', title: 'Summer Trip' }),
      },
      env
    );

    // Bob creates a matching day that must NOT appear in Alisha's search
    await app.request(
      '/api/days',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookieB, Origin: 'http://localhost:5173' },
        body: JSON.stringify({ date: '2026-12-11', title: 'Bob Cloudflare Secret' }),
      },
      env
    );

    // Query by text
    const qRes = await app.request('/api/search?q=Drizzle', { headers: { Cookie: cookieA } }, env);
    expect(qRes.status).toBe(200);
    const qJson = ((await qRes.json()) as { data: SearchResponse }).data;
    expect(qJson.total).toBe(1);
    expect(qJson.items[0]?.date).toBe('2026-12-11');

    // Filter by tag & category
    const tagRes = await app.request(
      '/api/search?tag=engineering&category=learning&year=2026&month=12',
      { headers: { Cookie: cookieA } },
      env
    );
    const tagJson = ((await tagRes.json()) as { data: SearchResponse }).data;
    expect(tagJson.total).toBe(1);
    expect(tagJson.items[0]?.tags[0]?.name).toBe('engineering');

    // Bob does not see Alisha's Drizzle note
    const bobRes = await app.request('/api/search?q=Drizzle', { headers: { Cookie: cookieB } }, env);
    const bobJson = ((await bobRes.json()) as { data: SearchResponse }).data;
    expect(bobJson.total).toBe(0);
  });
});
