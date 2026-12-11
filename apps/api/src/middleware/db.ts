import type { MiddlewareHandler } from 'hono';
import { createPgDb } from '@jour/database/pg';
import type { AppEnv } from '../types.js';

/**
 * Attaches a stateless per-request Neon HTTP Drizzle instance (`PgDatabase`)
 * to Hono context.
 */
export const withDatabase: MiddlewareHandler<AppEnv> = async (c, next) => {
  if (c.env.__TEST_PG_DB) {
    c.set('db', c.env.__TEST_PG_DB);
    await next();
    return;
  }

  if (!c.env.DATABASE_URL) {
    return c.json(
      {
        error: {
          code: 'CONFIGURATION_ERROR',
          message: 'DATABASE_URL is not configured for PostgreSQL',
        },
      },
      500
    );
  }

  c.set('db', createPgDb(c.env.DATABASE_URL));
  await next();
};
