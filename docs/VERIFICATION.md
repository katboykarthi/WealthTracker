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

## Current verified snapshot (`feat/ui-ux-phase-0-1-and-appearance`, 2027-01-01)

| Check | Result | Notes |
| --- | --- | --- |
| `npm run audit:ui` | **PASS** | All 7 static UI rules clean (including `workflow-ui/` hand-rolled `tablist` check) |
| `npm run lint` | **PASS** | ESLint + React Hooks + `jsx-a11y` clean |
| `TZ=Asia/Kolkata npm test -- --silent` | **PASS** | `115/115` suites, `1,155/1,155` tests (includes `anchorZero` and `FinancialRow` neutral-tone tests plus Phase 1 RTL tests) |
| `TZ=America/Los_Angeles npm test -- --silent` | **PASS** | `115/115` suites, `1,155/1,155` tests |
| `BUILD_PATH=/tmp/wealthtracker-build npm run build -- --manifest` | **PASS** | Built in `17.07s`; `main` `435.81 kB` (`<= 500 kB`, gzip `141.93 kB`); lazy `image.js` (`9.10 kB`), `AllocationChart` (`1.16 kB`), `TrendChart` (`70.65 kB`), `gsap` (`70.86 kB`), `cloud.js` (`200.51 kB`) |
| `node qa/dashboard-size.cjs /tmp/wealthtracker-build` | **PASS** | `628,713` B entry (`main` + `react`); Dashboard deltas `{ base: 45503, pie: 343641, trend: 397833, both: 414289 }` |
| `node qa/pwa.cjs /tmp/wealthtracker-build` | **PASS** | `76` shell files, `11` deferred pages, `2` charts, `16` cached styles; offline workers and private request bypass verified |
| `node qa/reconcile.cjs` | **PASS** | `18,842` matched, `6,158` unsafe rejected; 50 accounts / 10,000 pairs / 2,000 links verified |
| `npm --prefix qa run check -- --workspace` | **PASS** | System Chrome: `320–1920px` aligned, `0` errors, `0` axe violations (`390`, `1440`); verified `1440-Report`, `1440-Assets`, appearance/mode screenshots |
| `npm --prefix qa run check -- --sync` | **PASS** | `Sync scans: 102` (covers full `qa/book.cjs` + `qa/sync.cjs` at `320`/`390`/`1440`); visually inspected populated `Accounts` (`1440-Book`, `320-Book`, `1440-Limits`, `1440-Exchange`, `1440-Recovered`, `1440-UsdPlan`, `1440-Weekly`, `1440-Activity`, `1440-VariableLoan`, `1440-BrokerCash`, `1440-CashComparison`, `1440-BankSetup`, `390-Backup`, `390-SyncAlert`, `1440-SyncReview`, `1440-StatementPair`, `1440-DuplicateExpenses`) |
| `npm --prefix qa run check -- --imports` | **PASS** | `Import checks passed.` (`320` AMOLED, `390` light, `1440` dark); inspected `1440-Statement`, `1440-Report` |
| `npm --prefix qa run check -- --finance` | **PASS** | `Finance scans: 165`, `0` errors (run prior to final scrim/toast/`tabs.css` polish) |
| `npm --prefix qa run check -- --selection` | **PASS** | `18` scans incl. `2×`/`4×` zoom, `320-text`, `640-short` (run prior to final scrim/toast/`tabs.css` polish) |
| `npm --prefix qa run check -- --controls` | **PASS** | `12` scans across `390 light`, `1440 dark`, `320 amoled`, `768 light` (run prior to final scrim/toast/`tabs.css` polish) |
| `npm --prefix qa run check -- --navigation` | **PASS** | `8` scans across `390 light`, `1440 dark`, `320 amoled`, `768 light` (run prior to final scrim/toast/`tabs.css` polish) |
| `npm --prefix integrations test` | **UNVERIFIED** | Not installed or executed in this phase |
| `firestore.rules` security audit | **UNCHANGED** | No changes to `firestore.rules` in this branch; prior `2026-12-30` ruleset `a03af970-d97f-404f-98f2-e0d69c8338aa` stands |

## Remaining manual checks

- **App Check & AI Logic live:** Register the GitHub Pages origin in Firebase Console → App Check, enforce App Check on Firebase AI Logic, add `REACT_APP_FIREBASE_APPCHECK_SITE_KEY` (and optional `REACT_APP_FIREBASE_APPCHECK_PROVIDER` / `REACT_APP_FIREBASE_AI_MODEL`) to GitHub Secrets, and verify `gemini-3.5-flash-lite` quota/responses live.
- **Live market APIs & auth:** Confirm Google Sign-In, `api.mfapi.in`, `api.twelvedata.com`, and `api.frankfurter.dev` against a real test session.
- **Physical mobile devices:** Verify `env(safe-area-inset-*)`, PWA install/update prompt, touch swipe ergonomics, `200%` zoom, and landscape orientation.
- **GitHub Actions CI:** Push `feat/ui-ux-phase-0-1-and-appearance` / open a PR so `.github/workflows/verify.yml` runs on the branch.

## Historical release compatibility notes

Keep a compatible build when restoring older or newer `wealthtracker-profile-v1` backups (details in [BACKUP.md](BACKUP.md)):

- Fractional cash settlements (`388c693`+), dated loan rates (`0310a2c`+), irregular EMI dates (`1f38043`+), explicit first EMI date (`a9ab02f`+), scheduled loan rates (`b63a69b`+), weekly templates (`60bd463`+), recurring intervals (`d36f1c3`+), linked statement transfers (`db506fc`+), and separate settlement dates (`89ba910`+).
