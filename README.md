# Yumeverse

A free AI character-chat and roleplay web app for adults (18+).

## Tech Stack

- **Framework:** Next.js 14 (App Router, strict TypeScript)
- **Styling:** Tailwind CSS + shadcn/ui + CSS design tokens (`Inter` & `Sora`)
- **Backend / Auth / DB:** Supabase (Postgres, RLS, Auth, Storage, `pgvector`)
- **Cache / Rate Limiting:** Redis (`ioredis`)
- **Validation:** Zod
- **Testing:** Vitest (unit & red-team) + Playwright + `@axe-core/playwright` (E2E & WCAG 2.2 AA)
- **Package Manager:** pnpm

## Local Development Setup (Windows PowerShell)

### Prerequisites
- Docker Desktop (with WSL 2 backend enabled and running)
- Node.js 20 LTS or newer
- `pnpm` (`npm install -g pnpm`)

### Steps
1. **Install dependencies:**
   ```powershell
   pnpm install
   ```
2. **Start Redis and local Supabase:**
   ```powershell
   docker compose up -d redis
   pnpm db:start
   ```
   Copy `.env.example` to `.env.local` and fill in the local `API URL`, `anon key`, and `service_role key` printed by `supabase start` (plus `ALLOW_UNSAFE_START=true` for local dev).
3. **Run the app:**
   ```powershell
   pnpm dev
   ```
4. **Build (Windows heap flag recommended):**
   ```powershell
   $env:NODE_OPTIONS="--max-old-space-size=4096"
   pnpm build
   ```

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
- [docs/SEED-REVIEW.md](./docs/SEED-REVIEW.md) — All 20 official characters for review
- [docs/KNOWN-ISSUES.md](./docs/KNOWN-ISSUES.md) — Known issues & deferred scope

## License

[MIT](./LICENSE)
