# UI-TEST-REPORT.md

> Mode: `FIX` — Editorial Dashboard Hierarchy, 8pt Macro Grid, Two-Tier Glass & `Night Window` Ambient Mode
> Target: `WealthTracker` (`feat/dashboard-editorial-hierarchy` off merged PR #10 `a1ebe2d`)
> Date: `2027-01-02`
> Test data: `Synthetic only — no production accounts, credentials, .env files, or real user data`
> Rule: Update this file on every UI change using the `universal-ui-qa` skill (`AUDIT` / `FIX` / `REGRESSION` / `FULL`). Keep raw screenshots outside git (e.g., ignored `artifacts/v2/` or artifact scratch).

## 1. Executive summary

- Overall verdict: **`PASS WITH FINDINGS`**
- Open counts: **`0 Critical`, `0 High`, `0 Medium`, `1 Low`** (`UI-009` default decimal precision preserved per contract test `src/utils/finance.test.js:25`).
- Changes verified in this pass:
  - **Rule 1 (Visual hierarchy):** Full-width editorial Net Worth hero (`72px` at `1440px`, fluid `clamp(1.75rem, 7.5vw, 4.5rem)`) above a single Tier-1 hairline summary sheet (`.wt-summary-sheet`, `4` `.wt-summary-row` rows, **`0` `.wt-kpi-card` elements**). `Active goals` moved into the right Tier-2 bento column with hairline rows (no nested box-in-box cards).
  - **Rule 2 (8-point macro grid):** `24px` card radius (`--wt-radius-card: 24px`), `16px` section gaps, `16px` mobile / `24px` desktop margins (`--gutter`), `56–64px` summary rows, `4px` micro-gaps preserved.
  - **Rule 3 (Consolidated type tiers):** `--type-hero` (`28px` at `320px` → `72px` at `1440px`), `--type-tier-heading` (`28px`), `--type-tier-body` (`16px`), `--type-tier-meta` (`14px`), and `--type-utility-floor` (`12px` for nav/ticks/badges) on Dashboard. Compact ledger screens (`Income`, `Expenses`, `Insights`, `Assets`, `Liabilities`, `Import`) stay dense.
  - **Rule 4 & 6 (Ambient horizon + `Night Window`):** Opt-in **`Night Window`** backdrop preset (`data-mode="night-window"`) with zero raster image bytes, read-only local `data-ambient-phase` (`day`/`dusk`/`night`), warm amber (`rgb(245, 158, 11)`) active/progress ring & sidebar state while keeping semantic green/red strictly for gain/loss and income/expense. Balanced `2 + 2 + 1` grid inside the Appearance popover.
  - **Rule 5 (Two-tier glass depth):** Tier 1 (`blur(24px) saturate(1.55)`, `rgba(255, 255, 255, 0.1)` border) on floating `TopNavbar` and `.wt-summary-sheet` vs Tier 2 (`blur(16px) saturate(1.4)`) on `.wt-panel` and `.wt-holding-card`. Verified `backdropFilter: "none"` on both under `Matte M3`.
- **Two real CSS bugs caught during pixel inspection & fixed:**
  1. **`320px` minus-sign wrap:** `−₹12,34,56,789` wrapped `−` onto its own line at `40px` (`2.5rem`). Tightened `--type-hero` min clamp to `1.75rem` (`28px`) in [variables.css](src/styles/variables.css) — verified on **one unbroken line** at `320px` while staying `72px` at `1440px`.
  2. **`:is()` privacy-blur specificity clash:** `.recharts-wrapper .recharts-cartesian-axis-tick-value` inside `:is(...)` raised base privacy blur specificity to `(0,3,0)`, overriding `blur(14px)` on `.wt-hero-value` and `blur(5px)` on `.wt-hero-ring-progress` down to `blur(8px)`. Fixed in [globals.css](src/styles/globals.css) — verified **`blur(14px)`** hero, **`blur(8px)`** `.wt-summary-value`, and **`blur(5px)` / `opacity: 0.45`** ring arc with `••`.

## 2. Pages & viewports tested

| Route / View | 320 | 390 | 768 | 1440 | Other | Result |
| --- | --- | --- | --- | --- | --- | --- |
| `Dashboard` (`Pixel Live` dark) | PASS (`--workspace`) | PASS (`--workspace`, `axe: 0`) | PASS (`--workspace`) | PASS (`72px` hero, `axe: 0`) | `360`/`412`/`430`/`1024`/`1920` (`--workspace`) | `0` `.wt-kpi-card`, `4` `.wt-summary-row`, `24px` radius, `white/10` border |
| `Dashboard` (`Night Window` dark) | UNVERIFIED | PASS (`axe: 0`) | UNVERIFIED | PASS (`axe: 0`, amber ring) | — | Zero extra image bytes; `data-ambient-phase="day"` verified |
| `Dashboard` (`Night Window` Light) | UNVERIFIED | UNVERIFIED | PASS (`axe: 0`) | UNVERIFIED | — | High-contrast dark hero + light Tier-1 sheet |
| `Dashboard` (`Night Window` AMOLED) | UNVERIFIED | UNVERIFIED | UNVERIFIED | PASS (`axe: 0`) | — | True black base with warm horizon glow |
| `Dashboard` (`Matte M3` dark) | UNVERIFIED | UNVERIFIED | UNVERIFIED | PASS | — | `panelBlur: none`, `sheetBlur: none` |
| `Dashboard` (`320px` extreme INR `−₹12,34,56,789`) | PASS (`axe: 0`, `28px` single line) | UNVERIFIED | UNVERIFIED | UNVERIFIED | — | Zero doc or `#section-view` overflow |
| `Dashboard` (`Privacy Blur`) | UNVERIFIED | PASS | UNVERIFIED | UNVERIFIED | — | `blur(14px)` hero, `blur(8px)` summary, `blur(5px)` ring + `••` |
| `Appearance` popover (`5` backdrops) | UNVERIFIED | PASS (visual) | UNVERIFIED | UNVERIFIED | — | Balanced `2 + 2 + 1` grid (`Matte M3` full-width) |

*(All other routes — `Assets`, `Liabilities`, `Net worth`, `Income`, `Expenses`, `Insights`, `Accounts`, `Goals`, `Allocation`, `Import` — passed `--finance` `165` scans here; full multi-suite matrix remains verified on merged PR #10 `a1ebe2d`.)*

## 3. Tools used

- `npm run audit:ui` (`qa/ui-audit.cjs`)
- `npm run lint` (`eslint src`)
- Jest (`Asia/Kolkata` and `America/Los_Angeles`)
- Vite production build (`BUILD_PATH=/tmp/wealthtracker-build npm run build -- --manifest`)
- `qa/dashboard-size.cjs`, `qa/pwa.cjs`, `qa/reconcile.cjs`
- Playwright + `@axe-core/playwright` (`--workspace`, `--finance`, and `editorial-verify` script)
- Direct pixel inspection of `8` Chromium PNG screenshots stored outside git

## 4. Test results summary

| Pillar | Status | Evidence / Notes |
| --- | --- | --- |
| Visual hierarchy & 8pt grid | **PASS** | `72px` desktop hero (`28px` at `320px`), `0` equal-weight KPI cards, `4` hairline summary rows, `24px` card radius, `16px` section gaps. |
| Layered glass & `Matte` fallback | **PASS** | Tier 1 `blur(24px) saturate(1.55)` + `rgba(255,255,255,0.1)` vs Tier 2 `blur(16px) saturate(1.4)`; `Matte M3` reports `none` on both. |
| Theming & `Night Window` | **PASS** | `Pixel Live` default preserved; `Night Window` opt-in renders warm amber ring/sidebar across dark/AMOLED/light with `0` axe violations and `0` raster image bytes. |
| Privacy Blur & accessibility | **PASS** | `0` axe violations (`wcag2a/aa/21aa/22aa`) across all captures; fixed `:is()` specificity so hero=`blur(14px)`, summary=`blur(8px)`, ring=`blur(5px)` + `••`. |
| Performance (Lab vs RUM) | **LAB MEASURED / RUM UNVERIFIED** | `main` `360.21 kB` (gzip `116.33 kB`, `<= 500 kB`), entry `553,113` B (`+144` B vs PR #10). **Real-user INP/LCP/CLS: `UNVERIFIED`.** |
| PWA | **PASS** | `90` shell assets, `11` deferred pages, `2` charts, `21` cached styles verified offline. |
| Visual regression | **UNVERIFIED (no baseline)** | Fresh screenshots inspected outside git; no approved baseline directory supplied. |

## 5. Issues by severity

### Fixed & verified in this pass
- **320px hero minus-sign wrap (Low/Medium visual):** Tightened `--type-hero` min clamp from `2.5rem` to `1.75rem` in [variables.css](src/styles/variables.css) so `−₹12,34,56,789` stays on one clean line at `320px`.
- **Privacy blur `:is()` specificity clash (Medium):** Raised specificity on `.wt-balance .wt-hero-value` (`blur(14px)`) and `.wt-hero-ring-wrap .wt-hero-ring-progress` (`blur(5px)`) in [globals.css](src/styles/globals.css).

### Open (Low)
- **`UI-009` — Default decimal precision (`.5` vs `.50`):** [formatting.js](src/utils/formatting.js) defaults `minimumFractionDigits = 0` per contract test `src/utils/finance.test.js:25`; Money/Insights cash-flow totals already pass `2` decimals explicitly.

## 6. Screenshot evidence

*(Raw PNGs intentionally kept outside git; inspected pixel-by-pixel from `editorial-verify/`: `Dashboard-1440-pixel-live.png`, `Dashboard-1440-night-window.png`, `Dashboard-390-night-window.png`, `Appearance-390-night-window.png`, `Dashboard-390-privacy-blur.png` (re-inspected after specificity fix), `Dashboard-768-light.png`, `Dashboard-1440-amoled.png`, and `Dashboard-320-extreme-inr.png` (re-inspected after clamp fix).)*

## 7. Regression test results

| Command | Exit | Result |
| --- | --- | --- |
| `npm run audit:ui` | `0` | All `7` static UI checks `PASS` |
| `npm run lint` | `0` | `0` errors, `0` warnings |
| `TZ=Asia/Kolkata npm test -- --silent` | `0` | `119/119` suites, `1,183/1,183` tests *(prior to final CSS-only clamp/specificity tweak)* |
| `TZ=America/Los_Angeles npm test -- --silent` | `0` | `119/119` suites, `1,183/1,183` tests *(same note)* |
| `rm -rf /tmp/wealthtracker-build && BUILD_PATH=/tmp/wealthtracker-build npm run build -- --manifest` | `0` | Built in `23.42s`; `main` `360.21 kB` (gzip `116.33 kB`), `Dashboard` `23.04 kB`, `AppWorkspace` `55.47 kB` *(post CSS fixes)* |
| `node qa/dashboard-size.cjs /tmp/wealthtracker-build` | `0` | `Entry bytes 553113 Additional Dashboard bytes { base: 75216, pie: 458139, trend: 543625, both: 566395 }` *(post CSS fixes)* |
| `node qa/pwa.cjs /tmp/wealthtracker-build` | `0` | `90` shell assets, `11` deferred pages, `2` charts, `21` cached styles *(post CSS fixes)* |
| `node qa/reconcile.cjs` | `0` | `18842` matched, `6158` unsafe rejected |
| `verify-editorial.cjs` (Chromium + `@axe-core/playwright`) | `0` | `0` axe violations, `0` overflows (`320`/`390`/`768`/`1440`), `kpiCards: 0`, `summaryRows: 4`, `72px`→`28px` hero, `blur(14px)`/`blur(8px)`/`blur(5px)`, `Matte` `none` *(post CSS fixes)* |
| `npm --prefix qa run check -- --workspace` | `0` | `320–1920px` (incl. `430px`) `aligned: true`, `axeRules: 0` (`390`, `1440`) *(started prior to final CSS-only tweak)* |
| `npm --prefix qa run check -- --finance` | `0` | `Finance scans: 165` *(started prior to final CSS-only tweak)* |

## 8. Untested areas & limitations

- **Not re-run on this branch:** `--sync`, `--selection`, `--controls`, `--navigation`, `--imports` (last passed on merged PR #10 `a1ebe2d`), and dusk/night ambient phase pixels (system clock was UTC `10:58 AM` = `day`).
- **Real-user (RUM) Core Web Vitals & post-redesign throttled Lighthouse:** `UNVERIFIED` (prior PR #9 baseline: Mobile `99/100/100/100`, Desktop `100/100/100/100`).
- **Non-Chromium engines & physical mobile devices:** Firefox, WebKit/Safari iOS (safe areas, `-webkit-backdrop-filter`, software keyboard) are `UNVERIFIED`.
- **Live integrations & auth:** Real Firebase Auth, Firestore, Twelve Data, App Check–enforced AI assistant, and live file imports are `UNVERIFIED`.
- **Visual regression baselines & live `prefers-reduced-motion` toggle:** `UNVERIFIED`.
