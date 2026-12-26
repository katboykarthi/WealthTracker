import { useRef, useState } from "react";
import Icon from "../../design-system/Icon";
import { Button, TextField } from "../../design-system/components/Controls";
import { UploadPreview } from "../../features/imports/UploadPreview";
import { ReconciliationSummary } from "../../features/imports/ReconciliationSummary";
import { ColumnMappingReview } from "../../features/imports/ColumnMappingReview";
import { AccountSelector } from "../accounts-preview/AccountSelector";
import { StateNotice } from "../shared/StateNotice";
import { StatusPill } from "../shared/StatusPill";
import "./imports-workflow.css";

// Presentation only: file parsing, column detection, PDF extraction and balance checks belong to Core.
export function BankStatementUploadPanel({
  accounts = [],
  accountsLoading = false,
  accountsError = "",
  onRetryAccounts,
  destinationAccountId = "",
  onChangeDestinationAccount,
  nickname = "",
  nicknameError = "",
  onChangeNickname,
  onCreateAccount,
  acceptedExtensions = ".csv,.tsv,.xls,.xlsx,.pdf",
  supportedHint = "CSV, TSV, XLS, XLSX or text-based PDF · up to 10 MB",
  fileStatus = "idle",
  fileName = "",
  fileError = "",
  onChooseFiles,
  onClearFile,
  onRetryFile,
  uploadPreview = null,
  columnMapping = null,
  reconciliation = null,
  offline = false,
  disabled = false,
  readOnly = false,
}) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const locked = disabled || readOnly || fileStatus === "loading";

  const statusPill = fileStatus === "loading" ? { label: "Reading file…", icon: "sync", tone: "info" }
    : fileStatus === "ready" ? { label: "Ready to review", icon: "checkCircle", tone: "success" }
      : fileStatus === "empty" ? { label: "No readable rows", icon: "warning", tone: "warning" }
        : fileStatus === "error" ? { label: "File error", icon: "error", tone: "error" }
          : { label: "Waiting for file", icon: "upload", tone: "neutral" };

  return (
    <section className="wt-wf-surface wt-imp-wf" aria-label="Bank statement upload">
      <div className="wt-wf-surface-header">
        <div className="wt-wf-heading-block">
          <h2>Upload bank statement</h2>
          <span className="wt-caption">
            Files stay on this device. Only the reviewed entries you confirm are saved to your tracker.
          </span>
        </div>
        <StatusPill label={statusPill.label} icon={statusPill.icon} tone={statusPill.tone} live={fileStatus === "loading"} />
      </div>

      {offline && (
        <StateNotice
          tone="offline"
          title="Offline"
          message="Local preview may work, but saving imported entries requires a connection."
        />
      )}

      <AccountSelector
        label="Destination account (optional)"
        accounts={accounts}
        value={destinationAccountId}
        allowUnlinked
        unlinkedLabel="Income and expenses only"
        unlinkedDetail="Import without updating a saved bank account balance."
        loading={accountsLoading}
        error={accountsError}
        onRetry={onRetryAccounts}
        offline={offline}
        disabled={locked}
        readOnly={readOnly}
        onCreateAccount={onCreateAccount}
        onChange={value => onChangeDestinationAccount?.(value)}
      />

      {!destinationAccountId && onChangeNickname && (
        <TextField
          label="Account nickname"
          maxLength={40}
          value={nickname}
          disabled={locked}
          error={nicknameError}
          hint="Reuse the same nickname for duplicate checks across statements."
          onChange={event => onChangeNickname(event.target.value)}
        />
      )}

      <div
        className="wt-imp-dropzone"
        data-dragging={dragging || undefined}
        data-disabled={locked || undefined}
        onDragOver={event => {
          event.preventDefault();
          if (!locked) setDragging(true);
        }}
        onDragLeave={event => {
          if (!event.currentTarget.contains(event.relatedTarget)) setDragging(false);
        }}
        onDrop={event => {
          event.preventDefault();
          setDragging(false);
          if (!locked && event.dataTransfer?.files?.length) onChooseFiles?.(event.dataTransfer.files);
        }}
      >
        <Icon name={fileStatus === "error" ? "error" : "upload"} size={32} />
        <strong>{fileName ? fileName : "Choose or drop your statement"}</strong>
        <span className="wt-caption">{supportedHint}</span>
        <input
          ref={inputRef}
          type="file"
          hidden
          accept={acceptedExtensions}
          aria-label="Statement file"
          disabled={locked}
          onChange={event => {
            if (event.target.files?.length) onChooseFiles?.(event.target.files);
            event.target.value = "";
          }}
        />
        <div className="wt-wf-actions">
          <Button
            icon="upload"
            disabled={locked}
            aria-busy={fileStatus === "loading" || undefined}
            onClick={() => inputRef.current?.click()}
          >
            {fileStatus === "loading" ? "Reading…" : fileName ? "Choose another file" : "Choose file"}
          </Button>
          {fileName && onClearFile && !locked && (
            <Button variant="text" onClick={onClearFile}>Clear file</Button>
          )}
        </div>
      </div>

      {fileStatus === "error" && (
        <StateNotice
          tone="error"
          title="Could not process this file"
          message={fileError || "Check the file format, password lock and column headings."}
          actionLabel={onRetryFile ? "Try again" : undefined}
          onAction={onRetryFile}
          disabled={locked}
        />
      )}

      {uploadPreview && <UploadPreview {...uploadPreview} />}
      {columnMapping && <ColumnMappingReview {...columnMapping} />}
      {reconciliation && <ReconciliationSummary {...reconciliation} />}
    </section>
  );
}

export default BankStatementUploadPanel;
