# Import review and recovery

## File processing

CSV, TSV, XLS and XLSX uploads are parsed locally in a separate worker when the browser supports workers. Each file gets its own worker. It stops after returning rows, on failure or after 60 seconds. A worker failure leaves the review unsaved. Browsers without workers use the same parser on the page. Mapping, duplicate checks and the final review still run on the page. PDF statements use the separate PDF reader.

## Password-protected imports

Plain CSV and TSV files contain text and open without a password. If your bank supplied a ZIP, select the original ZIP under **Tools → Import → Income & Expenses**. Include exactly one CSV or TSV. Both the archive and its extracted file must be at most 10 MB. The importer checks for ZIP, PDF and binary Excel headers even on downloads named .csv or .tsv.

When **Unlock file** appears, enter only the password supplied for that file. Never enter a banking login, PIN or one-time code. The app passes the password to the local reader for that attempt. It does not put it in the tracker, import history or backup. A rejected password clears the field for another attempt. **Cancel** leaves the records unchanged. Successful opening takes you to review or mapping before saving.

Protected text PDFs and the workbook protection supported by the bundled Excel reader can also prompt. Some Excel encryption and ZIP formats are unsupported. If the reader reports unsupported protection, open the file in its original application and export a readable copy locally. For an unrecognized bank header, choose **Map bank statement** and match the columns.

## Find imported income and expenses

After saving a statement, use **View income** for credits or **View expenses** for debits. Each button opens the corresponding INR page in Money. The buttons appear only for the kinds of entries you saved.

Income and Expenses open on **All time**, using the same records and totals as the dashboard for the selected currency. Choose **Reporting period** to narrow both the list and the totals. If a date filter hides records, **Show all time** restores them. To find statement rows among manual entries, use **Imported** in the list. The list filter leaves the period totals unchanged.

For an earlier import, check **INR** and **All time** before uploading again. Transfers are excluded from totals, and credits marked as refunds reduce expenses.

## Bank account setup

Go to **Money → Accounts → Add bank account**. Choose Savings or Current, enter the bank name, select a currency and record the opening balance and its date. A nickname and exactly four trailing digits are optional. Use a distinct nickname for each account at the same bank. Without one, the bank name and optional masked ending become the display name.

The app stores this as a normal tracker account with a stable ID. The bank name and masked ending share the existing 80-character group label, for example **Bank · Sample Bank · •••• 0012**. The group is for display only. Never use it as proof of identity, or enter a full account number, password, OTP or PIN. No bank login or direct bank sync is involved.

Use **Edit account** to change the nickname, bank details or account type. The original balance, currency and opening date stay fixed. Use **Adjustment** to record a correction and **Reconcile** to compare a statement balance on a specific date. A mismatch does not post an adjustment. Account balances remain separate from net worth.

## Post a statement to a saved account

1. In **Money → Accounts**, select an active INR savings or current account and choose **Import statement**. The general bank mapper opens with that specific account preselected. Use **Clear destination** to remove the choice. Alternatively, start in **Tools → Import → Income & Expenses**. Upload a [text PDF](#text-pdf-bank-statements), a [mapped spreadsheet](#map-bank-and-angel-one-reports) or a CSV, TSV, XLS or XLSX file with [standard headings](#statement-data-contract).
2. In review, **Income and expenses only** keeps the nickname workflow and leaves account balances alone. If you have an active INR savings or current account, use **Post to account** to choose it explicitly. Check the displayed name and masked ending. Nothing is linked by bank name alone.
3. Check the projected account balance and the selected rows. The preview starts from the saved balance. Rows before opening or after today are excluded. Opening-day movements and possible duplicates start unchecked. Include opening-day rows only if the initial balance excludes them. Exclude transfers already recorded. The separate statement balance check compares file totals.
4. Confirm the count to save income, expenses and account postings in one transaction. An exact retry is safe. Reuploading a file is a new review. Manually selecting possible duplicates can still import them twice. If a concurrent save changes the review, recheck matches and the destination.
5. **Import history → Undo** removes the remaining entries in the batch and reverses their active postings today. The original postings remain in account history. Reopen an archived destination first. If an individual source entry was already deleted, review its posting separately in Accounts.

## Link an earlier statement

For statements previously imported under a nickname, open **Tools → Import history → Manage links** on the original statement. For one entry, choose **Accounts > Link record**. Check the transaction name, bank reference when available, amount and date. The preview shows the change and resulting account balance. Only **Confirm and save** posts the entry.

1. Choose an active INR savings or current account. Check the account name and masked ending. The nickname alone never chooses the destination.
2. Under **Link unposted records**, select individual rows or choose **Select eligible on page** for up to 25 displayed rows. The page action skips opening-day entries and possible duplicates. Inspect those individually. Records with ambiguous IDs, transfers, incompatible currency, dates outside the account period or an existing posting are unavailable.
3. Compare the current balance with **After selection**. Confirm **Link** and the selected count. Each selected record posts on its recorded date. Existing income and expense records stay unchanged. Changing the destination or posting action clears the selection. If another device changes these records, review the refreshed data before saving again.

To remove only the account postings, open **Manage links** again, select the account, choose **Reverse account links**, and confirm the rows. The tracker adds reversals dated today and retains the original postings in account history. If a linked record has changed, review its original posting in Accounts.

**Undo** on the statement itself removes the remaining imported income and expense records, including later edits, and reverses active postings. Use **Reverse account links** when you want to keep those records.

## Text PDF bank statements

Choose an INR statement with selectable text. The app loads its bundled [PDF.js](https://mozilla.github.io/pdf.js/) reader when you choose a PDF under **Income & Expenses**. PDF processing stays on this device and bypasses AI and spreadsheet mapping. The same PDF reader is used with every bank source.

- Use up to 10 MiB, 50 pages and 2,000 transaction rows. Every page needs the same single-line column headings. Put the date first, followed by a description and either separate debit and credit columns or one signed amount. A direction column such as Dr/Cr can accompany Amount. References and running balances are optional. Short headings such as **Txn Dt**, **Txn ID** and **Closing Bal.** are recognized.
- Use day-first or ISO dates and one horizontal line per transaction. Check the dates against the statement, especially when both day and month are below 13. The reader assumes INR if the currency is missing. Check the currency before continuing.
- If the file has a running balance column, the reader compares adjacent balances with movements across pages in ascending or descending order. This cannot verify the first movement without an opening balance. Use **Check statement balances** to compare opening and closing figures.
- Every PDF entry starts unchecked. Compare each row with the indicated source page and select the entries to save. Changing the account clears the PDF selection. The file and page numbers remain local. Selected records follow the normal statement save, duplicate review and undo workflow.

For scanned, rotated or complex layouts, use CSV or Excel. Missing headings, wrapped transactions, unrecognized columns or inconsistent balances can stop the entire PDF review. See [password-protected imports](#password-protected-imports) for locked statements.

## Map bank and Angel One reports

In **Tools → Import**, choose **Income & Expenses → Map bank statement** or **Assets → Angel One reports**. Use a single INR account per file. Supported files are CSV, TSV, XLS and XLSX up to 10 MiB. The mapper reads the first worksheet, looks for up to 100 columns within the first 25 rows and accepts up to 2,000 nonblank lines after the header. Keep the same number of columns on each line. Remove separate footers or unrelated tables from a working copy.

For text exports use UTF-8 with a comma, semicolon or tab separator. The CSV reader checks for a separator declaration such as `sep=;` or estimates the separator from the first 25 rows. Commas win ties. A .tsv file always uses tabs. Check that the preview separates the headings correctly before saving.

1. Check the proposed report type and header row. Choose another row or type if needed. Numbered column names distinguish repeated headings. Correct any ambiguous suggestions.
2. Check the date order. Day first is the default. ISO dates and Excel dates are supported. For statements and cash ledgers, select separate debit and credit columns, signed amounts with negative debits, or amounts with a direction column. Clear unused amount fields. A missing currency column assumes INR.
3. Select **Review rows**. Review the amounts and account nickname. Reuse a consistent nickname across reports for the same account. Cancel to discard the review. Reopen the file to start a new mapping.

| Report | What to check |
| --- | --- |
| Bank statement | Map date, description and cash movements. Check the selected entries against opening and closing balances. Choose the destination in [statement review](#post-a-statement-to-a-saved-account). |
| Holdings snapshot | Map current value and either name or symbol. Include ISIN, trading symbol, quantity, average cost, exchange and market price when available. This path uses **Update matches**. |
| Trade book | Use equity executions only. Map a unique trade ID, trade date, symbol, side (B/S or Buy/Sell), quantity, price and total fees. Map **Exchange** and **Execution time** when available. A combined date and time can go in **Date**. Store long IDs as text. Use a single consolidated fee or confirm the [itemized charges](#itemized-trade-charges). For a report that omits charges, you must explicitly confirm zero fees. This can understate costs. |
| Broker cash ledger | Inspect signed movements, estimated labels and totals. Map the running balance to check the file, or enter opening and closing balances manually. Repeated lines count toward these totals. Closing the preview discards it. Settlements, deposits, withdrawals and fees never post automatically. |

The mapped trade review blocks matching imported snapshots in the same account. The holdings review also checks existing broker trades by nickname and available identifiers. Different nicknames, missing symbols and variant spellings can hide overlap. Compare the resulting positions before confirming. Use the existing **Import history** actions to undo saved batches.

### Itemized trade charges

In **Assets → Angel One reports → Trade book**, a mapped **Total fees** column takes precedence. Check that it includes all charges for the execution. If there is no total, the mapper lists the recognized charge columns. Check the list against the report before choosing **Add these per-trade fees in INR**. Review the resulting fee beside each execution.

Recognized columns include brokerage, exchange charges, STT, stamp duty, SEBI fees, GST or its components, DP charges, IPFT and other charges. Each cell must contain a nonnegative INR amount with at most two decimal places. Use an explicit zero when appropriate. Blank or malformed components make that execution unavailable. If two columns describe the same charge, GST overlaps its components, or the report includes unfamiliar taxes or charges, provide one verified total per trade. Never spread a daily or contract-level charge across individual executions without checking the allocation.

## Optional on-device suggestions

Local heading matching runs first. For additional help, inspect the provider and sample under **Optional AI suggestions**, check the consent box and choose **Request suggestions**. The browser receives only the report type, supported field IDs, column numbers and approved heading words. No data rows, filename or raw heading text go to the model. The app uses the [browser Prompt API](https://developer.chrome.com/docs/ai/prompt-api) only when an on-device model is already available. It starts no model download or external inference request.

The response can suggest a numbered column for an unmapped field. Known mappings and manual edits stay in place. Reject or change any suggestion before continuing. A missing model, invalid answer or declined consent leaves manual mapping available. AI cannot select an account, generate values or post entries. Date format, sign convention and categories remain manual or rule-based.

## Original holding prices

For new Angel One and standard INR stock or mutual fund imports, **Wealth → Assets → Original report** shows the reported position value, unit price and date alongside the current unit price. Use **Report date** in the holdings mapper for a per-row valuation date. Dates in a report title are ignored. Check the selected date order. An invalid or future date makes that row unavailable.

A missing unit price stays marked as missing even if the app can calculate a working price from value and quantity. A missing date stays unknown. Refreshing a quote leaves the original report intact. An older observation cannot replace a newer dated import. Updating the holding with another report replaces the original figures and keeps the usual single undo step. Earlier imports without this information are unchanged.

## Remaining account import work

Verify additional bank and broker layouts. Scanned statements and automatic broker cash posting remain outside this flow.


## Current upload workflow

In **Accounts > Account history**, choose **History month** to see opening and closing balances, credits, debits and net movement. The saved opening balance is excluded from credits and debits. Credits minus debits gives the net movement. A reversal counts as a separate posting on its own date. Each side of a transfer uses its own posting date. Search filters the entries without changing the monthly totals. **All months** clears the month filter.

Choose **Review statement export**, select **JSON** (default) or **CSV for spreadsheets**, confirm the private details and select **Download statement**. Both files include the account nickname and all balance-changing transactions, even when search hides them. The opening balance appears once. Running balances follow posting dates, with entries on the same day kept in ledger order. CSV uses decimal amounts, separate debit and credit columns and a running balance. Formula-like account names and descriptions get a leading apostrophe. JSON includes monthly totals and uses integer minor units. For example, with `scale` 2, `amountMinor` 2002 means 20.02. Store the file privately. It can include names, bank references and notes.

You can search by transaction name, bank reference or posted amount (for example, `-2.15`). Names and references come from the matching income or expense. Reversed postings keep their reversal label. If the source is missing, ambiguous or no longer matches the posting, use the original record ID.

In Income or Expenses, select the reporting period and currency, then search by bank reference. Press Enter to keep the reference and add a date such as `2026-04-02` to narrow the results. The list and deletion review show the saved reference when available.

Start in Tools or use the bank account shortcut. The app reads a single file locally and shows a selection before changing records. The filename, file contents and client code column are not added to the profile. Selected record fields, including descriptions, references and account nicknames, sync through the existing tracker. Use a nickname without an account number. Reuse it for the same account. An account nickname is a user-supplied label and cannot establish account ownership.

## Saving and retrying

Confirming an import checks the latest cloud profile. Wait for the saved count before leaving. If you see a sync alert for an earlier edit, resolve it first. The review and pending file exist only in the open page. Cancelling or reloading closes the review.

- **Size warning.** The app estimates the whole profile after the proposed import, including records from other screens. An oversized selection stays checked and nothing is written. Uncheck individual rows, or use **Clear selection**, navigate to a page and choose **Select new on page**. This adds up to 25 valid unmatched rows. Check the count and totals before confirming. A smaller selection can still exceed the remaining space.
- **Interrupted save.** Retry the unchanged selection to reuse its IDs and timestamp. If the cloud already holds the same result, the retry leaves it in place. After leaving the page, check history before uploading again.
- **Another device changed records.** The conflicting save stops. The app refreshes the affected lists and checks the file against them. Excluded rows stay excluded. Review matches and duplicates again, including any you explicitly approved before the conflict. No retry runs automatically.

## Bank statements

Select Income & Expenses → HDFC Bank. For Standard import, provide Date, Narration and Amount in INR with negative expenses. Standard mode uses the same date and amount conventions. Choose a CSV, TSV, XLS or XLSX file up to 10 MiB. The file is parsed locally. Give each account a distinct nickname and reuse it across uploads. A full account number is unnecessary. Check dates, signed values, transfers and duplicate warnings. Invalid rows are excluded and possible duplicates start unchecked. Confirm the selected count or cancel without changing the ledger.

**Undo in Import history** removes the remaining entries with the matching statement batch ID after confirmation. This includes later edits. The list is rebuilt from income and expense records and survives navigation. Saved batches reappear after sign-in. Older batches without an import timestamp show “Date unavailable”. Manual entries and other batches remain. An earlier import that already overwrote a row cannot be reconstructed. A local action may still be waiting for cloud sync. Resolve any sync alert before leaving.

### Possible duplicates

For the same account, date and signed amount, review checks exact bank references first. If one export omits the reference and the normalized descriptions match, the row starts unchecked. Two different nonblank references stay separate. Each saved transaction can account for only one matching occurrence. Check the original statement before selecting a flagged row. The app never merges these rows automatically.

### Review statement transfers

Open **Money → Insights → Explore activity** after importing both statements. Choose **Inspect** on a row labelled **Possible transfer**. Check the two account nicknames, descriptions, bank references, date and amount. Only confirm if both entries represent the same movement between your accounts. Choose **Mark both as transfers** to exclude the credit from income and the debit from spending together.

Both entries must have the same INR amount, different batches and distinct account nicknames. On the same day, one or both references can be missing. Two nonblank references must agree. A credit posted one to three calendar days after the debit requires the same nonblank reference on both entries. References are compared ignoring case and extra whitespace. The review skips loan matches, categorized records, refunds, classified investment income and previously excluded transfers.

Both sides must be unlinked or both must have valid postings to different accounts. For posted entries, check the current account names as well as the original statement nicknames. Marking the transfer changes reporting only. The original postings and balances stay in place. Update installed clients and keep a [compatible recovery build](BACKUP.md#choosing-a-recovery-build) before using this option.

If several entries qualify, choose **Matching statement entry** and check both dates before confirming. Identical options are disabled. Changing the selection clears confirmation. The review includes matches outside the current filters. Each side keeps its original posting date, so a transfer across a month boundary changes two monthly reports.

Both entries retain their own IDs and import history. No account posting or permanent link is created. To reverse the classification, edit both entries individually. Undoing one import leaves the other side excluded. Review it separately if needed.

### Automatic running balances

For CSV, TSV, XLS and XLSX bank statements and mapped broker ledgers, use a balance column that records the balance **after each transaction**. Common headings include Balance, Running Balance, Closing Balance and Ledger Balance. Use **Map bank statement** to correct the choice. Where multiple columns match, choose one in the mapper. An undated row with **Opening Balance** or **Closing Balance** in the description and an amount in the balance column supplies an endpoint.

The app compares each movement with the change between consecutive balances in integer paise. It preserves file order and accepts oldest-first or newest-first data. The earliest movement needs an opening balance to verify. Inconsistent dates, ambiguous same-day ordering or missing values leave the check incomplete. With no running balance column, use the manual check below.

A mismatch identifies the first inconsistent row or closing balance, with expected and reported values. A mismatch or incomplete check leaves bank entries unchecked. Check the source before selecting rows. No adjustment is posted automatically. The file check covers the original rows even if you exclude entries during review. Opening and closing fields are prefilled when available for the separate selection check. File balances stay in the review and do not replace any saved account balance.

### Check statement balances

Open **Check statement balances** in a bank review. Enter the statement opening and closing balances in INR. Use a minus sign for an overdraft, up to two decimals and no grouping separators. Zero is a valid balance. These optional inputs stay in the open review. Changing the account nickname resets them.

The calculated closing balance is the opening balance plus selected credits minus selected debits across all review pages. A positive difference means the statement closed higher than this calculation. For example, an opening balance of ₹100, credits of ₹20 and debits of ₹30 give ₹90. If the statement ends at ₹95, the difference is ₹5 higher.

Check excluded rows even when the totals match. Possible duplicates may already be in the tracker. Two omitted entries could also cancel out. A difference is a prompt to review the selection. It does not prevent importing a deliberate subset. The check creates no adjustment, transfer, account or stored balance. Transfers and refunds still affect statement balances even when they receive a different [reporting treatment](AUDIT.md#reporting-choices-and-goal-balances) later.

### Statement data contract

- `services/hdfcImportService.js` reads the first worksheet or quoted CSV or TSV text, searches the first 25 rows for a known header (including combined date and time headings such as **Date & Time**, **Withdrawal (Dr.)**/**Withdrawals**, **Deposit (Cr.)**/**Deposits**, direction indicators and **UTR No.**) and prefers the transaction date over the value date. Debits are negative and credits positive. With a single Amount column, a direction marker takes precedence when compatible. If the file includes a direction column, a blank or missing direction makes that row unavailable. Only a signed-amount file with no direction column treats an unsigned value as a credit. Conflicting sides and malformed amounts are excluded. Review entries manually when the source uses a different convention.
- `features/imports/statement.js` validates Gregorian dates, takes day first by default (or month first when selected in the mapper) for slash and hyphen dates, maps two-digit years into 2000–2099, and supports English month names, ISO days, combined date and time values (24-hour, 12-hour AM/PM, ISO `Z` on ISO dates and numeric offsets) and modern Excel serials with either epoch. Missing, malformed and impossible dates or times stay invalid. Calendar dates are stored as YYYY-MM-DD in the stated day with a matching YYYY-MM reporting month. No fallback to today's date or device timezone conversion is used.
- INR values are parsed into signed integer paise for comparison and preview totals, including `Dr.` and `Cr.` suffixes (with or without a trailing period), parenthesized direction markers and leading `Dr.`/`Cr.` prefixes. The reader checks recognized currency columns and parenthesized units on the amount headings. Conflicting markers, explicit non-INR values and amounts with more than two decimal places are excluded. Unlabelled amounts are assumed to be INR. Verify the source currency before import. The write boundary converts to positive rupees in the existing income or expense array. Existing amounts, IDs, auth identities and older records are left in place.
- For an explicit destination, active account links scope matches by stable ID even after renaming. Unlinked imports use normalized nickname. Both compare date, signed paise and reference, falling back to narration. Occurrences are matched against existing rows individually. Repeated references with the same key inside a file are flagged. Legacy rows with no statement metadata use date, signed amount and narration. Matching is advisory. Changes to references, nicknames, dates or amounts and historical timezone errors can defeat a match. Identical legitimate transactions can also be flagged. Review is required.
- Each confirmed record has a unique batch and row ID, plus optional metadata under `statement` containing account nickname, reference, occurrence, batchId and importedAt. The import transaction saves both directions together before they appear in the tracker. Linked undo uses an atomic write. Unlinked undo uses the ordinary sync queue. Editing a record in the same reporting month retains its date and metadata.
- The file reader loads the spreadsheet dependency on demand. CSV imports do not require that chunk. Excel formatting, leading zeros and precision can vary by export. A source file size guard does not bound decompressed data or guarantee a Firestore document will fit. Quota, conflict and concurrent-edit limitations in [ADR 0001](architecture/0001-backend.md) still apply.

## Stock trades

Choose **Tools → Import → Assets → Stock trades**. Download the CSV template or use the same columns on the first sheet of an XLS or XLSX workbook. Use one broker account per file, up to 2,000 executions and 10 MiB. The first nonempty row must have one heading for each field. Example with synthetic data

```csv
Trade ID,Date,Stock,Currency,Side,Shares,Price,Fees
B1,2024-01-02,Oak,USD,Buy,2.5,10,0.50
S1,2024-01-03,Oak,USD,Sell,1,15,0.25
B2,2024-01-10,Pine,INR,Buy,3,100,1
```

The direct reader also recognizes execution and exchange trade exports. For example, these two synthetic files use different column names.

```csv
Exec ID,Exec Date,Ticker,Trade Currency,Side,Fill Qty,Fill Price,Total Fees,Asset Class,Settle Date
0009,2024-03-01,OAK,USD,B,2.5,10,0.50,STK,2024-03-05
```

```csv
Exchange Trade No.,Trade_Date,TradingSymbol,Currency Code,B/S,Trade Qty,Trade Rate,Total Charges,Segment
091,2024-03-01,TEST,INR,S,1,99,1,NSE-CM
```

Use **B** for buy or **S** for sell. Keep just one column per field. Order IDs cannot replace execution IDs. A supplied asset class or segment must describe an equity trade. Use report mapping to review itemized charges when your export has no total.

- Use a unique, case-sensitive execution ID for each fill within the account. Preserve leading zeroes and long IDs as text. Keep one consistent name or symbol for each stock. Use ISO dates or Excel dates. Enter positive quantities and per-share prices without grouping commas. Fees are the total for the execution in the same currency, with up to two decimal places. Enter 0 for no fees.
- Reuse the same broker nickname. A different nickname represents another account. Existing holdings start unchecked. Use the same name or symbol and currency as in Assets. Review new holdings carefully because a different spelling can create another position.
- An exact, unique manual match by date, side, quantity, price and fees links the broker reference without posting again. Repeated IDs in a file, already imported IDs, conflicts, ambiguous matches and invalid rows cannot be selected. Review unresolved differences against your broker export before saving.
- For automatic pricing, use **Symbol** or **Trading symbol** with **Exchange**. Check the quote listing in the holdings preview. A stock name alone, mixed exchanges or a numeric BSE code cannot identify a new quote listing. Use **Wealth → Assets → Update prices** to confirm a listing for an older import or a position with missing details. Existing confirmed mappings take priority.
- The app sorts new trades for each holding by the printed trade date and execution time, including fractional Excel dates. With a separate **Trade date**, map **Order Execution Time**, **Trade Timestamp**, **Execution Timestamp** or **Fill Timestamp** to **Execution time**. The printed days must agree. A timestamp containing both day and time can supply **Date** on its own. Use ISO dates or Excel cells for direct trade files and the selected date convention for mapped reports.
- Check that the execution clock describes the fill. Order placement time can differ and is ignored by automatic mapping. Conflicting clocks require correction. Use consistent times for the same stock and day, with either all offsets specified or all times local. Ties and entirely untimed days retain file order. The saved trade history keeps the resulting order and source IDs. The clock itself is used only during import.
- New executions follow previously recorded trades. An existing holding without trade history is one opening lot. Only select trades that occurred after that balance. Check the projected shares, remaining cost and total realized gain or loss before confirming. The first buy sets a new holding’s price. Existing market prices stay unchanged.
- For a partial-day import, include the already imported rows for that holding and broker in the next report. Exact matches stay unavailable for duplicate import, but their times help check the new fills. If a saved sale executed at noon, an 11:00 purchase from that day cannot be appended after it. Review the earlier batch and its dependencies before attempting a corrected import.
- When a clock is missing or tied, the row stays unchecked. Verify that the new fill followed all saved activity before selecting it. Local clocks and clocks with explicit offsets must be made consistent before comparison. A unique manual match can establish a saved execution time even when you leave the reference link unchecked.
- **Settlement date** is optional. Add a Settlement Date column to the trade template using ISO dates or Excel dates. For mapped trade books, use the same date convention as the trade date. A supplied date can be in the future for preview but cannot precede execution.
- **Cash account** defaults to keeping cash unchanged. Choose an active account for each currency you want to post. The preview shows the balance change for new trades only. A purchase debits its price times quantity plus fees. A sale credits proceeds less fees. The account must be open on each posting date. Leave cash unchanged if the balance already includes those trades.
- **Cash posting date** defaults to **Trade date**. When a new trade for a chosen account settles later, you can select **Settlement date** for the batch. Each selected new cash posting then needs a settlement date through today. For example, a 31 March sale settling on 1 April credits April while the gain stays in March. Future cash is never scheduled. Changing the account resets the date choice.
- Update all devices before using settlement posting. [Older versions](BACKUP.md#choosing-a-recovery-build) reject holdings with a saved later settlement date. Only new trades posted on a different date store the extra date. Matching a manual trade only adds a reference. Review the dates in trade history. Undo uses the original cash posting date.
- The selected trades and cash entries save together. In **Money → Accounts**, **Reverse entry** reverses the cash movement only.
- In **Import history**, choose **Review undo** for a stock import. Review the remaining shares and cash changes. Undo removes the imported fills, clears broker references from matched manual trades and reverses active cash postings for the removed fills. A new holding is removed only if it has no later trades, price edits, notes or linked goals. Later trades that depend on the import block undo. Reopen archived cash accounts before reversing their entries.
- In **Assets → Trades**, choose **Correct trade** for a manual entry. Keep the date in sequence and review the recalculated totals. For a broker entry, undo the import first and reimport the corrected file. Older imports without an original valuation use the saved market price to value the restored opening quantity.

## Corporate action files

Open **Tools → Import → Assets → Corporate actions**. Download the template or supply the same columns in the first worksheet. Use at most 2,000 rows. The following synthetic example assumes an existing position of five shares.

```csv
Stock,Currency,Effective Date,Action,Count,Per,Market Price,Net Cash
NYSE:OAK,USD,2024-02-29,Reverse split,1,3,20,21
NYSE:OAK,USD,2024-03-01,Bonus,1,2,20,10
```

Use a unique holding name, symbol or listing and its currency. Supply an ISO date or an Excel date and the current market price after all actions. Repeat that price for the same stock. For a split, **Count** is the replacement share count. For a bonus, it is the number of additional shares. **Per** is the original share count for the ratio. Leave **Net Cash** empty to retain fractions or enter net [cash in lieu](#cash-in-lieu-of-fractions).

The importer matches existing holdings, sorts actions by effective date and uses file order for ties. It applies every selected holding's actions together. Review the opening shares and resulting value, particularly when a holdings report may already include the action. Missing or ambiguous matches, repeated actions of the same kind on the same date, future dates and actions before saved trades cannot be applied. No holding starts selected. Optional cash postings use the action date and the selected account for that currency.

Use **Review undo of latest actions** before leaving Import to restore the previous holdings and reverse active cash postings. Later edits to a holding block undo. After leaving the page, use **Correct action** in Trades. The app does not poll a broker feed.

## Splits and bonus shares

Use **Assets → Trades → Trade type** on an existing holding. Apply actions in date order, after earlier purchases and before importing later trades. For a split, enter the replacement share count and the original count. For a bonus, enter the extra shares and the number held to earn them. Enter a current price per share after the action. Review shares, cost and value before saving. Use **Correct action** in history to fix the date or ratio.

A 2 for 1 split converts 4 shares into 8. A 1 for 2 reverse split converts 4 into 2. A 1 for 2 bonus adds 2 to the original 4. Splits scale each remaining lot and keep its unsold cost. This tracker adds bonus shares as a separate zero-cost FIFO lot for personal reporting. Each type can occur once per date per holding. Retained lot quantities must be exact within 18 decimal places.

### Cash in lieu of fractions

Leave **Net cash in lieu** blank to keep fractional shares. If the broker paid for the entire fractional entitlement, enter the positive net amount received in the holding currency. For a 1 for 3 split on five shares, this settles two thirds of a share and leaves one. The tracker allocates FIFO cost to the split fraction. A bonus settlement applies only to the newly awarded fraction at zero cost. Review the fraction, remaining cost and realized gain or loss against the broker statement.

The amount enters performance once on the action date. Choose a cash account to post the net amount as sale proceeds on that date. Leave the account blank if cash is already recorded. Correcting a linked action reverses its posting before applying the new choice. Partial payouts, separate payment dates and individual lot rounding are unsupported.

## Holdings

When a stock has trade history, **Update matches** blocks changes to that holding. Use **Assets → Trades** to record purchases and sales, or **Edit** for a market price. Appending the same stock creates a separate holding and can double count it. A holdings report alone cannot recover purchase dates, fees or past sales.

Choose Assets → Angel One for a holdings report, or Standard import for a sheet with Name and Value in INR. Accepts CSV, TSV, XLS and XLSX up to 10 MiB, with up to 2,000 holding rows. Only the first worksheet is read. The header must be within the first 25 rows. Supported value headings include Current Value, Market Value, Present Value and Value. Optional columns include Type, ISIN, Symbol, Exchange, Quantity, Avg Price and LTP. A missing type defaults to stocks for Angel One and Other for standard files. Unrecognized types, invalid quantities, unsupported currencies and nonpositive values are marked for review and excluded.

For a [protected CSV in a ZIP](#password-protected-imports), enter the file password and wait for **Review holdings**. If Angel One headings are unfamiliar, **Map report** opens with the same file. Check the report type and header row. For a holdings snapshot, match the security name or symbol and the current value of the entire position. Avoid mapping invested cost or the price of one unit as current value. Choose **Review rows** and confirm the values before saving. If the reader cannot proceed, **Cannot import file** explains the problem.

- **Update matches** offers a single match by ISIN within type, currency and portfolio nickname. A unique normalized name can match when at least one record has no ISIN. A legacy holding without a nickname can appear as a candidate. All matches start unchecked. Inspect each proposed update. Ambiguous matches and repeated identities cannot update a record.
- **Append** keeps separate holdings, including individually selected repeated rows. Possible duplicates start unchecked. File lines are scoped by a fresh batch ID. Existing IDs and notes are preserved on updates. New rows do not copy a client code into notes. This does not remove notes written by older versions.
- The parser checks rupee values as integer paise. Stock and fund imports accept up to 12 decimal places for quantities and prices. The application stores a decimal string when conversion to a number would lose digits. It calculates cost in decimal and rounds once to paise. A partial update can combine an imported quantity with an existing average or vice versa. Check the result against the broker’s report, especially after trades. Spreadsheet precision already lost in the file cannot be recovered.
- The report value takes precedence over a rounded quote. When absent, the unit price can be derived from value and quantity. An update clears previous quote dates and source labels. File upload time is separate from observation time. Imported deposits use the recorded balance until the user chooses an estimate.
- Import history counts holdings by the most recent batch attached to each remaining record. Replaced holdings no longer count toward an earlier batch.

### Undo a holdings import

1. In **Tools → Import history**, find the portfolio and time, then choose **Review undo**. **No undo** means the remaining holdings have no supported recovery copies.
2. Check the removal and restoration counts across all pages. An addition will be removed. An update will restore the previous record, including its ID, notes, quantity, price details and valuation settings. Uncheck any changes you want to keep. Holdings with later edits, missing or repeated IDs or unverifiable recovery data are unavailable.
3. Select each linked holding individually. A restored holding keeps its links. Removing a holding switches its goals to the fallback balances shown in the review. The goals and their saved link IDs remain. Edit a goal to reconnect it.
4. Confirm the selected count and wait for the saved result. A connection failure lets you retry. If holdings or goals changed on another device, check the refreshed lists and select again. The app saves both groups together.

New imports keep [one recovery step per holding](architecture/0001-backend.md#holdings-recovery). A second update replaces the first recovery step. Undoing that update can bring back the earlier batch label, without a further undo for that row. The copies count toward the profile size limit and can include existing notes. Deleting a holding deletes its recovery data. History cannot reconstruct earlier versions of a manually deleted holding or serve as a full backup.

## Remaining limits

The fixed and mapped formats were tested with synthetic files. Verify each real broker export before confirming entries. Exclude transfers at import time or [review eligible pairs](#review-statement-transfers) after saving. Mark an incoming refund on its credit record. The [mixed profile checks](VERIFICATION.md#import-recovery-and-cash-flow) cover an estimate. File size and row count alone cannot predict whether a save will succeed. [Profile backups](BACKUP.md) are independent of import undo.
