import { runTransaction, serverTimestamp } from "firebase/firestore";
import { emptyBook } from "../../features/accounts/book";
import { changeLoanMatch } from "../../features/wealth/loanExpenseReview";
import { checkImportCapacity } from "./capacity";
import { equal } from "./equal";

export function saveLoanMatch(db, ref, reviewed, action, active) {
  const liabilities = changeLoanMatch(reviewed, action);
  return runTransaction(db, async tx => {
    const snapshot = await tx.get(ref);
    const data = snapshot.data();
    if (!active() || !snapshot.exists() || !equal(data.expenses ?? [], reviewed.expenses) ||
        !equal(data.accountBook ?? emptyBook, reviewed.accountBook) ||
        !(equal(data.liabilities, reviewed.liabilities) || equal(data.liabilities, liabilities))) {
      throw Object.assign(Error("Records changed. Reload and review the payment."), { code: "match-stale" });
    }
    if (!equal(data.liabilities, liabilities)) {
      checkImportCapacity(ref.path ?? ref, data, { liabilities });
      tx.update(ref, { liabilities, updatedAt: serverTimestamp() });
    }
    return liabilities;
  });
}
