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

## Current verified snapshot (`feat/phase-3-workflow-scale` + Phase 4 Lighthouse + `recharts@3.11.3`, 2027-01-01)

| Check | Result | Notes |
| --- | --- | --- |
| `npm run audit:ui` | **PASS** | All 7 static UI rules clean (including `workflow-ui/` hand-rolled `tablist` check) |
| `npm run lint` | **PASS** | ESLint + React Hooks + `jsx-a11y` clean |
| `TZ=Asia/Kolkata npm test -- --silent` | **PASS** | `116/116` suites, `1,161/1,161` tests (includes `AccountListPanel` pagination, `CommandPalette` RTL, and `AppWorkspace` `Ctrl+K` tests) |
| `TZ=America/Los_Angeles npm test -- --silent` | **PASS** | `116/116` suites, `1,161/1,161` tests |
| `BUILD_PATH=/tmp/wealthtracker-build npm run build -- --manifest` | **PASS** | Built in `17.21s`; `main` `361.09 kB` (gzip `116.69 kB`, `<= 500 kB`); lazy `AppWorkspace` (`54.23 kB`, gzip `17.02 kB`), `image.js` (`9.10 kB`), `AllocationChart` (`1.20 kB`), `PieChart` (`21.57 kB`), `TrendChart` (`107.54 kB`), `useDrawOnce` (`360.15 kB`, gzip `104.13 kB`), `gsap` (`70.86 kB`), `cloud.js` (`200.51 kB`) |
| `node qa/dashboard-size.cjs /tmp/wealthtracker-build` | **PASS** | `553,992` B entry (`main` + `react`); Dashboard deltas `{ base: 74460, pie: 457383, trend: 542150, both: 564920 }` |
| `node qa/pwa.cjs /tmp/wealthtracker-build` | **PASS** | `85` shell files, `11` deferred pages, `2` charts, `19` cached styles; offline workers and private request bypass verified |
| `node qa/reconcile.cjs` | **PASS** | `18,842` matched, `6,158` unsafe rejected; 50 accounts / 10,000 pairs / 2,000 links verified |
| Lighthouse `13.9.1` (mobile, loopback) | **PASS** | Performance **99** *(up from 92)*, Accessibility **100**, Best Practices **100**, SEO **100** *(up from 91)*; `FCP 1.1s`, `LCP 1.1s`, `TBT 110ms` *(down from 360ms)*, `CLS 0`, `SI 1.1s` *(measured prior to `recharts@3.11.3`; entry `main` unchanged)* |
| Lighthouse `13.9.1` (desktop, loopback) | **PASS** | Performance **100**, Accessibility **100**, Best Practices **100**, SEO **100** *(up from 91)*; `FCP 0.3s`, `LCP 0.3s`, `TBT 0ms`, `CLS 0`, `SI 0.3s` *(same note)* |
| `npm ci --prefix integrations --ignore-scripts && npm --prefix integrations test` | **PASS** | `2/2` MCP stdio & model adapter tests passed; `0` vulnerabilities |
| `npm --prefix qa run check -- --finance` | **PASS** | `Finance scans: 165`, `0` errors (verified with `recharts@3.11.3` + `AppWorkspace` lazy split; inspected `1440-CashTrend`, `1440-Timeline`) |
| `npm --prefix qa run check -- --navigation` | **PASS** | `Navigation scans: 10` (incl. `390-QuickJump` and `1440-QuickJump`, `0` axe violations; run prior to `AppWorkspace` lazy split / `recharts@3.11.3`) |
| `npm --prefix qa run check -- --controls` | **PASS** | `Control scans: 12` across `390 light`, `1440 dark`, `320 amoled`, `768 light` *(same note)* |
| `npm --prefix qa run check -- --selection` | **PASS** | `Selection scans: 18` incl. `2×`/`4×` zoom, `320-text`, `640-short` *(same note)* |
| `npm --prefix qa run check -- --workspace` | **PASS** | System Chrome: `320–1920px` aligned, `0` errors, `0` axe violations (`390`, `1440`) *(same note)* |
| `npm --prefix qa run check -- --imports` | **PASS** | `Import checks passed.` (`320` AMOLED, `390` light, `1440` dark) *(same note)* |
| `npm --prefix qa run check -- --sync` | **PASS** | `Sync scans: 102` (covers full `qa/book.cjs` + `qa/sync.cjs` incl. 2-decimal `SyncNotice` conflict review) *(same note)* |
| `firestore.rules` security audit | **UNCHANGED** | No changes to `firestore.rules` in this branch; prior `2026-12-30` ruleset `a03af970-d97f-404f-98f2-e0d69c8338aa` stands |

## Remaining manual checks

- **App Check & AI Logic live:** Register the GitHub Pages origin in Firebase Console → App Check, enforce App Check on Firebase AI Logic, add `REACT_APP_FIREBASE_APPCHECK_SITE_KEY` (and optional `REACT_APP_FIREBASE_APPCHECK_PROVIDER` / `REACT_APP_FIREBASE_AI_MODEL`) to GitHub Secrets, and verify `gemini-3.5-flash-lite` quota/responses live.
- **Live market APIs & auth:** Confirm Google Sign-In, `api.mfapi.in`, `api.twelvedata.com`, and `api.frankfurter.dev` against a real test session.
- **Physical mobile devices:** Verify `env(safe-area-inset-*)`, PWA install/update prompt, touch swipe ergonomics, `200%` zoom, and landscape orientation.
- **GitHub Actions CI:** Push `feat/phase-3-workflow-scale` / open a PR so `.github/workflows/verify.yml` runs on the branch.

## Historical release compatibility notes

Keep a compatible build when restoring older or newer `wealthtracker-profile-v1` backups (details in [BACKUP.md](BACKUP.md)):

- Fractional cash settlements (`388c693`+), dated loan rates (`0310a2c`+), irregular EMI dates (`1f38043`+), explicit first EMI date (`a9ab02f`+), scheduled loan rates (`b63a69b`+), weekly templates (`60bd463`+), recurring intervals (`d36f1c3`+), linked statement transfers (`db506fc`+), and separate settlement dates (`89ba910`+).
