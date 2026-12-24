import { useState } from "react";
import { Button, ChoiceGroup, TextField } from "../../design-system/components/Controls";
import { Modal } from "../../design-system/components/Modal";
import { formatBalance } from "../../utils/formatting";
import { adjustGoal, localDay, validEvent } from "./contributions";

export function SavingsHistory({ goal }) {
  if (goal?.savingsEvents === undefined) return null;
  if (!Array.isArray(goal.savingsEvents) || !goal.savingsEvents.every(validEvent)) {
    return <span role="alert">The contribution history contains an unreadable change.</span>;
  }
  return (
    <details>
      <summary className="wt-history-toggle">Contribution history ({goal.savingsEvents.length})</summary>
      <p className="wt-caption">Newest recordings first. Each balance is the amount just after that change.
        Editing the balance directly leaves these entries unchanged.</p>
      <ol className="wt-delete-list">
        {goal.savingsEvents.slice().reverse().map((event, index) => (
          <li key={index}>
            {event.date} · {formatBalance(event.amountMinor / 100, event.currency, true)}
            <span className="wt-caption">Balance {formatBalance(event.balanceMinor / 100, event.currency)}</span>
          </li>
        ))}
      </ol>
    </details>
  );
}

export function SavingsDialog({ goal, currency, onSave, close }) {
  const [id] = useState(() => crypto.randomUUID());
  const [direction, setDirection] = useState("add");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(localDay);
  const { error, updated } = adjustGoal(goal, { direction, amount, date, id, currency });
  return (
    <Modal title="Update savings" onDismiss={close}>
      <form className="wt-form" onSubmit={event => {
        event.preventDefault();
        if (updated) onSave(updated);
      }}>
        <strong>{goal.name} · {formatBalance(goal.manualCurrent ?? goal.current ?? 0, currency)}</strong>
        <span className="wt-caption">Only this goal changes. Record account transfers separately.
          Income, expenses and net worth stay the same.</span>
        <ChoiceGroup label="Change" value={direction} onChange={setDirection}
          options={[{ id: "add", label: "Contribute" }, { id: "withdraw", label: "Withdraw" }]} />
        <TextField label={"Amount (" + currency + ")"} value={amount} inputMode="decimal" required
          onChange={event => setAmount(event.target.value)} />
        <TextField label="Date" type="date" value={date} max={localDay()} required
          onChange={event => setDate(event.target.value)} />
        {updated && <strong role="status">New balance {formatBalance(updated.current, currency)}</strong>}
        {amount && error && <span className="wt-loss" role="alert">{error}</span>}
        <SavingsHistory goal={goal} />
        <div className="wt-form-actions">
          <Button variant="text" onClick={close}>Cancel</Button>
          <Button disabled={!updated} type="submit">Record change</Button>
        </div>
      </form>
    </Modal>
  );
}
