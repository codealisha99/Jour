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
- **Build Command:** `pnpm run build`
- **Deploy Command:** `pnpm run deploy` (or `pnpm run deploy:staging` for staging)
- **Preview Command:** `pnpm run preview` (runs `wrangler versions upload --config wrangler.toml`; `npx wrangler preview` is not a valid Workers Builds preview command)
- **Branch Safety:** Do **not** auto-deploy `main` to production Workers until staging validation passes.

---

## 5. D1 Status, Migration & Rollback Strategy

- **Current D1 Status:** The obsolete `[[d1_databases]]` placeholder binding has been removed from `apps/api/wrangler.toml`, and both `apps/api` and `@jour/auth` run exclusively on Neon PostgreSQL (`wrangler d1 list` returns 0 D1 databases on the account). The legacy D1 schema and ETL utility (`@jour/database/d1-to-pg`) remain available if migrating from an exported SQLite/D1 backup.
- **If migrating an existing D1 database:**
  1. Export a D1 backup before cutover.
  2. Apply `packages/database/migrations-pg/0000_striped_nebula.sql` to production Neon.
  3. Run dry-run and live ETL (`packages/database/src/migrate-d1-to-pg.ts`), which verifies topological FK integrity and exact target PK presence (failing on any silent unique-key conflict).
- **Post-Cutover Rollback (preserving Neon writes):**
  - Once production writes hit Neon, reverting to an old D1 snapshot would lose new Neon writes. Use **Neon Point-in-Time Recovery (PITR) / branch restore** for database recovery and `wrangler rollback` for Worker code rollback.

---

## 6. Cloudflare R2 Storage & 9 GB Free-Tier Protection

- **Combined Budget (9,000,000,000 decimal bytes < 10 GB/month free tier):**
  - Production (`jour-media`): `STORAGE_BUDGET_BYTES = "8000000000"` (8 GB)
  - Staging (`jour-media-staging`): `STORAGE_BUDGET_BYTES = "1000000000"` (1 GB)
- **Migrations:** Apply both `0000_striped_nebula.sql` and `0001_ambitious_starfox.sql` (`storage_usage` + `upload_reservations`).
- **Upload Flow:**
  1. `POST /api/media/upload-url` validates MIME type, extension, `<= 50 MB` size, section ownership, and atomically reserves bytes in PostgreSQL (`413 STORAGE_QUOTA_EXCEEDED` if exhausted).
  2. When `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, and `R2_SECRET_ACCESS_KEY` Worker secrets are set, the Worker issues a short-lived (10-min) AWS SigV4 presigned `PUT` URL directly to R2 (`uploadMode: "direct-r2"`). Otherwise it falls back to Worker-proxied streaming (`PUT /api/media/upload/:token`).
  3. `POST /api/media/complete` verifies the object via `MEDIA_BUCKET.head()`, reconciles `used_bytes` against `head.size` atomically, and marks the reservation `completed` idempotently.
  4. Failed/abandoned uploads release reservations via `POST /api/media/release` or `POST /api/media/cleanup-expired`.
- **R2 Bucket CORS Policy (required on `jour-media` and `jour-media-staging` for direct browser PUTs):**
  ```json
  [
    {
      "AllowedOrigins": ["https://app.jour.com", "https://staging.jour.com", "http://localhost:5173"],
      "AllowedMethods": ["PUT", "HEAD"],
      "AllowedHeaders": ["Content-Type"],
      "ExposeHeaders": ["ETag"],
      "MaxAgeSeconds": 3600
    }
  ]
  ```
- **Monitoring:** `GET /api/media/usage` returns `environment`, `limitBytes`, `usedBytes`, `reservedBytes`, `availableBytes`, `percentUsed`, and `fileCount`, displayed in `SettingsPage`.
