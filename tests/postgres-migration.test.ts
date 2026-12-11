import type { PGlite } from '@electric-sql/pglite';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../apps/api/src/index.js';
import type { AppBindings } from '../apps/api/src/types.js';
import { ensureDay } from '../apps/api/src/services/journal.js';
import {
  days,
  pgAnd as and,
  pgEq as eq,
  sections,
  user as userTable,
  type PgDatabase,
} from '../packages/database/src/pg.js';
import { createTestPg } from './helpers/pg-shim.js';

function extractCookieHeader(res: Response): string {
  const raw = res.headers.getSetCookie?.() ?? [];
  return raw.map((c) => c.split(';')[0]).join('; ');
}

describe('PostgreSQL Migration: Transactions, Concurrency & Better Auth', () => {
  let pgDb: PgDatabase;
  let pglite: PGlite;
  let closeDb: () => Promise<void>;
  let env: AppBindings;
  const app = createApp();

  beforeEach(async () => {
    const testDb = await createTestPg();
    pgDb = testDb.db;
    pglite = testDb.pglite;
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

  it('rolls back interactive transaction when an error occurs mid-transaction', async () => {
    const userId = 'pg-tx-user-1';
    const now = new Date();
    await pgDb.insert(userTable).values({
      id: userId,
      name: 'Tx User',
      email: 'tx@example.com',
      emailVerified: false,
      createdAt: now,
      updatedAt: now,
    });

    await expect(
      pgDb.transaction(async (tx) => {
        await tx.insert(days).values({
          id: 'tx-day-1',
          userId,
          date: '2026-12-15',
          title: 'Should Roll Back',
          summary: '',
          createdAt: now,
          updatedAt: now,
        });
        throw new Error('Simulated mid-transaction failure');
      })
    ).rejects.toThrow('Simulated mid-transaction failure');

    const rows = await pgDb.select().from(days).where(eq(days.userId, userId));
    expect(rows).toHaveLength(0);
  });

  it('handles concurrent ensureDay calls without duplicate days or duplicate default sections', async () => {
    const userId = 'pg-conc-user-1';
    const now = new Date();
    await pgDb.insert(userTable).values({
      id: userId,
      name: 'Concurrent User',
      email: 'concurrent@example.com',
      emailVerified: false,
      createdAt: now,
      updatedAt: now,
    });

    const results = await Promise.all([
      ensureDay(pgDb, userId, '2026-12-20', { title: 'First' }),
      ensureDay(pgDb, userId, '2026-12-20', { title: 'Second' }),
      ensureDay(pgDb, userId, '2026-12-20', { title: 'Third' }),
      ensureDay(pgDb, userId, '2026-12-20', { title: 'Fourth' }),
    ]);

    const uniqueIds = new Set(results.map((r) => r.id));
    expect(uniqueIds.size).toBe(1);

    const dayRows = await pgDb
      .select()
      .from(days)
      .where(and(eq(days.userId, userId), eq(days.date, '2026-12-20')));
    expect(dayRows).toHaveLength(1);

    const sectionRows = await pgDb
      .select()
      .from(sections)
      .where(eq(sections.dayId, dayRows[0]!.id));
    expect(sectionRows).toHaveLength(5);
  });

  it('enforces unique (user_id, date) constraint at the PostgreSQL level', async () => {
    const userId = 'pg-dup-user-1';
    const now = new Date();
    await pgDb.insert(userTable).values({
      id: userId,
      name: 'Dup User',
      email: 'dup@example.com',
      emailVerified: false,
      createdAt: now,
      updatedAt: now,
    });

    await pgDb.insert(days).values({
      id: 'dup-day-1',
      userId,
      date: '2026-12-25',
      title: 'Original',
      summary: '',
      createdAt: now,
      updatedAt: now,
    });

    await expect(
      pgDb.insert(days).values({
        id: 'dup-day-2',
        userId,
        date: '2026-12-25',
        title: 'Duplicate',
        summary: '',
        createdAt: now,
        updatedAt: now,
      })
    ).rejects.toThrow();
  });

  it('persists Better Auth sessions in PostgreSQL across requests and clears on logout', async () => {
    const signUpRes = await app.request(
      '/api/auth/sign-up/email',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: 'http://localhost:5173' },
        body: JSON.stringify({
          name: 'PG Auth User',
          email: 'pgauth@example.com',
          password: 'password1234',
        }),
      },
      env
    );
    expect(signUpRes.status).toBe(200);
    const cookie = extractCookieHeader(signUpRes);
    expect(cookie).toContain('better-auth.session_token=');

    const sessionRes = await app.request(
      '/api/auth/get-session',
      { headers: { Cookie: cookie } },
      env
    );
    expect(sessionRes.status).toBe(200);
    const sessionBody = (await sessionRes.json()) as { user: { email: string } };
    expect(sessionBody.user.email).toBe('pgauth@example.com');

    const signOutRes = await app.request(
      '/api/auth/sign-out',
      {
        method: 'POST',
        headers: { Cookie: cookie, Origin: 'http://localhost:5173' },
      },
      env
    );
    expect(signOutRes.status).toBe(200);

    const afterSignOut = await app.request(
      '/api/account',
      { headers: { Cookie: cookie } },
      env
    );
    expect(afterSignOut.status).toBe(401);
  });

  it('atomically rolls back ensureDay CTE day insertion if section insertion fails', async () => {
    const userId = 'pg-cte-rollback-user';
    const now = new Date();
    await pgDb.insert(userTable).values({
      id: userId,
      name: 'Rollback User',
      email: 'rollback@example.com',
      emailVerified: false,
      createdAt: now,
      updatedAt: now,
    });

    await pglite.exec(`
      CREATE OR REPLACE FUNCTION fail_section_insert() RETURNS trigger AS $$
      BEGIN
        RAISE EXCEPTION 'Simulated section insert failure';
      END;
      $$ LANGUAGE plpgsql;
      CREATE TRIGGER trg_fail_section_insert
      BEFORE INSERT ON sections
      FOR EACH ROW EXECUTE FUNCTION fail_section_insert();
    `);

    await expect(
      ensureDay(pgDb, userId, '2026-12-21', { title: 'Should Rollback' })
    ).rejects.toThrow('Simulated section insert failure');

    const dayRows = await pgDb.select().from(days).where(eq(days.userId, userId));
    expect(dayRows).toHaveLength(0);
  });

  it('creates 5 ordered default sections once per user/date and isolates different users and dates', async () => {
    const now = new Date();
    await pgDb.insert(userTable).values([
      {
        id: 'user-1',
        name: 'User One',
        email: 'u1@example.com',
        emailVerified: false,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'user-2',
        name: 'User Two',
        email: 'u2@example.com',
        emailVerified: false,
        createdAt: now,
        updatedAt: now,
      },
    ]);

    const first = await ensureDay(pgDb, 'user-1', '2026-12-22', { title: 'Day 1' });
    const repeated = await ensureDay(pgDb, 'user-1', '2026-12-22', { title: 'Ignored' });
    const otherDate = await ensureDay(pgDb, 'user-1', '2026-12-23', { title: 'Day 2' });
    const otherUser = await ensureDay(pgDb, 'user-2', '2026-12-22', { title: 'User 2 Day' });

    expect(repeated.id).toBe(first.id);
    expect(repeated.title).toBe('Day 1');
    expect(first.sections.map((s) => s.sectionType)).toEqual([
      'learning',
      'work',
      'memories',
      'media',
      'journal',
    ]);
    expect(repeated.sections).toHaveLength(5);
    expect(otherDate.id).not.toBe(first.id);
    expect(otherUser.id).not.toBe(first.id);
    expect(otherUser.sections).toHaveLength(5);
  });
});
