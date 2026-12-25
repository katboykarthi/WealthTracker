# UI contracts

## Monthly investments

Codex owns src/features/wealth/MonthlyPlanDialog.jsx and monthlyPlans.js. Keep both existing public interfaces stable.

- PlanDialog receives asset (absent for creation), typeId (fd or mutual_funds), currency, save(record) and close(). Edits preserve identity. Creation assigns a UUID.
- InstalmentsDialog receives asset, save(record) and close(). The domain layer replaces a payment by slot and preserves unrelated slots.
- Keep amountMinor as integer minor units with explicit currency. Preserve decimal SIP quantities. Use the existing display helper and domain outputs for schedule, valuation and projections. Never infer a payment from a scheduled date.
- Use monthlyPlans.test.js as synthetic fixture source. Check missing payments, month ends, corrections, maturity, stale NAV and invalid inputs.

## Presentation boundary

Antigravity may style shared controls without changing their props, focus behavior or callbacks. For new views Codex supplies state and actions. Render loading, failure, empty, populated and offline cases separately. Never save defaults after a failed read. Request missing data in UI_PROGRESS.md before adding props or persistence.
