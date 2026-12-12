import { resolve } from 'node:path';
import Database from 'better-sqlite3';
import { drizzle as drizzleSqlite } from 'drizzle-orm/better-sqlite3';
import * as d1Schema from './schema/index.js';
import { createPgDb } from './pg.js';
import { migrateD1ToPg } from './d1-to-pg.js';

/**
 * CLI script to migrate an exported SQLite / local D1 database file into Neon PostgreSQL.
 *
 * Usage:
 *   DATABASE_URL="postgres://..." SQLITE_PATH="./d1-backup.sqlite" node --experimental-strip-types packages/database/src/migrate-d1-to-pg.ts [--dry-run]
 */
async function main() {
  const sqlitePath = process.env.SQLITE_PATH;
  const databaseUrl = process.env.DATABASE_URL;
  const dryRun = process.argv.includes('--dry-run');

  if (!sqlitePath || !databaseUrl) {
    console.error('Error: SQLITE_PATH and DATABASE_URL environment variables are required.');
    process.exit(1);
  }

  const sqlite = new Database(resolve(process.cwd(), sqlitePath), { readonly: true });
  const sourceDb = drizzleSqlite(sqlite, { schema: d1Schema }) as unknown as Parameters<
    typeof migrateD1ToPg
  >[0];
  const targetDb = createPgDb(databaseUrl);

  try {
    const report = await migrateD1ToPg(sourceDb, targetDb, { dryRun });
    console.log(JSON.stringify(report, null, 2));
    if (!report.verified) {
      process.exitCode = 1;
    }
  } finally {
    sqlite.close();
  }
}

void main();
