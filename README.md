# WealthTracker

WealthTracker is a React personal finance tracker with Google sign-in and Firestore sync. The V2 rebuild is underway on `rebuild/wealthtracker-v2`. Follow [progress](docs/PROGRESS.md) for the current milestone and [the master plan](docs/MASTER_PLAN.md) for the complete scope.

| Section | What works today |
|---|---|
| Overview | Dashboard, holdings, cash flow and manual snapshots |
| Wealth | Fractional positions, deposit estimates, liability balances, EMI schedules and net worth history |
| Money | Income, expenses, transfer exclusions, refunds and monthly insights by currency |
| Plan | Goal contributions, withdrawals, asset links and saved allocation targets |
| Tools | Statement and holdings imports, profile backup and local file comparison |

Net worth and new snapshots use INR. Assets, Liabilities and Allocation show other currencies separately without exchange-rate conversion. Review the price date and cost coverage before interpreting gains. Fixed deposits can use a recorded balance or a quarterly estimate. Loan schedules estimate principal and interest. Net worth uses the saved outstanding balance. See the [calculation assumptions](docs/AUDIT.md#valuation-and-repayment-assumptions).

Dashboard and Money share a [cash flow currency](docs/AUDIT.md#cash-flow-by-currency). Choose All time in Money to compare the same period. A missing amount leaves affected totals unavailable until corrected. When adding income or expenses, check the currency shown in the amount field.

In **Money**, use **Include in reports as** when adding or editing a record. Mark both sides of an own-account transfer individually to exclude them from totals. A credit marked **Expense refund** reduces spending in the month received. The source records stay in their original lists. These choices do not change bank balances.

In **Plan → Goals**, choose **Update savings** on a manual or savings goal to record a contribution or withdrawal. Check the resulting balance before saving. A direct edit to the balance is a correction outside the contribution history. Asset-linked goals follow their holding.

In **Tools → Prepare backup**, review the privacy warning before downloading the [profile JSON](docs/BACKUP.md). It contains personal and financial information in plain text. **Compare JSON** checks a file locally against the prepared cloud snapshot. Restore is available only in the isolated emulator test.

[Import review](docs/IMPORTS.md) supports HDFC statements, Angel One holdings and standard formats. If a batch is too large, reduce the selection in the open review. A cloud conflict refreshes matches for another review. Check ISIN, account nickname, quantity and value before confirming.

In a bank statement review, open [**Check statement balances**](docs/IMPORTS.md#check-statement-balances). Enter the opening and closing balances in INR to compare them with the selected credits and debits. The balances are temporary. Skipping rows changes the result.

In **Tools → Import history**, use **Undo** for a statement batch or [**Review undo**](docs/IMPORTS.md#undo-a-holdings-import) for holdings. You can undo the latest import on each unchanged holding with recovery data. Check the effect on linked goals before selecting them. Recovery copies use profile storage.

Use **Back** and **Forward** to revisit pages and tabs in the signed-in workspace. Back first closes an open dialog. If you edited a form or opened an import review, Back asks before discarding it. Forward keeps closed dialogs closed. Navigation history resets on reload or sign-out. See [navigation and drafts](docs/DESIGN_SYSTEM.md#navigation-and-drafts).

The production shell can offer installation and replace the static worker after an update. Offline mode preserves the installed shell only; it does not claim live financial sync or offline writes. Private network requests are not added to the shell cache.

In Account planning, **Review report export** creates a local JSON file only after explicit consent. The export contains monthly minor-unit totals, month and currency, not records or account balances. The isolated MCP package can expose one exported report with a `monthly:read` scope. It does not access the profile or accept prompts for alternate files. The optional local-model adapter requires a fixed loopback endpoint and rejects cloud, remote and redirected models.

### Find records

Type in **Search** to narrow a list. Press **Enter** to keep a term while you add another. Each record must match all terms and selected filters. For example, on Assets, select **Price review** and **Imported** to find imported holdings with stale or undated prices. Filters appear when relevant records exist. Summary balances still cover the original portfolio or reporting period.

Choose **Sort by** to change the order. Remove a search term with its × button, or choose **Clear filters** to reset the search, chips and asset type while keeping the sort order. Changing a search, filter or sort clears any row selection.

Press **Space** on **Select page** to select the visible rows. A dash indicates partial selection. The delete count includes rows selected on other pages. Check the entire confirmation list before deleting.

## Run locally

Use a supported Node runtime and the root lockfile. The current verification used Node 24 and npm 11.

1. Run `npm ci`. Use a dedicated development Firebase project for authenticated work.
2. Enable Google sign-in, configure a Firestore database and restrict records by authenticated owner. Verify access rules with synthetic users before storing data.
3. Copy `.env.example` to `.env.local` and supply that project's six Firebase web settings. Keep privileged credentials out of client code.
4. Run `npm start` and open [localhost](http://localhost:3000). With missing configuration the login screen shows a setup message.

## Data and appearance

The current document is `wealthtrackerUsers/{uid}`. Sign-in loads the document online. When a read fails, retry or sign out. If a save fails, keep the page open and retry. Unsaved changes are held in memory and can be lost on reload or sign-out.

When another device changes the same records, choose **Review changes**. Expand **Compare all fields** to compare the last synced record with both versions. Choose **This device** or **Cloud** for each conflict, including deletions. Check the independent changes included in the result, then choose **Apply changes**. If records changed again, review the updated comparison. **Later** keeps your edits on the open page with saving paused. See [how conflicts are resolved](docs/architecture/0001-backend.md#reviewing-concurrent-edits).

The palette button opens Appearance from the sign-in screen or workspace. Preview System, Light, Dark or AMOLED with a preset, hex value, color picker or local image. Apply saves the choice on this device. Reset and Apply restore defaults. The [design system](docs/DESIGN_SYSTEM.md) documents controls, motion, typography and licenses.

## Development and verification

- Open the development server with `#design-system` in the URL and reload to view the component gallery. The [local screenshot viewer](qa/compare.html) compares the original, Phase 1 and current captures, theme pairs and entry states.
- Open `#account-review` on the development server and reload for the [sample account review](docs/DESIGN_SYSTEM.md#account-review-preview). To try the same example offline, install the QA dependencies and run `node qa/account-preview.cjs` with Chrome installed. Open `artifacts/v2/accounts/AccountReview.html`. The sample uses fictional records. The assignment resets on reload.

- Run `npm run lint` and `npm test`. For the isolated Chrome fixture run `npm ci --prefix qa` and `npm --prefix qa run check`. It does not sign into Firebase.
- Set `BUILD_PATH` to an empty external folder before `npm run build` to keep historical tracked artifacts intact. See [verification and rollback](docs/VERIFICATION.md).
- Read [contributor guidance](AGENTS.md), the [Essentials design map](docs/ESSENTIALS.md) and the [workflow comparison](docs/WORKFLOWS.md). Future capabilities are listed separately from working screens.

## Firebase and deployment

This is an illustrative owner-only rule for the existing path. It does not cover membership, schema validation or future subcollections. The repository does not contain the currently deployed rules.

```text
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /wealthtrackerUsers/{userId} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
    }
}
}
```

The [Pages workflow](.github/workflows/deploy-pages.yml) builds the static frontend on main or manual dispatch. Configure these GitHub Actions settings for the intended project.

- `REACT_APP_FIREBASE_API_KEY`
- `REACT_APP_FIREBASE_AUTH_DOMAIN`
- `REACT_APP_FIREBASE_PROJECT_ID`
- `REACT_APP_FIREBASE_STORAGE_BUCKET`
- `REACT_APP_FIREBASE_MESSAGING_SENDER_ID`
- `REACT_APP_FIREBASE_APP_ID`

The workflow uses example fallbacks when settings are absent. Check the actual target before release. The configured site is [WealthTracker on GitHub Pages](https://katboykarthi.github.io/WealthTracker/). V2 has not been published there.

## License

Private Project - Karthick Wealth-tracker
