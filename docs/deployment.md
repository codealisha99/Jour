# JOUR Deployment & Migration Runbook

## 1. Production Architecture

- **Frontend:** Vercel (`apps/web`, React + Vite + TypeScript)
- **Backend API:** Cloudflare Workers (`apps/api`, Hono)
- **Database:** Neon PostgreSQL (`drizzle-orm/neon-http`)
- **Object Storage:** Cloudflare R2 (`MEDIA_BUCKET` binding)
- **Authentication:** Better Auth (`provider: 'pg'`, `HttpOnly` cookies)

---

## 2. Environment Variables & Secrets

### Cloudflare Worker Secrets (`apps/api`, per environment)
Set via `npx wrangler secret put <KEY> [--env staging] --config apps/api/wrangler.toml`:

| Variable | Required | Purpose |
|---|---|---|
| `DATABASE_URL` | Yes | Neon PostgreSQL connection string (`?sslmode=require`) |
| `BETTER_AUTH_SECRET` | Yes | 32+ char random secret for Better Auth & media HMAC tokens |
| `BETTER_AUTH_URL` | Yes | Public URL of this Worker (e.g. `https://api.jour.com`) |
| `WEB_ORIGIN` | Yes | Comma-separated allowed frontend origins (e.g. `https://app.jour.com`) |
| `COOKIE_DOMAIN` | Cross-subdomain | Parent domain for cookies (e.g. `.jour.com`) when frontend & API are on subdomains |
| `GOOGLE_CLIENT_ID` | Optional | Google OAuth client ID (callback: `<BETTER_AUTH_URL>/api/auth/callback/google`) |
| `GOOGLE_CLIENT_SECRET` | Optional | Google OAuth client secret |

### Vercel Frontend Environment Variables (`apps/web`)
- `VITE_API_URL`: Public URL of the Cloudflare Worker API (e.g. `https://api-staging.jour.com` for Preview, `https://api.jour.com` for Production). Leave empty in local Vite dev.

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
   pnpm --filter @jour/api exec wrangler secret put COOKIE_DOMAIN --env staging --config wrangler.toml
   pnpm --filter @jour/web build
   pnpm --filter @jour/api exec wrangler deploy --env staging --config wrangler.toml
   ```
4. **Vercel Preview/Staging:** Set `VITE_API_URL` to the staging Worker URL and deploy `apps/web`.

---

## 4. Cloudflare Workers Git Integration Settings

- **Project Type:** Cloudflare Worker (not Pages)
- **Root Directory:** `/` (repository root)
- **Build Command:** `pnpm install --frozen-lockfile && pnpm --filter @jour/web build`
- **Deploy Command:** `pnpm --filter @jour/api exec wrangler deploy --config wrangler.toml` (or `--env staging` for staging branch)

---

## 5. D1-to-Neon Data Migration & Production Cutover

1. **Backup D1:** Export production D1 before any migration.
2. **Apply PG Schema to Production Neon:**
   ```bash
   psql "$PROD_DATABASE_URL" -f packages/database/migrations-pg/0000_striped_nebula.sql
   ```
3. **Dry-Run & Execute ETL (if D1 has existing rows):**
   ```bash
   DATABASE_URL="$PROD_DATABASE_URL" SQLITE_PATH="./d1-backup.sqlite" \
     node --experimental-strip-types packages/database/src/migrate-d1-to-pg.ts --dry-run
   DATABASE_URL="$PROD_DATABASE_URL" SQLITE_PATH="./d1-backup.sqlite" \
     node --experimental-strip-types packages/database/src/migrate-d1-to-pg.ts
   ```
   The script imports in topological FK order (`user` -> `session`/`account`/`verification`/`days`/`tags` -> `sections`/`day_tags`/`shares` -> `notes`/`media`), uses `ON CONFLICT DO NOTHING` (never overwriting existing PG rows), and outputs per-table verification counts without logging secrets.
4. **Cutover & Rollback:** Deploy production Worker (`wrangler deploy --config wrangler.toml`), set Vercel `VITE_API_URL` to production Worker URL, run smoke tests. **Retain the D1 database untouched** during burn-in; to roll back, redeploy the prior Worker version or revert `VITE_API_URL`.
