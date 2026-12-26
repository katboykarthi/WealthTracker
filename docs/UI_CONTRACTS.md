# UI contracts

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

- **UI (Antigravity)** owns `src/design-system/**`, `src/**/*.css`, proposed presentation-only `src/workflow-ui/**` including component tests and synthetic stories, and `docs/UI_PROGRESS.md`. Keep stateful page adapters outside these directories.
- **Core (Codex)** owns every other tracked path, including mixed JSX under pages and features, forms, routing, hooks, services, domain tests, `qa/**`, configuration, dependencies and the five review documents. Preserve pending UI checkout edits to `qa/finance.cjs` for separate reconciliation before touching that file. UI requests new callbacks through its progress log.

## Presentation boundary

Antigravity may style shared controls without changing their props, focus behavior or callbacks. For new views Codex supplies state and actions. Render loading, failure, empty, populated and offline cases separately. Never save defaults after a failed read. Request missing data in UI_PROGRESS.md before adding props or persistence.
