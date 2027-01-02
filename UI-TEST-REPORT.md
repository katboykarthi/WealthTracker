# UI-TEST-REPORT.md

> Mode: `FIX` — 12-Rule Editorial Entry Landing, Condensed Roboto Flex (`wdth`), 60-30-10 `Teal & Mustard` Preset & Cinemagraph
> Target: `WealthTracker` (`feat/editorial-landing-teal` stacked on `feat/dashboard-editorial-hierarchy` @ `f116f5d`)
> Date: `2027-01-02`
> Test data: `Synthetic only — no production accounts, credentials, .env files, or real user data`
> Rule: Update this file on every UI change using the `universal-ui-qa` skill (`AUDIT` / `FIX` / `REGRESSION` / `FULL`). Keep raw screenshots outside git.

## 1. Executive summary

- Overall verdict: **`PASS WITH FINDINGS`**
- Open counts: **`0 Critical`, `0 High`, `0 Medium`, `1 Low`** (`UI-009` default decimal precision preserved per `src/utils/finance.test.js:25`).
- Verified 12-rule upgrades:
  - **Rules 1–3 (Hierarchy, 8pt grid, whitespace):** Full-bleed `Track your net worth` hero (`76px` desktop, `75%` stretch), short subtitle (`"Own the whole picture."`), strictly **1 primary mustard CTA** (`Continue with Google` on landing, `Get started` on onboarding with `Sign out` moved to sticky header), zero badges/clutter paragraphs, all spacing in multiples of `8`.
  - **Rule 4 (Type pairing):** Bundled `roboto-flex-latin-wdth-normal.woff2` (`+24 kB`, zero new npm packages) powering condensed bold display headings (`font-stretch: 75%`) paired with normal-width sans body (`100%`).
  - **Rule 5 (60-30-10 color rule):** `60%` deep dark teal (`#0b2429`), `30%` warm cream (`#f5efe2`), `10%` mustard (`rgb(217, 164, 38)` / `#07181c` ink) strictly on primary CTA, plus opt-in workspace **`Teal & Mustard`** (`teal-brass`) backdrop preset preserving semantic green/red gain/loss. Balanced **`2 × 3` grid** in Appearance (`6` modes).
  - **Rules 6–8 (Full-bleed hero, scrim, 3-plane depth):** Edge-to-edge hero, dark-teal directional scrim gradient, `WEALTHTRACKER` `aria-hidden` wordmark behind sculpted Vault SVG, and floating frosted foreground chip (`Local-first · Multi-currency`).
  - **Rules 9–11 (Bento, soft elevation, sticky glass):** Asymmetric `2fr+1fr / 1fr+2fr` cream/teal bento grid with **`0px` borders** and diffused `--wt-shadow-soft`/`--wt-shadow-float` shadows (plus `forced-colors: active` border fallback); sticky glass header (`position: sticky`, `blur(20px) saturate(1.45)`, cream icon contrast in Light mode).
  - **Rule 12 (Cinemagraph loop):** Pure-CSS rising shimmer strokes inside Vault SVG — only moving layer on the page; verified **`display: inline`** normally and **`display: none`** under `prefers-reduced-motion: reduce`.
- **Two real visual bugs caught during pixel inspection & fixed:**
  1. **Mid-word `WealthTracker` break on onboarding (`1440px`):** `overflow-wrap: anywhere` + `88px` wrapped `"r"` onto line 3 → changed to `overflow-wrap: break-word` + `clamp(2.35rem, 6.4vw, 4.75rem)` (`76px`), giving **2 crisp lines** (`"Welcome to"` / `"WealthTracker"`).
  2. **Right-edge clip on `WEALTHTRACKER` backdrop word (`1440px`):** `inset-inline: -8%` clipped `"ER"` → changed to `inset-inline: 0; font-size: clamp(2.1rem, 5.2vw, 4.25rem);` keeping the **entire word** visible behind the vault.

## 2. Pages & viewports tested

| Route / View | 320 | 390 | 768 | 1440 | Landscape (`844×390`) | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| `Entry` signed-out landing | PASS (`axe: 0`) | PASS (`axe: 0`) | PASS (`--navigation`) | PASS (`axe: 0`, full-page) | PASS (`axe: 0`) | `h1: 76px / 75%`, mustard CTA, `0px` tile borders, full backdrop word |
| `Entry` onboarding (`cloudHydrated`) | UNVERIFIED | UNVERIFIED | UNVERIFIED | PASS (`axe: 0`) | UNVERIFIED | 2-line `Welcome to WealthTracker`, `Sign out` in sticky header, 2+1 mini-bento |
| `Dashboard` (`Teal & Mustard` preset) | UNVERIFIED | UNVERIFIED | UNVERIFIED | PASS (`axe: 0`) | UNVERIFIED | `60%` teal / `30%` cream / `10%` mustard ring & active nav; semantic green/red preserved |
| `Appearance` popover (`6` modes) | UNVERIFIED | PASS (visual) | UNVERIFIED | UNVERIFIED | UNVERIFIED | Symmetric `2 × 3` grid |
| Workspace navigation regression | PASS (`320 amoled`) | PASS (`390 light`) | PASS (`768 light`) | PASS (`1440 dark`) | UNVERIFIED | `Navigation scans: 10` incl. `Continue with Google` |

## 3. Tools used

- `npm run audit:ui` (`qa/ui-audit.cjs`)
- `npm run lint` (`eslint src`)
- Jest (`Asia/Kolkata` and `America/Los_Angeles`)
- Vite production build (`BUILD_PATH=/tmp/wealthtracker-build npm run build -- --manifest`)
- `qa/dashboard-size.cjs`, `qa/pwa.cjs`
- Playwright + `@axe-core/playwright` (`--navigation` and `verify-entry-teal.cjs`)
- Direct pixel inspection of `7` Chromium PNG screenshots stored outside git

## 4. Test results summary

| Pillar | Status | Evidence / Notes |
| --- | --- | --- |
| Typography, hierarchy & 8pt grid | **PASS** | `76px` / `75%` condensed hero, clean body pairing, zero mid-word break, unclipped backdrop word, `8px` multiples. |
| 60-30-10 & `Teal & Mustard` | **PASS** | Dark teal ground, cream tiles/ink, mustard `rgb(217, 164, 38)` strictly on primary CTA/active ring; `2 × 3` Appearance grid. |
| Sticky glass, depth & soft elevation | **PASS** | `sticky` header with `blur(20px) saturate(1.45)`; `0px` hard tile borders; 3-plane Vault depth stack. |
| Cinemagraph & reduced motion | **PASS** | Rising strokes `inline` normally → `none` under `prefers-reduced-motion: reduce`. |
| Accessibility (WCAG 2.2 AA) | **PASS** | `0` axe violations (`wcag2a/aa/21aa/22aa`) across every tested Entry & Dashboard state; cream icon color on dark teal header in Light mode. |
| Performance (Lab vs RUM) | **LAB MEASURED / RUM UNVERIFIED** | `main` `362.69 kB` (gzip `116.96 kB`, `<= 500 kB`), entry `555,596` B (`+2.48 kB` vs `f116f5d`). **RUM: `UNVERIFIED`.** |
| PWA | **PASS** | `90` shell assets, `11` deferred pages, `2` charts, `21` cached styles verified offline. |
| Visual regression | **UNVERIFIED (no baseline)** | Fresh screenshots inspected outside git; no approved baseline directory supplied. |

## 5. Issues by severity

### Fixed & verified in this pass
- **Onboarding mid-word wrap (`Welcome to WealthTracke / r`, Medium visual):** Fixed via `overflow-wrap: break-word` and `clamp(2.35rem, 6.4vw, 4.75rem)` in [entry.css](src/features/auth/entry.css).
- **Backdrop word right-edge clip (`WEALTHTRACK`, Low visual):** Fixed via `inset-inline: 0; font-size: clamp(2.1rem, 5.2vw, 4.25rem);` in [entry.css](src/features/auth/entry.css).
- **Light-mode sticky header icon contrast (preventive fix):** `.wt-entry-header .wt-icon-button` pinned to cream `#f5efe2` on dark teal header.

### Open (Low)
- **`UI-009` — Default decimal precision (`.5` vs `.50`):** [formatting.js](src/utils/formatting.js) defaults `minimumFractionDigits = 0` per `src/utils/finance.test.js:25`.

## 6. Screenshot evidence

*(Raw PNGs intentionally kept outside git; inspected pixel-by-pixel from `teal-entry-verify/`: `Entry-1440-landing.png`, `Entry-390-landing.png`, `Entry-320-landing.png`, `Entry-844x390-landscape.png`, `Entry-1440-onboarding.png`, `Dashboard-1440-teal-brass.png`, `Appearance-390-teal-brass.png`; and from `polish-verify/`: `Cashflow-1440-dark.png`, `Cashflow-390-dark.png`, `Insights-390-dark.png`, `Allocation-1440-dark.png`.)*

## 7. Regression test results

| Command | Exit | Result |
| --- | --- | --- |
| `npm run audit:ui` | `0` | All `7` static UI checks `PASS` |
| `npm run lint` | `0` | `0` errors, `0` warnings |
| `TZ=Asia/Kolkata npm test -- --silent` | `0` | `119/119` suites, `1,184/1,184` tests |
| `TZ=America/Los_Angeles npm test -- --silent` | `0` | `119/119` suites, `1,184/1,184` tests |
| `rm -rf /tmp/wealthtracker-build && BUILD_PATH=/tmp/wealthtracker-build npm run build -- --manifest` | `0` | Built in `14.81s`; `main` `362.69 kB` (gzip `116.95 kB`), `Dashboard` `23.16 kB` |
| `node qa/dashboard-size.cjs /tmp/wealthtracker-build` | `0` | `Entry bytes 555596 Additional Dashboard bytes { base: 75336, pie: 458259, trend: 543745, both: 566515 }` |
| `node qa/pwa.cjs /tmp/wealthtracker-build` | `0` | `90` shell assets, `11` deferred pages, `2` charts, `21` cached styles |
| `verify-entry-teal.cjs` (Chromium + `@axe-core/playwright`) | `0` | `0` axe violations, `0` overflows, `h1: 76px / 75%`, mustard CTA, sticky `blur(20px)`, `0px` tile border, cinemagraph `inline`→`none` |
| `verify-polish.cjs` (Chromium + `@axe-core/playwright`) | `0` | `0` axe violations; **Cash flow** `kpiCards: 0` / `summaryRows: 3` / `panelTitleStretch: 84%`; **Insights** `heroBorder: 0px` / `blur(16px) saturate(1.4)` / `chartTitleStretch: 84%`; **Allocation** `border: 0px` |
| `npm --prefix qa run check -- --navigation` | `0` | `Navigation scans: 10` *(prior to Cash flow / soft-elevation CSS polish)* |

## 8. Untested areas & limitations

- **Not re-run on this branch:** `--workspace`, `--finance`, `--sync`, `--selection`, `--controls`, `--imports` (`--workspace`/`--finance` passed on `f116f5d`; all 7 passed on merged PR #10 `a1ebe2d`).
- **Non-Chromium engines & physical mobile devices:** Firefox, WebKit/Safari iOS variable `font-stretch: 75%`, safe areas, `-webkit-backdrop-filter`, software keyboard (`UNVERIFIED`).
- **Post-redesign Lighthouse & RUM:** `UNVERIFIED` (prior PR #9 baseline: Mobile `99/100/100/100`, Desktop `100/100/100/100`).
- **Live integrations & auth, visual regression baselines:** `UNVERIFIED`.
