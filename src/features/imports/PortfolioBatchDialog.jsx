import { useRef, useState } from "react";
import { Modal } from "../../design-system/components/Modal";
import { useOffline } from "../../hooks/useOffline";
import { BatchActivityReviewPanel } from "../../workflow-ui/planning-tools/BatchActivityReviewPanel";
import { reviewPortfolioRows } from "./portfolioBatch";

export function PortfolioBatchDialog({ holdings, incomes, currency, save, close }) {
  const [mode, setMode] = useState("trades");
  const [text, setText] = useState("");
  const [review, setReview] = useState(null);
  const [status, setStatus] = useState("idle");
  const [message, setMessage] = useState("");
  const offline = useOffline();
  const posting = useRef(false);
  const rows = review?.rows ?? [];
  function reset(value) {
    setText(value);
    setReview(null);
    setStatus("idle");
    setMessage("");
  }
  function parse() {
    try {
      const next = reviewPortfolioRows(mode, text, holdings, incomes, currency);
      setReview({ rows: next, mode, holdings, reviewedIncomes: incomes });
      setStatus("idle");
      setMessage("");
    } catch (error) {
      setReview(null);
      setStatus("error");
      setMessage(error.message);
    }
  }
  function select(selected, id) {
    setStatus("idle");
    setMessage("");
    setReview({ ...review, rows: rows.map(row => row.state === "ready" && (!id || row.id === id)
      ? { ...row, selected } : row) });
  }
  async function confirm() {
    if (posting.current || !navigator.onLine || !review || status === "stale") return;
    posting.current = true;
    setStatus("pending");
    try {
      await save({ portfolioBatch: review });
      close();
    } catch (error) {
      const stale = error.code === "tracker-conflict" || error.code === "batch-stale";
      setStatus(stale ? "stale" : "error");
      setMessage(stale ? "Close and review the latest records before posting."
        : error.code === "book-invalid" || error.code === "batch-invalid" ? error.message
          : "Save unconfirmed. Retry the same selection or reload to check your records.");
    } finally {
      posting.current = false;
    }
  }
  return <Modal wide title={"Batch activity / " + currency} onDismiss={posting.current ? undefined : close}>
    <p>Use exact stock names in {currency}. Paste up to 100 comma-separated rows without headings.
      Use YYYY-MM-DD dates and enter trades in order. No account postings are created.</p>
    <p>{mode === "trades" ? "Date, buy or sell, holding, quantity, price, fee. Amounts shown exclude fees."
      : "Date, holding, amount, currency. Only stocks with a dated purchase qualify."}</p>
    <BatchActivityReviewPanel mode={mode} onChangeMode={next => { if (next !== mode) { setMode(next); reset(""); } }}
      pasteText={text} onChangePasteText={reset} onParse={parse} rows={rows} status={status}
      statusMessage={message} offline={offline} onToggleRow={(id, checked) => select(checked, id)}
      onSelectReady={() => select(true)} onClearSelection={() => select(false)}
      onConfirm={confirm} onCancel={close} />
  </Modal>;
}
