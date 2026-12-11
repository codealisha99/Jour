import type { MiddlewareHandler } from 'hono';
import type { AppEnv } from '../types.js';

interface RateLimitOptions {
  bucket: string;
  limit: number;
  windowMs: number;
  methods?: string[];
}

interface WindowCounter {
  count: number;
  resetAt: number;
}

const isolateStore = new Map<string, WindowCounter>();

export function resetRateLimitStoreForTests() {
  isolateStore.clear();
}

export function rateLimit(options: RateLimitOptions): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    if (options.methods && !options.methods.includes(c.req.method)) {
      await next();
      return;
    }

    // Use Cloudflare's trusted CF-Connecting-IP (never arbitrary X-Forwarded-For)
    const clientIp = c.req.header('CF-Connecting-IP') || 'local-client';
    const key = `${options.bucket}:${clientIp}`;

    const now = Date.now();
    const existing = isolateStore.get(key);
    let current: WindowCounter;

    if (!existing || now >= existing.resetAt) {
      current = { count: 1, resetAt: now + options.windowMs };
      isolateStore.set(key, current);
    } else {
      existing.count += 1;
      current = existing;
    }

    const remaining = Math.max(0, options.limit - current.count);
    c.header('X-RateLimit-Limit', String(options.limit));
    c.header('X-RateLimit-Remaining', String(remaining));

    if (current.count > options.limit) {
      const retryAfterSec = Math.max(1, Math.ceil((current.resetAt - now) / 1000));
      c.header('Retry-After', String(retryAfterSec));
      return c.json(
        {
          error: {
            code: 'RATE_LIMITED',
            message: 'Too many requests. Please try again shortly.',
          },
        },
        429
      );
    }

    await next();
  };
}
