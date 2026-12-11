import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../apps/api/src/index.js';
import type { AppBindings } from '../apps/api/src/types.js';
import type { DayDetailDto, DayNoteDto, DaySectionDto } from '../packages/shared/src/index.js';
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

describe('Milestone 3: Daily Journal, Sections, Notes & Tenant Isolation', () => {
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

  it('creates a day with default sections, supports notes CRUD, and persists updates', async () => {
    const cookie = await registerUser(app, env, 'Alisha', 'alisha@example.com');

    // Empty day returns null
    const emptyRes = await app.request('/api/days/2026-12-11', { headers: { Cookie: cookie } }, env);
    expect(emptyRes.status).toBe(200);
    expect(((await emptyRes.json()) as { data: null }).data).toBeNull();

    // Create day -> provisions 5 default sections
    const createRes = await app.request(
      '/api/days',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie, Origin: 'http://localhost:5173' },
        body: JSON.stringify({ date: '2026-12-11', title: 'Building JOUR' }),
      },
      env
    );
    expect(createRes.status).toBe(201);
    const created = ((await createRes.json()) as { data: DayDetailDto }).data;
    expect(created.sections).toHaveLength(5);
    expect(created.sections.map((s) => s.sectionType)).toEqual([
      'learning',
      'work',
      'memories',
      'media',
      'journal',
    ]);

    const learningSectionId = created.sections[0]!.id;

    // Add note
    const noteRes = await app.request(
      `/api/sections/${learningSectionId}/notes`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie, Origin: 'http://localhost:5173' },
        body: JSON.stringify({ content: 'Learned Cloudflare D1 + Drizzle ORM.' }),
      },
      env
    );
    expect(noteRes.status).toBe(201);
    const note = ((await noteRes.json()) as { data: DayNoteDto }).data;

    // Autosave update note
    const patchNoteRes = await app.request(
      `/api/notes/${note.id}`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Cookie: cookie, Origin: 'http://localhost:5173' },
        body: JSON.stringify({ content: 'Learned Cloudflare D1 + Drizzle ORM migrations.' }),
      },
      env
    );
    expect(patchNoteRes.status).toBe(200);

    // Add custom section
    const customSecRes = await app.request(
      '/api/days/2026-12-11/sections',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie, Origin: 'http://localhost:5173' },
        body: JSON.stringify({ sectionType: 'custom', title: 'Reading List' }),
      },
      env
    );
    expect(customSecRes.status).toBe(201);
    const customSec = ((await customSecRes.json()) as { data: DaySectionDto }).data;

    // Verify full day reload
    const reloadRes = await app.request('/api/days/2026-12-11', { headers: { Cookie: cookie } }, env);
    const reloaded = ((await reloadRes.json()) as { data: DayDetailDto }).data;
    expect(reloaded.sections).toHaveLength(6);
    expect(reloaded.sections[0]!.notes[0]!.content).toContain('migrations');

    // Delete note & section
    const delNoteRes = await app.request(
      `/api/notes/${note.id}`,
      { method: 'DELETE', headers: { Cookie: cookie, Origin: 'http://localhost:5173' } },
      env
    );
    expect(delNoteRes.status).toBe(200);

    const delSecRes = await app.request(
      `/api/sections/${customSec.id}`,
      { method: 'DELETE', headers: { Cookie: cookie, Origin: 'http://localhost:5173' } },
      env
    );
    expect(delSecRes.status).toBe(200);
  });

  it('enforces strict cross-user tenant isolation on days, sections, and notes', async () => {
    const cookieA = await registerUser(app, env, 'Alisha', 'alisha@example.com');
    const cookieB = await registerUser(app, env, 'Bob', 'bob@example.com');

    const createRes = await app.request(
      '/api/days',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookieA, Origin: 'http://localhost:5173' },
        body: JSON.stringify({ date: '2026-12-11', title: 'Alisha Private Day' }),
      },
      env
    );
    const dayA = ((await createRes.json()) as { data: DayDetailDto }).data;
    const secA = dayA.sections[0]!;

    const noteRes = await app.request(
      `/api/sections/${secA.id}/notes`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookieA, Origin: 'http://localhost:5173' },
        body: JSON.stringify({ content: 'Private secret' }),
      },
      env
    );
    const noteA = ((await noteRes.json()) as { data: DayNoteDto }).data;

    // User B cannot read User A's 2026-12-11 (returns null)
    const bGet = await app.request('/api/days/2026-12-11', { headers: { Cookie: cookieB } }, env);
    expect(bGet.status).toBe(200);
    expect(((await bGet.json()) as { data: null }).data).toBeNull();

    // User B cannot update or delete User A's section or note
    const bPatchSec = await app.request(
      `/api/sections/${secA.id}`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Cookie: cookieB, Origin: 'http://localhost:5173' },
        body: JSON.stringify({ title: 'Hacked' }),
      },
      env
    );
    expect(bPatchSec.status).toBe(404);

    const bPatchNote = await app.request(
      `/api/notes/${noteA.id}`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Cookie: cookieB, Origin: 'http://localhost:5173' },
        body: JSON.stringify({ content: 'Hacked' }),
      },
      env
    );
    expect(bPatchNote.status).toBe(404);

    const bDeleteNote = await app.request(
      `/api/notes/${noteA.id}`,
      { method: 'DELETE', headers: { Cookie: cookieB, Origin: 'http://localhost:5173' } },
      env
    );
    expect(bDeleteNote.status).toBe(404);
  });
});
