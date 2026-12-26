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

## Presentation boundary

Antigravity may style shared controls without changing their props, focus behavior or callbacks. For new views Codex supplies state and actions. Render loading, failure, empty, populated and offline cases separately. Never save defaults after a failed read. Request missing data in UI_PROGRESS.md before adding props or persistence.
