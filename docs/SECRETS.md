# Secrets Management & Rotation Checklist

## Guarantees
- `.env*` files (except `.env.example`) are gitignored; [scripts/secrets-scan.ts](file:///d:/App%20Winrar%20Files/Yumeverse%20Ai%20Chat%20(working)/scripts/secrets-scan.ts) scans all tracked files for leaked keys.
- `SUPABASE_SERVICE_ROLE_KEY` is used server-side only (`lib/supabase/server.ts` `createAdminClient()`); never imported in `"use client"` components or exposed via `NEXT_PUBLIC_*`.

## Rotation Checklist (Quarterly & Incident-Triggered)
1. **Supabase Service Role & Anon Keys**: Rotate in Supabase Project Settings → API; update host env vars and redeploy.
2. **LLM_API_KEY & EMBEDDING_API_KEY**: Issue new key in provider console, update host env, revoke old key after deploy settles.
3. **IMAGE_MODERATION_API_KEY / HASH_MATCH_API_KEY / SAFETY_CLASSIFIER_API_KEY**: Rotate and verify fail-closed health.
4. **IP_HASH_SALT & HEALTH_INTERNAL_SECRET & MEMORY_WORKER_SECRET**: Generate 32-byte random hex secrets and update cron/worker headers simultaneously.
5. **ERROR_REPORTING_DSN**: Rotate ingest key if compromised.
6. **AGE_VERIFICATION_WEBHOOK_SECRET**: Rotate in verification provider & app env together.
