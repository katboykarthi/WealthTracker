import { useMemo, useState } from "react";
import { Button } from "../../design-system/components/Controls";
import { Modal } from "../../design-system/components/Modal";
import { TradeCashPreview } from "../accounts/TradeAccounts";
import { display } from "../accounts/book";
import { undoTrades } from "./undoTrades";
import { undoActionBatch } from "./actions";

export default function TradeUndo({ batch, assets, goals, book, close, confirm }) {
  const [id] = useState(() => crypto.randomUUID());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const { preview, problem } = useMemo(() => {
    try { return { preview: batch.actions ? undoActionBatch(batch.actions, assets, book, id)
      : undoTrades(assets, goals, book, batch.id, id) }; }
    catch (reason) { return { problem: reason.message }; }
  }, [assets, goals, book, batch.id, batch.actions, id]);
  async function apply() {
    setBusy(true);
    try { await confirm(preview); }
    catch (reason) {
      setError(reason.code === "tracker-conflict" ? "Records changed. Review the updated amounts."
        : "Could not confirm undo. Check sync and retry.");
      setBusy(false);
    }
  }
  return <Modal title="Undo stock import?" onDismiss={busy ? undefined : close} contentLabel="Undo details" actions={<>
    <Button variant="text" disabled={busy} onClick={close}>Cancel</Button>
    <Button variant="danger" disabled={busy || !preview} onClick={apply}>Undo stock import</Button>
  </>}>
    <div className="wt-form">
      <strong>{batch.account} · {batch.count} {batch.count === 1 ? "record" : "records"}</strong>
      <span>{batch.actions ? "Restore the prior shares, cost and price. Reverse any active cash postings for these actions."
        : "Remove imported trades and reverse their cash entries. Matched manual trades keep their shares and cash entries."}</span>
      {preview && <>
        <TradeCashPreview batch={preview} />
        {[...preview.changes].map(([before, after]) => <div className="wt-finance-preview" key={JSON.stringify(before.id)}>
          <div>{before.name} <strong>{after ? before.shares + " → " + after.shares + " shares" : "Remove holding"}</strong></div>
          {after && <div>Realized gain / loss <span>{display(after.realizedMinor ?? 0, after.currency || "INR")}</span></div>}
        </div>)}
      </>}
      {(problem || error) && <span role="alert">{problem || error}</span>}
    </div>
  </Modal>;
}
