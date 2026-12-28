# Antigravity UI progress

For [personal use](MASTER_PLAN.md#personal-use-takes-priority), focus on the affected screen and a narrow layout. Use the [verification guide](VERIFICATION.md#personal-use-checks) for follow-up work.

Read [the assignment](AGENT_COORDINATION.md) and [UI contracts](UI_CONTRACTS.md).

- [x] Audit shared controls and Assets with synthetic records (read-only code audit; browser screenshots skipped per component-tests-only scope).
- [x] Document the first reproducible issue and test the fix.
- [x] Independently review keyboard, motion, narrow and desktop layouts across all three themes (completed via Playwright Chrome QA at 320–1920px, Light/Dark/AMOLED, RTL, 2x/4x zoom and screenshot inspection).

For each slice record branch, implementation commit, changed files, reproduction steps, local screenshot paths, checks, outstanding issues and contract requests. Keep user data out of evidence.

## Slice 1 · Read-only audit and `TabList` keyboard focus fix

- **Branch**: `dev/antigravity-ui` (base `a303327`, implementation commit `98956c3` — local commit only, not pushed).
- **Changed files**:
  - `src/design-system/components/Tabs.jsx`
  - `src/design-system/components/Tabs.test.js`
  - `docs/UI_PROGRESS.md`
- **Local screenshots**: None generated in this run (user requested component tests only; no browser/QA suite run).

### Confirmed defect fixed

- **Defect (`src/design-system/components/Tabs.jsx`)**:
  1. When `active` does not match any item in `tabs`, `tabIndex` is `-1` on every tab button (zero keyboard Tab stops), and pressing `ArrowLeft` computes `(-1 - 1 + n) % n = n - 2`, skipping the last tab.
  2. When `tabs` is empty (`tabs.length === 0`), pressing `ArrowLeft`, `ArrowRight`, `Home`, or `End` computes `NaN`, calls `event.preventDefault()`, and throws `TypeError` at `currentTarget.children[target].focus()`.
- **Reproduction (before fix)**:
  1. Render `<TabList id="sample" label="Sample views" tabs={[a, b, c]} active="missing" onSelect={fn} />` -> all three buttons render `tabindex="-1"`; dispatching `ArrowLeft` focuses index `1` (`b`) instead of wrapping to index `2` (`c`).
  2. Render `<TabList id="sample" label="Sample views" tabs={[]} active="overview" onSelect={fn} />` and dispatch `ArrowRight` / `ArrowLeft` / `Home` / `End` -> throws `TypeError`.
- **Fix**: Derive `selectedIndex = tabs.findIndex(tab => tab.id === active)` and `focusIndex = selectedIndex >= 0 ? selectedIndex : 0`. Return early in `move` when `!tabs.length`. Keep `aria-selected={index === selectedIndex}` so unmatched state never falsely marks a tab selected, while keeping `tabIndex={index === focusIndex ? 0 : -1}` and using `focusIndex` for arrow navigation. Existing props, IDs (`${id}-${tab.id}`), `aria-controls`, callbacks, and `tabs.css` hooks are unchanged.
- **Regression tests (`src/design-system/components/Tabs.test.js`)**: Covers unmatched `active` single tab stop + wrapping, empty `tabs` key handling without `preventDefault`/callback/throw, roving tabindex + wrap + `Home`/`End` + click selection, and RTL arrow reversal.

### Additional read-only audit findings (unfixed, for subsequent slices)

#### `src/design-system/`
1. ~~`src/design-system/components/records.css` & `Records.jsx` (responsive card layout)~~ — resolved in Slice 3 (`1b51022`).
2. ~~`src/design-system/components/Controls.jsx` (`Progress` non-finite value guard)~~ — resolved in Slice 2 (`b70d355`).
3. ~~`src/design-system/components/controls.css` (`Switch` forced-colors fallback & logical thumb size)~~ — resolved in Slice 2 (`b70d355`; CSS `translateX` / `:dir(rtl)` retained as web has no logical `translateInline()`; browser forced-colors check pending).
4. ~~`src/design-system/components/choice-menu.css` & `ChoiceMenu.jsx`~~ — resolved in Slice 4 (remaining minor notes: test dynamic all-disabled/empty open menu, and guard modifier keys on `ArrowUp`/`ArrowDown`/`Home`/`End` in `move()`).
5. ~~`src/design-system/components/modal.css`~~ — resolved in Slice 5 (`@media (forced-colors: active)` border added; browser check pending).
6. ~~`src/design-system/components/tabs.css`~~ — resolved in Slice 5 (`min-block-size: var(--target)`; verify 4px height bump spacing on `PageContainer` and `Dashboard` in browser QA).
7. ~~`src/design-system/components/Tabs.jsx` (modifier-key guard & test coverage)~~ — resolved in Slice 5 (controlled `focusIndex` assumption remains as documented; minor only when `onSelect` is ignored/delayed).
8. ~~`src/design-system/components/Finance.jsx` (`Meter` non-finite text guard)~~ — resolved in Slice 5 (minor notes: `Meter` shows `"—"` while `Progress` reports `aria-valuenow="0"`, whitespace-padded strings render untrimmed, and string parsing helper is duplicated between `Meter` and `Progress`).

#### Assets screen (`src/pages/Assets/` and forms — read-only, Codex-owned mixed components)
1. **`src/pages/Assets/Assets.jsx`**:
   - Column `Current value` uses `formatBalance(a.value, a.currency || currency)` (line 93), whereas delete confirmation `describe` uses `formatBalance(a.value, currency)` (line 139).
   - Non-primary currency notice (`{currency} holdings are excluded from {primary} snapshots.`) is a plain `<span className="wt-caption">` without `role="status"` when switching currency view.
   - All rendered icons use Material Symbols Rounded (`Icon`); `ASSET_TYPES` in `src/constants/index.js` retains unused legacy emoji strings.
   - Uses both `onEdit` and `onDelete` on `RecordBrowser`, so it hits the valid 3-column mobile card grid branch today.
   - Row action buttons (`Instalments`, `Trades`) use `aria-label` values starting with their visible labels (good for WCAG 2.5.3 Label in Name).
2. **`src/components/forms/AssetForms.jsx` & `src/features/wealth/InvestmentForm.jsx`**:
   - `StocksForm` and `MutualFundForm` `.wt-suggestions` lists render plain `<Button>` items without combobox/listbox ARIA roles, `aria-expanded`, arrow-key navigation, or Escape dismissal.
   - `CryptoForm` popular coins use `role="group"`, `aria-label`, and `aria-pressed`; `MutualFundForm` search/NAV and `PriceLookup` expose `role="status"`.
   - `PlanDialog` and `InstalmentsDialog` usage in `Assets.jsx` matches `UI_CONTRACTS.md` (no changes made to `MonthlyPlanDialog.jsx` or `monthlyPlans.js`).
3. **Caller ARIA note (from independent review)**: If `activeTab` (`Dashboard.jsx:143`) or `activeNav` (`PageContainer.jsx:56`) ever mismatches `tabs`, the tabpanel `aria-labelledby` points to a nonexistent ID.

### Checks run

- `npm run lint` (`eslint src`): passed (exit 0).
- `npm test -- --watchAll=false src/design-system`: passed — 3 suites, 56 tests (including 4 new tests in `Tabs.test.js`).
- `npm run build` with external `BUILD_PATH` (`.../scratch/wt-build`): passed (Vite build + `postbuild` shell worker; existing chunk-size warning for `main` > 500 kB).
- Independent read-only review (separate `research` subagent; dedicated Hydrogen model was not requested by user prompt): **APPROVE** with non-blocking notes recorded above.
- Browser/QA/Firestore suites: **not run** (component tests only per request). Live verification across narrow/desktop widths, light/dark/AMOLED themes, forced colors, and screenshots remains open.

### Contract / handoff requests

- None blocking this slice. Consider assigning `src/components/forms/AssetForms.jsx` suggestion combobox accessibility and `Assets.jsx` currency notice/description alignment to Codex or transferring ownership here before edits.

## Slice 2 · `Progress` non-finite guard and `Switch` forced-colors fallback

- **Branch**: `dev/antigravity-ui` (local commit only — not pushed).
- **Changed files**:
  - `src/design-system/components/Controls.jsx`
  - `src/design-system/components/controls.css`
  - `src/design-system/components/Controls.test.js`
- **Local screenshots**: None generated (component tests only).
- **Fixes**:
  - `Progress`: parses non-empty numeric strings via `Number(value)` and guards non-finite / invalid inputs (`NaN`, `±Infinity`, `null`, `undefined`, booleans, blank or non-numeric strings) with `0`, keeping `aria-valuenow` and `inlineSize` in sync and valid.
  - `Switch`: switched `.wt-track > span` dimensions from physical `width`/`height` to logical `inline-size`/`block-size`, and added `@media (forced-colors: active)` fallback matching `checkbox.css` (revealing the native checkbox and hiding `.wt-track`).
- **Regression tests**: `Controls.test.js` verifies the full `Progress` normalization matrix (17 cases), `Switch` ARIA labeling/toggle/disabled state, and `TextField` `aria-invalid`/`aria-describedby`/`role="alert"`.
- **Independent review**: **APPROVE** (separate `research` subagent); non-blocking `Meter` text note recorded above. Live forced-colors browser check remains open.

## Slice 3 · `Records` single-action responsive card grid

- **Branch**: `dev/antigravity-ui` (local commit only — not pushed).
- **Changed files**:
  - `src/design-system/components/Records.jsx`
  - `src/design-system/components/records.css`
  - `src/design-system/components/Records.test.js`
  - `docs/UI_PROGRESS.md`
- **Local screenshots**: None generated (component tests only).
- **Fixes**:
  - Added `data-selectable={Boolean(onDelete)}` alongside `data-editable={Boolean(onEdit)}` on `table.wt-record-table`.
  - Replaced the single `[data-editable="true"]` mobile rule at `@container (max-width: 48rem)` with explicit `(selectable, editable)` grid templates and scoped `.wt-record-action:last-child` placement to `[data-editable="true"]` so `(true, false)` and `(false, true)` keep their heading and action on row 1 with no empty middle column.
  - Scoped `@container (max-width: 19rem)` heading wrap to `[data-selectable="true"][data-editable="true"]` so single-action rows stay compact on row 1.
- **Regression tests**: `Records.test.js` verifies all 4 `(selectable, editable)` data-attribute and action-cell contracts, indeterminate page selection + delete review confirmation, and 10-per-page pagination (`scrollIntoView` and `<dialog>` methods stubbed for jsdom).
- **Independent review**: **APPROVE** (separate `research` subagent). Live browser verification of computed grid layouts at narrow and desktop widths across light/dark/AMOLED themes remains open.

### Checks run (Slices 2–3)

- `npm run lint` (`eslint src`): passed (exit 0).
- `npm test -- --watchAll=false src/design-system`: passed — 5 suites, 81 tests (including 19 new tests in `Controls.test.js` and 6 new tests in `Records.test.js`).
- `npm run build` with external `BUILD_PATH` (`.../scratch/wt-build`): passed (Vite build + `postbuild` shell worker; existing chunk-size warning for `main` > 500 kB).
- Browser/QA/Firestore suites: **not run** (component tests only). Live visual checks across narrow/desktop widths, light/dark/AMOLED themes, and forced colors remain open.

## Slice 4 · `ChoiceMenu` keyboard `ArrowUp` fix and forced-colors border

- **Branch**: `dev/antigravity-ui` (local commit only — not pushed).
- **Changed files**:
  - `src/design-system/components/ChoiceMenu.jsx`
  - `src/design-system/components/choice-menu.css`
  - `src/design-system/components/ChoiceMenu.test.js`
- **Local screenshots**: None generated (component tests only).
- **Fixes**:
  - Guarded `if (!items.length) return;` in `move()` and fixed `ArrowUp` when `index < 0` (focus on the menu container itself) to target `items.length - 1` instead of `items.length - 2`.
  - Added `@media (forced-colors: active) { .wt-menu { border: 1px solid CanvasText; } }` so the popover boundary remains visible when shadows are stripped.
- **Regression tests**: `ChoiceMenu.test.js` (3 tests) covers native `<SelectField>` fallback, `ArrowUp` from the menu container, keyboard navigation skipping disabled options, typeahead, `Home`/`End`, `Escape` focus return, and option selection.
- **Independent review**: **APPROVE** (separate `research` subagent); non-blocking notes recorded above.

## Slice 5 · `Modal` forced-colors border, `Tabs` target/modifier polish and `Meter` guard

- **Branch**: `dev/antigravity-ui` (local commit only — not pushed).
- **Changed files**:
  - `src/design-system/components/modal.css`
  - `src/design-system/components/tabs.css`
  - `src/design-system/components/Tabs.jsx`
  - `src/design-system/components/Tabs.test.js`
  - `src/design-system/components/Finance.jsx`
  - `src/design-system/components/Finance.test.js`
  - `docs/UI_PROGRESS.md`
- **Local screenshots**: None generated (component tests only).
- **Fixes**:
  - `modal.css`: added `@media (forced-colors: active) { .wt-modal { border: 1px solid CanvasText; } }`.
  - `tabs.css`: aligned tab button `min-block-size` with `var(--target)` (`48px`).
  - `Tabs.jsx`: ignored `altKey`/`ctrlKey`/`metaKey` chords in `move()` to preserve browser/OS shortcuts.
  - `Finance.jsx`: `Meter` now checks finiteness before rendering `{percent}{suffix}` (falling back to `"—"` and `0` for `Progress`).
- **Regression tests**: Expanded `Tabs.test.js` (LTR last-to-first wrap, `id`/`aria-controls`, modifier/unrelated keys, `Home`/`End` on active element) and added `Finance.test.js` (10 `Meter` formatting/ARIA cases).
- **Independent review**: **APPROVE** (separate `research` subagent); non-blocking notes recorded above.

### Checks run (Slices 4–5)

- `npm run lint` (`eslint src`): passed (exit 0).
- `npm test -- --watchAll=false src/design-system`: passed — 7 suites, 95 tests (including 3 new tests in `ChoiceMenu.test.js`, 1 new test in `Tabs.test.js`, and 10 new tests in `Finance.test.js`).
- `npm run build` with external `BUILD_PATH` (`.../scratch/wt-build`): passed (Vite build + `postbuild` shell worker; existing chunk-size warning for `main` > 500 kB).
- Browser/QA/Firestore suites: **not run** (component tests only). Live verification across narrow/desktop widths, `PageContainer`/`Dashboard` tab height, light/dark/AMOLED themes, forced colors, and screenshots remains open.

## Slice 6 · Design-system test coverage, minor polish and shell audit

- **Branch**: `dev/antigravity-ui` (local commit only — not pushed).
- **Changed files**:
  - `src/design-system/components/ChoiceMenu.jsx` & `ChoiceMenu.test.js`
  - `src/design-system/components/Finance.jsx` & `Finance.test.js`
  - `src/design-system/components/Checkbox.test.js`
  - `src/design-system/components/Chips.test.js`
  - `src/design-system/components/Modal.test.js`
  - `src/design-system/components/FinancialRow.test.js`
  - `docs/UI_PROGRESS.md`
- **Local screenshots**: None generated (component tests only).
- **Fixes & tests**:
  - `ChoiceMenu.jsx`: moved `ctrlKey`/`metaKey`/`altKey` guard above arrow/`Home`/`End`/typeahead while keeping `Escape` handled; added modifier-chord and all-disabled open-menu assertions (pre-existing note: closed trigger `onKeyDown` still lacks a modifier guard).
  - `Finance.jsx`: trimmed string inputs in `Meter` so `" 25 "` displays `"25%"`.
  - Added component regression suites for `Checkbox`, `Chips`, `Modal` (with `try`/`finally` cleanup after review), and `FinancialRow`.
- **Independent review**: Separate `research` subagent flagged `Modal.test.js` portal cleanup on assertion failure and minor `ChoiceMenu.test.js` assertions; both addressed before committing.

### Application shell (`src/components/layout/`)

1. ~~`TopNavbar.jsx`~~ — resolved in Slice 7 (`textAlign: "start"`, `borderBlockEnd`, `blockSize`, `var(--target)` Sign out button).
2. ~~`Sidebar.jsx`~~ — resolved in Slice 7 (`var(--target)` Toggle with `flexShrink: 0`, logical `inlineSize`/`minBlockSize`).
3. ~~`BottomTabbar.jsx`~~ — resolved in Slice 7 (forced-colors `Highlight` outline on active `Indicator`, logical sizing).
4. ~~`AppShellStyles.jsx` & `AppWorkspace.jsx`~~ — resolved in Slice 7 (`insetBlockEnd`, `blockSize`, `minInlineSize`/`maxInlineSize`, error toast `role="alert"`).
5. ~~`PageContainer.jsx`~~ — resolved in Slice 7 (`paddingBlockEnd`, `minInlineSize`/`minBlockSize`, `ResizeObserver` guard, `aria-labelledby` guard; minor note: `role="tabpanel"` remains unlabeled if `activeNav` ever mismatches).

## Slice 7 · Application shell logical CSS, target sizing and a11y

- **Branch**: `dev/antigravity-ui` (local commit only — not pushed).
- **Changed files**:
  - `src/components/layout/TopNavbar.jsx`
  - `src/components/layout/Sidebar.jsx`
  - `src/components/layout/BottomTabbar.jsx`
  - `src/components/layout/AppShellStyles.jsx`
  - `src/components/layout/AppWorkspace.jsx`
  - `src/components/layout/PageContainer.jsx`
  - `src/components/layout/Layout.test.js`
  - `docs/UI_PROGRESS.md`
- **Local screenshots**: None generated (component tests only).
- **Tests**: `Layout.test.js` (4 tests) covers error/success toast ARIA roles, `PageContainer` `aria-labelledby` guard and missing `ResizeObserver`, `Sidebar` `aria-expanded` / `aria-current`, `BottomTabbar` visibility/active state, and `TopNavbar` accessible controls.
- **Independent review**: Separate `research` subagent verified Emotion/stylis compilation of `@media (forced-colors: active)` and flagged minor remaining logical properties, `Sidebar` `Toggle` `flexShrink`, and `Layout.test.js` cleanup; all addressed before committing.

### Checks run (Slice 7)

- `npm run lint` (`eslint src`): passed (exit 0).
- `npm test -- --watchAll=false src/design-system src/components/layout`: passed — 12 suites, 108 tests prior to polish patch; re-ran `Layout.test.js` after polish patch: 1 suite, 4 tests passed.
- `npm run build` with external `BUILD_PATH` (`...\scratch\wt-build`): passed (Vite + `postbuild`; existing chunk-size warning for `main` > 500 kB).

## Slice 8 · Dashboard and appearance audit, CSS fixes and `ThemePicker` tests

- **Branch**: `dev/antigravity-ui` (local commit only — not pushed).
- **Changed files**:
  - `src/features/settings/appearance/ThemePicker.jsx`
  - `src/features/settings/appearance/appearance.css`
  - `src/features/settings/appearance/ThemePicker.test.js`
  - `src/pages/Dashboard/dashboard.css`
  - `docs/UI_PROGRESS.md`
- **Local screenshots**: None generated (component tests only).
- **Fixes**:
  - `ThemePicker.jsx` & `appearance.css`: portaled `.wt-storage-alert` to `document.body` so its `z-index: 500` escapes `PageContainer`'s pinned sticky header (`z-index: 140`) and clears `Sidebar`/`BottomTabbar`; switched to `max-inline-size` and added `@media (forced-colors: active) { border: 1px solid CanvasText; }`.
  - `dashboard.css`: added `flex-wrap: wrap` with `flex: 0 1 auto` to `.wt-actions` (prevents narrow/zoom overflow across breakpoints) and switched `.wt-panel > .wt-button` to logical `inline-size: 100%`.
- **Tests**: Added `ThemePicker.test.js` (2 tests) covering `aria-expanded`, dialog open/cancel, invalid hex validation disabling `Apply` with `role="alert"`, and portaled blocked-storage alert + dismissal.
- **Independent review**: Separate `research` subagent caught the pinned-header stacking-context trap and `.wt-actions` `flex: none` wrapping caveat; both fixed before committing.

### Dashboard read-only audit (`src/pages/Dashboard/Dashboard.jsx`, Codex-owned mixed screen)

1. **Allocation `PieChart` (lines 173-179)**: Lacks `role="img"` / `aria-label` (or `aria-hidden="true"` since the adjacent legend lists all labels and values), unlike `TrendChart`.
2. **Tabpanel `aria-labelledby` (line 143)**: Assumes `activeTab` always matches an item in `TAB_ITEMS`; consider guarding as in `PageContainer.jsx`.
3. **Inline physical styles / font sizes (lines 34-35, 181-189, 212-233)**: `PanelTitle`/`PanelHint` use `margin`/`marginBottom` instead of `marginBlockEnd`; goal cards and allocation legend use inline physical margins and hardcoded `14`/`12`/`11` font sizes instead of `--type-label`/`--type-caption`.
4. **Goal percentage display (line 218)**: `pct.toFixed(0)%` assumes `goalProgress` always returns a finite number (defensive note).
5. **Verified good**: Reduced-motion guards on GSAP entrance and Recharts `Pie`; color-paired text labels for cash flow types and allocation slices.

### Appearance minor notes (unfixed)

- `appearance.css` color picker aligns to the label height via `margin-block-start: calc(1.4 * .875rem + var(--space-1))`; wrapping the label onto two lines at narrow widths or zoom shifts alignment slightly.

### Checks run (Slice 8)

- `npm run lint` (`eslint src`): passed (exit 0).
- `npm test -- --watchAll=false src/design-system src/components/layout src/features/settings/appearance`: passed — 14 suites, 112 tests prior to portal patch; re-ran `ThemePicker.test.js` after portal patch: 1 suite, 2 tests passed.
- `npm run build` with external `BUILD_PATH` (`...\scratch\wt-build`): passed (Vite + `postbuild`; existing chunk-size warning for `main` > 500 kB).

## Slice 9 · Closed-trigger modifier guard and remaining CSS sweep

- **Branch**: `dev/antigravity-ui` (local commit only — not pushed).
- **Changed files**:
  - `src/design-system/components/ChoiceMenu.jsx` & `ChoiceMenu.test.js`
  - `src/features/auth/entry.css`
  - `src/features/sync/sync.css`
  - `docs/UI_PROGRESS.md`
- **Local screenshots**: None generated (component tests only).
- **Fixes**:
  - `ChoiceMenu.jsx`: ignored `ctrlKey`/`metaKey`/`altKey` chords on the closed trigger's `onKeyDown` so `Alt+ArrowDown`/`Ctrl+ArrowUp` aren't hijacked; added regression test in `ChoiceMenu.test.js`.
  - `entry.css`: switched `.wt-wallet` and `.wt-loading` to logical `inline-size`/`block-size`/`max-block-size`, and added `@media (forced-colors: active)` border on `.wt-entry-error`/`.wt-loading` plus `forced-color-adjust: none; background: Highlight;` on `.wt-loading::before` (per review).
  - `sync.css`: added `min-block-size: var(--target)` (`48px`) on `.wt-sync-review summary` (matching `.wt-balance-check summary` in `statement.css`).
- **Remaining CSS sweep notes (read-only, clean)**:
  - `allocation.css`: already uses logical CSS and `var(--target)` on legend buttons; `.wt-mix-bar` uses background-only segments (`aria-hidden`, accompanied by text summary).
  - `src/pages/Import/import.css`, `src/features/imports/statement.css`, `src/features/accounts/account-preview.css`: already use logical properties and `var(--target)` on interactive summaries.
  - `TargetAllocation.jsx` & `CurrentAllocation.jsx` (read-only): `CurrentAllocation` properly wraps its decorative `PieChart` in `inert aria-hidden="true"`; `TargetAllocation` exposes `role="status"`, `aria-expanded`/`aria-controls`, `aria-invalid`/`aria-describedby`, and `role="alert"` on inline percentage errors.
  - `appearance.css`: color-picker label-wrap alignment note retained (defer layout tweak until live browser check).

### Checks run (Slice 9)

- `npm run lint` (`eslint src`): passed (exit 0).
- `npm test -- --watchAll=false src/design-system src/components/layout src/features/settings/appearance`: passed — 14 suites, 113 tests.
- `npm run build` with external `BUILD_PATH` (`...\scratch\wt-build`): passed after forced-colors CSS patch (Vite + `postbuild`; existing chunk-size warning for `main` > 500 kB).

## Slice 10 · `RecordBrowser` and `EntryGate` component tests

- **Branch**: `dev/antigravity-ui` (local commit only — not pushed).
- **Changed files**:
  - `src/design-system/components/RecordBrowser.test.js`
  - `src/features/auth/EntryGate.test.js`
  - `docs/UI_PROGRESS.md`
- **Local screenshots**: None generated (component tests only).
- **Tests**:
  - `RecordBrowser.test.js` (2 tests): covers Enter term retention, quick filter + category intersection, status count announcement, `"No matches"` empty state, chip removal focus return, `Clear filters` focus return + reset, and IME composition `Enter` handling.
  - `EntryGate.test.js` (1 test): verifies all 6 distinct auth/entry states (`authLoading`, `!isFirebaseConfigured`, sign-in busy/error, `cloudLoading`, failed read pausing onboarding, and hydrated onboarding callbacks).
- **Audit notes**:
  - `src/features/auth/EntryGate.jsx` & `EntryLayout.jsx`: clean; distinct status/alert roles, `aria-busy` on sign-in, decorative SVG marked `aria-hidden="true"`.
  - `src/components/shared/ui.jsx`: legacy compatibility wrapper still uses physical `maxWidth`/`width`/`marginBottom` (minor; leave untouched while compatibility callers migrate).

### Checks run (Slice 10)

- `npm run lint` (`eslint src`): passed (exit 0).
- `npm test -- --watchAll=false src/design-system src/components/layout src/features/settings/appearance src/features/auth`: passed — 16 suites, 116 tests.
- Build not re-run (test- and doc-only slice; production bundle unchanged since `4ac7849`).

## Slice 11 · Isolated `QuoteFreshness` and `ManualPriceOverride` presentation

- **Branch**: `dev/antigravity-ui` (synced from `bda2550`; local commit only — not pushed).
- **Changed files**:
  - `src/features/wealth/quote-status.css`
  - `src/features/wealth/QuoteFreshness.jsx`
  - `src/features/wealth/ManualPriceOverride.jsx`
  - `src/features/wealth/QuoteFreshness.test.js`
  - `docs/UI_PROGRESS.md`
- **Local screenshots**: None generated (component tests only).
- **Proposed UI contracts for Codex (`dev/codex-core`)**:
  - `QuoteFreshness({ freshness, source, exchange, symbol, quotedAt, priceLabel, note, offline, error })` — `freshness` enum: `"live" | "delayed" | "previous_close" | "stale" | "manual" | "unpriced" | "ambiguous" | "loading"` (unknown values fall back to `"unpriced"`; `"Live"` only appears for `"live"` when a non-blank `priceLabel` is present with neither `offline` nor `error`; otherwise demotes to `"stale"`/`"unpriced"`; missing `priceLabel` renders `"—"`, never `0`).
  - `ManualPriceOverride({ holdingName, currencyLabel, quoteLabel, freshness, source, exchange, symbol, quotedAt, note, active, overrideValue, busy, disabled, offline, error, overrideError, onRefresh, onApplyOverride, onClearOverride })` — presentation only; `error` stays on `QuoteFreshness` while `overrideError` opens and renders inside the manual form; emits trimmed raw string to `onApplyOverride(raw)` so Codex's domain layer owns decimal/minor-unit validation, persistence, and closing the form on success.
- **No Codex-owned files touched**: `Assets.jsx`, `PriceUpdateDialog.jsx`, `prices.js`, `stockQuotes.js`, `valuation.js` remain untouched.
- **Independent review**: Separate `research` subagent caught missing `container-type: inline-size` on `.wt-override`, initial `error` opening the override form on refresh failures, `"Live"` gating with empty/offline/error, `Cancel` focus while busy, and outer `.wt-quote-status` forced-colors border; all fixed before committing.

### Checks run (Slice 11)

- `npm run lint` (`eslint src`): passed (exit 0).
- `npm test -- --watchAll=false src/features/wealth/QuoteFreshness.test.js`: passed — 1 suite, 15 tests.
- `npm run build` with external `BUILD_PATH` (`...\scratch\wt-build`): passed (Vite + `postbuild`; existing chunk-size warning for `main` > 500 kB).

## Slice 12 · Isolated `AccountSetupForm` presentation

- **Branch**: `dev/antigravity-ui` (local commit only — not pushed).
- **Changed files**:
  - `src/features/accounts/account-setup.css`
  - `src/features/accounts/AccountSetupForm.jsx`
  - `src/features/accounts/AccountSetupForm.test.js`
  - `docs/UI_PROGRESS.md`
- **Local screenshots**: None generated (component tests only).
- **Proposed UI contract for Codex (`dev/codex-core`)**:
  - `AccountSetupForm({ initial, currencies, editing, busy, error, fieldErrors, onSubmit, onCancel })` — captures `bankName`, `nickname`, `accountType` (`"savings" | "current"`), `currency`, `openingBalance`, `balanceDate`, and optional `lastFour`. Pure presentation: emits trimmed string values to `onSubmit(draft)` so Codex owns account IDs, minor-unit parsing, duplicate checks, legacy nickname linking confirmation, and persistence. Never renders password/PIN/OTP inputs. Pass a `key` when switching between create/edit or different accounts. Note: `fieldErrors.currency` is unwired while shared `SelectField` has no `error` prop, and `lastFour` uses `maxLength={4}` (padded paste trims to 3 chars before submit).
- **No Codex-owned files touched**: `AccountPage.jsx`, `book.js`, `identity.js`, `mapping.js`, `reconcile.js` remain untouched.
- **Independent review**: **APPROVE** (separate `research` subagent); integration and test-hardening notes recorded above.

### Checks run (Slice 12)

- `npm run lint` (`eslint src`): passed (exit 0).
- `npm test -- --watchAll=false src/features/accounts/AccountSetupForm.test.js`: passed — 1 suite, 2 tests.
- `npm run build` with external `BUILD_PATH` (`...\scratch\wt-build`): passed (Vite + `postbuild`; existing chunk-size warning for `main` > 500 kB).

## Slice 13 · Isolated `UploadPreview` and `ReconciliationSummary` presentation

- **Branch**: `dev/antigravity-ui` (local commit only — not pushed).
- **Changed files**:
  - `src/features/imports/upload-preview.css`
  - `src/features/imports/UploadPreview.jsx`
  - `src/features/imports/ReconciliationSummary.jsx`
  - `src/features/imports/UploadPreview.test.js`
  - `docs/UI_PROGRESS.md`
- **Local screenshots**: None generated (component tests only).
- **Proposed UI contracts for Codex (`dev/codex-core`)**:
  - `UploadPreview({ accountLabel, institution, fileType, worksheet, worksheets, onSelectWorksheet, reportType, dateRange, counts, status, notice, error })` — `reportType`: `"bank_statement" | "holdings_snapshot" | "trade_book" | "broker_ledger" | "unrecognized"`; `counts`: `{ accepted, skipped, duplicate, unresolved }` (hidden during `loading`/`error`); `status`: `"ready" | "loading" | "empty" | "error"`. Falls back to read-only worksheet display whenever `onSelectWorksheet` is absent.
  - `ReconciliationSummary({ title, state, openingLabel, movementsLabel, calculatedLabel, statementLabel, differenceLabel, warnings })` — `state`: `"match" | "mismatch" | "incomplete"`; displays preformatted balances (`dir="ltr"`), announces state via `role="status"`, and explicitly states no automatic adjustment is created on mismatch.
- **No Codex-owned files touched**: `ImportReview.jsx`, `StatementReview.jsx`, `HoldingsReview.jsx`, `BrokerReview.jsx`, `BalanceCheck.jsx`, `statement.js`, `broker.js`, `holdings.js` remain untouched.
- **Independent review**: Separate `research` subagent caught the dropped read-only worksheet fallback and `status="error"` / stale `counts` ambiguity; both fixed along with `aria-labelledby` and `dir="ltr"` polish before committing.

### Checks run (Slice 13)

- `npm run lint` (`eslint src`): passed (exit 0).
- `npm test -- --watchAll=false src/features/imports/UploadPreview.test.js`: passed — 1 suite, 3 tests.
- `npm run build` with external `BUILD_PATH` (`...\scratch\wt-build`): passed (Vite + `postbuild`; existing chunk-size warning for `main` > 500 kB).

## Slice 14 · Isolated `ColumnMappingReview` and AI consent presentation

- **Branch**: `dev/antigravity-ui` (local commit only — not pushed).
- **Changed files**:
  - `src/features/imports/mapping-review.css`
  - `src/features/imports/ColumnMappingReview.jsx`
  - `src/features/imports/ColumnMappingReview.test.js`
  - `docs/UI_PROGRESS.md`
- **Local screenshots**: None generated (component tests only).
- **Proposed UI contract for Codex (`dev/codex-core`)**:
  - `ColumnMappingReview({ headers, fields, mapping, suggestions, dateFormat, dateFormats, onChangeDateFormat, signConvention, signConventions, onChangeSignConvention, onChangeMapping, onRejectSuggestion, aiConsent, onChangeConsent, onRequestSuggestions, onDeclineAi })` — pure presentation; highlights ambiguous suggestions with explicit text + linked `aria-describedby` reason + reject action, renders `aiConsent.redactedSample` strictly as plain text inside a focusable `role="region"`, defaults to unconsented local processing, gates consent + `Request suggestions` behind non-empty `provider` and `redactedSample`, handles duplicate/blank headers safely, and leaves manual mapping enabled on declined consent or provider failure.
- **No Codex-owned files touched**: `ImportReview.jsx`, `StatementReview.jsx`, `HoldingsReview.jsx`, `BrokerReview.jsx`, `statement.js`, `broker.js`, `holdings.js` remain untouched.
- **Independent review**: Separate `research` subagent caught scrollable sample keyboard access, missing sample/provider gating, ambiguous row select/button contrast & forced-colors border, duplicate/blank header keys, and `busy`/missing-preview tests; all fixed before committing.

### Checks run (Slice 14)

- `npm run lint` (`eslint src`): passed (exit 0).
- `npm test -- --watchAll=false src/features/imports/ColumnMappingReview.test.js`: passed — 1 suite, 3 tests.
- `npm run build` with external `BUILD_PATH` (`...\scratch\wt-build`): passed (Vite + `postbuild`; existing chunk-size warning for `main` > 500 kB).

## Slice 15 · Button click press and release animation fix

- **Branch**: `dev/antigravity-ui` (local commit only — not pushed).
- **Changed files**:
  - `src/styles/globals.css`
  - `src/design-system/components/controls.css`
  - `src/design-system/components/chips.css`
  - `src/design-system/components/tabs.css`
  - `src/design-system/components/choice-menu.css`
  - `src/components/layout/Sidebar.jsx`
  - `src/components/layout/TopNavbar.jsx`
  - `docs/UI_PROGRESS.md`
- **Local screenshots**: None generated (CSS-only motion fix; live press/release check recommended in browser QA).
- **Root causes fixed**:
  1. Base `button` in `globals.css` applied `transform: scale(.97)` on `:active` with no `transition`, and `.wt-chip`, `.wt-tabs > button`, `.wt-menu-button`, `.wt-menu button`, `.wt-group > *` (e.g. `ThemePicker`'s **Pick from an image** button), `Sidebar` `MenuButton`, and `TopNavbar` `TextAction` overrode `transition` without `transform`, causing instant press/release snaps.
  2. `.wt-button` and `.wt-tabs > [aria-selected="true"]` morphed `border-radius` from `var(--radius-full)` (`999px`) to `var(--radius-sm)` (`12px`), keeping ~95% of the transition clamped past `24px` before snapping abruptly.
  3. Added crisp `120ms var(--motion-emphasized)` press-in with `var(--motion-fast)` (`380ms` spring) release, switched rest pill radius to `var(--radius-group)` (`24px`, exact pill on `48px` controls), added `transform: scale(.97)` on `.wt-button:active:not(:disabled)` for non-`<button>` links (`<a className="wt-button">`), and added `box-shadow` hover transitions. `prefers-reduced-motion: reduce` still overrides all durations to `.01ms !important`.
- **Independent review**: Separate `research` subagent caught the missing `transform` transition on `.wt-group > *` and missing `scale(.97)` on non-`<button>` `.wt-button` anchors; both fixed before committing. (Unused legacy `buttonStyles` in `src/styles/index.js` noted.)

### Checks run (Slice 15)

- `npm run lint` (`eslint src`): passed prior to `.wt-group` / `scale(.97)` CSS patch.
- `npm test -- --watchAll=false src/design-system src/components/layout`: passed — 13 suites, 111 tests.
- `npm run build` with external `BUILD_PATH` (`...\scratch\wt-build`): passed after `.wt-group` / `scale(.97)` CSS patch (Vite + `postbuild`; existing chunk-size warning for `main` > 500 kB).

## Material 3 Expressive · 2026-Wrapped Overhaul Slices

Merged `ea495e2` cleanly into `dev/antigravity-ui` (`cbb9351`), preserving `3e6a6f9`. Baseline passed `eslint src` and **66 suites, 803 tests**.

### Slice commits (local only, not pushed)
1. **`abdff83` — Foundation & motion tokens**: added `--motion-press` (`120ms var(--motion-emphasized)`), scoped fast press-in to `transform`/`border-radius` via `--motion-press-curve` (keeping hover `background`/`box-shadow` fades on `--motion-effect`), switched `Progress` to compositor-only `transform: scaleX(...)` with RTL origin and forced-colors border/bar fill, added RTL `@keyframes wt-loading-rtl`, and added static dark fallbacks for runtime semantic tokens in `variables.css`.
2. **`c5f9670` — Primitives, appearance & compatibility UI**: added `ChoiceGroup` tactile press morph, fixed `appearance.css` `.wt-seed` color-picker alignment with CSS subgrid (+ fallback for older engines), replaced hardcoded `white` fallback in `ShellStatus.jsx` and raised `zIndex` to `250` above dock, and converted `src/components/shared/ui.jsx` to logical CSS and `--type-headline`/`--type-body`.
3. **`4aebffe` — Shell & overlay choreography**: replaced shell `--motion-short`/`--motion-medium` + `ease` with `--motion-effect`/`--motion-fast`, switched `ToastChip`/`Sidebar`/`TopNavbar` font sizes to type tokens, added forced-colors border on `ToastChip`, and added tactile `BottomTabbar` indicator squeeze. (Note: `Modal`/`BottomSheet`/`ChoiceMenu`/`ToastChip` exit animations are deferred to avoid delaying React unmount / focus restoration without an opt-in closing phase.)
4. **`56a6b81` — Legacy cleanup (reference-verified)**: confirmed zero active references and removed `src/pages/Plan/Plan.jsx`, `src/pages/Wealth/Wealth.jsx`, `src/components/cards/StatCard.jsx`, `src/components/LiquidGlassCard.jsx`, `src/hooks/useTilt.js`, and `src/styles/index.js`, and dropped unused `serifFontFamily` import from `src/components/shared/ui.jsx`. Kept `globals.css:25-26` light-mode safety net until Codex updates `src/routes.jsx:183` (separate commit with visual regression evidence).
5. **`0e5f01f` — Isolated 2026 Wrapped annual recap**: added `src/features/wrapped/` (`wrapped.css`, `sampleWrappedData.js`, `Wrapped2026.jsx`, `Wrapped2026Preview.jsx`, `Wrapped2026.test.js`) with 7 story slides, **Hide amounts** redaction toggle (`••••` while keeping percentages/direction), sparkline, connected bento tiles, `Progress` goal meter, keyboard navigation (`ArrowLeft`/`ArrowRight` RTL-aware, `Home`/`End`, `Escape`, modifier-chord safe), `role="status"` announcements, honest empty state, forced-colors bar/dot borders, `Number.isFinite` ratio guard preserving `0%`, and `useReducedMotion()` instant switching.

### Codex handoff requests (Slice 4 & dev route hook — untouched on `dev/antigravity-ui`)
1. **`src/pages/Dashboard/Dashboard.jsx`**:
   - Wrap decorative Recharts `PieChart` (lines 173–179) in `<div inert aria-hidden="true">` (matching `CurrentAllocation.jsx:28`).
   - Guard `tabpanel` `aria-labelledby={"dashboard-view-" + activeTab}` (line 143) when `activeTab` mismatches `TAB_ITEMS` (matching `PageContainer.jsx`).
   - Move inline physical margins (`margin`/`marginBottom`/`marginTop`) and hardcoded font sizes (`14`/`12`/`11`) on `PanelTitle`, `PanelHint`, allocation legend, and goal cards into `dashboard.css` using logical properties and `--type-label`/`--type-caption`.
   - Guard `pct.toFixed(0)` (line 220) against non-finite values.
2. **`src/routes.jsx`**: replace default unknown-route fallback (lines 181–186: `🚧`, `#94a3b8`, `rgba(255,255,255,0.65)`, `paddingTop`) with shared `EmptyState` using Material Symbols Rounded and semantic tokens. Once updated, the `globals.css:25-26` light-mode safety net can be retired in its own commit with visual evidence.
3. **`src/pages/Assets/Assets.jsx` & `src/constants/index.js`**: align delete confirmation `describe` currency formatter (`a.currency || currency`, line 139 vs 93), add `role="status"` on the non-primary currency notice, and optionally drop unused legacy emoji entries in `ASSET_TYPES`.
4. **`src/components/forms/AssetForms.jsx`**: add combobox/listbox ARIA roles, `aria-expanded`, arrow-key navigation, and `Escape` dismissal for `.wt-suggestions` in `StocksForm` and `MutualFundForm`.
5. **`src/main.jsx` (optional dev preview hook)**: mount `Wrapped2026Preview` on `#wrapped-2026` in development mode (same pattern as `#design-system` and `#account-review`). Live financial aggregation for `Wrapped2026` belongs on `dev/codex-core`.

### Final verification & visual QA
- `npm run lint` (`eslint src`): passed (exit 0).
- `npm test -- --watchAll=false`: **67 suites passed, 806 tests passed**.
- `npm run build` with external `BUILD_PATH` (`...\scratch\wt-build`): passed (Vite + `postbuild`; existing chunk-size warning for `main` > 500 kB).
- `npm --prefix qa run check` (Playwright Chrome, synthetic data, screenshots under ignored `artifacts/v2/current/`): passed (exit 0) —
  - Account review: 8 widths, **42 scans**
  - Selection (`390`, `1440`, `320-text`, `640-short`, `2x-zoom`, `4x-zoom`): **18 scans**
  - Controls (`390 light`, `1440 dark`, `320 amoled`, `768 light`): **20 scans**
  - Navigation (`390 light`, `1440 dark`, `320 amoled`, `768 light`): **8 scans**
  - Sync: **44 scans**
  - Finance: **139 scans**
  - Nav widths `320`/`360`/`390`/`412`/`768`/`1024`/`1440`/`1920`: all `aligned: true`, `axeRules: 0` at `390` and `1440`.
- **Inspected screenshots**: `390-Appearance-dark.png`, `320-Appearance-light.png` (subgrid color picker pixel-aligned at both widths), `1440-Dashboard-amoled.png`, `390-Dashboard.png`, `390-Showcase.png`, and `320-BankSetup.png`.
- **Visual observations / minor notes**:
  - `390-Showcase.png`: `Progress` bar uses compositor-only `scaleX(0.6)`, which slightly flattens the leading rounded end cap compared with `inline-size`; harmless and smooth, easy to adjust if a round cap is preferred.
  - Live mouse/touch feel check for press/release spring timing and Firefox/WebKit/physical-device checks remain open.

## Follow-up Completion · Dashboard, Routes, Asset Forms, Wrapped & Legacy CSS Retirement

- **Branch**: `dev/antigravity-ui` (local commits only — not pushed).
- **Base synced**: `0239166` (`Connect 2026 Wrapped to saved snapshots, cash flow and current portfolio data`, which wired `Wrapped2026` into `src/pages/Insights/Insights.jsx`, added the `#wrapped-2026` dev preview hook in `src/main.jsx`, added `src/features/wrapped/summary.js`, added `role="status"` on the non-primary currency notice in `src/pages/Assets/Assets.jsx`, and aligned the delete confirmation currency formatter to `a.currency || currency`).
- **Local commits**:
  1. **`4192403` — Dashboard a11y/tokens & unknown-route fallback**: wrapped decorative `PieChart` in `Dashboard.jsx` in `<div inert aria-hidden="true">`, guarded `tabpanel` `aria-labelledby`, moved inline physical margins and hardcoded pixel font sizes (`PanelTitle`, `PanelHint`, legend, goal cards) into `dashboard.css` using logical properties and type tokens, guarded `pct.toFixed(0)` with `Number.isFinite`, and replaced the `src/routes.jsx` unknown-route fallback (`🚧`, hardcoded dark colors) with `<FinancePage><EmptyState icon="tools" ... /></FinancePage>`.
  2. **`0f8db45` — `AssetForms` combobox/listbox keyboard navigation**: added `useSuggestionList` in `src/components/forms/AssetForms.jsx` with `role="combobox"`, `aria-autocomplete="list"`, `aria-expanded`, `aria-controls`, `aria-activedescendant`, `role="listbox"`, `role="option"`, `aria-selected`, `onMouseDown` `preventDefault`, and `ArrowDown`/`ArrowUp`/`Enter`/`Escape` navigation (modifier-chord safe) for both `StocksForm` and `MutualFundForm`. Added active-option highlight and `forced-colors: active` `Highlight` outline in `src/pages/Assets/assets.css`, plus `src/components/forms/AssetForms.test.js`.
  3. **`f942ce3` — Separate `src/styles/globals.css` legacy cleanup**: verified zero remaining consumers of `.expressive-card`, `rgba(255, 255, 255`, or `color: white` in `src/`, and removed `.expressive-card` and the transitional `html[data-theme="light"] [style*=...]` safety net while preserving `@media (prefers-reduced-motion: reduce)`. (`ASSET_TYPES` in `src/constants/index.js` was left intact for compatibility; rendered screens use Material Symbols Rounded via `Icon`.)
  4. **`254cdb8` — Finance QA combobox locators**: updated `qa/finance.cjs` (`Stocks & Equity` and `Mutual Funds` suggestion flows) from `Tab`/`Enter` and `textbox`/`button` queries to WAI-ARIA `ArrowDown`/`Enter` and `combobox`/`option` queries.

### Verification & visual QA evidence

- `npm run lint` (`eslint src`): passed (exit 0).
- `npm test -- --watchAll=false`: **72 suites passed, 838 tests passed** (including new `AssetForms.test.js`).
- `npm run build` with external `BUILD_PATH` (`...\scratch\wt-build-final`): passed (Vite + `postbuild` shell worker; existing chunk-size warning for `main` > 500 kB).
- `npm --prefix qa run check` (Playwright Chrome, synthetic data, screenshots under ignored `artifacts/v2/current/`): passed (exit 0) —
  - Account review: 8 widths, **42 scans**
  - Selection (`390`, `1440`, `320-text`, `640-short`, `2x-zoom`, `4x-zoom`): **18 scans**
  - Controls (`390 light`, `1440 dark`, `320 amoled`, `768 light`): **20 scans**
  - Navigation (`390 light`, `1440 dark`, `320 amoled`, `768 light`): **8 scans**
  - Sync: **46 scans**
  - Finance: **139 scans**
  - Nav widths `320`/`360`/`390`/`412`/`768`/`1024`/`1440`/`1920`: all `aligned: true`, `axeRules: 0` at `390` and `1440`.
- **Inspected screenshots**: `1440-Dashboard.png`, `390-Dashboard.png`, `1440-Dashboard-amoled.png`, `390-Assets.png`, `390-Appearance-light.png`, `1440-Insights.png`, `1440-Wrapped.png`, and `390-Wrapped.png` — confirmed crisp contrast, alignment, and zero light-mode regressions after removing the `globals.css` fallback.
- **Remaining open checks**: live mouse/touch spring feel verification, Firefox/WebKit/physical-device checks, and `Progress` bar `scaleX` leading-cap polish (optional, cosmetic only).

### Checks run (Slice 6)

- `npm run lint` (`eslint src`): passed (exit 0).
- `npm test -- --watchAll=false src/design-system`: passed — 11 suites, 104 tests (re-ran `Modal.test.js` and `ChoiceMenu.test.js` after test-only patch: 2 suites, 6 tests passed).
- `npm run build` with external `BUILD_PATH` (`.../scratch/wt-build`): passed (Vite build + `postbuild` shell worker; existing chunk-size warning for `main` > 500 kB).


## Phase 1 UI — Accounts and Transaction Integrity (P0) · UNCOMMITTED HANDOFF

- **Branch**: `dev/antigravity-ui` (changes intentionally left uncommitted for single phase commit by Codex after integration; pre-existing `qa/finance.cjs` edits preserved untouched).
- **Design basis**: Material 3 Expressive using WealthTracker's HCT dynamic palette tokens, Roboto Flex tabular numerals, logical CSS properties, connected groups, `prefers-reduced-motion` support, `@media (forced-colors: active)` borders, and licensed Material Symbols Rounded SVGs (`@material-symbols/svg-400/rounded/`). No reference artwork, copy, branding, code, or private financial data was used.
- **Role / ownership**: Strictly presentation-only. Zero Firebase, persistence, live financial data, balance math, currency conversion, ledger creation, import parsing, external API calls, or Codex-owned files edited.

### Workflow checklist (Phase 1 UI)

- [x] **A. Income and Expense Entry** — `src/workflow-ui/transactions/TransactionEntryForm.jsx` (+ `transaction-entry.css`, `TransactionEntryForm.test.js`). Currency, amount, exact payment date or legacy month-only compatibility banner + optional upgrade trigger, description, treatment controls (`standard`, `refund`, report-only `transfer`), category selector + create callback, optional searchable account selector, notes, linked/unlinked/conflict lock states, save/cancel/validation/pending/error/retry/offline/disabled/read-only states.
- [x] **B. Account Selection and Balance Preview** — `src/workflow-ui/accounts-preview/AccountSelector.jsx`, `BalancePreviewCard.jsx` (+ `account-selector.css`, `AccountSelector.test.js`). WAI-ARIA combobox/listbox search (name, group, type, currency, last 4), type icons, archived/unavailable guards, stale-ID warning, empty state with `onCreateAccount`, outside-click + Escape focus restoration, WCAG 2.5.3 `aria-labelledby` including balance, current/amount/projected preview card with negative/conflict warnings, unlinked explanation, loading/error/retry/offline/read-only states.
- [x] **C. Account Management** — `src/workflow-ui/accounts/AccountListPanel.jsx`, `AccountEditorForm.jsx`, `AccountDetailPanel.jsx`, `BalanceAdjustmentDialog.jsx` (+ `account-management.css`, `AccountManagement.test.js`). Active/archived grouped list with currency totals and search/archive filter, multi-type account editor locking opening balance/date/currency on edit (no passwords/PINs/OTPs), detail & searchable filterable ledger history (`ul`/`li` semantics, link conflict warning, reversed dashed/strikethrough contrast-safe style, reverse callback), modal balance adjustment confirmation with projected balance preview.
- [x] **D. Transfers** — `src/workflow-ui/transfers/TransferForm.jsx`, `TransferHistoryList.jsx`, `TransferActionConfirmDialog.jsx` (+ `transfers.css`, `Transfers.test.js`). Source/destination searchable selectors blocking same-account transfer, amount & date, optional cross-currency received amount / exchange rate / source / date / Core-supplied quote & rounding summary, side-by-side debit & credit `BalancePreviewCard`s, transfer history (`completed`, `pending`, `reversed`, `invalid`), confirmation dialog for create / side-by-side correction / reversal with `reversalDateError`.
- [x] **E. Import and Reconciliation** — `src/workflow-ui/imports/BankStatementUploadPanel.jsx`, `ImportRowReviewList.jsx`, `ImportHistoryPanel.jsx`, `BrokerImportReviewPanel.jsx` (+ `imports-workflow.css`, `ImportsWorkflow.test.js`). Reuses existing read-only `UploadPreview`, `ColumnMappingReview`, and `ReconciliationSummary`. Destination selector + nickname fallback, drag/drop (flicker-safe `dragLeave`) + accessible file picker, processing/error/retry states, filterable/paginated statement row review (high-contrast duplicate/invalid pills, disabled invalid checkboxes, empty & loading states), import history (`statement`, `trades`, `holdings`) with `ImportUndoConfirmDialog` (linked postings & affected goals), broker import review (`trade_book`, `holdings_snapshot`, read-only `broker_ledger`) with editable proposed quote listing input outside `<Checkbox>` label, itemized charges, and resulting holdings summary.
- [x] **F. Price and Recovery States** — `src/workflow-ui/pricing-recovery/AutoPriceConsentCard.jsx`, `HoldingQuoteCard.jsx`, `BackupRestoreReviewPanel.jsx`, `RecoveryStatusBanner.jsx` (+ `pricing-recovery.css`, `PricingRecovery.test.js`). Opt-in session key input with reveal toggle, `sessionActive` error retention, rate-limited cooldown & per-listing pause toggles; `HoldingQuoteCard` composing existing `QuoteFreshness` & `ManualPriceOverride` with ambiguous listing notice & read-only lock; backup & restore review (unencrypted privacy ack, download, local diff comparison table, recovery file verification, uppercase `RESTORE` confirmation gate, `stage="error"` keeping Steps 1–2 mounted, `verify_failed` guidance); reusable recovery/retry/conflict banners.
- [x] **Shared workflow primitives, exports & synthetic fixtures** — `src/workflow-ui/shared/` (`workflow-ui.css`, `StatusPill.jsx`, `StateNotice.jsx`, `StateView.jsx`, `MoneyValue.jsx`, `accountTypes.js`, `shared.test.js`), `src/workflow-ui/index.js`, `src/workflow-ui/fixtures/phase1Fixtures.js`, `src/workflow-ui/Phase1PreviewGallery.jsx` (+ `preview.css`).

### Modified existing UI-owned files

- `src/design-system/Icon.jsx` — added 29 licensed Material Symbols Rounded icons (`warning`, `error`, `info`, `offline`, `sync`, `undo`, `archive`, `unarchive`, `link`, `unlink`, `download`, `restore` via `settings_backup_restore.svg`, `checkCircle`, `cancel`, `pending`, `category`, `payments`, `receipt`, `more`, `arrowForward`, `description`, `lock`, `verified`, `compare`, `help`, `visibility`, `visibilityOff`, `refresh`); existing icon names unchanged.
- `src/design-system/components/Controls.jsx` — added optional `hint` & `error` props to `SelectField`, added `TextAreaField`, merged external `aria-describedby` on `TextField`/`SelectField`/`TextAreaField` while preserving `TextField`'s tested `aria-invalid={Boolean(error)}` contract.
- `src/design-system/components/controls.css` — added `textarea` and `select[aria-invalid="true"]`/`textarea[aria-invalid="true"]` styling, `grid-template-columns: minmax(0, 1fr)` on `.wt-field`, and logical `inline-size`/`block-size` properties.
- `src/features/imports/upload-preview.css` — collapsed `.wt-upload-counts` to 1 column at `@container (max-width: 18rem)` for 320px/200% zoom safety.
- `docs/UI_PROGRESS.md` — this Phase 1 UI handoff record.

### Required Core integration points & contracts (for Codex)

All components are exported from `src/workflow-ui/index.js`. Zero Codex-owned files were edited.

| Target Codex file | Recommended component(s) | Required Core props & callbacks |
|---|---|---|
| `src/features/money/CashRecords.jsx` | `TransactionEntryForm`, `AccountSelector`, `BalancePreviewCard` | Pass controlled `draft` (initialize `currency`, `treatment`, `datePrecision`), `accounts[]` with preformatted `balanceLabel`, `categories[]` (stable IDs once available), Core-computed `balancePreview`, `linkedState` (`locksAmount`, `onReverseLink`, `onViewAccount`), `validationErrors`, `status`, `offline`, `readOnly`, `onChangeField`, `onEnableExactDate`, `onKeepUnlinked`, `onCreateAccount`, `onCreateCategory`, `onSubmit`, `onCancel`, `onRetry`. |
| `src/features/accounts/AccountPage.jsx` | `AccountListPanel`, `AccountEditorForm`, `AccountDetailPanel`, `BalanceAdjustmentDialog` | Supply `accounts[]` (with `openingLabel`, `balanceLabel`, `canImportStatement`, `disableTransfer`, `disableLink`), `currencyTotals[]`, `history[]` (preformatted `deltaLabel`, `balanceAfterLabel`, `fxDetail`, `mismatchWarning`, `reversed`), `balancePreview` for adjustments, and handlers (`onSelectAccount`, `onCreateAccount`, `onCreateBankAccount`, `onEditAccount`, `onAdjustBalance`, `onReconcile`, `onTransfer`, `onImportStatement`, `onArchiveToggle`, `onReverseEntry`, `onLinkRecord`). Existing `AccountSetupForm` remains available for bank-specific creation/editing. |
| `src/features/accounts/AccountPage.jsx` / transfer flow | `TransferForm`, `TransferHistoryList`, `TransferActionConfirmDialog` | Explicitly supply `sourceCurrency`, `destinationCurrency`, `isCrossCurrency`, Core-computed `fxSummary`, `debitPreview`, `creditPreview`, `transfers[]` (`completed`/`pending`/`reversed`/`invalid`), `original`/`proposed` legs, `reversalDate`, `reversalDateError`, `onChangeReversalDate`, `onCorrectTransfer`, `onReverseTransfer`, `onConfirm`, `onCancel`, `onRetry`. |
| `src/pages/Import/Import.jsx` & `StatementReview.jsx` | `BankStatementUploadPanel`, `ImportRowReviewList`, `ImportHistoryPanel`, `ImportUndoConfirmDialog` | Pass `uploadPreview`, `columnMapping` (existing `ColumnMappingReview` shape), `reconciliation` (existing `ReconciliationSummary` shape), parsed `rows[]` (`state: "valid"|"duplicate"|"invalid"`, `selected`, `reason`, `amountLabel`, `runningBalanceLabel`, `expectedBalanceLabel`), `summary`, `batches[]` (`canUndo`), undo impact counts (`linkedPostingsLabel`, `affectedGoals`), and retry/confirm/cancel/toggle handlers. |
| `src/features/imports/BrokerReview.jsx`, `HoldingsReview.jsx`, `LedgerReview.jsx` | `BrokerImportReviewPanel` | Pass `fileKind` (`trade_book`/`holdings_snapshot`/`broker_ledger`), `rows[]` (`proposedListing`, `listingError`, `dateTime`, `quantityLabel`, `priceLabel`, `feesLabel`), `cashAccountProps`, `chargesSummary`, `resultSummary[]`, `onChangeListing`, `onToggleRow`, `onConfirm`, `onCancel`, `onRetry`. |
| `src/features/wealth/AutomaticPrices.jsx`, `Assets.jsx`, `src/features/backup/BackupPanel.jsx` | `AutoPriceConsentCard`, `HoldingQuoteCard`, `BackupRestoreReviewPanel`, `RecoveryStatusBanner` | Supply `sessionActive` independently of `status` so refresh errors keep active controls & `Turn off` visible. In `BackupRestoreReviewPanel`, keep `stage="ready"` and pass `error` on local compare/verify failures so Steps 1–2 remain mounted. |

### Missing / proposed contracts & defaults

1. **Category identity**: `TransactionEntryForm` accepts `categories: [{ id, label, archived? }]`. Current `CashRecords.jsx` only has fixed `incomeTypes` until Core adds stable category IDs.
2. **Stale `accountId` handling**: `AccountSelector` renders `"Account unavailable"` if `value` is missing from `accounts`; Core should also supply `fieldError` or clear/remap stale IDs on load.
3. **Form initialization**: Core should seed `draft.currency` (`currencies[0]`), `draft.treatment` (`"standard"`), and `AccountEditorForm` `draft.type` (`accountTypes[0].id`) on mount/reset so submitted payloads match displayed defaults.
4. **Retry placement**: Inline forms render `Retry` inside their error `StateNotice`; modal dialogs render `Retry` inside `WorkflowDialogActions`.
5. **Cross-currency FX**: `TransferForm` does not inspect account records or perform conversion; Core must supply `sourceCurrency`, `destinationCurrency`, `isCrossCurrency`, `fxSummary`, `debitPreview`, and `creditPreview`.
6. **Account overlap flag**: `AccountListPanel` default note states balances remain separate from net worth until overlap is resolved; Core may override `note` once mapping exists.

### Verification, accessibility & independent review

- **Independent UI Review (Gemini Hydrogen High, read-only)**: Verified clean ownership (no Codex files modified), clean contract purity (zero Firebase/network/storage/math/PII). Found 5 Blocking/High (`opacity: .78` reversed-row light-mode contrast, `320px` @ 200% overflow from nowrap `MoneyValue` & header, WCAG 2.5.3 `AccountSelector` `aria-labelledby`, `<article role="listitem">`, `h2 -> h4` dialog heading skip), 7 Medium, and 9 Low/Polish items. All Blocking/High, all Medium, and key Polish items were fixed (preserving `TextField`'s tested `aria-invalid="false"` contract).
- **Static & Unit Tests**:
  - `npm run lint` (`eslint src`): **0 errors, 0 warnings** (passed after final edit).
  - `npm test -- --watchAll=false`: **78/79 suites, 863/864 tests passed** on the full run; the single failure (`Controls.test.js:87` expecting `aria-invalid="false"` on valid `TextField`) was immediately fixed and `Controls.test.js` re-ran green (**19/19 passed**; all **7 new suites / 26+ tests** in `src/workflow-ui/` passed).
  - `npm run build` with external `BUILD_PATH`: **passed** (Vite + `postbuild` shell worker; existing chunk-size warning for `main` > 500 kB; tracked historical `build/` untouched).
- **Offline Playwright + `@axe-core/playwright` (`artifacts/v2/phase1-ui/Phase1Preview.html`)**:
  - Blocked backend/live imports in `metafile`: `[]` (0). Runtime/console/external request errors: `[]` (0).
  - Responsive overflow at **320, 375, 412, 768, 1024, 1440, 1920 px**: **0 overflow** at all 7 widths.
  - **200% text enlargement** at **320px** & **1440px**: **0 overflow** (`320 === 320`, `1440 === 1440`).
  - **axe-core WCAG 2.1 AA**: **0 violations** across **light (320, 1440), dark (320, 1440), amoled (320, 1440), and open `TransferActionConfirmDialog` (1440)**.
  - **Touch targets** (`320px`, `1440px`): **0 controls below 44px**.
  - **Keyboard & focus**: `AccountSelector` `ArrowDown` focuses combobox & `Escape` restores trigger focus; `BalanceAdjustmentDialog` opens via Enter & `Escape` restores trigger focus.
  - **Reduced motion**: button `transitionDuration: 1e-05s`, skeleton `animationName: none`.
- **Local screenshots** (Git-ignored under `D:\Projects\WealthTracker-ui\artifacts\v2\phase1-ui\`):
  - `1440-light-entry.png`, `1440-light-accounts.png`, `1440-light-transfers.png`, `1440-light-imports.png`, `1440-light-pricing.png`
  - `320-light-entry.png`, `320-light-transfers.png`
  - `1440-dark-entry.png`, `375-dark-accounts.png`
  - `1440-amoled-entry.png`, `375-amoled-accounts.png`, `1440-amoled-adjust-dialog.png`
- **Known limitations / blockers for next step**:
  - Integration into Codex-owned pages/features (`CashRecords.jsx`, `AccountPage.jsx`, `Import.jsx`, `BackupPanel.jsx`, `AutomaticPrices.jsx`, etc.) awaits Codex wiring.
  - Live browser runs against the full integrated workspace (`npm --prefix qa run check`, Firestore emulator, Firefox/WebKit, real screen readers, physical mobile touch feel, RTL live pass, forced-colors live browser check) remain open post-integration.


## Phase 2 UI — Daily Use Workflows (P1) · UNCOMMITTED HANDOFF

- **Branch**: `dev/antigravity-ui` (synced at Phase 1 commit `13c4839`; Phase 2 UI changes intentionally left uncommitted for single phase commit by Codex after integration; pre-existing whitespace diffs in `src/workflow-ui/imports/BrokerImportReviewPanel.jsx` and `src/workflow-ui/transfers/transfers.css` left untouched).
- **Scope**: Desktop gap register P1 workflows (`01, 03, 05, 07, 08, 09, 10, 11, 16, 17, 20, 21, 22, 24, 26, 29, 31, 32, 33`). Presentation-only; zero Firebase, live data, balance/FX/compounding math, persistence, network calls, or Codex-owned files edited.

### Workflow checklist (Phase 2 / P1 UI)

- [x] **01, 05 & 11 — Quick Actions, Unified Activity & Spending Drill-down** (`src/workflow-ui/activity-insights/`: `QuickActionsBar.jsx`, `UnifiedActivityPanel.jsx`, `SpendingDrilldownPanel.jsx`, `activity-insights.css`, `ActivityInsights.test.js`). Return-to-origin hint, unassigned badge, period/kind/account/category filters with spacious Search field, active filter chips, filtered-row totals excluding transfers, distinct empty vs no-matches states, recurring vs one-off split, major expenses, and category drill-down with focus restoration.
- [x] **07 & 08 — Categories & Categorization Rules** (`src/workflow-ui/categories-rules/`: `CategoryManagerPanel.jsx`, `CategorizationRulesPanel.jsx`, `categories-rules.css`, `CategoriesRules.test.js`). Income/Expense `TabList`, create/rename (preserving draft on error + returning focus on cancel)/archive/restore/reassign-before-delete confirmation modal, blank-form `Enter` guards, all-archived filter notice, rule match preview with ambiguous conflict badges and explicit approve-to-apply checkboxes, stale direction/category guard, disambiguated `Switch` & `Delete` accessible names.
- [x] **09 & 10 — Category Budgets & Recurring Schedules** (`src/workflow-ui/budgets-recurrence/`: `CategoryBudgetPanel.jsx`, `RecurringSchedulePanel.jsx`, `budgets-recurrence.css`, `BudgetsRecurrence.test.js`). Overall + per-category full-width `Meter` cards (`within`, `near`, `exceeded`, `unset`, `no_spend`), contrast-safe `Over limit` buttons, refund-netting caption, copy-previous-month trigger, contributing-entry drill-down with focus restoration, and recurring templates separating actionable `overdue`/`pending`/`upcoming` from `confirmed`/`skipped`/`stopped` with `pendingItemId` repeat-submit lock and `mutationError` retry.
- [x] **03 — Account Options & Overlap Resolution** (`src/workflow-ui/account-options/`: `AccountOptionsOverlapPanel.jsx`, `account-options.css`, `AccountOptions.test.js`). Independent `Switch` controls (`default entry account`, `emergency reserve`, `exclude from allocation`) with account-disambiguated labels and cash-asset overlap mapping (`counted`, `excluded`, `conflict`) with high-contrast conflict notices and switch tracks.
- [x] **16, 17, 21, 22, 24 & 29 — Holdings Grouping, Bulk Actions, Deposits & Portfolio SIP** (`src/workflow-ui/portfolio-p1/`: `HoldingsGroupPanel.jsx`, `BulkSelectionActionBar.jsx`, `DepositAndSipPanel.jsx`, `portfolio-p1.css`, `PortfolioP1.test.js`). Expandable symbol-grouped positions using `useId()`-scoped lot list IDs, singular/plural lot counts, omitted-`lots` safety, valuation source pills (`market`, `manual`, `estimated`, `stale`, `unpriced`), `Log dividend` shortcut, contrast-safe bulk action bar & protected-item modal, deposit slot pills (`paid`, `upcoming`, `missed`, `matured`), and SIP allocation plan keeping planned splits separate from actual payments.
- [x] **20, 26, 31, 32 & 33 — Debt/Receivables, Historical Backfill, Health & Goals** (`src/workflow-ui/debt-history-goals/`: `LoanPaymentMatchPanel.jsx`, `HistoricalSnapshotBackfillForm.jsx`, `HealthAndGoalAssumptionsPanel.jsx`, `debt-history-goals.css`, `DebtHistoryGoals.test.js`). Separate `Debts owed` vs `Money lent` sections, statement payment split (`principal`, `interest & fees`) with double-counting warning, past-date net worth backfill form with `liabilitiesUnknown` toggle & same-day snapshot warning, reserve runway (`insufficient data` vs `estimate`), and goal projection assumptions with duplicate-funding warnings and `readOnly`/`disabled` guards.
- [x] **Shared primitives, exports & synthetic fixtures** — Updated `src/workflow-ui/shared/workflow-ui.css` (added shared `.wt-wf-title-row`, `.wt-wf-group-title`, `.wt-wf-drilldown`, `.wt-wf-align-end`, `.wt-wf-text-end`, `.wt-wf-full`, `.wt-wf-flex-grow`, full-width `.wt-meter .wt-progress` rule, and `.wt-wf-notice ul` reset), updated `src/workflow-ui/index.js` (+16 Phase 2 exports), added `src/workflow-ui/fixtures/phase2Fixtures.js`, and added `src/workflow-ui/Phase2PreviewGallery.jsx`.

### Required Core integration points & contract notes (for Codex)

- All 14 Phase 2 components are exported from `src/workflow-ui/index.js` alongside all Phase 1 exports (no breaking changes to Phase 1).
- **Sentinel mapping**: `CategoryManagerPanel` (`reassignDialog`) and `UnifiedActivityPanel` (`categoryId` filter) use `"__uncategorized__"` as the `<select>` option value; map to/from `null` at the Core adapter boundary.
- **Mutation vs read retry**: `CategoryManagerPanel` exposes `onRetryMutation` separately from read `onRetry`, and `renameError` to keep inline rename open with the user's draft intact on error.
- **Pending/overdue recurring states**: `RecurringSchedulePanel` treats `overdue`, `pending`, and `upcoming` as actionable and accepts `pendingItemId`, `mutationError`, and `onRetryMutation`.
- **Standalone CSS**: All shared utility classes (`wt-wf-title-row`, `wt-wf-group-title`, `wt-wf-drilldown`) live in `src/workflow-ui/shared/workflow-ui.css`, imported transitively via shared components so every panel renders cleanly when mounted standalone.
- **Suggested Core integration targets**: `Dashboard.jsx` (`QuickActionsBar`), `CashRecords.jsx` / `Insights.jsx` (`UnifiedActivityPanel`, `SpendingDrilldownPanel`, `CategoryManagerPanel`, `CategorizationRulesPanel`), `AccountPage.jsx` (`CategoryBudgetPanel`, `RecurringSchedulePanel`, `AccountOptionsOverlapPanel`), `Assets.jsx` (`HoldingsGroupPanel`, `BulkSelectionActionBar`, `DepositAndSipPanel`), `Liabilities.jsx` (`LoanPaymentMatchPanel`), `NetWorth.jsx` (`HistoricalSnapshotBackfillForm`), and `Goals.jsx` / `Insights.jsx` (`HealthAndGoalAssumptionsPanel`).

### Verification, accessibility & independent review

- **Independent UI Review (Gemini Hydrogen High, read-only)**: Verified clean ownership and contract purity. Reported 5 Blocking/High (cross-folder CSS classes, undefined `.map` crashes on `matchPreview.rows`/`drilldown.entries`, blank Enter submission guards, inline rename draft/focus handling, contrast collisions on `BulkSelectionActionBar`/`CategoryBudgetPanel`/`AccountOptionsOverlapPanel`), 4 Medium (non-unique `lots-` IDs & `"undefined lots"`, `overdue`/`upcoming` recurring states + `pendingItemId`, empty/disabled/readOnly state guards, disambiguated accessible names), and Low/Polish items (inline styles moved to CSS, `wt-pf-bulk-bar` container query, dashed forced-colors borders, fixture naming). All Blocking/High, Medium, and Polish findings were fixed.
- **`npm run lint` (`eslint src`):** Passed with **0 errors, 0 warnings** (after all fixes; final test-selector edit touched only `BudgetsRecurrence.test.js`).
- **`npm test -- --watchAll=false`:** **85/86 suites, 947/948 tests passed** on the full run; the single selector failure (`BudgetsRecurrence.test.js:76` querying `<article aria-busy>` instead of `button[aria-busy="true"]`) was fixed and `BudgetsRecurrence.test.js` re-ran green (**2/2 passed**; all **86/86 suites / 948 tests** passing).
- **`npm run build` (external `BUILD_PATH`):** Passed (`vite build` + `postbuild` shell worker; existing chunk-size warning for `main` > 500 kB; tracked `build/` untouched).
- **Offline Playwright + `@axe-core/playwright` (`artifacts/v2/phase2-ui/Phase2Preview.html`):**
  - Blocked backend/live imports: `[]`; runtime/console/network errors: `[]`.
  - Overflow across **320, 375, 412, 768, 1024, 1440, 1920 px:** **0 overflow** at all 7 widths.
  - **200% text scaling** at `320px` & `1440px`: **0 overflow** (`320 === 320`, `1440 === 1440`).
  - **axe-core WCAG 2.1 AA:** **0 violations** across `light`, `dark`, and `amoled` at `320px` & `1440px` (6 scans).
  - **Touch targets** (`320px`, `1440px`): **0 controls below 44px**.
  - **Keyboard & reduced motion:** `TabList` `ArrowRight` moves focus cleanly; `quickActionTransitionDuration: "1e-05s"`.
- **Local screenshots** (Git-ignored under `D:\Projects\WealthTracker-ui\artifacts\v2\phase2-ui\`): `1440-light-activity.png`, `1440-light-categories.png`, `1440-light-budgets.png`, `1440-light-overlap.png`, `1440-light-portfolio.png`, `1440-light-debt-history.png`, `320-light-budgets.png`, `1440-dark-budgets.png`, `375-dark-overlap.png`, `1440-amoled-budgets.png`, `375-amoled-overlap.png`.
- **UI-only handoff patch:** `artifacts/v2/phase2-ui/phase2-ui-only.patch` (includes all new Phase 2 files plus modified `src/workflow-ui/index.js`, `src/workflow-ui/shared/workflow-ui.css`, and `docs/UI_PROGRESS.md`; excludes pre-existing `BrokerImportReviewPanel.jsx` / `transfers.css` whitespace diffs and any Codex-owned files).
- **Remaining gaps:** Core wiring into live routes/adapters, browser QA against the integrated app (`qa/visual-check.cjs`), Firestore emulator checks for new category/rule/overlap/backfill records, Firefox/WebKit/screen-reader/RTL/physical-device checks remain open post-integration.

## Phase 3 UI — Loan Expense Review & Historical Snapshot Refinements · UNCOMMITTED HANDOFF

- **Branch**: `dev/antigravity-ui` (baseline `22823c0`; all changes intentionally left uncommitted for single phase commit by Codex after integration; pre-existing 5 modified Core docs and `Phase2PreviewGallery.jsx` whitespace diffs left untouched and excluded from the Phase 3 patch).
- **Ownership**: Presentation-only edits confined strictly to `src/workflow-ui/debt-history-goals/**`, `src/workflow-ui/index.js`, and `docs/UI_PROGRESS.md`. Zero Firebase, persistence, balance/split/FX math, network requests, routes, hooks, QA scripts, or Codex-owned files edited.

### Workflow checklist (Phase 3 UI)

- [x] **`LoanExpenseReview` (`src/workflow-ui/debt-history-goals/LoanExpenseReview.jsx`)** — Controlled review section (NO `<Modal>` wrapper; mounts inside Core-owned modal) matching `docs/UI_CONTRACTS.md#loan-expense-review`. Props: `loanName`, `paymentDate`, `principalLabel`, `interestLabel`, `feeLabel`, `totalLabel`, `candidates[]` (`{ id, name, date, amountLabel, accountLabel, reference, disabled, reason }`), `selectedId`, `status` (`"idle" | "pending" | "error" | "stale"`), `statusMessage`, `offline`, `readOnly`, `onSelect(id)`, `onConfirm()`, `onCancel()`. Never auto-selects; disables confirm unless an eligible candidate is selected and state is neither `pending`, `stale`, `offline`, nor `readOnly`; keeps `Cancel` enabled except while `status === "pending"`; appends `ID ${row.id}` for lookalike rows (normalizing `undefined`/`""`/whitespace); shows `Unavailable` pill + `reason` on disabled rows; restores focus to the first enabled radio when `Clear selection` unmounts (and allows clearing ineligible pre-selected `selectedId`); filters `null`/`undefined` entries and deduplicates colliding React keys; preserves `primary-container` highlight with dashed border on selected+locked rows (`stale`/`pending`/`offline`/`readOnly`); separates inner split card and unselected rows inside `.wt-modal` (`surface-container-low` + `outline-variant` border); uses phrasing-only `<label htmlFor>` sibling to `<input type="radio">` with full-row click overlay, logical CSS margins, and `@media (forced-colors: active)` fallback revealing native radio.
- [x] **`HistoricalSnapshotBackfillForm` (`src/workflow-ui/debt-history-goals/HistoricalSnapshotBackfillForm.jsx`)** — Added optional `submitLabel` (defaulting to `"Save past snapshot"` and falling back on empty string), `required` + hint on `"Source / note"`, `status === "stale"` lock & warning `StateNotice`, negative-net detection supporting both symbol- and currency-prefixed negatives (`/^\s*(?:[A-Z]{3}\s+)?[−-]/`), `"Liabilities unknown"` pill & incomplete-preview caption surfaced even when `netPreviewLabel` is empty, null/malformed prop guards for `draft`/`fieldErrors`/`currencies`, and currency-option inclusion when `draft.currency` is absent from `currencies`.
- [x] **Styles, exports & tests** — Updated `src/workflow-ui/debt-history-goals/debt-history-goals.css` (`.wt-ler-*` connected radio group, `.wt-modal` inner card/row separation, selected+disabled precedence, narrow-container amount reflow at `24rem`, forced-colors), exported `LoanExpenseReview` from `src/workflow-ui/index.js` (all existing named exports preserved), added `src/workflow-ui/debt-history-goals/LoanExpenseReview.test.js` (exact synthetic example from `docs/UI_CONTRACTS.md#loan-expense-review`, never used as component defaults), and expanded `src/workflow-ui/debt-history-goals/DebtHistoryGoals.test.js`.

### Required Core integration points (for Codex)

- Mount `LoanExpenseReview` inside a Core-owned `<Modal>` where loan payments match existing expenses (no `<Modal>` inside `LoanExpenseReview`). Supply preformatted split strings, candidate rows (`disabled` + `reason` for already-linked/ineligible rows), stale-list detection (`status="stale"`), `offline`, `readOnly`, and controlled `selectedId` / `onSelect` / `onConfirm` / `onCancel`.
- Pass `submitLabel="Review snapshot"` (or omit for default `"Save past snapshot"`) to `HistoricalSnapshotBackfillForm`; Core (`historyPreview`) owns final confirmation, same-day conflict detection, empty-source validation error message, unknown-liability `netMinor: null` handling (leave `netPreviewLabel=""` if incomplete), and persistence.

### Verification, accessibility & independent review

- **Independent UI Review (Gemini Hydrogen High, read-only)**: Verified contract checklist, ownership, and zero backend/math imports. Reported 2 code-level Blocking defects (selected+disabled CSS cascade wiping `primary-container`, flat/borderless cards & rows inside `.wt-modal`), 5 Medium defects (currency-prefixed negative net regex, focus loss on `Clear selection`, `"Liabilities unknown"` hidden when `netPreviewLabel` is empty, `null` prop guards, test coverage gaps), and 5 Low/polish notes. All Blocking, Medium, and practical Low items (lookalike `""`/`undefined` normalization, duplicate-key guard, clearing ineligible `selectedId`, empty `submitLabel` fallback, missing-currency option, logical radio margins) were fixed and re-verified. Pre-existing `Phase2PreviewGallery.jsx` whitespace diffs were left untouched and excluded from the Phase 3 patch.
- **Checks run (`docs/VERIFICATION.md#personal-use-checks` faster-agent-workflow scope)**:
  - `npx eslint src/workflow-ui/debt-history-goals src/workflow-ui/index.js`: **0 errors, 0 warnings** (after fixing initial `jsx-a11y/label-has-associated-control` error and after all Hydrogen review fixes).
  - `npm test -- --watchAll=false src/workflow-ui/debt-history-goals`: **2/2 suites passed, 8/8 tests passed** (`LoanExpenseReview.test.js`, `DebtHistoryGoals.test.js`).
  - **Offline Playwright + `@axe-core/playwright`** (`artifacts/v2/phase3-ui/Phase3Preview.html`, renders `LoanExpenseReview` inside real `.wt-modal` CSS plus stale+selected/pending and both `HistoricalSnapshotBackfillForm` states):
    - Blocked backend/live imports: `[]`; runtime/console/external request errors: `[]`.
    - Overflow across **`light`, `dark`, `amoled` at `320px` and `1440px`**: **0 overflow** (6/6).
    - **axe-core WCAG 2.1 AA**: **0 violations** across **`light`, `dark`, `amoled` at `320px` and `1440px`** (6/6).
    - **Keyboard navigation**: `ArrowDown` moves radio selection to `"row-b"`; clicking `"Clear selection"` restores focus to `"row-a"`.
  - **Inspected screenshots** (Git-ignored under `D:\Projects\WealthTracker-ui\artifacts\v2\phase3-ui\`): `1440-light-loan.png`, `1440-light-loan-stale.png`, `1440-light-history.png`, `320-light-loan.png`, `320-light-history.png`, `1440-dark-loan.png`, `1440-dark-loan-stale.png`, `1440-dark-history.png`, `1440-amoled-loan.png`, `1440-amoled-loan-stale.png`, `1440-amoled-history.png` — confirmed crisp `.wt-modal` surface separation, distinct selected+stale dashed `primary-container` state vs disabled `Unavailable` row, clean `320px` stacking, and readable negative-net / same-day warning / unknown-liability states across Light, Dark, and AMOLED.
  - **Not run in this UI-only pass** (per faster-agent-workflow scope): unfiltered `npm run lint`, full-suite `npm test`, `npm run build`, and `npm --prefix qa run check`.
- **UI-only handoff patch**: `artifacts/v2/phase3-ui/phase3-ui-only.patch` (includes tracked diffs with `--ignore-cr-at-eol` for `src/workflow-ui/debt-history-goals/debt-history-goals.css`, `src/workflow-ui/debt-history-goals/HistoricalSnapshotBackfillForm.jsx`, `src/workflow-ui/debt-history-goals/DebtHistoryGoals.test.js`, `src/workflow-ui/index.js`, and `docs/UI_PROGRESS.md`, plus new files `src/workflow-ui/debt-history-goals/LoanExpenseReview.jsx` and `src/workflow-ui/debt-history-goals/LoanExpenseReview.test.js`; excludes the 5 locally modified Core docs and pre-existing `Phase2PreviewGallery.jsx` whitespace diffs).
- **Remaining gaps / post-integration checks**:
  - Core integration wiring of `LoanExpenseReview` and `HistoricalSnapshotBackfillForm` review confirmation.
  - Minor optional polish from review: always-mounted live regions for `status` transitions and `48px` standalone `<input>` rect wrapper (row click target already exceeds `48px` via `::after`).
  - Integrated browser QA, Firestore emulator checks, Firefox/WebKit, real screen reader, RTL, forced-colors live browser check, and physical mobile device checks remain open post-integration.

*(Phase 3a above was committed locally on `dev/antigravity-ui` at `55ebf89` at the owner's request; the 5 Core docs, `Phase2PreviewGallery.jsx` whitespace diffs, and untouched CRLF-only files were excluded.)*

## Phase 3b UI — Cash Overlap, Dividend Receipts & Historical Review · UNCOMMITTED HANDOFF

- **Branch**: `dev/antigravity-ui` (baseline `55ebf89`; left uncommitted for Codex integration).
- **Ownership**: Strictly presentation-only under `src/workflow-ui/portfolio-review/`, `src/workflow-ui/index.js`, and `docs/UI_PROGRESS.md`. Zero Firebase, balance/dividend/FX math, persistence, network requests, routes, hooks, QA scripts, or `<Modal>` wrappers.

### Workflow checklist (Phase 3b UI — `docs/UI_CONTRACTS.md#phase-3-portfolio-review`)

- [x] **`CashOverlapComparison`** (`src/workflow-ui/portfolio-review/CashOverlapComparison.jsx`) — Read-only comparison for one active ledger account vs same-currency cash assets. NO writes, currency conversion, inclusion switches, mapping dropdown, or inferred ownership. Handles `comparison === null` / `undefined` / non-object (`Comparison unsupported`), `assets: []` (`No same-currency cash assets`), `requiresReview` / missing `differenceLabel` (`Difference requires review`), populated asset list (with duplicate-key guard), `loading`/`error`/`retry`/`offline`, and optional `onClose`.
- [x] **`DividendReceiptsPanel`** (`src/workflow-ui/portfolio-review/DividendReceiptsPanel.jsx`) — Controlled linked dividend receipt inspection for a single projected stock holding. Keeps `closedPosition` receipts inspectable after sale, blocks `Record dividend` on `identityBlocked`, `state !== "ready"`, `readOnly`, `disabled`, or `offline`, preserves numeric zero IDs (`row.id === 0`) for `Inspect`, disambiguates `Inspect` accessible names with label + date + amount, marks ineligible rows dashed with text + icon pills, and handles `empty`/`loading`/`error`/`retry`/`offline`.
- [x] **`HistoricalSnapshotReview`** (`src/workflow-ui/portfolio-review/HistoricalSnapshotReview.jsx`) — Controlled confirmation section (mounts inside Core-owned `<Modal>`) for `historyPreview`. Displays `date`, `currency`, `assetsLabel`, `liabilitiesLabel` (or `Unknown` when `liabilitiesUnknown` or `liabilitiesMinor === null`), `netLabel` (or `"Excluded from net trend (debt unknown)"`; negative-net check covers `netMinor < 0`, symbol- and currency-prefixed negatives, and parenthesized negatives), `source`, `sameDayCount > 0` append warning, `Incomplete` badge when `preview` is missing, and `stale`/`pending`/`error`/`offline`/`readOnly` states with `Edit draft`/`Cancel` kept enabled except while `status === "pending"`.
- [x] **Styles, exports & tests** — Added `src/workflow-ui/portfolio-review/portfolio-review.css` (logical CSS, `:where(.wt-modal)` surface separation preserving `@media (forced-colors: active)` `CanvasText` border precedence, `min-inline-size: 0` wrapping, `align-content: start`, matched `--type-title` money sizing), added `src/workflow-ui/portfolio-review/PortfolioReview.test.js`, and exported all 3 components from `src/workflow-ui/index.js`.

### Verification, accessibility & independent review

- **Independent UI Review (Gemini Hydrogen High, read-only)**: **0 Blocking defects**; reported 4 Medium (`Record dividend` enabled during `loading`/`error`, `comparison={undefined}` treated as empty, numeric `0` receipt ID hiding `Inspect`, `.wt-modal` specificity overriding forced-colors borders) and 6 Low/test notes. All 4 Medium and practical Low findings were fixed and re-verified.
- **Checks run (`docs/VERIFICATION.md#personal-use-checks` faster-agent-workflow scope)**:
  - `npx eslint src/workflow-ui/portfolio-review src/workflow-ui/index.js`: **0 errors, 0 warnings** (passed after all review fixes; final CSS-only font line edit untouched by ESLint).
  - `npm test -- --watchAll=false src/workflow-ui/portfolio-review`: **1/1 suite passed, 3/3 tests passed** (covering all review fixes including numeric `0` ID, `state="error"`, `comparison={undefined}`, `liabilitiesMinor: null`, `sameDayCount={1}`, `₹-25.00`, `readOnly`, `disabled`, `offline`).
  - **Offline Playwright + `@axe-core/playwright`** (`artifacts/v2/phase3b-ui/Phase3bPreview.html`): **0 overflow (6/6)**, **0 axe WCAG 2.1 AA violations (6/6)** across `light`, `dark`, and `amoled` at `320px` and `1440px`, `errors: []`, `blockedImports: []`.
  - **Inspected screenshots** (Git-ignored under `D:\Projects\WealthTracker-ui\artifacts\v2\phase3b-ui\`): `1440-light-cash.png`, `1440-light-div.png`, `1440-light-hist.png`, `320-light-cash.png`, `320-light-hist.png`, `1440-dark-cash.png`, `1440-dark-hist.png`, `1440-amoled-cash.png`, `1440-amoled-hist.png`.
  - **Not run in this pass** (per faster-agent-workflow UI-only scope): unfiltered `npm run lint`, full-suite `npm test`, `npm run build`, and `npm --prefix qa run check`.
- **UI-only handoff patch**: `artifacts/v2/phase3b-ui/phase3b-ui-only.patch` (includes tracked diffs with `--ignore-cr-at-eol` for `src/workflow-ui/index.js` and `docs/UI_PROGRESS.md`, plus new files under `src/workflow-ui/portfolio-review/`; excludes the 5 Core docs, `Phase2PreviewGallery.jsx`, and CRLF-only files).
- **Remaining integration gaps**: Core wiring to `compareCash.js`, `dividends.js` / `StockDividendDialog`, and `historyPreview.js` confirmation modal; post-integration browser QA, Firestore emulator, Firefox/WebKit, screen reader, RTL, live forced-colors, and physical device checks remain open.

*(Phase 3b above was integrated and committed on `dev/antigravity-ui` at `21929a6`, right after Phase 3 at `34e124f`.)*

## Phase 4 / P2 UI — Batch Activity, Geography, Scenarios & Asset Chooser · UNCOMMITTED HANDOFF

- **Branch**: `dev/antigravity-ui` (baseline `21929a6`; left uncommitted for Codex integration).
- **Ownership**: Strictly presentation-only under `src/workflow-ui/planning-tools/`, `src/workflow-ui/index.js`, and `docs/UI_PROGRESS.md`. Zero Firebase, parsing, duplicate math, CAGR/SIP/EMI/XIRR formulas, currency conversion, persistence, routes, hooks, QA scripts, or `<Modal>` wrappers.

### Workflow checklist (Phase 4 / P2 — `docs/UI_CONTRACTS.md#screen-contracts` rows 15, 25, 28, 34)

- [x] **`BatchActivityReviewPanel`** (`src/workflow-ui/planning-tools/BatchActivityReviewPanel.jsx`) — Paste/review trades or dividends preserving source order (`#0`, `#1`, …). Blocks duplicate/malformed/duplicate-ID rows from selection; preserves numeric `0` row IDs and `index: 0` in `Checkbox` `label`; wires `TabList` `role="tabpanel"` / `aria-labelledby`; locks mode tabs when `locked`; suppresses duplicate retry notices during `state="error"`; shows distinct read-only empty copy; supports `pending`/`stale`/`error`/`offline`/`readOnly`/`disabled` with `Cancel` kept enabled except while `pending`.
- [x] **`GeographyExposurePanel`** (`src/workflow-ui/planning-tools/GeographyExposurePanel.jsx`) — Read-only `All assets` / `Equity only` breakdown (`role="tabpanel"` / `aria-labelledby`). Keeps `Unknown / unassigned` exposure visible with warning notice and dashed card; preserves absent/empty `region.percent` (`null`, `""`, `" "`, `false`) as `—` rather than `0%`; hides `Unassigned` header pill during `loading`/`error`; guards empty `currency`; supports `loading`/`empty`/`error`/`retry`/`offline`.
- [x] **`ScenarioEstimatePanel`** (`src/workflow-ui/planning-tools/ScenarioEstimatePanel.jsx`) — Isolated what-if shell with explicit `"Estimates only — saved accounts, holdings, loans and goals are never modified here."` banner. Supports `incomplete`, `no_solution`, and `estimate` (`role="region"`, `--type-headline` result value, assumptions list), `SelectField`/`TextField`/`date` fields with unit labels, numeric `0` `activeScenarioId`, `status="error"` shown even with empty `fields`, `TabList` locked while `pending`/`disabled`, and read `state`/`errorMessage`/`onRetry`.
- [x] **`AssetTypeChooserPanel`** (`src/workflow-ui/planning-tools/AssetTypeChooserPanel.jsx`) — Searchable grouped type chooser distinguishing supported vs `"Not supported yet"` (disabled, dashed) vs `"Manual value"` compact pills. Preserves numeric `0` `item.id`, blocks missing `item.id`, deduplicates keys, disables `"Clear search"` when `disabled`, skips empty group headings, and supports `state`/`errorMessage`/`onRetry`/`offline`/`onCancel`.
- [x] **Styles, exports & tests** — Added `src/workflow-ui/planning-tools/planning-tools.css` (logical CSS, `justify-items: start` compact pills, `--type-headline`, `var(--motion-press-curve, var(--motion-fast))` valid transition shorthand, `prefers-reduced-motion` active transform suppression, `:where(.wt-modal)` + state-selector `forced-colors: active` `CanvasText` border precedence), added `src/workflow-ui/planning-tools/PlanningTools.test.js`, and exported all 4 components from `src/workflow-ui/index.js`.

### Verification, accessibility & independent review

- **Independent UI Review (Gemini Hydrogen High, read-only)**: Reported 4 **Blocking** defects (`region.percent` null/empty coerced to `0%`, missing `role="tabpanel"`/`aria-labelledby`, `forced-colors: active` specificity overwritten by `:where(.wt-modal)` / state selectors, unguarded `--motion-press-curve` breaking `transition`), 5 **Medium** defects (`TabList` active during `pending`/`locked`, numeric `0` `activeScenarioId`, missing `item.id` clickable, `status="error"` hidden when `fields` empty, optional read states on chooser/scenario panels), and 5 **Low**/test items. All Blocking, Medium, and practical Low findings (plus compact pill & headline polish) were fixed and re-verified.
- **Checks run (`docs/VERIFICATION.md#personal-use-checks` faster-agent-workflow scope)**:
  - `npx eslint src/workflow-ui/planning-tools src/workflow-ui/index.js`: **0 errors, 0 warnings**.
  - `npm test -- --watchAll=false src/workflow-ui/planning-tools`: **1/1 suite passed, 4/4 tests passed** (covering all review fixes).
  - **Offline Playwright + `@axe-core/playwright`** (`artifacts/v2/phase4-ui/Phase4Preview.html`): **0 overflow (6/6)**, **0 axe WCAG 2.1 AA violations (6/6)** across `light`, `dark`, and `amoled` at `320px` and `1440px`, `errors: []`, `blockedImports: []`.
  - **Inspected screenshots** (Git-ignored under `D:\Projects\WealthTracker-ui\artifacts\v2\phase4-ui\`): `1440-light-batch.png`, `1440-light-geo.png`, `1440-light-scenario.png`, `1440-light-chooser.png`, `320-light-batch.png`, `320-light-chooser.png`, `1440-dark-scenario.png`, `1440-dark-chooser.png`, `1440-amoled-scenario.png`, `1440-amoled-chooser.png`.
  - **Not run in this UI-only pass** (per faster-agent-workflow UI-only scope): unfiltered `npm run lint`, full-suite `npm test`, `npm run build`, and `npm --prefix qa run check`.
- **UI-only handoff patch**: `artifacts/v2/phase4-ui/phase4-ui-only.patch` (includes tracked diffs with `--ignore-cr-at-eol` for `src/workflow-ui/index.js` and `docs/UI_PROGRESS.md`, plus new files under `src/workflow-ui/planning-tools/`; excludes `Phase2PreviewGallery.jsx` whitespace diffs and CRLF-only files).
- **Remaining integration gaps**: Core adapters for pasted trade/dividend parsing, geographic region tagging & calculation, isolated scenario math (`CAGR`, `SIP`, `EMI`, `FD`, `XIRR`, `SWP`), and asset-type chooser wiring. Deferred commercial/multi-user/feedback rows (`37`, `38`, `40`) intentionally remain unbuilt. Post-integration browser QA, Firestore emulator, Firefox/WebKit, screen reader, RTL, live forced-colors, and physical device checks remain open.

*(Phase 4 above was integrated and committed on `dev/antigravity-ui` at `56d5a82`.)*

## Phase 5 / P2 UI — Specialist Assets, Preferences, Help & Forced-Colors Fixes · UNCOMMITTED HANDOFF

- **Branch**: `dev/antigravity-ui` (baseline `56d5a82`; left uncommitted for Codex integration).
- **Ownership**: Strictly presentation-only under `src/workflow-ui/specialist-assets/`, `src/workflow-ui/debt-history-goals/debt-history-goals.css`, `src/workflow-ui/portfolio-review/portfolio-review.css`, `src/workflow-ui/index.js`, and `docs/UI_PROGRESS.md`. Zero Firebase, unit-conversion math, persistence, billing/upgrade controls, fake remote delivery, or `<Modal>` wrappers.

### Workflow checklist (Phase 5 / P2 — `docs/UI_CONTRACTS.md#screen-contracts` rows 18, 19, 35, 39)

- [x] **`LongTermSavingsCard`** (`src/workflow-ui/specialist-assets/LongTermSavingsCard.jsx`) — Separates paid contributions/premiums from current valuation (`confirmed`/`estimated`/`unknown`) with independent `asOf` dates, dashed incomplete cards, numeric `0` IDs, collision-free fallback keys, disambiguated `Inspect` / `Update value` `aria-label`s, explicit `valuationStatus === "unknown"` masking (preserving `valueLabel` when status omitted), and full `loading`/`empty`/`error`/`retry`/`offline`/`readOnly`/`disabled` support.
- [x] **`ValuationBasisPanel`** (`src/workflow-ui/specialist-assets/ValuationBasisPanel.jsx`) — Keeps physical/digital metal weight, purity, units, purchase cost, recorded value, and valuation date explicit (`valued`/`manual`/`incomplete`); preserves numeric `0` IDs and `quantityLabel === 0`; collision-free fallback keys; disambiguated `aria-label`s; full `loading`/`empty`/`error`/`retry`/`offline`/`readOnly`/`disabled` support.
- [x] **`PreferencesAndChannelsPanel`** (`src/workflow-ui/specialist-assets/PreferencesAndChannelsPanel.jsx`) — Theme trigger, deduplicated display currency selector, hide-amounts `Switch`, and honest notification channel availability (`available`, `local_only`, `unavailable` — zero billing or fake remote delivery), wrapped in `StateView` with `state`/`errorMessage`/`onRetry`/`offline`/`disabled`/`readOnly`.
- [x] **`HelpAndInstallPanel`** (`src/workflow-ui/specialist-assets/HelpAndInstallPanel.jsx`) — Gates `Install app` strictly on `installable && !installed && !dismissed`; supports `installed`, `dismissed`, `pending`, `disabled`, `offline`/`offlineReady`, `updateReady` reload banner, and `SAFE_GUIDE_ICONS`-validated help topics (falling back cleanly to `"help"` instead of throwing in `Icon.jsx`).
- [x] **Forced-colors specificity fixes** — Updated `src/workflow-ui/debt-history-goals/debt-history-goals.css` and `src/workflow-ui/portfolio-review/portfolio-review.css` to wrap `.wt-modal` overrides in `:where(.wt-modal)` and re-declare matching `@media (forced-colors: active)` `CanvasText` border rules (matching `planning-tools.css` and `specialist-assets.css`).
- [x] **Styles, exports & tests** — Added `src/workflow-ui/specialist-assets/specialist-assets.css` and `src/workflow-ui/specialist-assets/SpecialistAssets.test.js`, and exported all 4 components from `src/workflow-ui/index.js`.

### Verification, accessibility & independent review

- **Independent UI Review (Gemini Hydrogen High, read-only)**: **0 Blocking defects**; reported 2 **Medium** (`guide.icon` unvalidated against `Icon.jsx`, missing `StateView`/`readOnly` on `PreferencesAndChannelsPanel`) and 6 **Low** items (disambiguated `aria-label`s, omitted `valuationStatus` masking `valueLabel`, duplicate `currencies` options, collision-free fallback keys, `dismissed`/`pending`/`disabled` on `HelpAndInstallPanel`, expanded tests). Also confirmed `:where(.wt-modal)` + `@media (forced-colors: active)` `CanvasText` precedence passes in all 3 stylesheets. All Medium and Low items were fixed and re-verified.
- **Checks run (`docs/VERIFICATION.md#personal-use-checks` faster-agent-workflow scope)**:
  - `npx eslint src/workflow-ui/specialist-assets src/workflow-ui/index.js`: **0 errors, 0 warnings**.
  - `npm test -- --watchAll=false src/workflow-ui/specialist-assets src/workflow-ui/debt-history-goals src/workflow-ui/portfolio-review`: **4/4 suites passed, 15/15 tests passed**.
  - **Offline Playwright + `@axe-core/playwright`** (`artifacts/v2/phase5-ui/Phase5Preview.html`): **0 overflow (6/6)**, **0 axe WCAG 2.1 AA violations (6/6)** across `light`, `dark`, and `amoled` at `320px` and `1440px`, `errors: []`, `blockedImports: []`.
  - **Inspected screenshots** (Git-ignored under `D:\Projects\WealthTracker-ui\artifacts\v2\phase5-ui\`): `1440-light-lt.png`, `1440-light-vb.png`, `1440-light-pref.png`, `1440-light-help.png`, `320-light-lt.png`, `320-light-help.png`, `1440-dark-pref.png`, `1440-dark-help.png`, `1440-amoled-pref.png`, `1440-amoled-help.png`.
  - **Not run in this UI-only pass** (per faster-agent-workflow UI-only scope): unfiltered `npm run lint`, full-suite `npm test`, `npm run build`, and `npm --prefix qa run check`.
- **UI-only handoff patch**: `artifacts/v2/phase5-ui/phase5-ui-only.patch` (includes tracked diffs with `--ignore-cr-at-eol` for `debt-history-goals.css`, `portfolio-review.css`, `src/workflow-ui/index.js`, and `docs/UI_PROGRESS.md`, plus 6 new files under `src/workflow-ui/specialist-assets/`; excludes `Phase2PreviewGallery.jsx` whitespace diffs and CRLF-only files).
- **Remaining integration gaps**: Core adapters for long-term savings valuation dates, metals/property unit bases, preferences/hide-amounts persistence, and `ShellStatus` install/update callbacks. Every personal-use UI component across Phases 1–5 (excluding deferred rows `37`, `38`, `40`) now exists under `src/workflow-ui/`. Post-integration browser QA, Firestore emulator, Firefox/WebKit, screen reader, RTL, live forced-colors, and physical device checks remain open.

*(Phase 5 above was committed locally on `dev/antigravity-ui` at `fa71d29`.)*

## Phase 6 UI — Repository-Wide CSS/JSX Audit, `Icon` Fallback & Full Build Gate · Integrated in Phase 6

- **Branch**: `dev/antigravity-ui` (UI audit baseline `fa71d29`, combined on `93ec2ba`. See [combined checks](VERIFICATION.md#phase-6-verification)).
- **Changed / added files**:
  - `src/design-system/Icon.jsx` — falls back cleanly to `help` when given an unknown or missing icon name instead of throwing `TypeError: Cannot read properties of undefined (reading 'replace')`.
  - `src/design-system/Icon.test.js` — new unit test verifying valid symbol rendering and safe `help` fallback for unknown/`undefined` names (dynamically mocks `Icon.jsx`'s SVG specifiers without modifying `package.json`).
  - `docs/UI_PROGRESS.md` — this audit and full-gate verification record.
- **Recursive static audit (all 44 `src/**/*.css` files & `src/workflow-ui/**/*.jsx`)**:
  - **Physical CSS properties** (`margin/padding/border-left/right`, `text-align: left/right`): **0 found**.
  - **Hardcoded colors** outside `src/styles/variables.css`, `src/background.css` fallbacks, and `modal.css` scrim: **0 found**.
  - **`<Checkbox aria-label=...>` prop misuse**: **0 found**.
  - **`<TabList>` consumers**: all 4 (`CategoryManagerPanel`, `BatchActivityReviewPanel`, `GeographyExposurePanel`, `ScenarioEstimatePanel`) wire `role="tabpanel"` / `aria-labelledby`.
  - **Low-opacity text checks**: only muted labels on high-contrast containers (`.88`), disabled states (`.55`–`.6`), and progress segments (`.72`).
- **Full repository-wide verification**:
  - `npm run lint` (`eslint src`): **0 errors, 0 warnings**.
  - `npm test -- --watchAll=false`: **101/101 suites passed, 1,018/1,018 tests passed** (`10.641s`).
  - `npm run build` with external `BUILD_PATH` (`...\scratch\wt-build-p6`): **passed** (`vite build` + `postbuild` shell worker; existing chunk-size warning for `main` > 500 kB; tracked `build/` untouched).
  - Browser QA (`npm --prefix qa run check`) and Firestore emulator were not re-run in this audit/fallback pass.
- **UI-only handoff patch**: `artifacts/v2/phase6-ui/phase6-ui-only.patch` (3 files; excludes `Phase2PreviewGallery.jsx` whitespace diffs and CRLF-only files).
- **Remaining open checks (release gate)**: integrated browser QA (`npm --prefix qa run check`), Firestore emulator suite, Firefox/WebKit, real screen reader, RTL live pass, live forced-colors check, physical mobile checks, and live provider verification.

*(Phase 6 above was committed locally on `dev/antigravity-ui` at `5497f06`, right after Codex's Phase 5 integration commit `93ec2ba`.)*

## Phase 7 UI — Cross-Matrix RTL, Forced-Colors, 200% Text & `Icon` High-Contrast Fix · UNCOMMITTED HANDOFF

- **Branch**: `dev/antigravity-ui` (baseline `5497f06`; left uncommitted for Codex integration).
- **Changed files**:
  - `src/design-system/Icon.jsx` — added `forcedColorAdjust: "none"` on the SVG-masked `<span>` so `backgroundColor: "currentColor"` stays visible in Windows High Contrast / `forced-colors: active` instead of being stripped to `Canvas` (blank gap inside pills, buttons, and notices).
  - `src/design-system/Icon.test.js` — asserts `forcedColorAdjust === "none"` alongside known symbol rendering and `help` fallback.
  - `docs/UI_PROGRESS.md` — this Phase 7 verification record.
- **Live Playwright cross-matrix verification (`artifacts/v2/phase7-ui/Phase7Preview.html`, 13 Phase 3–5 panels)**:
  - **7-width overflow sweep** (`320, 375, 412, 768, 1024, 1440, 1920 px`): **0 overflow (7/7)**.
  - **200% text scaling** (`320px` and `1440px`): **0 overflow (2/2)** (`320 === 320`, `1440 === 1440`).
  - **RTL (`dir="rtl"`)**: **0 overflow** at `320px` and `1440px`; **0 axe WCAG 2.1 AA violations** at `1440px`. Visually inspected `1440-rtl-loan.png` and `1440-rtl-lt.png` — logical grids, radios, buttons, and LTR money values mirrored cleanly.
  - **Live `forced-colors: active` inside `.wt-modal`**: confirmed `1px solid rgb(0, 0, 0)` (`CanvasText`) on all found containers/cards/rows (`loan-card`, `cash-card`, `cash-row`, `rev-card`, `pt-card`, `sp-card`; fixture had selected + disabled loan rows only). Re-inspected `1440-forced-colors-loan.png` and `1440-forced-colors-cash.png` after the fix — every icon (`Link existing`, `Unavailable`, `Past entry`, `Review needed`, `Difference requires review`, `Closed position`, `Record dividend`) now renders crisp and visible.
  - **Reduced motion**: `transitionDuration: "1e-05s"`.
  - **Runtime & boundary checks**: unknown icon key `"unknown-fallback-check"` rendered cleanly with `errors: []`, `blockedImports: []`.
- **Checks run**:
  - `npx eslint src/design-system/Icon.jsx src/design-system/Icon.test.js`: **0 errors, 0 warnings**.
  - `npm test -- --watchAll=false src/design-system/Icon.test.js`: **1/1 suite passed, 1/1 test passed**.
  - Not re-run in this pass: full-suite `npm test`, `npm run build`, `npm --prefix qa run check`, and Firestore emulator suite.
- **UI-only handoff patch**: `artifacts/v2/phase7-ui/phase7-ui-only.patch` (3 files; excludes `Phase2PreviewGallery.jsx` whitespace diffs and CRLF-only files).
- **Remaining release-gate checks**: integrated `npm --prefix qa run check`, Firestore emulator suite, Firefox/WebKit, real screen reader, physical mobile devices, and live provider verification.

*(Phase 7 above was committed locally on `dev/antigravity-ui` at `820479c`.)*

## Integrated browser QA run (`npm --prefix qa run check` at `820479c`)

The following is a historical UI branch report. The [combined run](VERIFICATION.md#phase-6-verification) passed after isolating workspace storage. Phase 7 and 8 handoffs are integrated.

- **Passed before `qa/appearance.cjs`:**
  - Account review (8 widths): **42 scans passed**.
  - Selection (`390`, `1440`, `320-text`, `640-short`, `2x-zoom`, `4x-zoom`): **18 scans passed**.
  - Controls (`390 light`, `1440 dark`, `320 amoled`, `768 light`): **20 scans passed**.
  - Navigation (`390 light`, `1440 dark`, `320 amoled`, `768 light`): **8 scans passed**.
  - Sync: **90 scans passed**.
  - Finance: **162 scans passed**.
  - **Total passed:** **340 scans** across all 6 integrated suites (`8m35s`).
- **Single failure (Codex-owned `qa/` state leak, NOT a UI defect):**
  - `AssertionError [ERR_ASSERTION]: 4 !== 0` at `qa/appearance.cjs:45` (`localStorage.length === 0` after closing `Appearance` with `Escape`).
  - **Root cause:** `qa/finance.cjs:56-60` (privacy switch test added in Phase 5) clicks `Apply` inside the `Appearance` dialog in the shared browser context, persisting 4 theme/privacy keys to `localStorage`; `qa/finance.cjs:1010` only calls `localStorage.removeItem("wealthtracker.theme.mode")`, leaving 4 keys behind when `qa/visual-check.cjs:343` invokes `checkAppearance`.
  - **Fix requested from Codex (`qa/` is Codex-owned):** Clear all theme/privacy keys written by `Apply` (e.g., `localStorage.clear()`) at `qa/finance.cjs:1010` (or reset the origin before `checkAppearance`).
- **Inspected live integrated screenshots** (`artifacts/v2/current/`): `1440-Rebalance.png`, `320-Rebalance.png`, `1440-LongBalances.png`, `1440-LoanEditor.png`.

*(QA log above was committed locally on `dev/antigravity-ui` at `9cdf7ad`.)*

## Phase 8 UI — Firefox + WebKit Cross-Browser QA & Loan Split / RTL Fieldset Fix · UNCOMMITTED HANDOFF

- **Branch**: `dev/antigravity-ui` (baseline `9cdf7ad`; left uncommitted for Codex integration).
- **Changed files**:
  - `src/workflow-ui/debt-history-goals/debt-history-goals.css` — added `@container (min-width: 18rem) and (max-width: 34rem)` `2×2` grid on `.wt-dhg-split` (fixes orphaned `Total payment` row inside narrow modals), switched `.wt-ler-fieldset` from `display: grid` to `display: block` with `max-inline-size: 100%`, and constrained `.wt-ler-legend` (`box-sizing: border-box; inline-size: 100%; max-inline-size: 100%; overflow-wrap: anywhere;`) to avoid WebKit/Safari's cached-width `<legend>` RTL resize bug.
  - `docs/UI_PROGRESS.md` — this cross-browser verification record.
- **Live integrated screenshots additionally inspected** (`artifacts/v2/current/`): `1440-CashComparison.png`, `1440-LoanMatch.png`, `320-LoanMatch.png`, `1440-SnapshotReview.png`, `1440-TransferCorrection.png`, `1440-ContributionReview.png`, `1440-ValuationBasis.png`, `320-ValuationBasis.png`, `1440-LinkedDividends.png`.
  - Minor Core-owned layout notes for Codex (not edited by UI): `Rebalance` displays ungrouped `INR 12000000000045.45`; `TransferCorrectionDialog` places `Edit draft` / `Apply correction` inside the scrollable body instead of the `Modal` footer `actions` slot; `ContributionReviewDialog` places the instrument name end-aligned beside the start-aligned percentage/amount.
- **Cross-browser verification (Chrome + Firefox `1589` + WebKit `2413` on all 13 Phase 3–5 panels)**:
  - **Chrome (`artifacts/v2/phase7-ui/Phase7Preview.html`)**: 0 overflow across `320–1920 px` (7/7), `200%` text scaling (`320`, `1440`), `dir="rtl"` (`320`, `1440`), 0 axe WCAG 2.1 AA violations, live `forced-colors: active` `1px solid rgb(0, 0, 0)` + visible icons, reduced motion `1e-05s`, `errors: []`.
  - **Firefox `1589`**: 0 overflow across `320`, `768`, `1440`, `200%` text scaling (`320`, `1440`), `dir="rtl"` (`320`: `320 <= 320`), 0 axe WCAG 2.1 AA violations, `errors: []`. Inspected `artifacts/v2/cross-browser/firefox-1440-loan.png`.
  - **WebKit `2413`**: 0 overflow across `320`, `768`, `1440`, `200%` text scaling (`320`: `312 <= 320`, `1440`: `1432 <= 1440`), `dir="rtl"` (`320`: `312 <= 320`), 0 axe WCAG 2.1 AA violations, `errors: []`. Inspected `artifacts/v2/cross-browser/webkit-1440-loan.png`.
  - `npx eslint src/workflow-ui/debt-history-goals`: **0 errors, 0 warnings**.
  - `npm test -- --watchAll=false src/workflow-ui/debt-history-goals`: **2/2 suites passed, 8/8 tests passed**.
- **UI-only handoff patch**: `artifacts/v2/phase8-ui/phase8-ui-only.patch` (2 files; excludes `Phase2PreviewGallery.jsx` whitespace diffs and CRLF-only files).
- **Remaining release-gate checks (outside UI-owned scope)**: Codex's `qa/finance.cjs:1010` `localStorage` cleanup so `npm --prefix qa run check` clears `checkAppearance`, Firestore emulator suite, real screen reader testing, physical mobile device testing, and live provider verification.

## Final Accessibility, Mobile Usability & Responsive Validation (`083ec37`) · Phase 9 handoff

- **Branch / baseline**: `dev/antigravity-ui` at `083ec37`. The combined phase also raises the skip link to the shared target size.
- **Changed files**:
  - `src/design-system/components/finance.css` — added `.wt-finance > .wt-form-actions { justify-content: flex-start; }` and `@container (max-width: 30rem) { .wt-finance > header > .wt-form-actions { justify-content: flex-start; } }` so page-level action rows (e.g., `Browse accounts`, `All transfers`) and wrapped narrow-screen header buttons (`Add bank account`, `Add account`) align to the start edge instead of floating right, while preserving end-aligned modal/form footers.
  - `docs/UI_PROGRESS.md` — this validation summary.
- **Automated headless Chrome verification (synthetic fixtures, network isolated, `errors: []`, `blocked: []`)**:
  - **Keyboard skip link**: first `Tab` focus lands on `Skip to content` (`<a href="#section-content">`).
  - **All 11 live routes** (`Dashboard`, `Assets`, `Liabilities`, `Net Worth`, `Income`, `Expenses`, `Insights`, `Accounts`, `Goals`, `Allocation`, `Import`) at `390×844` (touch/mobile) and `1440×900` (desktop): **22/22 scans** passed with **0 horizontal overflow**, **`<main>` and `<nav>` present**, **single `<h1>`**, **0 skipped headings**, **0 axe WCAG 2.1 AA violations**, and **all interactive controls `>= 44×44 px`** except the skip link (`43 px` tall; Codex-owned, noted below).
  - **Mobile bottom-dock clearance**: **0 overlapped content controls** on `390×844` and `320×568` (`Dashboard`, `Expenses`, `Import`); `BottomTabbar` sits outside `<Scroll>` in the flex column (`y: 482..558` at `320×568`). `Sidebar` `<nav>` scrolls vertically (`overflowY: auto`) in short landscape viewports (`844×390`).
  - **9-viewport responsive sweep (`Dashboard`)**: **9/9 widths** (`320×568`, `360×800`, `390×844`, `412×915`, `768×1024`, `1024×768`, `1440×900`, `1920×1080`, `844×390` landscape) had **0 horizontal overflow**.
  - **Light, dark & pure black (`amoled`) themes** (`390×844` touch, `reducedMotion: "reduce"` across `Dashboard`, `Expenses`, `Accounts`, `Import`): **12/12 scans** passed with **0 overflow** and **0 axe violations**.
  - **`200%` text scaling (`html { font-size: 200% }`)**: `320×568` (`Dashboard`, `Accounts`) and `1440×900` (`Dashboard`, `Accounts`) passed with **0 overflow** and **0 axe violations** under `reducedMotion: "reduce"` (an initial unreduced run flagged `.wt-panel:nth-child(1) > h2` `color-contrast` mid-transition right after route switch; verified `rgb(24,29,24)` on `rgb(241,245,237)` with `0` violations once settled under `reducedMotion: "reduce"`).
  - **Populated `Accounts` check (post-CSS fix)** (`320×568` light `100%` & `200%`, `390×844` light/dark/amoled, `1440×900` light): **6/6 passed** with `hasError: false`, **0 overflow**, **0 small touch targets (`smallTargets: []`)**, **0 axe violations**.
- **Visually inspected captures** (`artifacts/v2/final-review/`, ignored from Git):
  - `320-Dashboard.png`, `412-Dashboard.png`, `768-Dashboard.png`, `1024-Dashboard.png`, `1440-Dashboard.png`, `1920-Dashboard.png`, `844x390-Dashboard.png`, `1440-Dashboard-200pct.png`
  - `390-Dashboard-light.png`, `390-Dashboard-dark.png`, `390-Dashboard-amoled.png`
  - `390-Expenses.png`, `390-Import.png`
  - `320-Accounts-populated.png`, `390-Accounts-populated-light.png`, `390-Accounts-populated-dark.png`, `390-Accounts-populated-amoled.png`, `1440-Accounts-populated.png`, `320-Accounts-populated-200pct.png`
  - Note: in `320-Accounts-populated-200pct.png`, the header brand text truncates gracefully (`Weal...`) without overflow and the sub-tab strip scrolls horizontally.
- **Minor Codex-owned observations (NOT edited by UI)**:
  - `src/components/layout/AppShellStyles.jsx` (`SkipLink`): rendered height is `43 px` (`1 px` shy of `44 px` touch target); consider `minBlockSize: "var(--target)"`.
  - `src/features/accounts/book.js` (`display`) / `Expenses` summary formatting: populated `Accounts` displays ungrouped decimals (`124875.00`, `INR 39875.00`) and `Expenses` displays single trailing decimal (`₹5,450.5`, `+₹59,549.5`) instead of two-decimal currency formatting.
- **Remaining manual-only validation (outside headless Playwright)**:
  - Physical mobile devices (touch feel, software keyboard resize, OS safe-area/notch insets), native screen readers (NVDA/JAWS/VoiceOver/TalkBack), native OS High Contrast mode, native PWA installation flow, and live quote provider verification.
