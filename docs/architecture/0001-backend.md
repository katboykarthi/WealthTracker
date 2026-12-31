# ADR 0001 · Preserve Firebase identities and move toward a profile ledger

Accepted for the V2 foundation on 23 December 2026. The current app still uses its original document shape. No migration, billing change or server deployment is part of this decision.

## Decision

Keep Google sign-in through Firebase Authentication and retain Firestore as the primary store. Keep React and the existing static build for the first phases. Use domain modules under `src/features`, shared primitives under `src/design-system`, and a repository boundary under `src/services/database` when replacing the current hook. Move one feature at a time. Keep the name WealthTracker through discovery so local preference keys, the Pages path and authentication remain stable.

Start with local computation and foreground work. For scheduled jobs, private provider keys, the HTTP API and MCP, prototype a separate server adapter against a non-production project. Evaluate a lightweight Worker first for small requests. Heavy imports and provider workloads need separate sizing. Privileged server calls must check membership themselves. No browser bundle or Pages repository may hold an admin credential.

## Options considered

| Option | Identity and authorization | Consistency, queries and realtime | Operations, jobs and recovery | Decision |
|---|---|---|---|---|
| Firebase Auth + Firestore | Existing UID and Google flow. Ownership and membership enforced by [rules](https://firebase.google.com/docs/firestore/security/rules-conditions). | [Atomic transactions](https://firebase.google.com/docs/firestore/manage-data/transactions) can retry on concurrent edits. Indexed document queries, listeners and client rollups. No relational joins. | Managed service, SDK and rules coupling. Online transactions. Export and restore need explicit design. A scheduler is separate. | Selected. Lowest identity and migration risk. Normalize the current document before scaling. |
| Firebase Functions | Same auth ecosystem. Authorize every callable request. | Server-side transactions and jobs near Firestore. Query limits remain. | Managed deployment. Functions require the [Blaze billing plan](https://firebase.google.com/pricing). Budget alerts do not cap cost. | Defer pending explicit billing approval. |
| Supabase hosted PostgreSQL | Auth integration or identity mapping and row policies. Test all profile grants again. | SQL constraints, transaction isolation, joins, exact numerics, views and realtime services. | [Free projects](https://supabase.com/pricing) have 500 MB database space, 50,000 monthly active users and two active projects. After a week of inactivity projects can pause. Plan independent backups and scheduler checks. | Attractive for complex reporting. Requires identity, row mapping, migration and restore validation. Reconsider if indexed reports or ledger enforcement fail. |
| Independently hosted PostgreSQL | Build an API, verify Firebase identities and apply [row security](https://www.postgresql.org/docs/current/ddl-rowsecurity.html). | Strong [transaction](https://www.postgresql.org/docs/current/tutorial-transactions.html) support, constraints and portable SQL. Add delivery for live updates. | Control backups, maintenance, updates, replication, cron and uptime. Infrastructure cost depends on host. No free production host assumed. | Most operational work. Keep the ledger export portable. |
| Cloudflare Workers with Firestore | Verify identity, validate scope, restrict secrets and isolate jobs. | Compute layer. Delegate durable transactions, indexes and listeners to the database. | [Free limits](https://developers.cloudflare.com/workers/platform/limits/) include 100,000 requests/day and 10 ms CPU per HTTP or cron invocation. No database backup from the runtime. | Candidate for bounded work only. Benchmark verification, CPU and retries before selection. |

## Current data contract

`wealthtrackerUsers/{uid}` is the application document. The uid comes from Firebase Auth. `profile` holds optional display name and email, with server timestamps for creation and update. `phase` is onboarding or app. Legacy `activeNav` and `darkMode` may exist. Current navigation is local and color preferences are device-local.

| Array | Observed fields and conventions |
|---|---|
| assets | id, typeId, name, value, currency, notes and type-specific purchase, quantity or valuation fields. Reviewed imports may carry ISIN and holdingImport metadata. Optional priceSource, priceAsOf, priceUpdatedAt and deposit valuationMode. Quantities, prices and rates can be numbers or decimal strings. Unknown costs and gains can be null |
| liabilities | id, name, value and optional principal, emi, interest, startDate and endDate. endDateEstimated identifies a calculated end date. Monthly schedules are derived in memory |
| incomes, expenses | id, name, amount in major units, currency (INR for untagged legacy rows), month, optional date and type-specific metadata. New [HDFC entries](../IMPORTS.md) use a date-only string, batch-scoped string ID and optional statement metadata |
| goals | id, target, trackBy, linkedAssetId, current or manualCurrent and form fields. linkedAssetDeleted keeps a removed link inactive until the user reconnects it |
| snapshots | id, ISO timestamp, localized date label and numeric value. New rows also include currency, excluded, estimatedCount and reviewCount |

Initial read and creation use one Firestore transaction. Missing legacy arrays are treated as empty in memory. Malformed array containers stop hydration. Read errors keep the workspace locked with retry and sign-out. Account changes invalidate pending results. Each [transaction](https://firebase.google.com/docs/firestore/manage-data/transactions) reads the latest profile before writing, including on retries. Budget for the additional reads. The repository compares changed groups against the last acknowledged values and checks affected asset links. Equal replays are skipped. A stale group blocks the entire change, including both sides of an import. The browser warns on unsaved exit where supported. A new session needs connectivity.

[Imports](../IMPORTS.md#saving-and-retrying) wait for queued edits to finish. The modal keeps the proposed batch separate until the server acknowledges the write. A transaction conflict returns the current values of all groups touched by the batch for a fresh review. Unrelated arrays retain their local state. Statement undo and ordinary edits use the queue and review below.

Each import transaction estimates the document after applying just its patch to the latest raw profile. This includes unknown fields, path segments, map overhead, UTF-8 strings and the new timestamp. The app follows [Firestore storage sizing](https://firebase.google.com/docs/firestore/storage-size) and blocks estimates over the [1 MiB document limit](https://firebase.google.com/docs/firestore/quotas). The service still decides whether the write is acceptable. The estimate omits index sizes and individual field limits. It reserves no space for later edits. The [emulator measurements](../VERIFICATION.md) are specific to a synthetic profile.

The optional `allocationTargets` map stores ten whole percentages totaling 100 for the owner. It uses an explicit save transaction independent of the array queue. Missing targets use in-memory defaults. Invalid stored targets disable editing. A conflict offers to load the values observed in that transaction. The same profile may have changed again by the next save.

Production rules live at [firestore.rules](../../firestore.rules) (audited `4/5` and deployed to `karthick-wealth-tracker/(default)` as ruleset `a03af970-d97f-404f-98f2-e0d69c8338aa`): owner-only `get`/`create`/`update` on `wealthtrackerUsers/{userId}`, `list` and `delete` denied, schema/type/size bounds on all tracker groups, required-field removal protection, server-enforced `updatedAt`, verified email binding on `profile.email`, and explicit catch-all deny. The project also enables `firebaseappcheck.googleapis.com`, `firebasevertexai.googleapis.com`, and `generativelanguage.googleapis.com` for the opt-in read-only AI assistant. [Candidate rules](../../qa/firestore.rules) remain strictly for the [local emulator](https://firebase.google.com/docs/firestore/security/test-rules-emulator) (including rehearsal `/profiles/{uid}/**` paths). Large imports remain constrained by the [Firestore document limit](https://firebase.google.com/docs/firestore/quotas). See the [verification guide](../VERIFICATION.md).

### Holdings recovery

New holdings imports include a versioned `holdingImport.undo` map on each accepted holding. Version 1 contains `expected`, the imported record before adding recovery metadata, and `previous`, the original record for updates or null for additions. The writer drops the older undo map when copying the previous holding. Existing IDs, unknown fields, previous import labels and quote details survive restoration. The profile holds at most one recovery step per imported record. No existing profile needs a backfill.

The copies sync with the owner’s assets. They can retain the original values and notes after an edit even when undo is unavailable. The full copies trade storage for exact comparison across reloads. The size estimate includes them. The profile, document and field limits still apply. [Demo measurements](../VERIFICATION.md) give one example of the overhead.

The app compares the current record to `expected` without the undo map. A match requires the same fields, types and array order. A removal must carry an ID from the same batch. A restoration requires the same typed ID and asset type and a compatible currency. Missing or repeated IDs block both operations. This checks consistency within the owner’s profile. It cannot prove the provenance of records written by another client.

Holding undo uses the import transaction. The client submits the selected records against the reviewed assets and goals. Even when there are no affected goals, the transaction checks the current goals before changing assets. Conflicts refresh both groups and clear choices. An identical retry can finish without a second write. See [the review steps](../IMPORTS.md#undo-a-holdings-import).

### Reviewing concurrent edits

An ordinary conflict pauses the queue for the signed-in owner. The app retains the last acknowledged state, current local edits and the server arrays read during the failed transaction. While paused, new edits update the review. Reloading or signing out discards unsaved work. There is no durable offline queue.

1. Compare each changed list by typed record ID. Income and expense identities also include the normalized currency. Repeated IDs and missing IDs are compared as sets within each group. Array position alone cannot identify an individual record on another device.
2. Keep identical results once. Include changes made on only one side, preserving the cloud order and appending new local rows. When both sides differ from the original, require a whole-record or whole-set choice. The review exposes the original values, changed versions and deletions. This does not merge individual fields.
3. Review assets and goals together. If an active link depends on a removed asset, the user can choose to retain the asset. Applying a result that would break or redirect an active link requires confirmation of the fallback. The inactive flag and selected balances are saved together.
4. Recheck reviewed groups against the observed cloud versions inside another transaction, including the profile size estimate for writes. A further conflict refreshes the comparison and clears outdated choices. A connection failure leaves the open review available for retry. An identical result requires no update. On success the client adopts the confirmed groups and resumes ordinary saves.

The [test evidence](../VERIFICATION.md) covers synthetic concurrent clients. Choosing a version replaces the other one. There is no version archive or automatic rollback.

### Reporting choices, goal events and backups

The existing six groups remain intact. Income and expense rows can carry `cashTreatment: "transfer"`. Income rows can also carry `cashTreatment: "refund"`. Returning to normal reporting removes the annotation. The amount remains positive in the source currency. Neither annotation generates postings.

A manual INR goal can include `savingsEvents` in recording order. Each entry has a UUID, local calendar date, currency, signed integer `amountMinor` and resulting integer `balanceMinor`. An update also replaces `current` and `manualCurrent` in legacy major units. The saved balance is authoritative. Applying the event history again would double-count contributions. Historical starting amounts remain informational. Corrections and link changes preserve earlier events. Two devices editing the same goal must review the whole goal. Choosing one version drops the other version's new entries. These arrays count toward the document limit.

[Backup v1](../BACKUP.md) uses the existing authenticated profile path, preserving fields omitted from React state. No new collections, permission changes, migrations or restore endpoints were introduced. Legacy clients that ignore reporting choices can show different cash totals.

### Saved accounts and reviewed replacements

The signed-in workspace stores a versioned `accountBook` map with an ordered `events` array in the existing owner document. A missing book starts empty in memory. Only an explicit save initializes it. The [book reader](../../src/features/accounts/book.js) rebuilds balances and activity with integer minor units, keeping each transfer in one event. Amounts in different currencies must be entered on both sides. Balances stay outside net worth to avoid counting the same holding twice. An explicit link references a unique typed ID and direction. Editing or deleting the source flags the linked history for review. Reversal offsets the original event and releases its link.

The [transaction](../../src/services/database/book.js) compares the reviewed book, checks storage capacity, and rejects a stale write. Posting a template changes the book and the relevant cash array together. Ambiguous replays need a reload. The shared profile size limit and whole-book contention remain. The client validates events and the demo profile rules check owner and container format. A client with owner access can replace its own document. This design does not provide a tamper-proof ledger or shared access.

The separate collection model below is still restricted to the emulator. It requires a trusted reviewer and a production rules review. [Reviewed restore](../BACKUP.md#restore-reviewed-records) operates only on the current profile, preserving unrelated metadata. It does not migrate source rows or change Firebase Auth.

### Read-only account reconciliation

The statement review uses [checkBalance](../../src/features/accounts/reconcile.js) with integer paise. User-entered opening and closing values are local to that review. The app continues to save only the previously defined import fields. There is no account migration.

The separate `reconcileAccounts` model accepts one statement period per account in a single profile. Synthetic fixtures provide explicitly assigned IDs. A numeric ID and a string containing those digits remain distinct. The model requires a currency and scale for each account and posting, rejects inconsistent units and compares calendar dates inclusively. It never maps by display name or nickname.

- Repeating the same typed event ID on one account with identical content counts once. Changed content under that ID fails the check. The same event ID on different accounts is allowed.
- A transfer needs exactly two opposite amounts in the same currency on distinct accounts under one explicit transfer ID. Each side must fall in its own account period. The posting dates can differ. A missing, extra or mismatched side leaves the transfer unresolved, even if all supplied balances match.
- The result contains each account's calculated balance, difference and posting count, and all unresolved transfer IDs. Arithmetic beyond safe integers stops the calculation. [Tests](../VERIFICATION.md) cover supplied scales of zero, two and three. The model does not supply a currency registry, FX, durable account mappings, transfer suggestions or a production write path.

### Account mapping and transfer rehearsal

The [mapping review](../../src/features/accounts/mapping.js) reads the supplied income and expense arrays and a separate set of decisions. Each decision names a stable account ID and includes the reviewed source row. A key includes the array, normalized currency and original ID with its type preserved. A matching key still requires equal source content. Missing, duplicated, changed and unassigned items stay visible for review. Neither nicknames nor import references determine ownership or balances.

Only explicit INR amounts with up to two decimal places qualify. The review requires a calendar day in the statement period and checks any reporting month against that day. It reconciles income, expenses, refunds and both sides of each explicitly linked transfer against independently supplied balances. A request for one transfer requires a resolved review and both account revisions.

The [demo repository](../../src/services/database/ledger.js) accepts only the `demo-wealthtracker` project. The [isolated rules](../../qa/firestore.rules) scope access to the signed-in owner under `profiles/{uid}`. They allow individual reads and [limited history queries](#reading-account-history) for the owner. They deny unbounded queries, deleting records and editing the parent profile.

- Opening an account at `accounts/{id}` sets the balance to the signed opening amount in paise and starts revision zero. Reopening with identical details leaves later activity intact.
- A [transaction](https://firebase.google.com/docs/firestore/manage-data/transactions) creates an immutable `transfers/{id}` event and advances both account revisions. The two [postings](../../src/features/accounts/transfers.js) have opposite signs and can have different dates. The rules [restrict changed fields](https://firebase.google.com/docs/firestore/security/rules-fields) and check both resulting balances with [getAfter](https://firebase.google.com/docs/firestore/security/rules-conditions). Each account update must reference the same new event.
- An identical request under the same ID is a replay. A changed payload or stale revision is a conflict. After a denied write following successful reads, the repository checks once more without writing. If it cannot confirm a replay or conflict, access remains denied.
- A reversal uses the reserved ID `r-{originalId}` and swaps the accounts for the original amount. Its date must be on or after both posting days. The original remains intact. Replaying it after reversal does not move money again.

The [initial emulator evidence](../VERIFICATION.md) covers owner-only transfers. The running app still uses `wealthtrackerUsers/{uid}`.

### Durable cash source links

The [cash dry run](../../src/features/accounts/migration.js) starts with a reconciled INR review and fresh shadow accounts at revision zero. It groups a transfer into one step, orders steps by debit or ordinary posting day and typed source key, and checks every intermediate balance. It preserves each side's posting date. Missing decisions or statement differences prevent a run.

Each committed row gets an immutable document at `profiles/{uid}/sources/{key}`. The key uses [SHA-256](https://firebase.google.com/docs/reference/rules/rules.hashing) over the array name, currency, ID type and original ID. The rules derive the same key from the original row. Reordering a file leaves the key unchanged. The stored index lets the rules locate the row at commit time. Key equality makes no assumptions about two rows with different IDs that represent the same real-world transaction.

- A link contains the account, signed amount in paise, date, treatment, revision, optional transfer ID and a digest of the reviewed row. The digest allows the repository to detect metadata changes without copying notes or narration. It is a comparison value. Rules verify its format and independently check the row's identity and financial fields. The repository checks the full content and duplicate IDs.
- Each transaction reads the current tracker. An added, missing or edited cash row stops a stale plan. A cash step creates one link and updates one account. A transfer step creates both links and the transfer and updates both accounts together. The [rules compare the state before and after the transaction](https://firebase.google.com/docs/firestore/security/rules-conditions) and require the original tracker to remain unchanged. Neither a later reversal nor a replay releases a source key. Manual transfers have no source claims.
- The owner can list their own source links to recover committed choices. Changed and missing records require review. A new run still needs the statement periods, balances and any uncommitted decisions. Compare missing, changed and extra links, counts, category totals and account balances before treating the run as reconciled.

This is an [emulator rehearsal](../VERIFICATION.md). Each forward transaction rereads the full legacy document. Recovery queries the source links for a selected run. The [batch measurements](../VERIFICATION.md) show how often that document was loaded. No production client or rules deployment uses these paths.

### Reviewed cash batches

The [dry run](../../src/features/accounts/migration.js) identifies a set of source IDs with `runId`. A separate `reviewId` identifies the exact reviewed versions, accounts, statement periods, balances, sequences and transfer choices. Reordering input leaves both values stable. Changing a transfer ID or editing an unposted row requires fresh review.

In the emulator, a [reviewer fixture](../../qa/reviewer.cjs) independently rebuilds the plan from synthetic inputs. Its mock claim is scoped to a different user's profile. It writes the header at `manifests/{runId}` and all pages under that document in one batch. Each page covers up to 50 steps. The pages retain amounts, account IDs, before balances and version digests. Raw narration and legacy source identifiers stay out of the manifest. The owner can read the header. Neither actor can replace the approval or append a page after sealing.

The [candidate rules](../../qa/firestore.rules) require each new source to be in the approved page with the correct posting and prior account state. The existing checks on the original row, balance update, rollback marker and transfer pair still apply. The [demo client](../../src/services/database/ledger.js) checks the current legacy cash arrays and exact review ID on every forward transaction, including retries.

`postCashBatch` takes a positive step budget. Adjacent ordinary steps for two different accounts on the same page can share a transaction. Transfers always use one dedicated transaction. A group can fail without losing earlier groups. A fresh client can repeat the call after recovering the reviewed inputs. The result distinguishes previously completed steps, newly posted steps, concurrent replays and remaining work as seen by that caller. Verify the final links and reconstructed history independently before treating a migration as complete.

The reviewer represents a test trust boundary. No approval service, claim issuance or review storage exists in production. Rules rely on the reviewer for complete membership and cannot verify every legacy metadata field from the digest. A deployment would need a trusted snapshot or write barrier, a protocol for replacing a rejected review, and a way to reconcile changes after approval.

### Forward checkpoints

The reviewer creates `checkpoints/{runId}` and its `pending/{page}` documents alongside the approval in the demo emulator. A pending page lists up to 50 step numbers. Each forward transaction removes only the steps it posted. Empty pages receive number −1 so later queries skip them. This keeps gaps visible when independent accounts advance in a different order.

The checkpoint stores the review ID, completed count, and the sequence numbers and source keys of the most recent group. The rules require a fresh ordinary receipt or transfer debit for each increment and a matching page update in the same transaction. A transfer also needs its credit and event. Correcting a posted row leaves its original receipt and checkpoint intact.

On restart the client requests enough unfinished pages for the selected budget. It rereads the checkpoint in a transaction, verifies the latest group's receipts and checks the transfer event when applicable. A moving checkpoint triggers up to three planning attempts. Empty query results cannot certify an incomplete run. A finished run still has to pass the rollback, tracker and manifest checks. Earlier receipts rely on immutability until the full audit. The [large rehearsal](../VERIFICATION.md) compares all links, balances and history.

Before closing, the client compares the full receipt set with the approved plan and completed count. The closing transaction rechecks the checkpoint and latest receipts so a competing posting invalidates a stale close. Full history, close and rollback still read the complete relevant sets. Each posting group now writes a checkpoint and pending page and reads the affected page. See the measured costs below the [rehearsal results](../VERIFICATION.md).

### Cash corrections and rollback

The [dry run](../../src/features/accounts/migration.js) computes a run ID from the sorted set of typed source keys. Reordering rows or renaming the transfer does not create another run for the same set. Each link records the step number and the latest posting day covered by the plan. Different source sets can have different run IDs. The immutable source key still prevents assigning a previously posted row twice.

1. An ordinary correction creates `corrections/{sourceKey}` under the owner profile and applies the opposite amount to the current account in one transaction. The rules check the original, date, units, amount and revision. The original remains readable. Correcting an individual leg of a transfer is disallowed.
2. To start rollback, the [demo repository](../../src/services/database/ledger.js) compares the reviewed plan with committed links. Missing steps are expected after an interruption. Extra or changed links require review. The owner writes one immutable `rollbacks/{runId}` marker with a date and an existing source from that run. The [rules check the resulting state](https://firebase.google.com/docs/reference/rules/rules.firestore#existsafter) to block new source links for the closed run.
3. Query only sealed sources below the saved sequence, sorted descending with the [candidate index](../../qa/firestore.indexes.json). If the page cuts through a transfer, defer that leg until the next query so the [rollback planner](../../src/features/accounts/rollback.js) sees both legs together. The owner-only `reverse/{runId}` cursor advances in the same transaction as the correction or two-account reversal. A prior correction counts once. A concurrent client that loses the race reads the winning cursor before resuming.
4. A finished retry reads the closure, forward count and reverse cursor. It issues no receipt queries or offset transactions. Rules require each advance to identify a compensated source and a strictly lower sequence. A malicious owner could still skip ahead and stall recovery. The forward count prevents a falsely successful completion. Keep the separate closing audit and full history reconciliation.

Each step is atomic. A failure can leave a closed run partly compensated. Retrying checks existing entries before writing. Corrections retain all source claims and activity posted later. The [emulator tests](../../qa/rollback.cjs) check balances independently of the original profile. Matching source links describe the import history, even for corrected rows. Current balance reports must include corrections and reversals.

This covers shadow cash records only. The emulator checks membership against the [reviewer fixture](#reviewed-cash-batches). Before any production migration, verify the approval service, read and rule budgets, subsequent writes and the cutover procedure below.

### Reading account history

The [history reader](../../src/services/database/ledger.js) requests accounts, sources, transfers and corrections in document ID order, with at most 100 documents per query. It reads the accounts again after collecting the events. If the account list or any revision changed, the caller gets a conflict and must start again. A failed page stops the read. The owner can read a rollback marker by ID only.

The [history calculation](../../src/features/accounts/history.js) starts with each signed opening balance in paise. It retains posting dates but applies changes in account revision order. Both accounts must reach the expected revisions before a transfer can advance. A transfer can therefore cross dates, pages and months. Its source links validate the two sides. Only the transfer itself moves money. A manual transfer has no source links.

Corrections and reversals must offset the original event, after its revision and on or after its posting dates. The calculation checks intermediate amounts, final revisions, balances and last event IDs. It counts identical records once and rejects conflicting copies. Missing revisions and contradictory ordering prevent a report.

This read is for the [demo rehearsal](../VERIFICATION.md). It still retains the full history in memory and incurs two reads of the accounts. The comparison cannot provide a single database snapshot across multiple queries or establish that the reviewed migration set was complete. Require a trusted manifest and recovery checks before cutover.

## Target schema and invariants

Proposed collections, pending emulator checks and migration approval where required.

- `profiles/{profileId}` owns baseCurrency, timeZone, schemaVersion and ownerUid. `members/{uid}` inside the profile records explicit owner, editor or viewer roles. Remove access promptly on revocation. Validate permitted transitions and protect the last owner.
- `accounts/{id}` stores type, currency, opening date, opening minor units and flags. A dated entry contains a stable ID, profile-scoped idempotency key, source, local accounting date, UTC creation time, revision, category and signed postings. Commit related postings and any checked balance projection atomically. Require balancing per currency, with explicit FX legs and conversion rates. Exclude internal transfers from spending.
- Use integer minor units with checked bounds for money. Persist the ISO currency and scale. Use decimal strings with validated scale for quantities, rates and fractional lots. Specify rounding per calculation and book any residual explicitly. Keep the original quantity and currency alongside converted values.
- `instruments`, `trades`, `positions`, `loans`, `repayments`, `budgets`, `goals`, `targets`, `snapshots` and `importBatches` remain profile scoped. Historical snapshots retain valuation time, base currency and referenced quotes. Keep evidence for manual overrides. Index by profile, account and accounting date as needed. Paginate and test query costs before adding live listeners.
- Use unique occurrence keys for scheduled work and stable batch/row keys for ingestion. Store the source reference and classification decision. Avoid storing raw statements by default. Create auditable correction events instead of silently rewriting the ledger.

## Migration and rollback boundary

1. Document the deployed rules and environment in a separate authorized review. Implement emulator rules and tests for owner, editor, viewer, revoked member and stranger.
2. Export a user-controlled backup. Prove restore in a non-production environment. Calculate per-array counts, currency totals, snapshot values and linked IDs. Keep the original source intact.
3. Dry-run a deterministic adapter against synthetic versions. Quarantine unknown currencies, invalid dates, unsafe values and duplicate IDs. Preserve originals and report discrepancies. Never assume a number already represents minor units.
4. Stage a shadow profile with stable mappings, batch checkpoints and invariant reports. Repeat the migration to prove idempotency. Compare counts, per-currency totals, net worth and historical values. Require approval before irreversible production steps.
5. Use a per-profile read switch and a write barrier during cutover. Preserve the old document read-only. Roll back the switch only after exporting and reconciling any new events. Never drop post-cutover writes. Keep destructive cleanup separate.

### Legacy profile write lock in the demo

The isolated reviewer can set `freezeLegacy` on a cash manifest. The owner's `freezeLegacy` transaction checks the reopened backup against the complete current profile, the planned cash rows and the approved manifest. The lock lives at `profiles/{uid}/locks/legacy`. Candidate rules require that run's lock when advancing a guarded checkpoint and reject changes to the legacy document if the lock exists before or after a write. Owner reads remain available.

Cancel before the first posting or close the run and resume compensation until the reverse count matches the forward count. Call `releaseLegacy` with the same plan and backup. The transaction compares the profile again. The rules enforce ownership and checkpoint counts. They cannot attest that a private backup was retained. Reviewers can still create unguarded shadow fixtures for concurrency tests.

### Read-only cash preview

The demo repository uses `profiles/{uid}/locks/preview` to select a single source for `readCashView`. It does not change the deployed app. The legacy profile remains the recovery copy.

1. After all reviewed steps are posted, call `startCashPreview` with the approved plan and reopened backup. The transaction checks the locked profile, manifest and checkpoint. The candidate rules freeze account writes and rollback while the preview exists, including during verification.
2. An interrupted check leaves reads on legacy. Repeat the start call to resume. The repository reconstructs history, checks every source link and total, rejects unrelated activity, then checks each reviewed account's opening date and opening and closing balances. It activates only the same preview it inspected. The owner client performs reconciliation. The rules enforce the write barrier and completed checkpoint but cannot independently verify paged results.
3. Fresh clients read either legacy cash rows or ledger history. A changed marker invalidates an in-flight read. A failed page surfaces an error. Do not add the two views together.
4. Use `stopCashPreview` with the run ID to cancel a failed check or return to legacy. Confirm the original rows before closing the run, compensating postings and releasing the legacy lock.

There is no production switch, privileged reviewer service or deployed lock.

### Writable transfer session

The demo supports one optional writable interval after a verified read-only preview. Call `startCashWrites` with the approved plan and original backup. The client checks active INR accounts, opening dates, balances and the size of the proposed book. The default path requires exact account IDs. Any exceptions must be approved before the run.

Pass the run ID to `postTransfer` during this interval. The client checks the resulting book and document capacity before committing both account revisions, the transfer and its recovery event in one transaction. The candidate rules require the new event to describe the paired posting. Only transfers and reversals of transfers from this session are supported. Reads rebuild the postings and compare every event with the journal. The saved event order handles independent accounts that replay in a different order.

Call `stopCashWrites` to close intake. This transition is one-way. The journal remains locked during compensation. A fresh client sees `ledger-returning` until the reviewed return finishes. Close the run, resume rollback, then use the recovery process below. The final transaction removes the journal alongside the legacy lock and creates the retirement receipt. The journal fits in one demo document. A longer session requires a bounded storage and review strategy before deployment.

### Unmatched account recovery

For the emulator, pass a complete list of `returnChoices` as the fourth argument to `dryRunCash` and in the isolated reviewer's options. Each row names a ledger `id` and a unique account book `target`. To create an opening entry, also provide `create` with a name, type and group. The approved statement supplies the date and opening amount. Existing account IDs cannot be redirected. No account is chosen by name or balance. A missing book requires explicit openings for all accounts.

The reviewer rebuilds the mapping in statement order and seals it in the manifest. Changing a destination changes the review ID while retaining the source run ID. The session keeps ledger IDs in its journal. It translates transfer references only in the proposed book. New openings are included with recovered activity and remain subject to review before release. A clean rollback without new activity leaves the original book alone. Unrelated accounts retain their original events.

### Returning with later transfers

The demo opens the shadow accounts before locking the legacy profile. The lock prevents adding accounts. After leaving preview, independent transfers can arrive during compensation. Once compensation finishes, use `prepareLegacyReturn` with the original backup. The repository rebuilds history in revision order, excludes imported transfers and their compensations, and appends independent transfers and reversals to a proposed copy of the original account book. The copy is a private, unencrypted profile backup.

Check the proposed events and reopen the exported JSON with `releaseLegacy` alongside the original backup. When activity exists, the client compares the complete candidate data with the reopened copy, checks import capacity, and verifies every account revision inside the transaction. An intervening change requires a new review even if balances return to the same values. The account book update, new timestamp, return receipt and lock removal commit together. The receipt retires this demo ledger and lets a retry recognize the completed run. The original ledger remains available for inspection.

The demo supports INR transfers with matching or explicitly mapped accounts. It stops for incompatible books and identifier collisions. Reconciliation and review are client checks. Candidate rules enforce ownership, completion, field scope and retirement. A trusted review service and a strategy for another migration after retirement remain open.

Recovered transfers retain one ID. The existing `date` is the debit day. An optional `creditDate` records a different receiving day. Either leg may post first. Each account uses its own posting date for opening checks, history, search and statement reconciliation. A reversal posts to both accounts on the same day, on or after the later posting. Older clients with strict event validation reject the extra field. Keep recovery isolated until all readers support it. Same-day transfers retain the original field set.

## Capacity and failure behavior

These are planning envelopes from public documentation, not measurements from the owner's project. Check current plans again before deployment. No new service has been activated.

| Dependency | Free-first envelope | Usage model and fallback |
|---|---|---|
| [Firestore](https://firebase.google.com/docs/firestore/quotas) | One eligible database, 1 GiB stored, 50k reads, 20k writes and 20k deletes daily, 10 GiB monthly outbound. A document is limited to 1 MiB. Managed backups cost extra. | For 100 users with two daily logins and 12 edits each, allow for 200 initial reads, 1,200 transactional reads and 1,200 writes per day before retries, sign-ups and rules reads. At 100 KiB per profile those reads transfer roughly 4 GiB over 30 days. Measure document size, cap history queries and pause sync with a retry on quota errors. |
| [Firebase Auth](https://firebase.google.com/docs/auth/limits) | Reuse Google login. Limits vary by provider and Identity Platform configuration. No SMS provider. | Model 200 session openings/day with token reuse. Throttle user retries. Show sign-in errors without opening an empty tracker. |
| [GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits) | 1 GB published site, 100 GB/month soft bandwidth. Static assets only. Hosting restrictions apply to commercial SaaS and sensitive transactions. | 6,000 cold loads at roughly 0.47 MB compressed JS cost about 2.82 GB of JS transfer/month. Keep auth on Google and records in Firestore. Recheck hosting suitability before releasing expanded services or handling sensitive transactions. |
| Scheduled work | No always-on service selected. Foreground catch-up has no server runtime bill. | A once-daily pass over 100 profiles could require 100 dispatches before retries. Use cursors and idempotency. If unavailable, show last-run time and allow manual catch-up. |
| Market data and AI | Manual values, local files and calculations work without provider charges. Paid entitlements and inference vary. | Deduplicate and cache eligible requests. Back off on throttling and show last verified age. Keep AI disabled without consent and configuration. Never replace a missing price with zero or silently send records elsewhere. |

## Market data shortlist

Current manual prices and [MFapi.in](https://www.mfapi.in/) fund lookup remain. Validate source freshness, licensing and request limits before relying on an external service. For each quote, keep instrument, exchange, currency, observation time, retrieval time, source and manual or delayed status. Never transmit a user's balance or portfolio documents to a quote provider.

- India equities and ETFs need an entitled feed. [NSE real-time data](https://www.nseindia.com/market-data/real-time-data-subscription) is a subscription offering. Keep manual and broker-statement values available for NSE and BSE. Check symbol resolution, splits and closing dates before enabling refresh.
- For international data, [Alpha Vantage](https://www.alphavantage.co/support/) describes 25 requests per day for the standard free allowance on most datasets. A 40-symbol watchlist at one call per symbol already exceeds this. Validate exchange coverage and rights per endpoint. Avoid promising continuous prices.
- [ECB reference rates](https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html) are a candidate for dated EUR cross-rates. Store observation dates and show non-trading-day gaps. Support manual FX values for unsupported currencies. Treat these as reference observations.
- [Twelve Data](https://twelvedata.com/docs/market-data/quote) is optional for on-demand INR and USD stock quotes. A user supplies a key in the price dialog. [Setup and verification limits](../INTEGRATIONS.md#stock-quotes) apply. No credentials are bundled. Metals, crypto and other markets stay manual.
