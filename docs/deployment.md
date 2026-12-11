# JOUR Deployment & Local Development Guide

## Local Development

1. Install dependencies:
   ```bash
   pnpm install
   ```
2. Copy `apps/api/.dev.vars.example` to `apps/api/.dev.vars` and set `BETTER_AUTH_SECRET` (32+ random characters) and optional Google OAuth credentials.
3. Apply D1 migrations locally:
   ```bash
   pnpm db:migrate:local
   ```
4. Start the Hono Cloudflare Worker API (`http://localhost:8787`) and Vite frontend (`http://localhost:5173`):
   ```bash
   pnpm dev:api
   pnpm dev:web
   ```

## Production Deployment (Cloudflare Workers + D1 + R2)

1. Create the D1 database and R2 bucket in Cloudflare:
   ```bash
   npx wrangler d1 create jour-db
   npx wrangler r2 bucket create jour-media
   ```
2. Update `database_id` in `apps/api/wrangler.toml` with the ID returned by `wrangler d1 create`.
3. Apply D1 migrations to production:
   ```bash
   npx wrangler d1 migrations apply jour-db --remote --config apps/api/wrangler.toml
   ```
4. Set production secrets:
   ```bash
   npx wrangler secret put BETTER_AUTH_SECRET --config apps/api/wrangler.toml
   npx wrangler secret put BETTER_AUTH_URL --config apps/api/wrangler.toml
   npx wrangler secret put WEB_ORIGIN --config apps/api/wrangler.toml
   npx wrangler secret put GOOGLE_CLIENT_ID --config apps/api/wrangler.toml
   npx wrangler secret put GOOGLE_CLIENT_SECRET --config apps/api/wrangler.toml
   ```
5. Build the frontend SPA and deploy the unified Worker:
   ```bash
   pnpm --filter @jour/web build
   pnpm --filter @jour/api deploy
   ```

## Security & Rate Limiting Notes

- **Static Assets & SPA Routing:** `apps/api/wrangler.toml` uses `run_worker_first = true` with `binding = "ASSETS"` and `not_found_handling = "single-page-application"`. `/api/*` routes are handled by Hono, and all other routes delegate to `env.ASSETS.fetch`.
- **Rate Limiting:** `apps/api/src/middleware/rate-limit.ts` enforces sliding-window limits keyed by `CF-Connecting-IP` on `/api/auth/*` (20 POST/min), `/api/media/*` (30 POST/PUT/min), and `/api/public/*` (120 GET/min). For multi-POP global enforcement in production, configure Cloudflare WAF Rate Limiting rules or `[[ratelimits]]` bindings in `wrangler.toml`.
