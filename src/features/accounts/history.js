import { equal } from "../../services/database/equal";
import { calendarDay, ledgerId } from "./identity";
import { cashCorrection, cashKey } from "./rollback";
import { reversal, transferPostings } from "./transfers";

// Overlapping pages can repeat an immutable document. A different version
// under the same key means the reader needs a fresh snapshot.
function index(documents) {
  const result = new Map();
  for (const { key, data } of documents) {
    if (!ledgerId(key) || !data || (result.has(key) && !equal(result.get(key), data))) {
      throw Error("Invalid or conflicting history record");
    }
    result.set(key, data);
  }
  return result;
}

function opening(id, account) {
  const { openedOn, openingMinor, currency, scale, revision, balanceMinor } = account;
  if (currency !== "INR" || scale !== 2 || !calendarDay(openedOn) ||
      !Number.isSafeInteger(openingMinor) || !Number.isSafeInteger(balanceMinor) ||
      !Number.isSafeInteger(revision) || revision < 0) throw Error("Invalid saved account");
  return { id, currency, scale, openedOn, openingMinor, balanceMinor: openingMinor,
    revision: 0, lastTransfer: null, entries: [] };
}

function checkSource(key, row, transfers) {
  if (!cashKey(key) || !cashKey(row.runId) || !cashKey(row.version) ||
      !Number.isSafeInteger(row.sequence) || row.sequence < 0 ||
      !calendarDay(row.through) || row.through < row.date ||
      row.currency !== "INR" || row.scale !== 2 || !Number.isSafeInteger(row.amountMinor) || !row.amountMinor) {
    throw Error("Invalid cash source");
  }
  if (row.kind !== "transfer") {
    if (row.transferId !== null || (row.amountMinor > 0 ? !["income", "refund"].includes(row.kind) : row.kind !== "expense")) {
      throw Error("Invalid cash direction");
    }
    return;
  }
  const transfer = transfers.get(row.transferId);
  const debit = row.amountMinor < 0;
  if (!transfer || transfer.reversalOf !== null ||
      key !== (debit ? transfer.debitSource : transfer.creditSource) ||
      row.accountId !== (debit ? transfer.from : transfer.to) ||
      row.date !== (debit ? transfer.debitDate : transfer.creditDate) ||
      row.revision !== (debit ? transfer.fromRevision : transfer.toRevision) ||
      Math.abs(row.amountMinor) !== transfer.amountMinor) throw Error("Missing or changed transfer");
}

function checkTransfer(id, transfer, transfers, sources) {
  const { debitSource, creditSource, reversalOf, createdAt, ...fields } = transfer;
  if (debitSource !== undefined || creditSource !== undefined) {
    const debit = sources.get(debitSource);
    const credit = sources.get(creditSource);
    if (debitSource === creditSource || debit?.transferId !== id || credit?.transferId !== id ||
        debit.runId !== credit.runId || debit.sequence !== credit.sequence || debit.through !== credit.through) {
      throw Error("Incomplete transfer sources");
    }
  }
  if (reversalOf === null) return;
  const original = transfers.get(reversalOf);
  if (!original || transfer.fromRevision <= original.toRevision || transfer.toRevision <= original.fromRevision ||
      !equal({ ...fields, reversalOf }, reversal(reversalOf, original, transfer.debitDate,
        transfer.fromRevision, transfer.toRevision))) throw Error("Missing or invalid reversed transfer");
}

// Rebuild the whole owner ledger. Dates describe statement activity, while
// revisions determine the order of writes (including backdated corrections).
export function rebuildAccountHistory(documents) {
  return rebuildLedger(documents).history;
}

export function rebuildLedger(documents) {
  const accounts = index(documents.accounts);
  const sources = index(documents.sources);
  const transfers = index(documents.transfers);
  const corrections = index(documents.corrections);
  const states = new Map();
  for (const [id, account] of accounts) {
    states.set(id, { current: opening(id, account), pending: new Map() });
  }

  // A transfer must be next in both accounts at once. Waiting for both
  // revisions also detects contradictory orders across multiple accounts.
  function schedule(legs) {
    for (const { accountId, revision, date } of legs) {
      const state = states.get(accountId);
      if (!state || !calendarDay(date) || date < state.current.openedOn) throw Error("Invalid account or posting day");
      if (!Number.isSafeInteger(revision) || revision < 0 || revision >= accounts.get(accountId).revision ||
          state.pending.has(revision)) throw Error("Invalid or repeated history revision");
      state.pending.set(revision, legs);
    }
  }

  for (const [id, source] of sources) {
    checkSource(id, source, transfers);
    if (source.kind === "transfer") continue; // Only the transfer event moves money.
    const { accountId, revision, date, amountMinor, kind } = source;
    schedule([{ id, accountId, revision, date, amountMinor, kind }]);
  }
  for (const [id, transfer] of transfers) {
    const postings = transferPostings(id, transfer);
    checkTransfer(id, transfer, transfers, sources);
    schedule(postings.map((posting, i) => ({ ...posting,
      kind: transfer.reversalOf ? "reversal" : "transfer",
      otherAccountId: i ? transfer.from : transfer.to,
      revision: i ? transfer.toRevision : transfer.fromRevision })));
  }
  for (const [id, correction] of corrections) {
    const { accountId, revision, date, amountMinor } = correction;
    if (!sources.has(id)) throw Error("Missing corrected source");
    schedule([{ id, accountId, revision, date, amountMinor, kind: "correction" }]);
  }

  const queue = [...states.values()];
  const independent = [];
  for (const state of queue) {
    const legs = state.pending.get(state.current.revision);
    if (!legs || legs.some(leg => states.get(leg.accountId).current.revision !== leg.revision)) continue;
    if (legs.length === 2) {
      const id = legs[0].id;
      const event = transfers.get(id);
      // Both the imported transfer and its compensation belong to the
      // migration. Carry only independent activity, in account revision order.
      if (!transfers.get(event.reversalOf ?? id).debitSource) independent.push({ id, event });
    }
    for (const leg of legs) {
      const { id, accountId, kind, amountMinor, date, revision, otherAccountId } = leg;
      const next = states.get(accountId);
      const current = next.current;
      if (kind === "correction") {
        const { event } = cashCorrection(id, sources.get(id), date, current, revision);
        const { createdAt, ...saved } = corrections.get(id);
        if (!equal(event, saved)) throw Error("Changed cash correction");
        current.lastCorrection = id;
      } else if (otherAccountId) current.lastTransfer = id;
      else current.lastCash = id;
      current.balanceMinor += amountMinor;
      if (!Number.isSafeInteger(current.balanceMinor)) throw Error("Unsafe history balance");
      current.revision++;
      current.entries.push({ id, kind, date, amountMinor, revision: current.revision,
        balanceMinor: current.balanceMinor, ...(otherAccountId && { otherAccountId }) });
      queue.push(next);
    }
  }
  const result = [];
  for (const { current } of states.values()) {
    const saved = accounts.get(current.id);
    if (current.revision !== saved.revision) throw Error("Incomplete or inconsistent account history");
    if (["balanceMinor", "lastTransfer", "lastCorrection", "lastCash"].some(field => current[field] !== saved[field])) {
      throw Error("Saved account does not match history");
    }
    result.push(current);
  }
  return { history: result.sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0), independent };
}
