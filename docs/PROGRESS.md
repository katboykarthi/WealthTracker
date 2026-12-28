# WealthTracker V2 progress

## Current priorities

Reconciled 28 December 2026. Use this list for work that spans multiple phases. Earlier sections record the scope and evidence for each phase.

### Release and device checks

- [x] Review the [deployed owner rules](VERIFICATION.md#monthly-plans-and-deployed-rules) and test [historical readers](VERIFICATION.md#historical-reader-checks) with synthetic records. The deployed profile policy allows monthly plans without validating their contents. Separate ledger paths are denied.
- [ ] Update installed clients before saving new formats, including contributions, settlement dates and linked transfers. Keep a [compatible recovery build](BACKUP.md#choosing-a-recovery-build). Verify [live persistence](BACKUP.md#check-persistence-after-sign-in), isolated sign-in and rollback. Keep production ledger migration disabled.
- [ ] Check screen readers, native contrast, mobile touch, keyboard resizing, safe areas, physical Back and installed PWA behavior on target devices.
- [ ] Verify an authorized INR quote, additional broker exports and real on-device mapping. The public USD example has passed.

### Owner decisions

- [ ] Decide how to count overlapping ledger and portfolio cash. Keep totals separate until then.
- [ ] Define insurance tracking scope and decide how to classify loan principal in expense reporting.

### Local backlog

- [x] Keep [Angel One import feedback](VERIFICATION.md#angel-one-after-unlock) visible through unlocking, column mapping, review and errors.
- [x] Prompt locally for [protected statement files](IMPORTS.md#password-protected-imports) and focus visible errors for unreadable imports. See [reader checks](VERIFICATION.md#locked-file-imports).
- [x] Show [imported credits and debits](IMPORTS.md#find-imported-income-and-expenses) across all dates on Income and Expenses, with [CSV verification](VERIFICATION.md#statement-totals-in-money).
- [x] Add [filtered activity export](VERIFICATION.md#filtered-activity-export) with a local JSON download and consent.
- [x] Flag [possible duplicate expenses](VERIFICATION.md#duplicate-expense-review) across saved manual and imported records.
- [x] Show [in-app loan reminders](VERIFICATION.md#loan-reminders) in Wealth → Liabilities.
- [x] Review [unlinked INR statement transfers](IMPORTS.md#review-statement-transfers) and exclude both sides from cash flow together.
- [x] Allow [multiple transfer choices and delayed credits](VERIFICATION.md#statement-transfer-choices) for unlinked INR imports.
- [x] Review [linked-account statement transfers](VERIFICATION.md#linked-statement-transfers) while preserving account balances, import undo and recovery in the updated build.
- [x] Add [recurring income and expense frequencies](VERIFICATION.md#recurring-template-frequencies) every two, three, six or twelve months. Update all clients before using them.
- [x] Add [weekly income and expenses](VERIFICATION.md#weekly-templates) with independent posting and skipping by date.
- [x] Apply [scheduled annual rates](VERIFICATION.md#scheduled-loan-rates) by EMI month to loan estimates, reminders and prepayment comparisons.
- [x] Support [short or long opening periods](VERIFICATION.md#first-emi-date) with an optional first EMI date and actual days over 365.
- [x] Support [irregular EMI dates](VERIFICATION.md#irregular-emi-dates) after the first payment, then return to a monthly schedule.
- [x] Support [mid-month rate changes](VERIFICATION.md#dated-loan-rates) with day counts for each rate and interest rounded once per EMI.
- [x] Record [cash in lieu of fractions](IMPORTS.md#cash-in-lieu-of-fractions) on manual stock splits and bonus shares, including optional account postings and corrections.
- [x] Match and replay [corporate action files](IMPORTS.md#corporate-action-files) with per-holding review, optional linked cash and session undo. Recognize additional [execution and exchange exports](IMPORTS.md#stock-trades).
- [x] Defer database loading until sign-in, separate React and [parse uploaded spreadsheets in a worker](VERIFICATION.md#startup-and-import-workers). Keep commercial and shared-profile features deferred.

## Core follow-up - Statement references

- [x] Check incoming credits and debits against saved statements when one bank reference is missing. Preserve exact matches, occurrence counts and account boundaries. See [verification](VERIFICATION.md#missing-statement-references).

## Core follow-up - Repeated loan activity

- [x] Review matching same-day amounts before recording another payment, prepayment or unpaid charge. Show the balance effect and clear confirmation when the entry changes. See [repeat checks](VERIFICATION.md#repeated-loan-activity).
- [x] Preserve same-ID retries, existing payment links and the stored record format. This check applies to a single loan's activity history.

## Core follow-up - Overlapping trade books

- [x] Use exact matches in overlapping broker reports to check same-day order before appending trades. Disable earlier fills and warn when timing is incomplete. Preserve saved history, cash records and existing manual matches. See [ordering checks](VERIFICATION.md#overlapping-trade-books).

## Core follow-up - Broker execution timestamps

- [x] Recognize full execution timestamps beside the trade date or in a standalone column. Check the printed day, keep settlement separate and sort same-day fills by execution time. See [verification](VERIFICATION.md#broker-execution-timestamps).

## Core follow-up - Dashboard charts

- [x] Load allocation and history charts independently when data is available. Keep the allocation list and snapshot history link outside the chart loading boundary.
- [x] Replace Dashboard's GSAP dependency with native entrance animations that respect reduced motion. See [Dashboard measurements](VERIFICATION.md#dashboard-chart-loading).

## Core follow-up - Broker settlement review

- [x] Preview settlement dates from direct files and mapped trade books. Keep trade-date posting as the default. Save a later date only for opted-in new cash postings. Preserve matching, execution order and realized gains.
- [x] Check cross-month balances, reversal, restore, retry and older readers. See [settlement checks](VERIFICATION.md#broker-settlement-review). Update all devices before using this option.

## Core follow-up - Recovery compatibility

- [x] Compare synthetic transfers, trade cash, reversals, stock actions and plan changes against [historical readers](VERIFICATION.md#historical-reader-checks). Document recovery limits in [Backup](BACKUP.md#choosing-a-recovery-build).
- See [release and device checks](#release-and-device-checks) for installed clients and live persistence.

## Core follow-up - Dashboard loading

- [x] Defer Dashboard charts and animation code until the workspace requests the page. Check all 11 routes on first load and offline reload. See [startup checks](VERIFICATION.md#dashboard-loading).
- [x] Measure the JavaScript dependencies for the signed-in Dashboard separately from the entry page. The main bundle still exceeds the Vite warning threshold.

## Core follow-up - Account and cash summary formatting

- [x] Group account totals and balance labels by currency while keeping the original minor units. History search accepts amounts with or without separators.
- [x] Income, Expenses and Insights use two decimal places in the shared period summary, including signed net cash flow. Entry values, stored amounts and export formats are unchanged.
- [x] Retained the Phase 9 skip link minimum of 48 px. See [formatting verification](VERIFICATION.md#account-and-summary-formatting).

## Phase 9 - Compatibility, startup and release checks

- [x] Integrated Antigravity's account action alignment and used the shared target size for the keyboard skip link.

- [x] Synchronized the four workspaces at `083ec37`. Preserved the separate gallery and line-ending changes.
- [x] Reviewed deployed Firestore rules read-only. The current owner document permits monthly plans. Server-side plan validation and separate ledger permissions differ from the emulator. No production data access or deployment.
- [x] Added a warning before the first monthly target save. Removing the last target omits the optional key. Active targets still require updated readers on every device.
- [x] Deferred ten secondary pages. Initial main JavaScript fell from 1,666.87 to 1,264.20 kB. Verified cached modules and styles, offline reload and update handling. The bundle warning remains.
- [x] Verified the public USD demo quote through the application adapter in Chrome and Node. See [release evidence](VERIFICATION.md#phase-9-verification).
- Remaining checks and decisions are tracked under [current priorities](#current-priorities).

## Combined UI hardening checkpoint

- [x] Passed the serial checks on 27 December 2026. Lint, 1,029 tests, external build, full Chrome run and demo Firestore checks passed. The main bundle size warning remains.

- [x] Verified that `dev/integration` at `8d2f0c9` already included the four requested UI commits. Kept the existing high-contrast refinement. No gallery or line-ending edits were imported.
- [x] Clear the isolated finance fixture's theme and privacy settings on exit. The workspace also starts in a new browser context.
- [x] Group rebalancing amounts without rounding minor units, keep transfer correction actions in the modal footer and align monthly instrument names with their amounts. See [combined verification](VERIFICATION.md#combined-ui-hardening).
- Phase 9 reviewed deployed rules and the USD example. See [current priorities](#current-priorities) for remaining checks and decisions.

## Phase 8 - Loan layout and cross-browser checks

- [x] Integrated the responsive payment split and right-to-left expense picker. The [layout check](../qa/loan-layout.cjs) passed 18 cases across Chrome, Firefox and WebKit.
- [x] Confirmed the storage failure reported by UI was already resolved in the Phase 6 combined run.
- See [release and device checks](#release-and-device-checks) for rollout status.

## Phase 7 - High contrast icons

- [x] Integrated the Phase 7 UI work from `820479c`. Where supported, masked icons inherit the foreground selected for their parent in forced colors.
- [x] The [browser mask check](../qa/icon-masks.cjs) covers light and dark forced colors in Chrome. Native high contrast still needs verification.

## Phase 6 - Icon resilience and release checks

**27 December 2026 | Local verification.** See [results and compatibility](VERIFICATION.md#phase-6-verification).

- [x] Combined the UI audit and fallback with checks for inherited property names and invalid inputs. Existing icon sizes and accessible control labels are unchanged.
- [x] Verified actual icon masks and navigation with Chrome, Firefox and WebKit. Local data tests, emulator, lint, build and full Chrome run passed after isolating browser preferences between suites.
- Phase 4 rejects even an empty contributions list. Phase 9 omits that key after final removal. See [current priorities](#current-priorities) for rollout and performance work.

## Phase 5 - Saved allocation plans and asset details

**27 December 2026 | Local implementation.** See [contracts](UI_CONTRACTS.md#phase-5-saved-plans-and-device-settings) and [checks](VERIFICATION.md#phase-5-verification).

- [x] Plan > Allocation saves region assignments and monthly investment splits by currency. Reviewing a split leaves balances and transactions unchanged.
- [x] Wealth > Assets supports dated values for retirement savings, precious metals and property, with manual review and backup validation.
- [x] Workspace preferences offer device privacy, channel status, help and installation when supported. Anyone with access can reveal a hidden page.
- Phase 9 reviewed the deployed rules and older readers. See [current priorities](#current-priorities) for device checks and decisions. Outbound delivery remains deferred.

## Phase 4 - Corrections and planning tools

**27 December 2026 | Local implementation complete.** The [five scoped workflows](MASTER_PLAN.md#phase-4---corrections-and-planning-tools) build on `21929a6`. See [combined verification](VERIFICATION.md#phase-4-verification).

- [x] Money > Accounts > All transfers > Correct preserves the original transfer, previews all affected balances and saves both events together.
- [x] Wealth > Assets > Add asset supports grouped search. Batch activity previews ordered trades or dividend receipts for existing stocks in the selected currency.
- [x] Plan > Allocation opens geographic exposure and ten independent scenario estimates. Geographic assignments last only while the preview is open.
- [ ] Phase 5 delivered persistent regions and portfolio-wide contributions. Decide on account inclusion before combining cash holdings and ledger balances. Commercial features, shared profiles and external feedback remain deferred for personal use.

## Phase 3b - Portfolio review panels

Integrated the three Antigravity panels from the Phase 3b handoff. Cash comparison shows a same-currency sum and the account difference only for reliable values. Stock receipts open the existing income editor. Historical confirmation handles offline, stale and retry states. See [verification](VERIFICATION.md#phase-3b-verification).

Next is workflow 06, guided transfer correction. Keep both original postings visible and save reversal and replacement together.

## Phase 3 - Portfolio and history

**27 December 2026 | Integrated locally on dev/integration from 22823c0.** See the [four scoped workflows](MASTER_PLAN.md#phase-3---portfolio-and-history) and [combined checks](VERIFICATION.md#phase-3-verification).

- [x] Compare the selected ledger account with same-currency cash holdings. Record and inspect dividend receipts from a stock.
- [x] Review and append past snapshots under Wealth > Net Worth. Retain duplicate days and negative totals. Unknown debt stays unknown and excludes the sample from the trend.
- [x] Open Wealth > Liabilities > Activity to link an existing expense to a recorded payment. Unmatch before statement undo. Both actions preserve cash and principal. Recovery rejects broken references.
- [ ] Decide how to handle overlapping account and holding balances before enabling inclusion. Keep current totals unchanged. Irregular first periods and principal classification remain outside this phase.

## Phase 2 - Money management

**26 December 2026 | Local implementation complete.** All five [Phase 2 deliverables](MASTER_PLAN.md#phase-2---money-management) are integrated. Open Money > Income or Expenses for categories and rules, Accounts for monthly limits and schedules, or Insights > Explore activity for search and comparisons.

- [x] Stable assignments, archive, rename and reviewed rules preserve history. Checked bulk assignment and statement undo after classification.
- [x] Category limits support refunds, credit, previous-month copy and optional carry. Monthly templates support calendar review, missed months, confirmation, skip and stop.
- [x] Filter activity, inspect both transfer legs, return from quick actions and reconcile category details with monthly cash flow. See [verification](VERIFICATION.md#phase-2-verification) for results.
- [ ] Before deployment, verify production permissions and recovery on older profiles. Extra frequencies and permanent category deletion remain outside this phase.

## Phase 1 - Accounts and transaction integrity

Phase 1 combines Core and Antigravity on `dev/integration` from the documentation checkpoint `1f82067`. See [combined checks](VERIFICATION.md#phase-1-combined-verification).

- [x] Add optional exact dates and a same-currency account choice for new income, expenses and refunds. Keep unlinked entries on the existing path. Use Accounts to link an existing eligible entry.
- [x] Preview the resulting balance and commit the new row and link in one transaction. Retry with the same identity. Require reversal before changing a posted amount or deleting its source. Preserve the cash record after reversal.
- [x] Preview both transfer balances. Correct a posted transfer by reversing it and entering a replacement. The existing report-only transfer classification never posts either leg.
- [x] Exercise lost responses, reload, competing edits, statement reconciliation, backup recovery and denied access with synthetic data. See [Core checks](VERIFICATION.md#phase-1-payment-checks).
- [x] Connect the searchable account selector, balance preview and retry banner to the cash editor. Keep the submitted draft locked during an uncertain save. Confirm that searching without matches cannot submit the form.
- [x] Apply the Antigravity handoff on `dev/integration`. Retain selector keyboard and accessible name fixes, merge shared field changes and exclude the separate UI checkout's `qa/finance.cjs` edits.
- [x] Browse and filter accounts, inspect paired transfers and reverse from history. Switch between import cards and the table without changing the reviewed batch. Manage quote consent and paused listings in the session card. Retain recovery-copy verification during backup errors.
- [x] Keep the existing specialist editors for bank setup, investment receipts, FX quotes, file mapping, broker matching and restore confirmation. The UI gallery includes alternative forms for future evaluation. Their presence does not imply a second active workflow.
- [ ] Real provider coverage, on-device inference and production persistence and access checks remain unverified. Keep cash separate from wealth totals until a matching policy is agreed.

## Personal tracker status - 26 December 2026

The source reviewed for this documentation pass was `1c8b365` on `rebuild/wealthtracker-v2`. It included `origin/main` (`4781756`) and the four [PR follow-up fixes](VERIFICATION.md#pr-5-regression-checks) through `5ccfd8e`. At review start the branch was 34 commits ahead of its remote. These local changes do not establish deployed behavior.

The committed tips of the Codex and integration checkouts (`efcbf23`) and UI checkout (`7fcfd69`) were already included. The separate UI checkout had uncommitted `qa/finance.cjs` edits. They remain outside this review's implementation baseline. The rebuild checkout also had an untracked `.claude/` directory. No parallel worktree was changed.

The [reference review](WORKFLOWS.md#desktop-workflow-map) is complete for the supplied desktop set. The [existing UI slices](UI_PROGRESS.md), Material 3 Expressive changes, Wrapped and cleanup remain in place. That documentation review preceded Phase 1.

Bank accounts, reviewed uploads and Angel One equity imports are available. Automatic prices depend on a supported listing and an active quote session. Use **Wealth > Assets > Update prices** for older holdings missing a listing. Real provider coverage remains unverified.

For the [personal scope](MASTER_PLAN.md#personal-use-takes-priority), treat broader phase checklists as a backlog. Prioritize issues affecting the owner's actual accounts and files.

**Commit cadence** - Update this checklist as work progresses. Keep changes uncommitted until the entire phase is complete and verified, then make one commit covering the phase.

### Desktop checkpoint

- **Done** - Reviewed 156/156 PNGs at contact-sheet scale. [40 workflow groups](WORKFLOWS.md#desktop-gap-register) cover four implemented tasks, 26 partial flows, nine missing flows and one unverified group. Counts refer to source scope, not passing tests. The existing workflow filename and links were already current.
- **Done** - Phase 1 local implementation and integrated checks are tracked above.
- Phase 2 delivered stable category identities, budgets and reviewed classification rules. The [cash overlap decision](#owner-decisions) remains open.
- **Decisions** - Should linking require an explicit payment day even for legacy rows? Should one account replace a matching cash asset in wealth totals or remain ledger-only? Proposed defaults are an explicit day for new links and ledger-only inclusion until a mapping is confirmed.

## PR #5 fixes · 26 December 2026

- [x] Exclude fixed bank import rows with a missing direction when a direction column exists.
- [x] Check saved manual prices against the local calendar before applying exchange-dated quotes, including after restarting automatic prices.
- [x] Carry explicit trading symbols and exchanges from Angel One reports into eligible holdings. Show the proposed quote listing during review.
- [x] Replay same-day fills by execution time and retain source order for ties and untimed days. See [verification](VERIFICATION.md#pr-5-regression-checks).

## Automatic prices and account imports

Requested 25 December 2026. Checked against the existing quote dialog, account form and upload paths. See the individual checkboxes for delivery status.

- [x] Prefill new stock prices and revalue saved and imported holdings with [session quotes](INTEGRATIONS.md#automatic-stock-prices).
- [x] Resume quote batches at the interrupted listing after a rate limit. Keep the provider cooldown and allow the next eligible Indian check to retry. Synthetic quote tests (29), lint and an external build passed with the existing size warning. Skipped browser and emulator runs for this session-only change.
- [x] Add Stock offers Retry quote after a failed automatic lookup. Six targeted tests, lint and an external build passed with the existing size warning. Used synthetic quotes and skipped browser and emulator runs.
- [ ] Verify real provider coverage with an authorized provider account. Managed credentials and exchange-level timestamps remain open.
- [x] Add [bank account setup](IMPORTS.md#bank-account-setup), masked endings and edit protection for opening balances.
- [x] Link selected INR statement rows to [saved savings or current accounts](IMPORTS.md#post-a-statement-to-a-saved-account) with balance preview, retry and compensating undo.
- [x] Open the general statement mapper from an active INR savings or current account with the selected ID prefilled.
- [x] Read [text-based INR bank PDFs](IMPORTS.md#text-pdf-bank-statements) locally. Check page layout and running balances, then require row selection. See [verification](VERIFICATION.md#account-shortcut-and-pdf-statements).
- [x] [Link older statement batches](IMPORTS.md#link-an-earlier-statement) to an explicitly selected INR bank account. Review balances and reverse postings while keeping income and expense records.
- [x] Support semicolon CSV and tab-separated uploads plus additional PDF headings. See [synthetic browser, emulator and unit checks](VERIFICATION.md#historical-statement-links-and-file-formats).
- [x] [Compare running balances](IMPORTS.md#automatic-running-balances) with bank and broker ledger movements before import. Distinguish the file from the selected subset.
- [x] Sum [itemized trade charges](IMPORTS.md#itemized-trade-charges) after confirmation and guard against duplicate fees. See [verification](VERIFICATION.md#running-balances-and-itemized-trade-charges).
- [x] Add [mapped Angel One reports](IMPORTS.md#map-bank-and-angel-one-reports) for INR equity executions, holdings updates and read-only cash ledgers. Check matching snapshots and broker trades for overlap.
- [x] Add manual INR bank statement mapping, [optional on-device suggestions](IMPORTS.md#optional-on-device-suggestions), consent and rejection tests.
- [x] Exercise synthetic imports, repeat uploads, overlap protection, cancellation and undo in [browser checks](VERIFICATION.md#mapped-reports).
- [x] Preserve the [reported value, price and date](IMPORTS.md#original-holding-prices) for new stock and fund imports across session quotes and saved updates.
- [x] Connect Antigravity’s 2026 Wrapped to [annual cash flow and snapshots](INTEGRATIONS.md#2026-wrapped) in Money → Insights.
- [x] Support combined date-time values, `Date & Time` headings and `Dr.`/`Cr.` markers across bank, PDF and mapped Angel One imports, and clarify explicit `BSE:INFY` listing guidance. See [verification](VERIFICATION.md#date-time-and-drcr-import-support-explicit-bse-listing-guidance).
- [x] Integrate quote timing, post-close hourly INR refresh, exchange-timezone quote date validation, extra import aliases and `dev/antigravity-ui` (`7fcfd69`). See [verification](VERIFICATION.md#quote-timing-exchange-timezone-dates-codex-and-ui-integration).
- [x] Automatically map fill dates, quantities and prices in trade books. A synthetic partial fill imported 3 of 10 ordered shares. Lint, 22 report tests and an external build passed with the existing chunk warning. Skipped browser and emulator suites for this parser-only change.
- [x] Mapped holdings now recognize additional quantity headings, Cost Price and Market. A synthetic snapshot retained quantity, cost, exchange and value. Lint, 23 report tests and an external build passed with the existing chunk warning. Skipped browser and emulator runs for this mapping change.
- [x] Text PDFs accept combined Ref No./Cheque No. and Dr/Cr Indicator headings. A synthetic payment kept its reference and debit sign. Blank directions still block import. Lint, 13 PDF tests and an external build passed with the existing size warning. Skipped browser and emulator checks for this parser change.
- [x] Accept on-device column suggestions in a single Markdown JSON block with the same mapping checks as plain JSON. Mock responses, 24 report tests, lint and an external build passed with the existing size warning. Skipped browser and emulator runs.
- [ ] Verify additional brokerage exports and real on-device inference.

Work on `rebuild/wealthtracker-v2`. Follow [the master plan](MASTER_PLAN.md) §41. The summary roadmap groups phases 3 and 4 together. Keep this file updated in each implementation session.

## Dividend returns and monthly income · 25 December 2026

- [x] [Link dividends](INTEGRATIONS.md#dividend-returns-and-monthly-income) to a stock in the same currency. Compare returns with and without receipts in both stock reports. Keep unlinked income separate.
- [x] Show monthly dividends, interest and the investment income share of reported income by currency and period. [Verification](VERIFICATION.md#dividend-returns-and-monthly-income) covers payment dates and eligibility.

## Combined portfolio performance · 25 December 2026

- [x] Fetch [USD/INR rates](INTEGRATIONS.md#usd-and-inr-rates) automatically for Net Worth. Preserve manual overrides and show constant-rate gain with cost coverage.
- [x] Calculate [combined stock returns](VERIFICATION.md#combined-portfolio-performance) in INR using dated rates. Expose the effective rate dates and the excluded positions. Interest and actual broker FX costs remain outside this calculation.

## Performance and price updates · 25 December 2026

- [x] Show [stock XIRR and CAGR](VERIFICATION.md#stock-returns-and-price-updates) with date and coverage checks. Keep INR and USD separate and distinguish realized sales from open positions.
- [x] Review and save a batch of manual stock prices and fund NAVs. Fetch dated NAVs for eligible INR funds on demand using only scheme codes.
- [x] Fetch [stock quotes](INTEGRATIONS.md#stock-quotes) on demand for mapped INR and USD listings, then review before saving. Provider coverage depends on the key. This on-demand action is independent of the opt-in session refresh above.
- [x] [Preview rebalancing](VERIFICATION.md#stock-quotes-and-rebalancing) using new contributions alone or full adjustments in one currency at a time.
- [x] Verify public demo quotes through the price dialog for NSE, BSE and Nasdaq. NYSE and personal plan entitlements remain unverified. The return calculation excludes unlinked income and positions without complete trade dates.

## Portfolio and local integration · 25 December 2026

- [x] Record and correct [stock splits and bonus shares](IMPORTS.md#splits-and-bonus-shares) in INR and USD, keeping cash unchanged. [Verification](VERIFICATION.md#stock-actions-and-portfolio-reports) includes partial sales, corrections and restore.
- [x] Export a [portfolio snapshot](INTEGRATIONS.md#portfolio-totals) for one currency with a separate read-only MCP scope.

## Investment income · 25 December 2026

- [x] Record [dividends and interest](VERIFICATION.md#dividends-and-interest) with the payment date. Review INR and USD separately by period and source, filter the list by payment type and classify existing statement credits in place.

## Stock trades · 25 December 2026

- [x] Record manual INR and USD stock purchases and sales. Include fees, match fractional shares in first-in, first-out order and keep realized gains separate from changes in market value. [Verification](VERIFICATION.md#stock-trades) covers partial sales, closed positions, import protection, backup review and concurrent edits.
- [x] Import [standard broker executions](IMPORTS.md#stock-trades) from CSV, XLS and XLSX. Link matching manual trades, reject conflicting references and preview FIFO results. [Verification](VERIFICATION.md#broker-trade-imports) covers two currencies, offline retry and replay from another client.
- [x] [Post stock trade cash](VERIFICATION.md#stock-trade-cash-postings) to a selected INR or USD account. Save holdings and cash together, reconcile active links during restore and support cash-only reversals.
- [x] [Correct manual trades and undo broker imports](VERIFICATION.md#trade-corrections-and-import-undo). Keep matched manual trades, recalculate FIFO gains and reverse linked cash once.
- [x] PR #5 and the tested later readers replayed linked trade postings, splits and bonus shares. PR #4 rejects trade postings even after reversal.
- [x] Added reviewed file-based actions and additional broker layouts. Holdings reports supply opening balances only. Real export verification remains under release checks.

## Account currencies and exchange rates · 25 December 2026

- [x] Show separate active balances by currency. Cross-currency transfers can record a manual rate, date and source. Keep the actual credited amount, the rounded quote and the exact rounding difference. See [verification](VERIFICATION.md#account-currencies-and-exchange-rates).
- [x] Monthly templates suggest the original day or the last day of a shorter month. Dates remain editable and posting still requires confirmation. Five account tests, lint and an external build passed with the existing size warning. Skipped browser and emulator runs.
- [x] Monthly plan counts pending recurring entries in the selected currency and lists them first by suggested date. Posting remains manual. Six account tests, lint and an external build passed with the existing size warning. Browser and emulator runs skipped.
- [x] Monthly plan separates pending recurring income and expenses from recorded totals. Six account tests, lint and an external build passed with the existing size warning. Skipped browser and emulator checks. Posting still requires confirmation.
- [x] Focus income, expenses, monthly budgets, recurring items and new accounts on INR and USD. Both currencies are available from the first entry. Cash reporting and planning share the selection during a session. Existing records in other currencies remain accessible.
- [x] Show [combined INR and USD net worth](VERIFICATION.md#combined-inr-and-usd-net-worth) using a dated manual rate. Keep the original balances visible and snapshots in INR.
- [x] PR #4 rejects the optional transfer quote. PR #5 and the tested later readers accepted it. Additional currency precision work is deferred per owner preference.

Repeatable migration runs and a trusted migration review service are deferred at the owner's request. Production cutover remains pending.

## Dependency remediation · 24 December 2026

- [x] Replace react-scripts with Vite and separate Jest and ESLint tooling. Root, QA and integrations audits now report zero findings. Verification and Pages builds fail on low or higher findings.
- [ ] Track ESLint 10 compatibility in the React lint plugins and remove Jest dependency overrides when upstream ranges include fixes. See [verification](VERIFICATION.md#dependency-remediation).

## Migration rehearsal · 24 December 2026

- [x] Verify saved tracker data from a fresh owner client in the demo emulator. Guard reviewed migrations with a [legacy write lock](architecture/0001-backend.md#legacy-profile-write-lock-in-the-demo) through interrupted rollback.
- [ ] Confirm [live persistence after reload and sign-in](BACKUP.md#check-persistence-after-sign-in). Existing-account login was confirmed separately. The demo lock has no effect on production.
- [x] Rehearse the [per-profile cash read switch](architecture/0001-backend.md#read-only-cash-preview) in the demo. Both stores stay read-only during verification and preview.
- [x] Export and reconcile [independent transfers after rollback](architecture/0001-backend.md#returning-with-later-transfers) in the demo. Verify the recovered book from a fresh client and retry without duplicating events.
- [x] Recover INR transfers with different debit and credit dates in the demo, including month boundaries. Keep one transfer ID and reconcile each account on its own posting day.
- [x] Rehearse a [writable transfer session](architecture/0001-backend.md#writable-transfer-session) in the demo with paired INR postings, reversal, restart, journal verification and a reviewed return.
- [x] Rehearse [unmatched account recovery](architecture/0001-backend.md#unmatched-account-recovery) with explicit destinations, new opening entries and preservation of other accounts.
- [x] PR #4 rejects separate credit dates. PR #5 and the tested later readers preserved the credit posting date. Cross-day recovery remains demo-only. New ledger accounts and other ledger entry types remain outside the writable session.

## Phase checklist

- [x] 1. Discovery and risk reduction. Audit source, public documentation, architecture, build, calculations and visual baseline.
- [x] 2. Foundation. Shared controls, asset icons and the legacy wrapper migration are complete for personal use.
  - [x] Both stock pricing key inputs use the shared password field. Session validation errors are linked to the input. Lint, 28 targeted tests and an external build passed with the existing size warning. Browser and emulator checks skipped.
  - [x] Imports, backup comparison, recovery verification and theme images share a file picker that resets for repeat selections. Lint, 75 targeted tests and an external build passed with the existing size warning. Browser and emulator runs skipped.
  - [x] The allocation legend and theme image picker share an action row. Exact allocation percentages use the shared text field with an external error link. Lint, 42 targeted tests and an external build passed with the existing size warning. Browser and emulator checks skipped.
  - [x] Moved the accent picker into shared controls and the ten asset icon names into the asset definitions. Verified icon names against the registry. All 80 targeted tests, lint and an external build passed with the existing size warning. Skipped browser and emulator runs.
  - [x] Dashboard allocation and cash flow use compact shared empty states. Removed the unused compatibility module. All 16 targeted tests, lint and an external build passed with the existing size warning. Browser and emulator checks skipped.
- [ ] 3. Application shell (implemented in synthetic sessions). Chrome, Firefox and WebKit cover keyboard navigation, browser history and dialog handling. The owner confirmed existing-account sign-in on Pages. Physical device and assistive technology checks remain open.
  - [x] Skip to content is the first keyboard stop. Enter focuses the current panel without changing the URL or history entry. Passed 10 targeted tests, lint, an external build (existing size warning) and eight synthetic Chrome navigation scans at 320, 390, 768 and 1440 px. Full browser and emulator suites skipped.
  - [x] Preserve keyboard focus when switching between sidebar and mobile navigation. Chrome reproduced lost focus at 390 px before the fix and confirmed Wealth retained focus at 1440 to 390 to 1440 px without changing history. Ten targeted tests, lint, eight Chrome scans and an external build passed with the existing size warning. Full browser and emulator suites skipped.
  - [x] Browser titles identify the current page and Dashboard view using navigation labels only. Verified Back and Forward titles in Chrome at four widths. Ten targeted tests, eight navigation scans, lint and an external build passed with the existing size warning. Full browser and emulator suites skipped.
  - [x] WebKit skipped the first link until Skip to content had an explicit tab index of zero. The unchanged navigation suite passed on Chrome, Firefox and WebKit at 320, 390, 768 and 1440 px (24 scans). Ten targeted tests, lint and an external build passed with the existing size warning. Skipped full browser and emulator suites.
- [ ] 4. Existing screens. Shared controls cover the ten original routes and the new Accounts route. Physical devices and assistive technology still need verification.
  - [x] Income and Expenses show bank references in the list and deletion review. Search supports references, dates and months. Passed 125 targeted tests, lint and an external build with the existing size warning. Skipped browser and emulator suites.
  - [x] Accounts > Reconcile previews the balance on the statement date and the difference before saving. Exact matching remains required. Passed 33 targeted tests, reconciliation replay, 46 Chrome account and sync scans, lint and an external build with the existing size warning. Skipped full browser and emulator suites.
  - [x] Account history shows matched transaction names and references and supports signed amount searches. Verified reversed payments at 320 and 1440 px. Passed 13 targeted tests, reconciliation replay, 46 Chrome account and sync scans, lint and an external build with the existing size warning. Full browser and emulator suites skipped.
  - [x] Account history filters by posting month and shows opening and closing balances independently of search. Verified inactive months and a transfer credited the following month. Passed 34 targeted tests, reconciliation replay, 46 Chrome account and sync scans, lint and an external build with the existing size warning. Full browser and emulator suites skipped.
  - [x] Monthly account history separates credits, debits and net movement from the opening balance. Checked reversals, inactive months and filtered results. Passed 34 targeted tests, reconciliation replay, 46 Chrome account and sync scans, lint and an external build with the existing size warning. Full browser and emulator suites skipped.
  - [x] Monthly JSON statements include reviewed account totals and dated transactions with running balances. Verified backdated entries, confirmation and full-month downloads during search. Passed 35 tests, reconciliation replay, 46 Chrome account and sync scans, lint and an external build with the existing size warning. Full browser and emulator suites skipped.
  - [x] Added CSV alongside JSON for monthly account statements. SheetJS verified decimal balances, quoted account names and formula-like text. Chrome verified both downloads and confirmation at 320 and 1440 px. Nine targeted tests, 46 account and sync scans, lint and an external build passed with the existing bundle size warning. Skipped full browser and emulator suites. Direct Excel and Google Sheets checks remain open.
  - [x] Link record shows names, available bank references and the balance after linking. Verified selection changes and reconciliation at 320 and 1440 px. Passed 12 targeted tests, 46 Chrome account and sync scans, lint and an external build with the existing size warning. Full browser and emulator suites skipped.
- [ ] 5. Financial expansion. Saved accounts, paired transfers, cash links, history, budgets, recurring templates, actual loan activity and [reviewed restore](BACKUP.md#restore-reviewed-records) are implemented. Production rules, separate ledger migration, [remaining portfolio and cash features](AUDIT.md#separate-financial-work-still-open), automation and sharing remain open.
  - [x] Reviewed the [desktop workflow map](WORKFLOWS.md#desktop-workflow-map) against the eleven active routes and existing finance components. All 156 local web PNGs were inspected, including menus, forms, dialogs, empty and populated states and alternate views. Kept the images out of Git. No browser session or account changes were needed.
  - [x] Reconciled the earlier public capability matrix with the source, including monthly limits and templates, account history, paired transfers, loan activity, SIP/RD payments, returns and reviewed recovery. Checked local filenames, coverage counts, Markdown links and the Git diff. Documentation only. Lint, app tests, build, browser and emulator runs skipped.
  - [x] The [personal workflow priorities](MASTER_PLAN.md#workflow-priorities-after-the-desktop-review) now include exact payment dates and optional accounts for new cash entries, category budgets, reviewed rules, historical totals and manual loan matching to existing expenses. Phases 1–3 record implementation and checks. Cash inclusion remains an [owner decision](#owner-decisions).
- [ ] 6. Advanced integrations. A scoped offline shell, monthly and portfolio exports, read-only MCP server and local model adapter have isolated verification. See [local setup](INTEGRATIONS.md). Live provider and device checks remain open.
- [ ] 7. Quality. Cleanup, security, accessibility, visual coverage and performance.
- [ ] 8. Release. [PR #4](https://github.com/katboykarthi/WealthTracker/pull/4) merged and deployed. Existing-account login confirmed by the owner. Verify live persistence and release rollback before closing this phase.

## 2026-12-23

Fetched both origins. WealthTracker starts from the previously pushed redesign at `96131094212bbf486ad193711d7119771fc8b3d1`. Default branch `main` was `94359b476e2b73f16bac9b603eb795ef69b7444d`. Essentials was inspected at `origin/main` without touching the local conflict. Saved the complete attachment in [MASTER_PLAN.md](MASTER_PLAN.md).

### Evidence and decisions

- [x] [Audit and cleanup findings](AUDIT.md) cover ten active routes, calculations, hooks, deployment and known risks.
- [x] [Essentials source map](ESSENTIALS.md) identifies 18 Compose references at `6dce7cd` and web translations.
- [x] [Workflow inventory](WORKFLOWS.md) compares 36 publicly documented workflows, tier evidence, gaps and acceptance tests. No private access.
- [x] [ADR 0001](architecture/0001-backend.md) retains Firebase Auth and Firestore, records the legacy schema, proposes profile-scoped ledger migration, and compares costs, hosting and market data. No migration, billing or provider enrollment.
- [x] [Verification](VERIFICATION.md) records the baseline, 14 passing tests, clean lint, production build, 20 before and 20 current viewport captures, eight navigation widths and two dashboard axe scans. Screenshots remain local under `artifacts/v2/`.

### Commits on the development branch

| Commit | Scope |
|---|---|
| `0d58b13` | Original prompt, contributor instructions and progress checklist |
| `f253659` | Isolated visual fixture, financial tests, lint, Hook cleanup |
| `e31a00c` | Cloud hydration guard, stale-session isolation and retryable changed-field saves |
| `63e6f31` | Shared rounded icons, five aligned destinations, theme controls, selected foreground and reduced dashboard motion |
| `985020c` | Local calendar-day filtering and end-of-day regression test |
| `63a75b5` | Allocation and Import contrast, accessible inputs and [local screenshot viewer](../qa/compare.html) |
| `4cdc4fb` | Phase 1 handoff, audit, research, architecture and verification |
| `3c91086` | Generated palettes, device-local preview and image extraction, type, motion, controls and development gallery |
| `a35d0ab` | Dashboard summaries and charts, keyboard tabs, dialogs and expanded theme checks |
| `cdb162c` | Adaptive rail and dock, sign-in, loading, onboarding and recovery states |
| `48ca574` | HDFC review and undo, calendar-day validation, duplicate matching and deferred spreadsheet loading |

### Continuation on 23 December

Resumed at `63a75b5ac5bcaba1fd4c8035f88d9cc849b8556b` with two unpushed commits and the completed discovery notes. Fetched origin, checked the attached brief against the master plan, preserved the notes in `4cdc4fb` and saved the previous local viewport captures in `artifacts/v2/phase1`. The Essentials checkout still has the original conflict.

- [x] [Design system](DESIGN_SYSTEM.md) documents HCT roles, previous preference keys, local image selection, system font, reduced motion, controls and component locations. The local dashboard uses connected summaries and named tabs. The development gallery uses `#design-system`.
- [x] Entry gates keep loading, failed reads and onboarding separate. The 768 px rail starts compact. Mobile scrolling ends above the dock. Google identity and cloud writes use the existing hook.
- [x] [Statement review](IMPORTS.md) replaces HDFC name-based overwrites with append-only selection and batch undo. Invalid dates stay unposted. Excel processing loads on demand. No historical records or deployed rules were changed.
- [x] [Verification](VERIFICATION.md#foundation-shell-and-statement-review) covers 92 tests, lint, production build, 57 current synthetic captures, eight widths, 36 axe scans and 54 local comparison pairs.

## 2026-12-24

Resumed at `e2498b2` after fetching origin and checking the clean development branch. Preserved the earlier screenshots locally under `artifacts/v2/phase3`. See the [current checks](VERIFICATION.md#wealth-money-and-goals) and [calculation decisions](AUDIT.md#wealth-money-and-goals-follow-up).

- [x] `50cd2fa` adds responsive tables and cards, a labeled keyboard-scrollable deletion review, filters, chart and amount helpers.
- [x] `50e6669` rebuilds Assets, the generic and five specialized investment editors, Liabilities and Net Worth. Totals and snapshots use the recorded balance. The separate EMI estimate excludes interest.
- [x] `b43c0a7` unifies Income, Expenses and Insights. Editing notes preserves original statement dates and IDs. Changing the reporting month explicitly moves the entry to the first of that month.
- [x] `fe784df` moves dashboard lists and Goals to the same records view. Goal progress resolves old string links to numeric asset IDs, with a manual fallback when the asset is unavailable.
- [x] `a009150` adds synthetic browser scenarios, including linked goals, fund lookup fixtures, cross-page deletion and cross-month editing. Lint and CI build passed. Seven suites passed 127 tests. Chrome recorded 69 current captures, 87 axe scans without reported violations and 80 verified local comparison pairs.

### Allocation, Import and concurrent writes

Resumed from `bb411c8ab99e7ae59cfa21d7ffafea55892c29f8` after fetching origin and checking status. Saved the previous screenshots locally in `artifacts/v2/phase4`. See [verification](VERIFICATION.md#allocation-import-and-concurrent-writes), [calculation notes](AUDIT.md#allocation-and-import-follow-up) and [import support](IMPORTS.md).

- [x] `ca61e1d` adds a profile repository, conflict detection, per-owner allocation drafts and an isolated Firestore emulator check. Tested concurrent sessions, account isolation and 2,000 synthetic entries. No rules deployed.
- [x] `34acba5` connects the Allocation editor, reset, save, retry, conflict recovery, keyboard controls, portfolio details and currency-specific comparisons.
- [x] `9aa6566` adds Angel One review, standard files with fixed columns and history derived from surviving records. Saved statement batches can be undone across sessions. Holding updates require explicit selection.
- [x] `9a32881` and `6014355` extend browser checks and fix the Allocation legend. Lint, 164 tests, CI build, eight navigation widths and 112 axe scans passed. Captured 73 current images and checked 104 local comparison pairs.

### Portfolio valuation, loan schedules and linked goals

Resumed on 24 December at `2a958a57bf96551374e2c4564f9c274c01105dd3` after fetching origin. Continued the unfinished valuation changes and retained the earlier images in `artifacts/v2/prevaluation`. See [calculation assumptions](AUDIT.md#valuation-and-repayment-assumptions) and [verification](VERIFICATION.md#portfolio-valuation-loan-schedules-and-linked-goals).

- [x] `9fe0375` adds calendar-based deposit estimates, recorded balance overrides, decimal positions, unknown costs, price dates and safer statement updates.
- [x] `24dcc23` shares per-currency valuation across Assets, Allocation, Dashboard, Net Worth, Goals and new snapshots. Deleting a linked asset shows its effect and saves the inactive link with the removal.
- [x] `5934292` adds monthly fixed-rate amortization, interest and principal breakdowns, payoff date checks and a responsive schedule. The recorded balance still drives net worth.
- [x] `9311ec2` keeps quotes with their instrument, validates cached prices and extends browser coverage. Lint, 225 tests in each of two time zones, the CI build, the demo emulator and eight Chrome widths passed. No violations reported across 130 axe scans. The local viewer decoded 128 pairs.

### Import recovery and cash flow

Resumed from `eecffb9` on 24 December after fetching origin. Preserved the earlier screenshots locally under `artifacts/v2/preflight`. See [verification](VERIFICATION.md#import-recovery-and-cash-flow), [import instructions](IMPORTS.md#saving-and-retrying) and [calculation assumptions](AUDIT.md#cash-flow-by-currency).

- [x] `adbad30` estimates the size of the latest profile with the proposed import. In the demo emulator an oversized selection left both statement directions untouched. A smaller selection saved once across two attempts.
- [x] `c3e5f3d` and `cda084c` keep reviews open through failed saves, preserve retry IDs and refresh statements and holdings after conflicts. Users can reduce the selection by page and recheck changed matches.
- [x] `2ab194c` and `7265e8b` reconcile Dashboard and Money using integer hundredths and one selected currency. Missing amounts remain editable. Statement rows with recognized foreign currency markers are excluded from INR posting.
- [x] `693aaf2` extends Chrome coverage. Lint, 248 tests in each of two time zones, the external production build, the demo emulator and eight browser widths passed. No violations were reported across 141 axe scans. The viewer decoded 152 local pairs.

### Ordinary save conflicts

Resumed from `258471245317d8da32256844c53bcc329627c956` on 24 December after fetching origin. Kept earlier images in `artifacts/v2/preconflict`. See [how concurrent changes are reviewed](architecture/0001-backend.md#reviewing-concurrent-edits) and [verification](VERIFICATION.md#ordinary-save-conflicts).

- [x] `aebe2e5` compares last synced, local and cloud records. A second demo client confirmed that a stale review could not write either array and a refreshed save retained independent changes.
- [x] `58ebccb` pauses ordinary saves during a conflict, keeps local edits available and lets the user choose which records to keep. An asset deletion that breaks a new goal link requires explicit fallback confirmation.
- [x] `9c876c3` protects individual income and expense rows when IDs repeat within one currency. Cross-device review compares ambiguous records together.
- [x] `6ee6553` exercises the application sync hook and repository in Chrome using a simulated Firebase boundary. Checked repeat conflicts, retries, goal links, keyboard interaction and duplicate IDs in light, dark and AMOLED.

### Holdings recovery and record identity

Resumed from `dfc3dc29b65d7370689095e4921f32dfcd768c51` on 24 December after fetching origin. Kept the earlier images in `artifacts/v2/preundo`. See [undo in history](IMPORTS.md#undo-a-holdings-import), [the storage decision](architecture/0001-backend.md#holdings-recovery) and [verification](VERIFICATION.md#holdings-recovery-and-record-identity).

- [x] `68dc744` keeps one recovery step per holding on new imports. The size check includes both recovery copies for updates. A new goal on another device blocks the entire undo until reviewed.
- [x] `2e00aac` adds a selection for removals and restorations. Linked holdings need individual confirmation. Changed records and records without usable recovery data stay protected.
- [x] `d6c37aa` targets individual assets, liabilities and goals when IDs repeat. Ambiguous asset links use fallback balances and stay inactive after a possible match is removed.
- [x] `69387e6` exercises these changes in Chrome with light, dark and AMOLED themes. The test sessions use synthetic profiles. See the verification log for the emulator, build and browser results.

### Browser navigation and drafts

Resumed from `bfd043b25978e6ae3f6b28ca6d13fbe58c5faaa7` after fetching origin on 24 December. Preserved earlier captures in `artifacts/v2/prenavigation`. See [navigation behavior](DESIGN_SYSTEM.md#navigation-and-drafts), [the audit](AUDIT.md#browser-navigation-and-drafts) and [verification](VERIFICATION.md#browser-navigation-and-drafts).

- [x] `a894d11` tracks pages, section tabs, dashboard views and scroll positions within a signed-in session. Back protects edited forms and import selections. Traversal cannot replay a confirmed action.
- [x] `ee81235` preserves incomplete allocation inputs across navigation and blocks submission of the earlier valid mix. A session reset clears that text.
- [x] `3f32ae7` covers actual Chrome traversal, focus, sign-out, a second synthetic account, a pending import and history privacy. The isolated navigation run includes mobile, tablet and wide layouts.

### Menus and record filters

Resumed from `f6c989993798fb19f7c81c64765f0d5a7f06a11a` on 24 December after fetching origin. Preserved the earlier captures in `artifacts/v2/precontrols`. See [the controls](DESIGN_SYSTEM.md#menus-and-list-filters), [filter scope](AUDIT.md#menus-and-record-filters) and [verification](VERIFICATION.md#menus-and-record-filters).

- [x] `14bcbba` adds a choice menu, filter chips and removable input chips to the shared components and gallery. Menus and dialogs share browser Back handling.
- [x] `122eec2` combines search terms and quick filters in record lists. Changing the list clears pending row selections. Summary calculations stay unchanged. The dashboard asset picker uses the shared select.
- [x] `a190669` covers keyboard and simulated touch input, viewport placement, focus, long labels, the native fallback and filter behavior in Chrome.

### Selection, reporting and backups

Resumed from `13fd98e7d7d5ecfcafd9a2f4dfe33a32ef8149fe` on 24 December after fetching origin. Saved earlier captures in `artifacts/v2/preselection`. See [the test report](VERIFICATION.md#selection-reporting-and-backups).

- [x] `a0c01d4` shares the [checkbox and focus behavior](DESIGN_SYSTEM.md#selection-and-zoom) across tables, import reviews and sync consent. Tall headings can scroll away.
- [x] `f304a25` checks partial selection, keyboard focus, short screens, disabled rows, enlarged labels, RTL, forced colors and Chrome zoom up to 400%.
- [x] `611d619` adds [transfer and refund reporting](AUDIT.md#reporting-choices-and-goal-balances), manual contributions and withdrawals, event history and conflict tests. Statement nicknames remain distinct in duplicate checks.
- [x] `01d0b16` enables separate browser runs. Firefox passed the selection interactions. Its axe scan and the WebKit launch remain blocked on this host.
- [x] `3f49150` adds owner-scoped [backup export and local comparison](BACKUP.md), separate from import undo. Restored a synthetic profile in an isolated emulator test.

### Statement reconciliation

Resumed from `edbbf687ca147ec39f00c21a15a82df69f192bb8` on 24 December after fetching origin. Preserved prior captures in `artifacts/v2/prereconciliation`. See [the verification log](VERIFICATION.md#statement-reconciliation).

- [x] `e3ec6cb` checks typed account identities, statement periods, opening balances, duplicate events and explicit cross-month transfer pairs in a [read-only model](architecture/0001-backend.md#read-only-account-reconciliation).
- [x] `e0d8681` adds an optional [closing balance check](IMPORTS.md#check-statement-balances) to bank statement review. The check follows the selected rows and leaves the saved profile unchanged.
- [x] `5f0ccab` compares 25,000 calculations against independent integer arithmetic and reconciles 50 synthetic accounts after retrying 20,000 postings.

### Account mapping and transfer storage

Resumed from `c5fba31868d57bf0e2aa32ae393d70a6e7095181` on 24 December after fetching origin. See the [test results](VERIFICATION.md#account-mapping-and-transfer-storage).

- [x] `c8c59b6` checks [explicit account mappings](architecture/0001-backend.md#account-mapping-and-transfer-rehearsal) against reviewed rows and statement balances. Ambiguous records remain unresolved.
- [x] `1e1507a` tests owner access, atomic transfers, retries, competing revisions and compensating entries with two clients in the demo emulator. Replaying the saved history restores both opening balances after reversal. The existing tracker document stays intact.

### Durable source links and cash postings

Resumed from `35f7cdcc19716bc34f08934a09d806a356267ff2` on 24 December after fetching origin. See the [test results](VERIFICATION.md#durable-source-links-and-cash-postings).

- [x] `eefd237` creates a [cash migration dry run](architecture/0001-backend.md#durable-cash-source-links) covering income, expenses, refunds and paired transfers. The offline check recovered 2,000 reordered source links and reproduced all 1,600 steps.
- [x] `e3d0fb9` persists committed mappings with account balances in the demo emulator. A fresh client recovered the winning transfer ID. Changed or deleted sources blocked stale retries. The rules rejected a second assignment of the same source under another transfer or account.

### Cash rollback and account review

Resumed from `844095f9f667a2c7ab54aefc8a1515b68bd9273a` on 24 December after fetching origin. Preserved earlier captures locally under `artifacts/v2/preaccounts`. See the [test results](VERIFICATION.md#cash-rollback-and-account-review).

- [x] `5f0d399` identifies each rehearsal by the reviewed source IDs, plans corrections in reverse order and rejects broken transfer pairs.
- [x] `c71f270` tests [cash rollback](architecture/0001-backend.md#cash-corrections-and-rollback) after partial and complete runs in the demo emulator. A fresh client resumed around a later transfer. Original records, net worth and snapshots matched the backup. Measured transaction reads on a 2,000-row sample.
- [x] `d3c1096` adds a [development preview](DESIGN_SYSTEM.md#account-review-preview) at `#account-review`. Trial assignments show both matching and mismatched statement balances. `08bb52c` packages and verifies the example offline with `node qa/account-preview.cjs`.
- [x] `8bf63de` separates Firefox interactions from its axe initialization error. Account review interactions passed at eight widths in Chrome and Firefox. Firefox accessibility scans still need a working host.

### Account history and changed statements

Resumed from `76b5bf6eeef5859795567689e57edc7de80b6ed6` on 24 December after fetching origin. Preserved the previous captures under `artifacts/v2/prehistory`. See [verification](VERIFICATION.md#account-history-and-changed-statements).

- [x] `e6b0604` reconstructs current INR balances from opening balances, original cash records, manual and imported transfers, corrections and reversals. The [history model](architecture/0001-backend.md#reading-account-history) rejects incomplete and conflicting records.
- [x] `4ef7b3a` and `47dd4f7` add owner-only paged reads in the demo emulator. All 201 account balances matched across two page sizes. A later transfer survived rollback and repeated reads.
- [x] `41ff193` adds a [changed refund example and running balances](DESIGN_SYSTEM.md#account-review-preview). Chrome and Firefox passed interactions at eight widths. Run `node qa/account-preview.cjs` to package and verify the offline sample.

### Reviewed cash batches

Resumed after pushing `46cd0749b41ed47c2285431e06a62416503d1c6d` on 24 December. See [verification](VERIFICATION.md#reviewed-cash-batches) and [the approval boundary](architecture/0001-backend.md#reviewed-cash-batches).

- [x] `50aa41e` binds the synthetic migration to a reviewed set of source versions, step numbers, account openings, statement periods and transfer IDs. A separate mock reviewer seals the manifest in the demo emulator.
- [x] `24e4237` resumes from committed links, groups adjacent ordinary postings for distinct accounts and keeps each transfer atomic. Exercised an interruption, unposted edits, concurrent devices, a missing account, a partial rollback and repeated reads. Measured 50 full tracker reads for 100 independent postings.

### Forward checkpoints and full rollback

Resumed from `15a1749a4275ed75ddde5c0c16ad2fded3578b36` on 24 December after fetching origin. See [the recovery design](architecture/0001-backend.md#forward-checkpoints) and [measurements](VERIFICATION.md#forward-checkpoints-and-full-rollback).

- [x] `00755cd` tracks unfinished steps in pages and updates a checkpoint alongside each posting. Forward recovery checks the last committed group and skips completed pages. The full receipt audit runs before closing.
- [x] `dabe27a` adds `npm --prefix qa run firestore:volume`. The demo emulator posted all 2,000 synthetic rows and resumed interrupted rollback. All 4,000 postings reconciled and the original tracker matched the backup.

### Reverse recovery, accounts and restore

- [x] `1a11a0d` and `1fb1ed6` page backward through immutable receipts, keep transfer pairs together and save progress with each compensation. The closing audit still reads the full run. The interrupted 2,000-row rehearsal restored both balances and preserved the original document.
- [x] `fcd26a2` adds **Money → Accounts** to the signed-in workspace. The existing owner profile stores opening balances, history, adjustments, reconciliations, archiving, transfers, typed cash links and reversals. Balances stay separate from holdings in net worth. Recurring templates require a monthly confirmation.
- [x] `d2faa75` adds [restore and reversal](BACKUP.md#restore-reviewed-records). The emulator verified the write, stale rejection and rollback.
- [x] `6e87160` supplies the payment module missing from `05b0d7d`, records principal, interest, fees and unpaid charges, and checks the full balance chain on restore. Later balance edits create reconciliation entries. `cb6bc0e` checks monthly export consent and contents. `25b1091` incorporates the statement exclusions from main.
- [x] `a716a44` compares early settlement, keeping the existing EMI and reducing the EMI within the original term. User-entered fees and taxes reduce estimated savings. No scenario posts a transaction.
- The owner rule review is complete. Keep the [production migration boundaries](architecture/0001-backend.md#migration-and-rollback-boundary) and [release checks](#release-and-device-checks) in place. Do not deploy the mock reviewer rules.

### PWA and local integrations

- [x] Added install and offline-shell status, a scoped static asset cache and an update confirmation for the GitHub Pages subpath.
- [x] Added a consented monthly JSON export containing only minor-unit totals, month and currency.
- [x] Added an MCP stdio server that exposes one immutable monthly aggregate and rejects extra arguments and write scopes.
- [x] Added a fixed-loopback local model adapter that rejects remote/cloud models, redirects and missing consent.

Verified the unshipped fixture with the production build, integration tests and a Chromium PWA run. The browser check loaded the scoped manifest and service worker, kept private requests out of the cache and accepted a replacement worker. Live install prompts, managed model availability and OAuth are not verified.

### Hosted checks

The first [PR run](https://github.com/katboykarthi/WealthTracker/actions/runs/51632965951) used npm 10.9.9 and stopped at installation because the lockfile omitted the YAML 2 peer required by the nested PostCSS config loader. Regenerating that entry with the runner's npm version passed clean-install dry runs with npm 10.9.9 and 11.9.0. Pages now uses the same Node major and locked install, checks the source before building and only publishes main. Check the newest run on [PR #4](https://github.com/katboykarthi/WealthTracker/pull/4/checks) before release. The initial CLI check failed. A subsequent check confirmed owner-only access for legacy profiles. Separate ledger deployment remains pending.

Phases 2–7 have partial implementations. Release verification is underway. The [Pages deployment](https://github.com/katboykarthi/WealthTracker/actions/runs/51636451396) published main at `f2b0c41`. The public files matched the deployment and the owner confirmed successful login on 24 December 2026.


## Parallel work and monthly investments

- [x] Establish [branch ownership](AGENT_COORDINATION.md) and [monthly investment interfaces](UI_CONTRACTS.md). See [UI review](UI_PROGRESS.md) for completed slices and remaining hands-on checks.
- [x] Add recurring deposit and SIP schedules, actual payment corrections, valuation and backup validation in e23786e.
- [x] The independent [UI review](UI_PROGRESS.md) and foundation work are integrated. Physical devices and assistive technology remain open under phases 3 and 4.

- [x] Show the full recorded amount outside the instalment selector on narrow screens. Protect paid slots when editing a plan.

- [x] Integrate Codex monthly payment changes and Antigravity work through 6d65349. See [combined verification](VERIFICATION.md#parallel-integration-35aabfb). Later UI integration through `7fcfd69` is recorded above.
