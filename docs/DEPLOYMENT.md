# Yumeverse Production Deployment Plan

> **Important:** Prepare only — do not deploy until every item in **Step 1 (Acceptable-Use Policy Confirmation)** and [LAUNCH-CHECKLIST.md](file:///d:/App%20Winrar%20Files/Yumeverse%20Ai%20Chat%20(working)/docs/LAUNCH-CHECKLIST.md) is verified.

---

## Step 1 (Mandatory First Step): Provider Acceptable-Use Policy Confirmation
Before provisioning or pointing production traffic to any host or AI provider, **read each provider's acceptable-use policy (AUP) and obtain written confirmation (support ticket or explicit terms) that 18+ adult-oriented fictional AI chat is permitted.** Never assume an adult app is allowed.

Check these policy categories and URLs before signing contracts:
1. **Web App Host** (e.g., Vercel, Fly.io, Railway, Render): Terms of Service & Acceptable Use Policy (adult/NSFW content clauses).
2. **Hosted Postgres / Auth / Storage** (Supabase): Supabase Acceptable Use Policy & Fair Use clauses.
3. **Hosted Redis** (Upstash, Redis Cloud): Acceptable Use Policy.
4. **LLM Provider** (OpenAI-compatible endpoint): Usage Policies (explicitly verify fictional adult roleplay vs prohibited content rules and data-retention terms).
5. **Embedding Provider**: Usage Policies (same verification).
6. **Email Provider** (Resend, Postmark, Amazon SES): Acceptable Use Policy (transactional confirmations & DMCA receipts).
7. **Image Moderation & Hash Matching Providers** (e.g., Hive, Sightengine, Thorn/PhotoDNA): Adult-content moderation onboarding & compliance requirements.

---

## Step 2: Environment Matrix

Production boot **fails automatically** ([lib/env.ts](file:///d:/App%20Winrar Files/Yumeverse%20Ai%20Chat%20(working)/lib/env.ts) via [instrumentation.ts](file:///d:/App%20Winrar%20Files/Yumeverse%20Ai%20Chat%20(working)/instrumentation.ts)) if `IMAGE_MODERATION_PROVIDER`, `HASH_MATCH_PROVIDER`, `SAFETY_CLASSIFIER_ENABLED`, `TRUSTED_PROXY_HEADER`, `LEGAL_TERMS_VERSION`, or `LEGAL_PRIVACY_VERSION` are missing in `NODE_ENV=production`. Set `ALLOW_UNSAFE_START=true` **only** in local dev or CI.

| Variable | Dev Default | Staging | Production | Owner |
| --- | --- | --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | `http://localhost:3000` | `https://staging.example.com` | `https://yumeverse.app` | Infra |
| `SITE_NOINDEX` | `true` | `true` | `true` until Stage 4 launch, then `false` | Owner |
| `MAINTENANCE_MODE` | `false` | `false` | `false` (toggle via env or `/admin/usage`) | Ops |
| `SIGNUPS_ENABLED` | `true` | `true` | `true` (kill switch in `/admin/usage`) | Ops |
| `INVITE_ONLY` | `false` | `true` | `true` (Stages 1–3) → `false` (Stage 4) | Owner |
| `LLM_BASE_URL` / `LLM_API_KEY` / `LLM_MODEL` | Mock / dev key | Staging key | Production key | Infra |
| `EMBEDDING_BASE_URL` / `EMBEDDING_API_KEY` | Mock / dev key | Staging key | Production key | Infra |
| `REDIS_URL` | `redis://127.0.0.1:6379` | Managed TLS Redis | Managed TLS Redis | Infra |
| `DAILY_BUDGET_USD` | `5` | `5` | Set per runway (`5`–`50`) | Owner |
| `IMAGE_MODERATION_PROVIDER` | empty (unsafe start) | Live provider | Required (non-empty) | Safety |
| `HASH_MATCH_PROVIDER` | empty (unsafe start) | Live provider | Required (non-empty) | Safety |
| `SAFETY_CLASSIFIER_ENABLED` | `false` | `true` | `true` | Safety |
| `ADMIN_MFA_REQUIRED` | `true` | `true` | `true` | Security |
| `ERROR_REPORTING_DSN` | empty | Staging DSN | Production DSN (scrubbed) | Ops |
| `ANALYTICS_PROVIDER` | `none` | `none` | `none` or cookieless adapter | Owner |

---

## Step 3: Domain, HTTPS, DNS & Email
- **HTTPS & HSTS**: Enforce HTTPS at edge; keep `Strict-Transport-Security` header enabled in `next.config.mjs`.
- **Transactional Email**: Configure SPF, DKIM, and DMARC (`p=quarantine` or `p=reject`) on the sending domain for auth confirmations, moderation notices, and DMCA receipts.
- **CDN & Avatar Purge**:
  - Public avatars reside in Supabase Storage `avatars` bucket (`public-read`, `private-write`).
  - When a moderator removes an avatar, delete the object from storage AND purge the CDN cache URL immediately; `invalidateCharacterCache()` clears Redis browse/detail entries.

---

## Step 4: Hosted Supabase Checklist
1. Apply migrations `0001` through `0007` (`supabase db push`).
2. Confirm `pgvector` extension is enabled.
3. Run `node scripts/rls-audit.ts` against the hosted DB and verify zero tables lack RLS.
4. Configure Auth: email confirmation **enabled**, production redirect URLs (`https://<domain>/auth/callback`), Google OAuth production credentials, and staff MFA (`ADMIN_MFA_REQUIRED=true`).
5. Verify Storage bucket `avatars` MIME types (`image/jpeg`, `image/png`, `image/webp`) and 2 MB limit.
6. Enable daily automated backups + Point-in-Time Recovery (PITR) and verify Transaction Pooler (port `6543`) for app traffic vs Direct (port `5432`) for migrations.

---

## Step 5: Staged Rollout Plan & Go/No-Go Criteria

| Stage | Audience | Flags | Go / No-Go Criteria |
| --- | --- | --- | --- |
| **1. Staging** | Owner only | `SITE_NOINDEX=true`, `INVITE_ONLY=true` | `pnpm verify` green; safety red-team passes; restore drill verified |
| **2. Closed Beta** | 10–20 invited adults (1–2 weeks) | `SITE_NOINDEX=true`, `INVITE_ONLY=true` | 5xx rate < 0.5%; cost/user within `DAILY_BUDGET_USD`; 0 unresolved P1 reports; report median resolution < 24h |
| **3. Widen Invites** | 50–200 invited adults | `SITE_NOINDEX=true`, `INVITE_ONLY=true` | Redis/DB CPU < 70%; circuit breaker never trips unexpectedly; budget guard tested |
| **4. Public Launch** | General 18+ public | `SITE_NOINDEX=false`, `INVITE_ONLY=false` | All Launch Checklist items checked off; staff MFA active; support inbox monitored |

---

## Step 6: Rollback Plan
1. **App Rollback**: Redeploy the previous immutable build artifact in the hosting dashboard.
2. **Instant Mitigation**: Use `/admin/usage` Kill Switches (`maintenance_mode`, `chat_disabled`, `signups_disabled`, `character_creation_disabled`, `image_uploads_disabled`) without waiting for a redeploy.
3. **Database Rollback**: For Phase 7 schema changes, apply [0007_phase7_polish_and_ops.down.sql](file:///d:/App%20Winrar%20Files/Yumeverse%20Ai%20Chat%20(working)/supabase/migrations/0007_phase7_polish_and_ops.down.sql) or restore the pre-deploy snapshot per [BACKUP-RESTORE.md](file:///d:/App%20Winrar%20Files/Yumeverse%20Ai%20Chat%20(working)/docs/BACKUP-RESTORE.md).
