# WealthTracker contributor guide

Read [README.md](README.md) and [docs/VERIFICATION.md](docs/VERIFICATION.md) before making changes. Check Git status and fetch origin before starting work, preserve local changes, and avoid force pushes.

## Working agreements

- Keep React 19, Vite, Firebase Auth/Firestore, Emotion, Recharts, and existing user workflows working through incremental changes. Use feature folders under `src/features/` for domain logic and shared tokens/primitives under `src/design-system/` for recurring UI.
- Use Material Symbols Rounded, logical CSS properties, tabular numerals for amounts, and reduced-motion fallbacks. Check narrow mobile widths (`320`–`390px`), tablet (`768px`), desktop (`1440px`), keyboard focus, and light/dark/AMOLED/glass/matte surfaces.
- Treat the financial record as user-owned. Keep existing IDs, dates, currencies, and auth identities intact. Use integer minor units with an explicit currency for new ledger amounts and decimal precision for quantities. Test rounding, time zones, imports, duplicate events, transfers, and reconciliation with synthetic fixtures.
- Keep authentication, loading, failure, and empty records distinct. Never write defaults after failed reads. Enforce ownership on the backend via [firestore.rules](firestore.rules) (never deploy rehearsal [qa/firestore.rules](qa/firestore.rules) to production). Require backup, dry run, reconciliation, and rollback before migrations.
- Keep secrets, real statements, user data, local env files, and generated builds out of commits. Keep Twelve Data keys out of URLs, logs, errors, storage, and backups. Never send PII or raw transactions to an AI provider — AI assistant requests must stay opt-in, read-only, App Check–enforced, and limited to rounded aggregates.
- Get explicit approval for paid services, live production rules/infrastructure changes, or removing existing features. Update relevant docs (`README.md`, `docs/DESIGN_SYSTEM.md`, `docs/INTEGRATIONS.md`, `docs/architecture/0001-backend.md`, `docs/VERIFICATION.md`, `UI-TEST-REPORT.md`) when behavior changes.

## Local verification

Use the root lockfile with `npm ci`. Choose [checks by change](docs/VERIFICATION.md#checks-by-change):

- Broad code changes: `npm run lint`, `TZ=Asia/Kolkata npm test -- --silent`, and `BUILD_PATH=/tmp/wealthtracker-build npm run build -- --manifest` (keep build output outside the checkout).
- Bundle & PWA checks: `node qa/dashboard-size.cjs "$BUILD_PATH"` and `node qa/pwa.cjs "$BUILD_PATH"`.
- Reconciliation invariants: `node qa/reconcile.cjs`.
- Browser visual/a11y checks: `npm ci --prefix qa && npm --prefix qa run check -- --workspace` (synthetic data only; screenshots written to ignored `artifacts/v2/current`). Never use a real account to generate fixtures.
- UI change report (every UI change): run the `universal-ui-qa` audit (synthetic data only; screenshots kept outside git) and update [UI-TEST-REPORT.md](UI-TEST-REPORT.md) with real results, severities, and `UNVERIFIED` gaps. Never fabricate metrics or commit screenshots.
- Firestore rules changes: audit [firestore.rules](firestore.rules) to score ≥ 4 before releasing via `gcloud alpha firebase security-rules release`; use `npm --prefix qa run firestore` only for the isolated `demo-wealthtracker` emulator suite (`qa/firestore.rules`).
