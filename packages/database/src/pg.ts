import { neon } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-http';
import { drizzle as drizzlePglite } from 'drizzle-orm/pglite';
import type { PgDatabase as DrizzlePgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';
import * as schema from './schema-pg/index';

export function createPgDb(connectionString: string): PgDatabase {
  const sqlClient = neon(connectionString);
  return drizzle(sqlClient, { schema }) as unknown as PgDatabase;
}

export function createPglitePgDb(client: unknown): PgDatabase {
  return drizzlePglite(client as never, {
    schema,
  }) as unknown as PgDatabase;
}

export { and as pgAnd, eq as pgEq } from 'drizzle-orm';
export type PgDatabase = DrizzlePgDatabase<PgQueryResultHKT, typeof schema>;
export * from './schema-pg/index';
