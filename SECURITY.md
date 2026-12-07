# Security Policy

## Reporting a Vulnerability

If you discover a security vulnerability, exposed secret, RLS bypass, or copyright/privacy issue in UniPYQ, **please do not open a public GitHub issue**.

Report it privately to:
- **Email:** `codelabs@jmit.ac.in`
- **Subject:** `[SECURITY] UniPYQ Vulnerability Report`

Please include:
- A clear description of the issue and potential impact
- Steps to reproduce (or proof-of-concept)
- Any affected routes, tables, or components

We aim to acknowledge reports within 48 hours and remediate confirmed issues promptly.

## Security Principles

- All database access is governed by Supabase Row Level Security (RLS) with default-deny policies.
- Server-side authorization and Zod validation are enforced on every mutation.
- Only `NEXT_PUBLIC_*` environment variables reach the browser; service-role keys, storage credentials, and Turnstile secrets are strictly server-only.
- Never commit `.env*` files, real student data, or uploaded PDFs to the repository.
