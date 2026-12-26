import { useRef, useState } from "react";
import { Button } from "../../design-system/components/Controls";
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
  const { preview, sameDayCount, fieldErrors } = historyPreview(draft, snapshots, currency);
  const amount = value => value === null ? "Unknown" : display(value, draft.currency);
  const warning = sameDayCount ? "Already saved for this date and currency: " + sameDayCount +
    ". This will add another entry and keep the existing history." : "";

  function prepare() {
    setAttempted(true);
    if (preview) setReview({ row: pastSnapshot(crypto.randomUUID(), preview), snapshots });
  }

  async function confirm() {
    if (saving.current || review.snapshots !== snapshots || !preview) return;
    saving.current = true;
    setBusy(true);
    try {
      await save(review.row, review.snapshots);
      close();
    } catch (failure) {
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
      onSubmit={prepare} onCancel={close} /> : <>
      <p>{review.row.date} / {review.row.source}</p>
      <p>Assets / {amount(review.row.assetsMinor)}</p>
      <p>Liabilities / {amount(review.row.liabilitiesMinor)}</p>
      <strong>Net worth / {review.row.value === null ? "Unknown, excluded from charts" : amount(preview?.netMinor ?? null)}</strong>
      {warning && <p>{warning}</p>}
      <p>This adds a historical record only. Current balances and holdings stay unchanged.</p>
      {error && <p role="alert">{error}</p>}
      {review.snapshots !== snapshots && <p role="alert">History changed. Review again.</p>}
      <Button variant="text" disabled={busy} onClick={() => { setReview(null); setError(""); }}>Edit draft</Button>
      <Button disabled={busy || !preview || review.snapshots !== snapshots} onClick={confirm}>
        {busy ? "Saving..." : "Confirm historical entry"}
      </Button>
    </>}
  </Modal>;
}
