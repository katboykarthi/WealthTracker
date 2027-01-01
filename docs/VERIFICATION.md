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
| `BUILD_PATH=/tmp/wealthtracker-build npm run build -- --manifest` | **PASS** | Built in `13.22s`; `main` `435.44 kB` (`<= 500 kB`); lazy `image.js` (`9.10 kB`), `AllocationChart` (`1.16 kB`), `TrendChart` (`70.65 kB`), `gsap` (`70.86 kB`), `cloud.js` (`200.51 kB`) |
| `node qa/dashboard-size.cjs /tmp/wealthtracker-build` | **PASS** | `628,344` B entry (`main` + `react`); Dashboard deltas `{ base: 45465, pie: 343603, trend: 397795, both: 414251 }` |
| `node qa/pwa.cjs /tmp/wealthtracker-build` | **PASS** | `76` shell files, `11` deferred pages, `2` charts, `16` cached styles; offline workers and private request bypass verified |
| `node qa/reconcile.cjs` | **PASS** | `18,842` matched, `6,158` unsafe rejected; 50 accounts / 10,000 pairs / 2,000 links verified |
| `npm --prefix qa run check -- --workspace` | **PASS** | System Chrome: `320–1920px` aligned, `0` errors, `0` axe violations; verified `320-Appearance-dark`, `320-Dashboard-amoled`, `390-Liabilities`, `1440-Liabilities`, `1440-Insights`, `1440-Import`, `1440-Allocation`, `1440-Goals`, and `1440-Assets` |
| `npm --prefix integrations test` | **UNVERIFIED** | Not installed or executed in this phase |
| `firestore.rules` security audit | **UNCHANGED** | No changes to `firestore.rules` in this branch; prior `2026-12-30` ruleset `a03af970-d97f-404f-98f2-e0d69c8338aa` stands |

## Remaining manual checks

- **Populated `Accounts` history visual QA:** In the `qa/visual-check.cjs` workspace fixture, `Accounts` renders its fail-closed empty/unavailable state (`"Account history unavailable. Saving is paused."`); `qa/finance.cjs` / populated-book screenshots should be checked separately before release.
- **App Check & AI Logic live:** Register the GitHub Pages origin in Firebase Console → App Check, enforce App Check on Firebase AI Logic, add `REACT_APP_FIREBASE_APPCHECK_SITE_KEY` (and optional `REACT_APP_FIREBASE_APPCHECK_PROVIDER` / `REACT_APP_FIREBASE_AI_MODEL`) to GitHub Secrets, and verify `gemini-3.5-flash-lite` quota/responses live.
- **Live market APIs & auth:** Confirm Google Sign-In, `api.mfapi.in`, `api.twelvedata.com`, and `api.frankfurter.dev` against a real test session.
- **Physical mobile devices:** Verify `env(safe-area-inset-*)`, PWA install/update prompt, touch swipe ergonomics, `200%` zoom, and landscape orientation.
- **GitHub Actions CI:** Open a PR from `feat/ui-ux-phase-0-1-and-appearance` (or push when ready) so `.github/workflows/verify.yml` runs on the branch.

## Historical release compatibility notes

Keep a compatible build when restoring older or newer `wealthtracker-profile-v1` backups (details in [BACKUP.md](BACKUP.md)):

- Fractional cash settlements (`388c693`+), dated loan rates (`0310a2c`+), irregular EMI dates (`1f38043`+), explicit first EMI date (`a9ab02f`+), scheduled loan rates (`b63a69b`+), weekly templates (`60bd463`+), recurring intervals (`d36f1c3`+), linked statement transfers (`db506fc`+), and separate settlement dates (`89ba910`+).
