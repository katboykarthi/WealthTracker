import { Button } from "../../design-system/components/Controls";
import { Modal } from "../../design-system/components/Modal";
import { display } from "./book";
import { cashComparison } from "./compareCash";

export function CashComparison({ account, holdings, close }) {
  const rows = cashComparison(account, holdings);
  const label = value => Number.isSafeInteger(value) ? display(value || 0, account.currency) : "Review amount";
  return <Modal title={"Compare cash / " + account.name} onDismiss={close}>
    <p>Account balance <strong>{label(account.balance)}</strong></p>
    <p>Net worth uses recorded cash assets. This account is tracked separately. Matching amounts alone cannot identify the same money.</p>
    {!rows ? <p>Comparison requires an active account with a two-decimal currency.</p>
      : !rows.length ? <p>No cash assets recorded in {account.currency}.</p>
        : <ul aria-label="Cash assets in the same currency">{rows.map((row, index) =>
          <li key={index}>
            <strong>{row.name} / {label(row.value)}</strong>
            <p>{row.difference === null ? "Check the asset identifier and value before comparing."
              : row.difference === 0 ? "Same amount" : "Account minus asset / " + label(row.difference)}</p>
          </li>)}</ul>}
    <Button onClick={close}>Close comparison</Button>
  </Modal>;
}
