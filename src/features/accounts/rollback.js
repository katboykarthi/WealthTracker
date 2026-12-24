import { calendarDay, ledgerId, transferId } from "./identity";

export function cashKey(value) {
  return typeof value === "string" && /^[a-f0-9]{64}$/.test(value);
}

function validPosting(row, day) {
  return ledgerId(row.accountId) && row.currency === "INR" && row.scale === 2 &&
    calendarDay(row.date) && calendarDay(day) && row.date <= day &&
    Number.isSafeInteger(row.amountMinor) && row.amountMinor !== 0;
}

// A correction offsets one immutable source against today's balance. Never
// restore a previously observed balance over intervening account activity.
export function cashCorrection(key, row, day, account, revision) {
  if (!cashKey(key) || !validPosting(row, day) || row.transferId !== null ||
      (row.amountMinor > 0 ? !["income", "refund"].includes(row.kind) : row.kind !== "expense")) {
    throw Error("Invalid cash correction");
  }
  if (account.revision !== revision || !Number.isSafeInteger(row.revision) || row.revision < 0 ||
      !Number.isSafeInteger(revision) || revision <= row.revision ||
      !Number.isSafeInteger(revision + 1)) {
    throw Object.assign(Error("Review the current account revision"), { code: "ledger-conflict" });
  }
  const balanceMinor = account.balanceMinor - row.amountMinor;
  if (account.currency !== row.currency || account.scale !== row.scale ||
      !Number.isSafeInteger(account.balanceMinor) || !Number.isSafeInteger(balanceMinor)) {
    throw Error("Invalid correction balance");
  }
  return {
    event: { accountId: row.accountId, currency: row.currency, scale: row.scale,
      amountMinor: -row.amountMinor, date: day, revision },
    update: { balanceMinor, revision: revision + 1, lastCorrection: key },
  };
}

// Only committed sources participate. A transfer always contributes one
// step even when its two rows have different dates. Gaps can occur when a
// device completed steps for independent accounts before an interruption.
export function rollbackSteps(runId, day, stored) {
  if (!cashKey(runId) || !calendarDay(day) || !stored.length) throw Error("Invalid rollback scope");
  const groups = new Map();
  const keys = new Set();
  const transfers = new Set();
  for (const { key, data } of stored) {
    if (!cashKey(key) || keys.has(key) || data.runId !== runId || !validPosting(data, day) ||
        !Number.isSafeInteger(data.sequence) || data.sequence < 0) throw Error("Invalid rollback source");
    keys.add(key);
    if (!groups.has(data.sequence)) groups.set(data.sequence, []);
    groups.get(data.sequence).push({ key, data });
  }
  const steps = [];
  for (const sequence of [...groups.keys()].sort((a, b) => b - a)) {
    const entries = groups.get(sequence);
    const [first, second] = entries.sort((a, b) => a.data.amountMinor - b.data.amountMinor);
    const row = first.data;
    if (row.kind !== "transfer") {
      if (entries.length !== 1 || row.transferId !== null ||
          (row.amountMinor > 0 ? !["income", "refund"].includes(row.kind) : row.kind !== "expense")) {
        throw Error("Invalid ordinary posting");
      }
      steps.push({ sequence, key: first.key });
      continue;
    }
    const id = row.transferId;
    if (entries.length !== 2 || !transferId(id) || transfers.has(id) ||
        second.data.kind !== "transfer" || second.data.transferId !== id ||
        row.accountId === second.data.accountId || row.amountMinor !== -second.data.amountMinor) {
      throw Error("Invalid rollback pair");
    }
    transfers.add(id);
    steps.push({ sequence, transferId: id, debitSource: first.key, creditSource: second.key });
  }
  return steps;
}
