import type { AuthEnv } from '@jour/auth';
import type { PgDatabase } from '@jour/database/pg';

export interface AppBindings extends AuthEnv {
  MEDIA_BUCKET: R2Bucket;
  ASSETS?: Fetcher;
  ENVIRONMENT?: string;
  STORAGE_BUDGET_BYTES?: string;
  R2_ACCOUNT_ID?: string;
  R2_ACCESS_KEY_ID?: string;
  R2_SECRET_ACCESS_KEY?: string;
  R2_BUCKET_NAME?: string;
  __TEST_PG_DB?: PgDatabase;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  image?: string | null;
  username?: string | null;
  bio?: string | null;
  isPublicProfile?: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface AuthSession {
  id: string;
  userId: string;
  token: string;
  expiresAt: Date;
}

export interface AppVariables {
  db: PgDatabase;
  user: AuthUser;
  session: AuthSession;
}

export interface AppEnv {
  Bindings: AppBindings;
  Variables: AppVariables;
}
