# JOUR: Personal Engineering Textbook & Architecture Deep-Dive

**Repository:** `codealisha99/Jour` · **Branch:** `main` · **HEAD:** `bd7cc5359e3f1078f1db52821aa94a0aa9c78a56` (`bd7cc53`)  
**Scope:** Read-only engineering textbook & audit. Every file path, symbol, commit hash, SQL query, and test result is verified against the repository. Planned/unverified items are explicitly labeled.

---

## 0. Verified Baseline & Repository State

| Check | Status | Evidence |
|---|---|---|
| Branch & Sync | `main` @ `bd7cc53` (matches `origin/main`) | `git rev-parse HEAD`, `git log -n 25 --oneline` |
| TypeScript (`pnpm -r typecheck`) | PASS (all 5 workspace packages) | `@jour/shared`, `@jour/database`, `@jour/web`, `@jour/auth`, `@jour/api` |
| Linter (`pnpm lint`) | PASS (0 errors) | `eslint .` |
| Frontend Build (`pnpm --filter @jour/web build`) | PASS (`387.59 kB` JS bundle) | `vite build` |
| Worker Dry-Run (`wrangler deploy --dry-run`) | PASS (`2882.52 KiB` / `518.13 KiB` gzip) | `apps/api/wrangler.toml` |
| Automated Tests (`pnpm test`) | PASS (10 files, 29 tests) | `vitest run` using `@electric-sql/pglite` + `r2-shim.ts` |
| Live Neon / Cloudflare Staging | **NOT VERIFIED** | No live `DATABASE_URL` or deployed Worker in this environment |
| D1-to-Neon Data Migration Tooling | **NOT IMPLEMENTED** | 0 ETL/reconciliation scripts in repository |

---

## Chapter 1: What Happens When You Open Jour? (Architecture Before Technologies)

### A. The Problem
When you open a web app like Jour (*"Every day, a story."*), you want to see your calendar, click a date, write notes, upload photos, and know those memories will still be there next year—even if you switch laptops or close the browser.

### B. Building Intuition
Think of Jour like a **personal library with a front desk, a reading room, a filing cabinet, and a photo vault**:
- **Frontend (The Reading Room):** The visual pages in your browser where you click dates and type notes.
- **Backend / API (The Front Desk):** The gatekeeper that checks your ID badge, validates your request, and coordinates where things are stored.
- **Database (The Filing Cabinet):** Structured drawers holding users, dates, sections, notes, and tags.
- **Object Storage (The Photo Vault):** A warehouse for large binary files (photos, videos, PDFs).
- **Authentication Provider:** The security desk that verifies passwords/Google logins and issues session badges.
- **Hosting Provider & Runtime:** The building and electricity running the frontend (Vercel CDN) and backend (Cloudflare Workers V8 isolates).

### C. Tracing a User's Journey Through Jour
1. You open `/` (`LandingPage.tsx`) → if logged in, you navigate to `/calendar` (`CalendarPage.tsx`).
2. `CalendarPage` asks the API (`GET /api/calendar/2026/12`) which dates have entries.
3. You click a date (`/day/2026-12-20`) → `DayPage.tsx` calls `GET /api/days/2026-12-20`. If untouched, it returns `null` (no empty clutter!). The moment you type a title or note, the API calls `ensureDay()` to create the day and its 5 default compartments (*Learning*, *Work & Projects*, *Memories*, *Photos & Videos*, *Personal Journal*).
4. You attach a photo (`MediaGallery.tsx`) → the API signs an upload token, streams your file into Cloudflare R2, and saves metadata in PostgreSQL.
5. You search (`SearchPage.tsx`) or share a day (`PublicSharePage.tsx`) with revocable tokens or a `/u/:username` profile.

```mermaid
flowchart LR
  Browser["Browser (React SPA on Vercel - proposed app.jour.com)"]
  Worker["Cloudflare Worker (Hono API - proposed api.jour.com)"]
  Neon["Neon PostgreSQL (Relational Data via HTTP fetch)"]
  R2["Cloudflare R2 (Binary Media via MEDIA_BUCKET binding)"]

  Browser -->|"1. HTTPS + Session Cookie (credentials: include)"| Worker
  Worker -->|"2. Stateless HTTPS SQL Queries"| Neon
  Worker -->|"3. Streamed Put/Get/Delete"| R2
```

> **Important Distinction:** Today, `apps/api/wrangler.toml` bundles `[assets]` (`../web/dist`) so the Worker can serve both SPA and API on one origin. Our **target production split** hosts `apps/web` on Vercel (`app.jour.com`) and `apps/api` on Cloudflare Workers (`api.jour.com`).

### Feature-to-Architecture Mapping (Verified)

| Feature | Frontend (`apps/web/src`) | API Route (`apps/api/src/routes`) | Service (`apps/api/src/services`) | Storage |
|---|---|---|---|---|
| **Auth** | `LoginPage.tsx`, `RegisterPage.tsx`, `authClient` | `POST/GET /api/auth/*` (`index.ts:58`) | Better Auth (`packages/auth/src/index.ts`) | `user`, `account`, `session` (PG) |
| **Calendar** | `CalendarPage.tsx`, `MonthGrid.tsx` | `calendar.ts` (`/api/calendar/...`) | `getCalendarMonth`, `getCalendarYear` (`calendar.ts`) | `days`, `sections`, `notes`, `media` |
| **Daily Journal** | `DayPage.tsx` | `days.ts`, `sections.ts`, `notes.ts` | `ensureDay`, `createNote`, `updateNote` (`journal.ts`) | `days`, `sections`, `notes` |
| **Media** | `MediaGallery.tsx` | `media.ts` (`/upload-url`, `/upload/:token`, `/complete`) | `createUploadToken`, `recordCompletedMedia` (`media.ts`) | R2 `MEDIA_BUCKET` + `media` table |
| **Search & Tags** | `SearchPage.tsx`, `DayPage.tsx` | `search.ts` (`/api/search`, `/api/tags`) | `searchJournal`, `attachTagToDay` (`search.ts`) | `days`, `sections`, `notes`, `tags`, `day_tags` |
| **Sharing** | `PublicSharePage.tsx`, `SettingsPage.tsx` | `shares.ts` (`/api/shares`, `/api/public`) | `createShare`, `resolvePublicShareByToken` (`sharing.ts`) | `shares`, `user`, `sections`, `media` |
| **Account Delete** | `SettingsPage.tsx` | `DELETE /api/account` (`account.ts:102`) | `deleteR2KeysSafely` + `delete(userTable)` | R2 + `user` cascade |

### Personal Study Mode — Chapter 1
- **What we learned:** Jour separates visual UI (React), request validation/auth (Hono Worker), structured state (Neon PG), and binary blobs (R2).
- **Explain it back:** Trace what happens when a user clicks an empty calendar date vs. types their first note on that date.
- **Think like an engineer:** Why doesn't `GET /api/days/2026-12-20` create a database row immediately when a user just views an empty day?
- **Check your understanding:** (1) What is the difference between an API and a database? (2) Why not let the browser talk directly to PostgreSQL? (3) Where are passwords stored? (4) What happens if R2 is down when a user saves a text note? (5) Which two hosting platforms are in Jour's target architecture?
  <details><summary>Answers</summary>1. API enforces auth/validation over HTTP; DB stores/queries data. 2. Browser cannot hold DB secrets or enforce tenant isolation safely. 3. `account.password` (hashed via `scrypt`). 4. Text notes still save in PG; only media upload/download fails. 5. Vercel (frontend) + Cloudflare Workers (backend).</details>

---

## Chapter 2: Relational Databases From Scratch (Using Jour's Data)

### A. The Problem
Why can't we store users' journals in JavaScript objects or a single JSON file? Because in-memory objects vanish when a Worker restarts, two concurrent users overwriting one JSON file would corrupt data, and searching 10,000 notes by tag would require scanning every byte.

### B. Building Intuition & Core Concepts
A **relational database** organizes data into **tables** (like spreadsheets) with typed **columns** and individual **rows** (records):
- **Primary Key (PK):** A unique ID for every row (`id text PRIMARY KEY`, e.g., UUID).
- **Foreign Key (FK):** A column pointing to another table's PK, enforcing **referential integrity** (you cannot create a note for a non-existent section).
- **Relationships in Jour:**
  - **One-to-Many (1:N):** One `user` owns many `days`; one `day` has many `sections`; one `section` has many `notes`.
  - **Many-to-Many (M:N):** A `day` can have many `tags`, and a `tag` can apply to many `days`—modeled via the `day_tags` join table with composite PK `(day_id, tag_id)`.
- **Cascading Deletes:** `ON DELETE CASCADE` automatically deletes child `sections`/`notes` when a `day` is deleted. Conversely, `media.section_id` uses `ON DELETE SET NULL` so deleting a section keeps the photo attached to the day.
- **Constraints & Indexes:** `UNIQUE(user_id, date)` on `days` guarantees one container per user per date; B-tree indexes (`days_user_id_idx`, `sections_day_id_idx`) let Postgres jump straight to a user's rows without a full table scan.

```mermaid
erDiagram
  user ||--o{ session : has
  user ||--o{ account : has
  user ||--o{ days : owns
  user ||--o{ tags : owns
  user ||--o{ media : owns
  user ||--o{ shares : creates
  days ||--o{ sections : contains
  days ||--o{ day_tags : tagged
  tags ||--o{ day_tags : labels
  days ||--o{ media : attaches
  sections ||--o{ notes : holds
  sections ||--o{ media : groups
  days ||--o{ shares : published_by
```

### Jour's 11 Tables (`packages/database/src/schema-pg/`)
1. `user` (`auth.ts`): `id`, `name`, `email` (unique), `email_verified` (`boolean`), `username` (unique), `bio`, `is_public_profile` (`boolean`), `created_at`, `updated_at`.
2. `session` (`auth.ts`): `id`, `token` (unique), `expires_at`, `user_id` (FK→`user` cascade), `ip_address`, `user_agent`.
3. `account` (`auth.ts`): `id`, `account_id`, `provider_id`, `user_id` (FK→`user` cascade), `password`, OAuth tokens.
4. `verification` (`auth.ts`): `id`, `identifier`, `value`, `expires_at`.
5. `days` (`journal.ts`): `id`, `user_id` (FK→`user` cascade), `date` (`date`), `title`, `summary`. Unique `(user_id, date)`.
6. `sections` (`journal.ts`): `id`, `day_id` (FK→`days` cascade), `section_type`, `title`, `sort_order`, `is_public`.
7. `notes` (`journal.ts`): `id`, `section_id` (FK→`sections` cascade), `content`, `content_format`, `sort_order`.
8. `tags` (`journal.ts`): `id`, `user_id` (FK→`user` cascade), `name`, `color`. Unique `(user_id, name)`.
9. `day_tags` (`journal.ts`): `day_id` (FK→`days` cascade), `tag_id` (FK→`tags` cascade). Composite PK.
10. `media` (`media.ts`): `id`, `user_id`, `day_id`, `section_id` (`SET NULL`), `object_key` (unique), `original_filename`, `mime_type`, `file_size` (`bigint`), `media_type`, `is_public`.
11. `shares` (`sharing.ts`): `id`, `user_id`, `share_type`, `day_id` (FK→`days` cascade), `year_month`, `public_token` (unique), `is_active`, `expires_at`.

### Personal Study Mode — Chapter 2
- **What we learned:** Relational schemas enforce structure, ownership, and cleanup at the database layer.
- **Explain it back:** Why does `day_tags` exist instead of putting a `tag_ids` array on `days`?
- **Think like an engineer:** What would break if `days` had `UNIQUE(date)` instead of `UNIQUE(user_id, date)`?
- **Check your understanding:** (1) What does `ON DELETE CASCADE` do on `notes.section_id`? (2) Why does `media.section_id` use `ON DELETE SET NULL`? (3) What is normalization? (4) What is a composite primary key? (5) Why index `days.user_id`?
  <details><summary>Answers</summary>1. Deletes notes when their section is deleted. 2. Preserves uploaded files on the day if a section is removed. 3. Eliminating duplicate/redundant data across tables. 4. A PK made of 2+ columns (`day_id, tag_id`). 5. Fast tenant-scoped queries without scanning all users' days.</details>

---

## Chapter 3: SQLite, D1, PostgreSQL & Neon (Four Distinct Layers)

### A. The Problem
Developers often confuse database *engines* with hosting *services*. Moving from D1 to Neon is not just changing a URL—it changes the SQL engine, data types, locking model, and deployment pipeline.

### B. Separating the Four Concepts
- **SQLite:** An embedded, single-file relational database engine.
- **Cloudflare D1:** Cloudflare's managed edge database built on SQLite.
- **PostgreSQL:** A full client-server relational database engine with **MVCC** (row-level concurrency) and rich types.
- **Neon:** Managed **serverless PostgreSQL** separating storage from compute (enabling scale-to-zero, **database branching** for staging, and an HTTP SQL proxy).

| Dimension | SQLite / Cloudflare D1 (`0000_brown_drax.sql`) | PostgreSQL / Neon (`0000_striped_nebula.sql`) |
|---|---|---|
| **Booleans** | `integer DEFAULT false` (`0`/`1`) | Native `boolean DEFAULT false` (`true`/`false`) |
| **Timestamps** | `integer` (Unix epoch ms) | `timestamp with time zone` (`TIMESTAMPTZ`) |
| **Calendar Dates** | `text` (`'YYYY-MM-DD'`) | Native `date` (`mode: 'string'`) |
| **File Sizes** | `integer` | `bigint` (avoids 32-bit overflow) |
| **Concurrency** | Single-writer database lock | MVCC + row-level locks |
| **Atomic Multi-Table Insert** | `db.batch()` (no conditional `RETURNING` join) | Single-statement data-modifying CTE (`WITH ...`) |

> **Four Separate Migrations:** (1) **Database migration** (choosing Neon over D1), (2) **Schema migration** (`schema/` → `schema-pg/`), (3) **Client migration** (`drizzle-orm/d1` → `neon-http`, **completed**), and (4) **Data migration** (copying existing D1 rows to Neon, **not yet implemented**).

### Personal Study Mode — Chapter 3
- **What we learned:** SQLite/D1 and PostgreSQL/Neon differ in engines, types, locking, and capabilities.
- **Explain it back:** Why didn't merging `0000_striped_nebula.sql` into `main` automatically move production user data?
- **Check your understanding:** (1) What is the difference between PostgreSQL and Neon? (2) Why is `days.date` `date` instead of `TIMESTAMPTZ`? (3) What is Neon branching? (4) Why keep `0000_brown_drax.sql` in the repo? (5) What is MVCC?
  <details><summary>Answers</summary>1. PG is the DB engine; Neon is serverless PG hosting. 2. Journal dates are user-local calendar dates, not UTC instants. 3. Instant copy-on-write DB clones for staging/testing. 4. Preserves D1 rollback until cutover. 5. Multi-Version Concurrency Control allowing concurrent readers/writers without global locks.</details>

---

## Chapter 4: ORMs, Drizzle, Parameterized SQL & `PgDatabase`

### A. Intuition & Layering
An **ORM (Object-Relational Mapper)** is like a bilingual translator: your TypeScript code speaks typed objects; PostgreSQL speaks SQL.
`API Service → Drizzle ORM (builds parameterized SQL) → Neon HTTP Driver (fetch()) → Neon PostgreSQL`.

### B. Walkthrough of `packages/database/src/pg.ts`
```ts
export function createPgDb(connectionString: string): PgDatabase {
  const sqlClient = neon(connectionString);
  return drizzle(sqlClient, { schema }) as unknown as PgDatabase;
}

export function createPglitePgDb(client: unknown): PgDatabase {
  return drizzlePglite(client as never, { schema }) as unknown as PgDatabase;
}

export type PgDatabase = DrizzlePgDatabase<PgQueryResultHKT, typeof schema>;
```
- **Why `PgDatabase` matters:** Services (`journal.ts`, `calendar.ts`, `media.ts`, `search.ts`, `sharing.ts`) accept `db: PgDatabase` rather than importing `neon()` directly. That lets production use `neon-http` and Vitest use `PGlite` seamlessly.
- **Parameterized Queries & SQL Injection:** When Drizzle executes `eq(days.userId, userId)`, it sends `WHERE user_id = $1` with `["user-123"]` separately—never concatenating user input into SQL strings.

### Personal Study Mode — Chapter 4
- **What we learned:** Drizzle gives compile-time type safety, SQL injection protection, and driver-agnostic services via `PgDatabase`.
- **Explain it back:** How does `PgDatabase` allow the exact same `journal.ts` service to run on both Neon in production and PGlite in tests?
- **Check your understanding:** (1) What is the difference between Drizzle and `@neondatabase/serverless`? (2) Why are parameterized queries immune to SQL injection? (3) What does `drizzle(sqlClient, { schema })` need `schema` for? (4) What happens if a column name changes in `schema-pg`? (5) Does `createPgDb` open a network connection immediately?
  <details><summary>Answers</summary>1. Drizzle builds SQL/maps types; `@neondatabase/serverless` sends HTTP requests. 2. Parameters are bound as data values, never parsed as SQL syntax. 3. Typed query builders and relational metadata. 4. `tsc --noEmit` catches every broken query at compile time. 5. No, `neon()` is stateless until a query runs.</details>

---

## Chapter 5: Neon HTTP vs. Neon Serverless Pool (Connection Management in Serverless)

### A. The Problem & Intuition
In a traditional Python/Java server running 24/7 on a VM, you open a **connection pool** (e.g., 10 persistent TCP sockets to PostgreSQL) once at startup and reuse them across thousands of requests.  
Cloudflare Workers are **stateless V8 isolates** that spin up on demand per request and can hibernate or be evicted immediately after returning a response. Opening a new TCP+TLS+WebSocket `Pool` on every single HTTP request means paying a multi-round-trip handshake penalty *and* having to remember to close the socket (`pool.end()`) via `c.executionCtx.waitUntil(...)` after the response finishes.

### B. Old Implementation vs. New Implementation (`a8737d7`, `972b10b`, `4266d0c`)

```mermaid
flowchart TB
  subgraph Old["Previous: neon-serverless Pool (WebSocket)"]
    O1["Request arrives"] --> O2["createPgPool(DATABASE_URL)"]
    O2 -->|"TCP + TLS + WSS Handshake"| O3["Neon WS Proxy"]
    O2 --> O4["try { await next() }"]
    O4 --> O5["finally { waitUntil(pool.end()) }"]
  end
  subgraph New["Current: neon-http (Stateless fetch)"]
    N1["Request arrives"] --> N2["createPgDb(DATABASE_URL)"]
    N2 -->|"Stateless HTTPS POST per query"| N3["Neon HTTP SQL Endpoint"]
  end
```

**Current `apps/api/src/middleware/db.ts` (Line-by-Line):**
```ts
export const withDatabase: MiddlewareHandler<AppEnv> = async (c, next) => {
  if (c.env.__TEST_PG_DB) {        // 1. Test injection path (PGlite in Vitest)
    c.set('db', c.env.__TEST_PG_DB);
    await next();
    return;
  }
  if (!c.env.DATABASE_URL) {        // 2. Fail fast if secret is missing in Worker
    return c.json({ error: { code: 'CONFIGURATION_ERROR', message: '...' } }, 500);
  }
  c.set('db', createPgDb(c.env.DATABASE_URL)); // 3. Stateless neon-http Drizzle client
  await next();                     // 4. No try/finally, no pool.end(), no waitUntil
};
```
- **What we gained:** Zero WebSocket handshake overhead, zero socket teardown bugs, and simpler Worker middleware.
- **Important Limitation:** `drizzle-orm/neon-http` **does not support interactive multi-statement transactions** (`db.transaction(async (tx) => ...)` throws `"No transactions support in neon-http driver"`). For Jour, only `ensureDay` needed multi-table atomicity, which we solved in Chapter 6.

### Personal Study Mode — Chapter 5
- **What we learned:** Serverless edge Workers favor stateless HTTP database transport (`neon-http`) over per-request WebSocket pools.
- **Explain it back:** Why was `waitUntil(pool.end())` required in the old `withDatabase`, and why is it gone now?
- **Think like an engineer:** If a future Jour feature requires reading a balance, calling an external API, and then updating two tables atomically, could `neon-http` handle that? Why or why not?
- **Check your understanding:** (1) What protocol does `neon()` use? (2) What protocol did `Pool` use in Workers? (3) What happens if `DATABASE_URL` is unset? (4) Does `createPgDb` share state across requests? (5) Why does `neon-http` disallow `db.transaction()`?
  <details><summary>Answers</summary>1. HTTPS `fetch()`. 2. WebSockets (`wss://`). 3. Returns HTTP `500 CONFIGURATION_ERROR`. 4. No, each request gets a fresh stateless client. 5. HTTP requests are stateless; there is no pinned backend session to hold `BEGIN` open across round-trips.</details>

---

## Chapter 6: ACID Transactions & Concurrency Control (`ensureDay` CTE)

### A. The Problem: Concurrent Journal Creation
Suppose you open Jour on your phone and laptop at the exact same millisecond on `2026-12-20`. Both clients send a request to create today's journal. If the backend naively did:
1. `SELECT * FROM days WHERE user_id = $1 AND date = $2` (both see `null`!)
2. `INSERT INTO days ...` (Request A succeeds; Request B crashes with `23505` unique violation—or worse, inserts 5 duplicate sections!).

### B. Intuition & ACID Principles
Think of a **bank transfer** (`-$100` from Checking, `+$100` to Savings).
- **Atomicity:** Either *both* the day and its 5 default sections are created, or *neither* is.
- **Consistency:** Database rules (`UNIQUE(user_id, date)`, `NOT NULL`, foreign keys) are never violated.
- **Isolation:** Concurrent requests do not see half-finished writes. PostgreSQL defaults to **Read Committed**, where each statement sees only committed rows.
- **Durability:** Once committed to PostgreSQL's Write-Ahead Log (WAL), the data survives crashes.

### C. Jour's Solution: Single Atomic Data-Modifying CTE (`apps/api/src/services/journal.ts:139-157`)
Instead of an interactive `BEGIN ... COMMIT` transaction, PostgreSQL executes a **Common Table Expression (`WITH`)** as **one atomic SQL statement**:

```sql
WITH inserted_day AS (
  INSERT INTO days (id, user_id, date, title, summary, created_at, updated_at)
  VALUES ($1, $2, $3::date, $4, $5, $6::timestamptz, $6::timestamptz)
  ON CONFLICT (user_id, date) DO NOTHING   -- 1. Unique constraint prevents duplicates
  RETURNING id                             -- 2. Returns ID *only* to the winning request
)
INSERT INTO sections (id, day_id, section_type, title, sort_order, is_public, created_at, updated_at)
SELECT v.id, inserted_day.id, v.section_type, v.title, v.sort_order::integer, false, $6::timestamptz, $6::timestamptz
FROM inserted_day                          -- 3. 0 rows for losing request -> 0 sections inserted
CROSS JOIN (VALUES ($7, $8, $9, $10), ...) -- 4. 5 default sections from DEFAULT_JOURNAL_SECTIONS
  AS v(id, section_type, title, sort_order)
```

```mermaid
sequenceDiagram
  participant A as Request A (2026-12-20)
  participant B as Request B (2026-12-20)
  participant PG as PostgreSQL (days_user_date_uidx)
  par Concurrent ensureDay
    A->>PG: WITH inserted_day AS (INSERT ... ON CONFLICT DO NOTHING RETURNING id) ...
    B->>PG: WITH inserted_day AS (INSERT ... ON CONFLICT DO NOTHING RETURNING id) ...
  end
  PG-->>A: inserted_day returns 1 id -> 5 sections inserted!
  PG-->>B: ON CONFLICT DO NOTHING -> 0 rows -> 0 sections inserted!
  A->>PG: getDayDetail() -> returns Day + 5 sections
  B->>PG: getDayDetail() -> returns same Day + 5 sections
```

**Rollback Proof (`tests/postgres-migration.test.ts`):** A PGlite test attaches a `BEFORE INSERT ON sections` trigger that raises `'Simulated section insert failure'`. When `ensureDay` runs, PostgreSQL rolls back the `inserted_day` insert automatically (`days` count = `0`).

### Personal Study Mode — Chapter 6
- **What we learned:** A single PostgreSQL data-modifying CTE gives all-or-nothing atomicity and race-free concurrency without interactive transactions.
- **Explain it back:** Why does the losing concurrent request in `ensureDay` insert 0 sections instead of crashing?
- **Think like an engineer:** What happens if someone removes `days_user_date_uidx` from PostgreSQL? Would the CTE still prevent duplicates?
- **Check your understanding:** (1) What does `RETURNING id` output when `ON CONFLICT DO NOTHING` skips a row? (2) Why cast `v.sort_order::integer`? (3) What is Read Committed isolation? (4) How did our test prove `inserted_day` rolls back on section failure? (5) When is a CTE *not* enough?
  <details><summary>Answers</summary>1. 0 rows. 2. Ensures PG infers integer inside parameterized `VALUES`. 3. Statements only see rows committed before the statement began. 4. A `BEFORE INSERT ON sections` trigger threw an error and `days` stayed empty. 5. When you need external API calls or conditional JS logic between two SQL writes.</details>

---

## Chapter 7: Better Auth, Sessions, Cookies & Cross-Origin Security

### A. Login Walkthrough (Step-by-Step)
1. User submits email/password on `LoginPage.tsx` → `authClient` (`apps/web/src/lib/auth-client.ts`) sends `POST /api/auth/sign-in/email`.
2. Hono routes `/api/auth/*` (`apps/api/src/index.ts:58-61`) to `createAuth(c.env, c.get('db')).handler(c.req.raw)`.
3. Better Auth hashes/verifies password (`scrypt` in `account.password`), creates a `session` row in PostgreSQL, and returns `Set-Cookie: better-auth.session_token=...; HttpOnly; Path=/`.
4. Subsequent API requests include that cookie (`credentials: 'include'`), and `requireAuth` (`apps/api/src/middleware/auth.ts`) validates it against `session` + `user`.

### B. Better Auth + `neon-http` Compatibility (`packages/auth/src/index.ts`)
- Inspecting `@better-auth/drizzle-adapter@1.7.30` (`dist/index.mjs`) confirms `db.transaction()` is only called if `transaction: true` or `provider === 'mysql'`. With `provider: 'pg'` and default settings, Better Auth uses single-statement `RETURNING` queries—fully compatible with `neon-http`.

### C. Cross-Origin Auth (`app.jour.com` ↔ `api.jour.com`) & Frontend Gap
- **Same-Origin vs. Cross-Origin:** `app.jour.com` and `api.jour.com` share `.jour.com` for cookies (`COOKIE_DOMAIN=.jour.com` enables `crossSubDomainCookies` in `packages/auth/src/index.ts:97-104`), **but browsers treat them as different origins**, requiring CORS (`credentials: true`, `WEB_ORIGIN` allowlist in `apps/api/src/index.ts:19-31`) and `useSecureCookies: true` on HTTPS.
- **Current Frontend Gap (Planned — Milestone 3):** `apps/web/src/services/api.ts:15`, `apps/web/src/lib/auth-client.ts:4`, `MediaGallery.tsx`, and `PublicSharePage.tsx` still use relative `/api/...` paths and `window.location.origin` instead of `VITE_API_URL`. Live browser cross-origin auth is **NOT VERIFIED**.

### Personal Study Mode — Chapter 7
- **What we learned:** Better Auth manages users/sessions in PG; cross-subdomain Vercel ↔ Workers auth needs both CORS and `COOKIE_DOMAIN`.
- **Explain it back:** Why do `app.jour.com` and `api.jour.com` need CORS even though they share `.jour.com`?
- **Check your understanding:** (1) What does `HttpOnly` protect against? (2) Why is `credentials: 'include'` required in `fetch`? (3) AuthN vs. AuthZ? (4) What breaks on Vercel if `VITE_API_URL` isn't wired? (5) Why does `auth/index.ts` work with `neon-http`?
  <details><summary>Answers</summary>1. XSS scripts reading cookies via `document.cookie`. 2. Browsers omit cookies on cross-origin requests by default. 3. AuthN = who you are; AuthZ = what you can access. 4. `/api/*` requests hit Vercel instead of the Worker. 5. `provider: 'pg'` without `transaction: true` uses single-statement queries.</details>

---

## Chapter 8: Cloudflare Workers, Vercel & R2 Object Storage

### A. Why R2 Instead of PostgreSQL Blobs?
Relational databases are optimized for small, indexed rows—not 50 MB videos. **Cloudflare R2** stores binary objects under unique keys (`users/{userId}/{date}/{mediaId}-{safeFilename}`) while PostgreSQL `media` stores metadata and `is_public` flags.

### B. Streaming Upload & Deletion Safety (`apps/api/src/routes/media.ts`)
1. `POST /api/media/upload-url` verifies `sectionId` ownership (`verifySectionOwnership`), checks `ALLOWED_MIME_TYPES` and `fileSize <= 50 MB`, and signs a 10-minute HMAC-SHA256 token.
2. `PUT /api/media/upload/:token` pipes `c.req.raw.body` through a `TransformStream` enforcing `0 < bytes <= 50 MB` directly into `c.env.MEDIA_BUCKET.put(...)`—never buffering the whole file in Worker RAM.
3. `POST /api/media/complete` verifies `MEDIA_BUCKET.head(objectKey)` before inserting into `media` (idempotent on `mediaId`).
4. **Safe Deletion:** Both `deleteDay` (`journal.ts:201-206`) and `DELETE /api/account` (`account.ts:112-118`) delete R2 objects *before* deleting PG rows so an R2 outage leaves DB rows intact for retry.
- **Note:** Direct browser-to-R2 SigV4 presigned URLs are **not** implemented; Worker-proxied streaming is retained for now.

### Personal Study Mode — Chapter 8
- **What we learned:** R2 stores binaries, PG stores metadata/permissions, and `TransformStream` bounds Worker memory.
- **Explain it back:** Why does `deleteDay` delete from R2 *before* deleting from PostgreSQL?
- **Check your understanding:** (1) What does `MEDIA_BUCKET.head()` verify? (2) Why set `X-Content-Type-Options: nosniff`? (3) What is the current max file size? (4) How are public media files authorized? (5) What is missing from `wrangler.toml` for staging?
  <details><summary>Answers</summary>1. Confirms the binary actually exists in R2 before recording metadata. 2. Stops browsers from executing uploaded files as HTML/JS. 3. 50 MB. 4. `media.isPublic = true` + active share/public profile check. 5. `[env.staging]` separation.</details>

---

## Chapter 9: Testing Like an Engineer (PGlite, Pyramid & Verification)

### A. Why Passing Tests != Production-Ready
**PGlite** (`@electric-sql/pglite@0.6.3`) runs the real PostgreSQL 16 engine compiled to WASM inside Vitest (`tests/helpers/pg-shim.ts`). It proves real PostgreSQL DDL (`0000_striped_nebula.sql`), `ON CONFLICT`, CTEs, triggers, and FK cascades—far stronger than SQLite or SQL mocks. **However**, PGlite runs in-process and **cannot** prove live Neon HTTP network calls, Worker isolate behavior, real R2, or browser CORS/cookies.

| Layer | Jour Verification (`main` @ `bd7cc53`) | What It Proves | What Remains Unverified |
|---|---|---|---|
| **Static / Bundle** | `tsc`, `eslint`, `vite build`, `wrangler --dry-run` (all PASS) | Type safety, lint, Worker bundle | Runtime secrets |
| **Unit** | `tests/dates.test.ts` (4 tests PASS) | Date/leap-year math | DB & HTTP |
| **Integration** | 9 PG/Hono suites (25 tests PASS via PGlite + `r2-shim.ts`) | Real PG SQL, CTE rollback, auth, isolation | Live Neon & real R2 |
| **Staging Smoke** | *(Planned — Milestone 4)* | Live Neon `fetch()`, real R2, Vercel ↔ Worker cookies | — |

---

## Chapter 10: D1-to-Neon Data Migration, Roadmap & Production Readiness

### A. Chronological Git Engineering History (`dfeb54f`..`bd7cc53`)
- `dfeb54f`..`075c249`: Added PG Drizzle schemas (`schema-pg/*`) and `0000_striped_nebula.sql`.
- `75e85fc`..`7a665f9`: Migrated Better Auth, API services/routes, and all 10 test suites to PG/PGlite.
- `a8737d7`, `972b10b`, `4266d0c`: Refactored `Pool` (`neon-serverless`) → stateless `neon-http`, removing `pool.end()` and `waitUntil()`.
- `0dac811`, `bd7cc53`: Replaced `ensureDay` interactive transaction with single atomic PostgreSQL CTE + added trigger rollback & multi-user isolation tests.

### B. D1-to-Neon Data Migration *(Planned — Not Implemented)*
```mermaid
flowchart LR
  D1["1. Backup & Export D1 (11 tables)"] --> T["2. Transform (ms epoch -> TIMESTAMPTZ, 0/1 -> boolean)"]
  T --> I["3. FK-Ordered Import to Neon (user -> days/tags -> sections -> notes/media)"]
  I --> R["4. Reconcile (row counts, zero orphan FKs, auth hashes)"]
  R --> C["5. Cutover (write-freeze -> final sync -> switch Worker -> retain D1 for rollback)"]
```

### C. Milestones 3–6 Roadmap (on `main`)
1. **Milestone 3 (Frontend & Staging Config):** Wire `VITE_API_URL` in `apps/web`, add `[env.staging]` to `wrangler.toml`, document `DATABASE_URL` & `COOKIE_DOMAIN`.
2. **Milestone 4 (Staging Deployment):** Provision Neon staging branch + staging R2 bucket, apply `migrations-pg`, deploy staging Worker + Vercel, verify live auth/journal/media/sharing.
3. **Milestone 5 (D1-to-Neon ETL):** Build & dry-run export/transform/import/reconciliation scripts on a D1 snapshot + Neon staging.
4. **Milestone 6 (Production Cutover):** Backup D1 → brief write-freeze → final sync & validate → switch prod Worker to Neon → smoke test → keep D1 for rollback.

### D. Security & Production-Readiness Matrix

| Area | Current State | Remaining Risk | Required Action |
|---|---|---|---|
| **Database** | `neon-http` + PG16 schemas (29 tests pass) | Live Neon untested | Verify on Neon staging (M4) |
| **Auth & CORS** | Better Auth PG + `COOKIE_DOMAIN` + `WEB_ORIGIN` | Browser cross-origin untested | Wire `VITE_API_URL` (M3) & test (M4) |
| **Rate Limiting** | Isolate-local `Map` (`rate-limit.ts:16`) | Resets on cold start | Add Cloudflare WAF / `[[ratelimits]]` |
| **R2 Media** | Streaming `TransformStream` + `nosniff` + R2-before-DB delete | Multi-chunk delete partial failure | Live R2 smoke test (M4) |
| **Data Migration** | 0 ETL scripts | Cannot move prod D1 rows yet | Build & dry-run ETL (M5) |

---

## Appendix A: Conceptual Glossary (Quick Reference)

- **API / REST / HTTP / HTTPS:** Stateless request/response protocol over TLS; Jour's Hono routes under `/api/*`.
- **Middleware:** Ordered pipeline hooks (`cors` → `withDatabase` → `rateLimit` → `requireAuth`).
- **Serverless / Cloudflare Worker / Vercel:** Event-driven edge isolates (Workers) and static CDN (Vercel); no shared in-memory state across isolates.
- **SQLite / D1 / PostgreSQL / Neon:** Embedded engine (SQLite) & Cloudflare edge wrapper (D1) vs. MVCC server engine (PostgreSQL) & serverless host (Neon).
- **ORM / Drizzle / Schema / Migration:** Type-safe SQL builder (`drizzle-orm`), table definitions (`schema-pg/`), and versioned DDL (`0000_striped_nebula.sql`).
- **PK / FK / Index / Constraint / Referential Integrity:** Row identity (`id`), parent-child links (`ON DELETE CASCADE`), fast lookup B-trees, and uniqueness rules (`days_user_date_uidx`).
- **Connection Pool / WebSocket / `neon-http` / Stateless Execution:** Persistent socket reuse (`Pool`) vs. per-query `fetch()` (`neon-http`, zero teardown).
- **Transaction / ACID / Atomicity / Consistency / Isolation / Durability:** All-or-nothing execution (`ensureDay` CTE), valid constraints, Read Committed snapshots, WAL persistence.
- **Concurrency / Race Condition / Idempotency / CTE / `ON CONFLICT` / `RETURNING`:** Safe overlapping requests; `WITH inserted_day AS (INSERT ... ON CONFLICT DO NOTHING RETURNING id)`.
- **CORS / Same-Origin Policy / Cookie / Session / `COOKIE_DOMAIN` / AuthN / AuthZ:** Cross-origin browser rules (`WEB_ORIGIN` + `credentials: 'include'`), `HttpOnly` session tokens, identity vs. ownership checks.
- **Object Storage / R2 Bucket / Object Key:** Binary blob store (`MEDIA_BUCKET`) keyed by `users/{userId}/{date}/{mediaId}-{name}`.
- **PGlite / Staging / Cutover / Rollback:** In-process PG16 WASM test engine, pre-prod live environment, controlled D1→Neon switch, and D1 fallback.

---

## Appendix B: 11-Session Self-Study Plan
1. **Architecture:** Trace `App.tsx` → `apps/api/src/index.ts`.
2. **Relational DB:** Inspect `packages/database/src/schema-pg/*`.
3. **PG Migration:** Diff `0000_brown_drax.sql` vs. `0000_striped_nebula.sql`.
4. **Neon HTTP:** Read `packages/database/src/pg.ts` & `apps/api/src/middleware/db.ts`.
5. **Transactions & ACID:** Contrast `neon-http` vs. `neon-serverless`.
6. **Concurrency & CTE:** Annotate `ensureDay` (`apps/api/src/services/journal.ts:124-160`).
7. **Auth & CORS:** Read `packages/auth/src/index.ts` & `apps/api/src/lib/auth-client.ts`.
8. **R2 Media:** Trace `apps/api/src/routes/media.ts` (`upload-url` → `upload/:token` → `complete`).
9. **Testing:** Read `tests/helpers/pg-shim.ts` & `tests/postgres-migration.test.ts`.
10. **Deployment:** Review `apps/api/wrangler.toml`, `docs/deployment.md`, and `apps/web/src/services/api.ts`.
11. **Data Migration:** Map topological insert order across all 11 tables.

---

## Appendix C: 50 Answered Interview-Level Questions

1. **Why is Jour a monorepo?** Shares `@jour/shared` contracts and `@jour/database` schemas across web and API with strict boundaries.
2. **Why Hono on Cloudflare Workers?** Native Web `Request`/`Response` APIs, sub-millisecond edge cold starts, zero server maintenance.
3. **Why pass `PgDatabase` into services?** Decouples business logic from transport (`neon-http` in prod, `PGlite` in tests).
4. **Why must `withDatabase` run before `requireAuth`?** `requireAuth` needs `c.get('db')` for Better Auth's session lookup.
5. **What if `DATABASE_URL` is missing?** `withDatabase` returns `500 CONFIGURATION_ERROR` immediately.
6. **Why Zod validation at routes?** Rejects invalid payloads (`400`) before touching PostgreSQL.
7. **Limitation of `rate-limit.ts`?** Isolate-local `Map` resets on cold starts; prod needs Cloudflare WAF / `[[ratelimits]]`.
8. **How is tenant isolation enforced?** Every query filters by `user.id` from the verified Better Auth session, never client input.
9. **Why does `app.onError` hide error details?** Prevents leaking SQL/internal stack traces to clients.
10. **Why will relative `/api/...` fail on Vercel?** Vercel serves `apps/web`; without `VITE_API_URL`, `/api/*` hits Vercel instead of `api.jour.com`.
11. **Why didn't routes change during the `Pool` → `neon-http` refactor?** Routes depend only on `PgDatabase` and service functions.
12. **How does `DELETE /api/account` avoid orphaned R2 files?** Deletes R2 objects first (`deleteR2KeysSafely`), then cascades `user` deletion in PG.
13. **Why move from SQLite/D1 to PostgreSQL/Neon?** Native `boolean`/`date`/`TIMESTAMPTZ`, MVCC concurrency, atomic CTEs, Neon branching.
14. **ORM vs. driver?** Drizzle builds typed parameterized SQL; `@neondatabase/serverless` executes `fetch()` over HTTPS.
15. **Why `neon-http` over `neon-serverless` `Pool`?** Eliminates per-request WebSocket handshakes and `waitUntil(pool.end())`.
16. **Main limitation of `neon-http`?** No interactive multi-round-trip `db.transaction()`.
17. **What is `PgDatabase`?** `DrizzlePgDatabase<PgQueryResultHKT, typeof schema>` satisfied by both `neon-http` and `PGlite`.
18. **Why store `days.date` as `date` not `TIMESTAMPTZ`?** Prevents timezone shifts on user-local calendar dates.
19. **Why `bigint` for `media.file_size`?** Avoids 32-bit integer overflow.
20. **Why `ON DELETE SET NULL` on `media.section_id`?** Keeps uploaded files attached to the day if a section is deleted.
21. **Why `UNIQUE(user_id, date)` on `days`?** Allows multiple users to journal the same date while blocking duplicates per user.
22. **Why replace `like(days.date, ...)` in `sharing.ts`?** PG `date` columns use B-tree indexed `gte`/`lte` bounds cleanly.
23. **Schema migration vs. data migration?** DDL creation (`0000_striped_nebula.sql`) vs. moving/transforming existing rows.
24. **Why keep `schema/` (D1) in the repo?** Preserves D1 rollback until Milestone 6 cutover completes.
25. **When revisit `neon-serverless` `Pool`?** If a future feature requires multi-round-trip interactive transactions.
26. **Why not `db.batch()` for `ensureDay`?** `db.batch()` cannot branch conditionally on `RETURNING id` results.
27. **Why use Drizzle `sql\`...\`` in `ensureDay`?** Parameterizes all values (`$1, $2...`) to prevent SQL injection.
28. **Why explicit `::date`, `::timestamptz`, `::integer` casts in the CTE?** Guarantees PG type inference inside `VALUES (...)` across `neon-http` and `PGlite`.
29. **What is the naive `SELECT`+`INSERT` race condition?** Two concurrent requests both see `null` and collide on `INSERT` or duplicate sections.
30. **How does `ensureDay` CTE stop duplicate sections?** `ON CONFLICT DO NOTHING RETURNING id` yields 0 rows for the losing request, so `CROSS JOIN` inserts 0 sections.
31. **How is the CTE atomic?** PG executes one SQL statement in an implicit transaction; section failure rolls back `inserted_day`.
32. **How was CTE rollback tested?** A PGlite `BEFORE INSERT ON sections` trigger threw an error and `days` remained empty.
33. **PG default isolation level?** Read Committed (statements only see rows committed before statement start).
34. **What is idempotency?** Repeated calls (`/complete`, `ensureDay`) yield the same state without duplicates.
35. **Why doesn't `GET /api/days/:date` create a day?** Keeps untouched calendar dates clean (`null`).
36. **Optimistic vs. pessimistic concurrency?** Conflict detection (`ON CONFLICT`) vs. upfront row locks (`FOR UPDATE`).
37. **Do different users block each other in `ensureDay`?** No, uniqueness is scoped by `(user_id, date)`.
38. **Why did Better Auth work with `neon-http`?** `provider: 'pg'` without `transaction: true` uses single-statement `RETURNING` queries.
39. **Why do subdomains need CORS?** `app.jour.com` and `api.jour.com` are different origins (`Origin` header).
40. **What does `COOKIE_DOMAIN=.jour.com` do?** Shares session cookies across subdomains on `.jour.com`.
41. **Why `credentials: 'include'`?** Required for browsers to send `HttpOnly` cookies on cross-origin `fetch`.
42. **How does `PUT /upload/:token` bound Worker memory?** Streams `c.req.raw.body` through a 50 MB `TransformStream` into R2.
43. **Why `X-Content-Type-Options: nosniff`?** Blocks browser MIME-sniffing of uploaded files.
44. **What if R2 upload succeeds but `/complete` fails?** Retrying `/complete` within 10 minutes succeeds idempotently.
45. **Why delete R2 before DB in `deleteDay`?** Leaves DB rows intact for retry if R2 fails transiently.
46. **How does sharing block private data?** Queries filter strictly on `isPublic = true` for sections and media, plus active/unexpired share checks.
47. **What is PGlite?** Real PostgreSQL 16 compiled to WASM running in-process in Vitest.
48. **Why isn't PGlite enough for prod sign-off?** Doesn't test live Neon `fetch()`, Worker isolates, secrets, or real R2.
49. **Topological D1→Neon import order?** `user` → (`session`, `account`, `verification`, `days`, `tags`) → (`sections`, `day_tags`, `shares`) → (`notes`, `media`).
50. **Why keep D1 untouched during burn-in?** Provides an instant zero-data-loss rollback path after cutover.

---

## Appendix D: Final Executive Summary

| Component | Status | Evidence |
|---|---|---|
| Frontend (`apps/web`) | PARTIALLY COMPLETE | `vite build` passes; needs `VITE_API_URL` for Vercel ↔ Workers |
| Hono API (`apps/api`) | COMPLETE | Migrated to `PgDatabase`; `tsc`, `eslint`, `wrangler --dry-run` pass |
| PostgreSQL Schema & `neon-http` | COMPLETE | `schema-pg/*`, `0000_striped_nebula.sql`, `pg.ts`, `db.ts`, `ensureDay` CTE |
| Better Auth & R2 | PARTIALLY COMPLETE | Verified locally via PGlite & `r2-shim.ts`; live browser & R2 untested |
| PGlite Tests | COMPLETE | `pnpm test`: 10 files, 29 tests passed |
| Staging / Live Neon / D1 ETL / Cutover | NOT STARTED / NOT VERIFIED | Milestones 3–6 remaining |
