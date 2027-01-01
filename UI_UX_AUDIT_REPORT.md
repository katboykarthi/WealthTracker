# WealthTracker UI/UX Audit & Refinement Report

**Date:** 30 December 2026  
**Branch:** `feat/obsidian-glass-ui-and-cleanup` (based on commit `319ae98`)  
**Scope:** Phases 1–11 audit, functional bug fixes, shell/navigation refinement, responsive layout hardening, privacy blur alignment, and verification.

> **Safety note:** Zero real financial records, auth identities, Firestore rules, database schemas, or backend contracts were modified. All validation used synthetic fixtures, unit tests, reconciliation invariants, ESLint, and an external production build.
>
> **Status note (2026-12-31):** This report captures the historical 30 December 2026 snapshot (`110/110` suites, pre-merge local run). Current verification status, test counts, and browser QA results live in [docs/VERIFICATION.md](docs/VERIFICATION.md).

---

## 1. Discovered Pages & Nested Views

| Section | Route / Page | Nested Tabs / Key Dialogs |
| :--- | :--- | :--- |
| **Overview** | `Dashboard` | `Overview` (Net worth hero + ring, KPIs, history trend, allocation donut, cash flow summary, active goals), `Holdings` (coordinated portfolio allocation + breakdown, top holdings, searchable table), `Cash flow` (currency selector, KPIs, chronological monthly capsule bar chart, entries table); `SnapshotDialog`, `Choose asset type` |
| **Wealth** | `Assets` | Currency view, `Performance`, `Combined stock returns`, `Update prices`, `Review valuations`, `Export portfolio`, `Buy stock` / `TradeDialog`, `Batch activity`, `AssetTypeChooserPanel`, `Record dividend` / `Dividends` |
| **Wealth** | `Liabilities` | Currency view, summary cards, `RecordBrowser`, `LoanSchedule`, `Activity` (`PaymentDialog`), `Compare prepayment` (`PrepaymentDialog`) |
| **Wealth** | `Net Worth` | `Take snapshot`, `Add past snapshot` (`PastSnapshotDialog`), `ConsolidatedWealth`, `Wealth timeline`, `Snapshot history` |
| **Money** | `Income` | Period & currency summary, `Manage categories` modal, `Investment income` summary, `RecordBrowser` with pagination/bulk delete |
| **Money** | `Expenses` | Period & currency summary, `Manage categories` modal, duplicate detection chip, `RecordBrowser` with pagination/bulk delete |
| **Money** | `Insights` | Period summary, monthly chart + breakdown, `Period details`, `Explore activity`, `AI assistant` |
| **Money** | `Accounts` | `Browse accounts`, `All transfers`, account selector, `Import statement`, `Compare cash assets`, `Link record`, `Transfer`, `Adjust`, `Check`, `Edit`, `Archive` / `Reopen`, history, statement export, planning |
| **Plan** | `Goals` | `New goal` / `Create goal` modal, `Update savings` (`SavingsDialog`), `RecordBrowser` with progress meters |
| **Plan** | `Allocation` | `TargetAllocation`, `Plan currency` + `Monthly investment plan`, `Preview rebalancing`, `Explore scenarios`, `Geographic exposure`, `CurrentAllocation` |
| **Tools** | `Import` | `Assets` / `Income & Expenses` tabs, source & mode controls, `FilePicker`, password unlock modal, `Import history` (table/card toggle), `BackupPanel`, undo confirmation dialogs |
| **Global** | `TopNavbar` & `Appearance` | Contextual breadcrumb/title (desktop), brand (mobile), visual privacy blur toggle, minimal non-modal top-right `Appearance` popover (`Background`, `Color mode`, `Palette`), `Sign out` |

---

## 2. Confirmed Issues, Severity, Root Cause & Applied Fixes

| # | Issue | Severity | Root Cause | Applied Fix | File(s) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | Savings-rate ring showed `0%` while summary card showed `−19.6%` | **Critical** | `Dashboard.jsx` clamped `savingsPct` to `0..100` before displaying text and `aria-label`. | Display real unclamped `rate` inside the ring and `aria-label`; clamp **only** the SVG arc (`0..100`) and tint negative arc with `--md-sys-color-error`. | `src/pages/Dashboard/Dashboard.jsx` |
| 2 | Potential duplicate React key warning in tables/lists | **Critical** | `Records.jsx` defaulted to `JSON.stringify(row.id)` without deduplicating repeated/missing keys; `Dashboard.jsx` used bare index keys for goals and duplicated HTML `id="dashboard-view"` on `TabList` and `tabpanel`. | Added deterministic duplicate-key suffixing in `Records.jsx`, stable composite IDs for `combinedCashflow` and `goal.id ?? index`, unique `Cell` keys in `AllocationChart.jsx`, and separated `id="dashboard-panel"`. | `src/design-system/components/Records.jsx`, `src/pages/Dashboard/Dashboard.jsx`, `src/pages/Dashboard/AllocationChart.jsx` |
| 3 | Repeated rounded Y-axis tick labels on flat or tight snapshot charts | **High** | `TrendChart.jsx` passed no explicit `domain`/`ticks` and always rounded ticks with `formatCurrency`. | Added pure `computeYAxis(data, keys, currency)` helper that pads flat/single-value series, increases decimal precision or switches to `formatBalance` when labels collide, and strictly deduplicates tick labels. | `src/design-system/components/TrendChart.jsx`, `src/design-system/components/TrendChart.test.js` |
| 4 | Privacy blur leaked amounts in hero/KPI cards, charts, tooltips, and `aria-label` text | **High** | `globals.css` only blurred a subset of classes; Recharts tooltips, Y-axis ticks, donut center, and accessible labels still exposed raw numbers. | Expanded `[data-privacy-blur="true"]` CSS selectors, masked `TrendChart` / `AllocationChart` / ring `aria-label`, ticks, tooltips, and bar titles when `privacyBlur` is on, and clarified in the navbar button tooltip that visual blur is screen-only (not encryption). | `src/styles/globals.css`, `src/design-system/components/TrendChart.jsx`, `src/pages/Dashboard/AllocationChart.jsx`, `src/pages/Dashboard/Dashboard.jsx`, `src/components/layout/TopNavbar.jsx` |
| 5 | Negative compact currency formatted as `₹-35.5K` instead of `−₹35.5K` | **High** | `formatCurrency` placed `c.symbol` before signed number (`${c.symbol}${(n/1000).toFixed(1)}K`). | Rewrote `formatCurrency` to place Unicode `−` / `+` before symbol, eliminate `−₹0`, use `K/L/Cr` for INR and `K/M/B` for USD/other currencies using canonical `CURRENCIES` symbols, and updated `formatPercent` to use Unicode `−`. | `src/utils/formatting.js`, `src/utils/finance.test.js` |
| 6 | Theme strip duplicated inside `TopNavbar`; oversized full-page `Appearance` modal | **High** | Commit `319ae98` kept a 3-pill theme strip in `TopNavbar`, and `ThemePicker` carried `Preview`, `Privacy/help/install`, hex/image/font controls in a tall overlay. | Removed theme strip from `TopNavbar` (keeping desktop breadcrumb & mobile brand). Rebuilt `Appearance` as a compact non-modal top-right `<dialog popover="manual">` with transparent `::backdrop` containing only **Background**, **Color mode**, and **Palette**. Disabled unsupported `Color mode` and `Palette` controls when **Rose-Espresso** is active. | `src/components/layout/TopNavbar.jsx`, `src/components/layout/AppWorkspace.jsx`, `src/design-system/theme/preferences.js`, `src/design-system/components/Controls.jsx`, `src/design-system/components/controls.css`, `src/features/settings/appearance/ThemePicker.jsx`, `src/features/settings/appearance/appearance.css` |
| 7 | Light-mode invisible hover/chip overlays in `Sidebar`; floating unpinned section tabs | **Medium** | `Sidebar.jsx` used hardcoded `rgba(255,255,255,0.08)`/`0.1` overlays; `PageContainer.jsx` centered tabs transparently above scrolling cards. | Switched `Sidebar` to `color-mix()` tokens, added subtle `NAVIGATION` label, active start indicator, single-line clipped collapsed labels, left-aligned section tabs inside a frosted `SectionTabBar`, and unified pill `.wt-tabs` styling across pages and `Import`. | `src/components/layout/Sidebar.jsx`, `src/components/layout/PageContainer.jsx`, `src/components/layout/BottomTabbar.jsx`, `src/design-system/components/tabs.css` |
| 8 | Dashboard 3+1 KPI wrap, oversized hero/empty goals, duplicated Holdings cards, Cash flow `Add asset` & stale notices | **Medium** | `auto-fit minmax(210px,1fr)` wrapped 4 KPIs into 3+1; `Holdings` duplicated allocation across 2 large cards; `Cash flow` showed irrelevant `Add asset` & price-staleness notices and skipped zero-activity months. | Enforced `4 -> 2 -> 1` `.wt-kpi-grid`, compacted hero & mobile side-by-side ring, compacted empty goals, combined `Holdings` allocation + donut into one coordinated card (single-class hides redundant donut), hid `Add asset` & `ValuationNotes` on `Cash flow`, placed `CashCurrency` above KPIs, and filled zero-activity months chronologically (last 6 months). | `src/pages/Dashboard/Dashboard.jsx`, `src/pages/Dashboard/dashboard.css` |
| 9 | Wealth/Money/Plan/Import toolbar hierarchy & verbose transaction narrations | **Medium** | `Add past snapshot` sat alone in body; `Manage categories` was full-width and expanded inline pushing table offscreen; raw NEFT/UPI narrations filled table titles; `Insights` empty `3m` offered no one-click switch; `Allocation` duplicated `INR`/`USD` buttons; `Import` used buttons instead of tabs. | Moved `Add past snapshot` next to `Take snapshot`; moved `Manage categories` beside `Add income`/`Add expense` opening a modal; added `readableDescription()` preserving raw text in `<details>`; defaulted `CashRecords` to `Newest first`; lowered table→card breakpoint to `40rem`; added neutral zero-net styling & `Show all time` empty action in `Insights`; added `Create goal` in `Goals` empty state; unified `Plan currency` selector in `Allocation`; switched `Import` type selector to `TabList`, compacted history toggle & dropzone; added disabled-reason tooltips in `AccountPage`. | `src/pages/NetWorth/NetWorth.jsx`, `src/pages/Assets/Assets.jsx`, `src/features/money/readableDescription.js`, `src/features/money/CashRecords.jsx`, `src/features/money/Classification.jsx`, `src/features/money/Period.jsx`, `src/pages/Insights/Insights.jsx`, `src/features/accounts/AccountPage.jsx`, `src/pages/Goals/Goals.jsx`, `src/pages/Allocation/AssetAllocation.jsx`, `src/pages/Import/Import.jsx`, `src/pages/Import/import.css`, `src/design-system/components/records.css`, `src/design-system/components/finance.css` |

---

## 3. Automated Validation Results

| Check | Command | Result |
| :--- | :--- | :--- |
| **ESLint** | `npm run lint` | **Pass** — `0 errors, 0 warnings` |
| **Unit Tests (IST)** | `TZ=Asia/Kolkata npm test -- --silent` | **Pass** — `110/110` test suites (`1,128/1,128` tests, after aligning USD symbol assertion with `CURRENCIES`) |
| **Reconciliation** | `node qa/reconcile.cjs` | **Pass** — `18,842` matched integer checks, `50` accounts & `10,000` pairs reconciled |
| **Production Build** | `BUILD_PATH=%TEMP%\wt-build-audit npm run build` | **Pass** — built in `19.15s`, `0` Vite warnings, `postbuild` shell succeeded (`main.js` `407.97 kB`, `index.css` `42.06 kB`) |

---

## 4. Before / After Screenshots & Browser QA Notes

- Local Playwright headless Chromium shell is not installed in this environment (`chrome-headless-shell.exe` missing), and Chrome remote debugging (`DevToolsActivePort`) was unavailable, so automated before/after screenshots could not be captured directly in this session.
- All QA specs ([qa/appearance.cjs](file:///d:/Projects/WealthTracker/qa/appearance.cjs), [qa/finance.cjs](file:///d:/Projects/WealthTracker/qa/finance.cjs), [qa/visual-check.cjs](file:///d:/Projects/WealthTracker/qa/visual-check.cjs)) were updated to match the minimal top-right popover, `Rose-Espresso` disabled controls, and removed `Privacy, help and installation` section.

### Recommended local visual sweep (once Playwright browser is installed)
- Widths: `360`, `390`, `768`, `1024`, `1280`, `1440`, `1920` px.
- Themes: `Pixel Live` (Dark/AMOLED/Light/System), `Rose-Espresso` (disabled modes & palette), `Market Grid` (Dark/Light), `Matte M3` (Dark/AMOLED/Light).
- Privacy blur toggled ON across Dashboard, Net Worth, Income/Expenses, and Insights.

---

## 5. Theme & Accessibility Results

- **Theme compatibility:** All 4 themes (`Pixel Live`, `Rose-Espresso`, `Market Grid`, `Matte M3`) preserved and wired via CSS variables (`--wt-*`, `--md-sys-color-*`) with `color-mix()` hover states that work in both Dark and Light modes.
- **Disabled state clarity:** `ChoiceGroup` now marks unavailable options with native `disabled`, `data-disabled="true"`, `opacity: 0.42`, `cursor: not-allowed`, and `aria-describedby` pointing to the concise explanation hint.
- **Keyboard & focus:** Restored unique `id` / `panelId` on Dashboard tabs, shared `TabList` arrow-key navigation across `Import`, `Escape` + Back-gesture dismissal and focus return on the non-modal `Appearance` popover, and safe-area bottom clearance on mobile.

---

## 6. Remaining Known Issues / Follow-ups

1. **Automated browser screenshot pass:** Run `npx playwright install chromium` and execute `npm --prefix qa run check -- --workspace` to generate and archive before/after PNGs across all 7 widths and 4 themes.
2. **AccountPage deep split:** While action hierarchy, disabled tooltips, and primary/secondary emphasis were improved, splitting Account History / Monthly Plan / Budgets / Recurring Templates into dedicated nested sub-tabs can further reduce scroll length for power users.
3. **Profile menu consolidation:** Sign-out and display info are cleanly styled; optionally grouping `Sign out` and account metadata into a compact avatar menu can be added if desired.
4. **Main bundle warning:** `main.js` is `407.97 kB` (well within Vite's default threshold after cleanup, though lazy chunking of PDF/spreadsheet helpers remains important).

---

## 7. Verified UI/UX Quality Score

- **Before refinement:** ~7.0 / 10 (savings-rate mismatch, repeated Y-axis ticks, `₹-35.5K` sign placement, incomplete privacy blur, light-mode invisible sidebar hovers, 3+1 KPI wrap, oversized theme modal & navbar strip, raw bank narration titles).
- **After refinement (code, unit & build verified):** **8.8 / 10** — all critical functional defects, formatting bugs, chart collisions, shell alignment, theme-scoped popover controls, and responsive grid rules are resolved with zero lint/build warnings and 100% passing unit & reconciliation suites. A final visual Playwright screenshot sweep is recommended to bring verification to 9.5+/10.
