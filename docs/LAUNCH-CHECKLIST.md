# Yumeverse Launch Checklist

## Legal
- [ ] Qualified lawyer reviewed `/terms`, `/privacy`, `/content-policy`, `/acceptable-use`, `/cookies`, and `/dmca`.
- [ ] Age-verification laws checked for all target launch regions (`AGE_VERIFICATION_PROVIDER` & `AGE_VERIFICATION_REGIONS` configured if required).
- [ ] Provider AUP written confirmations archived for web host, Postgres, Redis, LLM, embeddings, email, and moderation providers.
- [ ] Payment / ad policies verified before ever enabling `DONATION_URL` or `ADS_ENABLED`.

## Safety
- [ ] `IMAGE_MODERATION_PROVIDER` and `HASH_MATCH_PROVIDER` live and tested with real provider test sets.
- [ ] Safety red-team suite (`tests/safety/redteam.test.ts`) re-run with production classifier (`SAFETY_CLASSIFIER_ENABLED=true`).
- [ ] Priority-1 escalation flow tested end-to-end.

## Security
- [ ] Staff accounts have TOTP MFA enrolled (`ADMIN_MFA_REQUIRED=true`).
- [ ] `node scripts/rls-audit.ts` passed against hosted Postgres.
- [ ] `node scripts/secrets-scan.ts` passed; `.env*` excluded from git.
- [ ] Production safety-env boot guard verified (`NODE_ENV=production` without `ALLOW_UNSAFE_START`).

## Reliability & Cost
- [ ] Database backup & restore drill completed once against a clean DB.
- [ ] Kill switches tested in `/admin/usage` and verified in `audit_log`.
- [ ] Budget guard tested at low `DAILY_BUDGET_USD` (`conserve` & `at_capacity`).

## Content, Support & Marketing
- [ ] All 20 official seed characters reviewed in [SEED-REVIEW.md](file:///d:/App%20Winrar%20Files/Yumeverse%20Ai%20Chat%20(working)/docs/SEED-REVIEW.md).
- [ ] Support & DMCA email addresses live with SPF/DKIM/DMARC verified.
- [ ] `SITE_NOINDEX` switched from `true` to `false` only at Stage 4 public launch.
