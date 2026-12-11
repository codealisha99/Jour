import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { createDb, user, session, account, verification } from '@jour/database';
import {
  createPgDb,
  createPgPool,
  type PgDatabase,
  user as pgUser,
  session as pgSession,
  account as pgAccount,
  verification as pgVerification,
} from '@jour/database/pg';

export interface AuthEnv {
  DATABASE_URL?: string;
  DB?: D1Database;
  BETTER_AUTH_SECRET: string;
  BETTER_AUTH_URL: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  WEB_ORIGIN?: string;
  COOKIE_DOMAIN?: string;
}

export function parseTrustedOrigins(webOrigin?: string): string[] {
  if (!webOrigin) return ['http://localhost:5173'];
  const list = webOrigin
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  return list.length > 0 ? list : ['http://localhost:5173'];
}

export function createAuth(env: AuthEnv, existingPgDb?: PgDatabase) {
  const socialProviders =
    env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET
      ? {
          google: {
            clientId: env.GOOGLE_CLIENT_ID,
            clientSecret: env.GOOGLE_CLIENT_SECRET,
          },
        }
      : undefined;

  let adapter;
  if (existingPgDb) {
    adapter = drizzleAdapter(existingPgDb, {
      provider: 'pg',
      schema: {
        user: pgUser,
        session: pgSession,
        account: pgAccount,
        verification: pgVerification,
      },
    });
  } else if (env.DATABASE_URL) {
    const pool = createPgPool(env.DATABASE_URL);
    const pgDb = createPgDb(pool);
    adapter = drizzleAdapter(pgDb, {
      provider: 'pg',
      schema: {
        user: pgUser,
        session: pgSession,
        account: pgAccount,
        verification: pgVerification,
      },
    });
  } else if (env.DB) {
    const db = createDb(env.DB);
    adapter = drizzleAdapter(db, {
      provider: 'sqlite',
      schema: {
        user,
        session,
        account,
        verification,
      },
    });
  } else {
    throw new Error('Either DATABASE_URL (PostgreSQL) or DB (D1) must be configured');
  }

  const isHttps = env.BETTER_AUTH_URL.startsWith('https://');

  return betterAuth({
    database: adapter,
    secret: env.BETTER_AUTH_SECRET,
    baseURL: env.BETTER_AUTH_URL,
    trustedOrigins: parseTrustedOrigins(env.WEB_ORIGIN),
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 8,
    },
    socialProviders,
    advanced: {
      useSecureCookies: isHttps,
      ...(env.COOKIE_DOMAIN
        ? {
            crossSubDomainCookies: {
              enabled: true,
              domain: env.COOKIE_DOMAIN,
            },
          }
        : {}),
    },
    user: {
      additionalFields: {
        username: {
          type: 'string',
          required: false,
        },
        bio: {
          type: 'string',
          required: false,
        },
        isPublicProfile: {
          type: 'boolean',
          required: false,
          defaultValue: false,
        },
      },
    },
  });
}

export type AuthInstance = ReturnType<typeof createAuth>;
