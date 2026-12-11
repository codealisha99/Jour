# JOUR — Independent Engineering & Production-Readiness Audit

**Repository:** `https://github.com/codealisha99/Jour.git`  
**Branch:** `main` (`90a6878`)  
**Audit Date:** 2026-12-11  
**Scope:** Independent verification of Milestones 1–7 without modifying production resources or deploying.

---

## Executive Summary

All seven milestones exist in the repository with clean TypeScript architecture, Drizzle D1 migrations, Better Auth integration, Hono REST APIs, R2 media flows, search/tags, and granular public sharing.

- **Automated Verification Executed:**
  - `pnpm test`: **8 test files, 17 tests passed** (Vitest + in-memory D1 SQLite migration shim + in-memory R2 shim).
  - `pnpm typecheck`: **Passed** across all 5 workspace packages.
  - `pnpm lint`: **Passed** (currently runs `tsc --noEmit`; no ESLint ruleset configured).
  - `pnpm --filter @jour/web build`: **Passed** (`apps/web/dist` built cleanly in 797ms).
  - `wrangler deploy --dry-run --config apps/api/wrangler.toml`: **FAILED** due to a `wrangler.toml` schema incompatibility in `[assets]`.

**Production Readiness Verdict:** **NOT YET READY FOR PRODUCTION DEPLOYMENT.**  
One **CRITICAL** Wrangler deployment blocker and several **HIGH** data-integrity / security-hardening items must be resolved first.

---

## Findings by Severity

### CRITICAL

#### 1. `wrangler.toml` `assets.run_worker_first` fails Worker build/deploy validation
- **Location:** [apps/api/wrangler.toml](file:///Users/alisha/Desktop/Jour/apps/api/wrangler.toml#L16-L19)
- **Technical Explanation:** `run_worker_first = ["/api/*"]` is configured as a string array, but the installed `wrangler@3.114.17` only supports a boolean for `assets.run_worker_first` (route-pattern arrays require Wrangler v4).
- **Reproduction Steps:** Run `CI=true apps/api/node_modules/.bin/wrangler deploy --dry-run --outdir /tmp/jour-worker-dist --config apps/api/wrangler.toml`. Fails with:
  `Expected "assets.run_worker_first" to be of type boolean but got ["/api/*"].`
- **Potential Impact:** Production deployment to Cloudflare Workers will fail completely.
- **Recommended Fix:** Either upgrade `wrangler` to `^4.0.0` (where route arrays are supported) or set `run_worker_first = true` (or remove it so static assets are served first and `/api/*` falls through to the Worker).

---

### HIGH

#### 2. `DELETE /api/days/:date` orphans R2 media objects
- **Location:** [apps/api/src/services/journal.ts](file:///Users/alisha/Desktop/Jour/apps/api/src/services/journal.ts#L172-L185)
- **Technical Explanation:** `deleteDay` deletes the row from `days` in D1 (which cascades and deletes `media` metadata rows), but never fetches `media.objectKey` to delete the corresponding binary objects from `MEDIA_BUCKET` (R2).
- **Reproduction Steps:** Upload an image to `2026-12-11`, then call `DELETE /api/days/2026-12-11`. D1 rows are deleted, but the R2 object remains in the bucket indefinitely.
- **Potential Impact:** Orphaned R2 storage accumulation and incomplete user data deletion when deleting a day.
- **Recommended Fix:** Query `media.objectKey` for `(userId, dayId)` and call `bucket.delete(keys)` before deleting the `days` row, matching the pattern used in `DELETE /api/account`.

#### 3. `POST /api/media/upload-url` does not verify ownership of client-supplied `sectionId`
- **Location:** [apps/api/src/routes/media.ts](file:///Users/alisha/Desktop/Jour/apps/api/src/routes/media.ts#L39-L86), [apps/api/src/services/media.ts](file:///Users/alisha/Desktop/Jour/apps/api/src/services/media.ts#L93-L120)
- **Technical Explanation:** `uploadUrlSchema` accepts an optional `sectionId` string without verifying that the section exists or belongs to `user.id`. Passing a non-existent `sectionId` causes a 500 Foreign Key constraint failure during `/api/media/complete`; passing another user's `sectionId` associates the media record with a foreign section ID.
- **Potential Impact:** Unhandled 500 error on invalid `sectionId` and weak referential/tenant hygiene.
- **Recommended Fix:** If `sectionId` is provided, verify ownership via `sections` joined with `days` (`days.userId === user.id && days.date === payload.date`) before issuing the upload token; return `404` if not found.

#### 4. `PUT /api/media/upload/:token` buffers the entire request body in Worker memory
- **Location:** [apps/api/src/routes/media.ts](file:///Users/alisha/Desktop/Jour/apps/api/src/routes/media.ts#L100-L112)
- **Technical Explanation:** `const body = await c.req.arrayBuffer()` loads the entire uploaded file into Worker RAM before calling `MEDIA_BUCKET.put`. Cloudflare Workers have a 128 MB memory limit, while `MAX_MEDIA_FILE_SIZE` allows 50 MB files.
- **Potential Impact:** Concurrent video uploads or large files can trigger Worker OOM (`1102` errors) in production.
- **Recommended Fix:** Stream `c.req.raw.body` directly into `MEDIA_BUCKET.put` (using `Content-Length` validation or a size-counting `TransformStream`).

#### 5. Public media attachments are not viewable on `/u/:username` public profiles
- **Location:** [apps/api/src/routes/shares.ts](file:///Users/alisha/Desktop/Jour/apps/api/src/routes/shares.ts#L69-L114), [apps/web/src/pages/PublicSharePage.tsx](file:///Users/alisha/Desktop/Jour/apps/web/src/pages/PublicSharePage.tsx#L117-L120)
- **Technical Explanation:** `PublicSharePage.tsx` only renders media when `token` is defined (`day.media.length > 0 && token`), and `shares.ts` only exposes `/api/public/:token/media/:mediaId` (no `/api/public/u/:username/media/:mediaId` route exists).
- **Potential Impact:** Publicly marked photos/videos do not appear on `/u/:username` profile pages.
- **Recommended Fix:** Add `GET /api/public/u/:username/media/:mediaId` (verifying `user.isPublicProfile === true` and `media.isPublic === true`) and update `PublicSharePage.tsx` to use it when `mode === 'username'`.

#### 6. No rate limiting on authentication, upload, or public share endpoints
- **Location:** [apps/api/src/index.ts](file:///Users/alisha/Desktop/Jour/apps/api/src/index.ts#L38-L53)
- **Technical Explanation:** Section 11 specifies rate limiting for sensitive operations, but no rate-limiting middleware is currently applied to `/api/auth/*`, `/api/media/*`, or `/api/public/*`.
- **Potential Impact:** Susceptibility to credential stuffing, brute-force login attempts, or upload-token spam.
- **Recommended Fix:** Configure Cloudflare Rate Limiting bindings (`[[ratelimits]]` in `wrangler.toml`) or Better Auth's built-in rate limiter on `/api/auth/*`, `/api/media/upload-url`, and `/api/public/*`.

---

### MEDIUM

#### 7. `ensureDay` race condition on concurrent day creation
- **Location:** [apps/api/src/services/journal.ts](file:///Users/alisha/Desktop/Jour/apps/api/src/services/journal.ts#L106-L145)
- **Technical Explanation:** `ensureDay` performs a read-then-insert (`getDayDetail` -> `db.insert(days)`). Two concurrent requests for a brand-new date (e.g., autosaving title while clicking "Start today's story" or adding a tag) can both see `null` and race on `INSERT`, causing one to fail with `UNIQUE constraint failed: days.user_id, days.date`.
- **Recommended Fix:** Use `onConflictDoNothing()` on `days` insert, then re-fetch the existing `days` row before provisioning default sections only if the current call created the row.

#### 8. `POST /api/media/complete` is not idempotent
- **Location:** [apps/api/src/routes/media.ts](file:///Users/alisha/Desktop/Jour/apps/api/src/routes/media.ts#L117-L143)
- **Technical Explanation:** Calling `/api/media/complete` twice with the same valid token attempts to insert the same `media.id` primary key twice, resulting in a 500 error.
- **Recommended Fix:** Check if `media.id` already exists for `user.id` and return `200` with the existing record.

#### 9. Debounced autosave can drop edits on rapid navigation
- **Location:** [apps/web/src/pages/DayPage.tsx](file:///Users/alisha/Desktop/Jour/apps/web/src/pages/DayPage.tsx#L67-L92), [apps/web/src/components/journal/RichNoteEditor.tsx](file:///Users/alisha/Desktop/Jour/apps/web/src/components/journal/RichNoteEditor.tsx#L109-L120)
- **Technical Explanation:** Navigating away within the 600ms debounce window triggers `clearTimeout(timer)` in the `useEffect` cleanup without flushing the pending `PATCH` request.
- **Recommended Fix:** Flush pending dirty state on `onBlur` and on component unmount (or warn via `beforeunload` when `saving` / dirty).

#### 10. Missing `X-Content-Type-Options: nosniff` on media responses
- **Location:** [apps/api/src/routes/media.ts](file:///Users/alisha/Desktop/Jour/apps/api/src/routes/media.ts#L159-L166), [apps/api/src/routes/shares.ts](file:///Users/alisha/Desktop/Jour/apps/api/src/routes/shares.ts#L105-L113)
- **Technical Explanation:** While `image/svg+xml` and `text/html` are excluded from `ALLOWED_MIME_TYPES`, `text/plain` and `application/pdf` are served inline without `X-Content-Type-Options: nosniff`.
- **Recommended Fix:** Add `'X-Content-Type-Options': 'nosniff'` to both authenticated and public media responses.

#### 11. Non-constant-time HMAC signature comparison in `verifyUploadToken`
- **Location:** [apps/api/src/services/media.ts](file:///Users/alisha/Desktop/Jour/apps/api/src/services/media.ts#L76-L77)
- **Technical Explanation:** `if (sig !== expectedSig)` uses standard string equality.
- **Recommended Fix:** Use `crypto.subtle.verify` directly on the decoded signature bytes for constant-time verification.

#### 12. Unvalidated numeric query parameters in `GET /api/search`
- **Location:** [apps/api/src/routes/search.ts](file:///Users/alisha/Desktop/Jour/apps/api/src/routes/search.ts#L80-L101)
- **Technical Explanation:** Passing non-numeric `limit=abc` or `offset=abc` produces `NaN`, causing `slice(offset, offset + limit)` to return an empty list instead of a `400` validation error.
- **Recommended Fix:** Validate query parameters using `@hono/zod-validator` (`z.coerce.number().int()`).

---

### LOW

#### 13. `lint` scripts only run `tsc --noEmit`
- **Location:** All `package.json` files (`"lint": "tsc --noEmit"`).
- **Recommended Fix:** Add ESLint with `eslint-plugin-react-hooks` and TypeScript rules for real static analysis.

#### 14. Missing React Error Boundary
- **Location:** [apps/web/src/App.tsx](file:///Users/alisha/Desktop/Jour/apps/web/src/App.tsx)
- **Recommended Fix:** Wrap routes in an `ErrorBoundary` component so unexpected runtime errors render a recovery UI instead of a blank screen.

#### 15. `apps/api/wrangler.toml` uses placeholder `database_id`
- **Location:** [apps/api/wrangler.toml](file:///Users/alisha/Desktop/Jour/apps/api/wrangler.toml#L9)
- **Note:** Expected for local development; must be replaced with the real Cloudflare D1 ID before production deployment (documented in [docs/deployment.md](file:///Users/alisha/Desktop/Jour/docs/deployment.md)).

---

## Verified vs. Implemented-Only Matrix

| Area | Status | Evidence |
|---|---|---|
| Email/password signup, login, logout, session persistence | **Verified** | Tested in [tests/auth.test.ts](file:///Users/alisha/Desktop/Jour/tests/auth.test.ts) |
| Google OAuth integration | **Implemented only** | Configured in [packages/auth/src/index.ts](file:///Users/alisha/Desktop/Jour/packages/auth/src/index.ts); not exercised in automated tests (requires live OAuth credentials) |
| Calendar date & leap-year math, monthly & year APIs, tenant isolation | **Verified** | Tested in [tests/dates.test.ts](file:///Users/alisha/Desktop/Jour/tests/dates.test.ts) & [tests/calendar.test.ts](file:///Users/alisha/Desktop/Jour/tests/calendar.test.ts) |
| Daily journal CRUD, default sections, notes, tenant isolation | **Verified** | Tested in [tests/journal.test.ts](file:///Users/alisha/Desktop/Jour/tests/journal.test.ts) |
| R2 upload tokens, MIME allowlist, private media isolation | **Verified** | Tested in [tests/media.test.ts](file:///Users/alisha/Desktop/Jour/tests/media.test.ts) (in-memory R2 shim) |
| Tags & search filtering + isolation | **Verified** | Tested in [tests/search.test.ts](file:///Users/alisha/Desktop/Jour/tests/search.test.ts) |
| Day-level public sharing, section/media visibility, revocation | **Verified** | Tested in [tests/sharing.test.ts](file:///Users/alisha/Desktop/Jour/tests/sharing.test.ts) |
| Month-level & `/u/:username` public sharing | **Implemented only** | Implemented in [sharing.ts](file:///Users/alisha/Desktop/Jour/apps/api/src/services/sharing.ts); missing dedicated integration tests & `/u/:username` media route |
| Account deletion (D1 cascade + R2 cleanup) | **Verified** | Tested in [tests/account-deletion.test.ts](file:///Users/alisha/Desktop/Jour/tests/account-deletion.test.ts) |
| Frontend UI rendering, autosave, mobile responsiveness | **Implemented only** | Typechecked & built via Vite (`apps/web/dist`); no browser/DOM E2E tests yet |
| Cloudflare Worker bundle & asset routing | **Failed validation** | `wrangler deploy --dry-run` failed on `assets.run_worker_first` |

---

## Recommended Next Steps (Awaiting Approval)

1. Fix **CRITICAL #1** (`apps/api/wrangler.toml` `run_worker_first` / Wrangler v4) and re-run `wrangler deploy --dry-run`.
2. Fix **HIGH #2–#5** (`deleteDay` R2 cleanup, `sectionId` ownership check, streaming R2 upload, `/u/:username/media/:mediaId` endpoint) and **MEDIUM #7–#12**.
3. Add missing integration tests for month/profile shares, `deleteDay` R2 cleanup, `sectionId` authorization, and idempotent `/api/media/complete`.
