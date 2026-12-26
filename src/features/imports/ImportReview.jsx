import { useLayoutEffect, useRef, useState } from "react";
import { Button } from "../../design-system/components/Controls";
import { Checkbox } from "../../design-system/components/Checkbox";
import { BottomSheet } from "../../design-system/components/Modal";
import { documentLimit } from "../../services/database/capacity";
import "./statement.css";

function failureMessage(error, undo) {
  switch (error.code) {
    case "tracker-capacity":
      return "Estimated profile size " + Math.ceil(error.bytes / 1024).toLocaleString("en-IN") +
        " KiB exceeds the " + (documentLimit / 1024).toLocaleString("en-IN") + " KiB limit. Select fewer rows.";
    case "tracker-conflict":
      if (undo) return "Cloud records changed. We refreshed holdings and goals. Review and select again.";
      return "Cloud records changed. We refreshed the matches. Check duplicates and updates again before importing.";
    case "tracker-unsaved":
      return "An earlier change is unsaved. Resolve the sync alert before continuing.";
    case "book-stale":
      return "Account balances changed. Close and review the file again.";
    case "book-invalid":
      return error.message;
    case "permission-denied":
      return "Cloud access was denied. Check your account before retrying.";
    case "invalid-argument":
      return "The database rejected these records. Check the values or try fewer rows.";
    default:
      return "Couldn’t confirm the save. Check your connection and retry this selection.";
  }
}

// A retry reuses the batch ID, timestamp and exact rows. If the server committed
// but the acknowledgement was lost, the repository can recognize the replay.
export function useImportReview(entries, buildBatch, onConfirm, { undo = false, autoSelect = true, bulkLabel } = {}) {
  const [choices, setChoices] = useState(new Map());
  const [automatic, setAutomatic] = useState(autoSelect);
  const [page, setPage] = useState(0);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(null);
  const attempt = useRef(null);
  const checked = row => !row.error && (choices.get(row.line) ?? (automatic && !row.duplicate));
  const selected = entries.filter(checked);
  const visible = entries.slice(page * 25, page * 25 + 25);

  function change(next, auto = automatic) {
    if (pending) return;
    setChoices(next);
    setAutomatic(auto);
    attempt.current = null;
    setError(null);
  }

  async function apply() {
    if (pending || !selected.length) return;
    setPending(true);
    setError(null);
    try {
      if (!attempt.current) attempt.current = buildBatch(selected, crypto.randomUUID());
      await onConfirm(attempt.current, selected.length);
    } catch (failure) {
      if (failure.code === "tracker-conflict" && (undo || !autoSelect)) {
        setChoices(new Map());
        setAutomatic(false);
        setPage(0);
        attempt.current = null;
      } else if (failure.code === "tracker-conflict") {
        // Keep exclusions. Never apply a previous approval to a changed match.
        const previous = new Set(selected.map(row => row.line));
        setChoices(new Map(entries.filter(row => row.duplicate || !previous.has(row.line)).map(row => [row.line, false])));
        setAutomatic(autoSelect);
        attempt.current = null;
      }
      setError(failure);
    } finally {
      setPending(false);
    }
  }

  const bulk = ((bulkLabel && entries.some(row => !row.error && !row.duplicate)) || entries.length > 25 || error?.code === "tracker-capacity") && (
    <div className="wt-review-pages">
      <Button variant="text" disabled={pending || !selected.length} onClick={() => change(new Map(), false)}>
        Clear selection
      </Button>
      <Button variant="tonal" disabled={pending} onClick={() => {
        const next = new Map(choices);
        for (const row of visible) if (!row.error && !row.duplicate) next.set(row.line, true);
        change(next);
      }}>{bulkLabel || (undo ? "Select unlinked on page" : "Select new on page")}</Button>
    </div>
  );
  const pages = Math.ceil(entries.length / 25);
  const pager = pages > 1 && (
    <div className="wt-review-pages">
      <Button variant="text" disabled={pending || !page} onClick={() => setPage(page - 1)}>Previous</Button>
      <span role="status" dir="ltr">{page + 1} / {pages}</span>
      <Button variant="text" disabled={pending || page + 1 === pages} onClick={() => setPage(page + 1)}>Next</Button>
    </div>
  );
  return {
    selected, visible, checked, bulk, page, pager, pending, error, apply, undo,
    toggle: (row, value) => change(new Map(choices).set(row.line, value)),
    invalidate: () => change(new Map(choices)),
    reset: () => { change(new Map(), autoSelect); setPage(0); },
  };
}

export function ReviewRows({ review, children }) {
  const list = useRef(null);
  const previous = useRef(review.page);
  useLayoutEffect(() => {
    if (review.page !== previous.current) {
      previous.current = review.page;
      list.current.focus();
      list.current.scrollIntoView({ block: "start" });
    }
  }, [review.page]);
  return <>
    {review.bulk}
    <div ref={list} className="wt-review-list" role="group" tabIndex={-1}
      aria-label={"Rows for page " + (review.page + 1)}>
      {review.visible.map(row => (
        <Checkbox key={row.line} disabled={Boolean(row.error)} checked={review.checked(row)}
          onChange={next => review.toggle(row, next)}>{children(row)}</Checkbox>
      ))}
    </div>
    {review.pager}
  </>;
}

export function ImportReview({ title, review, invalid, onDismiss, children, action }) {
  const { selected, pending, error, apply, undo } = review;
  const dismiss = pending ? undefined : onDismiss;
  return (
    <BottomSheet wide title={title} contentLabel="Import details" onDismiss={dismiss} backWarning="Close this review and discard your selection?" actions={<>
      {error && <span role="alert" className="wt-review-error">{failureMessage(error, undo)}</span>}
      {pending && <span role="status" className="wt-caption">Checking and saving…</span>}
      <Button variant="text" disabled={pending} onClick={dismiss}>Cancel</Button>
      <Button variant={undo ? "danger" : "filled"}
        disabled={pending || !selected.length || invalid || error?.code === "tracker-capacity"} onClick={apply}>
        {action || (undo ? "Undo" : "Import")} {selected.length}
      </Button>
    </>}>
      <div className="wt-review" inert={pending}>{children}</div>
    </BottomSheet>
  );
}
