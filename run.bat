@echo off
setlocal

echo ==========================================
echo   Yumeverse - Local Development Launcher
echo ==========================================
echo.

where pnpm >nul 2>nul
if %errorlevel% neq 0 (
  echo [ERROR] pnpm is not installed or not on PATH.
  echo Install it with: npm install -g pnpm
  pause
  exit /b 1
)

if not exist ".env.local" (
  echo [WARN] .env.local not found. Copying .env.example to .env.local...
  copy ".env.example" ".env.local" >nul
  echo Please fill in NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, and SUPABASE_SERVICE_ROLE_KEY in .env.local.
)

where docker >nul 2>nul
if %errorlevel% equ 0 (
  echo Checking local Supabase status...
  call pnpm db:status >nul 2>nul
  if %errorlevel% neq 0 (
    echo Starting local Supabase...
    call pnpm db:start
  ) else (
    echo Local Supabase is already running.
  )
) else (
  echo [WARN] Docker not found on PATH. Skipping local Supabase start.
)

echo.
echo Starting Next.js dev server on http://localhost:3000 ...
call pnpm dev
