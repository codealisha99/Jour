import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { createDb, user, session, account, verification } from '@jour/database';

export interface AuthEnv {
  DB: D1Database;
  BETTER_AUTH_SECRET: string;
  BETTER_AUTH_URL: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  WEB_ORIGIN?: string;
}

export function createAuth(env: AuthEnv) {
  const db = createDb(env.DB);

  const socialProviders =
    env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET
      ? {
          google: {
            clientId: env.GOOGLE_CLIENT_ID,
            clientSecret: env.GOOGLE_CLIENT_SECRET,
          },
        }
      : undefined;

  return betterAuth({
    database: drizzleAdapter(db, {
      provider: 'sqlite',
      schema: {
        user,
        session,
        account,
        verification,
      },
    }),
    secret: env.BETTER_AUTH_SECRET,
    baseURL: env.BETTER_AUTH_URL,
    trustedOrigins: env.WEB_ORIGIN ? [env.WEB_ORIGIN] : ['http://localhost:5173'],
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 8,
    },
    socialProviders,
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
