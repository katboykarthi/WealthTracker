# FinBoom capability matrix

Public evidence checked 23 December 2026. Start with the [help index](https://www.finboom.app/help), [plan comparison][plans] updated 25 November, [product overview][home], [release notes][changes] and [beta API documentation][api]. No account access, trial, private screenshots or paid subscription was used. Release notes document shipped behavior at a point in time. Where marketing and help differ, use the task-specific guide and the current plan table. Unspecified means the public reference does not establish a tier for that detail.

All counts below describe FinBoom. WealthTracker does not enforce its subscription limits. “Open” means the feature is absent from the current WealthTracker UI. “Partial” means the baseline has a relevant workflow with gaps. Acceptance criteria are independent design requirements for V2.

- In the tier column, two counts are Free / Pro. An asterisk means subject to fair use.
- P0 protects correctness or enables the ledger. P1 is a core workflow. P2 depends on integrations or later enhancements.
- The implementation column lists the backend followed by external dependencies. A dash means no additional provider.
- Cost L means local processing at zero marginal provider cost. F means Firestore quotas with a zero-cost target. J means a scheduled service with a free target subject to runtime quotas. V means variable provider, data license or token charges. See [cost model](architecture/0001-backend.md#capacity-and-failure-behavior).

| Capability | Evidence and tier | WealthTracker today → remaining gap | Backend / dependencies | Cost | Priority, status | V2 acceptance |
|---|---|---|---|---|---|---|
| Net worth and history | [Free 2 monthly, Pro on demand][home] | Manual snapshots → dated comparisons and change breakdown | Snapshots / — | F | P1 Partial | Two samples on one day and negative totals remain distinct and ordered. |
| Past balances | [12 / 120][changes] | Current-day capture → historical backfill | Snapshots / — | F | P1 Open | Backfill an earlier date without affecting current balances. |
| Automatic snapshots | [Pro][changes] | Manual only → scheduled intervals | Job ledger / scheduler | J | P2 Open | Weekly, fortnightly or monthly rerun creates one observation per interval. |
| Hidden amounts | [Unspecified][privacy] | No global mask → device preference | Local / — | L | P1 Open | Mask chart tooltips, totals and accessible labels together. |
| Health check | [Free][home] | Savings and debt ratios → explainable checks | Derived / — | L | P1 Partial | Show inputs, missing-data cases and basis for each measure. |
| Cash, card and broker accounts | [4 / 41][plans], [setup][accounts] | Cash assets, [sample review](DESIGN_SYSTEM.md#account-review-preview) and [demo mappings](architecture/0001-backend.md#durable-cash-source-links) → saved account screens, limits and broker cash | Accounts / — | F | P0 Partial | An opening balance plus eligible postings reconciles to the statement. |
| Reconciliation and allocation flags | [Unspecified][accounts] | [Statement comparison](IMPORTS.md#check-statement-balances) and [demo corrections](architecture/0001-backend.md#cash-corrections-and-rollback) → saved reconciliation, adjustment history in the app and eligibility | Accounts and entries / — | F | P0 Partial | Adjustment is traceable. Exclusion changes allocation without hiding net worth. |
| Income and expenses | [120 combined per month / unlimited*][plans] | Monthly records and [demo cash postings](VERIFICATION.md#durable-source-links-and-cash-postings) → in-app account and date selection, categories and splits | Entries / — | F | P0 Partial | Same payee on two dates results in two independently editable records. |
| Own-account transfers | [Excluded from monthly limit][entries] | Reporting exclusions and [source-linked demo transfers](VERIFICATION.md#durable-source-links-and-cash-postings) → in-app transfers and correction history | Atomic entries / — | F | P0 Partial | Moving ₹500 between two INR accounts leaves net worth, income and spending unchanged. |
| Bulk editing, tags and exclusions | [Unspecified][entries] | Selection and deletion → bulk tagging, reporting exceptions, undo | Entries and audit trail / — | F | P1 Partial | Excluded entry still affects balance. Undo restores original classification. |
| User categories | [10 / 200][plans] | Fixed types → editable category hierarchy | Categories / — | F | P1 Partial | Renaming preserves old history. Deleting a used category requires reassignment. |
| Classification rules | [25 / 500][plans], [matching][rules] | No rules → preview before application | Rules / — | F | P1 Open | Case-insensitive longest match wins. Break ties deterministically by recency. |
| Repeating bills, pay and SIPs | [5 / 50][plans], [review][recurring] | No recurrence engine → due list, skip, post | Schedules and occurrences / optional timer | F/J | P1 Open | Skip a month without moving historical entries. Retrying a posting is idempotent. |
| Retirement contributions | [Unspecified][changes] | EPF asset → recurring contributions and pension splits | Positions and schedules / — | F | P2 Partial | One payment changes linked cash and position once. |
| Statement import | [120 / 2,000 rows per file][plans], [guide][statements] | [Mapped statements](IMPORTS.md#map-bank-and-angel-one-reports), duplicate checks, [running balances](IMPORTS.md#automatic-running-balances), saved account links and batch undo → more layouts | Import batches / local CSV, TSV, Excel, text PDF | L/F | P0 Partial | Validate debit sign, original calendar date and duplicates. Show errors and allow rollback. |
| Bank and UPI adapters | [Individual tiers unspecified][changes] | HDFC and mapped INR reports → dedicated Axis, ICICI PDF, BHIM and multi-account routing | Batches / local parsers | L/F | P1 Partial | Synthetic files produce reviewable per-account totals. Reject unsupported formats clearly. |
| Broker and fund statements | [Broad imports advertised Pro][home], [adapters][changes] | Angel One holdings, equity trades with [itemized charges](IMPORTS.md#itemized-trade-charges) and read-only broker ledgers → Dhan, Axis Direct, Zerodha, US brokers and fund CAS | Import batches / local spreadsheet parsers | L/F | P1 Partial | Asset identifiers and broker prevent incorrect merges. Preserve cost and units. |
| Holdings and grouping | [25 / unlimited*][plans], [broker guide][holdings] | Typed assets → broker-level lots and consolidation | Positions / — | F | P1 Partial | One security in two accounts can be aggregated and traced to each lot. |
| Buy, sell and history | [Unspecified][invest] | Equity trades, optional cash postings and import undo → broader broker support | Trades and postings / — | F | P0 Partial | Partial sale preserves remaining units, realized proceeds and cash linkage. |
| Quote refresh | [Monday / nightly plus manual][plans] | [Session prices](INTEGRATIONS.md#automatic-stock-prices), manual lookup and fund API → wider provider coverage and market close | Quotes / entitled feeds | V/J | P1 Partial | Show currency, timestamp, provider and manual override during an outage. |
| Metals and crypto | [Gold Pro, crypto tier unspecified][changes] | Manual estimates → unit-aware conversion and valuation | Quotes / licensed feeds | V | P2 Partial | Different units and FX dates never silently share a quote. |
| Deposits and maturities | [Unspecified][changes] | FD form → compounding, RD support and due reminders | Terms and schedules / optional notification | F/J | P1 Partial | Maturity value matches a fixed fixture. Issue one reminder per configured interval. |
| Allocation and geography | [Unspecified][changes] | Asset-class targets → durable targets, geography and subtargets | Targets and metadata / — | F | P1 Partial | Reload retains targets. Unknown classifications are visible. |
| Borrowed money | [5 / unlimited* liabilities][plans], [guide][borrow] | Simple EMI estimate → actual principal, interest and repayment ledger | Loans and entries / — | F | P0 Partial | Schedule reconciles to principal, including an irregular first period and zero interest. |
| Prepayment and closure | [Unspecified][borrow] | Estimated closing date → reduce EMI or tenure | Loan events / — | L/F | P1 Open | Compare interest and closing dates after several early payments. |
| Money lent | [Unspecified][lend] | Generic asset → party, disbursement and repayments | Receivables and entries / — | F | P1 Open | Principal receipt lowers the receivable without increasing earned income. |
| Budgets and alerts | [3 months / 5 years history][plans], [alerts][changes] | Spending totals → category limits, history and thresholds | Budgets and events / optional delivery service | F/J | P1 Open | Drill down from one budget to qualifying entries. Do not count transfers. |
| Goals | [3 / unlimited*][plans], [links and inflation][changes] | Manual changes with history or single asset → broker groups, projected target | Goals and links / — | F | P1 Partial | Linked values refresh. Show the inflation assumption and avoid duplicate sources. |
| Spending insights | [Basic Free, extended Pro][home] | Monthly chart → category drill-down, large expenses, cash flow | Derived reports / — | L/F | P1 Partial | Chart and transaction detail agree on the same filters. |
| Currency views | [Pro][home], [profile currency][changes] | INR display → profile base currency, native amounts and FX | Rate history / FX source | V/F | P1 Open | Historical totals use the correct observation date with missing-rate warnings. |
| Separate profiles | [1 / 10][plans], [combined Pro view][home] | One UID document → separate family and business workspaces | Profile membership / auth | F | P0 Open | Changing profile clears old state. Combined view respects access and base currency. |
| Shared dashboards | [None / 5 people][plans] | Owner only → grant, revoke and enforce least privilege | Membership, invitations / auth | F | P1 Open | Revocation denies subsequent reads. A viewer cannot mutate data. |
| Export and erasure | [Tier unspecified][home] | [JSON export and local comparison](BACKUP.md) → restore, CSV and deliberate removal | Export and deletion jobs / — | L/F | P0 Partial | Re-import a synthetic export, compare counts and balances, require deletion confirmation. |
| External API | [Pro][plans], [beta reference][api] | Firebase SDK only → profile-scoped read and write contract | Server API / auth | J | P2 Open | Enforce scope, validate input and return the original result on duplicate submission. |
| Apple Shortcuts | [Pro][shortcuts] | No integration → fast add | Restricted entry endpoint / Shortcuts | J | P2 Open | An add-only grant cannot list unrelated records. |
| Claude and ChatGPT | [Pro][assistants], [recent capabilities][changes] | No integration → scoped queries, recurring data and trade proposals | Consent, API and MCP / provider | V/J | P2 Open | Read access by default, preview and confirmation for writes, working revocation. |

## Independent scope

The broader calculator suite, tax tooling, arbitrary provider selection, private model hosting, PWA offline mutation queue, MCP server design and role hierarchy are WealthTracker goals. Their exact behavior or equivalence is unverified in the cited public pages. Treat them as proposals until implemented and tested. Do not infer that every broker, market or file format works from a general import claim.

[plans]: https://www.finboom.app/help/free-and-pro
[home]: https://www.finboom.app/
[changes]: https://www.finboom.app/whats-new
[accounts]: https://www.finboom.app/help/set-up-accounts
[entries]: https://www.finboom.app/help/add-entries
[privacy]: https://www.finboom.app/help/privacy-mode
[rules]: https://www.finboom.app/help/categorisation-rules
[recurring]: https://www.finboom.app/help/recurring-payments
[statements]: https://www.finboom.app/help/import-bank-statements
[holdings]: https://www.finboom.app/help/manage-holdings
[invest]: https://www.finboom.app/help/track-investments
[borrow]: https://www.finboom.app/help/loans-you-took
[lend]: https://www.finboom.app/help/loans-you-gave
[api]: https://www.finboom.app/developers/api
[shortcuts]: https://www.finboom.app/help/apple-shortcuts
[assistants]: https://www.finboom.app/ai-assistants
