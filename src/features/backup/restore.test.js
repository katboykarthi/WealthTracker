/** @jest-environment node */
import { Blob as NodeBlob } from "buffer";
import { makeBackup } from "./archive";
import { reviewRestore } from "./restore";
import { recordPayment } from "../wealth/payments";
import { recordAction, recordTrade } from "../wealth/trades";
import { makePlan, setInstalment } from "../wealth/monthlyPlans";
import { emptyPlan, changePlan } from "../money/plan";
import { withTradeCash } from "../accounts/tradeCash";
import { paymentLink } from "../accounts/book";
import { statementPairPatch, statementPairs } from "../money/statementPairs";

global.Blob = NodeBlob;
const row = { id: 1, name: "Test", date: "2024-02-29", amount: 100 };
const base = { expenses: [row], incomes: [], goals: [], snapshots: [], assets: [], liabilities: [] };
const prepared = makeBackup("owner", base);
test("linked statement exclusions round-trip while missing and changed sources fail restore", async () => {
  const leg = account => ({ ...row, id: account + "/1", currency: "INR", month: "2024-02",
    statement: { account, batchId: account, occurrence: 1, reference: "Move", importedAt: "2024-03-01T00:00:00.000Z" } });
  const debit = leg("Main");
  const credit = leg("Other");
  const open = id => ({ kind: "open", id, name: id, currency: "INR", date: row.date, type: "Savings", group: "", value: 20000 });
  const accountBook = { version: 1, events: [open("Main"), open("Other"),
    paymentLink("expenses", debit, "Main", "out"), paymentLink("incomes", credit, "Other", "in")] };
  const original = { ...base, accountBook, expenses: [debit], incomes: [credit] };
  const [choice] = statementPairs(original).get(debit)();
  const paired = { ...original, ...statementPairPatch(original, choice) };
  const before = makeBackup("owner", original);
  const after = makeBackup("owner", paired);
  expect(reviewRestore(await after.file.text(), before).patch.expenses).toEqual(paired.expenses);
  expect(reviewRestore(await before.file.text(), after).patch.incomes).toEqual(original.incomes);
  for (const expenses of [[], [{ ...paired.expenses[0], amount: 9 }]]) {
    const bad = makeBackup("owner", { ...paired, expenses });
    const text = await bad.file.text();
    expect(() => reviewRestore(text, before)).toThrow();
  }
});
async function review(patch, uid = "owner") {
  return reviewRestore(await makeBackup(uid, { ...base, ...patch }).file.text(), prepared);
}
test("later EMIs require strictly ordered calendar dates after the first payment", async () => {
  const loan = { id: 1, name: "Loan", principal: 1000, emi: 400, interest: 12, value: 725.25,
    startDate: "2024-01-31", firstEmiDate: "2024-02-15", subsequentEmiDates: ["2024-02-29", "2024-04-01"] };
  expect((await review({ liabilities: [loan] })).patch.liabilities).toEqual([loan]);
  for (const patch of [{ firstEmiDate: undefined }, { endDate: "2024-03-01" },
    ...[null, [], "2024-03-01", ["2024-02-15"], ["2024-02-30"], ["2024-03-15", "2024-03-15"],
      ["2024-04-15", "2024-03-15"]].map(subsequentEmiDates => ({ subsequentEmiDates }))]) {
    await expect(review({ liabilities: [{ ...loan, ...patch }] })).rejects.toThrow();
  }
});
test("restore a first EMI only with a valid date after opening and a positive monthly payment", async () => {
  const loan = { id: 1, name: "Loan", principal: 1000, emi: 400, interest: 12, value: 725.25,
    startDate: "2024-01-31", firstEmiDate: "2024-02-29" };
  expect((await review({ liabilities: [loan] })).patch.liabilities).toEqual([loan]);
  for (const patch of [{ emi: 0 }, { startDate: "" }, ...[null, "", "2024-01-31", "2024-01-30", "2024-02-30"]
    .map(firstEmiDate => ({ firstEmiDate }))]) {
    await expect(review({ liabilities: [{ ...loan, ...patch }] })).rejects.toThrow();
  }
});
test("restore precise dated rates, rejecting mixed timing, invalid dates and duplicates", async () => {
  const first = { date: "2024-01-15", rate: "2.1234567890123456" };
  const second = { date: "2024-01-16", rate: 0 };
  const liabilities = rateChanges => [{ id: 1, name: "Dated", principal: 1000, emi: 400,
    startDate: "2024-01-01", interest: 12, value: 725.25, rateChanges }];
  const valid = liabilities([first, second]);
  expect((await review({ liabilities: valid })).patch.liabilities).toEqual(valid);
  const month = { month: "2024-02", rate: 12 };
  for (const invalid of [[month, first], [first, month], [first, first], [second, first],
    [{ ...first, date: "2024-01-01" }], [{ ...second, date: "2024-02-30" }], [{ ...second, rate: -1 }]]) {
    await expect(review({ liabilities: liabilities(invalid) })).rejects.toThrow();
  }
});
test("restore loan rate changes only in strict chronological order after the start month", async () => {
  const first = { month: "2024-02", rate: "2.1234567890123456" };
  const second = { month: "2024-03", rate: 0 };
  const liabilities = rateChanges => [{ id: 1, name: "Variable", principal: 1000, emi: 400,
    startDate: "2024-01-31", interest: 12, value: 725.25, rateChanges }];
  const valid = liabilities([first, second]);
  expect((await review({ liabilities: valid })).patch.liabilities).toEqual(valid);
  for (const invalid of [null, [], [first, first], [second, first], [{ ...first, rate: -1 }],
    [{ ...first, month: "2024-01" }], [{ ...first, month: "2024-13" }], [{ ...second, extra: true }]]) {
    await expect(review({ liabilities: liabilities(invalid) })).rejects.toThrow();
  }
});
test("asset review fields round-trip and reject malformed purity and dates", async () => {
  const metal = { id: 1, name: "Gold", typeId: "gold", metalType: "Gold", holdingType: "physical",
    weightGrams: 2, pricePerGram: 10, valuationDate: "2024-02-29", purityPercent: "99.9", value: 20 };
  const assets = [metal, { id: 2, name: "Fund", typeId: "epf", invested: 50, value: 55,
    paidThrough: "2024-02-28", valuationDate: "2024-03-01" }];
  expect((await review({ assets })).patch.assets).toEqual(assets);
  for (const changes of [{ purityPercent: "101" }, { valuationDate: "2023-02-29" }]) {
    await expect(review({ assets: [{ ...metal, ...changes }] })).rejects.toThrow();
  }
});

test("recovery restores region metadata and contribution targets without creating payments", async () => {
  const assets = [{ id: 0, name: "Wallet", typeId: "cash", currency: "INR", value: 50, exposureRegion: "Asia" }];
  const rows = [{ currency: "INR", assetId: 0, name: "Wallet", amountMinor: 550 }];
  const moneyPlan = changePlan(emptyPlan, { type: "setContributions", currency: "INR", rows });
  const initial = makeBackup("owner", { ...base, moneyPlan: emptyPlan });
  const after = makeBackup("owner", { ...base, moneyPlan, assets });
  expect(reviewRestore(await after.file.text(), initial).patch).toEqual({ moneyPlan, assets });
  expect(reviewRestore(await initial.file.text(), after).patch).toEqual({ moneyPlan: emptyPlan, assets: [] });
  await expect(review({ assets: [{ ...assets[0], exposureRegion: "Bad" }] })).rejects.toThrow();
});

test("recovery checks linked expenses against restored payment splits", async () => {
  const loan = recordPayment({ id: 0, name: "Study", value: 200, principal: 200 },
    { id: "p1", kind: "payment", date: row.date, principal: "90", interest: "10" }, row.date);
  loan.payments[0].expenseKey = JSON.stringify(["expenses", row.id]);
  const liabilities = [loan];
  expect((await review({ liabilities })).patch.liabilities).toEqual(liabilities);
  for (const expenses of [[], [{ ...row, amount: 90 }], [{ ...row, id: "1" }]]) {
    await expect(review({ liabilities, expenses })).rejects.toThrow();
  }
});

test("historical recovery distinguishes missing debt and rejects inconsistent totals", async () => {
  const history = { id: "past", historical: true, date: "2024-02-29", currency: "INR", source: "Summary",
    assetsMinor: 150, liabilitiesMinor: null, value: null };
  const snapshots = [history, { ...history, id: "other", liabilitiesMinor: 250, value: -1 }];
  expect((await review({ snapshots })).patch.snapshots).toEqual(snapshots);
  for (const changes of [{ value: 1.5 }, { date: "2023-02-29" }, { source: "" }, { unknown: true }]) {
    await expect(review({ snapshots: [{ ...history, ...changes }] })).rejects.toThrow();
  }
});

test("category restore validates the catalog, assignments and reverse recovery", async () => {
  const initial = { ...base, moneyPlan: emptyPlan };
  const moneyPlan = changePlan(emptyPlan, { type: "create", id: "cat", name: "Fare", kind: "expense" });
  const changed = { ...base, moneyPlan, expenses: [{ ...row, categoryId: "cat" }] };
  const before = makeBackup("owner", initial);
  const after = makeBackup("owner", changed);
  expect(reviewRestore(await after.file.text(), before).patch).toEqual({ moneyPlan, expenses: changed.expenses });
  expect(reviewRestore(await before.file.text(), after).patch).toEqual({ moneyPlan: emptyPlan, expenses: base.expenses });
  await expect(review({ expenses: changed.expenses })).rejects.toThrow();
});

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

test.each(["fd", "mutual_funds"])("monthly %s history must reproduce saved values", async typeId => {
  const plan = makePlan(null, { name: "Plan", typeId, currency: "INR", amount: "100", start: row.date, months: "12", rate: "8" });
  const asset = setInstalment({ ...plan, id: "a" }, 0, { date: row.date, amount: "100", units: "2.5", nav: "44" });
  expect((await review({ assets: [asset] })).patch.assets).toEqual([asset]);
  await expect(review({ assets: [{ ...asset, invested: 110 }] })).rejects.toThrow();
  await expect(review({ assets: [{ ...asset, monthlyPlan: { ...asset.monthlyPlan, payments: [] } }] })).rejects.toThrow();
});

test("stock trades replay to the saved balances before restoration", async () => {
  const stock = recordTrade(null, { id: "t1", name: "Example", currency: "INR", date: row.date,
    kind: "buy", quantity: "2.25", price: "10", fee: "0.05" });
  expect((await review({ assets: [stock] })).patch.assets).toEqual([stock]);
  const quoted = { ...stock, quoteListing: "NSE:TEST", priceSource: "twelvedata" };
  expect((await review({ assets: [quoted] })).patch.assets).toEqual([quoted]);
  await expect(review({ assets: [{ ...quoted, quoteListing: "NYSE:TEST" }] })).rejects.toThrow();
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

test("restore requires active cash postings to match the original stock execution", async () => {
  const stock = recordTrade(null, { id: "b", name: "Demo", currency: "INR", date: row.date,
    kind: "buy", quantity: "2", price: "10", fee: "0.05" });
  const accountBook = { version: 1, events: [{ id: "cash", kind: "open", date: row.date, currency: "INR",
    name: "Daily", type: "Cash", group: "", value: 10000 }] };
  const current = makeBackup("owner", { ...base, accountBook });
  const batch = withTradeCash({ changes: new Map(), additions: [stock] }, accountBook, { INR: "cash" });
  const uploaded = { ...base, assets: [stock], accountBook: batch.accountBook };
  const restore = async data => reviewRestore(await makeBackup("owner", data).file.text(), current);
  expect((await restore(uploaded)).details[1].accounts).toEqual(["Daily INR 79.95"]);
  const split = recordAction(stock, { id: "split", kind: "split", count: "2", per: "1", currency: "INR",
    date: row.date, market: "5" });
  const bonus = recordAction(split, { id: "bonus", kind: "bonus", count: "1", per: "2", currency: "INR",
    date: row.date, market: "4" });
  const restoreActions = assets => restore({ ...uploaded, assets });
  expect((await restoreActions([bonus])).patch.assets).toEqual([bonus]);
  const settled = recordAction(bonus, { id: "cash-in-lieu", kind: "split", count: "1", per: "4",
    date: "2024-03-01", currency: "INR", market: "16", cash: "8" });
  expect((await restoreActions([settled])).patch.assets).toEqual([settled]);
  for (const patch of [{ cashMinor: 1 }, { settledFrom: "5" }, { cashMinor: -1 }, { cashMinor: 1.2 }]) {
    const trades = settled.trades.map(t => t.id === "cash-in-lieu" ? { ...t, ...patch } : t);
    await expect(restoreActions([{ ...settled, trades }])).rejects.toThrow();
  }
  const corrupt = bonus.trades.map(t => t.kind === "bonus" ? { ...t, count: "2" } : t);
  await expect(restoreActions([{ ...bonus, trades: corrupt }])).rejects.toThrow();
  await expect(restore({ ...uploaded, assets: [] })).rejects.toThrow();
  const events = [...accountBook.events, { ...uploaded.accountBook.events.at(-1), feeMinor: 6, value: -2006 }];
  await expect(restore({ ...uploaded, accountBook: { version: 1, events } })).rejects.toThrow();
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
  holdingImport.report = { currency: "INR", valueMinor: 3000, price: "4.1250", asOf: "2024-02-29" };
  const expected = { id: "x/1", name: "Fund", typeId: "mutual_funds", currency: "INR", value: 30, holdingImport };
  const asset = { ...expected, holdingImport: { ...holdingImport, undo: { version: 1, expected, previous: null } } };
  const savings = { id: "g", date: row.date, currency: "INR", balanceMinor: 100, amountMinor: 20 };
  const goal = { id: "goal", target: 2, savingsEvents: [savings] };
  expect((await review({ assets: [asset], goals: [goal] })).patch.assets).toEqual([asset]);
  await expect(review({ goals: [{ ...goal, savingsEvents: [savings, savings] }] })).rejects.toThrow();
  for (const bad of [{ price: "0" }, { valueMinor: 1.2 }, { asOf: "2024-02-30" }, { currency: "USD" }, { extra: 1 }]) {
    const invalid = { ...asset, holdingImport: { ...asset.holdingImport, report: { ...holdingImport.report, ...bad } } };
    await expect(review({ assets: [invalid] })).rejects.toThrow();
  }
  asset.holdingImport.undo.previous = { ...expected, value: -1 };
  await expect(review({ assets: [asset] })).rejects.toThrow();
});
