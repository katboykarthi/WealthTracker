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

## Interactive Demo Mode branch (`feat/interactive-demo-mode`, 2027-01-02)

| Check | Result | Notes |
| --- | --- | --- |
| `node qa/ui-audit.cjs` | **PASS** | All `7/7` static UI rules clean (`page-shell`, `title`, `tabs`, `tablist`, `motion`, `numbers`, `color`) |
| Transitive Firebase import walk (`src/features/demo/*`) | **PASS** | `59` reachable files checked; `0` static or dynamic `firebase/*` / `services/database/cloud` imports (lazy `demoData.js` import preserved) |
| Demo seed schema & FX math static check | **PASS** | All asset, liability, goal (`savingsEvents`), and snapshot keys match `restore.js` / `security.js`; FX quote rounds `8500000 INR paise × 0.0117647` to `100000 USD cents`; date-order invariants hold across `6` edge dates; `0` email patterns |
| `npm run lint`, Jest (IST & LA), Vite build, `dashboard-size.cjs`, `pwa.cjs`, Playwright/`axe-core` | **UNVERIFIED (local)** | `npm ci` blocked in this remote VM by `EALLOWREMOTE` (`xlsx` remote tarball). Must be verified by GitHub Actions CI on the PR |

## Prior verified snapshot (`feat/editorial-landing-teal`, 2027-01-02)

| Check | Result | Notes |
| --- | --- | --- |
| `npm run audit:ui` | **PASS** | All `7` static UI rules clean (incl. zero hex literals in JSX, `<h1>` only in `EntryLayout.jsx`) |
| `npm run lint` | **PASS** | ESLint + React Hooks + `jsx-a11y` clean (`0` errors, `0` warnings) |
| `TZ=Asia/Kolkata npm test -- --silent` | **PASS** | `119/119` suites, `1,184/1,184` tests |
| `TZ=America/Los_Angeles npm test -- --silent` | **PASS** | `119/119` suites, `1,184/1,184` tests |
| `rm -rf /tmp/wealthtracker-build && BUILD_PATH=/tmp/wealthtracker-build npm run build -- --manifest` | **PASS** | Built in `14.81s`; `main` `362.69 kB` (gzip `116.95 kB`, `<= 500 kB`); lazy `Dashboard` (`23.16 kB`), `AppWorkspace` (`55.53 kB`); `roboto-flex-latin-wdth-normal.woff2` bundled; zero added npm dependencies |
| `node qa/dashboard-size.cjs /tmp/wealthtracker-build` | **PASS** | `555,596` B entry; Dashboard deltas `{ base: 75336, pie: 458259, trend: 543745, both: 566515 }` |
| `node qa/pwa.cjs /tmp/wealthtracker-build` | **PASS** | `90` shell assets, `11` deferred pages, `2` charts, `21` cached styles; offline workers and private request bypass verified |
| `universal-ui-qa` Chromium + `axe-core` Entry/Teal + Polish audits ([UI-TEST-REPORT.md](../UI-TEST-REPORT.md)) | **PASS WITH FINDINGS** | `0` Critical, `0` High, `0` Medium, `1` Low (`UI-009` default decimal precision kept per `src/utils/finance.test.js:25`). Fixed **Dashboard → Cash flow** dead `.wt-kpi-grid`/`.wt-kpi-card` regression (`0` `.wt-kpi-card`, `3` `.wt-summary-row`, Net cash flow hero), onboarding wrap & backdrop word clip, plus soft borderless elevation & Tier-1/Tier-2 glass (`0px` border on `.wt-money-hero` & `.wt-alloc-compare`, `84%` condensed text headings). `0` axe violations (`wcag2a/aa/21aa/22aa`) across all captures |
| `npm --prefix qa run check -- --navigation` | **PASS** | `Navigation scans: 10` *(prior to Cash flow / soft-elevation CSS polish)* |
| `npm --prefix qa run check -- --workspace`, `--finance`, `--sync`, `--selection`, `--controls`, `--imports` | **PRIOR BASELINE** | Not re-run on this branch (`--workspace` & `--finance` passed on `f116f5d`; all 7 passed on merged PR #10 `a1ebe2d`) |
| `firestore.rules` security audit | **UNCHANGED** | No changes to `firestore.rules`; prior `2026-12-30` ruleset `a03af970-d97f-404f-98f2-e0d69c8338aa` stands |

## Remaining manual checks

- **App Check & AI Logic live:** Register the GitHub Pages origin in Firebase Console → App Check, enforce App Check on Firebase AI Logic, add `REACT_APP_FIREBASE_APPCHECK_SITE_KEY` (and optional `REACT_APP_FIREBASE_APPCHECK_PROVIDER` / `REACT_APP_FIREBASE_AI_MODEL`) to GitHub Secrets, and verify `gemini-3.5-flash-lite` quota/responses live.
- **Live market APIs & auth:** Confirm Google Sign-In, `api.mfapi.in`, `api.twelvedata.com`, and `api.frankfurter.dev` against a real test session.
- **Physical mobile devices & non-Chromium browsers:** Verify Firefox/Safari iOS variable `font-stretch: 75%`, `env(safe-area-inset-*)`, `-webkit-backdrop-filter` hardware compositing, PWA install/update prompt, software keyboard, `200%` zoom, and landscape orientation.
- **Lighthouse re-run & RUM:** Re-run throttled Lighthouse after font/Entry/Dashboard redesigns; prior PR #9 baseline was Mobile `99 / 100 / 100 / 100` and Desktop `100 / 100 / 100 / 100`. Real-user Core Web Vitals remain `UNVERIFIED`.
- **Visual regression baselines & live reduced-motion toggle:** Supply an approved baseline directory if diffing is desired; verify mid-transition `prefers-reduced-motion` toggles.
- **GitHub Actions CI:** Verify `.github/workflows/verify.yml` passes once pushed.

## Historical release compatibility notes

Keep a compatible build when restoring older or newer `wealthtracker-profile-v1` backups (details in [BACKUP.md](BACKUP.md)):

- Fractional cash settlements (`388c693`+), dated loan rates (`0310a2c`+), irregular EMI dates (`1f38043`+), explicit first EMI date (`a9ab02f`+), scheduled loan rates (`b63a69b`+), weekly templates (`60bd463`+), recurring intervals (`d36f1c3`+), linked statement transfers (`db506fc`+), and separate settlement dates (`89ba910`+).
