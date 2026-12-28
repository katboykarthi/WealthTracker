import { useState } from "react";
import { Modal } from "../../design-system/components/Modal";
import { Button, SelectField, TextField } from "../../design-system/components/Controls";
import { parsePaise } from "../../utils/amounts";
import { display } from "../../features/accounts/book";
import { rebalance } from "../../features/allocation/rebalance";
import { percent } from "./allocationHelpers";

export default function RebalanceDialog({ assets, currency, allocation, notes, close }) {
  const [cash, setCash] = useState("");
  const [mode, setMode] = useState("full");
  const contribution = parsePaise(cash.trim() || "0");
  const limited = mode === "cash";
  const plan = rebalance(assets, currency, allocation.draft, contribution, limited);
  const money = value => display(value, currency, currency === "INR" ? "en-IN" : "en-US");
  return <Modal title="Rebalancing preview" onDismiss={close} contentLabel="Rebalancing plan"
    actions={<Button onClick={close}>Done</Button>}>
    <div className="wt-form">
      <span className="wt-caption">{allocation.dirty ? "Uses unsaved targets." : allocation.saved
        ? "Uses saved targets." : "Uses default targets."} This preview leaves holdings and accounts unchanged.</span>
      {notes && <span className="wt-caption">{notes}</span>}
      <TextField label={"New cash (" + currency + ")"} inputMode="decimal" placeholder="0.00" value={cash}
        onChange={event => setCash(event.target.value)} />
      <SelectField label="Rebalance method" value={mode} onChange={event => setMode(event.target.value)}>
        <option value="full">Add and reduce to reach targets</option>
        <option value="cash">Add new cash only</option>
      </SelectField>
      {limited && <span className="wt-caption">New cash is split in proportion to shortfalls at the new portfolio value.
        Some categories may remain off target.</span>}
      {!plan ? <span role="alert">Check the amount. Use a nonnegative value with up to two decimals within range.</span>
        : <>
          <div className="wt-finance-preview" role="status">
            <div>Total to add <strong>{money(plan.additions)}</strong></div>
            <div>Total to reduce <span>{money(plan.reductions)}</span></div>
            <div>After rebalancing <span>{money(plan.total)}</span></div>
          </div>
          {limited && !contribution && <span className="wt-caption">Enter new cash to see additions.</span>}
          {plan.rows.map(row => <div className="wt-finance-preview" key={row.id}>
            <div>{row.label}<strong>{row.change === 0 ? "Keep" :
              (row.change > 0 ? "Add " : "Reduce ") + money(Math.abs(row.change))}</strong></div>
            <div>{money(row.current)} → {money(row.after)}</div>
            <span className="wt-caption">Projected {percent(row.after / plan.total * 100)}% · Target {row.percent}%</span>
          </div>)}
        </>}
    </div>
  </Modal>;
}
