# Baseline and verification

## Angel One after unlock

On 28 December 2026 an isolated Vite session reproduced a generic header error after unlocking a synthetic holding report with **Present Value (Rs.)**. The same rows with **Current Value (Rs.)** reached review. After the change, both versions showed one holding worth ₹120. A custom value heading opened **Map report** without a second password prompt.

The [Chrome checks](../qa/import.cjs) use encrypted ZIPs with a CSV suffix and synthetic rows. At 320, 390 and 1440 px, they verified retry after a wrong password, holdings review, explicit mapping of a custom heading and a persistent error for a report without data. The tests do not establish the format of a particular broker download.

Integration passed lint, 1,127 tests in 107 suites in both Asia/Kolkata and America/Los_Angeles, ledger reconciliation, the external build, script size checks and the offline worker checks. The full Chrome import suite and eight navigation scans also passed.

## Locked file imports

On 28 December 2026 the [import checks](../qa/import.cjs) exercised protected ZIPs containing one CSV, a ZIP with a .csv suffix and a password-protected version of the synthetic two-page PDF. Chrome at 320, 390 and 1440 px handled cancellation, incorrect passwords, cleared retry fields and successful opening followed by review. The test checked that the fixture password was absent from local and session storage. Damaged and multi-file archives, empty CSVs, broken quotes and missing statement headers produced focused alerts.

The [worker tests](../src/services/importFile.test.js) check safe error messages and file identification. A simulated workbook reader checks password forwarding, rejection, success and unsupported protection. Live bank files and encrypted Excel exports have not been tested. The [offline check](../qa/pwa.cjs) exercises the production ZIP reader with a synthetic password and no network.

The clean Node 22 install passed lint, 1,126 tests in 107 suites in each of Asia/Kolkata and America/Los_Angeles, both integration tests, reconciliation, an external build, script size checks, offline checks and three dependency audits with zero vulnerabilities. The ZIP reader is a single deferred 134,439-byte module. Chrome also passed 20 control scans.

## Statement totals in Money

On 28 December 2026 the [CSV browser check](../qa/import.cjs) reproduced Income opening on the current month after a successful import of older transactions. The fix uses the same all-time default as the dashboard on Income and Expenses. Insights retains its three-month default.

At 320, 390 and 1440 px, a synthetic CSV spanning December 2023 and January 2024 showed ₹152.35 income, ₹15.75 expenses and ₹136.60 net on the dashboard and both Money pages. Selecting January showed ₹16.35 net. December had no expenses, and **Show all time** brought the debit back. From a USD view a second import with only a ₹2.10 debit offered **View expenses**, opened INR and showed ₹17.85 total expenses. These checks exercise the existing records without rewriting dates or balances.

Integration passed lint, 1,119 tests in 107 suites in each of Asia/Kolkata and America/Los_Angeles, both integration tests, ledger reconciliation, an external production build, script size checks and offline checks. Chrome passed the import suite, 168 finance scans, 18 selection scans and eight navigation scans.

## Startup and import workers

On 28 December 2026 the external production build passed without the large chunk warning. [Manifest measurements](../qa/dashboard-size.cjs) put the entry and its static JavaScript dependencies at 589,607 bytes, down 27.5% from 813,502. This includes 396,701 bytes for the main script and 192,906 for React. These are uncompressed file sizes and exclude service worker prefetch. Sign-in loads the 200,509-byte cloud module. Each application script stayed within 500,000 bytes and the worker and fallback share a single 356,175-byte spreadsheet module.

The [offline test](../qa/pwa.cjs) passed with 69 cached files, 11 deferred pages, both charts, the manifest, private request bypass and an accepted service worker update. Excel and CSV parsed in workers offline and invalid input was rejected. [Unit tests](../src/services/importFile.test.js) cover cleanup, timeout and fallback.

## Corporate action files and PR checks

On 28 December 2026, lint, 1,119 tests in 107 suites in both Asia/Kolkata and America/Los_Angeles, two integration tests, [reconciliation](../qa/reconcile.cjs) and [historical reader checks](../qa/compatibility.cjs) passed. A clean install with Node 24.14 passed all three npm audits with zero vulnerabilities. Using the same dependencies with Node 22.24, the major version used by PR verification, lint, both time zones, integration tests, reconciliation, the manifest build, size checks and offline checks also passed locally. ESLint 9 emitted a deprecation warning. The React and JSX accessibility plugins still declare support through ESLint 9.

The full synthetic Chrome run passed across eight widths from 320 to 1920 px. After adding session undo, 12 focused [Chrome scans](../qa/book.cjs) passed at 320 and 1440 px. The action file applied a split followed by a bonus, showed four shares and USD 6 cash, then restored the original holding and account balance. The [demo Firestore suite](../qa/firestore.cjs) passed using temporary QA copies on loopback port 57037 because 8189 was occupied. It verified an exact retry, a single settlement, duplicate protection and undo after a server read. These checks use synthetic files and demo accounts.

## Fractional cash settlements

On 28 December 2026, integration passed lint, 1,106 tests in 105 suites, reconciliation, the external build and Dashboard size checks. The 813,502-byte entry bundle still triggers a Vite warning. Tests cover FIFO cost across lots, repeating fractions, bonus cash, closed positions, annual returns, corrections, linked cash and invalid restore data.

Ten focused [Chrome scans](../qa/book.cjs) passed at 320 and 1440 px. A 1 for 3 split of five shares settled two thirds for USD 21 against USD 20 FIFO cost. Correcting the proceeds to USD 22 reversed the first posting and left USD 30 invested and USD 2 realized. The [Firestore demo suite](../qa/firestore.cjs) passed on loopback port 53474 using temporary QA copies, including a linked settlement retried without duplicate cash. [Historical reader tests](../qa/compatibility.cjs) verified rejection by `388c693` and restore in both directions on the updated build.

## Dated loan rates

On 28 December 2026, integration passed lint, 1,100 tests in 105 suites, reconciliation, an external build and the Dashboard size check. Vite still warns about large chunks. The entry bundle measured 812,530 bytes. Tests cover leap February, changes on due dates, multiple changes within an EMI, half-paise rounding, prepayments, reminders, mixed timing and malformed backups.

Eight focused [Chrome scans](../qa/book.cjs) passed at 320 and 1440 px. For the ₹1,000 loan opening on 31 January 2024, the first payment on 15 February included ₹6.58 interest from 10 days at 12% and 5 days at 24%. Editing and clearing dates preserved the ₹725.25 lender balance. The [Firestore demo suite](../qa/firestore.cjs) passed on loopback port 62541 using temporary QA copies, including invalid dates, replay, stale edits and reload. [Historical restore checks](../qa/compatibility.cjs) confirmed that `0310a2c` rejects effective dates and the updated reader restores both timing methods.

## Irregular EMI dates

On 28 December 2026, integration passed lint, 1,094 tests in 105 suites, reconciliation, the external build and Dashboard size checks. Vite still warns about large chunks. The entry bundle measured 812,015 bytes. Tests cover gaps, two payments in one month, leap-year rounding, due-month rates, reminders, partial periods in prepayment comparisons, payoff before the last date and malformed backups.

Six focused [Chrome scans](../qa/book.cjs) passed at 320 and 1440 px. The test loan had 15 days to 15 February 2024 and 45 more to 31 March. Monthly payments resumed on 30 April. Removing both dates and the rate change preserved the ₹725.25 lender balance. The [Firestore demo suite](../qa/firestore.cjs) passed on loopback port 51863 using temporary QA copies. Checks included duplicate dates, retry, stale edits and reload. The [historical reader check](../qa/compatibility.cjs) confirmed that `1f38043` rejects additional dates and the updated reader restores either format.

## First EMI date

On 28 December 2026, lint, 1,089 tests in 105 suites, reconciliation, the external build and Dashboard size checks passed on integration. Vite still warns about large chunks. Tests cover a one-day rounding tie, short and long opening periods, leap day, month-end recovery, scheduled rates, insufficient EMI, reminders, future interest and invalid backup dates.

Six focused [Chrome scans](../qa/book.cjs) passed at 320 and 1440 px. The loan opened on 31 January 2024 with ₹1,000 at 12%. Its 15 February EMI included ₹4.93 interest. The next EMI fell on 15 March at 0%. Clearing both options preserved the ₹725.25 lender balance. The [Firestore demo suite](../qa/firestore.cjs) passed on loopback port 62798 using temporary QA copies, including invalid date rejection, retry and reload. The [historical reader check](../qa/compatibility.cjs) confirmed that `a9ab02f` rejects the new field and the updated build restores both formats.

## Scheduled loan rates

On 28 December 2026, integration passed lint, 1,083 tests in 105 suites, ledger reconciliation, an external build and the Dashboard size check. Vite still warns about large chunks. The entry bundle measured 811,212 bytes. Tests cover month-end and year boundaries, a reset to zero, insufficient EMI, reminders, prepayment savings, invalid changes and restore.

The focused [Chrome checks](../qa/book.cjs) passed six accessibility scans at 320 and 1440 px across quarterly, weekly and loan scenarios. Adding and removing a rate change preserved the saved lender balance. The [Firestore demo suite](../qa/firestore.cjs) passed on loopback port 49686 using temporary QA copies because 8189 was occupied. It checked replay, invalid rates and reload. The [compatibility check](../qa/compatibility.cjs) confirmed that `b63a69b` rejects a backup with scheduled rates and the updated reader restores both formats.

## Weekly templates

On 28 December 2026, integration passed lint, 1,079 tests in 105 suites, ledger reconciliation, an external build and the Dashboard size check. Vite still warns about the 810,334-byte entry bundle. Tests cover independent weekly dates, missed months across years, invalid weekdays, duplicate events, stopped templates and recurring activity labels.

The focused [Chrome checks](../qa/book.cjs) passed four accessibility scans at 320 and 1440 px after aligning the visible and accessible posting labels. February 2024 had five Thursdays. Posting two and skipping one left two pending. March began with four pending dates. The [Firestore demo suite](../qa/firestore.cjs) passed on loopback port 55687 using temporary QA copies because 8189 was occupied. It verified retries, skip conflicts and reload. [Historical readers](../qa/compatibility.cjs) confirmed that `60bd463` rejects weekly history and the updated build restores both backups.

## Recurring template frequencies

On 28 December 2026, integration passed lint, 1,075 tests in 105 suites, ledger reconciliation, an external build and the Dashboard size check. Vite still warns about the 809,180-byte entry bundle. Tests cover two-, three-, six- and twelve-month intervals, year boundaries, leap day, invalid intervals, missed months, pending totals and duplicate posting.

The focused [Chrome scenario](../qa/book.cjs) passed at 320 and 1440 px with two accessibility scans. It created a January 31 quarterly expense, verified February had no pending occurrence, skipped April and posted July 31 once. The [Firestore demo suite](../qa/firestore.cjs) passed on loopback port 52524 using temporary QA copies because 8189 was occupied. It rejected posting and skipping outside the schedule and verified skip conflicts, retries and reload. [Compatibility checks](../qa/compatibility.cjs) confirmed the previous reader rejects quarterly account history and the updated reader restores both monthly and quarterly backups.

## Linked statement transfers

On 28 December 2026, all 1,069 tests in 105 suites passed. Integration passed lint, ledger reconciliation, an external build and the Dashboard size check. Vite still warns about the 808,438-byte entry bundle. The [pair tests](../src/features/money/statementPairs.test.js) verify account identity, exact posting details, unchanged balances, link-only reversal and undo of one batch. The [recovery tests](../src/features/backup/restore.test.js) restore both classifications and reject missing or altered linked amounts.

The [historical reader test](../qa/compatibility.cjs) confirmed that `db506fc` reads both balances but rejects restore of the transfer-marked profile. The updated build restores the previous and current backups. Three focused Chrome checks passed with accessibility scans at 320, 390 and 1440 px. The first two review posted statements and the last checks unlinked entries.

Firefox passed all 90 sync scans. The [Firestore demo suite](../qa/firestore.cjs) passed with temporary QA copies on loopback port 61902 because 8189 was occupied. It checked stale review rejection, retries, unchanged postings, attempts to edit or delete a linked debit and clearing its reporting exclusion.

## Statement transfer choices

On 28 December 2026, integration passed lint, 1,065 tests in 105 suites, reconciliation, an external build and the Dashboard size check. The entry bundle warning remains at 807,851 bytes. All five [pair tests](../src/features/money/statementPairs.test.js) passed in Asia/Kolkata and America/Los_Angeles. They cover leap day, the three-calendar-day limit, reference requirements, reverse inspection and preserving other candidates.

Chrome passed 90 sync scans. At 320, 390 and 1440 px the [browser fixture](../qa/sync.cjs) switched from a same-day credit to a next-month credit and checked that consent reset. On narrow screens the selector may shorten long labels. Both full entries appear below it. The full [demo emulator suite](../qa/firestore.cjs) passed on loopback port 62620 with temporary QA copies because port 8189 was occupied. Selecting the later credit left the competing same-day credit unchanged, including after a retry.

## Statement transfer review

On 28 December 2026, integration passed lint, 1,063 tests in 105 suites, reconciliation, an external build and the Dashboard size check. Vite still warns about the 807,587-byte entry bundle. The [pair tests](../src/features/money/statementPairs.test.js) check ambiguous amounts, linked postings, refunds, loan matches, conflicting references and unchanged net cash flow.

Chrome passed 90 sync scans. The [synthetic review](../qa/sync.cjs) opens both sides at 320, 390 and 1440 px, cancels without saving and confirms both exclusions while preserving an unrelated expense. The full [Firestore demo suite](../qa/firestore.cjs) passed with temporary copies of the fixtures pointing to loopback port 56179 because 8189 was occupied. It checked stale expense and liability rejection, exact replay, both saved treatments and an unchanged account book.

## Loan reminders

On 28 December 2026, integration passed lint, 1,060 tests in 104 suites, ledger reconciliation, an external build and the Dashboard size check. The entry bundle warning remains at 806,108 bytes. All 21 schedule and reminder tests passed separately with Asia/Kolkata and America/Los_Angeles time zones. [Reminder tests](../src/features/wealth/loanReminder.test.js) cover leap days, month ends, the smaller final payment, same-day activity, settled loans and manual end dates.

The [finance fixture](../qa/finance.cjs) checks the residual balance message on an expired schedule, then updates a synthetic loan and checks the upcoming EMI in Liabilities. The [in-app reminder](AUDIT.md#loan-reminders) uses existing records without adding a notification service or new storage fields.

## Duplicate expense review

On 28 December 2026, integration passed lint, 1,056 tests in 103 suites, ledger reconciliation, an external build and the Dashboard size check. The entry bundle warning remains at 806,108 bytes. [Matching tests](../src/features/money/expenseDuplicates.test.js) cover manual and imported expenses, mixed currencies, exact amounts, transfers, invalid days, repeated IDs, renamed accounts and missing or conflicting bank references.

The [Chrome fixture](../qa/sync.cjs) activates **Possible duplicates** by keyboard, checks that two matching fares remain, clears the filter and verifies that the third expense returns without a profile write. The 320 px screenshot shows two of three rows with the original three-entry total.

## Filtered activity export

On 28 December 2026, integration passed lint, 1,052 tests in 102 suites, ledger reconciliation, an external build and the Dashboard size check. Vite still warns about the 806,108-byte entry bundle. Tests cover 65 matching refunds, unreadable amounts, omitted private metadata and a reversed INR to JPY transfer with independent scales.

The [Chrome fixture](../qa/book.cjs) searches for Sample fare, dismisses the export after checking consent, confirms consent resets, and reads the downloaded JSON to verify the single matching expense and its category at 320 and 1440 px. The export uses synthetic records in these checks.

## Missing statement references

On 28 December 2026, two regression tests reproduced missed duplicates when a bank export omitted a reference. All 73 focused tests passed after the fix. Integration passed lint, 1,050 tests in 102 suites, reconciliation, an external build and the Dashboard size check. The main bundle warning remains at 806.10 kB.

Chrome import checks passed with synthetic statements at 320, 390 and 1440 px. The 320 px screenshot showed the missing-reference warning and a single selected new debit. The test checked both possible duplicates and cancelled the review. Live account persistence remains unverified.

## Repeated loan activity

On 28 December 2026, 16 focused tests passed. Cases included same-ID retries, equivalent decimal amounts, changed splits, payments and prepayments after reconciliation, linked expenses and the difference between paid fees and unpaid charges. Integration passed lint, all 1,048 tests in 102 suites, an external build and the Dashboard size check. The main bundle warning remains at 806.10 kB.

All 165 synthetic Chrome finance scans passed. At 390 px light, 1440 px dark and 320 px AMOLED, repeating a payment focused the warning and disabled saving. Changing a fee cleared confirmation. Cancelling preserved INR 700.25. After reconciliation to INR 690, two INR 5 charges reached INR 700 only after confirming the second. The 320 and 390 px captures showed the warning, balance comparison and checkbox together. This local review uses the current loan history and does not search bank statements or change the database schema.

## Overlapping trade books

On 28 December 2026, two regression tests reproduced an earlier same-day fill being available for append and a missing warning when the original file's times were unavailable. After the change, 49 focused tests passed. The checks covered unique manual links, repeated IDs, matching account and holding boundaries, mixed offsets, ties, prior days, later fills, realized gains and undo.

Chrome import checks passed at 320, 390 and 1440 px. The synthetic overlapping report repeated a 10:12:13 buy and an 11:12:13 sale. The review disabled a 10:30 purchase. In a separate report without those matches, a 13:30 purchase required manual selection and displayed the order warning. Saved records still contain no execution clock. The integration checkout passed lint, all 1,045 tests in 102 suites, an external build and the Dashboard size check. The 805.80 kB entry warning remains.

## Broker execution timestamps

On 28 December 2026, 42 focused tests passed. Synthetic CSV, XLS and XLSX cases covered standalone timestamps, a separate trade day, fractional Excel dates, time-zone offsets, conflicting clocks, multiple candidate columns and settlement dates. Chrome import checks passed at 320, 390 and 1440 px. A sale appeared first in the file and had an earlier placement time, but its execution followed the buy. The resulting holding had one share, the reimport was blocked and a conflicting execution day disabled the affected row. The 320 px preview was inspected.

Integration passed lint, all 1,042 tests in 102 suites, the external production build and the Dashboard dependency check. The main bundle warning remains at 805.80 kB. No live broker export or account was used.

## Dashboard chart loading

Lint and 1,036 tests in 102 suites passed. Chrome workspace checks passed across eight widths from 320 to 1920 px. At 390 px, a synthetic signed-in profile with no records rendered no chart, a populated profile rendered both charts, and the motion preference toggle started and cancelled the entrance animation. The 390 px Dashboard screenshot was inspected. Integration reproduced the size results and passed eight navigation scans and offline checks for 11 pages, both charts, 14 stylesheets and the service worker update.

On 28 December 2026, fresh production builds at `7360eeb` and with deferred charts measured the following minified JavaScript bytes. Each row after entry excludes the entry bundle and counts shared imports once.

| Code loaded | Before | After |
|---|---:|---:|
| Entry | 805,715 | 805,799 |
| Dashboard without charts | 460,265 | 25,084 |
| Dashboard with allocation only | 460,265 | 323,319 |
| Dashboard with history only | 460,265 | 375,611 |
| Dashboard with both charts | 460,265 | 391,750 |

Set `BUILD_PATH` to a fresh external folder and run `npm run build -- --manifest`, then `node qa/dashboard-size.cjs "$env:BUILD_PATH"` in PowerShell. The check follows static imports from the Vite manifest and verifies that each chart can load independently. It measures code size, excluding service worker prefetch, CSS and fonts. Actual startup latency depends on the device, network, cache and authentication. Vite still warns about the entry size.

## Broker settlement review

The integration checkout passed Chrome import checks at 320, 390 and 1440 px. The mapped trades showed separate execution and settlement dates with cash disabled. The core and integration source and QA files matched.

On 28 December 2026, lint, 1,036 tests in 102 suites, two local integration tests, reconciliation, an external production build and the PWA checks passed. The main bundle is 805.72 kB with a size warning. Synthetic CSV, XLS and XLSX tests checked optional dates, ambiguous columns, invalid dates, future settlement, unchanged default executions and duplicate detection.

All 90 Chrome sync scans passed. At 320 and 1440 px, matching a manual buy retained its 2 January 2024 posting. Selecting a sale flagged one later settlement. Choosing settlement at 320 px posted the sale on 5 January. Switching back to trade date at 1440 px posted it on 3 January. Both cases retained amounts of −2,550 and +1,475 USD cents. The 320 px cash preview was visually inspected. No live brokerage data was used.

Unit tests separated March executions from April cash, including settlements in reverse order. The tests checked FIFO gains, account opening dates, month-end balances, restore and undo. The demo Firestore emulator rejected a mismatched posting date and accepted a 31 March trade settling on 2 April. Retrying and reading from another client preserved both dates and a single posting.

## Historical reader checks

On 28 December 2026, `node qa/compatibility.cjs` passed using synthetic data. Run from the project root with both dependency sets installed and the pinned Git commits available. The script bundles historical source with the current installed libraries. It exercises reader functions and restore previews offline. It does not test installed clients, production persistence or deployment rollback.

| Reader | Account and stock replay with trade-date cash | Money plan and recovery |
|---|---|---|
| PR #4 (`f2b0c41`) | Basic transfer accepted. Separate credit date, FX quote, trade posting and reversed trade history each rejected. | No restore test |
| Main after PR #5 (`4781756`) | All tested fields accepted | Restore patch included assets and account history but omitted the changed money plan |
| Phase 4 (`56d5a82`) | All tested fields accepted | Active and empty contribution arrays rejected. Clearing the last target with the current writer omitted the key and preserved the existing category. |
| Phase 5 (`93ec2ba`), pre-settlement (`89ba910`) and current | All tested fields accepted | Active, empty and cleared plans accepted. Forward and reverse restore patches matched the expected assets, account history and money plan. |

For a **separate settlement date**, PR #5, Phase 4, Phase 5 and `89ba910` could replay the cash balance but rejected the stock and its restore preview. The current reader restored both. Use an updated reader on every device before opting in. PR #4 already rejects the underlying trade cash event.

The accepted cases verified the actual credit date and balances, a linked buy with fees, its cash reversal, and six final shares after a split and bonus. The restore previews used existing account and plan fields on both sides. These checks cover the selected fixtures only.

## Dashboard loading

On 28 December 2026, two fresh external builds in the core checkout without a local Firebase configuration measured the main JavaScript file at 1,264.42 kB before and 805.56 kB after deferring Dashboard (401.49 to 259.79 kB gzip). Vite still reports a large chunk. The service worker downloads route assets for offline use, so this measures the entry file only.

Lint and all 1,031 tests in 102 suites passed. The [Chrome PWA check](../qa/pwa.cjs) found no workspace route modules in the entry page's resource list on first load or offline reload. All 11 modules imported offline, all 14 stylesheets were cached, private queries bypassed the cache and the worker update passed.

Synthetic Chrome workspace checks passed at eight widths from 320 to 1920 px, including entry and onboarding checks at 320, 390 and 1440 px. All eight navigation scans passed across four widths.

## Account and summary formatting

The [account display](../src/features/accounts/book.js) uses Indian grouping for INR and three-digit groups for the other supported account currencies. [Currency totals](../src/features/accounts/fx.js) group whole digits as BigInt before reattaching the exact fraction. Raw amounts stay ungrouped for callers that parse or export them. [Period summaries](../src/features/money/Period.jsx) use two fraction digits and suppress a sign on zero.

Lint, 369 related tests, 1,031 tests in 102 suites, both local integrations, reconciliation, external build and PWA checks passed. The main bundle size warning remains. Finance passed 162 scans with exact two-decimal assertions on income, refunds and net cash flow. The 90 sync scans passed, including grouped balance and amount search checks at 320 and 1440 px. All eight navigation scans passed, including keyboard access and a minimum 44 px skip target at four widths.

## Phase 9 verification

**27 December 2026.** The following results supersede the earlier open rule and provider checks for the specific cases tested.

### Combined checks

Lint, 109 related tests, 1,029 Jest tests in 102 suites, both local integrations, reconciliation, external build and PWA checks passed. The final Chrome run completed all 340 scans and eight workspace widths with no reported errors. The skip link passed the keyboard and minimum target checks at 320, 390, 768 and 1440 px. After closing an idle demo emulator from an earlier run, the Firestore suite passed, including the final removal and identical retry. No deployment was made.

### Monthly plans and deployed rules

The Firebase CLI read-only rules tool returned the active default Firestore policy for the project configured in the primary workspace. [Cloud sync](../src/hooks/useTrackerCloudSync.js) opens the signed-in user's document under `wealthtrackerUsers`. The policy requires the authenticated UID to match that document ID. It does not restrict plan keys, so the contribution field is permitted. It also does not validate contribution structure. The separate ledger paths are denied. The emulator exercises a different, stricter profile schema and additional ledger operations. Keep ledger migration disabled. No live document reads, writes or rules changes were performed.

Tested the actual `56d5a82` plan reader with synthetic output from [changePlan](../src/features/money/plan.js). It rejected a populated list and accepted the Phase 9 result after final removal. Clearing one currency preserves the others. Existing stored empty arrays are still readable by current clients and are left untouched on load. Update every client before saving. Use a compatible build for rollback to retain active targets.

### Startup and installation

Ten routes now load on demand. The dashboard stays in the initial bundle. The external build measured 1,264.20 kB for main JavaScript (401.42 kB gzip), down from 1,666.87 kB (522.71 kB gzip). This measures the entry file only. The worker still downloads deferred assets when installing the offline shell.

The first split build listed a removed CSS-only JavaScript entry. Generating the shell manifest after Vite finishes processing chunks fixed the missing file. [PWA checks](../qa/pwa.cjs) verified all ten modules load offline, all 11 stylesheets are cached, the 42-file cache excludes private queries, and the update replaces the prior cache. Offline asset availability does not provide offline account access.

The first browser run reached three Assets audits before the deferred page was ready. Loading and failure states now include headings. The finance checks wait for the expected asset controls before running the accessibility audit.

### Quote adapter

Used [Twelve Data's public demo](https://twelvedata.com/docs/introduction/libraries) with a fixed NASDAQ sample in Node and isolated Chrome. The [application adapter](../src/features/wealth/stockQuotes.js) accepted the exchange, USD currency and 24 December 2026 observation date. No personal key or holdings were sent. This verifies the demo response and browser access. It does not establish paid entitlement, INR coverage or real-time freshness.

## Combined UI hardening

The four UI commits from `93ec2ba` through `0513367` are ancestors of the starting integration head `8d2f0c9`. The icon fallback and tests came from `5497f06`, forced colors from `820479c`, the original failure report from `9cdf7ad` and the loan split and RTL fieldset styles from `0513367`. The combined icon uses `preserve-parent-color` when supported and falls back to `none`. The pre-existing gallery diff remains outside integration.

The privacy scenario applies settings to a synthetic device. Removing only the mode left four keys for the next suite. [Finance cleanup](../qa/finance.cjs) now clears storage only at the isolated fixture origin. [The browser runner](../qa/visual-check.cjs) also creates a fresh context before workspace checks. The [Escape assertion](../qa/appearance.cjs) still requires zero stored keys.

Moving the correction buttons to the footer initially left the scrollable details without a focus target. Chrome flagged this at 320 and 1440 px. [Transfer correction](../src/features/accounts/TransferCorrectionDialog.jsx) now supplies the modal content label. [The browser test](../qa/book.cjs) verifies keyboard focusability, both footer actions and monthly review alignment. The rebalance check requires Indian digit grouping and exact minor units.

### Serial checks

| Command | Evidence |
|---|---|
| `npm run lint` | Passed |
| `npm test -- --watchAll=false` | 102 suites, 1,029 tests passed, including the icon suite and exact grouped minor units |
| `npm run build` | Fresh external BUILD_PATH and shell generation passed. Tracked build unchanged. Main bundle 1,666.87 kB before compression, 522.71 kB gzip. The size warning remains. |
| `npm --prefix qa run check` | Passed all 340 scans (42 accounts, 18 selection, 20 controls, 8 navigation, 90 sync, 162 finance). Appearance passed after finance with zero stored keys on Escape. All eight workspace widths aligned. No errors in the final Chrome report. |
| `npm --prefix qa run firestore` | Demo emulator passed. Verified moneyPlan.contributions, owner isolation, stale rejection, exact replay, recovery and clearing. |

### Release dependencies

Review deployed rules and reader compatibility using the [monthly plan rollout](#monthly-plan-rollout). Screen reader output, physical mobile use, PWA installation and live provider quotes require independent checks. Confirm the owner's cash overlap inclusion policy and insurance scope before changing totals or adding policy-specific behavior.

## Phase 8 verification

`node qa/loan-layout.cjs` renders the real loan expense review with synthetic data and bundled styles. Six cases per engine passed in Chrome, Firefox and WebKit. The check verifies the two-by-two split at 390 px and horizontal bounds at 320, 390, 768 and 1440 px, including RTL and 200% text cases. Jest found no related tests from the stylesheet path, so both loan suites ran directly and passed all eight tests. Lint, all 1,029 Jest tests, both integrations, reconciliation and external production build passed. The main bundle remains 1,666.72 kB before compression. Browser coverage in this phase is component-level. The full Chrome and Firestore runs are recorded under Phase 6.

## Phase 7 verification

The UI handoff kept SVG masks visible using `forced-color-adjust: none`. In a simulated light high-contrast palette, a pale foreground remained pale while surrounding text turned black. The combined version requests `preserve-parent-color` when available and keeps the original fallback otherwise.

`node qa/icon-masks.cjs` passed eight icon cases per engine in Chrome, Firefox and WebKit. Chrome also compared every computed mask color with the surrounding forced foreground in both light and dark palettes. Native OS settings and unsupported-engine contrast remain open. All 18 Chrome selection scans, 157 related tests, lint, 1,029 Jest tests, two integration tests, reconciliation and external build passed. The bundle warning remains.

## Phase 6 verification

Combined local checks on `93ec2ba` plus the icon handoff and additional invalid-name coverage. All records were synthetic.

- Lint and 157 related tests passed. The full run passed 1,029 tests across 102 suites and two local report integration tests. Reconciliation and the demo Firestore suite passed, including recovery, owner isolation, retry, stale data, rollback and contribution clearing.
- The external Vite build and shell generation passed. The main bundle measured 1,666.58 kB before gzip and 522.59 kB compressed. The chunk warning remains.

### Browser checks

- Run `node qa/icon-masks.cjs` with Chrome and the Playwright Firefox and WebKit engines installed. Each passed eight cases with real SVG modules. The check compares computed masks, sizes and aria-hidden attributes for known, filled, missing and invalid names.
- All three engines passed eight navigation scans each, including focus and history. Firefox and WebKit used the `--navigation` filter with their respective engine flags. Their results do not cover the full application.
- Physical touch, real screen reader output, native installation and live provider behaviour remain unverified. Browser media emulation only covers the targeted states.

The first combined Chrome run reached appearance with four entries in local storage from earlier scenarios. The runner now opens a fresh isolated browser context before testing an unused device. The empty-storage assertion remains. Use `npm --prefix qa run check -- --workspace` to repeat that group alone. It passed at all eight widths from 320 to 1920 px, including the two import scenarios at 390 and 1440 px.

The unfiltered Chrome rerun passed end to end. It completed 42 account, 18 selection, 20 control, 8 navigation, 90 sync and 162 finance scans before the workspace checks, entry states and showcase. Navigation aligned at all eight widths.

### Monthly plan rollout

Using the bundled `readPlan` from each revision on the same synthetic version 1 plan gave these results. The older reader checks the exact key count, so the version number alone does not establish compatibility.

| Reader | Field absent | Empty contributions | One valid contribution |
|---|---|---|---|
| `56d5a82` | Accepted | Rejected | Rejected |
| `93ec2ba` | Accepted | Accepted | Accepted |

1. Verify the actual rule set in an isolated environment, including owner checks, a plan without the field, a save, reload and clearing. Only [demo rules](../qa/firestore.rules) are in this checkout. The earlier demo rules reject the new key.
2. Update all readers, including cached installations and other devices, before saving a monthly plan. [Cloud loading](../src/hooks/useTrackerCloudSync.js) reads the plan while opening the profile. A stale reader can fail to open the entire workspace.
3. Keep a backup and a rollback build that supports both shapes. Before Phase 9, clearing the last target left an empty list. Rolling back to Phase 4 after a save can still block access. Preserve the records and reopen with a compatible build.

## Phase 5 verification

The combined checkpoint starts from `56d5a82` and includes the UI work from `fa71d29`. Checks used synthetic records and local services.

- Core ran 125 targeted tests in 14 suites in both Asia/Kolkata and America/Los_Angeles. The demo Firestore emulator covered region saves, owner restrictions, stale monthly plans, replay, recovery and clearing.
- Combined lint, 1,023 tests in 101 suites, two local integration tests, reconciliation, production build and shell generation passed. The external build produced a 1,667 kB main bundle before gzip and a chunk size warning.
- Eight browser navigation scans passed across 320, 390, 768 and 1440 px. The first finance run flagged a savings action whose accessible name omitted the visible wording. The combined component and test now use the visible wording.
- All 162 finance scans passed on rerun. Core and integration each passed 90 browser sync scans using synthetic data, including region persistence, monthly splits and repeat submission after a lost response.

Production rules, compatibility with older clients, real device installation and assistive technology remain unverified. The privacy setting only conceals the financial page visually. Check the deployed rule envelope and reader compatibility before enabling monthly plans for existing users.

## Phase 4 verification

Combined on dev/integration from `21929a6`. The eight-file UI handoff was applied separately from Core. No production credentials, live records, tracked builds or deployment targets were used.

- Lint passed. The combined Asia/Kolkata run passed 1,013 tests across 99 suites. Related runs passed 118 tests in 13 suites in both Asia/Kolkata and America/Los_Angeles. Both integration tests, reconciliation, external build and shell generation passed. The main bundle still triggers the large-chunk warning.
- Synthetic Chrome passed 84 sync scans, 156 finance scans and eight navigation scans. Coverage included correction across two posting dates, editing the preview, a lost acknowledgement and an exact retry. Finance checks covered search recovery, selected trade and dividend imports, mixed valid and blocked rows, local regional assignment, reopening with cleared choices and invalidating old estimates. Navigation checked back, Escape, focus and draft handling at four widths.
- The demo Firestore emulator rejected an invalid replacement without a partial reversal, denied cross-owner access and blocked a competing book edit. It preserved both new events through backup. Batch checks replayed purchased and sold lots in order and rejected a dividend after a competing asset edit. An identical retry left one receipt and no new ledger postings.
- Calculator tests cover explicit model assumptions, zero interest, signed dated flows, unsupported inputs, withdrawal shortfalls and unsafe monetary output. No equivalence to another product, production recovery, physical-device or live assistive technology test is claimed.

## Phase 3b verification

The combined portfolio review passed lint, 988 tests in 94 suites, both integration tests, reconciliation and an external build with the existing chunk warning. Chrome passed 142 finance scans during development and 80 combined sync scans including an offline snapshot confirmation, unknown debt, a retry and mixed-currency cash comparison at both widths. The first combined run caught a preview initialization error, fixed before the successful run. No storage schema or repository writes changed.

## Phase 3 verification

The combined checkout on dev/integration starts at `22823c0`. The seven UI paths match `55ebf89`. The Core adapter supplies online status to the review and keeps removal unavailable offline.

- Lint passed. All 985 tests in 93 suites passed in Asia/Kolkata. The related run passed 396 tests across 29 suites in America/Los_Angeles. Both local integration tests, reconciliation and the external production build with shell generation passed. Vite warned about large chunks. No tracked build output changed.
- Demo Firestore checked owner isolation, exact retries, a stale expense, protected deletion and removal. A linked statement undo prepared before matching failed atomically. After explicit removal the same undo succeeded and restored the prior account balance. Backup tests rejected missing, differently typed and repriced expenses. The quote fixture uses the US exchange day.
- Synthetic Chrome covered 142 finance scans during portfolio development and 78 sync scans on the combined checkout. At 320 and 1440 px, reviewed same-day history includes negative and unknown net worth. Loan selection survives an offline interval and cannot be confirmed until reconnection. Matching and removal preserve the original expenses and loan balance.
- No live accounts, production permissions, deployment or physical-device tests were involved. Account inclusion remains disabled pending a mapping policy.

## Phase 2 verification

Combined on dev/integration from 13c4839 using the focused checks from chore/faster-agent-workflow. Applied the reviewed 31-file UI handoff and the Core patch separately. Integration owns final corrections to the budget action name, rename acknowledgement, rule locks, activity selection and calendar styling.

- Lint passed. Related Jest tests passed in America/Los_Angeles (115 tests, 13 suites). The full Asia/Kolkata run passed 959 tests in 88 suites. Both local integration tests passed. The external production build and shell generation passed with a large-chunk warning. Tracked build files are unchanged.
- Reconciliation verified integer bounds, 10,000 transfer pairs, 20,000 replays and 2,000 source links. Demo Firestore verified authorization, stale selection, limit copy, skip versus posting, retries, reload and exact recovery of a categorized profile. Statement tests rejected a stale reversal and accepted a refreshed review without breaking account links.
- All 70 synthetic Chrome sync scans passed. The workflow covers 320 and 1440 px, keyboard cancel and restored focus, rule review, category rename, linked payment retry, rollover, calendar skip, drill-down and reviewed multi-selection. The bulk check compares every entry with its pre-selection value except the two selected category fields. Budget and activity scans include light, dark and AMOLED. Local captures are in the ignored artifacts/v2/sync directory.
- Demo rules enforce ownership and the plan envelope. Nested validation is client-side. Restoring a different plan requires an existing plan for rollback. No production rules, live provider access or deployment were tested.

## Personal use checks

Choose checks by the change. Historical test counts below record past runs and do not set a minimum for each edit.

| Change | Local checks |
| --- | --- |
| Markdown | Check links, current claims and git diff --check. |
| UI | Test the changed interaction with keyboard and a narrow screen. Run relevant component tests. |
| Ledger, quotes or imports | Run affected tests and reconciliation. Check duplicate imports and undo when relevant. Repeat date-sensitive tests in India and Los Angeles. |
| Access or persistence | Use the demo Firestore emulator to check owner access, denied access and reload behavior. |
| Build, caching or offline support | Build outside the checkout and run the offline shell check. |

PR verification runs lint, the India unit suite, integration tests, reconciliation, a manifest build, [JavaScript size checks](../qa/dashboard-size.cjs) and dependency audits. Run **Verify WealthTracker** manually for the additional Los Angeles suite and offline check. Use the full browser matrix for broad UI changes or troubleshooting. Keep real records out of tests.

## Phase 1 combined verification

On `dev/integration` the final wiring covers the payment selector and preview, account list, paired transfer history, import history cards, quote consent and recovery notices. Tests use synthetic data. Live services, production permissions, physical device behavior and real screen readers are outside these results.

- Lint passed. Jest passed 934 tests in 80 suites in each of Asia/Kolkata and America/Los_Angeles. Both local report integration tests passed. Reconciliation detected an omitted leg and reconciled 10,000 transfer pairs after 20,000 replays.
- Chrome finance checks passed 139 scans. An initial inactive-session error was fixed by reading paused listings only after consent. The regression test renders an existing stock without a session and verifies no lookup occurs.
- Chrome sync checks passed 54 scans. At 320 and 1440 pixels the browser filters accounts, opens details, reverses a transfer from history, verifies the reversal cannot be repeated and undoes a linked statement through the card view. Backup checks retain comparison, recovery confirmation and restore protections.
- Chrome import checks passed at 320, 390 and 1440 pixels. The demo Firestore run passed atomic payment, retry, owner isolation, competing edits, statement undo, recovery and migration rollback checks.
- The external production build and scoped offline shell check passed. Vite warned about large bundles. No deployment was performed.

## Phase 1 UI handoff

The UI patch is now in `dev/integration`. Confirmed all 41 workflow files are present. Only the selector and its tests differ from the UI snapshot to preserve keyboard and accessibility fixes. Shared controls retain the newer input suffix and validation behavior. All 933 tests in 80 suites passed. Lint and the external production build passed with the existing chunk size warning. Earlier browser results below cover the payment integration before the complete component handoff.

## Phase 1 payment integration

In `dev/integration`, the existing income and expense editor now uses the UI selector, preview and recovery banner. The UI checkout is still in progress. Only selected components, test fixtures, icons and narrow upload styling were brought across. The separate `qa/finance.cjs` edits were excluded.

- Lint and the external production build passed with a bundle size warning. Jest passed 915 tests in 75 suites.
- `npm --prefix qa run check -- --sync` passed 48 browser scans. At 320 and 1440 pixels the synthetic payment check searches by keyboard, closes with Escape, prevents Enter on an empty result, selects the intended account and verifies its projected balance. A simulated offline write leaves the amount locked. Retry creates one expense with the correct source, account and signed amount. A subsequent amount change is blocked until reversal.
- `npm --prefix qa run check -- --imports` passed the statement and broker checks at 320, 390 and 1440 pixels with the narrow upload layout.
- Reviewed `320-Payment.png` and `1440-Payment.png` under the ignored `artifacts/v2/sync/` directory. The initial accessibility scan flagged the selector trigger. Keeping its visible content in the accessible name fixed both widths.

## Phase 1 payment checks

Baseline `1f82067` plus pending Core changes. All records used for these checks were synthetic.

- Lint passed. The India run passed 907 tests across 73 suites. The Los Angeles run passed 275 tests across 16 money, account and sync suites. The external production build passed with a chunk size warning. `node qa/reconcile.cjs` reconciled 10,000 pairs after 20,000 replays and detected an omitted leg.
- `src/hooks/useTrackerCloudSync.test.js` simulates a lost response for income and expense. A changed retry is rejected. An identical retry recovers the saved payment without another write. Sign out and back in to verify the balance, then reverse only the account link.
- `npm --prefix qa run firestore` passed on the isolated demo project. The new case in `qa/firestore.cjs` checks atomic expense creation, retry, server reload, rejection of an amount change or deletion while linked and denial for another owner. Existing statement, recovery and transfer checks also passed.
- `npm --prefix qa run check -- --sync` passed 46 scans. The account flow in `qa/book.cjs` checks both transfer balances and a linked expense at 320 and 1440 pixels, including an attempted change to its amount.

The finance browser suite (`npm --prefix qa run check -- --finance`) passed 139 scans after retaining the month editor for existing unlinked rows.

Repeat the browser checks after merging the presentation components. These local checks do not establish production access or provider coverage.

## PR #5 regression checks

Four previously reproduced failures were retested with synthetic inputs on 26 December 2026.

- A transaction for ₹10 with an empty Dr/Cr indicator was disabled in review and rejected at batch creation. A file with no direction column still accepts signed movements.
- At 02:00 in India a US quote dated the previous day left a newer manual value of USD 200 intact across a session restart. A separate test confirmed that a quote observed at 17:14 UTC cannot replace a 17:15 UTC edit even when fetched at 18:00 UTC.
- Both chronological and newest-first trade books produced one remaining share with the quote listing NSE:DEMO. A simulated market quote revalued the position while leaving the saved execution price intact. The emulator confirmed the stored listing, execution order, retry and duplicate checks on a fresh client.
- Tests covered fractional Excel dates, separate execution times, AM/PM, offsets, fractions of a second, tied timestamps, missing times, inconsistent clocks and existing confirmed listing overrides. The browser preview showed a ₹11.50 remaining cost and ₹3.50 realized gain before saving. Reimport and undo passed.

Lint, 889 unit tests in 72 suites in each of Asia/Kolkata and America/Los_Angeles, two integration tests, reconciliation, the demo Firestore suite, temporary production build and offline shell checks passed. Chrome passed 139 finance scans and import checks at 320, 390 and 1440 pixels. The same-day timestamp guard was added during the finance run and verified in both unit test runs. Local screenshots include `artifacts/v2/imports/320-TimedTrades.png` and `390-TimedTrades.png`. The existing main bundle size warning remains. No real financial records were used or rewritten.

## Quote timing, exchange-timezone dates, Codex and UI integration

Merged `dev/antigravity-ui` (`7fcfd69`) cleanly and reconciled the uncommitted work from `D:\Projects\WealthTracker-codex` onto `rebuild/wealthtracker-v2` while keeping the `85b3f87` parser guards and BSE listing guidance.

- Added `quoteTiming()` (`end of day` for INR, `may be delayed` for USD), `last_quote_at` validation against the exchange calendar day, same-day ordering checks, post-close INR refresh window (`15:30–18:30 IST`) and hourly INR timer gating.
- Fixed the `TZ=America/Los_Angeles` CI failure in `useStockSession.test.js` by validating Twelve Data quote dates against the exchange timezone (`exchangeDay`: `Asia/Kolkata` for INR, `America/New_York` for USD) instead of device `localDay()` across `stockQuotes.js`, `priceUpdates.js`, `PriceUpdateDialog.jsx` and `valuation.js`, and updated `useStockSession.test.js` for the post-close hourly INR window.
- Added `statementDay` optional `format` argument, restricted `Z` suffixes to ISO dates, added `Withdrawal (Dr.)`/`Deposit (Cr.)` column normalization and extra report/header aliases while preserving leading `Dr.`/`Cr.`, ISO offsets, `a.m.`/`p.m.`, `-0` normalization and credit-column `Dr.` guards.
- Aligned `qa/finance.cjs`'s browser clock to midday `America/New_York` (`page.clock.install` + `resume`) so manual local edits and mocked NASDAQ quote dates agree in any host timezone.
- Verified: `npm run lint` passed; `TZ=Asia/Kolkata` and `TZ=America/Los_Angeles` full Jest suites each passed (72 suites, 883 tests); `npm --prefix integrations test` passed (2/2); `node qa/reconcile.cjs` passed; external production build and `node qa/pwa.cjs` passed (existing `main` chunk warning: `1,434.95 kB`); `npm audit --audit-level=low` reported 0 vulnerabilities in root, `integrations` and `qa` (unchanged lockfiles).
- Chrome QA: `accounts` (42 scans), `selection` (18 scans), `controls` (20 scans), `navigation` (8 scans), `sync` (46 scans), `finance` (139 scans, after `qa/finance.cjs` clock alignment) and `imports` all passed. Visually inspected `320-AutomaticPrices.png` and `1440-AutomaticPrices.png`. The 8-width default visual loop and Firestore emulator suite were not re-run in this slice. Note: `D:\Projects\WealthTracker-codex`'s uncommitted tree was left untouched.

## Date-time and Dr./Cr. import support, explicit BSE listing guidance

Continued from `0239166`. Updated `statementDay`, `statementAmount`, `amountDirection`, bank statement CSV/XLS/XLSX column matching, mapped report date handling (`mdy` before time suffixes and `Date & Time` headings) and PDF date headings so bank and Angel One rows with combined date-time values or `Dr.`/`Cr.` markers parse deterministically without device timezone shifts. Kept `validListing` explicit in `src/features/wealth/stockQuotes.js` and documented that the BSE trial succeeded with `BSE:INFY` and failed on the numeric scrip code (also clarifying the caption in `PriceUpdateDialog.jsx`).

- Lint passed (`npm run lint`).
- Full Jest suite passed (71 suites, 871 tests; `statement.test.js` re-run after tightening the split-column conflict assertion: 60/60 passed).
- Targeted import tests passed under `TZ=America/Los_Angeles` (5 suites, 110 tests).
- Production build and offline shell script passed with an external `BUILD_PATH`. Vite retained the existing large chunk warning (`main` 1,432.57 kB).
- Chrome QA checks passed for imports (`node qa/visual-check.cjs --imports`) and finance (`node qa/visual-check.cjs --finance`, 139 scans). Inspected `320-StockQuote.png` and `1440-StockQuote.png` under `artifacts/v2/finance` (Review prices step).
- Remaining gaps: `validListing` still allows numeric strings (existing `BSE:500001` assertion in `stockQuotes.test.js` was preserved); the edit-mode `Fetch stock quotes` caption itself is not captured in `StockQuote.png` screenshots. Real brokerage exports, Firestore emulator checks (no profile schema changed) and live provider requests were not run in this slice.

## Original holding prices and annual recap

Integrated Antigravity through `290ba02`. Lint, 837 tests in 71 suites, 139 finance browser scans, the demo Firestore suite, a temporary production build and the offline shell checks passed. The existing main bundle size warning remains.

- An imported INR position of ₹1,245.75 at ₹2,491.5000 per share rejected an older price. A newer synthetic quote of ₹2,700 valued the half share at ₹1,350, leaving the original report intact for both session display and saved updates. Tests covered missing and invalid dates, mapped month-first dates, backup validation and single-step recovery. The emulator read the report back on a second client and exercised undo.
- Synthetic Chrome checks at 320, 390 and 1440 pixels covered an XLSX update with a reported unit price of ₹111.03125, the report date, the current unit price and undo. The annual recap opened with amounts hidden. With the seeded 2026 salary and groceries plus three imported records, expenses were ₹2,406.54 and net cash flow was +₹22,594.96. The missing snapshot history showed no trend.
- Unit checks covered currency separation, transfers, refunds, incomplete totals, missing income, same-day snapshots, current holdings and linked goals. Screenshots are local under `artifacts/v2/imports`. No live credentials, provider requests or personal statements were used.

## Running balances and itemized trade charges

Integrated Antigravity controls through abdff83. Lint, 828 unit tests in 69 suites, 20 control scans, 46 sync scans, the temporary production build and offline shell checks passed. The existing main chunk size warning remains.

Synthetic XLS and XLSX checks covered overdrafts, zero balances, opening and closing labels, reverse order, missing data, ambiguous same-day order and discrepancies as small as one paise. Separate tests covered total-fee precedence, explicit component confirmation, duplicate charge aliases, GST overlap and unavailable fee values. No profile fields changed. The full visual and Firestore emulator suites were outside this targeted run.

In Chrome at 320px, 390px and 1440px, changing the selection affected the closing balance calculation while the file check stayed unchanged. An expected ₹8.95 against a reported ₹8.96 identified row 3 and left the selection empty. A synthetic trade required confirmation before combining ₹1.01 brokerage, ₹0.20 STT and ₹0.04 GST into ₹1.25. A broker cash ledger was checked without posting any movement. No live statements or provider data were used.

## Historical statement links and file formats

Lint, 811 unit tests in 68 suites, the external production build, offline shell checks and 46 Chrome account and sync scans passed. The existing large JavaScript chunk warning remains. The separate import suite covers 320px, 390px and 1440px.

The browser checks imported a synthetic TSV under a nickname. At 320px and 1440px, the account and records started unselected. Cancel discarded the review. Selecting two eligible entries moved the projected INR balance from 250.25 to 258.10. The saved entries could not be posted again. Reversing both links restored the balance without modifying either cash collection. The mobile and desktop screenshots were inspected.

The isolated demo Firestore suite passed, including exact retries, competing writes, a rejected cash-list change and link-only reversals verified from a second client. Unit tests covered typed IDs, opening dates, repeated transactions, account eligibility, mixed destinations, modified postings, signed amounts, semicolon and tab separators, escaped quotes, multiline fields and additional PDF headings. Only synthetic records were used. The full visual suite was outside this targeted run.

## Account shortcut and PDF statements

Lint, 803 tests in 66 suites, an external production build and the offline shell test passed. The shell cache includes the PDF worker. The existing main chunk size warning remains.

The synthetic two-page fixture was generated with ReportLab and visually checked after rendering both pages. Chrome checked the selected INR account at 320px and 1440px. Neither entry was checked initially. Selecting a credit of 10 and a debit of 2.15 changed the preview from 250.25 to 258.10. Uploading the equivalent CSV detected two possible duplicates. Undo reversed both postings. The import suite at 320px, 390px and 1440px covered invalid PDF recovery, cancellation and clearing selections after changing the nickname.

Unit tests covered reverse order, page boundaries, misaligned amounts, conflicting balances, missing headings, empty pages, wrapped text and unsupported currencies. No real account data was used. No profile format changed. The full visual and Firestore emulator suites were outside this targeted run.

## Mapped reports

The Codex branch incorporated Antigravity's import components through 7bed3e9. Lint passed, 791 tests passed in 65 suites, and the production build passed in a new temporary directory. The existing main chunk size warning remains. The targeted Chrome import checks and 42 sync scans passed.

- Reviewed the mapping screen at 320px (black), 390px (light) and 1440px (dark). Synthetic CSV checks covered a preamble, a missing description mapping, correction, manual review and cancel. The bank review includes a closing-balance comparison.
- A synthetic trade was mapped with an explicitly requested mock model suggestion. The suggestion was rejected, corrected manually and saved through the stock review. Reuploading blocked the duplicate. A matching holdings snapshot was blocked. Undo removed the new holding. Reviewing the cash ledger created no import history.
- Tests also covered date order, the Excel 1904 epoch, missing fees, non-INR and non-equity data, repeated references, ambiguous columns, conflicting signs, consent, missing model availability, untrusted header text and invalid model output.

No live statements or broker accounts were used. Real on-device inference, additional Angel One layouts and real provider coverage remain unverified. The mapping layer reuses the existing save and undo formats. This run targeted import and sync workflows and did not rerun the full visual or Firestore emulator suites.

## Linked bank statements

The full bank setup browser run at db83394 passed all eight widths. After adding account-linked uploads, the Codex checkout passed lint, 770 tests in 62 suites, an external build, 42 sync scans and the separate import suite. The main JavaScript chunk still exceeds the warning threshold.

The synthetic INR account started at 250.25. A credit of 10 and debit of 2.15 produced a preview of 258.10. At 320px and 1440px the repeat upload left both rows unchecked. Undo removed the batch and appended two reversals. Checked the full masked destination in the 320px review.

The demo Firestore test verified paired cash records and postings, identical retries, a competing submission, rejection of an incomplete patch and a confirmed balance of 250.25 after undo. No live bank or brokerage data was used.


## Bank account setup

The pricing integration at 7ef52a0 passed the entire Chrome suite at eight widths. The account changes then passed lint, 767 tests in 61 suites, the external build and 40 Chrome sync scans. Synthetic accounts were created, renamed and reconciled at 320px and 1440px. Tests covered two accounts at one bank, leading zeros, duplicate nicknames, invalid inputs, three-decimal amounts and mismatched statements.

The full demo Firestore suite passed on isolated loopback port 8193 because 8189 was occupied. The new bank test checked replay after a lost response, second-device read and a backup round trip. No production data was used.


## Automatic stock pricing

The Codex checkout passed lint, 740 unit tests in 58 suites, the external-directory build, 139 Chrome finance scans and the demo Firestore suite. The production build still reports a large JavaScript chunk.

At 320, 390 and 1440 pixels the mock quote changed 1.5 shares from USD 23.25 to USD 27. Pausing the listing or disabling the session restored USD 23.25. A new NSE listing filled 27.25 and accepted a manual edit. Tests cover missed or delayed responses, key isolation across owners, cancellation, duplicate listings, rate limits and a retained prior quote.

No live key, broker account or paid feed was used. Provider entitlement, real-time status and network availability remain unverified.


## Dividend returns and monthly income

25 December 2026. Chrome at 320, 390 and 1440 pixels rejected a payment before the purchase, saved a USD 1.25 dividend dated 29 February 2024 and reopened its stock link. The monthly report showed the payment once. Switching off dividends changed the stock XIRR and removed the payment date from the combined report’s FX details. Reviewed the narrow layouts. All 124 finance scans passed.

Unit tests cover exact ID types, duplicate IDs, currency mismatch, invalid dates, unlinked and reclassified credits, a dividend after selling all shares, historical conversion and mixed dividend and interest totals. For dividends between purchases, the solver accepts additional sign changes when all proper cumulative prefixes are nonpositive and all proper suffixes are nonnegative. These bounds guarantee uniqueness. Other multiple-sign-change cases remain unavailable even if a unique root might exist.

The demo Firestore suite verified a saved dividend and its original stock ID after a backup round trip, with unchanged account history and holdings. Lint, all 644 tests in both Asia/Kolkata and America/Los_Angeles, the external production build and PWA offline/update checks passed. Vite retained its chunk-size warning.

## Combined portfolio performance

25 December 2026. Chrome loaded the actual Net Worth panel and combined returns dialog with synthetic INR and USD trades. The [Frankfurter ECB endpoints](INTEGRATIONS.md#usd-and-inr-rates) returned a latest rate dated 24 December and history starting 13 January 2000. A purchase on 1 January 2022 and sale on 1 January 2023 used 74.368 from 31 December 2021 and 82.67 from 30 December 2022. Both positions went from 100 to 120 per share in their own currencies. Their combined INR XIRR and CAGR were 33.22%. No real account or API key was used.

The isolated finance run passed 121 scans, including automatic conversion, failed refresh with a retained rate, manual override, clearing, offline history retry and expandable rate details. Reviewed narrow screenshots of both views. Unit cases cover coverage counts, mixed currencies, same-day rounding, unsafe amounts, rejected responses and the seven-day lookback limit.

Lint, all 638 tests in both Asia/Kolkata and America/Los_Angeles, the external-directory production build and PWA offline/update checks passed. Vite retained its chunk-size warning. No account storage or profile schema changed.

## Stock quotes and rebalancing

25 December 2026. **Plan → Allocation → Preview rebalancing** applies the current targets to the selected currency’s holdings plus any new cash. The full preview calculates each exact gap, including differences inside the comparison table’s half-point tolerance. **Add new cash only** divides the contribution in proportion to positive gaps without reducing any position. Both stages distribute rounding remainders in whole paise or cents, breaking ties in category order. The calculator does not model taxes, fees, trading restrictions or whole-share constraints. It writes no records.

Chrome used [Twelve Data trial access](https://support.twelvedata.com/en/articles/5335783-trial) with synthetic holdings in the actual price dialog. The public [NSE](https://twelvedata.com/exchanges/XNSE) and [BSE](https://twelvedata.com/exchanges/XBOM) INFY examples and Nasdaq AAPL returned observations dated 24 December. Each saved object retained 1.5 shares and its original cost, with no key. No personal data or credentials were used. NYSE access and broader provider coverage remain unverified. See [stock quote setup](INTEGRATIONS.md#stock-quotes).

The isolated Firestore suite saved an exchange-qualified quote, checked a USD 29 value and confirmed unchanged cash and trades. Unit cases cover rate limits, mismatched quotes, invalid listings, backup validation, signed category changes and rounding through the safe integer limit.

Lint, 624 tests in both Asia/Kolkata and America/Los_Angeles, the demo Firestore suite, production build and offline update checks passed. Vite retained its chunk-size warning. An additional 5,000 synthetic plans matched the contribution and target totals. Chrome verified quote lookup at 320, 390 and 1440 pixels. The finance run stopped at the USD allocation check when a text selector matched two rows. After narrowing the selector, the focused rerun passed all 21 allocation scans, including both currencies.

## Stock returns and price updates

25 December 2026. **Wealth → Assets → Performance** shows dated stock positions for the selected currency. Purchases include fees and sales use proceeds after fees. Splits and bonuses add no cash flows. Open positions contribute their saved value today if the price is dated, no more than seven days old and at least as recent as the latest activity. Closed positions use the sale proceeds. Undated opening lots, broken histories and stale open positions are excluded from combined cash flows. Dividends and interest have no verified stock link and are excluded.

Combine cash flows by calendar day in integer hundredths. [XIRR](https://support.microsoft.com/en-us/excel/functions/xirr-function) uses actual days divided by 365. Solve for zero discounted value by bisection in log(1 + rate) from −25 to 25. A result requires negative flows followed by positive flows. Suppress ambiguous sign patterns, unsafe totals and out-of-range results. For two nonzero net dates, [CAGR](https://support.microsoft.com/en-gb/excel/calculate-a-compound-annual-growth-rate-cagr-in-excel) is the ratio of ending proceeds to initial outlay raised to 365 divided by elapsed days, less one. Combined rates use pooled cash flows. Short periods are labeled.

**Update prices** accepts current manual prices for open INR and USD stocks and mutual funds. **Fetch fund NAVs** sends eligible INR scheme codes to [MFapi.in](https://www.mfapi.in/docs/) on request. It checks the scheme, positive NAV and observation date. Each distinct blank scheme is requested once per batch with an eight-second timeout, a 15-minute in-memory cache and cooldown on HTTP 429. Review prices and values before saving. Blank fields preserve existing prices.

The irregular XIRR example matched 0.373362535 to eight decimal places. Chrome at 320, 390 and 1440 pixels retried a manual price update after an offline failure. The remaining 1.5 shares reached USD 21 with realized gain unchanged at USD 4.55. The 320-pixel fund check used a synthetic NAV. A separate Chrome check verified duplicate scheme handling, skipping an older observation and a one-year 10% return. Chrome also retrieved a dated NAV using the provider’s public example scheme 125497. No personal holdings were sent.

Lint, 609 tests in Asia/Kolkata and America/Los_Angeles, 111 browser finance scans, the demo Firestore suite, production build and offline update checks passed. Vite retained the warning about chunks over 500 kB.

## Stock actions and portfolio reports

25 December 2026. Chrome at 320 and 1440 pixels split 2 shares into 4, applied a 1 for 2 bonus and then corrected that bonus to 1 for 4. The account book stayed unchanged. The reviewed export contained 5 shares’ aggregate value of USD 17.50, cost of USD 20.50 and unrealized loss of USD 3.00. The downloaded JSON omitted names, quantities and trades.

The demo Firestore suite retried a split and bonus after a partial sale. Reloading showed 4 shares, USD 15.30 remaining cost and USD 5.55 realized gain with identical account entries. Backup review accepted the matching INR history and rejected a changed ratio. Local MCP client tests checked scope isolation, immutable snapshots, wrong-file rejection, extra fields, totals and counts.

Lint, 601 tests in both Asia/Kolkata and America/Los_Angeles, 38 sync scans, the demo Firestore suite, integration tests, production build and offline update checks passed. Vite retained the warning about chunks over 500 kB.

## Dividends and interest

25 December 2026. In **Money → Income**, enter the amount received and choose Dividend or Interest. If a statement already contains the payment, edit that entry to set the type. Use **Accounts → Link record** if the payment should also update an account balance.

The investment subtotal is part of income. It sums the selected period’s receipts in paise or cents, excludes transfers and refunds, and groups identical trimmed source names. INR and USD stay separate. An invalid amount makes the affected total unavailable. The payment filter changes the list only. Stock cost basis and realized gains stay unchanged.

Chrome at 320, 390 and 1440 pixels covered reclassifying an INR credit, saving a USD 12.35 dividend dated 29 February 2024 and filtering by month, currency and payment type. In the demo Firestore test, retrying a link to INR 2.35 of interest left the INR 1.00 opening balance at INR 3.35. The backup retained both the income type and the link.

Lint, all 587 tests in Asia/Kolkata and America/Los_Angeles, 104 browser finance scans, the demo Firestore suite, the production build and offline update checks passed. Vite retained its warning about chunks over 500 kB.

## Trade corrections and import undo

25 December 2026. Chrome at 320 and 1440 pixels undid a stock import after the sale cash entry had already been reversed. The matched manual purchase remained at 2.5 shares. Correcting it to 2 shares at USD 10 with USD 0.50 in fees restored USD 5.00 to the cash balance. The demo Firestore suite confirmed that retrying a linked sale correction produced one reversal and one replacement.

Tests cover FIFO recalculation, overselling, imported fills, matched manual entries, prior cash reversals, opening valuations, price changes and linked goals. New broker imports keep the original opening valuation fields for exact restoration when the market price is unchanged.

Lint, all 581 tests in both Asia/Kolkata and America/Los_Angeles, 32 browser sync scans, the demo Firestore suite, production build and offline update checks passed. Vite retained its warning about chunks over 500 kB.

## Stock trade cash postings

25 December 2026. Choose an active cash account when recording a purchase or sale, or one account per currency during broker review. The default leaves cash unchanged. New executions post on the trade date. Balances may go negative, with a warning in the preview. Each posting uses its trade ID and stores the stock ID, gross amount, fees and net movement. Income, expenses and the cash budget stay separate. A matched manual trade and an opening lot never trigger a second posting.

Chrome recorded a 2.5-share purchase at USD 10 plus USD 0.50 fees after an offline retry. Cash moved from USD 200.00 to USD 174.50. Importing the same buy and a sale for USD 15 less USD 0.25 fees moved cash to USD 189.25 with exactly two postings. Deletion was blocked while cash entries remained active. Reversing the sale’s cash entry retained 1.5 shares. Inspected both 320 and 1440 pixel layouts.

The demo Firestore suite replayed a linked purchase, rejected a sale after another device changed the balance and saved the refreshed sale atomically. A different owner could not change either record. The account book still uses version 1. Earlier clients with strict event validation can reject the new trade event, so release compatibility remains open.

Lint, 577 tests in each of Asia/Kolkata and America/Los_Angeles, 28 sync scans, import checks, the demo Firestore suite, the production build and offline/update checks passed. Backup review rejected missing trades and altered settlement fees. Vite still reports a bundle above 500 kB.

## Broker trade imports

25 December 2026. Chrome downloaded the [CSV template](IMPORTS.md#stock-trades) and reviewed a synthetic mixed INR and USD file at 320, 390 and 1440 pixels in black, light and dark themes. The review linked an existing USD purchase by ID without adding shares, recorded a sale of one share, added a new INR holding and excluded an invalid date. An offline retry reused the selected batch. Reimport recognized all three saved IDs. The review showed 1.5 shares, USD 15.30 remaining cost and USD 4.55 realized gain for Oak and INR 301.00 cost for Pine.

The demo Firestore suite linked manual trades, wrote both currencies together, retried the same save, rejected a stale edit and checked reimport from a fresh owner client. Tests covered XLS and XLSX date cells, fractional quantities, leading zeroes, duplicate IDs, manual mismatches, same-day ordering, overselling, backup review and ignored client codes. Lint, 572 tests in each of Asia/Kolkata and America/Los_Angeles, import checks, production build and offline/update checks passed. Vite still warns about bundle size. No broker-specific export or real statement was used.

## Stock trades

25 December 2026. In Wealth → Assets, use **Buy stock** for a new INR or USD position. Use **Trades** on an existing stock for later purchases and sales. A pre-existing position needs shares, a known cost and a market price. Its recorded cost takes precedence over the average price. The opening lot has no assumed purchase date. Enter trades in date order, with same-day trades in execution order. The first purchase sets the initial price. Later trades keep the saved market price until it is edited.

FIFO allocates acquisition fees to the purchased shares. Each partial sale takes the difference between cumulative rounded costs before and after the sale. This preserves the original cost down to the last cent or paisa. Sale fees reduce proceeds. The Assets summary tracks gains on shares still held. Closed stocks retain their trades at zero shares. Cash posting is optional and income reports remain separate.

Chrome bought 2.5 shares at USD 10 with USD 0.50 in fees, blocked a sale of three shares, then sold one at USD 15 with a USD 0.25 fee. Net proceeds of USD 14.75 less USD 10.20 in cost produced a USD 4.55 realized gain. Repricing the 1.5 remaining shares to USD 12 changed the holding value to USD 18 and preserved the USD 15.30 cost and realized gain.

Tests cover multiple lots, tiny fractional remainders, losses, full sale and reopening, retries, mismatched balances, altered sale fees during restore and blocked holdings updates. Trade history is stored with the asset under the existing profile size limit. Confirm client compatibility before release. Earlier clients may allow edits that bypass trade reconciliation.

Lint, 565 tests in each of Asia/Kolkata and America/Los_Angeles, 98 finance scans, import checks, the demo Firestore suite, the production build and offline/update checks passed. A fresh owner client read the partial sale after a competing stale edit was rejected. Inspected the review at 320, 390 and 1440 pixels. Vite still reports a bundle above 500 kB.

## Combined INR and USD net worth

25 December 2026. Open Wealth → Net Worth with a USD asset or liability. Use Set exchange rate to enter rupees per dollar, the date and the source. Older rates are marked as historical. The quote follows navigation and clears on reload, sign-out or user change. Estimates use portfolio assets and liabilities. Account book balances stay separate to avoid double counting.

With a synthetic rate of INR 82.5 per USD, INR 10,825.00 and USD 939.00 in native net worth produced combined estimates of INR 88,292.50 and USD 1,070.22. The calculation converts foreign assets and liabilities separately, rounding each subtotal half up to hundredths before subtraction. It uses the exact inverse for the USD view. Invalid balances and overflow block both estimates. Snapshots retain only the original INR valuation.

Tests cover legacy untagged records, other currencies, projected deposits, negative net worth, precision boundaries, invalid rates and user changes. Chrome exercises applying the rate with Enter, navigating away and back, editing and clearing the quote, and checking the existing snapshot.

Lint, 545 tests in each of Asia/Kolkata and America/Los_Angeles, 89 finance scans, 24 sync scans, the production build and offline/update checks passed. Inspected the combined totals in black at 320 pixels, light at 390 and dark at 1440. Vite still reports a bundle above 500 kB.

## INR and USD cash flow · 25 December 2026

Chrome started with INR expenses only at 320 and 1440 pixels. The first USD income and expense carried the selected currency through Insights and Accounts. USD 105.45 income and USD 20.15 spending left USD 85.30 net and USD 29.85 available against a USD 50 budget. The USD export matched to the cent. Switching to INR restored INR 185 spending without the USD budget. Both layouts were inspected.

Lint, 531 tests in each of Asia/Kolkata and America/Los_Angeles, 24 sync scans, 83 finance scans, the demo Firestore suite, the production build and Chrome offline/update checks passed. Vite still warns about the main bundle size. INR remains the session default. The two currencies are reported separately without automatic conversion.

## Account currencies and exchange rates

25 December 2026. Accounts displays separate totals for active currencies. For a cross-currency transfer enter the amounts sent and received. Optionally enter the receiving currency per one sending unit, its source and date. The transfer stores the decimal rate string and rounds the exact product half up to the receiving currency's precision. The rounding difference is the rounded quote minus the exact product. Received minus quote is shown separately. Only actual amounts affect balances. Reversals use the original amounts.

The synthetic USD 10.05 transfer at 0.31 KWD per USD produced an exact quote of KWD 3.1155 and a rounded quote of KWD 3.116. The actual KWD 3.111 credit differed by −0.005. Chrome verified a destination change cleared the old input, history search found the rate source and reversal restored both totals. Inspected 320 and 1440 pixel captures. The demo Firestore suite verified save, retry, fresh read and backup round trip.

Lint, 529 tests per time zone (Asia/Kolkata and America/Los_Angeles), 22 sync scans, an external production build and Chrome offline/update checks passed. The main bundle warning remains. Pre-existing transfers retain their original format. Older clients with strict event validation cannot read the new optional `fx` field. No production deployment or live rates were used.

## Unmatched account recovery · 25 December 2026

In the demo Firestore suite the reviewer approved the same choices in reverse order. Changing the destination or editing the sealed manifest failed. Recovery linked one ledger account to an existing book ID, created one approved opening and preserved the unrelated account. Two cross-day transfers and one reversal survived restart and retry. Exact-ID recovery still passed.

Lint and 519 tests in each of Asia/Kolkata and America/Los_Angeles passed. Unit cases included an absent book, incomplete choices, duplicate destinations, conflicting IDs, duplicate names and changed opening amounts. The production build passed with the existing bundle size warning. Chrome offline and update checks passed. No live profile or deployed rules changed.

## Writable transfer session · 25 December 2026

Two emulator clients attempted distinct transfers from the same account revisions. One committed and the other received a ledger conflict. A fresh client verified the balances. The session rejected writes outside the journal, a conflicting event ID, early preview deletion, late transfers and reopening after closure. Retrying an accepted transfer returned its existing result.

Rollback resumed from a fresh client. Reads stayed paused during return. The reviewed copy preserved two cross-day INR transfers and one reversal in commit order. A missing or stale copy blocked release. Final readback and retry confirmed the book had no duplicate entries.

Lint and 515 tests in each of Asia/Kolkata and America/Los_Angeles passed. The external production build and Chrome offline/update checks passed with the existing bundle size warning. The writable session is isolated to the demo project. Production rules and data were unchanged.

## Cross-day transfer recovery · 25 December 2026

The Firestore emulator returned a March 31 debit and April 1 credit to the original book, then recovered another cross-day transfer and reversal. A fresh client verified both dates, the unchanged profile fields and a retry without duplicates. Unit checks covered credit-first ordering, account opening dates, month-end statements and the earliest valid reversal day.

Lint and 513 tests passed in each of Asia/Kolkata and America/Los_Angeles. The external production build passed with the existing bundle size warning. Chrome passed offline and update checks and 20 sync scans. The 320 and 1440 pixel account fixtures verified date search, reversal eligibility and restored balance. Both captures were inspected. Recovery remains demo-only because older clients do not accept the optional credit date.

## Recovered transfer activity · 24 December 2026

The demo emulator posted a transfer during interrupted compensation. After a first export, another transfer and its reversal left balances unchanged. The repository rejected the missing and stale copies. A fresh client reopened the reviewed export, restored the three events in revision order, and verified every profile field except the server timestamp. Retrying returned the original receipt without duplicate entries. The retired ledger rejected another transfer.

The separate 162-second volume run verified 2,000 source links, 4,000 postings, the unchanged backup and opening balances. Lint, 511 tests in each of Asia/Kolkata and America/Los_Angeles, the external production build and Chrome offline/update checks passed. The main bundle size warning remains. This rehearsal used only the demo project and supports same-day INR transfers between matched accounts.

## Read-only ledger switch · 24 December 2026

The demo Firestore suite rejected an incomplete checkpoint, kept legacy rows visible after an interrupted check, resumed activation on a second client, and blocked changes to both stores and rollback during preview. A fresh client read the ledger, then another client returned to legacy. The 170-second volume rehearsal checked the two closing balances, matched all 2,000 original rows on return, resumed compensation after five steps and verified 4,000 postings, the backup and opening balances.

Lint and 507 tests in each of Asia/Kolkata and America/Los_Angeles passed, including missing profiles, failed pages, changed routing and a restart during reads. An external production build and Chrome offline/update checks passed with the existing large bundle warning. This covers read-only switching in the emulator. Production persistence and recovery after new ledger writes remain open.

## Guarded migration rehearsal · 24 December 2026

The demo Firestore suite verified fresh owner reads after saves, blocked writes from another session, refused combined lock changes and legacy edits, rejected stale backups and refused early release during partial rollback. A fresh client completed compensation, released the lock and saved a change visible on another client. The guarded volume run took 176 seconds for 1,999 steps with a restart after five rollback steps. It verified 2,000 links, 4,000 postings, opening balances and the unchanged profile against the backup before release.

Lint, 502 tests per time zone (Asia/Kolkata and America/Los_Angeles), an external production build and Chrome offline/update checks passed. The large bundle warning remains. No live writes, authentication tests or rule deployment were performed in this rehearsal.

## Live release and recovery rehearsal · 24 December 2026

After `git fetch origin`, run `node qa/pages.cjs`. Pages commit `1d89f73` identified main `f2b0c41`. Ten public files matched byte for byte. The owner confirmed existing-account login. Live writes, persistence after reload and production rollback were not tested.

The demo Firestore suite passed restore, stale review rejection and reversal. The CLI left its emulator running on 127.0.0.1 port 8189. After confirming the demo project and rules, the volume test reused that instance. It completed in 175 seconds, resumed rollback after five steps and verified 2,000 source links, 4,000 postings, opening balances and the original 127,499-byte backup. No production data was used.

## Dependency remediation

24 December 2026. The former root audit count of 40 fell to zero after removing react-scripts and overriding vulnerable glob, minimatch and parse5 ranges in the test stack. QA and integrations also reported zero. Recheck these major-version overrides on Jest and jsdom upgrades. npm warned about unsupported ESLint 9 (the React plugin accepts through 9) and deprecated whatwg-encoding. Audit results cover known advisories only.

On Windows with Node 24, a clean npm 10.9.9 install of the staged tree passed lint, all 502 tests in both Asia/Kolkata and America/Los_Angeles, and npm audit. The working tree passed two integration tests, synthetic reconciliation, a separate production build and Chrome offline/update checks. Vite warned about the main bundle exceeding 500 kB. Use Node 22.12+ on the Node 22 line and a fresh external BUILD_PATH for local builds.

## Original baseline

23 December 2026 · Windows · Node 24.14.0 · npm 11.9.0. WealthTracker started at `9613109`. Tests below use synthetic records only. No production Firebase connection, real bank statement or private third-party account was used for QA.

| Check | Entry baseline | After `63a75b5` |
|---|---|---|
| Dependency tree | npm ls --depth=0 passed | Added @material-symbols/svg-400 0.51.0, with Apache 2.0 notice. Browser tooling stays in qa/. |
| Build | npm run build passed, 477.07 kB main JS and 1.36 kB CSS gzip | CI=true build passed, 470.19 kB JS and 1.36 kB CSS gzip, excluding secondary assets. |
| Lint | npm run lint missing. Direct CRA rules found five conditional Hook errors. | npm run lint passed with zero lint errors or warnings. |
| Unit and integration | npm test reported no test specified and exited 1 | npm test passed two suites, 14 tests. |
| Primary navigation | Five controls occupied two rows below 768 px. Rail controls grew to about 171 px at 960 px viewport height. | All eight widths passed. Mobile controls are 62 px tall. Desktop controls are 52 px tall. |
| Accessibility | Dashboard axe detected label-content-name-mismatch and page-has-heading-one at 390 and 1440 px. | Zero axe violations on those two synthetic light dashboards. Other screens and states still require testing. |

Builds used a temporary external BUILD_PATH, leaving tracked output untouched. The build reports Node's fs.F_OK deprecation and old Browserslist data. These remain maintenance tasks. The size comparison is a bundle metric only. There are no real-user or network performance results.

## Foundation, shell and statement review

23 December 2026. Resumed at `63a75b5` and repeated the baseline before editing. Lint and the original 14 tests passed. The optimized entry bundle measured 470.19 kB JS and 1.36 kB CSS gzip.

| Verification at `48ca574` | Result |
|---|---|
| Lint and Jest | Clean lint. Five suites, 92 passing tests with TZ=Asia/Kolkata. The 26 statement tests also passed with TZ=America/Los_Angeles. |
| Production build | CI build passed in a fresh external BUILD_PATH. Main JS 376.02 kB gzip, main CSS 5.38 kB gzip. Deferred chunks 110.1 kB, 2.33 kB and 718 B gzip. Local Roboto Flex WOFF2 34,672 bytes. No development showcase or fixture markers in shipped JS and CSS. |
| Theme | 15 seeds across Light, Dark and AMOLED, including neutrals and saturated colors. Checked foregrounds, containers, inverse, status, outline and dashboard chart roles. Unit tests include legacy keys, corrupt storage, unavailable storage, hex and pixel handling. |
| Chrome | All eight widths passed primary alignment, active state, rail or dock geometry, modal sizing, focus return, preview cancellation, keyboard tabs and dashboard overflow checks. At 320, 390 and 1440 px, checked invalid hex, presets, local image success and failure, reset, apply, reload, font preference and system changes. Captured one 844 × 390 landscape dialog. |
| Entry screens | At 320, 390 and 1440 px checked auth loading, missing configuration, login, busy login, sign-in failure, record loading, denied reads and onboarding. Get started leads to an empty tracker. The screens used a synthetic cloud hook. |
| Import | Synthetic XLS and XLSX fixtures and CSV tests cover dates, signed paise, conflicting direction, invalid rows, references, duplicate counts and account separation. The mocked sync test confirms a single changed-groups write and undo preserving existing rows. Chrome tested cancel, confirm, duplicate replay, changing nickname and undo at 390 and 1440 px. |
| Accessibility | Zero reported violations across 36 automated axe scans. These covered nine appearance states, eight dashboards, four dashboard dialogs, two statement reviews, twelve entry states and the component gallery. The initial run caught hardcoded green text on dark backgrounds, including a 1.42 to 1 pair. The final run uses tested semantic colors. |
| Visual evidence | 57 current local PNGs under `artifacts/v2/current` plus the two historical sets. All 54 comparison pairs in [the viewer](../qa/compare.html) loaded in this checkout. The retained Phase 1 images are local. This is not a pixel diff or full accessibility audit. |

The main bundle fell by 94.17 kB gzip with spreadsheet code deferred. CSS and the local font add bytes. Browser checks use an isolated esbuild fixture, not a real Pages session. The old Browserslist database and Node fs.F_OK deprecation warnings remain. Real OAuth, production rules, simultaneous edits, real-device gestures, complete keyboard and screen reader behavior, every remaining route in all themes and the production deployment remain unverified.

## Reproduce

From the repository root on a clean checkout, use PowerShell with local Node and Chrome installed.

```powershell
npm ci
npm ci --prefix qa
npm run lint
npm test
npm --prefix qa run check
$env:BUILD_PATH = Join-Path ([System.IO.Path]::GetTempPath()) ([System.IO.Path]::GetRandomFileName())
$env:CI = "true"
npm run build
```

### Phase 1 fixture and coverage at 63a75b5

- `src/utils/finance.test.js` covers allocation grouping, the adjustment tolerance, legacy liability balances, the zero floor on an interest-free example, duplicate dates and final-day range inclusion. These are regression examples. No interest-bearing amortization, FX, XIRR or tax implementation has been validated.
- `src/hooks/useTrackerCloudSync.test.js` mounts the real state and cloud hooks with mocked Firebase calls. It covers offline and denied reads, invalid collection shape, initialization and onboarding, read-only navigation, changed groups, out-of-order accounts, sign-out during initialization and failed-save retry. A mock cannot certify deployed access rules or real transaction behavior.
- `qa/visual-check.cjs` uses a separate esbuild bundle and a synthetic account. Only local in-memory fixture URLs resolve. External network requests and service workers are blocked. Font rendering may differ from a connected browser. This bundle is never published.
- Chrome checks 320, 360, 390, 412, 768, 1024, 1440 and 1920 px, with reduced motion. It checks primary target count, size and alignment, selected destination, icon mask presence and theme popover bounds. It selects Dark, AMOLED and Light and dismisses the popover with Escape. This exercises mode controls, without validating every generated contrast pair.
- At 390 × 844 and 1440 × 960 the run navigates the ten existing routes, saves viewport PNGs and collects axe findings on the dashboard. Reports are under ignored `artifacts/v2/current/`. The legacy run used `--baseline` before UI changes and saved 20 PNGs in `artifacts/v2/before/`. One unused invalid Insights import was removed for that bundle. Keyboard Enter was needed to access the clipped mobile Tools button in the baseline. The current run uses ordinary clicks. The baseline flag changes checks and destination only. It does not check out old source.
- During review, a solid-square SVG rendering defect passed geometry checks. Escaping embedded double quotes in SVG mask URLs corrected it. Inspect the actual glyphs and charts in addition to the automated report. The current checks do not perform pixel diffs.
- Reviewing all ten screens at both sizes exposed low-contrast Allocation and Import content and an empty Insights report for today's date in India. Semantic colors and calendar-day handling corrected these cases. The current synthetic report includes ₹25,000 income and ₹2,400 expenses. Verified that both images load for each of the 20 screen and size pairs.

Open the local [comparison page](../qa/compare.html) in a browser to inspect the two sets side by side. Select a screen and viewport. The PNGs remain in this checkout and are excluded from version control.

### Unverified at the Phase 1 baseline

Real Google sign-in, Firestore rules and restore, offline conflict resolution, production environment, full keyboard and screen reader checks, landscape, custom palette contrast, all dialog states, touch devices, long lists, broker file variants, external market contracts, deployment, service worker and integrations remain open. Test any future backend against an emulator or an isolated test project before a production rollout.

## Wealth, Money and Goals

24 December 2026. Tested application code through `fe784df` with the isolated harness in `a009150`. The full command above also runs `qa/finance.cjs`. Use `node qa/visual-check.cjs --finance` for a focused run with output under `artifacts/v2/finance`. Full runs write `report.json` and `finance.json` under `artifacts/v2/current`. Browser fixtures replace auth and cloud sync. Fund search and NAV requests are fulfilled in memory with synthetic responses. External network traffic stays blocked.

| Check | Evidence |
|---|---|
| Lint and unit tests | Clean lint. Seven suites and 127 tests passed with TZ=Asia/Kolkata. The finance, goals, cash record and statement suites also passed all 67 tests with TZ=America/Los_Angeles. |
| Build | CI production build in a fresh external directory. Main JS 367.72 kB and CSS 6.47 kB gzip. No fixture hostname, synthetic fund or gallery button text found in shipped JS and CSS. The existing Browserslist and fs.F_OK notices remain. |
| Wealth | Chrome added and edited savings, saved a loan with a balance different from the EMI projection, changed the name, and compared the result with the dashboard and a saved snapshot. Empty and populated history, including negative values, rendered. Checked keyboard stock selection, simulated NAV lookup and Save & add. |
| Money | Chrome rejected sub-paise amounts, edited notes, cancelled and confirmed deletion, preserved an imported day and account name, then moved an expense across a year boundary. The monthly table reconciled ₹123.45 less ₹105.99 to ₹17.46. |
| Goals | Linked a ₹12,500.75 asset to a ₹25,001.50 target. Both the Goals view and the dashboard showed 50%. Tests cover exact and legacy links, zero balances, missing assets and local month-end deadlines. |
| Layout and keyboard | Eight navigation widths, 390 and 1440 px workflow runs, 320 px AMOLED investment forms, dark charts, synthetic long names and amounts, 844 × 390 landscape entry and a 200% CSS zoom overflow check. Selected 11 of 12 assets across two pages. Cancel retained selection. Confirmation left one record. A first run flagged an unfocusable review list. The fix was verified with Tab and End. |
| Accessibility and images | The full run reported zero violations in 54 main and 33 finance axe scans. Inspected mobile and desktop screen captures. The 69 current PNGs stay local. All 80 pairs decoded at the selected width in the [comparison viewer](../qa/compare.html), including the previous local set in `phase3`. |

These tests use synthetic records, reduced motion and desktop Chrome. They do not verify live providers, deployed Firestore permissions, multi-device editing, actual browser zoom, assistive technology, real touch devices or financial model completeness. See [the audit](AUDIT.md#wealth-money-and-goals-follow-up) for calculation boundaries.

## Allocation, Import and concurrent writes

24 December 2026. Started from `bb411c8`. Only synthetic files and accounts were used. The previous local captures are available as Early phase 4 in [the comparison viewer](../qa/compare.html).

| Check | Evidence |
|---|---|
| Lint and tests | `npm run lint` passed. `npm test` passed 164 tests in nine suites. This includes every whole percentage from 0 through 100 in each target category, input limits, rounding, empty balances, late auth results, retry, invalid saved targets, a statement reload before undo and transaction conflicts. |
| Production build | `CI=true` with a fresh external `BUILD_PATH` compiled successfully. Main JS 364.33 kB and CSS 7.03 kB gzip. Largest deferred chunk 110.1 kB. Old Browserslist data and Node's fs.F_OK deprecation remain. |
| Allocation | In Chrome, keyboard changes, invalid values, draft navigation, retry, reload, discard, reset and conflict recovery passed. Checked empty, long and mixed-currency records. Tested holdings pagination and Escape restoring focus in light, dark and AMOLED. Fixed a focusable chart hidden from accessibility tools, a legend label mismatch and an invisible category marker. |
| Imports | `node qa/visual-check.cjs --imports` passed at 320, 390 and 1440 px. Tested statement cancellation, duplicate warnings, nickname changes, confirmation and undo after navigation. Generated XLSX holdings in memory, excluded a negative quantity, reviewed an ISIN update, checked duplicate append and imported a standard CSV. Assets showed one updated holding at ₹888.25. Unit tests also cover XLS, ambiguous matches and batch history. |
| Full Chrome run | `npm --prefix qa run check` passed at all eight navigation widths. Zero reported violations in 62 main and 50 finance axe scans. 73 current local PNGs. Inspected Allocation and Import at 390 and 1440 px and review sheets at narrow widths. The local viewer decoded all 104 comparison pairs. |

### Local Firestore verification

Run `npm --prefix qa run firestore` with the root and QA dependencies, Firebase CLI and a supported Java runtime. Tested with CLI 15.8 and Java 25. The [isolated emulator](https://firebase.google.com/docs/emulator-suite/connect_firestore) uses demo project `demo-wealthtracker` on loopback port 8189 with [candidate rules](../qa/firestore.rules). No live authentication or credentials are used. On this Windows host, the Java process persisted after the CLI reported shutdown. Verified the demo project, port and exact local rules path before closing only that test process.

- Verified owner access, refusal of anonymous and other-owner access, rejection of collection listing, target map validation, independent fields and a second authenticated client reloading targets.
- Two parallel asset changes from one baseline produced one success and one conflict. A stale expense list blocked both directions of a statement. The existing income and expense records remained intact.
- A 2,000-row synthetic expense batch with UUID-length IDs, import times and account labels was written with the repository and read back in full. The loaded profile serialized to 610,146 UTF-8 JSON bytes. Firestore accounts for storage differently. This sample does not establish a safe production row count. See [document limits and read costs](architecture/0001-backend.md#capacity-and-failure-behavior).

Chrome replaced cloud I/O with fixtures. The emulator ran separately against the repository and local rules. Deployed permissions, live OAuth, offline recovery, real files, cross-device behavior and assistive technology remain unverified.

## Portfolio valuation, loan schedules and linked goals

24 December 2026. Resumed at `2a958a5` with valuation changes in progress. Verified through `9311ec2`. Used synthetic accounts and records, the demo Firestore emulator and intercepted fund requests. The [calculation assumptions](AUDIT.md#valuation-and-repayment-assumptions) describe the estimates and currency boundaries.

| Check | Evidence |
|---|---|
| Lint and tests | Clean lint. All 225 tests in 12 suites passed with both `TZ=Asia/Kolkata` and `TZ=America/Los_Angeles`. The initial 195 tests missed a broker cost changing from ₹4 to ₹3.99 on edit, a stale quote source on import and digits lost on a fractional holding. Added failing regressions and confirmed the fixes. |
| Production build | `CI=true` in a fresh external `BUILD_PATH`. Main JS 370.07 kB and CSS 7.06 kB gzip. Main JS increased 5.74 kB since the preceding phase. Largest deferred chunk 110.1 kB. No synthetic hostname, sample holding, test fund or gallery button markers in shipped JS or CSS. Browserslist and Node fs.F_OK notices remain. |
| Portfolio | Chrome at 320 px AMOLED, 390 px light and 1440 px dark reconciled ₹10,824.32 at deposit maturity plus ₹1.01 in shares less ₹0.33 in debt to ₹10,825 in the dashboard and new snapshot. The original ₹503.17 snapshot survived. USD assets and debt stayed separate. Checked a manual deposit override, missing cost, stale prices, NAV dates, changed scheme, fractional purchases and invalid balances blocking snapshots. |
| Goals | A linked deposit reached 50%. The delete review disclosed the zero fallback. Verified the dashboard and Goals after removal and reconnected a different asset. Tests cover numeric and string ID collisions, exact matches with invalid amounts or different currencies and unaffected manual savings. |
| Loans | A synthetic ₹1,000 loan at 12% with ₹400 monthly payments starting one month after 31 January 2024 produced ₹18.26 interest and a ₹218.26 final payment. Verified the leap-day instalment, a non-amortizing EMI warning, pagination, Escape focus return and the saved ₹725.25 balance after an EMI change. Tests reconcile monthly principal, interest and balances. |
| Firestore | `npm --prefix qa run firestore` passed the previous isolation, concurrency and 2,000-row checks. A second client read a decimal string quantity, null cost and tagged snapshot. A concurrent goal edit blocked both the asset deletion and fallback change. A retry from the fresh baseline committed both, preserving the edited fallback and snapshot. |
| Browser and visual review | `npm --prefix qa run check` passed all eight navigation widths. Zero reported violations in 62 main and 68 finance axe scans. Reviewed mobile and desktop images, separated finance preview styles from the theme picker and widened the desktop payment table. 79 local current PNGs. `node qa/compare.cjs` decoded all 128 pairs from [the viewer](../qa/compare.html) and checked widths. The optional comparison script requires the historical capture folders in this checkout. |

The browser and emulator tests run separately. Actual payment history, live market data, production OAuth and Firestore rules, FX conversion, real devices and assistive technology remain unverified. No production rollout, data repair or migration took place.

## Import recovery and cash flow

24 December 2026. Verified the changes from `eecffb9` through `693aaf2` using synthetic data. See [import recovery](IMPORTS.md#saving-and-retrying), [capacity assumptions](architecture/0001-backend.md#current-data-contract) and [cash flow calculations](AUDIT.md#cash-flow-by-currency).

| Check | Evidence |
|---|---|
| Lint and tests | `npm run lint` passed. `npm test` passed all 248 tests in 13 suites under both `TZ=Asia/Kolkata` and `TZ=America/Los_Angeles`. Cases include the exact size boundary, Unicode, failed prior edits, account switches during import, ID collisions across currencies, missing amounts, unsafe totals and currency labels on bank files. |
| Production build | `CI=true` and `npm run build` with a fresh external `BUILD_PATH`. Gzip sizes were 372.55 kB for main JS, 7.1 kB for main CSS and 110.1 kB for the largest deferred chunk. The marker scan found no fixture host, test fund, example holding, synthetic cash entry, fixture flag or gallery button in shipped JS or CSS. Browserslist and Node fs.F_OK notices remain. |
| Firestore | `npm --prefix qa run firestore` passed on the isolated demo emulator. The mixed profile had 350 holdings, six loans, 12 goals, 120 snapshots, 200 income and 2,000 expense rows. The app estimated 862,267 bytes. Adding one income and 1,500 expenses raised the estimate to 1,313,106 bytes and triggered the capacity check. A second client read the entire unchanged profile. Adding one income and 25 expenses produced an estimate of 869,756 bytes. Repeating that save from the same baseline preserved the exact arrays without duplicates. These are application estimates for the sample. |
| Import review | `node qa/visual-check.cjs --imports` passed at 320, 390 and 1440 px. After rejecting 75 rows, the review kept every visible checkbox selected. Clearing and selecting 25 new rows on another page allowed save and undo. An interrupted save reused the same batch. A competing transaction became an unchecked duplicate while a manual exclusion stayed unchecked. A revised holding required a new confirmation at its refreshed value. |
| Money and Dashboard | Chrome verified a one-paise deficit from ₹0.10 plus ₹0.20 less ₹0.31. USD net was 80 all time and 79 for the dated month, with the undated bonus disclosed. The chart used USD labels and net worth stayed in INR. A missing EUR expense blocked net and savings. Correcting the expense to 1.01 and adding income of 1.02 produced +EUR 0.01 on both pages. |
| Browser and visual review | `npm --prefix qa run check` passed navigation at 320, 360, 390, 412, 768, 1024, 1440 and 1920 px. Zero reported violations across 64 main and 77 finance axe scans. Reviewed narrow and desktop captures for capacity, dashboard, cash flow, chart labels and missing values. 87 current PNGs. `node qa/compare.cjs` decoded 152 pairs in the [local viewer](../qa/compare.html), including earlier images preserved in this checkout. |

The browser tests use simulated cloud responses. The emulator checks use the repository and demo rules separately. Real statements, live OAuth, deployed rules, physical devices and screen readers remain unverified. No production deployment, data migration or rules change occurred.

## Ordinary save conflicts

24 December 2026. Verified `2584712` through `6ee6553` using synthetic records. See the [review rules](architecture/0001-backend.md#reviewing-concurrent-edits).

| Check | Evidence |
|---|---|
| Lint and unit tests | `npm run lint` passed. All 260 tests in 14 suites passed with `npm test` under both `TZ=Asia/Kolkata` and `TZ=America/Los_Angeles`. Covered independent changes, concurrent edits and deletions, repeated IDs, missing IDs, stale choices, failed retries, additional edits while paused, account switches and linked goal fallback. |
| Firestore | `npm --prefix qa run firestore` passed against the demo emulator. Two clients edited one expense while changing other records. A further cloud addition invalidated the first review. No income was written until the refreshed transaction committed. The other client then read the chosen amount, the independent edit, both new expenses and the new income. Owner isolation, mixed profile capacity and import checks also passed. |
| Browser sync | `node qa/visual-check.cjs --sync` isolates this scenario. The full run uses the real React sync hook and repository with simulated Firebase APIs. At 390 px light, 320 px AMOLED and 1440 px dark, a local ₹175.50 edit remained visible after a competing ₹180 edit. Escape returned focus. A subsequent ₹195 edit cleared the first choice. A connection error preserved the next choice. Accepting the cloud state required no write. Also checked editing and deleting separate INR expenses with the same ID and confirming an asset removal after a new goal link. |
| Browser and visual checks | `npm --prefix qa run check` passed eight navigation widths from 320 through 1920 px. No reported violations across 64 main, 77 finance and 12 sync axe scans. Inspected the paused save notice and comparison dialog at mobile and desktop widths. The run produced 93 local images. `node qa/compare.cjs` decoded all 174 pairs in the [viewer](../qa/compare.html). |
| Production build | `CI=true` and `npm run build` using a fresh external `BUILD_PATH` passed. Gzip sizes were 375.46 kB for main JS, 7.38 kB for main CSS and 110.1 kB for the largest deferred chunk. No checked QA markers in shipped CSS or JS. The existing Browserslist and Node fs.F_OK notices remain. |

These tests run the browser and emulator separately. Live account behavior, deployed rules, network loss on physical devices and screen reader interaction remain unverified. Unsaved changes are held only in the open session. No production data, rules or deployments changed.

## Holdings recovery and record identity

24 December 2026. Checked the changes from `dfc3dc2` through `69387e6` with synthetic data. See [the recovery boundary](architecture/0001-backend.md#holdings-recovery).

| Check | Evidence |
|---|---|
| Lint and unit tests | `npm run lint` passed. All 268 tests in 14 suites passed with `npm test` under both `TZ=Asia/Kolkata` and `TZ=America/Los_Angeles`. Cases include partial undo after reload, exact field restoration, later edits, invalid metadata, repeated updates, ambiguous IDs, storage overhead, sign-in, denied writes and stale selections. |
| Firestore | `npm --prefix qa run firestore` passed in the demo emulator. An update and an addition changed one synthetic profile’s estimated size from 742 to 1,927 bytes, including the new data and recovery copies. A second client linked a goal to the addition. The stale undo changed neither holding. A refreshed undo restored the original fractional position, detached only the new link and preserved unrelated expenses. Repeating the transaction left the document unchanged. A new goal also blocked deletion of one of two same-ID assets. |
| Import review | `node qa/visual-check.cjs --imports` passed at 320 px AMOLED, 390 px light and 1440 px dark. Inspected the restoration and fallback dialogs. Chrome restored a competing ₹812.75 valuation after a ₹888.25 update, cleared choices after a new link, showed the ₹1 fallback, retried the same removal after a simulated disconnect and verified the assets list. |
| Record identity | `node qa/visual-check.cjs --sync` passed in the same three layouts. The production hook and repository ran against simulated Firebase APIs. Edited one record and removed another with the same ID in each of Assets, Liabilities and Goals. Checked the saved arrays and confirmed that an ambiguous goal remained on its fallback balance. |
| Full browser run | `npm --prefix qa run check` passed all eight widths from 320 to 1920 px. No violations were reported across 68 main, 77 finance and 15 sync axe scans. The run produced 97 current PNGs. `node qa/compare.cjs` decoded all 196 local screenshot pairs in the [comparison viewer](../qa/compare.html). |
| Production build | `CI=true` and `npm run build` with a fresh external `BUILD_PATH` passed. Main JS was 377.1 kB gzip, main CSS was 7.38 kB and the largest deferred chunk was 110.1 kB. No checked QA markers appeared in the shipped scripts or styles. Existing Browserslist and Node fs.F_OK notices remain. |

The browser and emulator checks run separately. No live accounts, private files, deployed rules or real device accessibility services were tested. No production changes or data migration occurred.

## Browser navigation and drafts

24 December 2026. Checked `bfd043b` through `3f32ae7` using synthetic records. See [navigation and drafts](DESIGN_SYSTEM.md#navigation-and-drafts).

| Check | Evidence |
|---|---|
| Lint and unit tests | `npm run lint` passed. All 275 tests in 15 suites passed with `npm test` in both `TZ=Asia/Kolkata` and `TZ=America/Los_Angeles`. Checks include separate scroll positions for repeat visits, replacing a picker, navigating while a dialog closes, rejected history writes, blocked dismissal, stale keys and unmount cleanup. The allocation hook rejected a save with incomplete text and reset it on an account change. |
| Chrome navigation | `node qa/visual-check.cjs --navigation` exercised actual Back and Forward at 320 px AMOLED, 390 px light, 768 px light and 1440 px dark. Checked keyboard tab activation, focus, a 180 px scroll offset, theme preview dismissal, a dashboard shortcut and the asset form. Inspected the returned list and retained draft captures. History writes contained only the opaque key and kept the original URL. |
| Drafts and account changes | Declining the browser prompt kept a typed asset name. Confirming dismissal produced no save. Back during a delayed import kept the pending sheet open. Only one new holding appeared after acknowledgement and traversal. Returning to Allocation retained an invalid 101% entry with Save disabled. A corrected 60% draft survived navigation and cancelled sign-out. After sign-out, Back stayed at the entry gate. A second synthetic user started on the dashboard with no assets. |
| Firestore | `npm --prefix qa run firestore` passed against the demo emulator, including owner isolation, target validation, competing edits, imports, undo and goal links. The browser checked navigation with simulated Firebase APIs separately. |
| Full browser run | `npm --prefix qa run check` passed at 320, 360, 390, 412, 768, 1024, 1440 and 1920 px. No violations were reported across 68 main, 77 finance, 15 sync and 8 navigation axe scans. The run produced 101 current PNGs. `node qa/compare.cjs` decoded 218 local pairs in the [viewer](../qa/compare.html). |
| Production build | `CI=true` and `npm run build` passed with a fresh external `BUILD_PATH`. Main JS was 378.37 kB gzip, main CSS was 7.38 kB and the largest deferred chunk was 110.1 kB. No checked QA markers appeared in shipped scripts or styles. Existing Browserslist and Node fs.F_OK notices remain. |

Physical device gestures, screen readers, real OAuth and other browser engines remain unverified. The browser controls page-exit prompts. Reloading can still discard unsaved work. No live data, rules, migrations or deployments changed.

## Menus and record filters

24 December 2026. Checked changes from `f6c9899` through `a190669` with synthetic records. See [the controls](DESIGN_SYSTEM.md#menus-and-list-filters) and [filter scope](AUDIT.md#menus-and-record-filters).

| Check | Evidence |
|---|---|
| Lint and unit tests | `npm run lint` passed. All 278 tests in 16 suites passed with `npm test` in both `TZ=Asia/Kolkata` and `TZ=America/Los_Angeles`. Search checks covered duplicate terms, case, mixed fields, holding identity, excluded recovery copies and intersecting filters. |
| Controls | `node qa/visual-check.cjs --controls` used Chrome with simulated touch at 320 px AMOLED, 390 px light, 768 px light in a 480 px high viewport and 1440 px dark. Tested taps, arrows, Home, End, prefix search, Enter, Space, Escape, Back, Tab in both directions, outside clicks and a scrolled-away button. An initial Shift+Tab check exposed a focus stop on the scrollable menu itself. Removing that tab stop restored focus to the trigger. |
| Gallery and layout | Checked a disabled choice, a long label, a removable chip and the 320 px right-to-left gallery. Checked 48 px menu and chip targets, menu bounds and wrapping of a 90-character term. Reviewed mobile and desktop screenshots of the open menu and filtered results. Disabling popover support exercised the native select fallback. |
| Record safety | In Assets, filtering by imported holdings and price review plus two search terms left one of three rows with the portfolio summary unchanged. Changing filters or sort cleared row selection. Clear filters restored the list and retained the sort order. Checked dashboard holdings, undated income, missing expense amounts and a currency change. |
| Full browser run | `npm --prefix qa run check` passed all eight widths from 320 to 1920 px. No violations were reported across 68 main, 77 finance, 15 sync, 8 navigation and 20 control axe scans. The run produced 105 current PNGs. `node qa/compare.cjs` decoded 240 local screenshot pairs in the [viewer](../qa/compare.html). |
| Production build | `CI=true` and `npm run build` with a fresh external `BUILD_PATH` passed. Gzip sizes were 380.79 kB for main JS, 7.68 kB for CSS and 110.1 kB for the largest deferred chunk. No checked QA or gallery markers appeared in shipped scripts or styles. The existing Browserslist and Node fs.F_OK notices remain. |

Physical touch, screen readers, actual browser zoom and other browser engines remain unverified. The right-to-left check covers the gallery controls only. Profile reads, writes, backend validation and production deployments were unchanged.

## Selection, reporting and backups

24 December 2026. Changes from `13fd98e` through `3f49150`. Used synthetic records and the demo emulator. Retained the preceding images in `artifacts/v2/preselection`.

| Check | Evidence |
|---|---|
| Lint and unit tests | `npm run lint` passed. All 318 tests in 19 suites passed under both `TZ=Asia/Kolkata` and `TZ=America/Los_Angeles`. Tests include rounding at a half tenth, transfers crossing months, original statement identity, goal corrections and replay, lost sessions, unreadable backups and unsaved edits. |
| Chrome selection | `node qa/visual-check.cjs --selection` exercised simulated touch and keyboard. Checked selected and mixed states in the accessibility tree, forced colors, focus rings, page changes, disabled statement rows, consent reset, Escape and focus return. Tested 390 px light, 1440 px dark, 320 px AMOLED with 200% text and RTL, and a 640 × 320 viewport with 150% text. |
| Browser zoom | Two isolated Chrome profiles used 200% and 400% page zoom. Recorded inner dimensions were 647 × 430 and 323 × 215. Device pixel ratios were 2 and 4 with visual viewport scale 1. The 400% case used RTL. The checks verified that the focused indicator was visible and unobscured. |
| Other engines | `node qa/visual-check.cjs --selection --firefox --interactions-only` passed the four viewport cases. Firefox failed to initialize axe because its random-value API returned an operation error. The WebKit build could not start on this Windows host. Playwright reported missing library dependencies for Brotli, spng and libcurl. Chrome supplied the zoom and axe coverage. |
| Reporting and goals | Checked refunds and a transfer in Money, the resulting Insights rate, reclassification, a contribution, an excessive withdrawal and return to zero. Rechecked the visible excluded-record count after fixing it. The linked goal workflow remained available. |
| Emulator | `npm --prefix qa run firestore` passed with `demo-wealthtracker`. The new cases include a two-leg transfer, refund, duplicate contribution replay, competing device, preservation of unrelated groups and an exact [backup](BACKUP.md) round trip through a second synthetic document with SDK timestamps. Verified the original was unchanged. |
| Backup UI | Synthetic sync sessions checked a failed read, download consent, JSON download, wrong-account rejection, an exact match and a value change without a count change. Comparison produced no profile writes. |
| Combined run | `npm --prefix qa run check` passed all eight widths from 320 through 1920 px. The reports contain 68 main, 83 finance, 18 sync, 8 navigation, 20 menu and 18 selection axe scans, 215 total with no reported violations. Current captures include 132 PNGs. `node qa/compare.cjs` decoded 266 pairs in the [viewer](../qa/compare.html). |
| Production build | `CI=true npm run build` passed with a fresh external `BUILD_PATH`. Main JS was 384.97 kB gzipped, CSS 8 kB and the largest deferred chunk 110.1 kB. No fixture or gallery markers were found. The existing Browserslist age and Node fs.F_OK warnings remain. |

Still pending are a real Google sign-in against an isolated test project, physical touch and Back gestures, screen-reader output, full-route scaling and RTL checks, WebKit and live release checks. ADB reported no attached device. Accessibility tree inspection cannot establish how an assistive technology announces a change.

## Statement reconciliation

24 December 2026. Changes from `edbbf68` through `5f0ccab`. The [statement check](IMPORTS.md#check-statement-balances) uses temporary INR balances. No profile fields, validation rules or database calls changed in this step.

- Lint passed. All 345 tests in 20 suites passed in both Asia/Kolkata and America/Los_Angeles. Covered same-name accounts with different typed IDs, malformed dates, debit and credit direction, cross-month transfers, duplicate retries, an unmatched leg, currency and scale mismatches, refunds and negative opening balances.
- `node qa/reconcile.cjs` checked 25,000 deterministic cases with BigInt. All 18,842 safe results matched. The other 6,158 raised an error for unsafe arithmetic. The 50 synthetic accounts reconciled after 10,000 transfer pairs and 20,000 repeated postings. Removing a single side identified its transfer ID. This exercises the in-memory model only.
- `node qa/visual-check.cjs --imports` passed at 320 px AMOLED, 390 px light and 1440 px dark. Inspected all three captures. The review rejected an over-precise input, matched a negative closing balance, flagged skipped rows and showed a ₹2.55 difference after deselection. Changing the account cleared both local amounts.
- The production build passed with CI enabled and a fresh external output directory. Main JS was 385.57 kB gzipped, CSS 8.06 kB and the largest deferred chunk 110.1 kB. No QA markers appeared in the generated scripts. The previous Node and Browserslist warnings remain.
- `npm --prefix qa run check` passed all eight Chrome widths. The 217 axe scans reported no violations across 70 main, 83 finance, 18 sync, 8 navigation, 20 menu and 18 selection checks. The run produced 134 current PNGs. `node qa/compare.cjs` decoded 288 local screenshot pairs.

## Account mapping and transfer storage

24 December 2026. Changes in `c8c59b6` and `1e1507a`. Used synthetic data throughout the [account rehearsal](architecture/0001-backend.md#account-mapping-and-transfer-rehearsal).

- Lint passed. All 378 tests in 22 suites passed in Asia/Kolkata and America/Los_Angeles. Coverage includes actual parser output from a synthetic CSV, typed IDs, duplicate decisions, changed records, unresolved pairs, currency and date checks, signed balances and overflow.
- `node qa/reconcile.cjs` reproduced 18,842 exact results and 6,158 unsafe rejections in 25,000 comparisons. It reconciled 50 accounts across 10,000 pairs and 20,000 replayed postings and detected the omitted leg.
- `npm --prefix qa run firestore` passed the existing profile and backup checks plus the [new ledger tests](../qa/ledger.cjs) on `demo-wealthtracker` at `127.0.0.1:8189`. Guests and other users could not access owner records. Direct writes with one missing side, wrong totals, invalid dates, altered opening data or stale revisions failed without altering either account.
- Two clients submitted the same ₹500 transfer across January and February. One posted and one replayed. Two competing five-paise transfers with different IDs produced one posting and one conflict. The first run surfaced a permissions error for the losing writer. A read-only recheck now distinguishes the changed revision from a genuine denial.
- Reversing both successful transfers restored the original ₹1,000 and −₹10 balances at revision four. Reading all four stored events and reconstructing the postings confirmed both balances independently. The original event and the original tracker document were unchanged.
- The CI production build passed in a fresh external directory. No new ledger modules appeared among 933 source entries in four JavaScript source maps. Gzipped main JS stayed at 385.57 kB, CSS at 8.06 kB and the largest deferred chunk at 110.1 kB. Existing Node and Browserslist warnings remain. No UI changed, so browser checks were not repeated.

No live project, user data or deployed rules were involved. Reversing a transfer verifies event correction. Migration rollback still requires the [separate checks](architecture/0001-backend.md#migration-and-rollback-boundary).

## Durable source links and cash postings

24 December 2026. Changes in `eefd237` and `e3d0fb9`. Used synthetic records for the [cash migration rehearsal](architecture/0001-backend.md#durable-cash-source-links).

- Lint passed. All 387 tests in 23 suites passed under both Asia/Kolkata and America/Los_Angeles. The [new suite](../src/features/accounts/migration.test.js) checks reordered rows and map keys, typed IDs, incomplete reviews, changed timestamps, edits during recovery, interim overflow and account changes hidden by matching totals.
- `node qa/reconcile.cjs` recovered 2,000 simulated links across 50 accounts after reversing the arrays and link order. All 1,600 steps and totals for income, expenses, refunds and both transfer directions matched. This was an offline test. The 25,000 integer comparisons and 10,000 transfer pairs with 20,000 retries also passed.
- `npm --prefix qa run firestore` passed in `demo-wealthtracker` on loopback. The [mixed fixture](../qa/migration.cjs) started at ₹0 and −₹10. Income of ₹1,000.05, spending of ₹350.25, a ₹0.20 refund and a ₹500 transfer closed at ₹150 and ₹490. The five persisted source records reconciled independently to the same statement balances.
- After two steps the audit identified three missing links. Edits and deletion blocked the stale plan. Reordering rows allowed a fresh client to replay the committed steps and finish. Two transfer IDs competed for the same records. Only one succeeded. A fresh session recovered all five decisions including the winning transfer ID. Further retries left balances and revisions unchanged.
- The emulator rejected a second transfer with current revisions and reused source keys, reassignment to a fresh account, edits to the original profile in a posting batch, invalid row references, incorrect amounts and unauthorized reads or writes. The [transfer reversal test](../qa/ledger.cjs) also passed with linked sources.
- A CI build in a fresh external directory passed. Four JavaScript source maps contained 933 entries and none of the new ledger modules. Main JS stayed at 385.57 kB gzipped and CSS at 8.06 kB. The Node deprecation and old Browserslist data warnings remain. No UI changed and browser checks were not repeated.

The emulator tests cover individual transaction failures and resuming a partially completed run. Whole-profile migration rollback, deployed access rules and real account behavior remain unverified.

## Cash rollback and account review

24 December 2026. Changes from `844095f` through `8bf63de`. The [cash recovery tests](../qa/rollback.cjs) run on the demo emulator. The [account review](DESIGN_SYSTEM.md#account-review-preview) uses a separate, local sample.

- Lint passed. All 410 tests in 24 suites passed under both Asia/Kolkata and America/Los_Angeles. The [rollback tests](../src/features/accounts/rollback.test.js) cover signed offsets, overflow, stale revisions, missing transfer legs, repeated keys, unrelated runs and reverse ordering. `node qa/reconcile.cjs` also passed the arithmetic, replay and 2,000-row recovery checks.
- `npm --prefix qa run firestore` passed on `demo-wealthtracker`. In a partial run, two clients corrected the same income once. Closing the run blocked both a repository write and a direct attempt to post a missing step. Recovery restored the ₹15 and −₹3 opening balances without repeating the existing correction.
- In the completed run, recovery reversed the transfer first. An independent ₹3.33 transfer arrived before a new client resumed. Three cash corrections left ₹18.33 and −₹6.33 at revisions nine and three. Repeating rollback added zero entries. Source links remained unchanged. Malformed corrections, individual transfer leg corrections, edits to receipts, stale revisions and unauthorized access failed.
- Both fixtures matched the decoded pre-run backup field by field. The checks also compared six array counts and typed IDs, the linked goal, snapshot values, cash totals and net worth of ₹4,000 and USD 10 separately. The app's existing tracker remains authoritative. This verifies [cash compensation](architecture/0001-backend.md#cash-corrections-and-rollback) in a shadow profile. Full production cutover, restore and subsequent data reconciliation remain open.
- Read sample on a 2,000-row profile of 293,586 JSON bytes. Three ordinary steps made 12 client `transaction.get` calls including three full tracker reads. One replay used three calls including one tracker read. Three corrections used nine calls with zero tracker reads inside those transactions. The rollback marker read, queries for matching links, rule evaluation, and other setup reads are outside these counts. These measurements are not billing estimates.
- `npm --prefix qa run check` passed at eight Chrome widths from 320 to 1920 px. The 242 axe scans reported zero violations across 70 main, 83 finance, 18 sync, 8 navigation, 20 menu, 18 selection and 25 account checks. The run produced 139 current screenshots. `node qa/compare.cjs` decoded 288 local pairs.
- `node qa/visual-check.cjs --accounts` passed. The [account scenarios](../qa/accounts.cjs) cover unassigned, matched and mismatched balances, keyboard selection, reset and reload. Inspected all five Chrome captures including 150% text in a right-to-left layout. Sign placement was corrected after the first review. Firefox passed the same interactions at eight widths with `--accounts --firefox --interactions-only`. Its axe initialization still failed in `whatwgRNG`. Physical screen reader output remains unverified.
- `node qa/account-preview.cjs` built and opened the self-contained example offline in Chrome. Assignment, Reset and dark theme preview worked without external requests. The generated HTML is local and ignored by Git.
- A CI production build passed with a fresh external `BUILD_PATH`. Gzipped main JS stayed at 385.57 kB, CSS at 8.06 kB and the largest deferred chunk at 110.1 kB. Four source maps contained 933 entries. The preview, ledger and rollback modules were absent. The existing Node and Browserslist warnings remain.

## Account history and changed statements

24 December 2026. Changes from `e6b0604` through `41ff193` on the V2 branch. All records were synthetic.

- Lint and 442 tests in 26 suites passed in Asia/Kolkata and America/Los_Angeles. The [history suite](../src/features/accounts/history.test.js) covers missing events, backdated changes, conflicting copies, impossible revision orders, overflow and cross-month transfers. [Reader tests](../src/services/database/ledger.test.js) cover a changed revision with unchanged balance, a failed page and a non-demo project.
- `node qa/reconcile.cjs` rebuilt 50 balances from 2,000 source links and 400 associated transfers. Repeating every link produced the same report. The separate integer arithmetic, transfer replay and cash recovery checks passed.
- `npm --prefix qa run firestore` passed on the loopback demo emulator. The [201-account test](../qa/ledger.cjs) matched all balances with pages of 100 and 67, including a transfer from the first to the final page. [Rollback tests](../qa/rollback.cjs) produced identical histories with page sizes of 1, 2 and 100. The later transfer survived recovery. Unauthenticated, other-owner, unbounded and over-limit queries failed.
- The full Chrome run passed at eight widths. The 259 axe scans covered 70 main, 83 finance, 18 sync, 8 navigation, 20 menu, 18 selection and 42 account states. The focused Chrome run repeated the account scans after layout and fixture changes. The [comparison viewer](../qa/compare.html) decoded 290 pairs with the refreshed captures.
- Inspected phone, tablet and desktop results, including enlarged RTL text. Updated alignment of the account selector and assignment fields and isolated the date range and posting days. The [browser checks](../qa/accounts.cjs) cover changed rows, matching and mismatched assignments, history visibility, keyboard selection and reset.
- Firefox on this host failed a standalone Web Crypto digest. The sample uses fixed fictional IDs and the production migration identity code is unchanged. Firefox passed account interactions at all eight widths with `--accounts --firefox --interactions-only`. Firefox axe scans and physical screen reader output remain unverified.
- `node qa/account-preview.cjs` generated `artifacts/v2/accounts/AccountReview.html` and verified both histories, refund correction, reset and theme change offline. The external CI build passed. Gzipped main JS was 385.57 kB and CSS was 8.06 kB. Four source maps had 933 entries and excluded the preview, history, migration and ledger modules. The existing Node deprecation and Browserslist data warnings remain.

## Reviewed cash batches

24 December 2026. Changes `50aa41e` and `24e4237` extend the [emulator-only review](architecture/0001-backend.md#reviewed-cash-batches).

- Lint passed. All 445 tests in 26 suites passed in Asia/Kolkata and America/Los_Angeles. The external CI build passed. Four JavaScript source maps with 933 entries excluded the preview, history, migration and ledger modules. No UI changed in these two commits.
- [Approval tests](../qa/migration.cjs) denied calls before approval, owner self-approval, a reviewer for another owner, attempts to replace or extend a sealed manifest, a changed version, an unapproved run or sequence and reassignment to an account with the same opening balance. A different transfer ID failed before the approved transfer posted. The mock reviewer could not read the owner's account.
- [Batch tests](../qa/rollback.cjs) started with a missing second account. Both postings stayed uncommitted. Another client then completed step two before step one. Changing a later unposted source blocked both the old plan and a freshly calculated plan without new approval. Reordering the original inputs allowed a fresh client to continue.
- Of 103 steps, the middle 100 moved money in 50 independent two-account transactions. Those made 350 client transaction reads, including 50 full tracker reads. Two clients competed for the final transfer. One transfer posted. Replaying the finished run posted nothing. History showed ₹46 and ₹68. Closing blocked further forward calls and reversing the transfer restored ₹66 and ₹48. The original tracker matched the reordered input.
- A separate 2,000-row profile used 293,586 JSON bytes. Its approved manifest used 957,276 JSON bytes over 40 pages plus the header. The largest page used 23,991 bytes. We posted **six** steps in this fixture. Three individual calls read the tracker three times in 15 transaction reads. A repeated step used four reads including the tracker. The next three steps resumed in 12 reads with two tracker reads. Six compensating entries took 18 reads without reading the tracker inside those transactions. These counts exclude queries, rule evaluation, provisioning and setup. JSON sizes exclude Firestore encoding and indexing.
- Three fresh Node 24.14.0 processes ran `node --expose-gc qa/reconcile.cjs`. The 2,000 mixed links across 50 accounts formed 1,600 steps and 32 manifest pages. After garbage collection the retained heap increased by 2,664,824 to 2,671,384 bytes with the plan and manifest live. This is an approximate process measurement. Browser memory, peak allocation, SDK overhead and billed reads remain unmeasured.

## Forward checkpoints and full rollback

24 December 2026. Changes `00755cd` and `dabe27a` use the local demo project. No user data or live configuration was involved.

- Lint, 467 tests in 26 suites in both Asia/Kolkata and America/Los_Angeles, and the external CI build passed. Four source maps contained 933 entries, excluding the account preview and demo ledger modules. Main JS was 385.57 kB and CSS 8.06 kB gzipped. The Node deprecation and old Browserslist data warnings remain. No UI changed.
- `npm --prefix qa run firestore` passed. The owner could not skip a pending step, change the review ID, advance without a receipt, reuse an earlier receipt or post a source without advancing progress. Other users could not read progress. A missing account blocked the entire group. An intervening cash correction blocked stale forward work and still allowed rollback. Two devices raced to post the last transfer once.
- [Reader tests](../src/services/database/ledger.test.js) covered absent and inconsistent receipts, a missing transfer, bad counts, stale work and repeated checkpoint movement. The completed transfer fixture queried one pending page, checked both legs and read the event. The emulator used seven transaction reads including one full tracker read for a finished run ending in a transfer. The initial checkpoint fetch and pending page query are separate. A [full comparison](../src/features/accounts/migration.test.js) also rejects missing matching debit and credit amounts.
- `npm --prefix qa run firestore:volume` passed. The [large fixture](../qa/volume.cjs) decoded a 127,499-byte backup and posted all 2,000 rows in 1,999 steps. The two statement legs formed one transfer. The first 1,998 steps ran in five batches. Another call finished the pair. A fresh client repeated the completed request without writing. All source links matched. Account balances reached ₹370.25 and ₹392.25 at revision 1,000 each.
- Closing blocked further posting. The test interrupted rollback after five steps. A fresh client recognized those five, offset the other 1,994 and reconstructed 4,000 postings. The final balances were ₹15 and −₹3 at revision 2,000 each. All source links survived, the original tracker matched the decoded backup field for field and net worth remained ₹4,000. The measured interval from the first batch through final verification was 164 seconds, including 85 seconds of forward work. This measures one local run.
- For 100 independent postings in the smaller fixture, client transaction reads increased from 350 to 402. The added reads checked progress and loaded pending pages. Full tracker reads remained 50. The benefit is avoiding a growing scan of prior links at each forward restart. Each successful group also writes two progress documents. These counts exclude rule reads, queries, initial approval and billing. Reverse recovery still loads all links in the run.
- `node --expose-gc qa/reconcile.cjs` also passed the separate 2,000-row offline replay across 50 accounts, the integer arithmetic checks and the 10,000 transfer pairs.

## PWA and local integrations

- The external production build compiled successfully after adding the scoped manifest and static shell worker.
- `npm --prefix integrations test` passed two MCP and local-model suites. It verified an immutable monthly scope, strict report fields, argument rejection, rate limiting, local-only model selection and cloud/redirect refusal.
- `node qa/pwa.cjs <external-build-path>` passed in Chrome. It verified manifest install metadata, the `/WealthTracker/` worker scope, static-shell caching, private request bypass, offline reload status and accepted worker replacement.
- These checks do not test a real browser install prompt, a managed AI endpoint, live OAuth or a deployed service worker. No private report or production credentials were used.

## Clean checkout and recovery verification

24 December 2026. A clean Git archive of `05b0d7d` reproduced a module resolution failure in the restore tests. The payment implementation existed only in the development workspace. `6e87160` tracks the missing module and its tests. The merged development tree at `25b1091` exactly matched the locally tested Git tree after resolving the ignore file conflict.

- In a separate temporary directory, installed the locked root, QA and integration packages. No local environment files were copied. Lint and 495 tests passed in two time zones on the repaired tree. The full Chrome suite checked eight widths from 320 through 1920, with 42 account review, 18 selection, 20 control, eight navigation, 20 sync and 83 finance scans. Inspected narrow account and backup screenshots. Report downloads required consent and matched the displayed month and totals.
- With `a716a44`, lint and all 502 tests in 30 suites passed in Asia/Kolkata and America/Los_Angeles. The finance browser suite passed again, including a principal payment, manual reconciliation, prepayment comparison and settlement without a balance change. The production build passed with a 390.69 kB gzipped main bundle and 7.92 kB CSS. Chrome verified offline reload, private request bypass and replacement of a 58-file shell cache. Both integration tests and the independent arithmetic checks passed.
- The demo Firestore suite passed owner isolation, stale book rejection, retry, backup recovery and exact reversal, including changed metadata protection. The reverse cursor passed sparse, split-transfer, two-client and intervening-activity checks. A completed retry used three direct reads, zero transaction reads and zero writes. A new ordinary compensation adds one cursor write. The 2,000-row volume rehearsal completed in 170 seconds, with 4,000 postings verified and an unchanged original profile. These are emulator observations. They exclude billing and server rule reads.
- Root npm audit reported zero critical, 19 high, 12 moderate and nine low findings. The direct package still flagged is react-scripts. QA and integration audits reported zero. The critical threshold alone does not close the remaining security review. See [SheetJS installation](https://docs.sheetjs.com/docs/getting-started/installation/nodejs/) for the vendor tarball used by the locked import parser.

## Release and rollback

1. Use the [phase checklist](PROGRESS.md). Keep development commits on the rebuild branch. Review rules and data migration evidence before enabling writes to a new schema. Verify real project settings privately. Example fallback values only show that a string exists.
2. Run the checks above, review all changed screens, and confirm the intended Pages origin is an authorized Firebase domain. Use the configured project subpath `/WealthTracker/` for assets and routes. Validate the hosting constraints in the [backend decision](architecture/0001-backend.md).
3. When the feature and release gates are met, open a PR into main. Wait for required checks and repository permission. Use the existing Pages workflow after merge. Verify workflow revision and published assets at [the configured URL](https://katboykarthi.github.io/WealthTracker/). Check Google sign-in, sign-out, reload, routing, owned synthetic test records and rollback readiness. Record the deployed SHA and verification timestamp. Verify backend health, market providers, PWA updates and migrations when those features exist.
4. For a faulty frontend release, stop publication and revert the release through a reviewed commit on main. Rebuild from the last verified source with the same environment and workflow. Check the published revision and repeat smoke tests. Do not restore old generated files over local changes. If a data migration has happened, isolate writes, reconcile new entries and follow the [migration rollback boundary](architecture/0001-backend.md#migration-and-rollback-boundary) separately.

Firebase changes in this phase cover application code, tests and isolated emulator fixtures. No production data or rules were modified and no database rollback is needed.


## Monthly investments (e23786e)

Lint passed. Jest passed 662 tests in 43 suites including month ends, actual payment dates, corrections, NAV history and restore validation. The external-directory production build completed with a chunk size warning. The demo Firestore emulator suite exited successfully. No production migration or release.

## Monthly instalment display

The core finance suite passed 136 scans. Checked the corrected 320px SIP screenshot. The selector shows date and status with the full recorded payment below. All 17 monthly plan tests passed, including edits after two missed instalments.

## Parallel integration 35aabfb

Chrome completed with zero report errors across eight widths from 320 to 1920. The run covered 42 account, 18 selection, 20 control, 8 navigation, 38 sync and 136 finance scans. Confirmed the 320px deposit screenshot shows the complete recorded amount. History checks wait for the scroll event before keyboard navigation. Dialog measurements wait for the opening animation. The 180px restoration and viewport bounds assertions remain in place.

Lint and 725 tests in 56 suites passed. The production build passed with the existing chunk size warning. The build and browser run used the same app code as 35aabfb. The last merge added tests and documentation only. Independent forced-colors review remains open.
