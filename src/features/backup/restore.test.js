/** @jest-environment node */
import { Blob as NodeBlob } from "buffer";
import { makeBackup } from "./archive";
import { reviewRestore } from "./restore";
import { recordPayment } from "../wealth/payments";
import { recordTrade } from "../wealth/trades";

global.Blob = NodeBlob;
const row = { id: 1, name: "Test", date: "2024-02-29", amount: 100 };
const base = { expenses: [row], incomes: [], goals: [], snapshots: [], assets: [], liabilities: [] };
const prepared = makeBackup("owner", base);
async function review(patch, uid = "owner") {
  return reviewRestore(await makeBackup(uid, { ...base, ...patch }).file.text(), prepared);
}
test("review reports additions, removals, edits and separated totals without mutating the baseline", async () => {
  const report = await review({ expenses: [{ ...row, amount: 0.01 }, { ...row, id: "1", currency: "USD" }],
    incomes: [{ ...row, cashTreatment: "transfer" }], profile: { displayName: "Ignored" } });
  expect(report.changes).toContainEqual({ key: "expenses", added: 1, removed: 0, updated: 1 });
  expect(report.summary).toEqual(["expenses · INR · INR 100.00 → INR 0.01", "expenses · USD · USD 0.00 → USD 100.00"]);
  expect(report.patch.profile).toBeUndefined();
  expect(prepared.data.expenses).toEqual([row]);
  expect((await review({ expenses: [] })).changes[0].removed).toBe(1);
});
test.each([{ expenses: [row, row] }, { expenses: [{ ...row, date: "2024-02-30" }] },
  { expenses: [{ ...row, amount: "-0.01" }] }, { expenses: [{ ...row, amount: "0.001" }] },
  { expenses: [{ ...row, extra: {} }] }, { expenses: [{ ...row, currency: "BAD" }] },
  { goals: [{ id: "g", target: 100, trackBy: "asset", linkedAssetId: 1 }] },
  { accountBook: { version: 1, events: [{ kind: "unknown" }] } },
  { assets: [{ id: "a", value: 100, name: "a".repeat(1050000) }] },
])("blocks unsafe input %#", async patch => { await expect(review(patch)).rejects.toThrow(); });
test("rejects a different owner", async () => { await expect(review({}, "other")).rejects.toThrow(); });

test("stock trades replay to the saved balances before restoration", async () => {
  const stock = recordTrade(null, { id: "t1", name: "Example", currency: "INR", date: row.date,
    kind: "buy", quantity: "2.25", price: "10", fee: "0.05" });
  expect((await review({ assets: [stock] })).patch.assets).toEqual([stock]);
  const sale = recordTrade(stock, { id: "s1", kind: "sell", date: row.date, currency: "INR",
    quantity: "1", price: "12", fee: "0.03" });
  expect((await review({ assets: [sale] })).patch.assets).toEqual([sale]);
  const altered = { ...sale, trades: [sale.trades[0], { ...sale.trades[1], feeMinor: 4 }] };
  await expect(review({ assets: [altered] })).rejects.toThrow();
  for (const patch of [{ invested: 20 }, { shares: 3 }, { value: 50 }, { currency: "USD" },
    { trades: [...stock.trades, ...stock.trades] }, { trades: [{ ...stock.trades[0], grossMinor: 1 }] }]) {
    await expect(review({ assets: [{ ...stock, ...patch }] })).rejects.toThrow();
  }
});

test("loan activity must reconcile with the liability in both directions", async () => {
  const posted = recordPayment({ id: 7, value: 100 }, {
    kind: "payment", date: row.date, id: "p1", principal: "25", interest: "2.50",
  }, row.date);
  expect((await review({ liabilities: [posted] })).patch.liabilities).toEqual([posted]);
  await expect(review({ liabilities: [{ ...posted, value: 95 }] })).rejects.toThrow();
  await expect(review({ liabilities: [{ ...posted, payments: [...posted.payments, ...posted.payments] }] })).rejects.toThrow();
});

test("validates nested holding recovery and goal history before restoring either", async () => {
  const holdingImport = { account: "Broker", batchId: "x", importedAt: "2024-02-29T00:00:00.000Z" };
  const expected = { id: "x/1", name: "Fund", typeId: "mutual_funds", currency: "INR", value: 30, holdingImport };
  const asset = { ...expected, holdingImport: { ...holdingImport, undo: { version: 1, expected, previous: null } } };
  const savings = { id: "g", date: row.date, currency: "INR", balanceMinor: 100, amountMinor: 20 };
  const goal = { id: "goal", target: 2, savingsEvents: [savings] };
  expect((await review({ assets: [asset], goals: [goal] })).patch.assets).toEqual([asset]);
  await expect(review({ goals: [{ ...goal, savingsEvents: [savings, savings] }] })).rejects.toThrow();
  asset.holdingImport.undo.previous = { ...expected, value: -1 };
  await expect(review({ assets: [asset] })).rejects.toThrow();
});
