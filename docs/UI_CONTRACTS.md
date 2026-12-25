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

## Presentation boundary

Antigravity may style shared controls without changing their props, focus behavior or callbacks. For new views Codex supplies state and actions. Render loading, failure, empty, populated and offline cases separately. Never save defaults after a failed read. Request missing data in UI_PROGRESS.md before adding props or persistence.
