param(
  [Parameter(Mandatory = $true)][string]$BackupFile,
  [string]$TargetDbUrl = $env:RESTORE_TEST_DB_URL
)

if (-not (Test-Path $BackupFile)) {
  Write-Error "Backup file not found: $BackupFile"
  exit 1
}

if (-not $TargetDbUrl) {
  $TargetDbUrl = "postgresql://postgres:postgres@127.0.0.1:54322/postgres"
}

Write-Host "Restoring $BackupFile into $TargetDbUrl ..."
psql "$TargetDbUrl" -v ON_ERROR_STOP=1 -f "$BackupFile"
if ($LASTEXITCODE -ne 0) {
  Write-Error "Restore failed with exit code $LASTEXITCODE"
  exit $LASTEXITCODE
}
Write-Host "Restore drill succeeded."
