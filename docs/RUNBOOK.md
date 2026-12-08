# Yumeverse Operator Runbook

## Daily Tasks
1. **Check Cost & Budget Guard (`/admin/usage`)**: Confirm daily spend vs `DAILY_BUDGET_USD`, service mode (`normal`/`conserve`/`at_capacity`), and error/breaker counters.
2. **Triage Safety Reports (`/admin/reports`, `/admin/escalations`)**: Prioritize any Priority-1 reports immediately (target: 0 unresolved P1 reports).
3. **Check Image Moderation Queue (`/admin/images`)**: Review any `needs_review` avatar uploads.
4. **Verify Health**: Confirm `GET /api/health` returns `200`.

## Weekly Tasks
1. **Review Audit Log (`/admin/audit`)**: Inspect staff actions, kill-switch toggles, and account suspensions/bans.
2. **Review Dependency & Security Hygiene**: Run `pnpm audit --audit-level=high` and `node scripts/secrets-scan.ts`.
3. **Verify Backups & Retention**: Confirm automated DB backups succeeded and `cleanup_old_usage_events()` retention job is running.
4. **Rotate Secrets (Quarterly / On Incident)**: Follow [SECRETS.md](file:///d:/App%20Winrar%20Files/Yumeverse%20Ai%20Chat%20(working)/docs/SECRETS.md).
