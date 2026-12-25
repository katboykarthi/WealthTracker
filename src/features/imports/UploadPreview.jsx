import { useId } from "react";
import Icon from "../../design-system/Icon";
import { SelectField } from "../../design-system/components/Controls";
import "./upload-preview.css";

const REPORT_TYPES = {
  bank_statement: { label: "Bank statement", icon: "wealth", tone: "info" },
  holdings_snapshot: { label: "Holdings snapshot", icon: "timeline", tone: "info" },
  trade_book: { label: "Trade book", icon: "history", tone: "info" },
  broker_ledger: { label: "Broker cash ledger", icon: "wealth", tone: "info" },
  unrecognized: { label: "Unrecognized layout", icon: "close", tone: "warning" },
};

// Presentation only: file parsing, row validation, duplicate scoping and persistence belong to Codex.
export function UploadPreview({
  accountLabel = "",
  institution = "",
  fileType = "",
  worksheet = "",
  worksheets = [],
  onSelectWorksheet,
  reportType = "unrecognized",
  dateRange = "",
  counts = null,
  status = "ready",
  notice = "",
  error = "",
}) {
  const headingId = useId();
  const report = Object.hasOwn(REPORT_TYPES, reportType) ? REPORT_TYPES[reportType] : REPORT_TYPES.unrecognized;
  const isError = Boolean(error) || status === "error";
  const isLoading = !isError && status === "loading";
  const showPicker = worksheets.length > 1 && Boolean(onSelectWorksheet);
  const showReadOnlySheet = Boolean(worksheet) && !showPicker;
  const pill = isError
    ? { label: "Unable to read file", icon: "close", tone: "error" }
    : isLoading
      ? { label: "Reading file…", icon: "reset", tone: "info" }
      : report;

  return (
    <section className="wt-upload-preview" aria-labelledby={headingId}
      data-status={isError ? "error" : status}>
      <div className="wt-upload-header">
        <h3 id={headingId}>Upload preview</h3>
        <span className="wt-status-pill" data-tone={pill.tone}
          role={isLoading ? "status" : undefined}>
          <Icon name={pill.icon} size={16} />
          <span>{pill.label}</span>
        </span>
      </div>
      {(institution || accountLabel || fileType || dateRange || showReadOnlySheet) && (
        <dl className="wt-upload-meta">
          {institution && <div><dt>Institution</dt><dd>{institution}</dd></div>}
          {accountLabel && <div><dt>Destination account</dt><dd>{accountLabel}</dd></div>}
          {fileType && <div><dt>File type</dt><dd>{fileType}</dd></div>}
          {showReadOnlySheet && <div><dt>Worksheet</dt><dd>{worksheet}</dd></div>}
          {dateRange && <div><dt>Date range</dt><dd dir="ltr">{dateRange}</dd></div>}
        </dl>
      )}
      {showPicker && (
        <SelectField label="Worksheet" value={worksheet} disabled={isLoading}
          onChange={event => onSelectWorksheet(event.target.value)}>
          {worksheets.map(name => <option key={name} value={name}>{name}</option>)}
        </SelectField>
      )}
      {counts && !isLoading && !isError && (
        <ul className="wt-upload-counts" aria-label="Row summary">
          <li><span>Accepted</span><strong className="money" dir="ltr">{counts.accepted ?? 0}</strong></li>
          <li><span>Skipped</span><strong className="money" dir="ltr">{counts.skipped ?? 0}</strong></li>
          <li><span>Duplicate</span><strong className="money" dir="ltr">{counts.duplicate ?? 0}</strong></li>
          <li><span>Unresolved</span><strong className="money" dir="ltr">{counts.unresolved ?? 0}</strong></li>
        </ul>
      )}
      {status === "empty" && !isError && (
        <p className="wt-upload-note" role="status">No readable rows found in this file.</p>
      )}
      {notice && <p className="wt-upload-note">{notice}</p>}
      {isError && (
        <p className="wt-upload-note" role="alert">
          {error || "This file could not be read."}
        </p>
      )}
    </section>
  );
}

export default UploadPreview;
