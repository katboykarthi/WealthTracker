import { rebuildAccountHistory } from "./history";

const unit = { currency: "INR", scale: 2 };
const openedOn = "2026-01-01";
const salary = "a".repeat(64);
const debit = "b".repeat(64);
const credit = "c".repeat(64);
const base = { ...unit, runId: "e".repeat(64), version: "f".repeat(64), through: "2026-02-01" };
function fixture() {
  const transfer = { ...unit, amountMinor: 300, debitDate: "2026-01-31", creditDate: "2026-02-01",
    from: "a", to: "b", fromRevision: 1, toRevision: 0, reversalOf: null };
  return {
    accounts: [
      { key: "a", data: { ...unit, openedOn, openingMinor: 50, revision: 5, balanceMinor: 75,
        lastCash: salary, lastTransfer: "r-move", lastCorrection: salary } },
      { key: "b", data: { ...unit, openedOn, openingMinor: -100, revision: 3, balanceMinor: -125, lastTransfer: "r-move" } },
    ],
    sources: [
      { key: salary, data: { ...base, kind: "income", accountId: "a", transferId: null, amountMinor: 1000,
        revision: 0, sequence: 0, date: openedOn } },
      { key: debit, data: { ...base, kind: "transfer", accountId: "a", transferId: "move", amountMinor: -300,
        revision: 1, sequence: 1, date: transfer.debitDate } },
      { key: credit, data: { ...base, kind: "transfer", accountId: "b", transferId: "move", amountMinor: 300,
        revision: 0, sequence: 1, date: transfer.creditDate } },
    ],
    transfers: [
      { key: "move", data: { ...transfer, debitSource: debit, creditSource: credit } },
      { key: "manual", data: { ...transfer, from: "b", to: "a", amountMinor: 25, fromRevision: 1, toRevision: 2 } },
      { key: "r-move", data: { ...transfer, from: "b", to: "a", fromRevision: 2, toRevision: 4,
        reversalOf: "move", debitDate: "2026-02-02", creditDate: "2026-02-02" } },
    ],
    corrections: [{ key: salary, data: { ...unit, accountId: "a", date: "2026-01-05", revision: 3, amountMinor: -1000 } }],
  };
}

test("linked transfers count once, manual transfers survive correction and reversal", () => {
  const [a, b] = rebuildAccountHistory(fixture());
  expect(a.entries.map(row => row.kind)).toEqual(["income", "transfer", "transfer", "correction", "reversal"]);
  expect(a.entries.map(row => row.balanceMinor)).toEqual([1050, 750, 775, -225, 75]);
  expect(b.entries.map(row => row.balanceMinor)).toEqual([200, 175, -125]);
  expect(a.entries[1]).toMatchObject({ otherAccountId: "b", date: "2026-01-31", amountMinor: -300 });
  expect(b.entries[0]).toMatchObject({ otherAccountId: "a", date: "2026-02-01", amountMinor: 300 });
  expect(a.entries[3]).toMatchObject({ date: "2026-01-05", revision: 4 });
});

test("reordered and overlapping pages replay identically without mutating input", () => {
  const input = fixture();
  const replay = Object.fromEntries(Object.entries(input).map(([k, rows]) => [k, [...rows, ...rows].reverse()]));
  expect(rebuildAccountHistory(replay)).toEqual(rebuildAccountHistory(input));
  expect(rebuildAccountHistory(input)).toEqual(rebuildAccountHistory(fixture()));
  expect(input).toEqual(fixture());
});

test("empty history keeps the signed opening balance", () => {
  const data = { ...unit, openedOn, openingMinor: -5, balanceMinor: -5, revision: 0, lastTransfer: null };
  const empty = { sources: [], transfers: [], corrections: [] };
  expect(rebuildAccountHistory({ ...empty, accounts: [{ key: "a", data }] })).toMatchObject([
    { id: "a", balanceMinor: -5, entries: [] },
  ]);
  expect(rebuildAccountHistory({ ...empty, accounts: [] })).toEqual([]);
});

test.each([
  ["lost cash", d => d.sources.shift()],
  ["missing manual transfer", d => d.transfers.splice(1, 1)],
  ["lost linked transfer", d => d.transfers.shift()],
  ["lost correction", d => d.corrections.pop()],
  ["lost reversal", d => d.transfers.pop()],
  ["missing source leg", d => d.sources.pop()],
  ["half-linked pair", d => { delete d.transfers[0].data.creditSource; }],
  ["different runs", d => { d.sources[2].data.runId = "1".repeat(64); }],
  ["different steps", d => { d.sources[1].data.sequence++; }],
  ["edited source date", d => { d.sources[2].data.date = openedOn; }],
  ["changed credit", d => { d.sources[2].data.amountMinor++; }],
  ["changed reversal", d => { d.transfers[2].data.amountMinor++; }],
  ["early reversal", d => { d.transfers[2].data.debitDate = openedOn; }],
  ["wrong correction", d => { d.corrections[0].data.amountMinor++; }],
  ["different correction unit", d => { d.corrections[0].data.currency = "USD"; }],
  ["cash before opening", d => { d.accounts[0].data.openedOn = "2026-01-02"; }],
  ["wrong direction", d => { d.sources[0].data.kind = "expense"; }],
  ["unsafe intermediate sum", d => { d.accounts[0].data.openingMinor = Number.MAX_SAFE_INTEGER; }],
  ["unsupported unit", d => { d.sources[0].data.scale = 3; }],
  ["repeated revision", d => { d.sources[0].data.revision = 1; }],
  ["contradictory transfer order", d => {
    d.transfers[0].data.toRevision = d.sources[2].data.revision = 1;
    d.transfers[1].data.fromRevision = 0;
  }],
  ["missing account", d => d.accounts.pop()],
  ["stale account revision", d => { d.accounts[0].data.revision++; }],
  ["stale balance", d => { d.accounts[1].data.balanceMinor++; }],
  ["wrong last event", d => { d.accounts[1].data.lastTransfer = "manual"; }],
  ["changed replay", d => d.sources.push({ key: debit, data: { ...d.sources[1].data, amountMinor: -2 } })],
])("rejects %s before returning balances", (_, change) => {
  const input = fixture();
  change(input);
  expect(() => rebuildAccountHistory(input)).toThrow();
});
