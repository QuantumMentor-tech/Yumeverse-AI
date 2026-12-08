# Known Issues & Deferred Scope

## Operational / Verification Gaps (Local Windows Environment)
1. **Docker Desktop Not Installed Locally (Medium)**
   - **Impact**: `pnpm db:start`, `pnpm db:reset`, `docker compose up -d redis`, live `scripts/rls-audit.ts`, live `scripts/load-test.ts`, Playwright E2E + axe browser runs, backup/restore drill, and Lighthouse mobile audits could not be executed locally.
   - **Suggested Fix**: Install Docker Desktop (or run in GitHub Actions [ci.yml](file:///d:/App%20Winrar%20Files/Yumeverse%20Ai%20Chat%20(working)/.github/workflows/ci.yml)) and execute `pnpm verify` 3× against the live stack.
2. **`next build` Worker Heap Limit on Windows (Low)**
   - **Impact**: Running `pnpm build` with default Node heap limits can fail with exit code 134 during type/lint worker checks.
   - **Suggested Fix**: `scripts/verify.ts` sets `NODE_OPTIONS=--max-old-space-size=4096`; use that in PowerShell when running `pnpm build` directly.
3. **`pnpm audit --audit-level=high` Advisories in Pinned Core Packages (Medium)**
   - **Impact**: `pnpm audit` reports 14 high and 6 critical advisories across pinned Phase 1 packages (`next@14.2.x`, `vitest@2.x`, `zod@3.x`) that require major-version upgrades.
   - **Suggested Fix**: Schedule a dedicated framework upgrade pass (Next 15, Vitest 3, Zod 4) before public launch.

## Deferred Product Scope (Post-Launch / Not Built in Phases 1–7)
- AI image generation for avatars/scenes
- Voice chat / TTS / STT
- Group chats (multi-character rooms)
- Creator marketplace / tipping / paid subscriptions
- Multi-language UI localization (copy is centralized in `lib/copy/index.ts` for future translation)
