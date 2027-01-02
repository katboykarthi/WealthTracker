# Verification guide and current status

Use synthetic fixtures only. Never test against a real account or production data.

## Checks by change

| Change scope | Commands |
| --- | --- |
| Broad code / PR changes | `npm run lint`, `TZ=Asia/Kolkata npm test -- --silent`, `BUILD_PATH=/tmp/wealthtracker-build npm run build -- --manifest` |
| Time-zone sensitive logic | Also run `TZ=America/Los_Angeles npm test -- --silent` |
| Bundle & offline PWA shell | `node qa/dashboard-size.cjs "$BUILD_PATH"` and `node qa/pwa.cjs "$BUILD_PATH"` |
| Accounting & reconciliation | `node qa/reconcile.cjs` |
| UI, themes, layout, a11y | `npm ci --prefix qa && npm --prefix qa run check -- --workspace` and update [UI-TEST-REPORT.md](../UI-TEST-REPORT.md) via `universal-ui-qa` |
| Firestore rules (`firestore.rules`) | Audit via `firebase-rules-auditor` (must score ≥ 4), deploy via `gcloud alpha firebase security-rules release`, confirm active ruleset |
| Rehearsal ledger rules (`qa/firestore.rules`) | `npm --prefix qa run firestore` (isolated `demo-wealthtracker` emulator; never deploy to production) |
| Local MCP integration | `npm ci --prefix integrations --ignore-scripts && npm --prefix integrations test` |

## Current verified snapshot (`feat/compact-money-insights-ux`, 2027-01-02)

| Check | Result | Notes |
| --- | --- | --- |
| `npm run audit:ui` | **PASS** | All `7` static UI rules clean |
| `npm run lint` | **PASS** | ESLint + React Hooks + `jsx-a11y` clean (`0` errors, `0` warnings) |
| `TZ=Asia/Kolkata npm test -- --silent` | **PASS** | `119/119` suites, `1,182/1,182` tests (incl. `TrendChart` `niceStep` ticks, `SegmentedBar` `showLegend`, side-specific transfer counts, desktop `.wt-compact-select-page`, `Button` `className` merge, `readableDescription`, `Insights` All-time default) *(run prior to CSS-only `.wt-compact-name` `overflow-wrap: anywhere` tweak)* |
| `TZ=America/Los_Angeles npm test -- --silent` | **PASS** | `119/119` suites, `1,182/1,182` tests *(same note)* |
| `rm -rf /tmp/wealthtracker-build && BUILD_PATH=/tmp/wealthtracker-build npm run build -- --manifest` | **PASS** | Built in `12.87s` (post final `.wt-compact-name` fix); `main` `360.06 kB` (gzip `116.29 kB`, `<= 500 kB`); lazy `Assets` (`99.34 kB`), `AccountPage` (`70.39 kB`), `Liabilities` (`35.67 kB`), `Insights` (`34.23 kB`), `AssetAllocation` (`32.58 kB`), `Dashboard` (`23.04 kB`), `NetWorth` (`19.19 kB`), `Goals` (`13.11 kB`), `TrendChart` (`108.26 kB`), `Records` (`18.55 kB`), `AppWorkspace` (`55.17 kB`); zero added dependencies |
| `node qa/dashboard-size.cjs /tmp/wealthtracker-build` | **PASS** | `552,969` B entry; Dashboard deltas `{ base: 75215, pie: 458138, trend: 543624, both: 566394 }` |
| `node qa/pwa.cjs /tmp/wealthtracker-build` | **PASS** | `90` shell assets, `11` deferred pages, `2` charts, `21` cached styles; offline workers and private request bypass verified |
| `node qa/reconcile.cjs` | **PASS** | `18,842` matched, `6,158` unsafe rejected; 50 accounts / 10,000 pairs / 2,000 links verified |
| `universal-ui-qa` audit + Phase 7 Chromium/axe verification ([UI-TEST-REPORT.md](../UI-TEST-REPORT.md)) | **PASS WITH FINDINGS** | `0` Critical, `0` High, `0` Medium, `1` Low (`UI-009` default decimal precision kept per `src/utils/finance.test.js:25`). `13` of `14` items fixed (`UI-001`–`UI-008`, `UI-010`–`UI-014`) plus Phase 7 QA fixes (desktop `Select page`, `4x`-zoom dock clearance, `.wt-compact-name` wrap, `StatementReview` disclosure guard); `0` axe violations (`wcag2a/aa/21aa/22aa`), `0` overflows (`320`/`390`/`1440`), `13` PNGs inspected outside git |
| `npm --prefix qa run check -- --finance` | **PASS** | `Finance scans: 165`, `0` errors, `0` overflow *(post final `.wt-compact-name` fix)* |
| `npm --prefix qa run check -- --sync` | **PASS** | `Sync scans: 102` (full `qa/book.cjs` + `qa/sync.cjs`) *(post final `.wt-compact-name` fix)* |
| `npm --prefix qa run check -- --selection` | **PASS** | `Selection scans: 18` incl. `2×`/`4×` zoom, `320-text`, `640-short` *(prior to `.wt-compact-name` CSS wrap tweak)* |
| `npm --prefix qa run check -- --controls` | **PASS** | `Control scans: 12` *(prior to `Records.jsx` `Select page` & `.wt-compact-name` tweak)* |
| `npm --prefix qa run check -- --navigation` | **PASS** | `Navigation scans: 10` across `390 light`, `1440 dark`, `320 amoled`, `768 light` *(prior to `Records.jsx` & `.wt-compact-name` tweak)* |
| `npm --prefix qa run check -- --imports` | **PASS** | `Import checks passed.` *(prior to `Records.jsx` & `.wt-compact-name` tweak)* |
| `npm --prefix qa run check -- --workspace` | **PASS** | `320–1920px` (incl. `430px`) `aligned: true`, `0` errors, `axeRules: 0` (`390`, `1440`) *(prior to `Records.jsx` & `.wt-compact-name` tweak)* |
| `firestore.rules` security audit | **UNCHANGED** | No changes to `firestore.rules` in this branch; prior `2026-12-30` ruleset `a03af970-d97f-404f-98f2-e0d69c8338aa` stands |

## Remaining manual checks

- **App Check & AI Logic live:** Register the GitHub Pages origin in Firebase Console → App Check, enforce App Check on Firebase AI Logic, add `REACT_APP_FIREBASE_APPCHECK_SITE_KEY` (and optional `REACT_APP_FIREBASE_APPCHECK_PROVIDER` / `REACT_APP_FIREBASE_AI_MODEL`) to GitHub Secrets, and verify `gemini-3.5-flash-lite` quota/responses live.
- **Live market APIs & auth:** Confirm Google Sign-In, `api.mfapi.in`, `api.twelvedata.com`, and `api.frankfurter.dev` against a real test session.
- **Physical mobile devices & non-Chromium browsers:** Verify Firefox/Safari iOS `env(safe-area-inset-*)`, `-webkit-backdrop-filter`, PWA install/update prompt, touch swipe ergonomics, software keyboard, `200%` zoom, and landscape orientation.
- **Lighthouse re-run & RUM:** Re-run throttled Lighthouse after Phase 7 changes; prior PR #9 baseline was Mobile `99 / 100 / 100 / 100` and Desktop `100 / 100 / 100 / 100`. Real-user Core Web Vitals remain `UNVERIFIED`.
- **Visual regression baselines & live reduced-motion toggle:** Supply an approved baseline directory if diffing is desired; verify mid-transition `prefers-reduced-motion` toggles.
- **GitHub Actions CI:** Verify `.github/workflows/verify.yml` passes once `feat/compact-money-insights-ux` is pushed.

## Historical release compatibility notes

Keep a compatible build when restoring older or newer `wealthtracker-profile-v1` backups (details in [BACKUP.md](BACKUP.md)):

- Fractional cash settlements (`388c693`+), dated loan rates (`0310a2c`+), irregular EMI dates (`1f38043`+), explicit first EMI date (`a9ab02f`+), scheduled loan rates (`b63a69b`+), weekly templates (`60bd463`+), recurring intervals (`d36f1c3`+), linked statement transfers (`db506fc`+), and separate settlement dates (`89ba910`+).
