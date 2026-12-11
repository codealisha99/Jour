import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { createAuth, parseTrustedOrigins } from '@jour/auth';
import type { AppEnv } from './types.js';
import { withDatabase } from './middleware/db.js';
import { accountRoutes } from './routes/account.js';
import { calendarRoutes } from './routes/calendar.js';
import { daysRoutes } from './routes/days.js';
import { sectionsRoutes } from './routes/sections.js';
import { notesRoutes } from './routes/notes.js';
import { mediaRoutes } from './routes/media.js';
import { dayTagsRoutes, searchRoutes, tagsRoutes } from './routes/search.js';
import { publicRoutes, sharesRoutes } from './routes/shares.js';
import { rateLimit } from './middleware/rate-limit.js';

export function createApp() {
  const app = new Hono<AppEnv>();

  app.use('/api/*', async (c, next) => {
    const allowedOrigins = parseTrustedOrigins(c.env.WEB_ORIGIN);
    const corsMiddleware = cors({
      origin: (requestOrigin) => {
        if (!requestOrigin) return allowedOrigins[0] ?? 'http://localhost:5173';
        return allowedOrigins.includes(requestOrigin) ? requestOrigin : '';
      },
      allowHeaders: ['Content-Type', 'Authorization'],
      allowMethods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
      credentials: true,
    });
    return corsMiddleware(c, next);
  });

  app.get('/api/health', (c) => {
    return c.json({
      data: {
        status: 'ok',
        service: 'jour-api',
        timestamp: new Date().toISOString(),
      },
    });
  });

  app.use('/api/*', withDatabase);

  app.use(
    '/api/auth/*',
    rateLimit({ bucket: 'auth', limit: 20, windowMs: 60_000, methods: ['POST'] })
  );
  app.use(
    '/api/media/*',
    rateLimit({ bucket: 'media', limit: 30, windowMs: 60_000, methods: ['POST', 'PUT'] })
  );
  app.use(
    '/api/public/*',
    rateLimit({ bucket: 'public', limit: 120, windowMs: 60_000, methods: ['GET'] })
  );

  app.on(['POST', 'GET'], '/api/auth/*', (c) => {
    const auth = createAuth(c.env, c.get('db'));
    return auth.handler(c.req.raw);
  });

  app.route('/api/account', accountRoutes);
  app.route('/api/calendar', calendarRoutes);
  app.route('/api/days', daysRoutes);
  app.route('/api/days', dayTagsRoutes);
  app.route('/api/sections', sectionsRoutes);
  app.route('/api/notes', notesRoutes);
  app.route('/api/media', mediaRoutes);
  app.route('/api/tags', tagsRoutes);
  app.route('/api/search', searchRoutes);
  app.route('/api/shares', sharesRoutes);
  app.route('/api/public', publicRoutes);

  app.notFound((c) => {
    if (!c.req.path.startsWith('/api/') && c.env.ASSETS) {
      return c.env.ASSETS.fetch(c.req.raw);
    }
    return c.json(
      {
        error: {
          code: 'NOT_FOUND',
          message: `Route not found: ${c.req.method} ${c.req.path}`,
        },
      },
      404
    );
  });

  app.onError((err, c) => {
    console.error('Unhandled API error:', err);
    return c.json(
      {
        error: {
          code: 'INTERNAL_ERROR',
          message: 'An unexpected error occurred',
        },
      },
      500
    );
  });

  return app;
}

const app = createApp();
export default app;
