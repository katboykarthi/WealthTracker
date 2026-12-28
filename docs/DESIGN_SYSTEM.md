# WealthTracker design system

The [Essentials source map](ESSENTIALS.md) records the native references. The web controls use React, HTML and CSS. Open `/#design-system` directly on the development server, or append `#design-system` to the local app URL and reload. This gallery is loaded only by a development build. It renders examples without mounting the tracker or starting its cloud sync hook.

## Designing from workflows

Use the [desktop review](WORKFLOWS.md#desktop-workflow-map) to identify user decisions, required inputs and visible outcomes. Develop the presentation from WealthTracker’s own navigation, Material 3 Expressive tokens and accessible controls. Keep reference images out of product assets, visual regression baselines and fixtures. Write fresh labels and help, use the project’s licensed symbols or original icons, and keep WealthTracker naming and branding. Do not reproduce another product’s distinctive layout, artwork, copy, marks or code.

These are proposed layouts for further work. Existing screens and controls remain in place.

| Task | WealthTracker design direction | Narrow layout and feedback |
|---|---|---|
| Enter a payment from an account | Start from the selected account’s actions. Put amount and date first, then show the chosen account and its projected balance in a `FinancialRow`. Offer a clear way to leave it unlinked. | Use one `BottomSheet` with a visible title and action. Keep the full account label and currency visible when the amount wraps. Return focus to the trigger on cancellation. |
| Understand a spending limit | Extend the existing Monthly plan with a total and a selectable category breakdown. Open the contributing entries with the same month and currency. | Use a labeled `Meter` and a signed amount. Distinguish no limit, no spending and an excess in text. Keep the month when returning. |
| Review a holding | Keep value, cost coverage and quote date together. Offer trade history and receipt entry from the holding. Reveal instrument-specific inputs when relevant. | Use `RecordBrowser` cards with the same actions as the table. Show why a price needs review and keep a manual value visible during lookup failure. |
| Correct or import records | Present the source, selected records and effect on balances before the final action. Keep skipped rows and warnings inspectable. | Stack summaries ahead of row details. Separate a reversible posting from permanent deletion. Retain review choices after a recoverable error. |

For example, an account entry could use **Log a payment** as its title, **Balance after posting** for the computed amount and **Keep unlinked** for the alternative. Use the local wallet symbol alongside a text label. For a missing quote, keep the saved valuation in view and explain **Showing your saved price** next to the retry action. These are draft strings for WealthTracker.

Use fresh synthetic examples for empty, populated, filtered, unavailable and pending states. Verify readable amounts, keyboard focus, reduced motion and theme contrast in WealthTracker. A desktop reference cannot establish mobile behavior.

### Payment review layout

Keep the current WealthTracker destination and selected period in view. Put amount and date first, followed by an optional account choice. On wide screens place a compact balance calculation beside the draft. On phones put it directly above confirmation in reading order. Use tabular numerals and an explicit currency. Pair each change with words and a sign so color is redundant.

When no account is chosen, explain that only the spending report changes for an expense. When linked, show opening balance, signed change and resulting balance together. For transfers show one line per account and both currencies. Announce recalculation politely after a valid edit. On failure retain input and focus the first invalid field. Return focus to the initiating control on cancellation.

Review at 320 CSS pixels and desktop width with keyboard navigation, enlarged text, reduced motion and all three surface themes. Use synthetic fixtures. Check asset licenses independently. Functional comparison provides no guarantee of copyright clearance.

## Appearance

Open the palette button on an entry screen or in the workspace. Changes preview across the page. Apply saves them, Cancel, Escape, the close button and an outside click discard them. Reset previews the defaults and still needs Apply. A storage failure leaves a session-only selection with a warning.

- `src/design-system/theme/preferences.js` reads the original `wealthtracker.theme.` keys for mode, accent and customAccent and adds systemFont. Existing presets retain their names. Invalid values fall back to System, Sage and the bundled font. Only a six-digit sRGB hex value with an optional leading hash is accepted.
- `ThemeProvider.jsx` owns the committed preference and one preview. It observes system color changes only in System mode. `palette.js` uses [Material Color Utilities](https://github.com/material-foundation/material-color-utilities) HCT tonal palettes. Version 0.3.0 is pinned because importing 0.4.0 in the local Node runtime failed with an unresolved dynamic_color module. No package in node_modules was patched.
- The scheme uses the seed hue with chromas 36, 16, 24, 6 and 8 for primary, secondary, tertiary, neutral and neutral variant. Tertiary rotates by 60 degrees. Low chroma seeds give neutral UI surfaces. Light and dark foreground tones are 34 and 82 to keep accent labels readable. AMOLED keeps the base black and separates raised containers. Success, error, warning and information have stable hues. Chart colors rotate around the seed. Pair color with labels, signs or icons.
- Use `--md-sys-color-on-<role>` on its corresponding role and `--md-sys-color-on-<role>-container` on containers. Legacy aliases in `src/styles/variables.css` point to the same roles. Contrast tests use relative luminance and the [WCAG text contrast criterion](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html). Tests also check at least 3 to 1 for outlines and chart colors on their target surfaces.
- `src/features/settings/appearance` handles the native picker, hex field and optional image. PNG, JPEG or WebP files up to 10 MiB are decoded locally. A canvas samples at most 96 by 96 pixels. Celebi quantization and scoring select a seed with a dominant-color fallback for neutral images. Transparent images without visible pixels are rejected. A newer request, reset or dismissal supersedes a pending decode. No image or filename is saved. The browser still has to decode the source image before sampling it.
- The default typeface is the bundled Roboto Flex Latin weight axis with system fallback for missing glyphs. The device font is an option. Use the display, headline, title, body, label, caption and money tokens from `variables.css`. Mark amounts with `.money` for tabular numerals. [Font license](../public/third-party/roboto-flex.txt), [color utilities license](../public/third-party/material-color-utilities.txt) and [symbol notices](../public/third-party/material-symbols.txt) are included with the build.

## Components

| Source under src/ | Use and behavior |
|---|---|
| design-system/Icon.jsx | Local Material Symbols Rounded masks. Supply an accessible name on the parent control. Filled icons mark active destinations. |
| design-system/components/Controls.jsx | Button, IconButton, ConnectedGroup, Switch, TextField, SelectField, ChoiceGroup, Slider and determinate Progress. Native radio and checkbox inputs retain keyboard behavior and focus rings. Groups have 24 px outside corners and 2 px gaps. |
| design-system/components/Checkbox.jsx | A controlled native checkbox with a 48 px target, a visible label or standalone accessible name, a disabled state and an optional mixed state. Use Switch for settings. |
| design-system/components/Modal.jsx | Mount while open. Native modal dialog with accessible title, close control, focus restoration, outside dismissal and scrollable body. BottomSheet docks at the bottom below 601 px. A visible close button and Escape dismiss it. Set `contentLabel` on text-only scrollable bodies such as long deletion lists so a keyboard user can focus and scroll the region. Drag dismissal remains open. |
| design-system/components/Tabs.jsx | One keyboard stop per group. Arrow keys wrap, Home and End select the endpoints. Provide the matching panel ID and label it with the active tab ID. |
| design-system/components/FinancialRow.jsx | Pairs a symbol, label, optional supporting copy and a tabular amount. Used for summaries and cash flow. Long amounts can use a separate line on narrow screens. |
| design-system/components/Finance.jsx | FinancePage, Summary, Meter and EmptyState provide the page heading and action, connected balances, labeled progress and empty views. |
| design-system/components/Records.jsx | RecordBrowser provides labeled search, type filters and sorting. Records uses one set of column definitions for desktop tables and narrow cards. Ten records per page, mixed-state selection, review before permanent deletion and cancellation by Escape. Changing filters, sort or reporting period clears selection. |
| design-system/components/ChoiceMenu.jsx | A single-choice popover for short lists of actions such as sort orders. The button shows the current choice. Items expose their checked state. Browsers without popovers get a native SelectField. Use the existing SelectField for form values and grouped options. |
| design-system/components/Chips.jsx | FilterChip toggles a condition and shows a check mark when pressed. InputChip removes an entered value. Supply an accessible removal label that includes the value. Both buttons wrap long text and use the shared 48 px target. |
| design-system/components/OverlayHistory.js | Menus and dialogs register a dismissal callback in the mounted workspace. Back closes the overlay first. No option label or record details enter the history state. |
| design-system/components/TrendChart.jsx | A shared Recharts view for snapshots and cash flow. Use semantic series colors, a text description, full values on hover, and a corresponding Records table or link to history. Honors reduced motion. |
| components/layout | One destination list for the mobile dock below 768 px, compact rail at 768–1023 px and wide rail from 1024 px. Manual rail overrides are kept per width class while mounted. The mobile scroll region ends above the dock. |
| features/auth | Shared login, progress, configuration, recovery and onboarding layout. The inline wallet artwork is original. The WealthTracker name and Pages path stay unchanged. |
| pages/Dashboard | Responsive summary, three keyboard views, themed charts, snapshot dialog, asset type sheet and goal progress. Holdings and cash flow use the shared Records table. |

## Menus and list filters

- Open **Sort by** with Enter, Space or a pointer to focus the selected item. Down and Up on the button open at the first and last enabled choices. Inside the menu, Up and Down wrap, Home and End move to the endpoints, and typing finds a matching prefix. Disabled options are skipped. Enter or Space selects. Escape and browser Back dismiss the menu and restore trigger focus. Tab moves on and Shift+Tab returns to the trigger.
- Menus use the available viewport above or below the trigger and can scroll independently. The popover renders above clipped panels. Scrolling the trigger out of the workspace closes it. The shared reduced-motion rule applies to the opening animation.
- RecordBrowser matches every retained term and the current input against the same record. Press Enter to retain a term, or remove a term with its button, Delete or Backspace. Removing a term returns focus to Search. Filter chips can be combined and stay available while selected. The result count describes the list only. **Clear filters** leaves sorting unchanged.
- The development gallery includes a disabled choice, a long sort label, a toggle and a removable example. See [the browser checks](VERIFICATION.md#menus-and-record-filters).

## Navigation and drafts

The signed-in workspace owns [browser history](../src/features/navigation/workspaceHistory.js). The rail, dock, section tabs, dashboard views and in-page shortcuts use the same route state. Explicit page changes start at the top. Dashboard tab switches retain the surrounding page position. Back and Forward restore the visited page, selected tab and vertical offset, limited by the current content height. Focus moves to the selected tab when visible or to the active primary destination. Switching tabs by arrow key keeps native keyboard focus.

Each dialog gets a temporary history entry. Back dismisses the open dialog first and normally returns focus to its trigger. Replacing a picker with an editor uses one step. When a dashboard picker opens an asset editor, Back closes the editor on Assets. Another Back returns to the dashboard. A closed dialog’s Forward entry can leave the same page visible. It cannot reopen the form or repeat a save.

The shared modal tracks changes in HTML forms. Set `backWarning` for reviews that need a discard prompt even before any field changes. A missing `onDismiss` blocks Back during a pending transaction. Browser Back asks before dropping changed form fields or an import review. The existing close controls and Escape keep their own dismissal behavior. A page exit requests a browser warning where supported. Allocation keeps unsaved percentages, including invalid text, in the signed-in session until corrected, discarded or reset. Incomplete percentages block saving.

The app writes only an opaque key to each history entry and leaves the URL unchanged. Routes and offsets live in memory. Search terms, filters, pagination and drafts are outside the history map. Reloading or switching accounts starts a new map. Older keys cannot select a page in another session. [Chrome checks](VERIFICATION.md#browser-navigation-and-drafts) cover synthetic sessions. Physical back gestures and other browser engines still need testing.

## Selection and zoom

Space toggles a focused checkbox. A partial page sets the native indeterminate property and shows a dash. The visible ring surrounds the indicator. Forced colors reveal the browser control. Record names and values reflow below the action row on narrow cards. Numeric page ranges retain their reading order in right-to-left layouts.

Review rows share a clickable label, including the amount and reason a row is unavailable. A disabled input leaves that information legible. Changing an import page moves focus to its row group. Tab moves on to the first eligible choice. A change to a sync conflict clears consent for any affected goal.

The top bar, sync notice and tabs stay pinned when they fit within half of the available scrolling region. A taller heading scrolls with the records. The dock remains available. Short dialogs scroll as one panel so footer buttons remain reachable. See [selection checks](VERIFICATION.md#selection-reporting-and-backups).

## Account review preview

Open the development server at `#account-review` and reload, or generate the [standalone example](../qa/account-preview.cjs). The [preview](../src/features/accounts/AccountPreview.jsx) uses the existing theme and finance controls with six fictional records. Its account selection is local and temporary. The two sample statements show opening balances, calculated balances, reported balances and the direction of each difference. Text and icons identify mismatches in addition to color.

Choose **Everyday** for the unassigned ₹1,850 grocery expense. Both balances agree. Choose **Rainy day** and the calculated balances differ from the statements by ₹1,850 in opposite directions. The assignment count alone cannot establish that a review reconciles. **Reset** restores the unassigned state. Keyboard users can change the selection with the arrow keys and tab to Reset. A status region reports the outcome. Amounts keep their sign before the currency symbol when the surrounding layout is right-to-left.

Choose **Try updated refund** before assigning groceries to see two pending records. The refund increases from ₹250 to ₹300 and the Everyday statement balance rises by ₹50. The old assignment is invalidated. If you had already assigned groceries, that choice remains. Choose **Everyday** for both records to match the updated statements.

When both statements match, **Account history** shows the opening balance and every subsequent change. Switch accounts to inspect the other side of each transfer. The January totals remain visible above the history. By 3 February the store refund and a separate ₹750 transfer have been reversed. The sample ends at ₹54,650 for Everyday and ₹85,000 for Rainy day. Changing an assignment hides history until the review matches again.

The [standalone review](VERIFICATION.md#account-history-and-changed-statements) uses fixed fictional IDs, keeps its choices in memory and has no migration or account editing action.

## Motion and remaining work

The sampled CSS `linear()` curves in `variables.css` use a unit-mass step response sampled every 5% of the interval. Fast spatial uses damping 0.70 and stiffness 650 over 380 ms. Default spatial uses 0.82 and 300 over 500 ms. Effects use critical damping at 1300 over 220 ms. A cubic Bézier fallback and the 380 ms rail easing are provided. CSS transitions can reverse, but they do not maintain Compose's continuous spring velocity. Dashboard uses the Web Animations API for a 500 ms entrance with a 60 ms stagger. Reduced motion shortens animations and transitions and suppresses Dashboard entrance and chart animation.

All eleven routes, including Accounts, use the shared design system. The [saved account workflow](../src/features/accounts/AccountPage.jsx) is separate from the fictional review preview above. Allocation pairs each range input with an exact percentage field. Its decorative chart is inert and its legend opens keyboard-accessible holdings tables. The Import page shares radio controls, review sheets and responsive records. Audit leftover styles and inactive components. Validate screen readers, scaling and RTL across all routes, physical touch input and interrupted motion before retiring compatibility styles.
