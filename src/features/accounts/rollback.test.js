import { cashCorrection, rollbackSteps } from "./rollback";

const runId = "a".repeat(64);
const day = "2024-02-29";
const unit = { currency: "INR", scale: 2 };
const account = { ...unit, revision: 3, balanceMinor: 75 };
const income = { ...unit, runId, accountId: "a", amountMinor: 100, date: "2024-01-30", revision: 0,
  sequence: 0, kind: "income", transferId: null };
const key = "0".repeat(64);
const ordinary = { key, data: income };
const debit = { key: "1".repeat(64), data: { ...income, kind: "transfer", transferId: "pair",
  sequence: 3, amountMinor: -80, date: "2024-01-31" } };
const credit = { key: "2".repeat(64), data: { ...debit.data, accountId: "b", amountMinor: 80, date: "2024-02-01" } };

test.each([["income", 100], ["refund", 100], ["expense", -100]])(
  "correcting %s applies only its offset to the latest balance", (kind, amountMinor) => {
    const source = { ...income, kind, amountMinor };
    expect(cashCorrection(key, source, day, account, 3)).toEqual({
      event: { ...unit, accountId: "a", amountMinor: -amountMinor, date: day, revision: 3 },
      update: { balanceMinor: 75 - amountMinor, revision: 4, lastCorrection: key },
    });
    expect(source.amountMinor).toBe(amountMinor);
    expect(account.balanceMinor).toBe(75);
  });

test.each([{ amountMinor: 0 }, { amountMinor: -1 }, { kind: "expense" }, { kind: "transfer" },
  { transferId: "pair" }, { currency: "EUR" }, { scale: 0 }, { date: "2024-03-01" }, { date: "2023-02-29" }])(
  "refuses an invalid correction %j", override => {
    expect(() => cashCorrection(key, { ...income, ...override }, day, account, 3)).toThrow("Invalid cash");
  });

test("refuses stale revisions and unsafe correction amounts", () => {
  expect(() => cashCorrection(key, income, day, account, 1)).toThrow(expect.objectContaining({ code: "ledger-conflict" }));
  const low = { ...account, balanceMinor: Number.MIN_SAFE_INTEGER };
  expect(() => cashCorrection(key, income, day, low, 3)).toThrow("balance");
  const high = { ...account, revision: Number.MAX_SAFE_INTEGER };
  expect(() => cashCorrection(key, income, day, high, high.revision)).toThrow("revision");
});

test("rollback follows reverse step order across gaps and keeps both transfer legs together", () => {
  const expected = [{ sequence: 3, transferId: "pair", debitSource: debit.key, creditSource: credit.key },
    { sequence: 0, key }];
  expect(rollbackSteps(runId, day, [credit, ordinary, debit])).toEqual(expected);
  expect(rollbackSteps(runId, day, [debit, credit, ordinary])).toEqual(expected);
  expect(() => rollbackSteps(runId, debit.data.date, [debit, credit])).toThrow();
});

test.each([
  [[]], [[ordinary, ordinary]], [[debit]], [[credit]], [[ordinary, debit]],
  [[debit, { ...credit, data: { ...credit.data, amountMinor: 81 } }]],
  [[debit, { ...credit, data: { ...credit.data, accountId: "a" } }]],
  [[debit, { ...credit, data: { ...credit.data, runId: "b".repeat(64) } }]],
  [[ordinary, { ...ordinary, key: "b".repeat(64) }]],
])("a partial pair, duplicate or unrelated record blocks rollback %#", rows => {
  expect(() => rollbackSteps(runId, day, rows)).toThrow();
});
