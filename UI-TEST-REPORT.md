# UI-TEST-REPORT.md

> Mode: `FIX` + Phase 7 compact UI rollout (with targeted Chromium + Playwright + `axe-core` re-verification)
> Target: `WealthTracker` (`feat/compact-money-insights-ux` @ `210f8db` + local compact Money/Insights & Phase 7 changes)
> Date: `2027-01-02`
> Test data: `Synthetic only — no production accounts, credentials, .env files, or real user data`
> Rule: Update this file on every UI change using the `universal-ui-qa` skill (`AUDIT` / `FIX` / `REGRESSION` / `FULL`). Keep raw screenshots outside git (e.g., ignored `artifacts/v2/` or `/tmp/`).

## 1. Executive summary

- Overall verdict: **`PASS WITH FINDINGS`**
- Open counts (post-fix + Phase 7): **`0 Critical`, `0 High`, `0 Medium`, `1 Low`** *(down from `0 Critical`, `2 High`, `5 Medium`, `7 Low` in the initial `AUDIT` — `13` of `14` items fixed or clarified, plus `3` new bugs caught and fixed during Phase 7 QA)*
- Resolved in this pass (in addition to previously fixed `UI-001`, `UI-003`, `UI-004`, `UI-005`, `UI-008`):
  - **`UI-002` (was High):** Privacy Blur now masks the Dashboard Savings ring text (`••`), blurs the progress arc (`blur(8px)` computed / `opacity: 0.45`), and blurs compact row amounts, progress fills, category totals, and segment percentages; the top-bar tooltip now explicitly notes visual blur vs `Hide financial details` in Appearance (which removes financial DOM/AT text).
  - **`UI-006` (was Medium):** [`TrendChart.jsx`](src/design-system/components/TrendChart.jsx) now computes rounded `niceStep` Y-axis intervals (`₹0`, `₹1.00L`, `₹2.00L`; `₹8.50L`–`₹10.00L`), widens line-chart edge padding, and displays all compact month ticks when `<= 6` cash-flow bars are shown (`Sep '26`–`Dec '26`). Unit test added in [TrendChart.test.js](src/design-system/components/TrendChart.test.js).
  - **`UI-007` (was Medium):** [`Insights.jsx`](src/pages/Insights/Insights.jsx) uses `<SegmentedBar showLegend={false} />` above a single unified `DistributionList` (color dot + label + `%` + exact currency total, `dupLegend: 0`) and constrains desktop quick-range chips to content width (`276px` inside `1132px` panel).
  - **`UI-010` (was Low):** Empty Dashboard savings donut reads `"No Cash Flow"`.
  - **`UI-011` (was Low):** [`cashFlow.js`](src/features/money/cashFlow.js) exposes side-specific `incomeTransfers` / `expenseTransfers` counts used on `Income` / `Expenses` while `Insights` keeps the combined total. Test added in [treatment.test.js](src/features/money/treatment.test.js).
  - **`UI-012` (was Low):** Tokenized hero filled CTA colors (`--wt-hero-cta-bg` / `--wt-hero-cta-color`), context-aware mobile top-bar section icon, compact `52px` header & `64px` bottom dock (`11px` labels), non-breaking `10\u00a0MB` in `Import`, and `hideTitle` across workspace pages to avoid duplicate visible headings.
  - **`UI-013` (was Low):** Scoped `will-change: transform` in [records.css](src/design-system/components/records.css) strictly to `[data-swiping="true"]`.
  - **`UI-014` (was Low):** Aligned [manifest.webmanifest](public/manifest.webmanifest) `theme_color` with [index.html](index.html) (`#07090e`).
- **Additional bugs caught & fixed during Phase 7 QA:**
  - Desktop `Select page` checkbox hidden when `compactRows` enabled → wrapped in `.wt-compact-select-page` (`display: none` on `<= 40rem` until `Select` tapped; `display: contents` on `>= 40.01rem`) in [Records.jsx](src/design-system/components/Records.jsx) and [records.css](src/design-system/components/records.css) + assertion in [Records.test.js](src/design-system/components/Records.test.js).
  - `4x-zoom` (`330×218`) dock overlap over focused row checkbox → added `@media (max-height: 300px)` compact rules in [BottomTabbar.jsx](src/components/layout/BottomTabbar.jsx) (`48px` dock, `44px` touch targets, `26px` indicator).
  - Long unbroken `.wt-compact-name` `scrollWidth` overflow across `320px`/`390px`/`780px` `2x` zoom → changed `.wt-compact-name` to `overflow-wrap: anywhere` in [records.css](src/design-system/components/records.css).
  - Redundant `Original description` disclosure on unshortened names in [StatementReview.jsx](src/features/imports/StatementReview.jsx) → gated on `desc.simplified && desc.raw`.
- **Phase 7 screens compacted (zero new dependencies):**
  - `Assets` & `Holdings`: hero summary, 2-column KPIs, allocation `SegmentedBar`, compact expandable rows (showing valuation notes & realized P&L), detail modal with guarded Delete confirmation.
  - `Liabilities`: hero summary, 2-column KPIs, overall repayment progress bar, compact rows with inline repayment bars + EMI, detail modal with collapsible `EMI schedule & estimate`.
  - `Goals`: total-saved hero, milestone progress bar, compact rows with `Using fallback balance` and 1-decimal `%`, detail modal with `Contribution history`.
  - `NetWorth`: single hero summary, 2-column KPIs, `180px` chart + `Expand chart` modal.
  - `Allocation`: `hideTitle` + dual horizontal actual-vs-target comparison bars with target marker.
  - `Accounts`: `hideTitle`, selected account balance hero, monthly budget spending-vs-limit progress bar, expandable `FX quote details` disclosure (keeping `Reverse entry` visible).
  - `Import` / `StatementReview`: `hideTitle`, `10\u00a0MB` non-breaking space, shortened merchant names with expandable `Original description` when simplified, semantic gain/loss coloring.
- **Remaining open:** **`UI-009` (Low)** — `formatBalance` defaults to `minimumFractionDigits = 0` (`₹5,450.5` vs `₹5,450.50`) because existing contract test `src/utils/finance.test.js:25` asserts that default; explicit 2-decimal precision is already used on Money/Insights cash-flow totals.

## 2. Pages & viewports tested

*(Initial full `AUDIT` covered `198` checks across `320–1920px`. This Phase 7 verification ran targeted Chromium + `axe-core` captures across `320px`, `390px`, `1440px`, plus full Playwright suites: `--workspace` `320–1920px`, `--navigation`, `--controls`, `--selection` incl. `2x`/`4x` zoom, `--imports`, `--finance` `165` scans, and `--sync` `102` scans.)*

| Route / View | 320 | 360 | 390 | 412 | 768 | 1024 | 1440 | 1920 | Landscape (844×390) | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Entry gate (`/WealthTracker/`) | PASS | PASS | PASS (axe: 0) | PASS | PASS | PASS | PASS (axe: 0) | PASS | UNVERIFIED | `0` 404/favicon errors |
| `Dashboard` | PASS | PASS | PASS (axe: 0) | PASS | PASS | PASS | PASS (axe: 0) | PASS | PASS (UI-001) | `tabular-nums`, `No Cash Flow`, blurred ring + `••` |
| `Assets` | PASS | PASS | PASS (axe: 0) | PASS | PASS | PASS | PASS (axe: 0) | PASS | PASS | `Select page` visible on desktop; detail modal verified |
| `Liabilities` | PASS | PASS | PASS (axe: 0) | PASS | PASS | PASS | PASS (axe: 0) | PASS | PASS | Repayment bar + detail modal `EMI schedule` |
| `Net worth` | PASS | PASS | PASS (axe: 0) | PASS | PASS | PASS | PASS (axe: 0) | PASS | PASS | Rounded Y ticks (`₹8.50L`–`₹10.00L`), `Expand chart` |
| `Income` | PASS | PASS | PASS (axe: 0) | PASS | PASS | PASS | PASS (axe: 0) | PASS | PASS | Side-specific transfer notice, `Select` M3 button |
| `Expenses` | PASS | PASS | PASS (axe: 0) | PASS | PASS | PASS | PASS (axe: 0) | PASS | PASS | Side-specific transfer notice, semantic loss tone |
| `Insights` | PASS | PASS | PASS (axe: 0) | PASS | PASS | PASS | PASS (axe: 0) | PASS | PASS | All-time default, rounded Y ticks, `dupLegend: 0`, `276px` chips |
| `Accounts` | PASS | PASS | PASS (axe: 0) | PASS | PASS | PASS | PASS (axe: 0) | PASS | PASS | Account balance hero, budget bar, collapsible FX quote |
| `Goals` | PASS | PASS | PASS (axe: 0) | PASS | PASS | PASS | PASS (axe: 0) | PASS | PASS | Total-saved hero, milestone bars, 1-decimal `%` |
| `Allocation` | PASS | PASS | PASS (axe: 0) | PASS | PASS | PASS | PASS (axe: 0) | PASS | PASS | Actual-vs-target comparison bars with marker |
| `Import` | PASS | PASS | PASS (axe: 0) | PASS | PASS | PASS | PASS (axe: 0) | PASS | PASS | `10 MB` non-breaking, `StatementReview` short names |

## 3. Tools used

- `npm run audit:ui` (`qa/ui-audit.cjs`)
- `npm run lint` (`eslint src`)
- Jest (`Asia/Kolkata` and `America/Los_Angeles`)
- Vite production build (`BUILD_PATH=/tmp/wealthtracker-build npm run build -- --manifest`)
- `qa/dashboard-size.cjs`, `qa/pwa.cjs`, `qa/reconcile.cjs`
- Playwright + `@axe-core/playwright` (`qa/visual-check.cjs` suites + external Phase 7 Chromium script)
- Direct pixel inspection across `13` Phase 7 PNG screenshots stored outside git

## 4. Test results summary

| Pillar | Status | Evidence / Notes |
| --- | --- | --- |
| Visual & design system | **PASS** | Consistent compact M3 Obsidian-Slate layout, zero duplicate visible headings, semantic gain/loss tokens, `tabular-nums`, rounded Y-axis ticks, no duplicate `Insights` legend. Minor open default decimal precision note (`UI-009`). |
| Responsive layout | **PASS** | Zero horizontal/container overflows across `320–1920px`, `844×390` landscape rail (`275/275`, `allFit: true`), `780px` `2x` zoom, `330×218` `4x` zoom (`BottomTabbar` `max-height: 300px`). |
| Glassmorphism & Material | **PASS** | Scoped `will-change: transform` to active swipes only (`UI-013`). `Matte M3` disables blur cleanly. |
| Theming | **PASS** | `manifest.webmanifest` `theme_color` aligned with `index.html` (`#07090e`). Hero filled button tokenized (`UI-012`). |
| Animations & reduced motion | **PASS** | Verified with `prefers-reduced-motion: reduce`; fresh loads run `0` animations. |
| Functional UI flows | **PASS** | Full `--finance` (`165` scans), `--sync` (`102` scans), `--selection` (`18` scans), `--controls` (`12` scans), `--navigation` (`10` scans), `--imports`, and `--workspace` suites passed. |
| Accessibility (WCAG 2.2 AA) | **PASS** | `0` axe violations across all tested routes (`390`/`1440`, `wcag2a/aa/21aa/22aa`). Privacy blur visually masks digits, ring text (`••`), and arc (`blur(8px)`); tooltip clarifies full DOM/AT hiding lives in Appearance → `Hide financial details`. |
| Performance (Lab vs RUM) | **LAB MEASURED / RUM UNVERIFIED** | Entry bundle: `552,969` bytes (`main` `360.06 kB` / gzip `116.29 kB`, `<= 500 kB`). **RUM / real-user INP, LCP, CLS: `UNVERIFIED`.** |
| PWA | **PASS** | `90` shell assets, `11` deferred pages, `2` charts, `21` cached styles verified offline; `0` favicon/404 errors. |
| Visual regression | **UNVERIFIED (no baseline)** | Fresh screenshots captured outside git; no approved baseline directory was supplied. |

## 5. Issues by severity

### Fixed & verified

- **`UI-001` (was High):** Landscape (`844×390`) rail clipping fixed in [Sidebar.jsx](src/components/layout/Sidebar.jsx).
- **`UI-002` (was High):** Privacy Blur masks Savings ring text (`••`), arc (`blur(8px)`), compact amounts, progress fills, and category values in [globals.css](src/styles/globals.css) + [Dashboard.jsx](src/pages/Dashboard/Dashboard.jsx); [TopNavbar.jsx](src/components/layout/TopNavbar.jsx) tooltip distinguishes visual blur from `Hide financial details` in Appearance.
- **`UI-003` (was Medium):** `Button` `className` merge fixed in [Controls.jsx](src/design-system/components/Controls.jsx) (+ [Controls.test.js](src/design-system/components/Controls.test.js)).
- **`UI-004` (was Medium):** `:where(.wt-money-hero-value)` in [money-compact.css](src/features/money/money-compact.css) restores semantic gain/loss coloring.
- **`UI-005` (was Medium):** `tabular-nums` restored on Dashboard hero in [dashboard.css](src/pages/Dashboard/dashboard.css).
- **`UI-006` (was Medium):** Rounded `niceStep` Y ticks & compact `<= 6` bar X ticks in [TrendChart.jsx](src/design-system/components/TrendChart.jsx) (+ [TrendChart.test.js](src/design-system/components/TrendChart.test.js)).
- **`UI-007` (was Medium):** Unified single-list `SegmentedBar` (`showLegend={false}`) and `276px` desktop quick-range bar in [Insights.jsx](src/pages/Insights/Insights.jsx) & [money-compact.css](src/features/money/money-compact.css).
- **`UI-008` (was Low):** Favicon link added in [index.html](index.html) (`0` 404s).
- **`UI-010` (was Low):** Empty Dashboard ring reads `"No Cash Flow"` in [Dashboard.jsx](src/pages/Dashboard/Dashboard.jsx).
- **`UI-011` (was Low):** Side-specific transfer counts in [cashFlow.js](src/features/money/cashFlow.js) & [CashRecords.jsx](src/features/money/CashRecords.jsx) (+ [treatment.test.js](src/features/money/treatment.test.js)).
- **`UI-012` (was Low):** Hero CTA tokens, context-aware section icon, `10\u00a0MB` non-breaking, `hideTitle` across workspace pages.
- **`UI-013` (was Low):** `will-change: transform` scoped to `[data-swiping="true"]` in [records.css](src/design-system/components/records.css).
- **`UI-014` (was Low):** `manifest.webmanifest` `theme_color` aligned to `#07090e`.
- **Phase 7 QA fixes:** `.wt-compact-select-page` desktop `Select page` visibility, `BottomTabbar` `max-height: 300px` `4x`-zoom clearance, `.wt-compact-name` `overflow-wrap: anywhere` overflow fix, `StatementReview` `desc.simplified` disclosure guard.

### Open (Low)

- **`UI-009` — Default decimal precision (`.5` vs `.50`):** [formatting.js](src/utils/formatting.js) defaults `minimumFractionDigits = 0`, preserved to match existing contract test `src/utils/finance.test.js:25` (`formatBalance(5450.5, "INR") === "₹5,450.5"`). Money/Insights cash-flow totals already pass `2` explicitly.

## 6. Screenshot evidence

*(Raw PNGs intentionally kept outside git. `13` Phase 7 Chromium PNGs were captured and inspected pixel-by-pixel: `Dashboard-390-dark.png`, `Dashboard-390-privacy-blur.png`, `Assets-390-dark.png`, `Assets-detail-390-dark.png`, `Assets-1440-dark.png`, `Liabilities-390-dark.png`, `NetWorth-390-dark.png`, `Insights-390-dark.png`, `Insights-1440-dark.png`, `Goals-390-dark.png`, `Allocation-390-dark.png`, `Allocation-1440-dark.png`, and `Import-390-dark.png`. No approved visual baseline was modified.)*

## 7. Regression test results

| Command | Exit | Result |
| --- | --- | --- |
| `npm run audit:ui` | `0` | All `7` static UI checks `PASS` |
| `npm run lint` | `0` | `0` errors, `0` warnings |
| `TZ=Asia/Kolkata npm test -- --silent` | `0` | `119/119` suites, `1,182/1,182` tests |
| `TZ=America/Los_Angeles npm test -- --silent` | `0` | `119/119` suites, `1,182/1,182` tests |
| `rm -rf /tmp/wealthtracker-build && BUILD_PATH=/tmp/wealthtracker-build npm run build -- --manifest` | `0` | Built in `12.87s`; `main` `360.06 kB` (gzip `116.29 kB`); `Assets` `99.34 kB`; `AccountPage` `70.39 kB`; `Liabilities` `35.67 kB`; `Insights` `34.23 kB`; `AssetAllocation` `32.58 kB`; `Dashboard` `23.04 kB`; `NetWorth` `19.19 kB`; `Goals` `13.11 kB`; `TrendChart` `108.26 kB` |
| `node qa/dashboard-size.cjs /tmp/wealthtracker-build` | `0` | `Entry bytes 552969 Additional Dashboard bytes { base: 75215, pie: 458138, trend: 543624, both: 566394 }` |
| `node qa/pwa.cjs /tmp/wealthtracker-build` | `0` | `90` shell assets, `11` deferred pages, `2` charts, `21` cached styles verified offline |
| `node qa/reconcile.cjs` | `0` | `18842` matched, `6158` unsafe rejected |
| `verify-phase7.cjs` (Chromium + `@axe-core/playwright`) | `0` | `0` axe violations, `0` overflows (`320`, `390`, `1440`), `privacy-blur-ring` (`••`, `blur(8px)`), `dupLegend: 0`, `desktop-range-bar` (`276/1132`), `empty-ring-label` (`No Cash Flow`) |
| `npm --prefix qa run check -- --finance` | `0` | `Finance scans: 165` *(post final `.wt-compact-name` fix)* |
| `npm --prefix qa run check -- --sync` | `0` | `Sync scans: 102` *(post final `.wt-compact-name` fix)* |
| `npm --prefix qa run check -- --selection` | `0` | `Selection scans: 18` incl. `2x`/`4x` zoom *(prior to `.wt-compact-name` CSS wrap tweak)* |
| `npm --prefix qa run check -- --controls` | `0` | `Control scans: 12` *(prior to `Records.jsx` `Select page` & `.wt-compact-name` tweak)* |
| `npm --prefix qa run check -- --navigation` | `0` | `Navigation scans: 10` *(prior to `Records.jsx` & `.wt-compact-name` tweak)* |
| `npm --prefix qa run check -- --imports` | `0` | `Import checks passed.` *(prior to `Records.jsx` & `.wt-compact-name` tweak)* |
| `npm --prefix qa run check -- --workspace` | `0` | `320–1920px` (incl. `430px`) `aligned: true`, `axeRules: 0` (`390`, `1440`) *(prior to `Records.jsx` & `.wt-compact-name` tweak)* |

## 8. Untested areas & limitations

- **Real-user (RUM) Core Web Vitals & post-Phase-7 throttled Lighthouse:** `UNVERIFIED` (prior PR #9 baseline was Mobile `99/100/100/100`, Desktop `100/100/100/100`).
- **Non-Chromium engines & physical mobile devices:** Firefox, WebKit/Safari iOS (safe areas, software keyboard, `-webkit-backdrop-filter` hardware compositing) are `UNVERIFIED`.
- **Live integrations & auth:** Real Firebase Auth, Firestore, Twelve Data, App Check–enforced AI assistant, and live file imports are `UNVERIFIED` (synthetic data only).
- **Visual regression baselines:** No approved baseline directory supplied (`UNVERIFIED`).
- **Live `prefers-reduced-motion` toggle:** Fresh reduced-motion load had `0` running animations; live mid-transition toggle was not re-measured in Phase 7.
