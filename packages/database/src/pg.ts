import { Pool } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-serverless';
import { drizzle as drizzlePglite } from 'drizzle-orm/pglite';
import type { PgDatabase as DrizzlePgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';
import * as schema from './schema-pg/index';

export function createPgPool(connectionString: string) {
  return new Pool({ connectionString });
}

export function createPgDb(pool: Pool): PgDatabase {
  return drizzle(pool, { schema }) as unknown as PgDatabase;
}

export function createPglitePgDb(client: unknown): PgDatabase {
  return drizzlePglite(client as never, {
    schema,
  }) as unknown as PgDatabase;
}

export { and as pgAnd, eq as pgEq } from 'drizzle-orm';
export type PgDatabase = DrizzlePgDatabase<PgQueryResultHKT, typeof schema>;
export * from './schema-pg/index';
