# Contributing to UniPYQ

Thank you for helping build UniPYQ!

## Branch & Safety Rules

- Never commit directly to `main` (which serves the live Coming Soon page until launch).
- Do all development on feature/phase branches (e.g. `dev/mvp`).
- Never commit secrets, `.env.local`, real student personal data, or uploaded PDFs.

## Local Development Checks

Before committing:
1. Run the secret scanner: `npm run scan:secrets`
2. Run typecheck & lint: `npm run typecheck && npm run lint`
3. Run tests: `npm test`
4. Run dependency audit: `npm audit`

## Security & Dependency Hygiene Checklist

- [ ] Pre-commit secret scan (`secretlint`) passed
- [ ] `npm audit` reviewed for high/critical vulnerabilities
- [ ] Dependabot alerts / version updates reviewed (enable in GitHub Settings → Security when ready)
- [ ] All new database tables have RLS enabled with default-deny policies and tests
- [ ] All new API routes/actions validate inputs with Zod and verify roles server-side
