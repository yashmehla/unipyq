# UniPYQ — University Question Paper & Academic Resource Platform

Full-stack **Next.js 15** & **Supabase** platform for organizing, moderating, and serving university previous-year question papers (PYQs) and study resources across semesters, branches, and equivalent subject codes.

---

## Key Capabilities

- **Structured Academic Catalogue:** Browse by degree, branch, semester groups, and subject codes with automatic **same-code subject equivalency** (`docs/SUBJECT_EQUIVALENCE.md`, `0011_auto_same_code_equivalency.sql`).
- **Supabase Auth & Row-Level Security (RLS):**
  - Role-based access (`student`, `scoped_admin`, `admin`) enforced at the database layer via PostgreSQL RLS policies (`0004_rls_policies.sql`, `0008_scoped_administrators.sql`) and verified by `rls_verification.sql`.
  - Custom branded transactional email templates (signup, magic link, password reset, invite, email change).
- **Cloud Storage & Upload Pipeline:**
  - Presigned direct uploads to **S3 / Cloudflare R2 / Backblaze B2** (`@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner`) plus Google Drive link support (`0005_google_drive_links.sql`, `0009_resource_upload_sessions.sql`).
  - Moderation queue for reviewing student submissions before publishing.
- **Themeable UI & Security Tooling:**
  - Configurable System / Light / Dark mode with adaptive branding.
  - Automated `vitest` test suite, TypeScript strict checks, and `secretlint` scanning (`npm run scan:secrets`).

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Framework** | Next.js 15 (App Router, Turbopack), React 19, TypeScript |
| **Styling & UI** | Tailwind CSS v4, Radix UI, Lucide Icons |
| **Backend & Auth** | Supabase (`@supabase/ssr`, `@supabase/supabase-js`), PostgreSQL RLS |
| **Object Storage** | AWS SDK S3 / R2 / Backblaze B2 presigned URLs |
| **Validation & Tests** | Zod, React Hook Form, Vitest, Secretlint |

---

## Documentation & Setup

- Setup & Supabase guide: [`docs/SETUP.md`](docs/SETUP.md)
- Storage provider swap guide: [`docs/STORAGE_SWAP.md`](docs/STORAGE_SWAP.md)
- Subject equivalency spec: [`docs/SUBJECT_EQUIVALENCE.md`](docs/SUBJECT_EQUIVALENCE.md)
- Security policy: [`SECURITY.md`](SECURITY.md)

```bash
npm install
cp .env.example .env.local
npm run dev
```
