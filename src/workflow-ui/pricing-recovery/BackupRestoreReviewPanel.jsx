import { Checkbox } from "../../design-system/components/Checkbox";
import { Button, TextField } from "../../design-system/components/Controls";
import { StateNotice } from "../shared/StateNotice";
import { LoadingSkeleton } from "../shared/StateView";
import { StatusPill } from "../shared/StatusPill";
import { WorkflowDialogActions } from "../shared/MoneyValue";
import "./pricing-recovery.css";

// Presentation only: backup encoding, diff computation, recovery file verification and restore writes belong to Core.
export function BackupRestoreReviewPanel({
  stage = "idle",
  privacyAcknowledged = false,
  onChangePrivacyAcknowledged,
  downloaded = false,
  onPrepareBackup,
  onDownloadBackup,
  onCompareFile,
  comparison = null,
  restorePlan = null,
  recoveryVerified = false,
  onVerifyRecoveryFile,
  confirmationText = "",
  onChangeConfirmationText,
  error = "",
  statusMessage = "",
  offline = false,
  disabled = false,
  readOnly = false,
  onConfirmRestore,
  onReload,
  onCancel,
  onRetry,
}) {
  const isBusy = stage === "preparing" || stage === "restoring";
  const canRestore = !isBusy
    && !disabled
    && !offline
    && !readOnly
    && privacyAcknowledged
    && recoveryVerified
    && confirmationText === "RESTORE"
    && Boolean(restorePlan);

  return (
    <section className="wt-wf-surface wt-pr-rec" aria-label="Backup and restore review" aria-busy={isBusy || undefined}>
      <div className="wt-wf-surface-header">
        <div className="wt-wf-heading-block">
          <h2>Backup &amp; restore review</h2>
          <span className="wt-caption">
            Backups contain your cloud profile, records, notes and recovery copies. Store downloaded files privately.
          </span>
        </div>
        <StatusPill
          label={
            stage === "restored" ? "Restored"
              : stage === "verify_failed" ? "Check backup"
                : stage === "restoring" ? "Restoring…"
                  : stage === "preparing" ? "Reading profile…"
                    : stage === "error" ? "Action failed"
                      : stage === "ready" ? "Ready" : "Backup"
          }
          icon={
            stage === "restored" ? "checkCircle"
              : stage === "error" || stage === "verify_failed" ? "error"
                : isBusy ? "sync" : "download"
          }
          tone={
            stage === "restored" ? "success"
              : stage === "error" || stage === "verify_failed" ? "error"
                : isBusy ? "info" : "neutral"
          }
          live={isBusy}
        />
      </div>

      {offline && (
        <StateNotice tone="offline" title="Offline" message="Preparing a cloud backup and applying a restore require a connection." />
      )}

      {stage === "preparing" && <LoadingSkeleton label="Reading cloud profile for backup" rows={3} />}

      {stage === "restored" && (
        <StateNotice
          tone="success"
          title="Restore saved and verified"
          message={statusMessage || "Reload the tracker to load your restored records."}
          actionLabel={onReload ? "Reload tracker" : undefined}
          onAction={onReload}
        />
      )}

      {stage === "verify_failed" && (
        <StateNotice
          tone="warning"
          title="Saved, but verification did not finish"
          message={statusMessage || "Reload and compare your records before making any further changes."}
          actionLabel={onReload ? "Reload tracker" : undefined}
          onAction={onReload}
        />
      )}

      {error && (
        <StateNotice
          tone="error"
          title="Backup / restore error"
          message={error}
          actionLabel={onRetry ? "Try again" : undefined}
          onAction={onRetry}
          disabled={isBusy || offline}
        />
      )}

      {stage === "idle" && onPrepareBackup && (
        <div className="wt-wf-actions">
          <Button variant="tonal" icon="download" disabled={disabled || offline || isBusy} onClick={onPrepareBackup}>
            Prepare backup
          </Button>
        </div>
      )}

      {stage !== "idle" && stage !== "preparing" && stage !== "restored" && (
        <div className="wt-wf-grid-single">
          <div className="wt-pr-section">
            <h3>1. Save a recovery copy</h3>
            <Checkbox
              checked={privacyAcknowledged}
              disabled={isBusy || disabled}
              onChange={checked => onChangePrivacyAcknowledged?.(checked)}
            >
              I understand this JSON file is unencrypted and will keep it private.
            </Checkbox>
            <div className="wt-wf-actions">
              {onDownloadBackup && (
                <Button
                  icon="download"
                  disabled={!privacyAcknowledged || isBusy || disabled}
                  onClick={onDownloadBackup}
                >
                  {downloaded ? "Download JSON again" : "Download JSON backup"}
                </Button>
              )}
            </div>
          </div>

          <div className="wt-pr-section">
            <h3>2. Compare a backup file locally</h3>
            <span className="wt-caption">
              Selecting a file compares counts locally. Saving changes requires explicit verification below.
            </span>
            <input
              type="file"
              className="wt-pr-file-input"
              accept=".json,application/json"
              aria-label="Backup file to compare"
              disabled={isBusy || disabled}
              onChange={event => {
                if (event.target.files?.[0]) onCompareFile?.(event.target.files[0]);
                event.target.value = "";
              }}
            />

            {comparison && (
              <>
                <StateNotice
                  tone={comparison.same ? "success" : "warning"}
                  message={comparison.same
                    ? "All supported profile fields match."
                    : "Differences found between the selected file and cloud profile."}
                />
                {comparison.rows?.length > 0 && (
                  <div className="wt-pr-diff-table" role="region" aria-label="Profile comparison">
                    {comparison.rows.map(row => (
                      <div key={row.key} className="wt-pr-diff-row" data-changed={!row.same || undefined}>
                        <strong>{row.key}</strong>
                        <span className="wt-caption">
                          {row.saved} in file · {row.current} in cloud
                        </span>
                        <StatusPill
                          label={row.same ? "Same" : "Changed"}
                          icon={row.same ? "check" : "warning"}
                          tone={row.same ? "success" : "warning"}
                        />
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>

          {restorePlan && !readOnly && (
            <div className="wt-pr-section">
              <h3>3. Review &amp; verify restore</h3>
              <span className="wt-caption">
                Only the reviewed financial fields below will be replaced. Your sign-in identity and theme preferences stay unchanged.
              </span>

              {restorePlan.changes?.length > 0 && (
                <ul className="wt-pr-recovery-list">
                  {restorePlan.changes.map(item => (
                    <li key={item.key}>
                      <strong>{item.key}</strong>
                      <span>{item.summary || (item.added + " added · " + item.removed + " removed · " + item.updated + " edited")}</span>
                    </li>
                  ))}
                </ul>
              )}

              {restorePlan.summaryLines?.length > 0 && (
                <ul className="wt-pr-recovery-list">
                  {restorePlan.summaryLines.map((line, index) => <li key={index}>{line}</li>)}
                </ul>
              )}

              <label className="wt-field">
                <span>Verify recovery copy (reopen the unchanged backup downloaded in step 1)</span>
                <input
                  type="file"
                  className="wt-pr-file-input"
                  accept=".json,application/json"
                  disabled={isBusy || disabled || !downloaded || !privacyAcknowledged}
                  onChange={event => {
                    if (event.target.files?.[0]) onVerifyRecoveryFile?.(event.target.files[0]);
                    event.target.value = "";
                  }}
                />
              </label>

              {recoveryVerified && (
                <StateNotice tone="success" icon="verified" message="Recovery copy verified. Keep it privately so you can reverse this restore." />
              )}

              <TextField
                label="Type RESTORE to confirm replacing reviewed records"
                autoComplete="off"
                value={confirmationText}
                disabled={isBusy || disabled || !recoveryVerified}
                hint="Type RESTORE in uppercase to enable confirmation."
                onChange={event => onChangeConfirmationText?.(event.target.value)}
              />

              <WorkflowDialogActions
                cancelLabel="Cancel"
                onCancel={onCancel}
                confirmVariant="danger"
                confirmIcon="restore"
                confirmLabel="Restore reviewed records"
                pendingLabel="Restoring…"
                pending={stage === "restoring"}
                disabled={!canRestore}
                offline={offline}
                readOnly={readOnly}
                onConfirm={onConfirmRestore}
              />
            </div>
          )}
        </div>
      )}
    </section>
  );
}

export default BackupRestoreReviewPanel;
