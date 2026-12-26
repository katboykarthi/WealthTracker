import { availableCash, cashKey, display, readBook } from "../accounts/book";
import { uniqueAssetIds } from "./identity";
import { validatePaymentHistory } from "./payments";

// Only review recorded payments. An equal amount does not establish a match.
export function loanExpenseReview({ liabilities, expenses, accountBook }, loanId, paymentId, usedKeys) {
  if (!uniqueAssetIds(liabilities).has(loanId)) throw Error("Review the loan identity.");
  const loan = liabilities.find(item => item.id === loanId);
  const payment = validatePaymentHistory(loan).find(item => item.id === paymentId);
  if (!payment || !["payment", "prepayment"].includes(payment.kind)) throw Error("Select a recorded repayment.");
  const { date, principal, interest, fee, currency } = payment;
  const total = principal + interest + fee;
  const sources = availableCash({ expenses });
  const ledger = readBook(accountBook);
  const candidates = [];
  for (const entry of expenses) {
    if (!entry) continue;
    const id = cashKey("expenses", entry.id);
    const source = sources.get(id);
    if (!source || source.date !== date || source.currency !== currency || source.value !== -total ||
        (entry.month && entry.month !== date.slice(0, 7))) continue;
    const account = ledger.accounts.get(ledger.linked.get(id)?.account);
    const disabled = usedKeys.has(id);
    candidates.push({ id, name: entry.name, date, amountLabel: display(total, currency),
      accountLabel: account?.name || entry.statement?.account || "Unlinked",
      reference: entry.statement?.reference || "", disabled,
      reason: disabled ? "Already matched to another payment." : "" });
  }
  return { loanName: loan.name, paymentDate: date, principalLabel: display(principal, currency),
    interestLabel: display(interest, currency), feeLabel: display(fee, currency),
    totalLabel: display(total, currency), candidates, selectedId: "" };
}

export function hasMatch(loan) {
  return Array.isArray(loan?.payments) && loan.payments.some(row => row && Object.hasOwn(row, "expenseKey"));
}

function check(ok) {
  if (!ok) throw Object.assign(Error("Review the loan payment and its matched expense."), { code: "match-invalid" });
}

// Index by typed cash identity. A single expense cannot settle two different payments.
export function loanMatches({ liabilities = [], expenses = [] }) {
  const matches = new Map();
  const loans = liabilities.filter(hasMatch);
  if (!loans.length) return matches;
  const unique = uniqueAssetIds(liabilities);
  const sources = availableCash({ expenses });
  const entries = new Map(expenses.map(row => [cashKey("expenses", row?.id), row]));
  for (const loan of loans) {
    check(unique.has(loan.id));
    for (const payment of validatePaymentHistory(loan)) {
      const key = payment.expenseKey;
      if (!key) continue;
      const source = sources.get(key);
      const entry = entries.get(key);
      check(!matches.has(key) && source && source.date === payment.date && source.currency === payment.currency &&
        source.value === -(payment.principal + payment.interest + payment.fee) &&
        (!entry.month || entry.month === payment.date.slice(0, 7)));
      matches.set(key, { loanId: loan.id, paymentId: payment.id });
    }
  }
  return matches;
}

export function changeLoanMatch(profile, { loanId, paymentId, expenseKey, remove = false }) {
  const matches = loanMatches(profile);
  const review = loanExpenseReview(profile, loanId, paymentId, matches);
  const loan = profile.liabilities.find(item => item.id === loanId);
  const payment = loan.payments.find(item => item.id === paymentId);
  if (remove) check(expenseKey && payment.expenseKey === expenseKey);
  else check(!payment.expenseKey && review.candidates.some(row => !row.disabled && row.id === expenseKey));
  const updated = { ...payment };
  if (remove) delete updated.expenseKey;
  else updated.expenseKey = expenseKey;
  const payments = loan.payments.map(item => item === payment ? updated : item);
  const liabilities = profile.liabilities.map(item => item === loan ? { ...loan, payments } : item);
  loanMatches({ ...profile, liabilities });
  return liabilities;
}
