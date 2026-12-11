# JOUR

**Every day, a story.**

JOUR is a personal digital calendar, life journal, and digital archive built with React, TypeScript, Tailwind CSS, Hono, Better Auth, Drizzle ORM, Cloudflare Workers, Cloudflare D1, and Cloudflare R2.

## Workspace Structure

- `apps/web` — React + Vite + Tailwind CSS frontend
- `apps/api` — Hono REST API on Cloudflare Workers
- `packages/database` — Drizzle ORM schema & D1 migrations
- `packages/auth` — Better Auth configuration
- `packages/shared` — Shared types, contracts, and date utilities
