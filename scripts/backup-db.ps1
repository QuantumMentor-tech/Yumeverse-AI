param(
  [string]$DbUrl = $env:SUPABASE_DB_URL,
  [string]$OutDir = "backups"
)

if (-not $DbUrl) {
  $DbUrl = "postgresql://postgres:postgres@127.0.0.1:54322/postgres"
}

New-Item -ItemType Directory -Force -Path $OutDir | Out-Null
$Stamp = (Get-Date).ToUniversalTime().ToString("yyyyMMdd-HHmmss")
$OutFile = Join-Path $OutDir "yumeverse-$Stamp.sql"

Write-Host "Backing up database to $OutFile ..."
pg_dump --no-owner --no-privileges --clean --if-exists "$DbUrl" -f "$OutFile"
if ($LASTEXITCODE -ne 0) {
  Write-Error "pg_dump failed with exit code $LASTEXITCODE"
  exit $LASTEXITCODE
}
Write-Host "Backup complete: $OutFile"
