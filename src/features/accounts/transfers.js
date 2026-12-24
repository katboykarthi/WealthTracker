import { calendarDay, ledgerId, transferId } from "./identity";

function checkRevision(value) {
  return Number.isSafeInteger(value) && value >= 0 && value < Number.MAX_SAFE_INTEGER;
}

export function validateTransfer(id, transfer) {
  const { from, to, currency, scale, amountMinor, debitDate, creditDate,
    fromRevision, toRevision, reversalOf } = transfer;
  if (!ledgerId(from) || !ledgerId(to) || from === to) throw Error("Invalid transfer accounts");
  if (reversalOf === null ? !transferId(id) : !transferId(reversalOf) || id !== "r-" + reversalOf) {
    throw Error("Invalid transfer identity");
  }
  if (!(currency === "INR" && scale === 2 && Number.isSafeInteger(amountMinor) && amountMinor > 0)) {
    throw Error("Invalid transfer amount or unit");
  }
  if (!calendarDay(debitDate) || !calendarDay(creditDate)) throw Error("Invalid posting day");
  if (!checkRevision(fromRevision) || !checkRevision(toRevision)) throw Error("Invalid account revision");
}

// An immutable transfer represents the two opposite postings together.
export function transferPostings(id, transfer) {
  validateTransfer(id, transfer);
  const { from, to, currency, scale, amountMinor, debitDate, creditDate } = transfer;
  const base = { id, transferId: id, kind: "transfer", currency, scale };
  return [
    { ...base, accountId: from, date: debitDate, amountMinor: -amountMinor },
    { ...base, accountId: to, date: creditDate, amountMinor },
  ];
}

export function projectedBalances(id, transfer, source, target) {
  const postings = transferPostings(id, transfer);
  return postings.map((posting, index) => {
    const account = index === 0 ? source : target;
    if (account.revision !== (index === 0 ? transfer.fromRevision : transfer.toRevision)) {
      throw Object.assign(Error("Review the latest account balances"), { code: "ledger-conflict" });
    }
    if (account.currency !== transfer.currency || account.scale !== transfer.scale ||
        !calendarDay(account.openedOn) || posting.date < account.openedOn) throw Error("Account mismatch");
    const balanceMinor = account.balanceMinor + posting.amountMinor;
    if (!Number.isSafeInteger(account.balanceMinor) || !Number.isSafeInteger(balanceMinor)) throw Error("Unsafe balance");
    return { balanceMinor, revision: account.revision + 1, lastTransfer: id };
  });
}

export function reversal(originalId, original, day, fromRevision, toRevision) {
  validateTransfer(originalId, original);
  if (original.reversalOf !== null || !calendarDay(day) || day < original.creditDate || day < original.debitDate) {
    throw Error("Invalid reversal");
  }
  const result = { from: original.to, to: original.from, currency: original.currency, scale: original.scale,
    amountMinor: original.amountMinor, debitDate: day, creditDate: day, fromRevision, toRevision, reversalOf: originalId };
  validateTransfer("r-" + originalId, result);
  return result;
}
