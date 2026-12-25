# Antigravity UI progress

Read [the assignment](AGENT_COORDINATION.md) and [UI contracts](UI_CONTRACTS.md).

- [x] Audit shared controls and Assets with synthetic records (read-only code audit; browser screenshots skipped per component-tests-only scope).
- [x] Document the first reproducible issue and test the fix.
- [ ] Independently review keyboard, motion, narrow and desktop layouts across all three themes (read-only code review completed for the `TabList` slice; live browser verification across narrow/desktop widths and light/dark/AMOLED themes remains open).

For each slice record branch, implementation commit, changed files, reproduction steps, local screenshot paths, checks, outstanding issues and contract requests. Keep user data out of evidence.

## Slice 1 · Read-only audit and `TabList` keyboard focus fix

- **Branch**: `dev/antigravity-ui` (base `48d8faf`, local commit only — not pushed).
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
1. **`src/design-system/components/records.css` & `Records.jsx` (responsive card layout)**: At `@container (max-width: 48rem)`, `.wt-record-table[data-editable="true"] tbody tr` hardcodes `auto minmax(0, 1fr) auto` assuming both `onDelete` and `onEdit` exist. For `(onEdit && !onDelete)` the middle column sits empty while `th` shrinks to `auto`; for `(onDelete && !onEdit)` the checkbox sits alone centered on row 1 above `th`. At `@container (max-width: 19rem)`, `data-editable="true"` assumes two actions in row 1. Current callers pass either both or neither, so this is latent until a single-action table is added.
2. **`src/design-system/components/Controls.jsx` (`Progress`)**: `Math.min(100, Math.max(0, value))` yields `NaN` for non-finite values (`NaN`, `undefined`, non-numeric strings), emitting invalid `aria-valuenow` and `inlineSize: "NaN%"`. Note: `Liabilities.jsx` already guards `loan.principal > 0`, so this is a component-level guard gap.
3. **`src/design-system/components/controls.css` (`Switch`)**: Unlike `Checkbox` (`checkbox.css`), `Switch` has no `@media (forced-colors: active)` fallback while `.wt-overlay` stays `opacity: 0` and checked `.wt-track` sets `border-color: transparent`. Also uses physical `translateX(20px)` / `translateX(-20px)` with `:dir(rtl)` and physical `width`/`height` on `.wt-track > span`.
4. **`src/design-system/components/choice-menu.css` & `ChoiceMenu.jsx`**: `.wt-menu` sets `border: 0` without a transparent border or `forced-colors` outline. In `move()`, if `document.activeElement` is the menu container itself (`index === -1`), `ArrowUp` skips the last enabled item.
5. **`src/design-system/components/modal.css`**: `.wt-modal` uses `border: none` without a `forced-colors` outline/border.
6. **`src/design-system/components/tabs.css`**: Tab button `min-block-size` is `44px` rather than `var(--target)` (`48px`).
7. **`src/design-system/components/Tabs.jsx` (minor, from independent review)**: `move()` does not skip modifier-key chords (`altKey`/`ctrlKey`/`metaKey`), and derives step offset from `focusIndex` (controlled `active`) rather than the focused DOM element. In `Tabs.test.js`, optional additions include LTR last-to-first wrap (`2 -> 0`), unrelated key `defaultPrevented === false`, `id`/`aria-controls` assertions, and dispatching `Home`/`End` on the currently focused button.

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
