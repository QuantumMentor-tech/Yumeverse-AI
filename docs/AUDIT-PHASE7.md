# Yumeverse Phase 7 Pre-Polish Audit

Generated: 2026-12-08  
Scope: Every route in `app/`, shared UI primitives in `components/ui/`, and feature components in `components/features/`.

---

## 1. Cross-Cutting Findings

1. **Theme & Contrast**
   - `app/globals.css` defines `:root` (dark) and `:root.light` tokens, but **no theme toggle, cookie persistence, or SSR class application** exists in `app/layout.tsx`, `app/settings/page.tsx`, or `components/features/user-menu.tsx`.
   - **Hardcoded hex scan**: `0` hardcoded hex colors found across `app/` and `components/`. However, there is no automated test/lint rule yet to enforce this.
   - **Light-theme contrast warning**: In `:root.light`, `--color-warning` (`#d97706`) on `--color-surface` (`#ffffff`) has ~3.19:1 contrast (below WCAG 2.2 AA 4.5:1 for normal text), and `--color-accent` (`#db2777`) / `--color-success` (`#059669`) need verification for text-on-surface contrast vs badge/border usage.
2. **Route Boundaries (Loading / Error / 404 / Offline / Maintenance)**
   - **0** `loading.tsx`, `error.tsx`, `not-found.tsx`, or `global-error.tsx` files exist in `app/`. Unhandled server/client errors fall back to Next.js defaults instead of branded boundaries with a "Try again" action.
   - No `/offline` or `/maintenance` page exists yet.
3. **Motion & CLS**
   - No `prefers-reduced-motion` CSS or utility rules exist yet.
   - `next/font/google` (`Inter`, `Sora`) uses `display: "swap"` and `subsets: ["latin"]`.
4. **Mobile Layout (360px) & Touch Targets**
   - `html, body` sets `overflow-x-hidden`, and `MobileNav` renders a fixed bottom bar.
   - **Touch target violations (< 44×44px)**:
     - `components/features/chat-message.tsx`: inline message action buttons (`px-1.5 py-1 text-xs`).
     - `components/features/chat-sidebar.tsx`: delete conversation button (`p-1.5`).
     - `components/features/character-filters.tsx`: genre/sort chips (`px-3 py-1.5 text-xs`).
     - `components/features/footer.tsx`: inline text links lack generous vertical tap spacing on narrow screens.
   - **Admin tables** (`/admin/reports`, `/admin/users`, `/admin/audit`, `/admin/usage`): wide tables need horizontal scroll wrappers and responsive card/stack behavior at 360px.
5. **Accessibility (WCAG 2.2 AA)**
   - **Present**: `Skip to content` link in `app/layout.tsx`, `<main id="main-content">` landmarks in layouts/shells, `focus-visible:ring-2` on core controls.
   - **Missing**:
     - Polite `aria-live` announcement on chat stream completion (without reading per-token updates).
     - Automated `axe` coverage across routes/themes/viewports and keyboard-only Playwright walkthrough tests.
     - Color-independent signals check on usage meter, relationship stage badges, and form errors (`aria-describedby` audit across all forms).
     - Consistent focus trapping, focus return, and `Escape` handling across all custom dialogs/sheets (`ConfirmDialog`, `ReportDialog`, `MemorySheet`, `SceneSwitcher`).
6. **Onboarding, Copy & Help**
   - `/onboarding` currently collects birthdate + display name only; no 3-step genre/memory/first-chat onboarding sheet, no `"Start here"` / `"For you"` Home rows, no in-chat first-message tooltip hints, and no `/help` FAQ route.
   - User-facing copy is scattered inline; no `/lib/copy` module exists yet.
7. **PWA, SEO & Operations**
   - No `manifest.webmanifest`, shell-only service worker, `robots.txt`, `sitemap.xml`, or OG character card generator yet.
   - `SITE_NOINDEX`, `MAINTENANCE_MODE`, `SIGNUPS_ENABLED`, `INVITE_ONLY`, and `ERROR_REPORTING_DSN` scrubbing are not yet implemented.
8. **Lighthouse & Bundle Baseline**
   - Live Lighthouse scores (`Performance`, `Accessibility`, `Best Practices`, `SEO`) could not be measured locally yet because Docker Desktop (needed for local Supabase + Redis) is not installed on this machine; Lighthouse will be run in a Docker/CI-enabled environment alongside Task 7.5/7.9.
   - Current `next build` First Load JS highlights (shared `87.3 kB`):
     - `/` (Dynamic): `226 kB` (heaviest public route; target optimization via dynamic imports & SSR split in Task 7.5)
     - `/login` / `/signup`: `191 kB` / `192 kB`
     - `/admin/mfa`: `168 kB`
     - `/create` & `/character/[id]/edit`: `162 kB`
     - `/chat/[conversationId]`: `153 kB`
     - `/settings` & `/my-characters`: `142 kB`

---

## 2. Per-Route Audit

| Route | Purpose | Loading / Empty / Error States | 360px Mobile Layout | Keyboard Path & Focus Order | Contrast & Tokens | Bundle / Lighthouse Status |
| --- | --- | --- | --- | --- | --- | --- |
| `/` (`app/page.tsx`) | Public landing page (logged out) or Home character browse grid (logged in) | Inline empty-filter state in `HomeBrowse`; **missing** `loading.tsx`, `error.tsx`, and `"Start here"` / `"For you"` empty-onboarding guidance | Single-column card stack + bottom `MobileNav`; filter chips `< 44px` tall | Skip link → Header → Search/Filters → Character cards → Footer/MobileNav | Dark theme OK; Light theme unverified until toggle wired | `226 kB` First Load JS; live Lighthouse pending Docker/server |
| `/(auth)/login` (`app/(auth)/login/page.tsx`) | Email/password & Google OAuth login | Inline form error & submitting state; **missing** `error.tsx` boundary | Centered `max-w-md` card fits 360px | Skip link → Brand link → Email → Password → Submit → OAuth → Signup link | Dark OK; verify muted helper text in Light theme | `191 kB`; Lighthouse pending |
| `/(auth)/signup` (`app/(auth)/signup/page.tsx`) | Account registration with age/invite gating | Inline field/form errors; **missing** `error.tsx` & `INVITE_ONLY` / `SIGNUPS_ENABLED` UI states | Centered `max-w-md` card fits 360px | Skip link → Brand → Email → Password → Submit → Login link | Dark OK; verify error text in Light theme | `192 kB`; Lighthouse pending |
| `/onboarding` (`app/onboarding/page.tsx`) | Post-signup birthdate (18+) & display name | Inline field/form errors; **missing** 3-step genre/memory/first-chat onboarding sheet | Centered `max-w-md` card fits 360px | Skip link → Brand → Birthdate → Display name → Continue | Dark OK; Light check pending | `121 kB`; Lighthouse pending |
| `/accept-legal` (`app/accept-legal/page.tsx`) | Terms & Privacy version acceptance gate | Inline submit/error handling; **missing** `error.tsx` | Fits 360px | Linear form order | Dark OK; Light check pending | `107 kB`; Lighthouse pending |
| `/chat` (`app/chat/page.tsx`) | Conversation index / redirect to active chat | Empty state when no conversations; **missing** `loading.tsx` / `error.tsx` | Sidebar + list fits 360px; delete icon button `< 44px` | Skip link → Header → New chat / Conversation list | Dark OK; Light check pending | `141 kB`; Lighthouse pending |
| `/chat/[conversationId]` (`app/chat/[conversationId]/page.tsx`) | Core streaming AI character chat workspace | Skeleton loader + inline `streamError`; **missing** `loading.tsx`, `error.tsx`, polite completion `aria-live`, & first-run hints | Responsive drawer sidebar + sticky composer; message action buttons `< 44px` | Skip link → Header → Sidebar toggle → Scene/Memory → Messages → Composer → Send | Dark OK; Light check pending on assistant/user bubbles | `153 kB`; Lighthouse target >= 85 pending |
| `/character/[id]` (`app/character/[id]/page.tsx`) | Public/logged-in character detail & start chat | Redirect/404 handling needed for removed/mature gates; **missing** `loading.tsx`, `error.tsx`, & logged-out mature generic gate (`noindex`) | Single-column profile + CTA fits 360px | Skip link → Header → Back/Report → Start Chat CTA | Dark OK; verify rating badge contrast in Light theme | `141 kB`; Lighthouse pending |
| `/create` (`app/create/page.tsx`) | 4-step character creation + AI draft + avatar upload | Form validation + draft error states; **missing** `loading.tsx` / `error.tsx` | Step tabs & textareas fit 360px; step buttons should be >= 44px | Skip link → Header → Step tabs → Form fields → Draft/Save | Dark OK; Light check pending | `162 kB`; Lighthouse pending |
| `/character/[id]/edit` (`app/character/[id]/edit/page.tsx`) | Edit existing user-created character | Same as `/create`; **missing** `error.tsx` | Same as `/create` | Same as `/create` | Dark OK; Light check pending | `162 kB`; Lighthouse pending |
| `/my-characters` (`app/my-characters/page.tsx`) | Creator's character management list | Empty state + inline delete confirm; **missing** `loading.tsx` / `error.tsx` | Card list fits 360px; verify action button tap sizes | Linear card/action focus order | Dark OK; Light check pending | `142 kB`; Lighthouse pending |
| `/settings` (`app/settings/page.tsx`) | Mature mode, memory reset, usage meter, privacy export/delete | Usage meter & inline errors; **missing** theme toggle, Replay onboarding, & `error.tsx` | Stacked cards fit 360px | Linear card/control focus order | Dark OK; verify usage bar non-color labels | `142 kB`; Lighthouse pending |
| `/profile` (`app/profile/page.tsx`) | User profile summary | Basic render; **missing** `loading.tsx` / `error.tsx` | Fits 360px | Linear focus order | Dark OK; Light check pending | `138 kB`; Lighthouse pending |
| `/account-restricted` (`app/account-restricted/page.tsx`) | Suspended/banned account notice & appeal link | Clear notice; needs unified system styling & copy polish | Fits 360px | Linear focus order → Appeals link | Dark OK; verify warning/danger contrast in Light | `96.2 kB`; Lighthouse pending |
| `/appeals` (`app/appeals/page.tsx`) | Submit moderation appeal | Inline form/error state; **missing** `error.tsx` | Fits 360px | Linear form order | Dark OK; Light check pending | `107 kB`; Lighthouse pending |
| `/terms`, `/privacy`, `/content-policy`, `/acceptable-use`, `/cookies`, `/dmca`, `/dmca/report` | Legal & DMCA information and takedown form | Static/form states; **missing** `error.tsx` on `/dmca/report` | Prose & form fit 360px | Linear heading & link order | Dark OK; Light check pending | `108–138 kB`; Lighthouse pending |
| `/admin/mfa`, `/admin/reports`, `/admin/reports/[id]`, `/admin/users`, `/admin/users/[id]`, `/admin/characters`, `/admin/images`, `/admin/escalations`, `/admin/safety`, `/admin/audit`, `/admin/usage` | Staff MFA gate, moderation queues, audit log, & cost/budget controls | Empty queue states in some tables; **missing** `loading.tsx` / `error.tsx` & kill-switch / invite-code UI in `/admin/usage` | Wide admin tables need `overflow-x-auto` & mobile spacing review | Admin nav → Filters → Table/Actions | Dark OK; verify status badges in Light theme | `87.5–168 kB`; Lighthouse pending |
| `/help` *(missing)* | User FAQ, contact link, legal links | **To be built in Task 7.3** | N/A | N/A | N/A | N/A |
| `/offline` *(missing)* | PWA offline fallback page | **To be built in Task 7.6** | N/A | N/A | N/A | N/A |
| `not-found.tsx` / `error.tsx` *(missing)* | Branded 404 & 500 error recovery pages | **To be built in Task 7.2 / 7.8** | N/A | N/A | N/A | N/A |

---

## 3. Next Action
Wait for user **"go"** before beginning **Task 7.2** (Design Polish & Theme Toggle) and subsequent tasks.
