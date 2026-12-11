import type { MiddlewareHandler } from 'hono';
import { createAuth } from '@jour/auth';
import type { AppEnv } from '../types.js';

export const requireAuth: MiddlewareHandler<AppEnv> = async (c, next) => {
  const auth = createAuth(c.env, c.get('db'));
  const result = await auth.api.getSession({
    headers: c.req.raw.headers,
  });

  if (!result || !result.session || !result.user) {
    return c.json(
      {
        error: {
          code: 'UNAUTHORIZED',
          message: 'Authentication required',
        },
      },
      401
    );
  }

  c.set('user', result.user as AppEnv['Variables']['user']);
  c.set('session', result.session as AppEnv['Variables']['session']);
  await next();
};
