# UniPYQ — Complete Setup, Operations & Launch Guide

> **Zero-Budget Rule:** Everything in this guide uses free tiers only. Never commit `.env*` files, API keys, service-role tokens, or uploaded PDFs to Git.

---

## Already Done by Engineering vs. Manual Steps for You

- **Already built & verified in `dev/mvp`:**
  - Next.js (App Router, strict TypeScript), Tailwind CSS, Zod, React Hook Form, Vitest unit tests
  - Database schema, triggers, search indexes, and default-deny RLS policies (`supabase/migrations/`) + KUK/JMIT B.Tech CSE Sem 3 seed (`supabase/seed.sql`)
  - Auth (Google + Email), profile onboarding, scoped CR upload dashboard, moderation queue, admin console (including scheme editing, scoped subject edits, individual subject deletion, protected deletion of unused catalogue entries, and context-selected CSV bulk additions/updates), bookmarks, solved checklist, DPDP export/delete, SEO (`robots.txt`, `sitemap.xml`), security headers, draft legal pages, and `no_push` Git guard.
- **Only you can do manually:**
  - Creating Supabase, Cloudflare, Vercel, and analytics accounts (and entering any card if you choose R2)
  - Enabling Google OAuth, Turnstile, and copying API keys into `.env.local` / Vercel / GitHub Secrets
  - Making the GitHub repository Private (recommended if you want code kept private)
  - Approving any `git push`, workflow file, and launch-day merge to `main`.

---

## 1. Prerequisites & Installing Tools

1. **Node.js (v20+ LTS):** Install from https://nodejs.org/ and verify `node -v` and `npm -v`.
2. **Git:** Install from https://git-scm.com/ and verify `git --version`.
3. **Supabase CLI (for migrations & local DB testing):**
   ```bash
   npm install -g supabase
   ```
   Verify with `supabase --version`.
4. **PostgreSQL client tools (`pg_dump` / `psql`)** (needed only for manual backups): included with PostgreSQL or Docker.

---

## 2. Running the Project Locally

1. Clone and switch to `dev/mvp`:
   ```bash
   git clone https://github.com/yashmehla/unipyq.git
   cd unipyq
   git checkout dev/mvp
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Copy `.env.example` to `.env.local`:
   ```bash
   cp .env.example .env.local
   ```
   Fill in your Supabase & storage keys (see Section 7).
4. Apply migrations and seed data to your Supabase project (see Section 3).
5. Run locally:
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000`.

---

## 3. Creating the Supabase Project & Auth

1. Go to https://supabase.com/dashboard → **New Project** → choose **Mumbai (`ap-south-1`)** for India, set a strong DB password, and select the **Free** plan.
2. **Get your keys:** Project Settings → **API** → copy:
   - `Project URL` → `NEXT_PUBLIC_SUPABASE_URL`
   - `anon` `public` key → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `service_role` `secret` key → `SUPABASE_SERVICE_ROLE_KEY` (**server-only, never expose!**)
3. **Apply migrations & seed:**
   - In Supabase Dashboard → **SQL Editor**, run the files in order:
     1. `supabase/migrations/0001_extensions_and_enums.sql`
     2. `supabase/migrations/0002_core_catalogue.sql`
     3. `supabase/migrations/0003_profiles_roles_and_resources.sql`
     4. `supabase/migrations/0004_rls_policies.sql`
     5. `supabase/migrations/0005_google_drive_links.sql`
     6. `supabase/migrations/0006_table_grants.sql`
     7. `supabase/migrations/0007_service_role_grants.sql`
     8. `supabase/migrations/0008_scoped_administrators.sql`
     9. `supabase/migrations/0009_resource_upload_sessions.sql`
     10. `supabase/seed.sql` (loads Kurukshetra University → JMIT → B.Tech CSE → 2022 Scheme → Sem 3)
   - Or via CLI: `supabase link --project-ref <ref>` then `supabase db push`.
   - For an existing project, apply `0007_service_role_grants.sql` in the
     SQL Editor to repair table privileges. Confirm `SUPABASE_SERVICE_ROLE_KEY`
     is the server-only `service_role` key, not the anon/public key.
   - Apply subsequent migrations as released. Existing unscoped `admin` role
     rows are automatically treated as Superadmins; no role-row conversion is needed.
4. **Verify RLS:** Run `supabase/tests/rls_verification.sql` in the SQL Editor (it runs inside `BEGIN ... ROLLBACK` and leaves zero test data behind). Confirm it outputs `ALL RLS VERIFICATION TESTS PASSED`.
5. **Enable Google OAuth:**
   - Go to https://console.cloud.google.com/ → **APIs & Services → Credentials → Create OAuth Client ID (Web)**.
   - Add Authorized Redirect URI: `https://<your-project-ref>.supabase.co/auth/v1/callback`.
   - In Supabase Dashboard → **Authentication → Providers → Google**, paste the Google Client ID and Client Secret and save.
   - Under **Authentication → URL Configuration**, set **Site URL** to `https://unipyq.vercel.app` (or `http://localhost:3000` locally) and add `http://localhost:3000/auth/callback` and `https://unipyq.vercel.app/auth/callback` to **Redirect URLs**.
6. **Create the first Admin user:**
   - Sign in once via `/login` in your app so your user appears in `auth.users`.
   - Copy your user UUID from Supabase → **Authentication → Users**.
   - Run in SQL Editor:
     ```sql
     INSERT INTO public.user_roles (user_id, role)
     VALUES ('<your-user-uuid>', 'admin');
     ```

---

## 4. Setting Up File Storage

### Default: Cloudflare R2 (10 GB Free, Zero Egress Fees)
*(Note: Cloudflare R2 may require a payment card on file to activate.)*
1. Log in to https://dash.cloudflare.com/ → **R2 Object Storage**.
2. Create **two buckets**:
   - `unipyq-private` (keep private — holds pending/unreviewed uploads)
   - `unipyq-public` (connect a custom domain or R2.dev public URL for approved PDFs)
3. On `unipyq-private`, set a **CORS policy** allowing `PUT` from `http://localhost:3000` and `https://unipyq.vercel.app` with header `Content-Type`.
4. Go to **R2 → Manage R2 API Tokens → Create API Token** with **Object Read & Write** permissions on both buckets.
5. Set `STORAGE_PROVIDER=r2` and fill `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_PRIVATE_BUCKET`, `R2_PUBLIC_BUCKET`, `R2_PUBLIC_BASE_URL`.

### Fallback (No Card Required): Supabase Storage (1 GB Free)
1. In Supabase Dashboard → **Storage**, create two buckets:
   - `unipyq-private` (**Private**, Public bucket = OFF)
   - `unipyq-public` (**Public**, Public bucket = ON)
2. Set `STORAGE_PROVIDER=supabase` in `.env.local` and Vercel. No R2 keys needed!

### Alternative Fallback: Backblaze B2 (10 GB Free)
See `docs/STORAGE_SWAP.md` for `STORAGE_PROVIDER=b2` variables.

### Optional: Google Drive (managed PDFs)
Follow [Google Drive setup](./setupdrive.md) to configure OAuth and use the
Workspace account's app-created `UniPYQ` folder for new direct PDF uploads.
The existing **Google Drive Link (View-Only)** option remains available; linked
files are not copied or migrated automatically.

---

## 5. Setting Up Cloudflare Turnstile

1. In Cloudflare Dashboard → **Turnstile → Add Widget**.
2. Add `localhost` for local development and every production hostname users
   visit (for example, `unipyq.vercel.app` and your custom domain).
3. Copy **Site Key** → `NEXT_PUBLIC_TURNSTILE_SITE_KEY` and **Secret Key** → `TURNSTILE_SECRET_KEY` (server-only).
   Set both values in the same deployment environment. The site key renders the
   widget in upload and report forms; the matching secret key verifies its
   single-use token on the server.

---

## 6. Setting Up Analytics & Optional Sentry

- **Analytics (Umami Cloud Free Tier or self-hosted):** Create a site in Umami, copy the Website ID & script URL into `NEXT_PUBLIC_UMAMI_WEBSITE_ID` and `NEXT_PUBLIC_UMAMI_SCRIPT_URL`. Never send emails or names in events.
- **Sentry (Optional):** Create a Next.js project in Sentry Free Tier, set `NEXT_PUBLIC_SENTRY_DSN` and `SENTRY_ENABLED=true` (keep `false` if unused).

---

## 7. Environment Variables Reference

| Variable | Public / Server-only | Where to get it | Where to set |
|---|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | Public | Your Vercel/custom URL | `.env.local`, Vercel |
| `NEXT_PUBLIC_SITE_NAME` | Public | `UniPYQ` | `.env.local`, Vercel |
| `NEXT_PUBLIC_TAKEDOWN_EMAIL` | Public | `codelabs@jmit.ac.in` | `.env.local`, Vercel |
| `NEXT_PUBLIC_SUPABASE_URL` | Public | Supabase → Settings → API | `.env.local`, Vercel, GitHub Secret |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public | Supabase → Settings → API | `.env.local`, Vercel, GitHub Secret |
| `SUPABASE_SERVICE_ROLE_KEY` | **Server-only** | Supabase → Settings → API | `.env.local`, Vercel |
| `STORAGE_PROVIDER` | **Server-only** | `r2`, `b2`, `supabase`, or `google_drive` | `.env.local`, Vercel |
| `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_PRIVATE_BUCKET`, `R2_PUBLIC_BUCKET`, `R2_PUBLIC_BASE_URL` | **Server-only** | Cloudflare R2 | `.env.local`, Vercel |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REFRESH_TOKEN` | **Server-only** | Google Cloud OAuth client and Workspace authorization | `.env.local`, Vercel |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | Public | Cloudflare Turnstile | `.env.local`, Vercel |
| `TURNSTILE_SECRET_KEY` | **Server-only** | Cloudflare Turnstile | `.env.local`, Vercel |
| `NEXT_PUBLIC_UMAMI_WEBSITE_ID`, `NEXT_PUBLIC_UMAMI_SCRIPT_URL` | Public | Umami | `.env.local`, Vercel |
| `NEXT_PUBLIC_SENTRY_DSN`, `SENTRY_ENABLED` | Public / Server | Sentry | `.env.local`, Vercel |

---

## 8. GitHub Settings & Keep-Alive Workflow

1. **Visibility:** If you want your code private, go to GitHub → **Settings → Danger Zone → Change visibility → Make private**.
2. **Security:** In GitHub → **Settings → Code security and analysis**, enable **Dependabot alerts**, **Dependabot security updates**, and **Secret scanning**.
3. **Branch Protection:** In **Settings → Branches → Add rule** for `main`: require pull request reviews and status checks before merging.
4. **Supabase Keep-Alive Workflow:** Supabase Free pauses after 7 days of inactivity. Review the workflow YAML shown in Phase 9, add `SUPABASE_URL` and `SUPABASE_ANON_KEY` in **GitHub → Settings → Secrets and variables → Actions**, and enable the workflow only when ready.

---

## 9. Vercel Setup (Without Affecting Coming-Soon `main`)

1. Keep `main` as your Production Branch in Vercel until launch day.
2. In Vercel → **Project Settings → Deployment Protection**, enable **Vercel Authentication** on **Preview Deployments** so any pushed dev branch is never publicly accessible.
3. Add all environment variables from Section 7 in **Vercel → Project Settings → Environment Variables**.
4. Set **Framework Preset** to `Next.js` only when launching `dev/mvp` onto `main` (until then, `main` stays on the Coming Soon build).

---

## 10. Domain Setup

- Start free with `https://unipyq.vercel.app`.
- When adding a custom domain later, add it in **Vercel → Project Settings → Domains**, point DNS, update `NEXT_PUBLIC_SITE_URL`, and add the new callback URL in Supabase Auth & Google OAuth.

---

## 11. Onboarding Class Representatives (CRs)

1. Have the CR sign in once via `/login` and complete `/onboarding`.
2. Copy their user UUID from Supabase → **Authentication → Users**.
3. In `/admin`, assign role `cr` scoped to their `institute_id`, `programme_id`, and `semester_number` (with `valid_until` set to the end of their semester/graduation).
4. **First Upload Walkthrough:** CR visits `/upload` → selects subject → chooses PYQ / Note / Video Link → ticks the originality checkbox → submits.
5. **Graduating CR Handover:** In `/admin`, click **Revoke** on the graduating CR's role and assign the new CR. Previous uploads remain intact.

---

## 12. Moderator Guide

- Open `/moderation`. The queue is ordered **PYQs → Notes → Video Links**.
- **Reject immediately if:**
  - It is a scanned commercial textbook or paid coaching material.
  - It contains student roll numbers, phone numbers, emails, or personal info.
  - The PDF is unreadable or belongs to a different subject/semester.
- **Takedowns:** Use **Takedown** on `/moderation` (with a clear reason) to remove live resources and delete the file from storage.

---

## 13. Backups & Restore Procedure

- Run `./scripts/backup-supabase.sh` regularly (stores `.sql.gz` and `storage-keys-*.csv` in `../unipyq-backups/`, **outside** the Git repo).
- **Restore:** `gunzip -c ../unipyq-backups/unipyq-YYYYMMDD.sql.gz | psql "$SUPABASE_DB_URL"`.

---

## 14. Scaling: Adding Institutes/Universities & Merging Subjects

- **New institute/university:** Create the entry in `/admin`. To add or update many subjects, choose their university, institute, programme, scheme, and semester, download the current subjects as CSV, mark added rows with `action=add`, and validate before applying. Rows omitted from a CSV are left unchanged. Zero code changes needed.
- **Merging equivalent subjects later:** Follow `docs/SUBJECT_EQUIVALENCE.md` (data-only SQL update on `subject_offerings.canonical_subject_id` + `subject_equivalences`).

---

## 15. Pre-Launch Checklist

- [ ] Secret scan passed on working tree (`npm run scan:secrets`) and Git history
- [ ] `supabase/tests/rls_verification.sql` passed on production Supabase
- [ ] Draft legal pages (`/legal/*`) reviewed by a qualified professional
- [ ] Backup script tested and verified outside the repo
- [ ] `codelabs@jmit.ac.in` monitored for takedown/privacy requests
- [ ] Independent platform disclaimer visible in footer
- [ ] Initial PYQs/notes seeded and approved by CRs/moderators so subjects aren't empty

---

## 16. Launch-Day Procedure & Rollback

1. Ensure `dev/mvp` passes `npm test`, `npm run typecheck`, `npm run lint`, `npm run scan:secrets`, and `npm run build`.
2. Merge `dev/mvp` into `main` only after explicit approval, verify Vercel Production environment variables are set, and push `main`.
3. Verify `/`, `/browse`, `/search`, `/login`, `/upload`, `/moderation`, and `/sitemap.xml` on the live domain.
4. **Instant Rollback:** In Vercel → **Deployments**, locate the previous Coming Soon deployment and click **Promote to Production** (restores Coming Soon in under 1 minute).

---

## 17. Safe Git Push Procedure

```powershell
# 1. Inspect changes and run secret scan
git status
git log --oneline origin/main..HEAD
npm run scan:secrets

# 2. Temporarily unlock push guard (ONLY after explicit approval)
git remote set-url --push origin https://github.com/yashmehla/unipyq.git
git push origin dev/mvp

# 3. Re-lock push guard immediately
git remote set-url --push origin no_push
```

---

## 18. Known Limitations & Upgrade Path

- **No automated PDF malware scanning on free tiers:** Mitigated via strict `%PDF-` magic-byte checks, 15 MB size caps, private pending storage, and mandatory human moderator approval before public serving.
- **Supabase Free Tier:** Pauses after 7 days of inactivity (mitigated by the keep-alive ping); no automatic Point-in-Time Recovery (mitigated by manual `pg_dump` backups); 500 MB DB / 1 GB Storage / 50k MAU.
- **Vercel Hobby:** Non-commercial usage, 10s serverless function timeout (mitigated by direct presigned browser-to-storage uploads and direct CDN downloads).
- **First upgrades when funded/growing:** Supabase Pro ($25/mo for PITR + no pausing) → Vercel Pro (if commercial/team) → Cloudflare R2 + VirusTotal/ClamAV worker for automated PDF scanning.
