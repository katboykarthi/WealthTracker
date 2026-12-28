# UI contracts

## Phase 5 saved plans and device settings

This section supersedes Phase 4 preview-only geography. Core owns the pages, editors, data operations, shell integration, QA and hooks. Antigravity owns `src/workflow-ui/specialist-assets/`, its presentation tests, shared UI styles and UI progress.

### Monthly contributions

[ContributionDialog](../src/pages/Allocation/ContributionDialog.jsx) reviews a list of `{ currency, assetId, name, amountMinor }` in optional `moneyPlan.contributions`. Each entry is an INR or USD monthly target with a positive integer amount in hundredths. Null assetId denotes a custom instrument. A linked row retains its typed ID, including numeric zero. Require unique IDs, distinct custom names, a valid currency and a safe aggregate. An unavailable holding requires replacement or removal. A preview lists the monthly sum and rounded shares. Empty confirmation removes only the chosen currency. Phase 9 omits the optional key after the final removal. The first populated review warns that all clients must be updated before saving.

The `setContributions` action compares original records and the reviewed plan before writing. The [transaction](../src/services/database/moneyPlan.js) detects changed holdings and competing plan edits and accepts identical retries. Offline, stale and pending reviews cannot submit. Older plans with no contributions are valid. Backup includes plan rows, and restore retains its requirement for an existing plan before replacing it. The deployed owner policy permits the field but does not validate its shape. The emulator adds a list check. Older clients reject a populated list. See [Phase 9 verification](VERIFICATION.md#phase-9-verification).

### Regions and values

- [Region edits](../src/features/wealth/geography.js) update optional `exposureRegion` on the original asset. Save only the changes for the displayed currency. Clearing removes that field. Block ambiguous IDs and compare the original holding list. Temporary market quotes stay outside the update. Closing without saving discards draft assignments.
- [Valuation review](../src/features/wealth/ValuationReview.jsx) reads current value separately from invested cost, contribution or purchase date `paidThrough`, and optional `valuationDate`. Retirement entries and property use manually entered values. Record only the owned share of real estate. Physical metal uses grams and a price already adjusted for purity. Optional `purityPercent` is informational, above zero and at most 100. Digital units have no physical purity field. Missing dates and costs remain visible.

### Preferences and help

Appearance includes a privacy switch stored as `wealthtracker.privacy` in local storage on Apply. It hides the financial page and toasts, retains navigation and offers immediate reveal. Anyone using the device can reveal the page. This display setting provides no access control. Storage failures keep the session choice. Channel availability is informational. [ShellStatus](../src/features/navigation/ShellStatus.jsx) supplies install and update controls based on browser events, including cancellation, offline guidance and reload confirmation.

## Phase 4 corrections and planning

Core owns pages, hooks, domain code in `src/features/`, database operations, QA and their tests. Antigravity owns `src/workflow-ui/`, its tests and styles, and `docs/UI_PROGRESS.md`. The new [planning panels](../src/workflow-ui/planning-tools/) take formatted labels and callbacks. No panel writes user data.

- **Transfer correction.** [Draft and preview](../src/features/accounts/transferCorrection.js) carry original, reversal and replacement IDs, debit and credit dates, signed effects on each affected account, and optional reference rate details. A reversal may be no earlier than either original posting. Accounts must be active on each applicable date. The transaction compares the reviewed book and appends two standard events. Exact replay succeeds. A stale book requires another review. Offline and pending states block confirmation.
- **Chooser.** [Assets](../src/pages/Assets/Assets.jsx) supplies grouped IDs, labels and icons. Empty search shows all supported editors. A nonmatching search offers clear. Selection opens an existing editor with no immediate save.
- **Batch.** [Review](../src/features/imports/portfolioBatch.js) uses up to 100 headerless comma-separated rows and 25,000 characters. Trades use date, buy or sell, holding, quantity, price and fee. Dividends use date, holding, amount and currency. Use ISO dates, exact unique stock names and the selected portfolio currency. No quoted delimiters. The review starts unselected and marks invalid or potentially duplicate rows. Revalidate selected trades in paste order. Dividend writes check the reviewed assets and income. No account leg is created. Close and reopen a stale review.
- **Geography.** [Exposure](../src/features/wealth/geography.js) takes projected holdings, currency, scope and a temporary map keyed by typed ID. Direct stocks form the equity scope. Other holdings, including funds, appear only in the full scope. Ambiguous IDs stay unassigned. Zero totals have no weight. Missing values block the breakdown. Closing clears assignments.
- **Scenarios.** [Calculations](../src/features/wealth/scenarios.js) use INR or USD, whole years, explicit percentage inputs and two-decimal amounts. Dated cash flows accept 2 to 200 signed entries. Errors, no solution and estimates are distinct. Edits clear the previous estimate. No scenario writes or remote lookups occur.

## Phase 3 portfolio review

- [Cash comparison](../src/features/accounts/compareCash.js) accepts one active ledger account and projected holdings. Null means unsupported comparison. An empty array means no same-currency cash assets. A null difference requires review. Compare only two-decimal account currencies while holdings use hundredths. Never infer a mapping from equal amounts or labels. No writes, conversion or inclusion switches.
- [Dividend details](../src/features/money/dividends.js) reuse the same eligible dated receipts as performance. The map key is the actual projected stock. Each entry contains the original receipt and integer amount. A receipt remains eligible after sale. Duplicate or missing identities cannot establish a link.
- From Assets, [StockDividendDialog](../src/features/money/CashRecords.jsx) fixes the typed stock ID, currency, income direction and dividend type. The name, date, amount, optional category, account and notes use existing validation. A linked payment follows the existing transaction and retry path. Cancel leaves both reporting and portfolio currency selections unchanged.

### Historical review calculation

[historyPreview](../src/features/wealth/historyPreview.js) receives the form draft, existing snapshots, primary currency and local day. It returns fieldErrors, sameDayCount and a nullable preview. A valid preview includes date, currency, source, assetsMinor, liabilitiesMinor and netMinor. Missing debt makes the last two values null. It does not imply zero debt. Do not plot an incomplete snapshot as a net value. Date-only history retains its calendar date and existing timestamps use their local day. A same-day entry must never silently replace another sample. Core now presents a separate confirmation, appends with a stable retry ID and validates historical records again at restore. The historical subset supports two-decimal currencies. Unknown debt excludes the entry from the trend and retains the asset total in history.

### Loan expense review

Use a named export LoanExpenseReview in the debt-history-goals UI directory. Render a controlled review section inside a Core-owned modal. The component receives the following props.

- loanName, paymentDate, principalLabel, interestLabel, feeLabel and totalLabel are display strings. All amounts include their currency.
- candidates contains objects with opaque string id, name, date, amountLabel, accountLabel, reference, disabled and reason. selectedId is a string or empty. Same-day entries may have identical amounts. Display enough information to distinguish them. Never auto-select or infer a link.
- onSelect(id), onConfirm() and onCancel() delegate to Core. Disable confirmation without an eligible selection or while offline, readOnly, pending or stale. status is idle, pending, error or stale. statusMessage supplies the explanation. Keep cancel available except while pending.
- Use two synthetic candidate IDs such as row-a and row-b, both dated 2025-03-10, with INR 125.00 total split into INR 100.00 principal, INR 20.00 interest and INR 5.00 fees. Include an unavailable row already used by another payment. No examples are defaults. Linking existing records must not create a second expense or change principal again.

Core owns [candidate selection and validation](../src/features/wealth/loanExpenseReview.js), [the modal](../src/features/wealth/LoanMatchDialog.jsx), hooks, database operations, restore and page adapters. UI owns [LoanExpenseReview](../src/workflow-ui/debt-history-goals/LoanExpenseReview.jsx), the historical form, their styles and component tests.

- Before recording [loan activity](../src/features/wealth/PaymentDialog.jsx), check the loan's history for the same day, principal, interest and fee in minor units. Compare payments with prepayments and unpaid charges only with unpaid charges. For a new ID with matching amounts, focus the warning and show both balances. Disable saving until the user checks the box confirming a separate entry. Editing a field clears confirmation. Replaying an existing ID keeps the original activity and any expense link.
- A match adds an optional expenseKey to one posted payment or prepayment. It encodes the expenses group and original typed ID. Require a unique source with the same calendar day and currency and an exact total of principal, interest and fees. Exclude transfers, ambiguous records and expenses used by other payments. Charges and balance corrections are ineligible.
- [saveLoanMatch](../src/services/database/loanMatch.js) receives the reviewed liabilities, expenses and account book plus loanId, paymentId, expenseKey and optional remove. Compare all three groups in a transaction. An identical result can replay. On conflict reload and review again. Disable confirmation offline. A failed acknowledgement permits retry.
- Removal clears only the reference. It leaves the loan activity, expense, spending classification and any account posting intact. No separate link audit log is stored. Unmatch before editing or deleting a linked expense, deleting its loan or undoing its statement. Restore validates the entire relationship.

## Phase 2 money management

Baseline `13c4839`. These are view contracts for [workflow groups](WORKFLOWS.md#desktop-gap-register) 01, 05 and 07-11. They do not define a new persisted schema. Core adapts [cash reporting](../src/features/money/cashFlow.js), [entry editing](../src/features/money/records.js) and the [account book](../src/features/accounts/book.js). Existing income types, payout links, original dates, IDs and statement metadata survive category changes. Never create an account posting from a classification.

### Integrated subset

The optional profile field `moneyPlan` has version 1 and four arrays. [Plan validation](../src/features/money/plan.js) checks categories, limits, rules and skips. The [transaction adapter](../src/services/database/moneyPlan.js) compares the loaded plan with the current document before writing. Entry assignment also compares both cash arrays and changes only the selected rows. Skipping an occurrence checks the live template and posting history. An absent plan reads as empty without writing. A malformed plan blocks hydration. Recovery accepts a replacement plan only when the recovery copy has a plan to restore.

- Income and Expenses use [Classification](../src/features/money/Classification.jsx) to manage both category kinds. Stored entries use an optional string categoryId. Removing an assignment removes the field. Archive pauses related rules. Permanent category deletion is unavailable.
- Rule review spans all months and units. Matching uses normalized literal entry names. A higher-priority competing category blocks selection. Equal-priority conflicts start unchecked and require an explicit selection. It never applies an assignment by saving the rule alone. A rename callback resolving to false keeps the editor open.
- Accounts uses [CategoryLimits](../src/features/money/CategoryLimits.jsx) for month and currency selection inherited from the monthly plan. One positive integer base and a nonnegative carry are stored per category, currency and month. Copy replaces matching limits only. Manual edits replace carry. The current cash planner supports currencies with two decimal places.
- In Money → Accounts, select the starting plan month and choose **New recurring template**. Select weekly, monthly, every two months, quarterly, every six months or yearly. Set the first date and choose income or expense. Monthly is the default. [Update all devices](BACKUP.md#choosing-a-recovery-build) before choosing another frequency.
- Weekly entries repeat every seven days from the first date. **Post** confirms one fixed date. Open **Monthly calendar** to skip an individual date. Pending totals count every remaining occurrence in the month. **Stop template** stops the entire series. A skip cannot be reversed and creates no cash entry.
- For month-based schedules the first date anchors future occurrences. A quarterly template starting January 31 suggests April 30 and July 31. A shorter month or an edited posting date leaves the original anchor intact. Only scheduled months allow posting or skipping.

### Shared props and behavior

The names below match the UI checkout drafts. Keep presentation props separate from persistence. Core adapters own calculations, draft values, confirmation, retries, route state and formatting. Use optional callbacks only when supported. Common panels use `state` (loading, ready, empty or error), `errorMessage`, `onRetry`, `offline`, `disabled` and `readOnly` where applicable. Editors use `status` and `statusMessage` for pending, failure and conflict feedback. Preserve drafts after errors, block repeat submissions and show only loaded values offline. A failed read never enables default writes. UI owns disclosure, focus and keyboard state.

Use string category IDs. Cash references are opaque keys from Core, preserving the group and typed ID, including numeric zero. Missing or duplicate source identity disables mutation. Core sends calendar strings (YYYY-MM and YYYY-MM-DD), currency codes, integer minor units and formatted labels. A missing amount is unknown. UI submits amount text unchanged and never derives totals, FX rates, percentages or posting dates. Core supplies text summaries, chart points and accessible table rows from one calculation.

### Views and actions

| Component | Controlled props | Callbacks | Validation and visible states |
|---|---|---|---|
| CategoryManagerPanel | activeKind, categories, draftName, draftError | onSelectKind(kind), onChangeDraftName(text), onCreateCategory(), onRenameCategory(id, name), onArchiveToggle(id, archived) | Trim names and reject blank or normalized duplicates per kind. Preserve ID and kind. Show archive impact. Leave onRequestDelete unset pending a reviewed reassignment policy |
| TransactionEntryForm category field | categories, draft.categoryId, validationErrors.categoryId | onChangeField("categoryId", id), onCreateCategory() | Empty choice maps to null. Preserve archived assignments on unrelated edits. Refunds use expense categories. Transfers have no category. Core also adapts the existing CashRecords editor |
| CategoryBudgetPanel | monthLabel, currency, overall, categoryBudgets, drilldown | onEditOverallLimit(), onEditCategoryLimit(categoryId), onCopyPreviousMonth(), onOpenDrilldown(categoryId), onCloseDrilldown() | One positive limit per month, expense category and currency. Explicit clearing. Copy opens a review. Show unset, remaining, exceeded and net credit |
| CategorizationRulesPanel | rules, categories, draft {pattern, direction, categoryId}, fieldErrors, matchPreview | onChangeDraft(field, value), onSaveRule(), onToggleRule(id, enabled), onPreviewMatches(). Preview supplies onToggleRow(id, selected), onApply() and onCancel() | Reject blanks. Show existing assignments, ambiguity and skipped rows. Apply only the reviewed selection. Core holds the preview identity and rejects stale changes |
| RecurringSchedulePanel | items, pendingSummaryLabel | onCreateTemplate(), onConfirmPost(id), onSkipOccurrence(id), onStopTemplate(id) | Map item IDs to template and occurrence in Core. Show overdue, upcoming, posted and stopped. Confirm once. Supply skip only when durable. A schedule is never an actual payment |
| UnifiedActivityPanel | rows, totalRecords, totals, filters, activeChips, periods, accounts, categories | onChangeFilter(field, value), onRemoveChip(id), onClearFilters(), onSelectRow(id), onExport() | Distinguish no records and no matches. Open the exact source. Export the current reviewed filter scope. Clear hidden selections when filters change |
| QuickActionsBar | actions [{id, label, icon, disabled, requiresOnline}], returnLabel | onAction(id) | Open existing income, expense, transfer or import route. Core captures origin and filters. Restore trigger focus on return |
| SpendingDrilldownPanel | periodLabel, currency, summary, categories, majorExpenses, selectedCategory | onSelectCategory(categoryId), onClearSelection() | Reflect refunds, unassigned spending and negative net. Show accessible values and supporting rows. Suppress percentage change for a missing or zero comparison base |
| AccountOptionsOverlapPanel | accounts, cashAssets, readOnly | onToggleOption(accountId, option, checked), onMapCashAsset(accountId, assetId) | Keep read-only until a mapping policy is agreed. No net worth or allocation change from this preview |

**Integrated behavior**. [Activity](../src/features/money/Activity.jsx) opens from Insights. Quick actions use existing routes and retain the filter view until return. The selectionControl callback offers checkboxes only for unassigned, uniquely identified cash rows with an available category. One selection has one direction. The confirmation lists the exact entries. Changing filters or source arrays invalidates the selection. [Activity data](../src/features/money/activityData.js) includes transfers once by debit month, with credit and reversal dates in details. Monthly comparisons exclude undated rows and suppress percentages for nonpositive or missing bases.

[Schedule](../src/features/money/Schedule.jsx) shows the selected month and earliest outstanding month per template. Opening a month never posts a payment. The calendar marks scheduled dates and the list supplies amounts and states. [Budget calculations](../src/features/money/budgets.js) preserve negative spending as credit. Custom category icons and permanent deletion remain outside this phase.

In [Activity](../src/features/money/Activity.jsx), choose **Export filtered** after filtering. The JSON file contains a snapshot of every matching row. Checkboxes for category assignment and spending drill-down choices do not narrow the export. With no matches, export is disabled. Each download requires consent. Keep the file private because transaction descriptions and account names can identify people.

The `wealthtracker-activity-v1` report omits notes, bank reference fields, search terms and internal IDs. Dates retain month-only and undated labels. Divide each integer amount by 10 raised to its scale. An unreadable cash amount is null. Paired transfers include both legs with their own currencies and scales, the credit date and any reversal date. A cash entry marked as a transfer retains its original direction without creating another leg.

### Data conventions

- Core filters use `{month, currency, accountId?, kind?, categoryId?, query?}`. Map the panel's period token to month and the row ID to an opaque source key. The panel receives formatted incomeLabel, expenseLabel, netLabel and excludedTransfersLabel. Omitted fields mean all eligible records. Explicit null selects unlinked or unassigned rows. A paired transfer appears once with both legs in activity and contributes zero to income and expense. Reversals remain inspectable. Keep report-only exclusions distinct from paired transfers. Never infer a link by amount or narration.
- A category is `{id, kind, name, icon, colorToken, archived}` with kind income or expense. Legacy rows stay unassigned until reviewed. An archived category remains visible in history. A matching rule cannot silently replace an assignment.
- Budget rows include `categoryId, limitMinor, carryMinor, spentMinor, remainingMinor, state, labels, filter`. The adapter supplies categoryName, limitLabel, spentLabel, refundLabel, remainingLabel, percent, status and entryCount. Core retains the exact detail filter. An unassigned row may have a null limit. Category limits never add to or replace the existing overall cap. Refunds reduce spending in the receipt month. Preserve negative net spending and flag unsupported precision.
- Carry is off by default. If enabled, carry only unused base limit from the prior month for that category and currency. Do not carry debt, previous carry or refund surplus. Preview and confirm once. Copying limits excludes carry and transactions.
- Rules use trimmed case-insensitive literal matching on the entry name. Lower priority number wins. Ties across categories require explicit choice. Exclude transfers, unresolved sources and existing manual assignments. Confirmation rechecks source identity and the reviewed rule version.
- Monthly is the baseline cadence. Keep existing month-end clamping, stop behavior and a unique template/month occurrence. Show missed months separately. Repeated confirmation returns the same record. Future cadence choices need explicit Core support.
- Core checks category persistence against [profile writes](../src/services/database/profile.js), [backup restore](../src/features/backup/restore.js), import undo and older clients before choosing storage. Keep setup additive and avoid rewriting historical rows on load.

### Synthetic acceptance example

Use these test inputs for both branches. Amounts are in minor units. Keys below are fixture identifiers only. Production keys come from Core.

```json
{
  "filters": {"month":"2025-02","currency":"INR"},
  "categories": [{"id":"cat-a","kind":"expense","name":"Local trips","icon":"money","colorToken":"primary","archived":false}],
  "rows": [
    {"key":"a","kind":"income","amountMinor":100000,"categoryId":null},
    {"key":"b","kind":"expense","amountMinor":28000,"categoryId":"cat-a"},
    {"key":"c","kind":"refund","amountMinor":3000,"categoryId":"cat-a"},
    {"key":"d","kind":"expense","amountMinor":5000,"categoryId":null},
    {"key":"e","kind":"transfer","amountMinor":15000,"categoryId":null}
  ],
  "overallLimitMinor":40000,
  "categoryLimitMinor":30000,
  "expected":{"incomeMinor":100000,"spentMinor":30000,"netMinor":70000,"overallRemainingMinor":10000,"categorySpentMinor":25000,"categoryRemainingMinor":5000}
}
```

Opening Local trips shows only b and c. Assigning d after a reviewed suggestion brings the category to its limit without changing overall spending. Rename and archive preserve that result. Confirm a separate monthly template starting 2025-01-31 for February twice. One occurrence is dated 2025-02-28. A March occurrence retains the original day 31.

## Bank accounts

AccountSetupForm submits trimmed strings to AccountPage. bankEvent validates and converts the amount using the currency scale. New open events receive a stable ID on save. Edit events target that ID and omit opening balance, date and currency changes. The masked group label is presentation only. StatementReview passes accountId and reviewedBook only after explicit selection. Without a destination the existing nickname workflow remains the default. Display the full selected label near the projected balance on narrow screens.

## Automatic stock prices

- The signed-in workspace supplies QuoteContext. Its session is null until opt-in. The key is private to the lookup closure. Never log the provider, request headers or account records.
- Use projected holdings from wealth.holdings for currency, cmp, value, gain, amountMinor, note and review. Pass the original row.record to editors, trade actions and persistence. A display refresh must never trigger a profile save.
- Resolve the provider listing with stockListing(row, currency). An empty result needs a mapping or has no open shares. Use prices.quotes.get(code) for the session result. A failed result can retain a prior quote. The displayed row can still prefer a newer manual price.
- Use the provider observation date for quotedAt. priceUpdatedAt is retrieval time. The current provider response does not establish live, delayed or previous-close status. Use a neutral dated quote label and show the freshness caution. Never infer live status from a recent fetch.
- Refresh now calls refresh(). The paused set and toggle(code) control refresh per listing. Pausing restores saved values. Saving a reviewed manual price is a separate action through Update prices. Keep these actions distinct.
- Synthetic data and interaction examples are in automaticQuotes.test.js, useStockSession.test.js and qa/finance.cjs.

## Monthly investments

Codex owns src/features/wealth/MonthlyPlanDialog.jsx and monthlyPlans.js. Keep both existing public interfaces stable.

- PlanDialog receives asset (absent for creation), typeId (fd or mutual_funds), currency, save(record) and close(). Edits preserve identity. Creation assigns a UUID.
- InstalmentsDialog receives asset, save(record) and close(). The domain layer replaces a payment by slot and preserves unrelated slots.
- Keep amountMinor as integer minor units with explicit currency. Preserve decimal SIP quantities. Use the existing display helper and domain outputs for schedule, valuation and projections. Never infer a payment from a scheduled date.
- Use monthlyPlans.test.js as synthetic fixture source. Check missing payments, month ends, corrections, maturity, stale NAV and invalid inputs.

## Proposed workflow contracts

These are review criteria for gaps in the [desktop workflow map](WORKFLOWS.md#desktop-workflow-map). They introduce no new props, routes, persistence fields or service permissions. Keep current auth, identifiers, dates and currency precision intact.

| Boundary in the current implementation | Expected behavior for a future extension |
|---|---|
| [Cash entry](../src/features/money/CashRecords.jsx) and [account history](../src/features/accounts/AccountPage.jsx) | An ordinary entry can stay unlinked. With a selected account, show currency, posting date and projected balance before save. Reuse the original source identity and link once. Never assign a guessed day to an old month-only row during an unrelated edit. |
| Report classification and paired transfers | Marking an entry as a transfer only excludes it from cash reports. Moving balances requires two explicit accounts. Preview both legs and any FX amounts. Correct through the existing paired reversal path, preserving history. |
| Monthly plan and reporting | Use the same month, currency and refund treatment for the summary and its detail. Keep uncategorized spending visible. A rename preserves historical links. Suggestions and unconfirmed templates have no posting effect. |
| [Wealth valuation](../src/features/wealth/useWealth.js) and account balances | Establish which record represents a cash position before combining totals. A reserve flag, allocation exclusion and default entry account are independent choices. None alone should create a holding or a transfer. |
| [Trades](../src/features/wealth/TradeDialog.jsx) and [income](../src/features/money/CashRecords.jsx) | A dividend shortcut should preselect one eligible holding and reuse the income editor. A single receipt contributes once to cash income and only to the linked return. A paste preview must preserve source order and dates, flag duplicates and require review before writing. |
| [Snapshot history](../src/pages/NetWorth/NetWorth.jsx) and current positions | Preview a historical total with date, currency and source. Distinguish missing detail from zero and preserve existing same-day samples. A backfill must leave today's holdings, loans and cash unchanged. |

Use synthetic fixtures to check cancellation, a confirmed change, reload and correction for the affected flow. Keep a failed read distinct from an empty list. Refer to [design guidance](DESIGN_SYSTEM.md#designing-from-workflows) for narrow layouts and feedback.

## Implemented Phase 1 boundaries

- `CashRecords` takes `book` and `saveEvent(event, payment?)`. For a new linked payment, Core supplies the same UUID for the source and link, uses `paymentLink` to derive the signed amount and sends the cash row separately. An uncertain acknowledgement locks the reviewed draft until retry or dismissal. Replaying the same pair requires the matching remote state.
- The selector receives active accounts in the chosen currency and preformatted balances. Clearing the selection keeps the entry in reports only. The preview shows the signed change, projected balance and negative-balance warning. Account cards and transfer history pass stable IDs to the existing editors.
- Import cards keep their original batch reference for stale checks and reuse the table's review callbacks. Quote controls receive an explicit session flag. Read paused listings only for an active session. Keep the backup comparison and recovery-copy checks mounted when reporting errors.

## Screen contracts

Proposed review models keyed to the [gap register](WORKFLOWS.md#desktop-gap-register). Adapt existing records at the view boundary. These names do not authorize schema changes. A question mark marks optional input. Use integer minor units with explicit currency for money, decimal quantities, local calendar days and stable identifiers. Preserve absent values. Each row inherits loading, read failure with retry, empty, ready and offline states. For writes also cover dirty, cancelled, pending, rejected with draft retained and confirmed after persistence. Prevent repeat submission. A deferred feature has no enabled action.

| ID and task | View data | Operation and validation | Specific states |
|---|---|---|---|
| 01 Home | route, tab, returnTo | open only known routes | no activity, resume |
| 02 Account book | id, currency, openingMinor, date | open or adjust with valid scale | empty, active, archived |
| 03 Account options | accountId, assetId?, inclusion | preview unique mapping | excluded, conflict, counted |
| 04 Cash entry | sourceId, month, day?, accountId?, amountMinor, currency | require matching day and open account for link | unlinked, preview, linked, conflict |
| 05 Activity | period, accountId?, kind | filter authorized rows only | no records, no matches, selected |
| 06 Transfer | fromId, toId, debitMinor, creditMinor, dates, currencies | distinct accounts, positive legs, reverse once | draft, posted, reversed |
| 07 Categories | id, kind, name | trim and reject duplicate per kind | uncategorized, selected, archived |
| 08 Rules | pattern, categoryId | reject blank, apply approved matches only | none, ambiguous, reviewed |
| 09 Budget | month, currency, categoryId?, limitMinor | copy limits only, reject negative | unset, within, exceeded |
| 10 Recurrence | templateId, dueDate, cadence | confirm once per occurrence | pending, confirmed, stopped |
| 11 Analysis | period, currency, categoryId?, accountId? | exclude transfers, reconcile detail | empty, partial, complete |
| 12 Statements | batchId, rows[], accountId? | parse, reconcile, confirm or undo batch | unmapped, duplicate, ready, rejected |
| 13 Broker files | fileKind, rows[], listing?, executionTime? | preserve ties, reject ambiguous replay | unsupported, review, applied |
| 14 Live dependencies | listing, currency, observedAt?, session? | opt in, refresh without saving | disabled, stale, failed, manual |
| 15 Asset chooser | typeId, currency, tags[] | select valid type | choosing, basic, specialized |
| 16 Market assets | lotId, units, costMinor, currency, listing? | positive decimal units | unresolved, priced, stale |
| 17 Deposits | principalMinor, currency, term, rate, slots[] | positive term, replace by slot | upcoming, missed, matured |
| 18 Long-term products | typeId, paidMinor, valueMinor, currency, asOf | date valuation independently | unknown, estimated, confirmed |
| 19 Metals and property | unit, quantity, costMinor, valueMinor, currency | validate units before conversion | manual, incomplete, valued |
| 20 Receivables | loanId, currency, principalMinor, interestMinor | repay up to outstanding | open, partial, settled |
| 21 Holdings | lotIds[], filters, sort, currency | aggregate compatible values only | filtered, grouped, expanded |
| 22 Bulk actions | ids[], patch | recheck selection before confirm | selected, blocked, cancelled, applied |
| 23 Single trades | lotId, side, units, price, feeMinor, currency | reject oversell | draft, invalid, posted |
| 24 Dividend | holdingId, date, amountMinor, currency | one income source per receipt | unmatched, linked, saved |
| 25 Batch activity | rows[{index, kind, date, amountMinor, currency}] | validate before applying | malformed, duplicate, ready |
| 26 Debt | loanId, sourceId?, principalMinor, chargesMinor, currency | reconcile split to payment | scheduled, matched, closed |
| 27 Class targets | classId, percent | validate full distribution before rebalance | unset, invalid, balanced, drift |
| 28 Geography | assetId, region?, weight | avoid duplicate weights | unknown, partial, mapped |
| 29 Portfolio SIP | instrumentId, month, plannedMinor, currency | allocations sum to plan, no posting | empty, planned, paid separately |
| 30 History | id, date, currency, netMinor | capture current total with unique ID | empty, sampled, incomplete |
| 31 Backfill | date, assetsMinor, liabilitiesMinor?, currency, source | past date, confirm unknown debt | draft, same-day warning, recorded |
| 32 Health | liquidMinor, monthlySpendMinor, currency | divide only by positive spend | insufficient data, estimate |
| 33 Goals | id, targetMinor, currency, deadline, assetId? | validate target and unique funding | unfunded, progressing, reached |
| 34 Scenarios | kind, rates[], datedFlows[] | validate horizon and signs for XIRR | incomplete, no solution, estimate |
| 35 Preferences | theme, channel?, consent | validate supported choices | default, changed, unavailable |
| 36 Recovery | archive, version, owner, diff | validate scope before restore | invalid, compared, confirmed, reload verified |
| 37 Profiles and sharing | profileId, role | deny unauthorized reads and writes | owner, denied, revoked |
| 38 Billing | no plan payload | no purchase operation | absent |
| 39 Help and installation | installable, offline, updateReady | prompt only if supported | unavailable, ready, dismissed |
| 40 Feedback and updates | message?, attachment? | no upload without consent | draft, empty history, unavailable |

### Payment acceptance example

For row 04, start with a synthetic balance of 10000 minor units and an expense of 1250 in the same currency. Preview 8750. Cancel leaves 10000. Confirm and reload should show 8750, one expense and one link. A retry must reuse the same source identity. If only the expense persisted, recover by linking that expense. Block changes to a linked amount until the prior posting is resolved. An unlinked month-only edit retains its date precision. For row 06, a same-currency transfer of 1250 credits the other account by 1250 and changes neither report total.

### Exclusive edit paths

For this work, apply the UI list first. Core owns the complement. The [handoff procedure](AGENT_COORDINATION.md#handoff) governs any later reassignment.

- **UI (Antigravity)** owns `src/design-system/**`, `src/**/*.css`, presentation-only `src/workflow-ui/**` including component tests and synthetic stories, and `docs/UI_PROGRESS.md`. Keep stateful page adapters outside these directories.
- **Core (Codex)** owns every other tracked path, including mixed JSX under pages and features, forms, routing, hooks, services, domain tests, `qa/**`, configuration, dependencies and the five review documents. The pre-sync UI formatting edits to `qa/finance.cjs` remain in the separate QA stash. Keep them outside the phase patch. UI requests new callbacks through its progress log.

## Presentation boundary

Antigravity may style shared controls without changing their props, focus behavior or callbacks. For new views Codex supplies state and actions. Render loading, failure, empty, populated and offline cases separately. Never save defaults after a failed read. Request missing data in UI_PROGRESS.md before adding props or persistence.
