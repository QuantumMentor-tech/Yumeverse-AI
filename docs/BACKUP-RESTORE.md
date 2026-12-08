# Backup & Restore Procedure

## Automated & Local Scripts
- **Backup**: [scripts/backup-db.ps1](file:///d:/App%20Winrar%20Files/Yumeverse%20Ai%20Chat%20(working)/scripts/backup-db.ps1) runs `pg_dump --no-owner --no-privileges --clean --if-exists` to `backups/yumeverse-YYYYMMDD-HHMMSS.sql` (gitignored).
- **Restore**: [scripts/restore-db.ps1](file:///d:/App%20Winrar%20Files/Yumeverse%20Ai%20Chat%20(working)/scripts/restore-db.ps1) restores a dump into a target Postgres URL via `psql -v ON_ERROR_STOP=1`.

## Restore Drill Steps
1. Start local Supabase (`pnpm db:start`).
2. Take a backup:
   ```powershell
   powershell -ExecutionPolicy Bypass -File scripts/backup-db.ps1
   ```
3. Reset a fresh local database (`pnpm db:reset`) and run the restore script:
   ```powershell
   powershell -ExecutionPolicy Bypass -File scripts/restore-db.ps1 -BackupFile backups/yumeverse-<timestamp>.sql
   ```
4. Verify row counts on `profiles`, `characters`, `conversations`, `messages`, `memories`, and run `node scripts/rls-audit.ts`.

*Note: Local restore drill execution is pending on this workstation because Docker Desktop is not installed.*
