# Profile backup and recovery

## Save a copy

1. Finish saving edits and allocation targets. Resolve any sync notice. Open **Tools → Prepare backup** while connected.
2. Review the privacy warning. **Download JSON** becomes available after acknowledgement. Keep the unencrypted file in a private, access-controlled location. It can include your profile details, account nicknames, references, notes and recovery copies of earlier holdings.
3. Use **Compare JSON** to reopen your copy. It stays on this device. Check both the overall result and the six record groups. A count can stay the same when a value or record order changes. Other profile fields, including targets and timestamps, affect the overall result.
4. Close and prepare a new backup to compare against a later cloud state. The open dialog compares against the snapshot taken when you prepared it. No profile data is changed by these steps.

This is a snapshot of one signed-in owner's saved tracker document. It excludes unsaved edits, device preferences, sign-in credentials, the original import files and data outside the document. A downloaded file remains on the device after sign-out. Import undo still acts on the surviving entries of one batch.

## Format and failure behavior

The [cloud hook](../src/hooks/useTrackerCloudSync.js) waits for pending saves and verifies the session before and after a read-only transaction. A failed or missing read, unresolved edits or an account switch cannot produce a replacement document. Preparing a snapshot incurs a cloud read. Comparing a local file does not.

The [v1 encoder](../src/features/backup/archive.js) writes JSON with four fields. The format is `wealthtracker-profile-v1`, `owner` is the Firebase UID, `exportedAt` is the UTC creation instant of the file, and `data` contains the cloud document. Missing groups remain absent. Numbers and strings keep their types. A Firestore timestamp uses a reserved `$wealthTrackerTimestamp` key with an array of seconds and nanoseconds. Unknown plain fields, statement metadata, goals, snapshots, allocation targets and the latest holding recovery copies travel with the records.

The encoder refuses unsupported objects such as references and binary fields, reserved-key collisions, unsafe integer values, negative zero and non-finite numbers. JSON is limited to 8 MiB and 24 nested levels. Comparison checks the version, owner, timestamp, array containers and values. A UID match can catch a mix-up. Anyone able to edit a file could change it. Comparison cannot establish authorship or authorize a write.

## Restore boundary

[The emulator test](../qa/firestore.cjs) decodes the timestamps, writes to an isolated synthetic destination, reads it back and compares every field. It verifies that the original document is unchanged. Run it only with the demo configuration described in [verification](VERIFICATION.md#selection-reporting-and-backups).

Before a user-facing restore can write data, complete the [migration and rollback checks](architecture/0001-backend.md#migration-and-rollback-boundary).

- Validate every supported field and quarantine invalid dates, amounts, identities, links and unknown types. Enforce current ownership independently of file contents.
- Produce a dry run showing additions, removals and changes, counts and totals by currency, snapshots and affected goal links. Require a fresh pre-restore copy and explicit confirmation.
- Rehearse a staged restore and rollback. Check profile capacity and the latest cloud revision before committing. Reject stale reviews. Reconcile the result and any later edits before a rollback.

Production replacement, scheduled backups and account erasure are pending. The app exposes no restore write.
