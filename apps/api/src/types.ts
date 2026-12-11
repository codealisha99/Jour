import type { AuthEnv } from '@jour/auth';

export interface AppBindings extends AuthEnv {
  MEDIA_BUCKET: R2Bucket;
  ASSETS?: Fetcher;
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
  user: AuthUser;
  session: AuthSession;
}

export interface AppEnv {
  Bindings: AppBindings;
  Variables: AppVariables;
}
