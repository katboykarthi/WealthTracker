# Antigravity UI progress

Read [the assignment](AGENT_COORDINATION.md) and [UI contracts](UI_CONTRACTS.md).

- [x] Audit shared controls and Assets with synthetic records (read-only code audit; browser screenshots skipped per component-tests-only scope).
- [x] Document the first reproducible issue and test the fix.
- [ ] Independently review keyboard, motion, narrow and desktop layouts across all three themes (read-only code review completed for the `TabList` slice; live browser verification across narrow/desktop widths and light/dark/AMOLED themes remains open).

For each slice record branch, implementation commit, changed files, reproduction steps, local screenshot paths, checks, outstanding issues and contract requests. Keep user data out of evidence.

## Slice 1 · Read-only audit and `TabList` keyboard focus fix

- **Branch**: `dev/antigravity-ui` (base `48d8faf`, implementation commit `279dd09` — local commit only, not pushed).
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
1. ~~`src/design-system/components/records.css` & `Records.jsx` (responsive card layout)~~ — resolved in Slice 3.
2. ~~`src/design-system/components/Controls.jsx` (`Progress` non-finite value guard)~~ — resolved in Slice 2 (`Meter` raw `{percent}{suffix}` text display note still open if a caller ever passes non-finite text).
3. ~~`src/design-system/components/controls.css` (`Switch` forced-colors fallback & logical thumb size)~~ — resolved in Slice 2 (CSS `translateX` / `:dir(rtl)` retained as web has no logical `translateInline()`; browser forced-colors check pending).
4. **`src/design-system/components/choice-menu.css` & `ChoiceMenu.jsx`**: `.wt-menu` sets `border: 0` without a transparent border or `forced-colors` outline. In `move()`, if `document.activeElement` is the menu container itself (`index === -1`), `ArrowUp` skips the last enabled item.
5. **`src/design-system/components/modal.css`**: `.wt-modal` uses `border: none` without a `forced-colors` outline/border.
6. **`src/design-system/components/tabs.css`**: Tab button `min-block-size` is `44px` rather than `var(--target)` (`48px`).
7. **`src/design-system/components/Tabs.jsx` (minor, from independent review)**: `move()` does not skip modifier-key chords (`altKey`/`ctrlKey`/`metaKey`), and derives step offset from `focusIndex` (controlled `active`) rather than the focused DOM element. In `Tabs.test.js`, optional additions include LTR last-to-first wrap (`2 -> 0`), unrelated key `defaultPrevented === false`, `id`/`aria-controls` assertions, and dispatching `Home`/`End` on the currently focused button.
8. **`src/design-system/components/Finance.jsx` (`Meter`, minor, from independent review)**: Still renders raw `{percent}{suffix}` text (e.g. `"NaN%"` if passed a non-finite value) and coerces booleans via `Number(percent)` before reaching `Progress` (no current caller passes booleans).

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
