import { Pool } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-serverless';
import * as schema from './schema-pg/index';

export function createPgPool(connectionString: string) {
  return new Pool({ connectionString });
}

export function createPgDb(pool: Pool) {
  return drizzle(pool, { schema });
}

export type PgDatabase = ReturnType<typeof createPgDb>;
export * from './schema-pg/index';
