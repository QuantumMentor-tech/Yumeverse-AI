# Yumeverse

A free AI character-chat and roleplay web app for adults (18+).

## Tech Stack

- **Framework:** Next.js 14 (App Router, strict TypeScript)
- **Styling:** Tailwind CSS + shadcn/ui + CSS design tokens (`Inter` & `Sora`)
- **Backend / Auth / DB:** Supabase (Postgres, RLS, Auth, Storage, `pgvector`)
- **Cache / Rate Limiting:** Redis (`ioredis` with 50%-capped in-memory fallback)
- **Validation:** Zod
- **Testing:** Vitest (unit & safety red-team) + Playwright + `@axe-core/playwright` (E2E & WCAG 2.2 AA)
- **Package Manager:** pnpm

## Local Development Setup (Windows)

### Prerequisites
- Docker Desktop (with WSL 2 backend enabled and running)
- Node.js 20 LTS or newer
- `pnpm` (`npm install -g pnpm`)

### Quick Start (`run.bat`)
Double-click `run.bat` (or run `.\run.bat` in PowerShell). It automatically:
1. Checks `pnpm` and runs `pnpm install` if `node_modules` is missing.
2. Copies `.env.example` to `.env.local` if needed.
3. Starts local Redis (`docker compose up -d redis`) and local Supabase (`pnpm db:start`) when Docker is available.
4. Sets `NODE_OPTIONS=--max-old-space-size=4096` and launches `pnpm dev` on `http://localhost:3000`.

### Manual Steps (Windows PowerShell)
1. **Install dependencies:**
   ```powershell
   pnpm install
   ```
2. **Start Redis and local Supabase:**
   ```powershell
   docker compose up -d redis
   pnpm db:start
   ```
   Copy `.env.example` to `.env.local` and fill in the local `API URL`, `anon key`, `service_role key` printed by `supabase start`, plus `LLM_BASE_URL`, `LLM_API_KEY`, `LLM_MODEL`, `EMBEDDING_BASE_URL`, `EMBEDDING_API_KEY`, and `ALLOW_UNSAFE_START=true` for local dev.
3. **Run the app:**
   ```powershell
   pnpm dev
   ```
4. **Optional mock LLM / load testing:**
   ```powershell
   node scripts/mock-llm.ts
   node scripts/load-test.ts
   ```
5. **Production build (Windows heap flag recommended):**
   ```powershell
   $env:NODE_OPTIONS="--max-old-space-size=4096"
   pnpm build
   ```

### Local Auth Notes
- **Email Confirmation (Inbucket):** Local confirmation emails are captured at `http://127.0.0.1:54324`.
- **Google OAuth:** Add `http://127.0.0.1:54321/auth/v1/callback` to Authorized Redirect URIs in Google Cloud Console and set `SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID` and `SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET` in `.env.local`.

## Scripts

- `pnpm dev` — Start Next.js dev server
- `pnpm build` — Build production bundle
- `pnpm lint` — Run ESLint
- `pnpm typecheck` — Run TypeScript check (`tsc --noEmit`)
- `pnpm test` — Run Vitest unit & safety red-team tests
- `pnpm test:e2e` — Run Playwright desktop (1280) & mobile (360) E2E + axe suites
- `pnpm verify` — Full CI gate (`lint`, `typecheck`, `test`, `rls-audit`, `secrets-scan`, `build`, `test:e2e`)
- `pnpm db:start` / `db:stop` / `db:reset` / `db:status` — Manage local Supabase

## Documentation

- [docs/DEPLOYMENT.md](./docs/DEPLOYMENT.md) — Production deployment, AUP checks, staged rollout, and rollback
- [docs/LAUNCH-CHECKLIST.md](./docs/LAUNCH-CHECKLIST.md) — Pre-launch sign-off checklist
- [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) — System architecture diagram & modules
- [docs/RUNBOOK.md](./docs/RUNBOOK.md) — Daily/weekly operator tasks
- [docs/INCIDENTS.md](./docs/INCIDENTS.md) — Incident response playbooks
- [docs/BACKUP-RESTORE.md](./docs/BACKUP-RESTORE.md) — Postgres backup & restore drill
- [docs/SECRETS.md](./docs/SECRETS.md) — Secrets rotation checklist
- [docs/A11Y.md](./docs/A11Y.md) — Accessibility (WCAG 2.2 AA) smoke notes
- [docs/PERFORMANCE.md](./docs/PERFORMANCE.md) — Bundle sizes, optimizations & DB indexes
- [docs/SEED-REVIEW.md](./docs/SEED-REVIEW.md) — All 20 official characters for review
- [docs/KNOWN-ISSUES.md](./docs/KNOWN-ISSUES.md) — Known issues & deferred scope

## License

[MIT](./LICENSE)
