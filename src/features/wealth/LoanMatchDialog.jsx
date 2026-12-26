import { useEffect, useRef, useState } from "react";
import { Button } from "../../design-system/components/Controls";
import { Modal } from "../../design-system/components/Modal";
import { LoanExpenseReview } from "../../workflow-ui/debt-history-goals/LoanExpenseReview";
import { loanExpenseReview, loanMatches } from "./loanExpenseReview";

export function LoanMatchDialog({ loan, payment, reviewed, save, close, cancel }) {
  const [selectedId, setSelectedId] = useState("");
  const [status, setStatus] = useState("idle");
  const submitting = useRef(false);
  const [offline, setOffline] = useState(!navigator.onLine);
  useEffect(() => {
    const refresh = () => setOffline(!navigator.onLine);
    window.addEventListener("online", refresh);
    window.addEventListener("offline", refresh);
    return () => {
      window.removeEventListener("online", refresh);
      window.removeEventListener("offline", refresh);
    };
  }, []);
  const pending = status === "pending";
  const remove = Boolean(payment.expenseKey);
  let review;
  try {
    review = loanExpenseReview(reviewed, loan.id, payment.id, loanMatches(reviewed));
  } catch {
    return <Modal title="Review unavailable" onDismiss={cancel}>
      <p role="alert">Check loan identity and payment history before matching.</p>
      <Button onClick={cancel}>Cancel</Button>
    </Modal>;
  }
  const linked = review.candidates.find(row => row.id === payment.expenseKey);
  const statusMessage = status === "stale" ? "Records changed. Reload and review again."
    : status === "error" ? "Save unconfirmed. Retry or reload to verify." : "";

  async function confirm() {
    if (!navigator.onLine || submitting.current || status === "stale") return;
    submitting.current = true;
    setStatus("pending");
    try {
      await save(reviewed, { loanId: loan.id, paymentId: payment.id,
        expenseKey: remove ? payment.expenseKey : selectedId, remove });
      close();
    } catch (error) {
      setStatus(error.code === "match-stale" ? "stale" : "error");
    } finally {
      submitting.current = false;
    }
  }

  return <Modal wide title={remove ? "Remove expense match?" : "Match existing expense"} onDismiss={pending ? undefined : cancel}>
    <p>Only the link changes. The payment, outstanding balance and expense stay as recorded.</p>
    {remove ? <>
      <p>{loan.name} / {payment.date} / {review.totalLabel}</p>
      <p>{linked?.name} / {linked?.accountLabel} {linked?.reference}</p>
      {offline && <p role="status">Reconnect to remove this match.</p>}
      {statusMessage && <p role="alert">{statusMessage}</p>}
      <Button disabled={pending} variant="text" onClick={cancel}>Cancel</Button>
      <Button disabled={offline || pending || status === "stale"} onClick={confirm}>Remove match</Button>
    </> : <LoanExpenseReview {...review} offline={offline} selectedId={selectedId} status={status} statusMessage={statusMessage}
      onSelect={setSelectedId} onCancel={cancel} onConfirm={confirm} />}
  </Modal>;
}
