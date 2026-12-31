# Profile backup and recovery

## Save a copy

1. Finish saving edits and allocation targets. Resolve any sync notice. Open **Tools → Prepare backup** while connected.
2. Review the privacy warning. **Download JSON** becomes available after acknowledgement. Keep the unencrypted file in a private, access-controlled location. It can include your profile details, account nicknames, references, notes, [original holding prices and dates](IMPORTS.md#original-holding-prices) and recovery copies of earlier holdings.
3. Use **Compare JSON** to reopen your copy. It stays on this device. Check both the overall result and the six record groups. A count can stay the same when a value or record order changes. Other profile fields, including targets and timestamps, affect the overall result.
4. Close and prepare a new backup to compare against a later cloud state. The open dialog compares against the snapshot taken when you prepared it. No profile data is changed by these steps.

This is a snapshot of one signed-in owner's saved tracker document. It excludes unsaved edits, device preferences, sign-in credentials, the original import files and data outside the document. A downloaded file remains on the device after sign-out. Import undo still acts on the surviving entries of one batch.

## Choosing a recovery build

Before recording [fractional cash settlements](VERIFICATION.md#historical-release-compatibility-notes), update every device and keep a compatible recovery build. Version `388c693` rejects backups containing these settlements. The updated reader restores both ordinary and cash-settled actions.

Update every device and keep a recovery build with [dated loan rates](VERIFICATION.md#historical-release-compatibility-notes) before entering exact rate dates. Version `0310a2c` accepts rate changes by EMI month only and rejects backups containing effective dates. The updated reader accepts either timing method per loan.

Update all devices and keep a recovery build with [irregular EMI dates](VERIFICATION.md#historical-release-compatibility-notes) before adding a second or later date. Version `1f38043` supports the first date only and rejects backups containing later dates. The updated build restores both formats.

Before entering a [first EMI date](VERIFICATION.md#historical-release-compatibility-notes), update all devices and retain the updated recovery build. Version `a9ab02f` estimates the first payment one month after opening and rejects backups with an explicit first EMI date. The updated reader also accepts loans without this field.

Update every device before saving [scheduled loan rates](VERIFICATION.md#historical-release-compatibility-notes). Keep a compatible recovery build. Version `b63a69b` rejects backups containing rate changes and its estimates use only the starting rate. The updated reader accepts both fixed and changing rates.

Keep the original JSON and a build that supports every feature in the backup. Check the proposed changes for accounts, holdings and monthly targets before confirming a restore. A successful file preview alone does not establish compatibility.

- Before saving a weekly template, update all devices and keep a recovery build with [weekly support](VERIFICATION.md#historical-release-compatibility-notes). Version `60bd463` rejects weekly account history and cannot restore it. Stopping a weekly template leaves its history in the account book.
- Update installed clients before saving a recurring template with an interval longer than one month. The previous build (`d36f1c3`) rejects account history and restore when a template includes `intervalMonths`. Stopping a template retains its original event. Existing monthly templates keep their original format. See [recovery checks](VERIFICATION.md#historical-release-compatibility-notes).
- For a [statement transfer](IMPORTS.md#review-statement-transfers) with active account postings, use a build with linked statement transfer support. Restore in `db506fc` treats transfer-marked cash entries as unavailable for verifying those postings. Keep the original JSON and update all devices before using this classification.
- The PR #4 account reader rejects transfers with separate credit dates, dated FX quotes and trade cash postings. Reversing a trade posting leaves the original event in history.
- The PR #5 restore preview omits money plan changes. Phase 4 rejects a contributions list even when empty.
- Phase 5 and the current reader reproduced the tested trade-date postings, holdings and monthly target changes in both directions.
- For holdings with a separate settlement date, use a build that supports settlement posting. Earlier versions through `89ba910` can reject stock replay and restore even when the account balance displays correctly. Reversing cash alone keeps the settlement date in the holding. See the [synthetic recovery checks](VERIFICATION.md#historical-release-compatibility-notes).

If a reader rejects the file or the preview misses expected changes, cancel and reopen with a compatible build. Preserve the backup and event history.

## Check persistence after sign-in

Use an existing saved profile and a private device. Save a copy as above and close the dialog. Avoid edits on other devices during the check. Reload, prepare a fresh backup and use **Compare JSON** with the original file. Repeat after signing out and signing back into the same account. Look for **All profile fields match** on both comparisons. A difference can include a timestamp or a concurrent edit. Investigate the difference before making changes. Leave restore untouched and keep the file private.

For the isolated [writable transfer session](architecture/0001-backend.md#writable-transfer-session), keep the original backup and the newly exported return copy separate. The original predates the new transfers. Wait for recovery and journal verification to finish before reading the returned profile.

If the rehearsal uses [explicit recovery destinations](architecture/0001-backend.md#unmatched-account-recovery), verify the target IDs and any new opening dates and balances in the proposed copy. Check both transfer legs and confirm that unrelated account history is unchanged. Destination choices are part of the initial review and cannot be edited mid-run.

## Format and failure behavior

The [cloud hook](../src/hooks/useTrackerCloudSync.js) waits for pending saves and verifies the session before and after a read-only transaction. A failed or missing read, unresolved edits or an account switch cannot produce a replacement document. Preparing a snapshot incurs a cloud read. Comparing a local file does not.

The [v1 encoder](../src/features/backup/archive.js) writes JSON with four fields. The format is `wealthtracker-profile-v1`, `owner` is the Firebase UID, `exportedAt` is the UTC creation instant of the file, and `data` contains the cloud document. Missing groups remain absent. Numbers and strings keep their types. A Firestore timestamp uses a reserved `$wealthTrackerTimestamp` key with an array of seconds and nanoseconds. Unknown plain fields, statement metadata, goals, snapshots, allocation targets and the latest holding recovery copies travel with the records.

The encoder refuses unsupported objects such as references and binary fields, reserved-key collisions, unsafe integer values, negative zero and non-finite numbers. JSON is limited to 8 MiB and 24 nested levels. Comparison checks the version, owner, timestamp, array containers and values. A UID match can catch a mix-up. Anyone able to edit a file could change it. Comparison cannot establish authorship or authorize a write.

## Restore boundary

[The emulator test](../qa/firestore.cjs) decodes the timestamps, writes to an isolated synthetic destination, reads it back and compares every field. It verifies that the original document is unchanged. Run it only with the demo configuration described in [verification](VERIFICATION.md).

### Restore reviewed records

The V2 branch supports an explicit restore into the same signed-in owner's existing profile. This replaces the financial groups shown in the review. It preserves authentication, owner metadata, preferences and unrelated fields. Missing groups in the chosen file stay unchanged. A changed group must already exist in the destination so the pre-restore file can reverse it. A file edited by someone else can contain false figures even when validation succeeds. Use only a trusted copy.

1. In **Tools → Prepare backup**, download the current JSON and keep it private. Leave the review open.
2. Choose **Compare JSON** and select the earlier file. Review additions, removals, changed records, snapshots, linked goals and totals by currency. Transfers are excluded and refunds are shown separately. Check account balances and any replacement of account history, plans or allocation targets.
3. Reopen the newly downloaded file under **Verify recovery copy**. Its complete text must match the current review. Type **RESTORE** and choose **Restore reviewed records** only when the replacement is intended.
4. The [transaction](../src/services/database/restore.js) checks the active owner, current document, capacity and reviewed changes. A competing update invalidates the review. The app reads the saved result back and compares all fields except the new update timestamp. Reload when prompted. If verification fails or the connection drops, prepare another copy and compare before taking further action.
5. To reverse a restore, first download and verify a fresh copy of the current state. Compare the original recovery file and inspect any subsequent edits that would be lost. Reconcile those changes separately before confirming the new replacement.

The [validator](../src/features/backup/restore.js) checks both directions. Unknown record fields, unsupported types, invalid amounts or dates, duplicate identities, broken account or goal links and inconsistent loan activity block restore. Some legacy files therefore support comparison only. See [the restore rehearsal](../qa/restore.cjs) for isolation, metadata preservation, stale review rejection and reversal.

The [demo return rehearsal](architecture/0001-backend.md#returning-with-later-transfers) keeps the original backup and the proposed recovery copy separate. The proposed copy includes later supported transfers. This workflow has no production controls. Production migration to separate ledger collections, scheduled backups and account erasure remain open. The [migration and rollback checks](architecture/0001-backend.md#migration-and-rollback-boundary) still apply before any cutover.
