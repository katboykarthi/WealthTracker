import { useRef, useState } from "react";
import { HistoricalSnapshotReview } from "../../workflow-ui/portfolio-review/HistoricalSnapshotReview";
import { useOffline } from "../../hooks/useOffline";
import { Modal } from "../../design-system/components/Modal";
import { HistoricalSnapshotBackfillForm } from "../../workflow-ui/debt-history-goals/HistoricalSnapshotBackfillForm";
import { display, scales } from "../accounts/book";
import { historyPreview, pastSnapshot } from "./historyPreview";

const currencies = Object.keys(scales).filter(code => scales[code] === 2);

export function PastSnapshotDialog({ currency, snapshots, save, close }) {
  const [draft, setDraft] = useState({ currency: currencies.includes(currency) ? currency : "INR" });
  const [attempted, setAttempted] = useState(false);
  const [review, setReview] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const saving = useRef(false);
  const offline = useOffline();
  const [conflict, setConflict] = useState(false);
  const { preview, sameDayCount, fieldErrors } = historyPreview(draft, snapshots, currency);
  const stale = conflict || (review && (review.snapshots !== snapshots || !preview));
  const amount = value => value === null ? "Unknown" : display(value, draft.currency);
  const warning = sameDayCount ? "Already saved for this date and currency: " + sameDayCount +
    ". This will add another entry and keep the existing history." : "";

  function prepare() {
    setAttempted(true);
    if (preview) setReview({ row: pastSnapshot(crypto.randomUUID(), preview), snapshots });
  }

  async function confirm() {
    if (saving.current || stale || !navigator.onLine) return;
    saving.current = true;
    setBusy(true);
    try {
      await save(review.row, review.snapshots);
      close();
    } catch (failure) {
      setConflict(failure.code === "tracker-conflict");
      setError(failure.code === "tracker-conflict" ? "History changed. Reload and review before saving."
        : "Save unconfirmed. Retry this entry or reload to check history.");
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  return <Modal wide title={review ? "Review past snapshot" : "Historical totals"} onDismiss={busy ? undefined : close}>
    {!review ? <HistoricalSnapshotBackfillForm submitLabel="Review past snapshot" draft={draft} currencies={currencies}
      fieldErrors={attempted ? fieldErrors : {}} sameDayWarning={warning}
      netPreviewLabel={preview ? amount(preview.netMinor) : ""}
      onChangeField={(field, value) => setDraft({ ...draft, [field]: value })}
      onSubmit={prepare} onCancel={close} /> : <HistoricalSnapshotReview
        preview={{ date: review.row.date, source: review.row.source, currency: review.row.currency,
          assetsLabel: amount(review.row.assetsMinor), liabilitiesLabel: amount(review.row.liabilitiesMinor),
          liabilitiesMinor: review.row.liabilitiesMinor, netMinor: preview?.netMinor,
          liabilitiesUnknown: review.row.liabilitiesMinor === null,
          netLabel: amount(preview?.netMinor ?? null) }}
        sameDayCount={sameDayCount} offline={offline}
        status={busy ? "pending" : stale ? "stale" : error ? "error" : "idle"}
        statusMessage={busy ? "" : error}
        onBack={() => { setReview(null); setConflict(false); setError(""); }}
        onConfirm={confirm} />}
  </Modal>;
}
