import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createPglitePgDb, type PgDatabase } from '../../packages/database/src/pg.js';

/**
 * Creates an in-memory PostgreSQL 16 instance via PGlite and applies
 * all Drizzle PostgreSQL migrations.
 */
export async function createTestPg(): Promise<{
  db: PgDatabase;
  pglite: PGlite;
  close: () => Promise<void>;
}> {
  const pglite = new PGlite();

  const migrationSql = readFileSync(
    resolve(process.cwd(), 'packages/database/migrations-pg/0000_striped_nebula.sql'),
    'utf8'
  );

  const statements = migrationSql
    .split('--> statement-breakpoint')
    .map((s) => s.trim())
    .filter(Boolean);

  for (const stmt of statements) {
    await pglite.exec(stmt);
  }

  const db = createPglitePgDb(pglite);

  return {
    db,
    pglite,
    close: async () => {
      await pglite.close();
    },
  };
}
