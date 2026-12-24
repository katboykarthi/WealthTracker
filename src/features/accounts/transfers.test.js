import { projectedBalances, reversal, transferPostings, validateTransfer } from "./transfers";

const unit = { currency: "INR", scale: 2 };
const move = { ...unit, from: "a", to: "b", fromRevision: 2, toRevision: 1, amountMinor: 201,
  debitDate: "2024-01-31", creditDate: "2024-02-01", reversalOf: null };
const a = { ...unit, openedOn: "2024-01-31", revision: 2, balanceMinor: 1 };
const b = { ...unit, openedOn: "2024-02-01", revision: 1, balanceMinor: -1 };

test("a transfer advances each account once and the compensating event preserves both histories", () => {
  const [debit, credit] = projectedBalances("move", move, a, b);
  expect(debit).toEqual({ balanceMinor: -200, revision: 3, lastTransfer: "move" });
  expect(credit).toEqual({ balanceMinor: 200, revision: 2, lastTransfer: "move" });
  const undo = reversal("move", move, "2024-02-29", 2, 3);
  expect(transferPostings("r-move", undo)).toMatchObject([
    { accountId: "b", amountMinor: -201, date: "2024-02-29" },
    { accountId: "a", amountMinor: 201, date: "2024-02-29" },
  ]);
  expect(projectedBalances("r-move", undo, { ...b, ...credit }, { ...a, ...debit })).toEqual([
    { balanceMinor: b.balanceMinor, revision: 3, lastTransfer: "r-move" },
    { balanceMinor: a.balanceMinor, revision: 4, lastTransfer: "r-move" },
  ]);
  expect(() => reversal("move", move, move.debitDate, 2, 3)).toThrow("Invalid reversal");
  expect(() => reversal("r-move", undo, "2024-03-01", 3, 4)).toThrow("Invalid reversal");
  expect(() => transferPostings("r-other", undo)).toThrow("identity");
});

test.each([
  { from: "b" }, { to: "other/b" }, { from: 1 }, { currency: "USD" }, { scale: 0 },
  { amountMinor: 0 }, { amountMinor: 1.1 }, { amountMinor: -1 }, { amountMinor: "1" },
  { creditDate: "2023-02-29" }, { debitDate: "2024-1-1" }, { fromRevision: -1 },
  { toRevision: Number.MAX_SAFE_INTEGER }, { reversalOf: undefined },
])("rejects malformed transfers %j", override => {
  expect(() => validateTransfer("move", { ...move, ...override })).toThrow();
});

test("original keys leave room for exactly one reversal", () => {
  const id = "a".repeat(78);
  expect(() => validateTransfer(id, move)).not.toThrow();
  expect(() => validateTransfer("r-" + id, move)).toThrow("identity");
  expect(() => validateTransfer(id + "a", move)).toThrow("identity");
  expect(() => validateTransfer("r-" + id, reversal(id, move, move.creditDate, 2, 3))).not.toThrow();
});

test("guards both revisions, posting periods, units and safe balances before writing", () => {
  for (const [source, target] of [[{ ...a, revision: 1 }, b], [a, { ...b, revision: 2 }]]) {
    expect(() => projectedBalances("move", move, source, target))
      .toThrow(expect.objectContaining({ code: "ledger-conflict" }));
  }
  expect(() => projectedBalances("move", move, { ...a, openedOn: "2024-02-01" }, b)).toThrow("mismatch");
  expect(() => projectedBalances("move", move, a, { ...b, currency: "EUR" })).toThrow("mismatch");
  expect(() => projectedBalances("move", move, a, { ...b, balanceMinor: Number.MAX_SAFE_INTEGER })).toThrow("Unsafe");
  expect(() => projectedBalances("move", move, { ...a, balanceMinor: Number.MIN_SAFE_INTEGER }, b)).toThrow("Unsafe");
});
