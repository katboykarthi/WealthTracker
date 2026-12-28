# WealthTracker V2 — Complete Personal Finance Application Rebuild

## Personal use takes priority

Build for the owner and at most one trusted second person. This describes the intended audience. It does not enforce a login limit or grant access to another person's records.

Use [current progress](PROGRESS.md) to choose work and [change-specific checks](VERIFICATION.md#personal-use-checks) to verify it. These supersede broader requirements below. Prioritize correct balances, easy imports, current valuations and recoverable backups. Defer public onboarding, subscription tiers, organization administration, large-scale load tests and exhaustive comparisons with other products. Keep existing features available.

## Priority addendum

Extend sections 15, 18, 23 and 28 in the following order. These are requested capabilities. Track delivery in [Progress](PROGRESS.md#automatic-prices-and-account-imports).

1. [Automatic pricing](INTEGRATIONS.md#automatic-stock-prices) should fill the latest available quote when adding a stock and keep previously saved and imported positions valued.
2. [Bank account setup](IMPORTS.md#bank-account-setup) should let someone track a real savings or current account and reconcile its statement against the ledger.
3. Accept bank statements and Angel One reports through file upload. Offer [AI-assisted normalization](IMPORTS.md#optional-on-device-suggestions) for unfamiliar layouts with explicit review before saving.

### Phase 9 - Release readiness

See [current evidence](VERIFICATION.md#phase-9-verification). Read-only review confirmed that the deployed owner policy permits contribution plans on the existing tracker document. It does not enforce the demo schema or allow the separate ledger. Keep that migration disabled. Update all clients before saving active targets.

| Priority | Owner | Remaining checks |
|---|---|---|
| P0 | Core and owner | Confirm each installed reader has refreshed and keep a rollback build that accepts active plans |
| P1 | UI and owner | Test real screen readers, physical mobile gestures, contrast and installation |
| P1 | Core and owner | Verify an authorized INR listing with the intended provider account |
| P2 | Owner | Set cash overlap policy and insurance requirements before changing financial totals |

### Phase 6 - Local release checks

This checkpoint covers the icon fallback and local regression checks. The older advanced integrations roadmap below remains deferred. See [verification and rollout order](VERIFICATION.md#phase-6-verification).

| Priority | Owner | Before release |
|---|---|---|
| P0 | Core | Verify deployed rules with an isolated project and upgrade every reader before the first monthly plan save. Keep a compatible rollback build. |
| P1 | UI | Exercise focus, text scaling, mobile gestures and screen reader output on target devices. Check the icon fallback in context. |
| P2 | Core | Measure initial loading and evaluate splitting the main bundle without breaking offline updates. |

### Phase 5 - Saved allocation plans and asset details

From `56d5a82`, prioritize the personal-use scope below. The [contracts](UI_CONTRACTS.md#phase-5-saved-plans-and-device-settings) and [verification](VERIFICATION.md#phase-5-verification) distinguish local implementation from production readiness.

| Priority | Core | UI | Scope boundary |
|---|---|---|---|
| P1 monthly investment plan | Validate typed identities, custom instruments and positive targets. Save a single currency at a time | Review total, weights, edits and removal | Never infer payments |
| P2 geographic exposure | Save reviewed region fields on original holdings | Keep unknown assignments visible | No inferred geography or conversion |
| P2 valuation details | Separate historical contributions, cost and valuation dates from market value | Review savings, property and metal bases | No product-specific policy estimates or appraisal service |
| P2 preferences and help | Persist local display choice and reuse browser install and update events | Show device settings, channel availability and guides | No outbound notification or external feedback collection |

Keep account inclusion and any change to spending classification pending explicit decisions. Review deployed rules and older client compatibility before release.

### Phase 4 - Corrections and planning tools

From `21929a6`, complete workflow 06 first, then the four personal-use tools in the Phase 4 UI handoff. This sequence takes precedence over the historical rebuild checklist below.

| Priority | Core | Antigravity | Acceptance |
|---|---|---|---|
| P0 transfer correction | Validate and append reversal and replacement in one transaction | Use the existing history list and form | Show both dates, amounts and account effects. Reject stale writes and replay an identical retry once |
| P2 asset chooser | Route supported IDs and plan shortcuts | Search and group options | Reach every existing editor and return without saving |
| P2 activity batches | Replay selected trades in order and validate dividend links | Row selection and errors | Flag duplicates, exclude invalid rows and leave account postings unchanged |
| P2 geography | Keep explicit choices local to the review | Scope tabs and unknown weights | Never infer country from currency or hide missing assignments |
| P2 scenarios | Isolate ten calculations from tracker data | Input errors, results and assumptions | Reset stale results and explain ambiguous dated returns |

Keep persistent geographic metadata, custom asset schemas and multi-user services outside this checkpoint. See [verification](VERIFICATION.md#phase-4-verification).

### Phase 3 - Portfolio and history

This personal-use phase builds on `22823c0`. All four scoped changes are integrated locally. See [verification](VERIFICATION.md#phase-3-verification). This sequence takes precedence over the historical application-shell milestone below.

| Workflow | Core | UI and acceptance |
|---|---|---|
| 03 Cash overlap | Compare same-currency cash assets with the selected ledger balance. Do not infer ownership or include a balance twice | Explain both values and missing data. Keep inclusion controls inactive until a mapping policy is agreed |
| 24 Dividends | Reuse the income editor and the stock return eligibility checks | Record or inspect linked payments from the holding. Cancel returns to the same view |
| Historical totals | Review source, date, currency, missing liabilities, duplicate days and restore before saving | Preview a historical total without changing current holdings, loans or today's snapshot |
| 26 Loan payments | Match an existing expense explicitly. Preserve typed identity, principal and charges when linking or unlinking | Show the proposed match and its effect before confirmation. No second expense |

Use the existing handoff panels where their behavior matches the task. Keep other portfolio enhancements in the [gap register](WORKFLOWS.md#desktop-gap-register). Run focused checks during implementation and the combined checks before the single phase commit.

### Phase 2 - Money management

Local implementation and [checks](VERIFICATION.md#phase-2-verification) are complete. This is the personal tracker sequence after Phase 1 commit `13c4839`. It supersedes the numbering of the historical foundation backlog below. See the [shared contracts](UI_CONTRACTS.md#phase-2-money-management) and [parallel assignments](AGENT_COORDINATION.md#phase-2-parallel-assignments). Start each row in parallel against synthetic inputs. Integrate in order.

| Work | Core (Codex) | UI (Antigravity) | Evidence required |
|---|---|---|---|
| 1. Category identity | Create stable IDs, map existing records explicitly, preserve missing and archived values | Manager, picker and archive confirmation | Rename and reload preserve history, imported IDs and account links |
| 2. Budgets | Reuse monthly totals, add category limits, copy and optional carry | Monthly dashboard, limit editor, refund detail | Category rows plus unassigned equal overall spending. No duplicate carry on retry |
| 3. Rules and recurrence | Preview matches, confirm selected rows, extend monthly schedules | Rule editor, review list, upcoming payments and calendar | A suggestion never changes balances. Confirming twice yields one occurrence |
| 4. Activity and shortcuts | Unify typed record references, filters, selection and navigation callbacks | Searchable explorer and contextual quick actions | Detail opens the correct source. Back and cancel restore filters and focus |
| 5. Analysis | Share filtered totals, compare months and expose contributing rows | Cash flow chart, accessible table and category drill-down | Each visual reconciles to records for the same period and currency |

**Phase exit** - Run unit tests in India and Los Angeles, integration tests, reconciliation, lint and an external production build. Exercise narrow and desktop browser flows with synthetic data. For persistence changes verify owner isolation, failed reads, two-device conflict, retry, backup and restore in the emulator. Keep Phase 1 links, transfer reversals and import undo working. Record evidence in VERIFICATION.md and PROGRESS.md. Make one commit on `dev/integration` after all five rows pass. Fast-forward rebuild locally. Release remains separate.

### Desktop delivery phases

Use the [gap register](WORKFLOWS.md#desktop-gap-register) for scope and [screen contracts](UI_CONTRACTS.md#screen-contracts) for acceptance. These phases sequence the personal backlog. The [Phase 1 checkpoint](PROGRESS.md#phase-1---accounts-and-transaction-integrity) covers local P0 implementation and verification. Production checks remain separate.

| Phase | Core (Codex) | UI (Antigravity) | Exit evidence |
|---|---|---|---|
| Review | Inventory source and local evidence | Review proposed interaction boundaries | Owner approves scope before implementation |
| P0 correctness | Start with 04 and 06. Verify 12-14 and 36 independently | Build isolated optional date, account preview, transfer correction and retry states | Synthetic cancel, repeat, reload and reverse checks reconcile balances and reports. Track live checks separately before release |
| P1 daily use | Establish category identity before rules and limits. Resolve account overlap before valuation. Then match loans, receipts and historical totals | Start with category selection and detail filters, then show valuation sources and history previews | Filtered rows explain totals. Backfill leaves current positions unchanged |
| P2 optional | Assess specialist inputs, geography and scenario math only on demand | Prototype isolated tools and contextual help with synthetic values | Scenarios leave saved records untouched. Billing stays out of scope. Sharing requires a separate access review |

For each phase, Codex shares the agreed contract and synthetic fixtures through the [phase handoff](AGENT_COORDINATION.md#handoff). Antigravity uses them in `dev/antigravity-ui` and works on isolated views while Core implements persistence and adapters. Follow [exclusive paths](UI_CONTRACTS.md#exclusive-edit-paths). Codex combines Core and UI patches on `dev/integration`, runs [checks by change](VERIFICATION.md#personal-use-checks) and records results before advancing rebuild. Preserve dirty worktrees throughout.

### Workflow priorities after the desktop review

The [156 desktop captures](WORKFLOWS.md#desktop-workflow-map) establish which tasks and options were visible. See [Progress](PROGRESS.md) for delivery. The original brief below records longer-term ideas. Use this order for personal tracking when choosing among them.

1. **Protect the existing workflow.** Account setup, statement review, Angel One imports, session pricing and reviewed recovery already exist. Preserve duplicate checks, statement balances, exchange and execution metadata, manual price precedence and retry. Keep provider coverage, real on-device inference, live persistence and deployed ownership checks open until verified separately.
2. **Connect ordinary payments to accounts.** Offer an optional exact payment date and account during entry. Reuse existing links and reversals. A linked expense should appear once in spending and once in the selected account history. A transfer should affect both balances and neither spending nor earnings. Keep legacy month-only entries usable.
3. **Make spending explainable.** Introduce stable category identities before category limits or matching rules. Let a user inspect the entries behind a budget total, see the effect of refunds and approve suggestions. Retain the existing overall monthly limit and confirmed recurring entries.
4. **Fill portfolio gaps selectively.** Resolve cash asset overlap before including account balances in net worth. Prefer historical total snapshots, holding-to-dividend navigation and loan payment matching over adding many near-identical forms. Distinguish a proposed SIP allocation from instalments actually paid.
5. **Keep optional work separate.** Standalone calculators, geographic analysis, reserve and goal scenarios, scheduled reminders and any second-person access are later decisions. Paid screens supply no requirement for plans, billing, entitlements or hosted integrations.

Use [WealthTracker's own interaction patterns](DESIGN_SYSTEM.md#designing-from-workflows) and [contracts](UI_CONTRACTS.md#proposed-workflow-contracts). Compare results with synthetic examples. The reference data and interface are outside the product deliverables.

## 1. Role and responsibilities

Act as a multidisciplinary senior engineering team consisting of:

- Principal software architect
- Senior React frontend engineer
- Backend and database architect
- Material 3 Expressive design specialist
- UI/UX designer
- Motion design engineer
- Personal finance application specialist
- AI and MCP integration engineer
- Security engineer
- PWA specialist
- QA automation engineer
- DevOps engineer

Your responsibility is to research, architect, redesign, implement, test, optimize and deploy a complete production-ready personal finance application.

This is an autonomous implementation task, not a request for recommendations, mockups or sample code.

## 2. Reference applications

### Target repository

https://github.com/katboykarthi/WealthTracker

This is the existing application. It already has a Material 3 implementation, but its visual consistency, icons, alignment, animations and overall design quality require significant improvement.

Do not assume the existing Material 3 implementation is correct.

### Primary design and animation reference

https://github.com/sameerasw/essentials

Use Essentials as the primary reference for:

- Material 3 Expressive design
- Material You dynamic colors
- Typography
- Iconography
- Component shapes
- Connected card groups
- Spacing
- Alignment
- Navigation
- Theme customization
- Spring animations
- Shape morphing
- Interaction feedback
- Settings organization
- Visual consistency

Inspect the actual source code and implementation rather than relying only on screenshots.

### Primary functional reference

Use the desktop reference to compare these tasks and capabilities.

- Financial features
- Information architecture
- Financial workflows
- Account management
- Investment management
- Loan management
- Financial planning
- Reports and analytics
- Import and export
- Financial automation
- Free and premium functionality

See the [workflow inventory](WORKFLOWS.md) for dated evidence from public product guides, plan tables, release notes and API documentation. Recheck any changing limits before relying on them.

Treat any gated workflow as unverified beyond the visible prompt and separately cited public documentation. Only pursue capabilities that serve the personal-use priorities above.

Do not bypass subscription restrictions, scrape restricted content, reverse-engineer proprietary systems or copy proprietary source code.

## 3. Product vision

Build a comprehensive, modern, privacy-conscious personal finance application combining:

- The personal financial workflows prioritized in the [comparison](WORKFLOWS.md#desktop-workflow-map).
- Essentials' design quality and animations.
- WealthTracker's existing financial data and backend functionality.
- A scalable, maintainable architecture.
- A free-first operating model.
- Indian and international financial market support.
- Optional AI integrations.
- Secure MCP integration.
- Installable mobile and desktop PWA support.

The application should feel like a premium native Android financial application on mobile and a professionally designed financial workspace on desktop.

Both mobile and desktop experiences are equally important.

Do not create a generic dashboard with rounded cards and call it Material 3 Expressive.

## 4. Mandatory initial audit

Before modifying the application, perform a complete repository audit.

Inspect:

- Repository structure.
- Current branch and commit history.
- Existing Material 3 implementation.
- Package dependencies.
- Build configuration.
- React components.
- Routes.
- Hooks.
- State management.
- Authentication.
- Backend services.
- Database schema.
- Firebase configuration.
- Firestore security rules.
- Financial calculations.
- Existing integrations.
- Existing PWA functionality.
- Deployment workflows.
- Tests.
- Documentation.
- Environment variables.
- Unused files.
- Duplicate components.
- Obsolete styles.
- Hardcoded colors.
- Inconsistent icons.
- Alignment issues.
- Performance bottlenecks.
- Accessibility issues.
- Security vulnerabilities.

Run the existing build, lint and test commands.

Record the baseline results and original commit SHA.

Capture baseline screenshots of major screens at mobile and desktop resolutions where practical.

Do not overwrite or discard existing uncommitted changes.

## 5. Research Essentials thoroughly

Clone or inspect the Essentials repository.

Identify the relevant source files implementing:

- Theme generation.
- Dynamic color schemes.
- Material 3 Expressive components.
- Shape definitions.
- Typography.
- Navigation.
- Settings.
- Connected list items.
- Buttons.
- Switches.
- Sliders.
- Dialogs.
- Bottom sheets.
- Progress indicators.
- Animated icons.
- Motion specifications.
- Spring configurations.
- Component state transitions.

Document the exact reference file paths and relevant implementation details.

Determine how each native Jetpack Compose implementation can be translated into an equivalent web implementation.

Inspect the repository license before reusing code, assets or implementation details. Preserve required notices and attribution.

Do not convert WealthTracker into a Kotlin or native Android application.

## 6. Review financial workflows

The [capability matrix](WORKFLOWS.md) records public sources, the supplied desktop screenshots and code comparisons separately. The desktop review is complete. Reuse the local evidence for navigation, forms, visible states and decisions. A capture cannot verify persistence, calculations, mobile behavior or availability behind an upgrade prompt.

Keep images local. Document only functional observations and filenames. Independently design layout, copy, interaction, symbols, naming and branding. Do not reuse another product's artwork, distinctive visual treatment, trademarks or source code in the application.

For any later authorized live review, leave authentication to the owner. Keep mobile evidence separate from desktop findings and redact personal and financial information. Do not request passwords or OTPs in the conversation.

Do not modify financial records in the reference account.

For premium features, use official pricing information, documentation, release notes and publicly accessible demonstrations.

Create a feature matrix containing:

- Feature name.
- Free or premium availability.
- Source reference.
- Existing WealthTracker equivalent.
- Missing functionality.
- Backend requirements.
- External dependencies.
- Estimated operating cost.
- Implementation priority.
- Implementation status.
- Acceptance criteria.

Distinguish observed functionality from additional proposed features.

Do not assume undocumented functionality exists.

## 7. Complete frontend rebuild

Rebuild the entire presentation layer.

Preserve existing financial functionality and data while replacing inconsistent frontend architecture.

Audit and redesign every:

- Page.
- Component.
- Route.
- Icon.
- Button.
- Input.
- Select control.
- Checkbox.
- Switch.
- Slider.
- Card.
- Table.
- Chart.
- Navigation item.
- Menu.
- Dialog.
- Bottom sheet.
- Tooltip.
- Snackbar.
- Loading indicator.
- Empty state.
- Error state.
- Authentication screen.
- Settings screen.

Do not retain old UI components merely because they already exist.

Reuse existing components only when they meet the new design system requirements.

Remove obsolete frontend implementations after confirming replacements are complete.

## 8. Material 3 Expressive design system

Create a centralized design system based on Material 3 Expressive.

Include:

### Color tokens

- Primary.
- On primary.
- Primary container.
- On primary container.
- Secondary.
- Secondary container.
- Tertiary.
- Tertiary container.
- Surface.
- Surface dim.
- Surface bright.
- Surface container lowest.
- Surface container low.
- Surface container.
- Surface container high.
- Surface container highest.
- On surface.
- On surface variant.
- Outline.
- Outline variant.
- Inverse surface.
- Inverse primary.
- Error and error container.
- Success, warning and information semantic roles.

Use semantic financial colors for gains, losses, income, expenses and warnings.

Financial meaning must not depend on color alone.

### Typography

Use Roboto Flex or another appropriate Material-compatible variable font.

Implement:

- Display typography.
- Headline typography.
- Title typography.
- Body typography.
- Label typography.
- Financial number typography.
- Tabular numerals.
- Responsive typography.
- Consistent line heights.
- Appropriate font weights.

### Shape system

Implement centralized shape tokens.

Use expressive shape variations based on component purpose.

Support:

- Small.
- Medium.
- Large.
- Extra large.
- Full.
- Connected container shapes.
- Asymmetric shapes where appropriate.
- Animated shape transitions.

Avoid applying identical rounded rectangles to every component.

### Spacing system

Create a consistent spacing scale.

Standardize:

- Page padding.
- Card padding.
- Component gaps.
- Section spacing.
- Icon-to-text spacing.
- Input spacing.
- Navigation spacing.
- Responsive gutters.
- Touch-target dimensions.

Eliminate arbitrary spacing values unless explicitly justified.

### Elevation

Prefer Material tonal elevation and surface containers.

Avoid unnecessary shadows, excessive gradients and glassmorphism.

## 9. Iconography and alignment

This is a critical requirement.

The current application contains inconsistent icons and alignment problems.

Perform a complete icon and alignment audit.

Use a consistent Material Symbols Rounded icon family or another verified Essentials-compatible Material icon system.

Do not mix unrelated icon libraries without a documented reason.

Standardize:

- Icon sizes.
- Icon optical sizes.
- Stroke weights.
- Filled and outlined states.
- Icon container dimensions.
- Icon alignment.
- Text baselines.
- Button heights.
- Navigation indicators.
- List-item alignment.
- Chart legend alignment.
- Table cell alignment.
- Form label alignment.
- Dialog action alignment.

Use appropriate icon sizes for each component role.

Avoid emoji as production navigation icons.

Ensure icons are meaningful, accessible and visually balanced.

Inspect all screens visually after implementation.

## 10. Essentials-inspired motion system

Do not use generic animations as a substitute for Essentials' motion behavior.

Study the actual Essentials animation implementation.

Extract and document relevant:

- Spring stiffness.
- Damping ratios.
- Animation duration.
- Easing curves.
- Enter and exit transitions.
- Shape interpolation.
- Scale transitions.
- Color transitions.
- Gesture feedback.
- Selection animations.

Translate native animation behavior into equivalent web animations.

Evaluate existing animation dependencies before introducing new libraries.

Use CSS animations, Web Animations API, GSAP, Motion or another suitable solution based on actual requirements.

Create reusable motion tokens and primitives.

Implement consistent animations for:

- Navigation selection indicators.
- Navigation rail expansion.
- Page transitions.
- Button press and release.
- Button shape morphing.
- Icon state changes.
- Card expansion.
- Connected list transitions.
- Switch thumb movement.
- Checkbox transitions.
- Slider interaction.
- Dialog opening and closing.
- Bottom-sheet expansion.
- Dropdown menus.
- Floating action buttons.
- Segmented controls.
- Filter chips.
- Theme changes.
- List insertion and removal.
- Loading indicators.
- Progress indicators.
- Chart updates.
- Success and error feedback.

Match Essentials' visual timing and motion character as closely as technically practical.

Document unavoidable differences between native Android and web animation behavior.

Respect prefers-reduced-motion.

Avoid excessive animations that delay financial workflows.

Target smooth interactions on mid-range mobile devices.

## 11. Dynamic Material You customization

Implement an Essentials-inspired appearance and personalization center.

Support:

- System theme.
- Light theme.
- Dark theme.
- AMOLED black theme.
- Preset seed colors.
- Custom seed-color picker.
- HEX color entry.
- Dynamic color generation.
- Wallpaper-image-based palette extraction.
- Live theme preview.
- Reset to defaults.
- Persistent theme preferences.

Evaluate additional customization options available in Essentials and implement relevant equivalents.

Use Material Color Utilities or another accurate Material color-generation implementation.

Generate complete tonal palettes from the selected seed color.

Dynamic color changes must affect:

- Navigation.
- Backgrounds.
- Surface containers.
- Cards.
- Buttons.
- Inputs.
- Dialogs.
- Charts.
- Progress indicators.
- Icons.
- Text.
- Selection indicators.
- Interactive states.

Do not implement dynamic colors by changing only one CSS variable.

Where native Android wallpaper colors are inaccessible from a web application, provide a user-selected image or seed-color alternative.

Process wallpaper images locally where practical.

Ensure accessible contrast across generated themes.

Keep financial gain and loss semantics understandable regardless of the selected theme.

## 12. Responsive application architecture

Treat mobile and desktop equally.

### Mobile experience

Implement:

- Material 3 bottom navigation.
- Animated active indicators.
- Contextual top app bars.
- Appropriate floating action buttons.
- Bottom sheets.
- Touch-friendly forms.
- Connected list groups.
- Responsive financial cards.
- Safe-area support.
- Appropriate keyboard behavior.
- Mobile-friendly tables.
- No horizontal overflow.

### Tablet experience

Implement:

- Adaptive navigation rail.
- Multi-column content.
- Appropriate panel layouts.
- Responsive charts and forms.

### Desktop experience

Implement:

- Expandable navigation rail or sidebar.
- Responsive dashboard grids.
- Desktop-appropriate data tables.
- Multi-panel layouts where useful.
- Keyboard shortcuts where appropriate.
- Efficient financial data entry.
- Accessible dialogs.
- Appropriate content density.

Use a shared design system and feature architecture rather than maintaining separate mobile and desktop applications.

## 13. Application information architecture

The current [navigation](../src/constants/index.js) and [router](../src/routes.jsx) expose eleven destinations. Keep Dashboard with its Overview, Holdings and Cash flow tabs. Wealth contains Assets, Liabilities and Net Worth. Money contains Income, Expenses, Insights and Accounts. Plan contains Goals and Allocation. Tools contains Import. Appearance opens from the top bar. The backup and restore panel is on Import. Preserve route IDs, keyboard navigation, browser history and existing entry points.

Earlier grouping ideas for comparison include the following.

- Overview.
- Money.
- Wealth.
- Loans.
- Planning.
- Reports.
- Tools.
- Settings.

Evaluate a new destination only if the task cannot fit an existing page or contextual action.

Group related features logically.

Avoid overcrowding mobile bottom navigation.

Use contextual tabs, nested navigation and a More section where appropriate.

Preserve compatibility with existing routes where practical.

Provide redirects for changed routes.

## 14. Dashboard and net-worth management

Implement or improve:

- Total net worth.
- Total assets.
- Total liabilities.
- Net-worth history.
- Income and expense summaries.
- Monthly cash flow.
- Savings rate.
- Investment allocation.
- Financial account balances.
- Recent transactions.
- Upcoming payments.
- Financial goal progress.
- Portfolio performance.
- Quick actions.
- Financial health indicators.
- Privacy mode to hide balances.
- Configurable dashboard widgets where beneficial.

Use actual user data.

Do not display fabricated financial values in production.

Provide clear empty states for new users.

## 15. Financial accounts

Implement relevant account types:

- Savings accounts.
- Current accounts.
- Cash.
- Wallets.
- Credit cards.
- Investment accounts.
- Brokerage accounts.
- Foreign currency accounts.
- Custom account types.

Support:

- Opening balances.
- Current balances.
- Account transfers.
- Account grouping.
- Account reconciliation.
- Account archiving.
- Multi-currency balances.
- Account history.

Ensure transfers are not incorrectly counted as income or expenses.

Prevent double-counting between investment accounts and individual holdings.

## 16. Transactions and expense management

Implement:

- Income.
- Expenses.
- Transfers.
- Refunds.
- Adjustments.
- Split transactions.
- Recurring transactions.
- Custom categories.
- Subcategories.
- Tags.
- Notes.
- Search.
- Filtering.
- Sorting.
- Bulk editing.
- Duplicate detection.
- Categorization rules.
- Transaction attachments where practical.
- Monthly summaries.
- Category breakdowns.

Implement recurring transaction templates and rule-based categorization.

Avoid arbitrary subscription limits.

Use sensible technical safeguards for resource consumption.

## 17. Investment portfolio management

Support Indian and international investments.

Include relevant asset classes:

- Indian equities.
- International equities.
- Mutual funds.
- ETFs.
- Fixed deposits.
- Recurring deposits.
- Bonds.
- Government securities.
- EPF.
- PPF.
- NPS.
- Gold.
- Silver.
- Real estate.
- Cryptocurrency.
- Cash equivalents.
- Custom assets.

Support:

- Buy and sell transactions.
- Quantity.
- Average purchase price.
- Cost basis.
- Current market value.
- Realized gains.
- Unrealized gains.
- Dividends.
- Interest income.
- Corporate actions where supported.
- Portfolio allocation.
- Asset allocation targets.
- Historical valuations.
- Investment performance.
- CAGR.
- XIRR where appropriate.
- Currency conversion.

Validate financial formulas with unit tests.

Document assumptions and calculation methods.

## 18. Market data architecture

Support both Indian and international markets.

Evaluate legal, reliable and free market-data sources for:

- NSE.
- BSE.
- Indian mutual funds.
- US equities.
- International equities.
- ETFs.
- Cryptocurrency.
- Gold and silver.
- Exchange rates.

Prefer official, documented and legally permitted data sources.

Evaluate available sources such as AMFI, permitted exchange data, public APIs and legitimate free-tier providers.

Do not rely on prohibited scraping or unstable undocumented endpoints as critical infrastructure.

Implement a provider abstraction supporting:

- Multiple data providers.
- Provider fallback.
- Manual price entry.
- Scheduled price refresh.
- On-demand refresh.
- Caching.
- Rate-limit handling.
- Retry policies.
- Last-updated timestamps.
- Stale-price indicators.
- Market currency.
- Exchange-rate conversion.
- Provider health monitoring.

Clearly distinguish real-time, delayed and manually entered prices.

Do not claim real-time pricing when only delayed or end-of-day data is available.

Keep operating costs free wherever possible.

## 19. Loan and liability management

Implement:

- Personal loans.
- Home loans.
- Vehicle loans.
- Education loans.
- Credit card liabilities.
- Informal borrowing.
- Money lent to others.
- Custom liabilities.

Support:

- Principal.
- Interest rate.
- Tenure.
- EMI.
- Outstanding balance.
- Amortization schedule.
- Principal and interest breakdown.
- Payment history.
- Partial prepayments.
- Full settlement.
- Tenure reduction.
- EMI reduction.
- Prepayment charges.
- Applicable taxes on charges.
- Interest savings.
- Upcoming payment reminders.

Provide comparison scenarios for reducing tenure versus reducing EMI.

Use accurate, tested financial calculations.

Support different lender-specific rules without hardcoding assumptions for every loan.

## 20. Budgets and financial planning

Implement:

- Monthly budgets.
- Category budgets.
- Budget history.
- Budget utilization.
- Overspending indicators.
- Financial goals.
- Goal contributions.
- Goal-linked assets.
- Emergency fund planning.
- Retirement planning.
- Asset allocation targets.
- Insurance tracking where appropriate.
- Savings projections.

Support multiple goals and flexible budget periods.

Provide actionable financial insights without making unsupported guarantees.

## 21. Reports and analytics

Implement relevant reports including:

- Net-worth trends.
- Asset allocation.
- Investment performance.
- Income versus expenses.
- Cash flow.
- Category spending.
- Monthly comparisons.
- Annual comparisons.
- Budget performance.
- Savings rate.
- Loan repayment progress.
- Financial goal progress.
- Account balance history.
- Currency exposure.

Support:

- Date-range filters.
- Profile filters.
- Account filters.
- Asset-class filters.
- Interactive legends.
- Accessible chart tooltips.
- Responsive chart layouts.
- Exportable reports.

Use a consistent Material-compatible chart theme.

Avoid misleading scales or financial visualizations.

## 22. Financial calculators

Implement useful calculators where appropriate:

- SIP.
- SWP.
- Lump-sum investment.
- Compound interest.
- EMI.
- Loan prepayment.
- Tenure reduction.
- EMI reduction.
- Inflation.
- Retirement planning.
- CAGR.
- XIRR.
- Fixed deposit.
- Recurring deposit.
- Financial independence.
- Goal planning.

Keep calculations independent from presentation components.

Include tests for normal cases, edge cases and invalid inputs.

Clearly explain assumptions.

## 23. Import, export and backup

Preserve existing import and export functionality.

Extend support where practical for:

- CSV.
- Excel.
- Bank statement formats.
- Broker transaction exports.
- Mutual fund statements.
- Supported PDF statements.
- JSON backups.

Implement:

- Import preview.
- Column mapping.
- Validation.
- Duplicate detection.
- Error reporting.
- Partial import handling.
- Import history.
- Safe rollback where feasible.
- Data export.
- Full account backup.
- Data restoration.

Prefer local document processing when practical.

Do not upload sensitive financial documents to external AI providers without explicit user authorization.

Do not claim support for statement formats that have not been implemented and tested.

## 24. Profiles and family sharing

If a second person needs access, scope the smallest independent sharing workflow that meets that need.

Support:

- Personal profiles.
- Family profiles.
- Business profiles.
- Independent financial records.
- Consolidated financial overview.
- Profile switching.
- Profile-specific settings.
- Shared access.
- Invitation management.
- Role-based permissions.

Define suitable roles such as:

- Owner.
- Editor.
- Viewer.

Enforce permissions at the backend or database-security-rule level.

Do not rely only on frontend visibility controls.

Prevent cross-profile data leakage.

## 25. Financial automation

Implement appropriate automation capabilities:

- Recurring transaction generation.
- Scheduled financial snapshots.
- Investment price updates.
- Exchange-rate updates.
- Upcoming bill reminders.
- Loan payment reminders.
- Goal reminders.
- Budget alerts.
- Categorization rules.
- Backup reminders.

Design background jobs to be:

- Idempotent.
- Retry-safe.
- Observable.
- Rate-limited.
- Cost-conscious.
- Secure.

Use free scheduling infrastructure where possible.

Evaluate whether jobs require a server, scheduled workflow or client-side execution.

Do not assume a PWA can reliably execute scheduled background tasks when closed.

## 26. Backend and database architecture

The user authorizes new backend functionality and architectural improvements.

However, preserve existing financial records and authentication continuity.

Audit the current backend before choosing the final technology.

Evaluate:

- Existing Firebase architecture.
- Firebase Authentication.
- Firestore.
- Firebase Functions.
- Supabase.
- PostgreSQL.
- Cloudflare Workers.
- Other suitable free-tier services.

Compare:

- Operating cost.
- Free-tier limitations.
- Security.
- Reliability.
- Database querying.
- Financial data integrity.
- Transaction support.
- Authentication.
- Authorization.
- Scheduled jobs.
- Realtime synchronization.
- Backup capabilities.
- Migration complexity.
- Vendor lock-in.
- Maintenance requirements.

Create an Architecture Decision Record explaining the chosen backend.

Prefer retaining the existing backend when it can satisfy the requirements without unnecessary complexity.

Do not migrate solely because another technology is fashionable.

If migration is genuinely beneficial:

- Create a migration plan.
- Create backups.
- Implement backward-compatible migration tooling.
- Validate data integrity.
- Provide rollback.
- Test against non-production data.
- Obtain approval before destructive or irreversible production changes.

Use precise financial representations, such as integer minor units or appropriate decimal types.

Avoid floating-point errors in monetary calculations.

## 27. Free-first operating model

The application should operate completely free wherever practical.

Prefer:

- Existing free hosting.
- Free database tiers.
- Free authentication tiers.
- Free market-data sources.
- Free scheduling options.
- Open-source libraries.
- Local processing.
- Efficient caching.
- Optional user-provided API keys.

Do not activate paid subscriptions or billing plans without explicit approval.

Do not silently introduce services requiring payment details.

Document all:

- Service dependencies.
- Free-tier limits.
- Expected resource consumption.
- Potential future costs.
- Rate limits.
- Alternatives.
- Failure behavior when quotas are exceeded.

Do not promise unlimited usage when infrastructure has finite quotas.

## 28. AI functionality

Implement optional AI capabilities through a provider-independent architecture.

Evaluate support for:

- OpenAI-compatible APIs.
- Google Gemini.
- Groq.
- OpenRouter.
- Local Ollama models.
- Other suitable free or user-configured providers.

Verify actual current API availability, terms and pricing.

Do not assume ChatGPT Plus includes OpenAI API credits.

Support:

- User-selected AI provider.
- Model selection.
- Optional user-provided API keys.
- Secure credential storage.
- Provider health checks.
- Request timeouts.
- Rate-limit handling.
- Usage controls.
- Provider fallback where configured.
- Complete AI disablement.

Potential AI features:

- Natural-language transaction entry.
- Expense categorization.
- Financial summaries.
- Portfolio explanations.
- Budget analysis.
- Financial report interpretation.
- Transaction search.
- Financial question answering.
- Import assistance.
- Personalized financial insights.

AI must not be required for core financial functionality.

Use deterministic financial calculation functions for numerical results.

AI should explain calculated results rather than invent financial values.

Do not expose user financial data to external AI providers without informed consent.

Never store API keys in frontend source code or commit them to GitHub.

## 29. MCP integration

Implement secure Model Context Protocol integration so compatible AI clients can interact with the user's financial information.

Evaluate current MCP specifications and supported transports.

Design an MCP server exposing appropriately scoped tools and resources.

Potential read-only tools:

- Get financial overview.
- Get net worth.
- List accounts.
- Search transactions.
- Get portfolio holdings.
- Get investment performance.
- Get budget status.
- Get loan details.
- Get financial goals.
- Generate financial reports.

Potential write tools:

- Create transaction.
- Update transaction.
- Create financial goal.
- Record investment transaction.
- Update financial records where explicitly authorized.

Read-only access should be the default.

Write operations must require appropriate authorization and user confirmation.

Implement:

- Authentication.
- Authorization scopes.
- Profile isolation.
- Input validation.
- Audit logs.
- Rate limiting.
- Secure token management.
- Prompt-injection defenses.
- Protection against unauthorized data disclosure.

Support compatible clients such as ChatGPT, Claude and other MCP-enabled applications where their current capabilities permit.

Do not claim compatibility with a client until verified.

Provide setup documentation.

## 30. Branding and application identity

**Current decision.** Keep the WealthTracker name and existing application identity across these workflows. The owner permits a later independent redesign. The desktop review provides functional evidence only and makes no determination about copyright or trademark clearance.

Evaluate whether WealthTracker remains an appropriate product name after the feature expansion.

If beneficial, propose an original identity.

Create:

- Application name.
- Logo.
- App icon.
- Favicon.
- PWA icons.
- Theme-compatible branding.
- Loading or splash experience.
- Consistent visual identity.

Use original branding and keep third-party marks out of the product identity.

Avoid names that create obvious trademark conflicts.

Preserve existing deployment URLs and route compatibility unless a change is justified.

Document any branding decision.

## 31. Progressive Web Application

Make the application installable on supported mobile and desktop platforms.

Implement or improve:

- Web app manifest.
- Appropriate application icons.
- Maskable icons.
- Service worker.
- Installability.
- Standalone display mode.
- Offline application shell.
- Update detection.
- Update notifications.
- Safe caching.
- Responsive installed-app layout.

Evaluate offline financial data access and offline transaction entry.

If implemented, provide:

- Secure local storage.
- Synchronization queue.
- Conflict resolution.
- Duplicate prevention.
- Clear offline indicators.
- Retry handling.

Do not cache sensitive authenticated responses indiscriminately.

Ensure logout clears relevant local financial data and caches.

Test installation and updates on supported browsers.

## 32. Application folder structure

Create a scalable feature-based architecture.

Use the following as a starting point, adapting it after the audit:

    src/
      app/
        providers/
        router/
        bootstrap/
      assets/
        fonts/
        icons/
        branding/
      design-system/
        tokens/
        theme/
        typography/
        shapes/
        motion/
        icons/
        components/
      layouts/
        AppShell/
        MobileLayout/
        DesktopLayout/
        AuthLayout/
      features/
        dashboard/
        accounts/
        transactions/
        investments/
        assets/
        liabilities/
        budgets/
        goals/
        reports/
        calculators/
        imports/
        profiles/
        automation/
        ai/
        settings/
        auth/
      services/
        api/
        auth/
        database/
        market-data/
        storage/
        ai/
      shared/
        components/
        hooks/
        utilities/
        validation/
        constants/
      store/
      config/
      pwa/
      tests/

    server/
      api/
      services/
      repositories/
      jobs/
      security/
      mcp/
      tests/

    docs/
      architecture/
      design-system/
      feature-matrix/
      deployment/
      migration/
      security/

The exact structure must reflect the chosen architecture.

Do not create unnecessary empty directories or excessive abstraction layers.

Each feature should own its relevant components, hooks, services, calculations, validation and tests.

Keep shared modules genuinely reusable.

Avoid circular dependencies.

Maintain clear boundaries between:

- Presentation.
- Application logic.
- Domain logic.
- Data access.
- External integrations.

Retain React JSX unless a different language choice is justified by the audit.

Do not perform an unnecessary full framework migration.

## 33. Reusable component library

Create a consistent Material 3 Expressive component library.

Include appropriate equivalents of:

- AppShell.
- TopAppBar.
- BottomNavigation.
- NavigationRail.
- Sidebar.
- ExpressiveCard.
- ConnectedCardGroup.
- FinancialSummaryCard.
- FinancialListItem.
- MaterialButton.
- IconButton.
- FloatingActionButton.
- ExtendedFloatingActionButton.
- SegmentedButton.
- FilterChip.
- InputChip.
- MaterialTextField.
- MaterialSelect.
- SearchBar.
- Switch.
- Checkbox.
- RadioButton.
- Slider.
- Tabs.
- Dialog.
- BottomSheet.
- Menu.
- Snackbar.
- Tooltip.
- ProgressIndicator.
- SkeletonLoader.
- EmptyState.
- ErrorState.
- DataTable.
- ChartContainer.
- CurrencyDisplay.
- ThemePicker.

Implement consistent state handling and accessibility.

Create a development-only component showcase for visual verification.

## 34. Existing feature reorganization and removal

Preserve WealthTracker navigation and organize related tasks around the records they affect. The reference map describes possibilities, without requiring route changes.

Preserve useful features even when the reference has no equivalent.

Identify redundant or unnecessary user-facing features.

Before removing an existing user-facing feature, provide:

- Feature name.
- Reason for removal.
- Existing usage or dependencies.
- Data implications.
- Replacement functionality.
- Migration implications.

Obtain user approval before removing that feature.

Continue implementing unrelated approved work while awaiting approval.

## 35. Automatic code cleanup

The user authorizes automatic removal of verified unused code and files.

Identify:

- Unused components.
- Unused hooks.
- Dead utilities.
- Duplicate implementations.
- Obsolete CSS.
- Old Material 3 implementations.
- Legacy theme files.
- Unused icon libraries.
- Unused dependencies.
- Unused assets.
- Obsolete configuration.
- Abandoned experimental code.

Verify that files are genuinely unused before deletion.

Check:

- Static imports.
- Dynamic imports.
- Route configuration.
- Build scripts.
- Deployment workflows.
- Tests.
- Service worker references.
- Runtime references.
- Asset URLs.
- Environment-dependent behavior.

Use appropriate static-analysis tools where beneficial.

Do not delete production data, migrations, security rules or necessary deployment files.

Maintain a cleanup report listing removed files and reasons.

Run regression tests after cleanup.

## 36. Security and privacy

Treat financial information as sensitive.

Implement or verify:

- Secure authentication.
- Backend authorization.
- Database security rules.
- Profile isolation.
- Input validation.
- Output encoding.
- Protection against XSS.
- Appropriate CSRF protection.
- Secure API authentication.
- Rate limiting.
- Secret management.
- Dependency vulnerability checks.
- Secure file uploads.
- Appropriate content security policy.
- Audit logging.
- Data export.
- Account deletion workflows where applicable.
- Session management.

Never commit:

- API keys.
- Passwords.
- Private tokens.
- Service-account credentials.
- User financial records.
- Unredacted authenticated screenshots.

Avoid sending financial information to third-party services unnecessarily.

Use least-privilege permissions.

Do not weaken existing security rules to make development easier.

## 37. Accessibility

Target WCAG 2.2 AA where practical.

Verify:

- Text contrast.
- Icon contrast.
- Keyboard navigation.
- Visible focus states.
- Screen-reader support.
- Accessible labels.
- Semantic HTML.
- Appropriate ARIA attributes.
- Dialog focus management.
- Reduced-motion support.
- Touch-target sizing.
- Accessible chart alternatives.
- Non-color-based financial indicators.
- Text scaling.
- Zoom behavior.

Test generated dynamic color schemes for contrast.

## 38. Performance

Optimize:

- Initial loading time.
- Bundle size.
- Route-level code splitting.
- Lazy loading.
- Font loading.
- Chart rendering.
- Large transaction lists.
- Database queries.
- Data caching.
- Animation performance.
- Image loading.
- Network requests.
- Market-data refresh frequency.

Use virtualization for large lists where beneficial.

Avoid unnecessary React re-renders.

Measure performance before and after the rebuild.

Document meaningful regressions and improvements.

## 39. Testing strategy

Create or improve comprehensive automated testing.

### Unit tests

Test:

- Financial calculations.
- Currency conversion.
- Net-worth calculations.
- Portfolio valuations.
- Realized and unrealized gains.
- XIRR.
- CAGR.
- EMI calculations.
- Amortization.
- Loan prepayments.
- Budget calculations.
- Recurring transaction generation.
- Import validation.
- Theme generation.

### Integration tests

Test:

- Authentication.
- Database access.
- Profile permissions.
- Account transfers.
- Transaction creation.
- Investment transactions.
- Import workflows.
- Market-data providers.
- AI provider configuration.
- MCP authorization.
- Synchronization.

### End-to-end tests

Test:

- Navigation.
- Login and logout.
- Account management.
- Transactions.
- Investments.
- Loans.
- Goals.
- Reports.
- Theme switching.
- Dynamic color customization.
- PWA behavior.
- Mobile layouts.
- Desktop layouts.

Use Playwright or suitable existing testing tools.

Use test accounts and synthetic financial data.

Do not modify production financial records during testing.

## 40. Visual regression testing

Capture and inspect major screens at:

- 320px.
- 360px.
- 390px.
- 412px.
- 768px.
- 1024px.
- 1440px.
- 1920px.

Test:

- Light theme.
- Dark theme.
- AMOLED theme.
- Multiple custom seed colors.
- Mobile portrait.
- Mobile landscape.
- Tablet.
- Desktop.

Specifically verify:

- Icon consistency.
- Text alignment.
- Button alignment.
- Card spacing.
- Navigation alignment.
- Chart alignment.
- Form alignment.
- Dialog alignment.
- No clipping.
- No horizontal overflow.
- No overlapping components.
- Animation consistency.
- Readability.

Capture before-and-after screenshots.

Where practical, capture short animation recordings to compare motion behavior with Essentials.

Do not consider the UI complete until visual inconsistencies are resolved.

## 41. Git and implementation workflow

Use the connected WealthTracker repository or its local clone.

Before starting:

- Inspect git status.
- Identify the default branch.
- Fetch current changes.
- Record the original commit SHA.
- Preserve existing uncommitted changes.
- Create a dedicated development branch.

Suggested branch:

    rebuild/wealthtracker-v2

Make one commit per completed phase. Include all verified changes and documentation for that phase together. Keep intermediate updates uncommitted.

Suggested implementation phases:

### Phase 1 — Discovery

- Repository audit.
- Essentials research.
- Financial workflow research.
- Baseline testing.
- Feature comparison.
- Architecture decisions.

### Phase 2 — Foundation

- Folder restructuring.
- Design tokens.
- Dynamic theme system.
- Icon system.
- Motion system.
- Reusable components.

### Phase 3 — Application shell

- Responsive navigation.
- Mobile layout.
- Tablet layout.
- Desktop layout.
- Authentication UI.

### Phase 4 — Existing functionality

- Rebuild all existing financial screens.
- Preserve data and business logic.
- Resolve visual inconsistencies.
- Add regression coverage.

### Phase 5 — Expanded financial functionality

- Prioritize the [remaining personal workflows](#workflow-priorities-after-the-desktop-review) and track deferred items separately.
- Extend backend functionality.
- Add market-data architecture.
- Add automation.
- Add profiles and sharing.

### Phase 6 — Advanced integrations

- AI providers.
- MCP server.
- PWA improvements.
- Offline capabilities where practical.

### Phase 7 — Cleanup and quality

- Remove verified unused code.
- Optimize performance.
- Complete security checks.
- Complete accessibility checks.
- Complete visual regression tests.

### Phase 8 — Release

- Production build.
- Push commits.
- Create pull request.
- Review changes.
- Merge when authorized and checks pass.
- Deploy.
- Verify production.

Maintain an implementation checklist and update it as work progresses.

Do not mark incomplete features as complete.

If the task exceeds a single execution session, preserve pending edits and record progress in the checklist so implementation can continue without losing context.

## 42. Deployment

Inspect the existing deployment infrastructure.

Prefer retaining existing free hosting if suitable.

If the application uses GitHub Pages, determine whether new backend functionality can be hosted separately without unnecessary migration.

Remember that GitHub Pages supports static frontend hosting, not persistent backend processes.

Implement deployment workflows appropriate to the selected architecture.

Verify:

- Production build.
- Environment configuration.
- Secret handling.
- Frontend deployment.
- Backend deployment where required.
- Database migrations where approved.
- Authentication.
- Routing.
- Static assets.
- Service worker updates.
- API connectivity.
- Market-data functionality.
- Security rules.
- PWA installation.

Push the implementation branch.

Create a pull request.

Merge only when required checks pass and repository permissions permit it.

Do not bypass branch protection.

Do not force-push.

Publish the application using the approved deployment workflow.

Verify the actual live application URL.

If deployment is blocked, provide the exact error and remaining steps.

## 43. Mandatory deliverables

Maintain the following documentation or equivalent:

- Repository audit.
- Financial workflow matrix.
- Essentials design and animation mapping.
- Architecture Decision Records.
- Backend comparison.
- Database schema documentation.
- API documentation.
- MCP documentation.
- AI provider configuration guide.
- Market-data provider documentation.
- Design system documentation.
- Component inventory.
- Migration plan where required.
- Cleanup report.
- Security review.
- Testing report.
- Deployment guide.
- Rollback guide.
- Operating-cost report.
- Known limitations.
- Implementation progress checklist.

Update the main README.

## 44. Final acceptance criteria

The application is acceptable only when:

- The entire UI follows a cohesive Material 3 Expressive design system.
- Icons and alignments are visually consistent.
- Animations closely reflect Essentials' motion behavior.
- Dynamic Material You colors work throughout the application.
- Mobile and desktop layouts are equally usable.
- Existing financial records are preserved.
- Existing functionality remains available unless removal was approved.
- Verified workflow gaps are implemented or explicitly tracked as incomplete.
- Backend extensions are secure and maintainable.
- Indian and international market data are supported through suitable providers or documented fallbacks.
- AI integrations are optional and secure.
- MCP access is appropriately authorized.
- PWA installation works on supported platforms.
- Verified unused code is removed.
- Folder structure is maintainable.
- Financial calculations are tested.
- Production build succeeds.
- Required tests pass.
- No unresolved critical security vulnerabilities remain.
- No major visual regressions remain.
- Deployment is verified.

## 45. Final completion report

Provide a detailed report containing:

1. Original repository findings.
2. Final application architecture.
3. Selected backend and justification.
4. Branding decisions.
5. Financial workflow coverage.
6. Essentials design and animation mapping.
7. Completed screens.
8. Implemented financial features.
9. Dynamic theme capabilities.
10. Market-data integrations.
11. AI integrations.
12. MCP integrations.
13. PWA capabilities.
14. Files added.
15. Files modified.
16. Files removed.
17. Dependencies added or removed.
18. Database changes.
19. Security improvements.
20. Before-and-after screenshots.
21. Build and test results.
22. Accessibility results.
23. Performance results.
24. Operating costs and free-tier limitations.
25. Remaining incomplete features.
26. Git branch.
27. Commit SHAs.
28. Pull request URL.
29. Merge status.
30. Deployment status.
31. Verified production URL.
32. Rollback instructions.

## 46. Autonomous execution rules

Proceed autonomously with approved implementation work.

Do not stop after generating a plan.

Do not repeatedly ask for approval for routine implementation decisions.

Make reasonable architectural and design decisions based on verified research.

Ask the user only when blocked by:

- Authentication.
- Missing credentials.
- Repository permissions.
- Paid services.
- Destructive production changes.
- Irreversible database migrations.
- Removal of existing user-facing features.
- Significant changes to product requirements.
- External financial-data licensing restrictions.

Automatically remove verified unused code.

Do not remove existing user-facing features without approval.

Do not introduce paid infrastructure without approval.

Never fabricate test results, screenshots, feature coverage, Git commits or deployment status.

Continue implementing independent work when another part is blocked.

Prioritize correctness, maintainability, security and visual quality over rushed feature completion.

Begin now by inspecting the latest WealthTracker repository, researching Essentials' actual design and motion implementation, reviewing the documented financial workflows, and establishing the current build and test baseline.

Then proceed with the complete implementation.
