# JOUR

**Every day, a story.**

JOUR is a personal digital calendar, life journal, and digital archive built with React, TypeScript, Tailwind CSS, Hono, Better Auth, Drizzle ORM, Cloudflare Workers, Cloudflare D1, and Cloudflare R2.

## Workspace Structure

- `apps/web` — React + Vite + Tailwind CSS frontend
- `apps/api` — Hono REST API on Cloudflare Workers
- `packages/database` — Drizzle ORM schema & D1 migrations
- `packages/auth` — Better Auth configuration (email/password + Google OAuth)
- `packages/shared` — Shared types, contracts, and pure calendar date utilities
- `tests` — Vitest integration & unit test suite
- `docs` — Deployment and architecture documentation

## Quick Start

```bash
pnpm install
cp apps/api/.dev.vars.example apps/api/.dev.vars
pnpm db:migrate:local
pnpm dev:api
pnpm dev:web
```

## Verification

```bash
pnpm test
pnpm typecheck
pnpm lint
pnpm --filter @jour/web build
```

See [docs/deployment.md](docs/deployment.md) for full Cloudflare production deployment instructions.
