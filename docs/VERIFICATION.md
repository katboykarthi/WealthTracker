# Verification guide and current status

Use synthetic fixtures only. Never test against a real account or production data.

## Checks by change

| Change scope | Commands |
| --- | --- |
| Broad code / PR changes | `npm run lint`, `TZ=Asia/Kolkata npm test -- --silent`, `BUILD_PATH=/tmp/wealthtracker-build npm run build -- --manifest` |
| Time-zone sensitive logic | Also run `TZ=America/Los_Angeles npm test -- --silent` |
| Bundle & offline PWA shell | `node qa/dashboard-size.cjs "$BUILD_PATH"` and `node qa/pwa.cjs "$BUILD_PATH"` |
| Accounting & reconciliation | `node qa/reconcile.cjs` |
| UI, themes, layout, a11y | `npm ci --prefix qa && npm --prefix qa run check -- --workspace` |
| Firestore rules (`firestore.rules`) | Audit via `firebase-rules-auditor` (must score ≥ 4), deploy via `gcloud alpha firebase security-rules release`, confirm active ruleset |
| Rehearsal ledger rules (`qa/firestore.rules`) | `npm --prefix qa run firestore` (isolated `demo-wealthtracker` emulator; never deploy to production) |
| Local MCP integration | `npm ci --prefix integrations --ignore-scripts && npm --prefix integrations test` |

## Current verified snapshot (`feat/obsidian-glass-ui-and-cleanup`, 2026-12-30)

| Check | Result | Notes |
| --- | --- | --- |
| `npm run lint` | **PASS** | ESLint + React Hooks + `jsx-a11y` clean |
| `TZ=Asia/Kolkata npm test -- --silent` | **PASS** | `108/108` suites, `1,121/1,121` tests (includes `Records` delete-cancel & double-confirm regression tests) |
| `TZ=America/Los_Angeles npm test -- --silent` | **PASS** | `108/108` suites, `1,119/1,119` tests passed prior to the 2 new `Records` tests |
| `BUILD_PATH=/tmp/wt-verify-build npm run build -- --manifest` | **PASS** | Vite production build + static shell worker |
| `node qa/dashboard-size.cjs /tmp/wt-verify-build` | **PASS** | `602,834` B entry |
| `node qa/pwa.cjs /tmp/wt-verify-build` | **PASS** | `74` shell files, offline workers/deferred pages/private request bypass verified |
| `node qa/reconcile.cjs` | **PASS** | `18,842` matched, `6,158` unsafe rejected; 50 accounts / 10,000 pairs / 2,000 links verified |
| `npm --prefix qa run check -- --workspace` | **PASS** | Pre-commit run: `320–1920px` aligned, `axeRules: 0` across Pixel Live, Market Grid, Matte M3, Privacy Blur |
| `npm audit --audit-level=low --omit=dev` | **PASS** | `0` vulnerabilities (production dependencies) |
| `firestore.rules` security audit | **PASS (4/5)** | 0 critical/major/moderate; deployed to `karthick-wealth-tracker/(default)` as ruleset `a03af970-d97f-404f-98f2-e0d69c8338aa` |
| `npm --prefix integrations test` | **BLOCKED** | Requires `npm ci --prefix integrations --ignore-scripts` (not installed in VM) |

## Remaining manual checks

- **App Check & AI Logic live:** Register the GitHub Pages origin in Firebase Console → App Check, enforce App Check on Firebase AI Logic, add `REACT_APP_FIREBASE_APPCHECK_SITE_KEY` (and optional `REACT_APP_FIREBASE_APPCHECK_PROVIDER` / `REACT_APP_FIREBASE_AI_MODEL`) to GitHub Secrets, and verify `gemini-3.5-flash-lite` quota/responses live.
- **Live market APIs & auth:** Confirm Google Sign-In, `api.mfapi.in`, `api.twelvedata.com`, and `api.frankfurter.dev` against a real test session.
- **Physical mobile devices:** Verify `env(safe-area-inset-*)`, PWA install/update prompt, touch swipe ergonomics, `200%` zoom, and landscape orientation.
- **GitHub Actions CI:** Open the PR on `feat/obsidian-glass-ui-and-cleanup` so `.github/workflows/verify.yml` runs on the branch.

## Historical release compatibility notes

Keep a compatible build when restoring older or newer `wealthtracker-profile-v1` backups (details in [BACKUP.md](BACKUP.md)):

- Fractional cash settlements (`388c693`+), dated loan rates (`0310a2c`+), irregular EMI dates (`1f38043`+), explicit first EMI date (`a9ab02f`+), scheduled loan rates (`b63a69b`+), weekly templates (`60bd463`+), recurring intervals (`d36f1c3`+), linked statement transfers (`db506fc`+), and separate settlement dates (`89ba910`+).
