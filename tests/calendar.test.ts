import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../apps/api/src/index.js';
import type { AppBindings } from '../apps/api/src/types.js';
import { days, notes, sections, type PgDatabase } from '../packages/database/src/pg.js';
import type { CalendarMonthResponse, CalendarYearResponse } from '../packages/shared/src/index.js';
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

describe('Milestone 2: Calendar API & Tenant Isolation', () => {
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

  it('requires authentication for calendar endpoints', async () => {
    const res = await app.request('/api/calendar/2026/12', {}, env);
    expect(res.status).toBe(401);
  });

  it('rejects invalid year or month parameters', async () => {
    const { cookie } = await registerUser(app, env, 'Alisha', 'alisha@example.com');
    const badMonth = await app.request('/api/calendar/2026/13', { headers: { Cookie: cookie } }, env);
    expect(badMonth.status).toBe(400);

    const badYear = await app.request('/api/calendar/1800', { headers: { Cookie: cookie } }, env);
    expect(badYear.status).toBe(400);
  });

  it('returns only the authenticated user entries with category indicators', async () => {
    const userA = await registerUser(app, env, 'Alisha', 'alisha@example.com');
    const userB = await registerUser(app, env, 'Other', 'other@example.com');

    const db = pgDb;
    const now = new Date();

    // User A: 2026-12-11 and 2026-05-03
    await db.insert(days).values([
      { id: 'day-a1', userId: userA.userId, date: '2026-12-11', title: 'Winter Notes', summary: 'Cloudflare D1', createdAt: now, updatedAt: now },
      { id: 'day-a2', userId: userA.userId, date: '2026-05-03', title: 'Spring Walk', summary: '', createdAt: now, updatedAt: now },
      // User B: same date 2026-12-11 (must remain isolated)
      { id: 'day-b1', userId: userB.userId, date: '2026-12-11', title: 'Secret B', summary: 'Private', createdAt: now, updatedAt: now },
    ]);

    await db.insert(sections).values([
      { id: 'sec-a1', dayId: 'day-a1', sectionType: 'learning', title: 'Learning', sortOrder: 0, isPublic: false, createdAt: now, updatedAt: now },
      { id: 'sec-b1', dayId: 'day-b1', sectionType: 'journal', title: 'Journal', sortOrder: 0, isPublic: false, createdAt: now, updatedAt: now },
    ]);

    await db.insert(notes).values([
      { id: 'note-a1', sectionId: 'sec-a1', content: 'Drizzle migrations', contentFormat: 'markdown', sortOrder: 0, createdAt: now, updatedAt: now },
    ]);

    // Monthly query for User A (Dec 2026)
    const monthRes = await app.request(
      '/api/calendar/2026/12',
      { headers: { Cookie: userA.cookie } },
      env
    );
    expect(monthRes.status).toBe(200);
    const monthJson = (await monthRes.json()) as { data: CalendarMonthResponse };
    expect(monthJson.data.days).toHaveLength(1);
    expect(monthJson.data.days[0]?.date).toBe('2026-12-11');
    expect(monthJson.data.days[0]?.title).toBe('Winter Notes');
    expect(monthJson.data.days[0]?.sectionTypes).toEqual(['learning']);
    expect(monthJson.data.days[0]?.noteCount).toBe(1);

    // Year query for User A (2026)
    const yearRes = await app.request(
      '/api/calendar/2026',
      { headers: { Cookie: userA.cookie } },
      env
    );
    expect(yearRes.status).toBe(200);
    const yearJson = (await yearRes.json()) as { data: CalendarYearResponse };
    expect(yearJson.data.days.map((d) => d.date)).toEqual(['2026-05-03', '2026-12-11']);
  });
});
