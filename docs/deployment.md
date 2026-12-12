# JOUR Deployment & Migration Runbook

## 1. Production Architecture

- **Frontend:** Vercel (`apps/web`, React + Vite + TypeScript)
- **Backend API:** Cloudflare Workers (`apps/api`, Hono)
- **Database:** Neon PostgreSQL (`drizzle-orm/neon-http`)
- **Object Storage:** Cloudflare R2 (`MEDIA_BUCKET` binding)
- **Authentication:** Better Auth (`provider: 'pg'`, `HttpOnly` cookies)

> **Verification Boundary:** Local `pnpm test` validates against `@electric-sql/pglite` (in-process PostgreSQL 16 WASM) and an in-memory R2 shim. Live Neon PostgreSQL connectivity, Cloudflare R2 buckets, and cross-origin browser cookies must be verified in **staging** before production cutover.

---

## 2. Environment Variables & Secrets

### Cloudflare Worker Secrets (`apps/api`, configured separately per environment)
Set via `pnpm --filter @jour/api exec wrangler secret put <KEY> [--env staging] --config wrangler.toml`:

| Variable | Required | Purpose |
|---|---|---|
| `DATABASE_URL` | Yes | Neon PostgreSQL connection string (`?sslmode=require`) |
| `BETTER_AUTH_SECRET` | Yes | 32+ char random secret for Better Auth & media HMAC tokens |
| `BETTER_AUTH_URL` | Yes | Public URL of this Worker (e.g. `https://api.jour.com`) |
| `WEB_ORIGIN` | Yes | Comma-separated allowed frontend origins (e.g. `https://app.jour.com`) |
| `COOKIE_DOMAIN` | Subdomains only | Set to parent domain (e.g. `.jour.com`) **only** when frontend and API share that parent domain (`app.jour.com` + `api.jour.com`). Leave **unset** on `*.vercel.app` / `*.workers.dev`. |
| `GOOGLE_CLIENT_ID` | Optional | Google OAuth client ID (callback: `<BETTER_AUTH_URL>/api/auth/callback/google`) |
| `GOOGLE_CLIENT_SECRET` | Optional | Google OAuth client secret |

### Vercel Frontend Environment Variables (`apps/web`)
- `VITE_API_URL`: Public URL of the Cloudflare Worker API for each environment (Preview/Staging vs. Production). Leave empty in local Vite dev.

---

## 3. Staging Deployment Sequence

1. **Neon Staging Branch:** Create a `staging` branch in Neon and apply the PostgreSQL migration:
   ```bash
   psql "$STAGING_DATABASE_URL" -f packages/database/migrations-pg/0000_striped_nebula.sql
   ```
2. **Cloudflare R2 Staging Bucket:** Enable R2 in the Cloudflare Dashboard, then create:
   ```bash
   pnpm --filter @jour/api exec wrangler r2 bucket create jour-media-staging
   ```
3. **Staging Worker Secrets & Deploy:**
   ```bash
   pnpm --filter @jour/api exec wrangler secret put DATABASE_URL --env staging --config wrangler.toml
   pnpm --filter @jour/api exec wrangler secret put BETTER_AUTH_SECRET --env staging --config wrangler.toml
   pnpm --filter @jour/api exec wrangler secret put BETTER_AUTH_URL --env staging --config wrangler.toml
   pnpm --filter @jour/api exec wrangler secret put WEB_ORIGIN --env staging --config wrangler.toml
   pnpm --filter @jour/web build
   pnpm --filter @jour/api exec wrangler deploy --env staging --config wrangler.toml
   ```
4. **Vercel Preview/Staging:** Set `VITE_API_URL` to the staging Worker URL and deploy `apps/web`.

---

## 4. Cloudflare Workers Git Integration Settings

- **Project Type:** Cloudflare Worker (not Pages)
- **Root Directory:** `/` (repository root)
- **Build Command:**
  - While `[assets] directory = "../web/dist"` remains in `apps/api/wrangler.toml`: `pnpm install --frozen-lockfile && pnpm --filter @jour/web build`
  - If Vercel serves the frontend exclusively and `[assets]` is removed from `wrangler.toml`: `pnpm install --frozen-lockfile` (no frontend build needed for the API Worker)
- **Deploy Command:** `pnpm --filter @jour/api exec wrangler deploy --env staging --config apps/api/wrangler.toml` (for staging) or `--config apps/api/wrangler.toml` (for production)
- **Branch Safety:** Do **not** auto-deploy `main` to production Workers until staging validation passes.

---

## 5. D1 Status, Migration & Rollback Strategy

- **Current D1 Status:** `apps/api/wrangler.toml` retains `[[d1_databases]]` with placeholder `database_id = "00000000-0000-0000-0000-000000000000"`, and `wrangler d1 list` currently returns 0 D1 databases on the account. That placeholder is **not** a live rollback database.
- **If migrating an existing D1 database:**
  1. Export a D1 backup before cutover.
  2. Apply `packages/database/migrations-pg/0000_striped_nebula.sql` to production Neon.
  3. Run dry-run and live ETL (`packages/database/src/migrate-d1-to-pg.ts`), which verifies topological FK integrity and exact target PK presence (failing on any silent unique-key conflict).
- **Post-Cutover Rollback (preserving Neon writes):**
  - Once production writes hit Neon, reverting to an old D1 snapshot would lose new Neon writes. Use **Neon Point-in-Time Recovery (PITR) / branch restore** for database recovery and `wrangler rollback` for Worker code rollback.
