# Yumeverse Deployment Guide (Local → Hosted Supabase)

This project is built with standard Supabase Postgres, Auth, and RLS so migrations and application code apply unchanged when moving from local Docker Supabase to a hosted Supabase project.

## 1. Hosted Supabase Setup
1. Create a new project in the [Supabase Dashboard](https://supabase.com/dashboard).
2. Link and push migrations from `/supabase/migrations`:
   ```bash
   pnpm exec supabase link --project-ref <your-project-ref>
   pnpm exec supabase db push
   ```
3. Run `/supabase/seed.sql` via the SQL Editor or `psql` to populate the 12 official characters.

## 2. Environment Variables
Update your hosting provider (e.g. Vercel) environment variables:
- `NEXT_PUBLIC_SUPABASE_URL`: Your hosted Project URL (`https://<ref>.supabase.co`)
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`: Your hosted `anon` public key
- `SUPABASE_SERVICE_ROLE_KEY`: Your hosted `service_role` key (server-only, never expose to client)
- `NEXT_PUBLIC_SITE_URL`: Your production domain (e.g. `https://yumeverse.app`)

## 3. Google OAuth Redirect URI
- **Local development**: `http://127.0.0.1:54321/auth/v1/callback`
- **Hosted production**: `https://<your-project-ref>.supabase.co/auth/v1/callback`
Add the production callback URL in **Google Cloud Console → APIs & Services → Credentials → OAuth 2.0 Client → Authorized redirect URIs**, and configure the Google Client ID & Secret in **Supabase Dashboard → Authentication → Providers → Google**.

## 4. Email Provider
- **Local development**: Confirmation emails are captured by Inbucket at `http://127.0.0.1:54324`.
- **Hosted production**: Configure a custom SMTP provider (Resend, Postmark, AWS SES) in **Supabase Dashboard → Project Settings → Auth → SMTP Settings** so confirmation and password-reset emails deliver reliably.

## 5. Changing Embedding Dimensions (`EMBEDDING_DIM`)
The database schema defaults to `vector(1024)` (`EMBEDDING_DIM=1024`). If you switch to an embedding model with a different dimension:
1. Create a new migration to drop `idx_memories_embedding_hnsw`, alter `public.memories.embedding` to `vector(<NEW_DIM>)`, update `match_memories` parameter type, and recreate the HNSW index.
2. Update `EMBEDDING_DIM` and `EMBEDDING_MODEL` in your environment.
3. Run the re-embedding script:
   ```bash
   pnpm exec tsx scripts/reembed-memories.ts
   ```

## 6. Usage Metrics Retention (`METRICS_RETENTION_DAYS`)
- **Locally**: Run `node scripts/cleanup-usage.ts` on demand or via Windows Task Scheduler.
- **Production (Supabase `pg_cron`)**: Enable the `pg_cron` extension in Supabase Dashboard and schedule daily cleanup:
  ```sql
  select cron.schedule(
    'cleanup-usage-events',
    '0 3 * * *',
    $$select public.cleanup_old_usage_events(90);$$
  );
  ```


