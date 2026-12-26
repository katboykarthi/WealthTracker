import { display, earliestReversalDay, minor, readBook } from "./book";
import { quote } from "./fx";
import { localDay } from "../wealth/calendar";
import { equal } from "../../services/database/equal";

// Calculate both steps against the same reviewed book. Never publish the intermediate reversal.
export function previewTransferCorrection(book, reversal, replacement, today = localDay()) {
  if (reversal.date > today || earliestReversalDay(replacement) > today) {
    throw Error("Posting dates cannot be in the future.");
  }
  const original = book.events.find(row => row.id === reversal.original);
  if (original?.kind !== "transfer" || reversal.kind !== "undo" || replacement.kind !== "transfer") {
    throw Error("Choose a transfer and review both replacement amounts.");
  }
  const { id: originalId, ...oldTerms } = original;
  const { id: replacementId, ...newTerms } = replacement;
  if (originalId === replacementId || equal({ creditDate: original.date, ...oldTerms },
    { creditDate: replacement.date, ...newTerms })) {
    throw Error("Use a new transfer ID and change at least one detail.");
  }
  const before = readBook(book);
  const accountBook = { ...book, events: [...book.events, reversal, replacement] };
  const after = readBook(accountBook);
  const affected = new Set([original.account, original.to, replacement.account, replacement.to]);
  const balances = Array.from(affected, id => {
    const { name, balance, currency } = before.accounts.get(id);
    return { id, name, currency, before: balance, after: after.accounts.get(id).balance };
  });
  return { original, reversal, replacement, balances, accountBook };
}

export function correctionDraft(original, accounts, today = localDay()) {
  const from = accounts.get(original.account).currency;
  const to = accounts.get(original.to).currency;
  return {
    fromAccountId: original.account, toAccountId: original.to, note: original.note,
    date: original.date, creditDate: original.creditDate ?? original.date, reversalDate: today,
    amount: display(original.value, from).split(" ")[1],
    receivedAmount: display(original.received, to).split(" ")[1],
    exchangeRate: original.fx?.rate ?? "", rateDate: original.fx?.date ?? "", rateSource: original.fx?.source ?? "",
  };
}

export function buildCorrection(book, original, draft, undoId, transferId) {
  const { accounts } = readBook(book);
  const { fromAccountId: account, toAccountId: to, date, creditDate, reversalDate } = draft;
  const source = accounts.get(account)?.currency;
  const target = accounts.get(to)?.currency;
  if (!source || !target || account === to) throw Error("Choose two different accounts.");
  const value = minor(draft.amount, source);
  const received = source === target ? value : minor(draft.receivedAmount, target);
  const replacement = { kind: "transfer", id: transferId, account, to, date, creditDate, value, received,
    note: draft.note.trim() };
  if (source !== target) {
    if (draft.exchangeRate.trim()) {
      replacement.fx = quote(value, source, target, draft.exchangeRate.trim(), draft.rateSource,
        draft.rateDate, earliestReversalDay(replacement));
    } else if (draft.rateSource.trim() || draft.rateDate) {
      throw Error("Enter the reference rate or clear its source and date.");
    }
  }
  const reversal = { kind: "undo", original: original.id, id: undoId, date: reversalDate };
  return previewTransferCorrection(book, reversal, replacement);
}
