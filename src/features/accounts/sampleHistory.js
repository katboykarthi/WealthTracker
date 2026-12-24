import { rebuildAccountHistory } from "./history";
import { sourceKey, transferFromReview } from "./mapping";
import { reversal } from "./transfers";

// Extend the two fictional January statements with three February events.
// The independently supplied final balances include the removed refund.
export function sampleHistory(review, statements, rows) {
  // Fixed identifiers belong only to this offline fixture. It never creates
  // a migration plan or computes persistent keys for real records.
  const pair = transferFromReview(review, "savings", new Map([["everyday", 3], ["reserve", 0]]));
  const names = new Map(rows.map(({ group, row }) => [sourceKey(group, row), row.name]));
  const labels = new Map();
  const dates = [...new Set(review.entries.map(entry => entry.date))].sort();
  const sources = review.entries.map(({ id, ...entry }, i) => {
    const key = String(i + 1).repeat(64);
    labels.set(key, names.get(id));
    // The six records in this fixture have five distinct posting days.
    const sequence = dates.indexOf(entry.date);
    return { key, data: { ...entry, transferId: entry.transferId ?? null, sequence,
      revision: entry.accountId === "reserve" ? 0 : sequence,
      runId: "a".repeat(64), version: "b".repeat(64), through: "2026-01-31" } };
  });
  const refund = sources.find(link => link.data.kind === "refund");
  const lastCash = sources.find(link => link.data.revision === 4);
  const debitSource = sources.find(link => link.data.transferId && link.data.amountMinor < 0).key;
  const creditSource = sources.find(link => link.data.transferId && link.data.amountMinor > 0).key;
  const unit = { currency: "INR", scale: 2 };
  const manual = { ...unit, from: "reserve", to: "everyday", amountMinor: 75000,
    debitDate: "2026-02-01", creditDate: "2026-02-01", fromRevision: 1, toRevision: 5, reversalOf: null };
  const transfers = [
    { key: "savings", data: { ...pair, debitSource, creditSource } },
    { key: "manual", data: manual },
    { key: "r-manual", data: reversal("manual", manual, "2026-02-03", 7, 2) },
  ];
  const corrections = [{ key: refund.key, data: { ...unit, accountId: "everyday", date: "2026-02-02",
    amountMinor: -refund.data.amountMinor, revision: 6 } }];
  const accounts = statements.map(({ id, from, openingMinor }) => ({
    key: id, data: { ...unit, openedOn: from, openingMinor, lastTransfer: "r-manual",
      ...(id === "everyday"
        ? { balanceMinor: 5465000, revision: 8, lastCash: lastCash.key, lastCorrection: refund.key }
        : { balanceMinor: 8500000, revision: 3 }) },
  }));
  return { balances: rebuildAccountHistory({ accounts, sources, transfers, corrections }), labels };
}
