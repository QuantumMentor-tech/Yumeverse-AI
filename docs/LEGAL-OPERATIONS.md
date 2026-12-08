# Legal & Safety Operations Runbook

> **Important:** This runbook is an operational checklist for site administrators and is **not legal advice**. Always consult qualified legal counsel in your jurisdiction and your hosting provider's jurisdiction regarding mandatory reporting, data retention, and copyright compliance.

---

## 1. CSAM Hash-Match Escalation (`escalations.kind = 'csam_hash_match'`)

When `HASH_MATCH_PROVIDER` flags an uploaded image:
1. **What happened automatically:**
   - The upload was blocked and quarantined in `avatars-pending` (never copied to public `avatars`).
   - The uploader's account was set to `status = 'suspended'`.
   - An escalation row (`csam_hash_match`) was created with **only IDs and timestamps** (no image bytes, no text).
   - **Never view, download, copy, or forward the quarantined image.**
2. **Immediate operator steps:**
   - Contact qualified legal counsel in your country and your hosting country immediately regarding mandatory reporting obligations (e.g., NCMEC / local law enforcement).
   - Preserve database records and quarantined storage objects intact as potential evidence until counsel or law enforcement instructs otherwise.
   - Terminate the account (`ban`) once legal preservation steps are confirmed.

---

## 2. DMCA Takedown & Counter-Notice Process

- **Takedown requests** submitted at `/dmca/report` are stored in `public.dmca_notices` and visible in `/admin/escalations` (or admin DMCA view).
- Review the claimant's good-faith and accuracy statements, disable access to the identified character/avatar if valid, and notify the uploader with the notice reference.
- **Counter-notice process (stub):** If a creator believes their work was removed by mistake or misidentification, they may submit a written counter-notice containing:
  1. Physical or electronic signature.
  2. Identification of the removed material and its prior URL.
  3. Statement under penalty of perjury of good-faith belief that removal was a mistake.
  4. Name, address, phone number, and consent to federal/local court jurisdiction.
  *(TODO: Wire automated counter-notice intake and 10–14 business day restoration timer with legal counsel.)*

---

## 3. Pre-Launch Legal Review TODOs

- Have qualified counsel review all drafts in `/terms`, `/privacy`, `/content-policy`, `/acceptable-use`, `/dmca`, and `/cookies`.
- Populate `REAL_PERSON_NAME_BLOCKLIST` in `lib/safety/blocklist.ts`.
- Populate regional crisis hotlines in `lib/safety/crisis-resources.ts`.
- Connect `AGE_VERIFICATION_PROVIDER` if deploying to regions requiring third-party ID/age verification (`AGE_VERIFICATION_REGIONS`).
