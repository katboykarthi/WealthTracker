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

## Current verified snapshot (`feat/dashboard-editorial-hierarchy`, 2027-01-02)

| Check | Result | Notes |
| --- | --- | --- |
| `npm run audit:ui` | **PASS** | All `7` static UI rules clean (incl. zero hex literals in JSX components) |
| `npm run lint` | **PASS** | ESLint + React Hooks + `jsx-a11y` clean (`0` errors, `0` warnings) |
| `TZ=Asia/Kolkata npm test -- --silent` | **PASS** | `119/119` suites, `1,183/1,183` tests (incl. `night-window` `ambientPhase` & persistence) *(prior to CSS-only `--type-hero` clamp & `globals.css` specificity fix)* |
| `TZ=America/Los_Angeles npm test -- --silent` | **PASS** | `119/119` suites, `1,183/1,183` tests *(same note)* |
| `rm -rf /tmp/wealthtracker-build && BUILD_PATH=/tmp/wealthtracker-build npm run build -- --manifest` | **PASS** | Built in `23.42s` (post CSS fixes); `main` `360.21 kB` (gzip `116.33 kB`, `<= 500 kB`); lazy `Dashboard` (`23.04 kB`), `AppWorkspace` (`55.47 kB`), `Assets` (`99.34 kB`), `TrendChart` (`108.26 kB`); zero added dependencies |
| `node qa/dashboard-size.cjs /tmp/wealthtracker-build` | **PASS** | `553,113` B entry (`+144` B vs PR #10); Dashboard deltas `{ base: 75216, pie: 458139, trend: 543625, both: 566395 }` |
| `node qa/pwa.cjs /tmp/wealthtracker-build` | **PASS** | `90` shell assets, `11` deferred pages, `2` charts, `21` cached styles; offline workers and private request bypass verified |
| `node qa/reconcile.cjs` | **PASS** | `18,842` matched, `6,158` unsafe rejected; 50 accounts / 10,000 pairs / 2,000 links verified |
| `universal-ui-qa` Chromium + `axe-core` editorial audit ([UI-TEST-REPORT.md](../UI-TEST-REPORT.md)) | **PASS WITH FINDINGS** | `0` Critical, `0` High, `0` Medium, `1` Low (`UI-009` default decimal precision kept per `src/utils/finance.test.js:25`). Caught & fixed `320px` minus-sign wrap (`28px` single-line `−₹12,34,56,789` → `72px` at `1440px`) and `:is()` privacy-blur specificity (`blur(14px)` hero / `blur(8px)` summary / `blur(5px)` ring + `••`). `0` axe violations (`wcag2a/aa/21aa/22aa`), `0` `.wt-kpi-card`, `4` `.wt-summary-row`, `24px` radius, `rgba(255,255,255,0.1)` border, Tier-1 `blur(24px)` vs Tier-2 `blur(16px)`, `Matte` `blur: none` |
| `npm --prefix qa run check -- --workspace` | **PASS** | `320–1920px` (incl. `430px`) `aligned: true`, `0` errors, `axeRules: 0` (`390`, `1440`) *(started prior to CSS-only `--type-hero` clamp & `globals.css` specificity fix)* |
| `npm --prefix qa run check -- --finance` | **PASS** | `Finance scans: 165`, `0` errors, `0` overflow (updated `.wt-summary-row` selector) *(same note)* |
| `npm --prefix qa run check -- --sync`, `--selection`, `--controls`, `--navigation`, `--imports` | **PR #10 BASELINE** | Not re-run in this Dashboard-only editorial branch; all passed on PR #10 (`a1ebe2d`) |
| `firestore.rules` security audit | **UNCHANGED** | No changes to `firestore.rules` in this branch; prior `2026-12-30` ruleset `a03af970-d97f-404f-98f2-e0d69c8338aa` stands |

## Remaining manual checks

- **App Check & AI Logic live:** Register the GitHub Pages origin in Firebase Console → App Check, enforce App Check on Firebase AI Logic, add `REACT_APP_FIREBASE_APPCHECK_SITE_KEY` (and optional `REACT_APP_FIREBASE_APPCHECK_PROVIDER` / `REACT_APP_FIREBASE_AI_MODEL`) to GitHub Secrets, and verify `gemini-3.5-flash-lite` quota/responses live.
- **Live market APIs & auth:** Confirm Google Sign-In, `api.mfapi.in`, `api.twelvedata.com`, and `api.frankfurter.dev` against a real test session.
- **Physical mobile devices & non-Chromium browsers:** Verify Firefox/Safari iOS `env(safe-area-inset-*)`, `-webkit-backdrop-filter` hardware compositing, PWA install/update prompt, touch swipe ergonomics, software keyboard, `200%` zoom, and landscape orientation.
- **Lighthouse re-run & RUM:** Re-run throttled Lighthouse after Dashboard editorial changes; prior PR #9 baseline was Mobile `99 / 100 / 100 / 100` and Desktop `100 / 100 / 100 / 100`. Real-user Core Web Vitals remain `UNVERIFIED`.
- **Visual regression baselines & live reduced-motion toggle:** Supply an approved baseline directory if diffing is desired; verify mid-transition `prefers-reduced-motion` toggles.
- **GitHub Actions CI:** Verify `.github/workflows/verify.yml` passes once `feat/dashboard-editorial-hierarchy` is pushed.

## Historical release compatibility notes

Keep a compatible build when restoring older or newer `wealthtracker-profile-v1` backups (details in [BACKUP.md](BACKUP.md)):

- Fractional cash settlements (`388c693`+), dated loan rates (`0310a2c`+), irregular EMI dates (`1f38043`+), explicit first EMI date (`a9ab02f`+), scheduled loan rates (`b63a69b`+), weekly templates (`60bd463`+), recurring intervals (`d36f1c3`+), linked statement transfers (`db506fc`+), and separate settlement dates (`89ba910`+).
