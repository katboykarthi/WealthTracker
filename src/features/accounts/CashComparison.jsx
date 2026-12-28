import { CashOverlapComparison } from "../../workflow-ui/portfolio-review/CashOverlapComparison";
import { Modal } from "../../design-system/components/Modal";
import { displayAccount as display } from "./book";
import { cashReview } from "./compareCash";

export function CashComparison({ account, holdings, close }) {
  const balance = Number.isSafeInteger(account.balance) ? display(account.balance, account.currency) : "Review amount";
  return <Modal wide title={"Compare cash / " + account.name} onDismiss={close}>
    <CashOverlapComparison accountName={account.name} currency={account.currency}
      ledgerBalanceLabel={balance} comparison={cashReview(account, holdings)} />
  </Modal>;
}
