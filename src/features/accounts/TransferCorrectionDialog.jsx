import { useRef, useState } from "react";
import { Button, TextField } from "../../design-system/components/Controls";
import { Modal } from "../../design-system/components/Modal";
import { useOffline } from "../../hooks/useOffline";
import { TransferForm } from "../../workflow-ui/transfers/TransferForm";
import { localDay } from "../wealth/calendar";
import { displayAccount as display, earliestReversalDay } from "./book";
import { buildCorrection, correctionDraft } from "./transferCorrection";

function Legs({ event, accounts, title }) {
  const from = accounts.get(event.account);
  const to = accounts.get(event.to);
  return <section className="wt-finance-preview">
    <h3>{title}</h3>
    <p>{event.date} / {from.name} / {display(-event.value, from.currency)}</p>
    <p>{event.creditDate ?? event.date} / {to.name} / {display(event.received, to.currency)}</p>
    {event.fx && <p>{event.fx.rate} {to.currency} per {from.currency} / {event.fx.source} / {event.fx.date}</p>}
    {event.note && <p>{event.note}</p>}
  </section>;
}

export function TransferCorrectionDialog({ selection, currentBook, save, close }) {
  const { book, accounts, original } = selection;
  const [draft, setDraft] = useState(() => correctionDraft(original, accounts));
  const [review, setReview] = useState(null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [conflict, setConflict] = useState(false);
  const saving = useRef(false);
  const offline = useOffline();
  const stale = conflict || currentBook !== book;
  const source = accounts.get(draft.fromAccountId).currency;
  const target = accounts.get(draft.toAccountId).currency;
  const update = (field, value) => {
    const next = { ...draft, [field]: value };
    if (field === "date" && draft.creditDate === draft.date) next.creditDate = value;
    if (accounts.get(next.fromAccountId).currency !== source || accounts.get(next.toAccountId).currency !== target) {
      Object.assign(next, { receivedAmount: "", exchangeRate: "", rateSource: "", rateDate: "" });
      if (accounts.get(next.fromAccountId).currency !== source) next.amount = "";
    }
    setError("");
    setDraft(next);
  };

  function prepare() {
    try {
      setReview(buildCorrection(book, original, draft, crypto.randomUUID(), crypto.randomUUID()));
      setError("");
    } catch (failure) { setError(failure.message); }
  }

  async function confirm() {
    if (saving.current || stale || !navigator.onLine) return;
    saving.current = true;
    setPending(true);
    setError("");
    try {
      await save({ kind: "correctTransfer", reviewed: book, reversal: review.reversal, replacement: review.replacement });
      close();
    } catch (failure) {
      if (failure.code === "book-stale") setConflict(true);
      else setError("Correction unconfirmed. Retry this review or reload to check both accounts.");
    } finally {
      saving.current = false;
      setPending(false);
    }
  }

  const warning = stale ? "Account history changed. Reload and review again." : error;
  if (!review) return <Modal title="Correct transfer" wide onDismiss={close}>
    <TextField label="Reversal posting date" type="date" required value={draft.reversalDate}
      min={earliestReversalDay(original)} max={localDay()} onChange={e => update("reversalDate", e.target.value)} />
    <TextField label="Credit date" type="date" required value={draft.creditDate} max={localDay()}
      onChange={e => update("creditDate", e.target.value)} />
    <TransferForm accounts={[...accounts.values()].filter(row => !row.archived).map(row => ({
      ...row, balanceLabel: display(row.balance, row.currency),
    }))} draft={draft} sourceCurrency={source} destinationCurrency={target}
      isCrossCurrency={source !== target} offline={offline} disabled={stale}
      validationErrors={{ form: warning }} onChangeField={update} onSubmit={prepare} onCancel={close} />
  </Modal>;

  return <Modal wide title="Review transfer correction" contentLabel="Transfer details and balances"
    onDismiss={pending ? undefined : close}
    actions={<>
      <Button variant="text" disabled={pending} onClick={() => { setReview(null); setError(""); }}>Edit draft</Button>
      <Button disabled={pending || offline || stale} onClick={confirm}>{pending ? "Saving..." : "Apply correction"}</Button>
    </>}>
    <p>Both original postings will be reversed on {review.reversal.date}. The replacement will be saved at the same time.</p>
    <Legs event={original} accounts={accounts} title="Original transfer" />
    <Legs event={review.replacement} accounts={accounts} title="Replacement transfer" />
    <h3>Account balances</h3>
    {review.balances.map(row => <p key={row.id}>{row.name} / {display(row.before, row.currency)} to {display(row.after, row.currency)}</p>)}
    {warning && <p role="alert">{warning}</p>}
    {offline && <p role="status">Reconnect to apply this correction.</p>}
  </Modal>;
}
