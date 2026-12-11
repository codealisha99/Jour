import type { MiddlewareHandler } from 'hono';
import { createPgDb, createPgPool } from '@jour/database/pg';
import type { AppEnv } from '../types.js';

/**
 * Attaches a per-request PostgreSQL Drizzle instance (`PgDatabase`) to Hono context
 * and ensures the Neon serverless Pool is cleanly closed after the response finishes.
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

  const pool = createPgPool(c.env.DATABASE_URL);
  const db = createPgDb(pool);
  c.set('db', db);

  try {
    await next();
  } finally {
    try {
      c.executionCtx.waitUntil(pool.end());
    } catch {
      // Fallback for non-Worker test environments without executionCtx
      await pool.end();
    }
  }
};
