# Yumeverse

A free AI character-chat and roleplay web app for adults (18+).

## Tech Stack

- **Framework:** Next.js 14 (App Router, strict TypeScript)
- **Styling:** Tailwind CSS + shadcn/ui + CSS design tokens (`Inter` & `Sora`)
- **Backend / Auth / DB:** Supabase (Postgres, RLS, Auth, Storage)
- **Validation:** Zod
- **Testing:** Vitest (unit) + Playwright (E2E)
- **Package Manager:** pnpm

## Local Development Setup (Windows)

### Prerequisites
- Docker Desktop (with WSL 2 backend enabled and running)
- Node.js 20 LTS or newer
- `pnpm` (`npm install -g pnpm`)

### Steps
1. **Install dependencies:**
   ```powershell
   pnpm install
   ```
2. **Start local Supabase:**
   ```powershell
   pnpm db:start
   ```
   Copy `.env.example` to `.env.local` and fill in the local `API URL`, `anon key`, and `service_role key` printed by `supabase start`.
3. **Run the app:**
   ```powershell
   pnpm dev
   ```
   Or double-click `run.bat`.

### Local Auth Notes
- **Email Confirmation (Inbucket):** Local confirmation emails are captured at `http://127.0.0.1:54324`.
- **Google OAuth:** Add `http://127.0.0.1:54321/auth/v1/callback` to Authorized Redirect URIs in Google Cloud Console and set `SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID` and `SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET` in `.env.local`.

## Scripts

- `pnpm dev` — Start Next.js dev server
- `pnpm build` — Build production bundle
- `pnpm lint` — Run ESLint
- `pnpm typecheck` — Run TypeScript check (`tsc --noEmit`)
- `pnpm test` — Run Vitest unit tests
- `pnpm test:e2e` — Run Playwright E2E tests
- `pnpm db:start` / `db:stop` / `db:reset` / `db:status` — Manage local Supabase

## Deployment

See [DEPLOYMENT.md](./DEPLOYMENT.md) for migrating from local Docker Supabase to a hosted Supabase project.

## License

[MIT](./LICENSE)
