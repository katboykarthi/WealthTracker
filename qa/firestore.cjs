// Run only under the demo emulator. Build the same repository module used by React.
const assert = require("node:assert/strict");
const path = require("node:path");
const { buildSync } = require("esbuild");
const { initializeApp, deleteApp } = require("firebase/app");
const {
  getFirestore, connectFirestoreEmulator, doc, setDoc, getDocFromServer,
  updateDoc, getDocs, collection, setLogLevel, Timestamp,
} = require("firebase/firestore");

const projectId = "demo-wealthtracker";
assert.equal(process.env.FIRESTORE_EMULATOR_HOST, "127.0.0.1:8189", "Run npm --prefix qa run firestore");
assert.equal(process.env.GCLOUD_PROJECT, projectId);
const root = path.resolve(__dirname, "..");
const outdir = path.join(root, "artifacts/v2/emulator");
buildSync({
  entryPoints: {
    loanMatch: path.join(root, "src/services/database/loanMatch.js"),
    moneyPlan: path.join(root, "src/services/database/moneyPlan.js"),
    plan: path.join(root, "src/features/money/plan.js"),
    profile: path.join(root, "src/services/database/profile.js"),
    book: path.join(root, "src/services/database/book.js"),
    restore: path.join(root, "src/services/database/restore.js"),
    capacity: path.join(root, "src/services/database/capacity.js"),
    reconcile: path.join(root, "src/features/sync/reconcile.js"),
    holdings: path.join(root, "src/features/imports/holdings.js"),
    portfolioBatch: path.join(root, "src/features/imports/portfolioBatch.js"),
    imports: path.join(root, "src/features/imports/patch.js"),
    contributions: path.join(root, "src/features/goals/contributions.js"),
    cash: path.join(root, "src/features/money/cashFlow.js"),
    records: path.join(root, "src/features/money/records.js"),
    accounts: path.join(root, "src/features/accounts/book.js"),
    bankSetup: path.join(root, "src/features/accounts/bankAccount.js"),
    statementRows: path.join(root, "src/features/imports/statement.js"),
    archive: path.join(root, "src/features/backup/archive.js"),
    ledger: path.join(root, "src/services/database/ledger.js"),
    transfers: path.join(root, "src/features/accounts/transfers.js"),
    mapping: path.join(root, "src/features/accounts/mapping.js"),
    migration: path.join(root, "src/features/accounts/migration.js"),
    balances: path.join(root, "src/features/accounts/reconcile.js"),
    valuation: path.join(root, "src/features/wealth/valuation.js"),
    performance: path.join(root, "src/features/wealth/performance.js"),
    plans: path.join(root, "src/features/wealth/monthlyPlans.js"),
    updates: path.join(root, "src/features/wealth/priceUpdates.js"),
    quotes: path.join(root, "src/features/wealth/stockQuotes.js"),
    trades: path.join(root, "src/features/wealth/trades.js"),
    tradeCash: path.join(root, "src/features/accounts/tradeCash.js"),
    broker: path.join(root, "src/features/imports/broker.js"),
    actions: path.join(root, "src/features/imports/actions.js"),
  },
  // The Node parser uses the no-Worker path. Supply the CJS base for browser-only imports.
  define: { "import.meta.url": "moduleUrl" },
  banner: { js: "const moduleUrl = require('node:url').pathToFileURL(__filename).href;" },
  bundle: true, packages: "external", platform: "node", outdir, outExtension: { ".js": ".cjs" },
});
const { writeChanges, readTracker } = require(path.join(outdir, "profile.cjs"));
const { profileSize } = require(path.join(outdir, "capacity.cjs"));
const { buildReview, resolveReview } = require(path.join(outdir, "reconcile.cjs"));
const { holdingsBatch } = require(path.join(outdir, "holdings.cjs"));
const { importPatch } = require(path.join(outdir, "imports.cjs"));
const { adjustGoal } = require(path.join(outdir, "contributions.cjs"));
const { cashTotals, investmentIncome } = require(path.join(outdir, "cash.cjs"));
const { readBackup, makeBackup, compareBackup } = require(path.join(outdir, "archive.cjs"));
const apps = [];
function client(uid, claims = {}) {
  const app = initializeApp({ projectId }, "test" + apps.length);
  apps.push(app);
  const db = getFirestore(app);
  connectFirestoreEmulator(db, "127.0.0.1", 8189, uid ? { mockUserToken: { ...claims, sub: uid } } : {});
  return db;
}
const ref = (db, uid) => doc(db, "wealthtrackerUsers", uid);
const denied = promise => assert.rejects(promise, { code: "permission-denied" });
async function checkPortfolioBatch(stock) {
  const { reviewPortfolioRows } = require(path.join(outdir, "portfolioBatch.cjs"));
  const { valueWealth } = require(path.join(outdir, "valuation.cjs"));
  const target = ref(client("batch-owner"), "batch-owner");
  const base = { phase: "app", assets: [stock], incomes: [], expenses: [] };
  await setDoc(target, base);
  const read = async () => (await getDocFromServer(target)).data();
  const prepare = (state, mode, text) => {
    const holdings = valueWealth(state.assets, [], "USD").holdings;
    let index = 0;
    const rows = reviewPortfolioRows(mode, text, holdings, state.incomes, "USD", () => mode + ++index);
    for (const row of rows) row.selected = row.state === "ready";
    return importPatch(state, { portfolioBatch: { mode, rows, holdings, reviewedIncomes: state.incomes } });
  };
  const post = (before, patch) =>
    writeChanges(target.firestore, target, before, patch, () => true, { importing: true });
  const dividend = "2024-01-12,Example,5,USD";
  const stale = prepare(base, "dividends", dividend);
  const trades = prepare(base, "trades", "2024-01-11,buy,Example,1,12,0\n2024-01-12,sell,Example,1,13,0");
  await post(base, trades);
  await post(base, trades);
  await assert.rejects(post(base, stale), { code: "tracker-conflict" });
  const current = await read();
  assert.equal(current.assets[0].trades.length, 3);
  assert.deepEqual(current.incomes, []);
  const payments = prepare(current, "dividends", dividend + "\n" + dividend);
  await post(current, payments);
  await post(current, payments);
  const saved = await read();
  assert.equal(saved.incomes.length, 1);
  assert.equal(saved.incomes[0].linkedAssetId, stock.id);
  assert.deepEqual(saved.assets, current.assets);
  assert.deepEqual(saved.expenses, []);
  assert.equal(saved.accountBook, undefined);
  console.log("Verified ordered batch trades, stale holding rejection, duplicate dividend and exact replay.");
}

async function checkTransferCorrection(alice) {
  const { saveBookEvent } = require(path.join(outdir, "book.cjs"));
  const { readBook } = require(path.join(outdir, "accounts.cjs"));
  const target = ref(client("correction-owner"), "correction-owner");
  const date = "2024-02-29";
  const opening = { kind: "open", type: "Cash", date, group: "", value: 10000 };
  const transfer = { kind: "transfer", id: "original", account: "a", to: "b", value: 105, received: 5,
    date, creditDate: "2024-03-01", note: "Original" };
  const accountBook = { version: 1, events: [
    { ...opening, id: "a", name: "Cash", currency: "INR" },
    { ...opening, id: "b", name: "Wallet", currency: "JPY" }, transfer,
  ] };
  const base = { accountBook, phase: "app", expenses: [], incomes: [] };
  const correction = { kind: "correctTransfer", reviewed: accountBook,
    reversal: { kind: "undo", original: transfer.id, date: transfer.creditDate, id: "undo" },
    replacement: { ...transfer, id: "corrected", value: 110, received: 6 } };
  const save = action => saveBookEvent(target.firestore, target, base, action, () => true);
  const reload = async () => (await getDocFromServer(target)).data();
  await setDoc(target, base);
  await denied(updateDoc(ref(alice, "correction-owner"), { accountBook }));
  await assert.rejects(save({ ...correction, replacement: { ...correction.replacement, received: 0 } }));
  assert.deepEqual(await reload(), base);
  const competing = { ...accountBook, events: [...accountBook.events,
    { kind: "adjust", id: "other", date, account: "a", value: 1, note: "Count" }] };
  await updateDoc(target, { accountBook: competing });
  await assert.rejects(save(correction), { code: "book-stale" });
  assert.deepEqual((await reload()).accountBook, competing);
  await setDoc(target, base);
  const saved = await save(correction);
  assert.deepEqual(await save(correction), saved);
  const data = await reload();
  assert.deepEqual(data.accountBook.events, [...accountBook.events, correction.reversal, correction.replacement]);
  const state = readBook(data.accountBook);
  assert.equal(state.accounts.get("a").balance, 9890);
  assert.equal(state.accounts.get("b").balance, 10006);
  assert.deepEqual(data.incomes, []);
  assert.deepEqual(data.expenses, []);
  const restored = readBackup(await makeBackup("correction-owner", data).file.text(), "correction-owner");
  assert.deepEqual(restored.accountBook, data.accountBook);
  console.log("Verified transfer correction atomicity, competing edit, owner, replay and backup.");
}

async function checkLoanMatch(alice) {
  const variable = ref(client("variable-owner"), "variable-owner");
  const loanRow = { id: 1, currency: "INR", name: "Variable", principal: 1000, value: 725.25,
    interest: 12, emi: 400, startDate: "2024-01-31" };
  const fixed = { phase: "app", liabilities: [loanRow] };
  const change = rate => ({ liabilities: [{ ...loanRow, rateChanges: [{ month: "2024-03", rate }] }] });
  await setDoc(variable, fixed);
  const update = (before, rate) => writeChanges(variable.firestore, variable, before, change(rate), () => true);
  await update(fixed, 0);
  await update(fixed, 0);
  await assert.rejects(update({ ...fixed, ...change(0) }, -1), { code: "tracker-conflict" });
  assert.deepEqual((await getDocFromServer(variable)).data().liabilities, change(0).liabilities);
  const dated = firstEmiDate => ({ liabilities: [{ ...change(0).liabilities[0], firstEmiDate }] });
  const setFirst = date => writeChanges(variable.firestore, variable, { ...fixed, ...change(0) }, dated(date), () => true);
  await assert.rejects(setFirst("2024-01-31"), { code: "tracker-conflict" });
  await setFirst("2024-02-15");
  await setFirst("2024-02-15");
  assert.deepEqual((await getDocFromServer(variable)).data().liabilities, dated("2024-02-15").liabilities);
  const firstPayment = dated("2024-02-15");
  const later = date => ({ liabilities: [{ ...firstPayment.liabilities[0], subsequentEmiDates: [date] }] });
  const setLater = date => writeChanges(variable.firestore, variable, { ...fixed, ...firstPayment }, later(date), () => true);
  await assert.rejects(setLater("2024-02-15"), { code: "tracker-conflict" });
  await setLater("2024-03-31");
  await setLater("2024-03-31");
  await assert.rejects(setLater("2024-03-30"), { code: "tracker-conflict" });
  assert.deepEqual((await getDocFromServer(variable)).data().liabilities, later("2024-03-31").liabilities);
  const irregularLoan = later("2024-03-31");
  const effective = date => ({ liabilities: [{ ...irregularLoan.liabilities[0], rateChanges: [{ date, rate: 24 }] }] });
  const setEffective = date => writeChanges(variable.firestore, variable, { ...fixed, ...irregularLoan }, effective(date), () => true);
  await assert.rejects(setEffective("2024-02-30"), { code: "tracker-conflict" });
  await setEffective("2024-02-10");
  await setEffective("2024-02-10");
  await assert.rejects(setEffective("2024-02-11"), { code: "tracker-conflict" });
  assert.deepEqual((await getDocFromServer(variable)).data().liabilities, effective("2024-02-10").liabilities);
  const { saveLoanMatch } = require(path.join(outdir, "loanMatch.cjs"));
  const target = ref(client("loan-owner"), "loan-owner");
  const date = "2025-03-10";
  const base = { phase: "app", liabilities: [{ id: 0, name: "Study", value: 100, principal: 200,
    currency: "INR", payments: [{ id: "p1", kind: "payment", date, currency: "INR", scale: 2,
      before: 20000, after: 10000, principal: 10000, interest: 2000, fee: 500 }] }],
    expenses: [{ id: 0, amount: 125, name: "Fee", date }], accountBook: { version: 1, events: [] } };
  const action = { loanId: 0, paymentId: "p1", expenseKey: JSON.stringify(["expenses", 0]) };
  const save = (profile, remove = false) =>
    saveLoanMatch(target.firestore, target, profile, { ...action, remove }, () => true);
  await setDoc(target, base);
  await updateDoc(target, { expenses: [] });
  await assert.rejects(save(base), { code: "match-stale" });
  await setDoc(target, base);
  const liabilities = await save(base);
  assert.deepEqual(await save(base), liabilities);
  const linked = (await getDocFromServer(target)).data();
  assert.deepEqual(linked.liabilities, liabilities);
  assert.deepEqual(linked.expenses, base.expenses);
  await denied(updateDoc(ref(alice, "loan-owner"), { liabilities: [] }));
  const undo = profile => writeChanges(target.firestore, target, profile, { expenses: [] }, () => true);
  await assert.rejects(undo(linked), { code: "tracker-conflict" });
  assert.deepEqual(await save(linked, true), base.liabilities);
  assert.deepEqual(await save(linked, true), base.liabilities);
  await undo(base);
  assert.deepEqual((await getDocFromServer(target)).data().expenses, []);
}

async function checkContributionPlan(alice) {
  const { saveMoneyPlan } = require(path.join(outdir, "moneyPlan.cjs"));
  const { emptyPlan } = require(path.join(outdir, "plan.cjs"));
  const target = ref(client("contribution-owner"), "contribution-owner");
  const assets = [{ id: 0, name: "Wallet", typeId: "cash", currency: "INR", value: 100 }];
  const base = { phase: "app", assets, incomes: [], expenses: [] };
  await setDoc(target, base);
  const read = async () => (await getDocFromServer(target)).data();
  const tagged = [{ ...assets[0], exposureRegion: "Asia" }];
  const action = { type: "setContributions", currency: "INR", rows: [
    { assetId: 0, currency: "INR", amountMinor: 1000, name: "Wallet" },
    { assetId: null, currency: "INR", amountMinor: 2000, name: "Fund" },
  ] };
  const save = (before, change) => saveMoneyPlan(target.firestore, target, before, change, () => true);
  await writeChanges(target.firestore, target, base, { assets: tagged }, () => true, { importing: true });
  await assert.rejects(save({ ...base, moneyPlan: emptyPlan }, action), { code: "plan-stale" });
  const current = { ...base, assets: tagged, moneyPlan: emptyPlan };
  const patch = await save(current, action);
  assert.deepEqual(await save(current, action), patch);
  await denied(updateDoc(ref(alice, "contribution-owner"), patch));
  await denied(updateDoc(target, { moneyPlan: { ...emptyPlan, contributions: "invalid" } }));
  await assert.rejects(save(current, { ...action, rows: [] }), { code: "plan-stale" });
  const saved = await read();
  assert.deepEqual(saved.assets, tagged);
  assert.deepEqual(saved.incomes, []);
  assert.deepEqual(saved.expenses, []);
  assert.equal(saved.accountBook, undefined);
  assert.deepEqual(saved.moneyPlan.contributions, action.rows);
  const backup = readBackup(await makeBackup("contribution-owner", saved).file.text(), "contribution-owner");
  assert.deepEqual(backup.moneyPlan, saved.moneyPlan);
  const clear = { ...action, rows: [] };
  const cleared = await save(saved, clear);
  assert.deepEqual(await save(saved, clear), cleared);
  assert.deepEqual((await read()).moneyPlan, emptyPlan);
  console.log("Verified saved regions, owner limits, stale plan, exact replay, recovery and clearing.");
}

async function checkMoneyPlan(alice) {
  const { saveMoneyPlan } = require(path.join(outdir, "moneyPlan.cjs"));
  const { emptyPlan } = require(path.join(outdir, "plan.cjs"));
  const planRef = ref(client("plan-owner"), "plan-owner");
  const pairRef = ref(client("pair-owner"), "pair-owner");
  const leg = account => ({ id: account + "/1", name: "Move", date: "2025-01-31", month: "2025-01",
    currency: "INR", amount: 15, statement: { account, reference: "MOVE", occurrence: 1,
      batchId: account, importedAt: "2025-02-01T00:00:00.000Z" } });
  const pairBase = { incomes: [{ ...leg("Reserve"), date: "2025-02-03", month: "2025-02" }, leg("Other")],
    expenses: [leg("Daily")], moneyPlan: emptyPlan,
    accountBook: { version: 1, events: [] }, liabilities: [] };
  const pairAction = { type: "pairStatement", credit: pairBase.incomes[0], debit: pairBase.expenses[0] };
  const savePair = () => saveMoneyPlan(pairRef.firestore, pairRef, pairBase, pairAction, () => true);
  await setDoc(pairRef, { phase: "app", ...pairBase });
  await updateDoc(pairRef, { expenses: [{ ...pairAction.debit, amount: 16 }] });
  await assert.rejects(savePair(), { code: "plan-stale" });
  assert.deepEqual((await getDocFromServer(pairRef)).data().incomes, pairBase.incomes);
  await updateDoc(pairRef, { expenses: pairBase.expenses, liabilities: [{ id: "new", value: 5 }] });
  await assert.rejects(savePair(), { code: "plan-stale" });
  await updateDoc(pairRef, { liabilities: [] });
  const markedPair = await savePair();
  assert.deepEqual(await savePair(), markedPair);
  const savedPair = (await getDocFromServer(pairRef)).data();
  for (const group of ["expenses", "incomes"]) {
    assert.deepEqual(savedPair[group], [{ ...pairBase[group][0], cashTreatment: "transfer" }, ...pairBase[group].slice(1)]);
  }
  assert.deepEqual(savedPair.accountBook, pairBase.accountBook);
  const { paymentLink, readBook } = require(path.join(outdir, "accounts.cjs"));
  const open = id => ({ id, kind: "open", date: "2025-01-01", currency: "INR",
    name: id, type: "Savings", group: "", value: 5000 });
  const from = paymentLink("expenses", pairAction.debit, "main", "sent");
  const to = paymentLink("incomes", pairAction.credit, "reserve", "received");
  const posted = { ...pairBase, accountBook: { version: 1, events: [open("main"), open("reserve"), from, to] } };
  const markPosted = () => saveMoneyPlan(pairRef.firestore, pairRef, posted, { ...pairAction, from, to }, () => true);
  await assert.rejects(markPosted(), { code: "plan-stale" });
  await setDoc(pairRef, { phase: "app", ...posted });
  const change = expenses => writeChanges(pairRef.firestore, pairRef, posted, { expenses }, () => true);
  await assert.rejects(change(markedPair.expenses), { code: "tracker-conflict" });
  const result = await markPosted();
  assert.deepEqual(await markPosted(), result);
  const refreshed = (await getDocFromServer(pairRef)).data();
  assert.deepEqual(refreshed.accountBook, posted.accountBook);
  assert.deepEqual([...readBook(refreshed.accountBook).accounts.values()].map(row => row.balance), [3500, 6500]);
  for (const expenses of [[], [{ ...refreshed.expenses[0], amount: 16 }]]) {
    await assert.rejects(writeChanges(pairRef.firestore, pairRef, refreshed, { expenses }, () => true),
      { code: "tracker-conflict" });
  }
  await writeChanges(pairRef.firestore, pairRef, refreshed, { expenses: posted.expenses }, () => true);
  assert.deepEqual((await getDocFromServer(pairRef)).data().accountBook, posted.accountBook);
  const planRows = [{ id: 0, month: "2025-02", name: "Rail", amount: 3 }];
  const basePlan = { moneyPlan: emptyPlan, incomes: [], expenses: planRows };
  await setDoc(planRef, { phase: "app", incomes: [], expenses: planRows });
  const savePlanning = (base, action) => saveMoneyPlan(planRef.firestore, planRef, base, action, () => true);
  const createCategory = { type: "create", kind: "expense", name: "Trips", id: "rail" };
  const addedPlan = await savePlanning(basePlan, createCategory);
  assert.deepEqual(await savePlanning(basePlan, createCategory), addedPlan);
  await denied(updateDoc(ref(alice, "plan-owner"), addedPlan));
  await denied(updateDoc(planRef, { moneyPlan: { version: 1, unknown: [] } }));
  const categorized = { ...basePlan, ...addedPlan };
  const assignCategory = { type: "assign", assignments: [{ key: JSON.stringify(["expenses", 0]), categoryId: "rail" }] };
  const updatedRows = await savePlanning(categorized, assignCategory);
  assert.deepEqual(await savePlanning(categorized, assignCategory), updatedRows);
  assert.deepEqual(updatedRows.expenses, [{ ...planRows[0], categoryId: "rail" }]);
  const copy = { type: "setLimits", fromPrevious: true, rows: [
    { categoryId: "rail", month: "2025-03", currency: "INR", limitMinor: 500, carryMinor: 200 },
  ] };
  await assert.rejects(savePlanning(categorized, copy), { code: "plan-stale" });
  const fresh = { ...categorized, ...updatedRows };
  const copied = await savePlanning(fresh, copy);
  assert.deepEqual(await savePlanning(fresh, copy), copied);
  await savePlanning({ ...fresh, ...copied }, { type: "archive", id: "rail", archived: true });
  await assert.rejects(savePlanning(categorized, assignCategory), { code: "plan-stale" });
  const reloadedPlan = (await getDocFromServer(ref(client("plan-owner"), "plan-owner"))).data();
  assert.equal(reloadedPlan.moneyPlan.categories[0].archived, true);
  assert.deepEqual(reloadedPlan.expenses, updatedRows.expenses);
  const { saveBookEvent } = require(path.join(outdir, "book.cjs"));
  const template = { id: "monthly", kind: "template", name: "Pass", date: "2025-01-31",
    group: "expenses", currency: "INR", value: 500 };
  const withTemplate = await saveBookEvent(planRef.firestore, planRef,
    { accountBook: { version: 1, events: [] } }, template, () => true);
  const scheduled = { ...reloadedPlan, ...withTemplate };
  const skip = { type: "skip", id: template.id, month: "2025-02" };
  const skipped = await savePlanning(scheduled, skip);
  assert.deepEqual(await savePlanning(scheduled, skip), skipped);
  const repeat = date => saveBookEvent(planRef.firestore, planRef, scheduled,
    { kind: "repeat", id: "bill", template: template.id, date }, () => true);
  await assert.rejects(repeat("2025-02-28"), { code: "book-stale" });
  const march = await repeat("2025-03-31");
  assert.deepEqual(await repeat("2025-03-31"), march);
  await assert.rejects(savePlanning({ ...scheduled, ...skipped }, { ...skip, month: "2025-03" }),
    { code: "plan-stale" });
  console.log("Passed category, budget copy, occurrence skip, posting conflict, replay and reload.");
  const quarterly = { ...template, id: "quarterly", intervalMonths: 3 };
  const nextBook = await saveBookEvent(planRef.firestore, planRef, march, quarterly, () => true);
  const reviewed = { ...scheduled, ...skipped, ...march, ...nextBook };
  const skipQuarter = month => savePlanning(reviewed, { type: "skip", id: quarterly.id, month });
  const postQuarter = date => saveBookEvent(planRef.firestore, planRef, reviewed,
    { kind: "repeat", id: "quarter-post", template: quarterly.id, date }, () => true);
  await assert.rejects(skipQuarter("2025-03"), { code: "plan-stale" });
  await assert.rejects(postQuarter("2025-03-31"), { code: "book-invalid" });
  await skipQuarter("2025-04");
  await assert.rejects(postQuarter("2025-04-30"), { code: "book-stale" });
  const july = await postQuarter("2025-07-31");
  assert.deepEqual(await postQuarter("2025-07-31"), july);
  const reload = (await getDocFromServer(planRef)).data();
  assert.deepEqual(reload.expenses, july.expenses);
  assert.equal(reload.accountBook.events.find(row => row.id === quarterly.id).intervalMonths, 3);
  console.log("Passed quarterly skip, posting, replay and reload.");
  const weekly = { ...template, id: "weekly", weekly: true };
  const weeklyBook = await saveBookEvent(planRef.firestore, planRef, reload, weekly, () => true);
  const weeklyBase = { ...reload, ...weeklyBook };
  const week = (base, event) => saveBookEvent(planRef.firestore, planRef, base, event, () => true);
  const firstWeek = { kind: "repeat", template: weekly.id, id: "firstWeek", date: "2025-02-07", weekly: true };
  const firstResult = await week(weeklyBase, firstWeek);
  assert.deepEqual(await week(weeklyBase, firstWeek), firstResult);
  await assert.rejects(savePlanning(weeklyBase, { type: "skip", id: weekly.id, month: "2025-03" }), { code: "plan-stale" });
  const omit = { kind: "skipWeek", id: "skipWeek", template: weekly.id, date: "2025-02-14" };
  const omitted = await week(firstResult, omit);
  assert.deepEqual(await week(firstResult, omit), omitted);
  const afterSkip = { ...firstResult, ...omitted };
  await assert.rejects(week(afterSkip, { ...firstWeek, id: "blocked", date: omit.date }), { code: "book-invalid" });
  const lastWeek = { ...firstWeek, id: "lastWeek", date: "2025-02-28" };
  const lastResult = await week(afterSkip, lastWeek);
  assert.deepEqual(await week(afterSkip, lastWeek), lastResult);
  const weeklyReload = (await getDocFromServer(planRef)).data();
  assert.deepEqual(weeklyReload.expenses.slice(-2).map(row => row.date), [firstWeek.date, lastWeek.date]);
  assert.equal(readBook(weeklyReload.accountBook).skippedWeeks.size, 1);
  console.log("Passed weekly skip, repeat, replay and reload.");
}

async function run() {
  setLogLevel("silent");
  if (process.argv.includes("--volume")) return require("./volume.cjs").checkVolume(client, outdir);
  const alice = client("alice");
  await require("./restore.cjs")(client, outdir);
  await require("./legacy-lock.cjs")(client, outdir);
  const { saveBookEvent } = require(path.join(outdir, "book.cjs"));
  await checkMoneyPlan(alice);
  await checkContributionPlan(alice);
  await checkLoanMatch(alice);
  await checkTransferCorrection(alice);
  const bookRef = ref(client("accounts"), "accounts");
  const emptyProfile = { accountBook: { version: 1, events: [] } };
  const opening = { kind: "open", id: "daily", name: "Daily", type: "Cash", currency: "INR", group: "",
    date: "2024-01-01", value: 100 };
  await setDoc(bookRef, { phase: "app" });
  await denied(updateDoc(bookRef, { accountBook: { version: 2, events: [] } }));
  await denied(updateDoc(ref(alice, "accounts"), emptyProfile));
  const savedBook = await saveBookEvent(bookRef.firestore, bookRef, emptyProfile, opening, () => true);
  assert.deepEqual(await saveBookEvent(bookRef.firestore, bookRef, emptyProfile, opening, () => true), savedBook);
  assert.deepEqual((await getDocFromServer(ref(client("accounts"), "accounts"))).data().accountBook.events, [opening]);
  const { buildCashRecord } = require(path.join(outdir, "records.cjs"));
  const { availableCash, readBook, paymentLink } = require(path.join(outdir, "accounts.cjs"));
  const payment = buildCashRecord({ name: "Example deposit", amount: "2.35", paidOn: "2024-02-29",
    currency: "INR", incomeType: "interest", notes: "" }).entry;
  const receipts = { ...savedBook, incomes: [payment] };
  await updateDoc(bookRef, { incomes: receipts.incomes });
  const link = { kind: "link", id: "receipt", account: opening.id, ...[...availableCash(receipts).values()][0] };
  const post = () => saveBookEvent(bookRef.firestore, bookRef, receipts, link, () => true);
  assert.deepEqual(await post(), await post());
  const paymentFile = makeBackup("accounts", (await getDocFromServer(bookRef)).data());
  const fromBackup = readBackup(await paymentFile.file.text(), "accounts");
  assert.equal(readBook(fromBackup.accountBook).accounts.get(opening.id).balance, 335);
  assert.equal(investmentIncome(fromBackup.incomes, "INR").interest, 2.35);
  console.log("Passed interest posting, retry and backup checks.");
  const expense = { id: "entry", amount: 1.25, currency: "INR", name: "Fare", month: "2024-02", date: "2024-02-29" };
  const debit = paymentLink("expenses", expense, opening.id, "entry");
  const paymentBase = { ...await post(), expenses: [] };
  const pay = () => saveBookEvent(bookRef.firestore, bookRef, paymentBase, debit, () => true, expense);
  assert.deepEqual(await pay(), await pay());
  const paymentReload = (await getDocFromServer(bookRef)).data();
  assert.deepEqual(paymentReload.expenses, [expense]);
  for (const expenses of [[], [{ ...expense, amount: 2 }]]) {
    await assert.rejects(writeChanges(bookRef.firestore, bookRef, paymentReload, { expenses }, () => true),
      { code: "tracker-conflict" });
  }
  assert.deepEqual((await getDocFromServer(bookRef)).data().expenses, [expense]);
  assert.equal(readBook(paymentReload.accountBook).accounts.get(opening.id).balance, 210);
  await denied(updateDoc(ref(alice, "accounts"), { expenses: [], accountBook: savedBook.accountBook }));
  console.log("Passed atomic expense, retry, reload and owner checks.");
  const { bankEvent, bankDetails } = require(path.join(outdir, "bankSetup.cjs"));
  const bankRef = ref(client("bank-owner"), "bank-owner");
  await setDoc(bankRef, { phase: "app" });
  const bankInput = { bankName: "Sample Bank", nickname: "Daily", lastFour: "0012", currency: "INR",
    balanceDate: "2024-01-01", openingBalance: "250.25", accountType: "savings" };
  const bankOpening = { id: "bank-one", ...bankEvent(bankInput, "2024-01-02").data };
  const saveBank = () => saveBookEvent(bankRef.firestore, bankRef, emptyProfile, bankOpening, () => true);
  assert.deepEqual(await saveBank(), await saveBank());
  const bankProfile = (await getDocFromServer(ref(client("bank-owner"), "bank-owner"))).data();
  const restoredBank = readBackup(await makeBackup("bank-owner", bankProfile).file.text(), "bank-owner");
  assert.equal(restoredBank.accountBook.events.length, 1);
  assert.deepEqual(bankDetails(readBook(restoredBank.accountBook).accounts.get("bank-one")), bankInput);
  console.log("Passed bank opening, retry, second device and backup checks.");
  const { statementBatch } = require(path.join(outdir, "statementRows.cjs"));
  const bankBase = { ...readTracker(bankProfile), accountBook: bankProfile.accountBook };
  const statementRows = [
    { name: "Deposit", line: 2, reference: "credit", minor: 1000, date: "2024-01-02", occurrence: 1 },
    { name: "Coffee", line: 3, reference: "debit", minor: -215, date: "2024-01-03", occurrence: 1 },
  ];
  const linkedBatch = id => importPatch(bankBase, { ...statementBatch(statementRows, "Daily", id),
    batchId: id, reviewedBook: bankBase.accountBook, accountId: "bank-one" });
  const bankChanges = linkedBatch("bank-file");
  const postStatement = (baseline, patch) =>
    writeChanges(bankRef.firestore, bankRef, baseline, patch, () => true, { importing: true });
  await assert.rejects(postStatement(bankBase, { ...bankChanges, expenses: [] }));
  await postStatement(bankBase, bankChanges);
  await postStatement(bankBase, bankChanges);
  await assert.rejects(postStatement(bankBase, linkedBatch("competing-file")), { code: "tracker-conflict" });
  const getBank = async () => (await getDocFromServer(ref(client("bank-owner"), "bank-owner"))).data();
  const postedStatement = await getBank();
  assert.equal(readBook(postedStatement.accountBook).accounts.get("bank-one").balance, 25810);
  assert.deepEqual(postedStatement.incomes, bankChanges.incomes);
  assert.deepEqual(postedStatement.expenses, bankChanges.expenses);
  const undoFile = importPatch(postedStatement, { undoStatement: "bank-file", reviewedBook: postedStatement.accountBook });
  const { saveLoanMatch } = require(path.join(outdir, "loanMatch.cjs"));
  const loan = { id: 1, name: "Study", value: 0, principal: 2, payments: [{ id: "paid", kind: "payment",
    date: "2024-01-03", currency: "INR", scale: 2, before: 200, after: 0, principal: 200, interest: 15, fee: 0 }] };
  await updateDoc(bankRef, { liabilities: [loan] });
  const action = { loanId: 1, paymentId: "paid", expenseKey: JSON.stringify(["expenses", postedStatement.expenses[0].id]) };
  await saveLoanMatch(bankRef.firestore, bankRef, await getBank(), action, () => true);
  await assert.rejects(postStatement(postedStatement, undoFile), { code: "tracker-conflict" });
  const protectedBatch = await getBank();
  assert.deepEqual(protectedBatch.accountBook, postedStatement.accountBook);
  await saveLoanMatch(bankRef.firestore, bankRef, protectedBatch, { ...action, remove: true }, () => true);
  await postStatement(postedStatement, undoFile);
  await postStatement(postedStatement, undoFile);
  const undoneFile = await getBank();
  assert.equal(readBook(undoneFile.accountBook).accounts.get("bank-one").balance, 25025);
  assert.deepEqual([undoneFile.incomes, undoneFile.expenses], [[], []]);
  console.log("Passed linked statement atomicity, exact retry, conflict and compensating undo.");
  const earlier = importPatch(undoneFile, statementBatch(statementRows, "Old nickname", "earlier"));
  await postStatement(undoneFile, earlier);
  const historical = await getBank();
  const linkEarlier = (data, reverse, operationId) => importPatch(data, {
    reviewedBook: data.accountBook, reviewedIncomes: data.incomes, reviewedExpenses: data.expenses,
    linkStatement: { batchId: "earlier", accountId: "bank-one", reverse, operationId,
      keys: [JSON.stringify(["incomes", "earlier/2"]), JSON.stringify(["expenses", "earlier/3"])] },
  });
  const linkedEarlier = linkEarlier(historical, false, "post");
  await assert.rejects(postStatement(historical, { ...linkedEarlier, incomes: [] }));
  await postStatement(historical, linkedEarlier);
  await postStatement(historical, linkedEarlier);
  await assert.rejects(postStatement(historical, linkEarlier(historical, false, "race")), { code: "tracker-conflict" });
  const checkedEarlier = await getBank();
  assert.equal(readBook(checkedEarlier.accountBook).accounts.get("bank-one").balance, 25810);
  const reversedEarlier = linkEarlier(checkedEarlier, true, "reverse");
  await postStatement(checkedEarlier, reversedEarlier);
  await postStatement(checkedEarlier, reversedEarlier);
  const unlinked = await getBank();
  assert.deepEqual(unlinked.incomes, historical.incomes);
  assert.deepEqual(unlinked.expenses, historical.expenses);
  assert.equal(readBook(unlinked.accountBook).accounts.get("bank-one").balance, 25025);
  console.log("Passed bulk statement linking, exact retries, competing save and link-only reversal.");
  const fxRef = ref(client("fx-owner"), "fx-owner");
  const fxBase = { accountBook: { version: 1, events: [
    { ...opening, name: "Daily", currency: "USD", value: 20000 },
    { ...opening, name: "Travel", id: "travel", currency: "KWD", value: 0 },
  ] } };
  await setDoc(fxRef, fxBase);
  const transfer = { kind: "transfer", id: "convert", date: "2024-03-01", account: "daily", to: "travel",
    value: 1005, received: 3111, note: "", fx: { from: "USD", to: "KWD", rate: "0.31",
      source: "Example bank", date: "2024-02-29", quotedMinor: 3116, residual: "0.0005" } };
  const fxSaved = await saveBookEvent(fxRef.firestore, fxRef, fxBase, transfer, () => true);
  assert.deepEqual(await saveBookEvent(fxRef.firestore, fxRef, fxBase, transfer, () => true), fxSaved);
  const fxProfile = (await getDocFromServer(ref(client("fx-owner"), "fx-owner"))).data();
  const fxText = await makeBackup("fx-owner", fxProfile).file.text();
  assert.deepEqual(readBackup(fxText, "fx-owner").accountBook.events, [...fxBase.accountBook.events, transfer]);
  await assert.rejects(saveBookEvent(bookRef.firestore, bookRef, emptyProfile,
    { ...opening, name: "Other", id: "second" }, () => true), { code: "book-stale" });
  const otherDevice = client("alice");
  const bob = client("bob");
  const guest = client();
  const own = ref(alice, "alice");
  const initial = readTracker({ phase: "app" });
  await setDoc(own, initial);
  await setDoc(ref(bob, "bob"), initial);
  for (const db of [bob, guest]) {
    await denied(getDocFromServer(ref(db, "alice")));
    await denied(updateDoc(ref(db, "alice"), { expenses: [{ id: 42 }] }));
    await denied(setDoc(ref(db, "unowned"), initial));
  }
  await denied(getDocs(collection(alice, "wealthtrackerUsers")));
  const targets = { stocks: 40, fixed_income: 20, mutual_funds: 10, gold: 10, real_estate: 10,
    cash: 10, crypto: 0, insurance: 0, commodities: 0, other: 0 };
  for (const invalid of [{ ...targets, cash: 15 }, { ...targets, cash: -1, gold: 21 },
    { ...targets, cash: 9.5, gold: 10.5 }, { ...targets, extra: 0 }, null]) {
    await denied(updateDoc(own, { allocationTargets: invalid }));
  }
  const write = (db, before, changes) => writeChanges(db, ref(db, "alice"), before, changes, () => true);
  await write(alice, initial, { allocationTargets: targets });
  const read = async db => (await getDocFromServer(ref(db, "alice"))).data();
  assert.deepEqual((await read(otherDevice)).allocationTargets, targets);
  assert.equal((await getDocFromServer(ref(bob, "bob"))).data().allocationTargets, undefined);
  // A stale draft cannot overwrite saved targets. Disjoint changes remain independent.
  await assert.rejects(write(otherDevice, initial, { allocationTargets: { ...targets, stocks: 35, cash: 15 } }),
    { code: "tracker-conflict" });
  const parallel = await Promise.allSettled([alice, otherDevice].map((db, i) =>
    write(db, initial, { assets: [{ id: i + 1, value: 150 + i }] })));
  assert.equal(parallel.filter(r => r.status === "fulfilled").length, 1);
  assert.equal(parallel.find(r => r.status === "rejected").reason.code, "tracker-conflict");
  await write(alice, initial, { expenses: [{ id: 1, amount: 60 }] });
  await assert.rejects(write(otherDevice, initial, {
    incomes: [{ id: 45, amount: 6 }], expenses: [{ id: 78, amount: 30 }],
  }), { code: "tracker-conflict" });
  const current = await read(alice);
  assert.equal(current.assets.length, 1);
  assert.deepEqual(current.incomes, []);
  assert.deepEqual(current.expenses, [{ id: 1, amount: 60 }]);
  assert.deepEqual(current.allocationTargets, targets);
  console.log("Passed owner isolation, target validation, reload, concurrent edits and atomic conflict checks.");
  const sample = Array.from({ length: 2000 }, (_, i) => ({
    id: "00000000-0000-4000-8000-000000000000/" + i, amount: 125.75, currency: "INR", date: "2026-01-10", month: "2026-01",
    name: "Synthetic purchase", statement: { batchId: "00000000-0000-4000-8000-000000000000", importedAt: "2026-12-23T16:15:00.000Z",
      reference: String(i), account: "Sample", occurrence: 1 },
  }));
  await write(alice, current, { expenses: sample });
  const loaded = await read(alice);
  assert.deepEqual(loaded.expenses, sample);
  console.log("Synthetic 2000-row round trip. JSON bytes (not Firestore storage bytes):", Buffer.byteLength(JSON.stringify(loaded)));

  const position = { id: "lot", typeId: "stocks", currency: "INR", shares: "1.000000000000000001",
    cmp: 4, value: 4, invested: null, pnl: null, priceSource: "manual", priceAsOf: "2026-12-24" };
  const goal = { id: 7, trackBy: "asset", linkedAssetId: "lot", target: 8, manualCurrent: 0 };
  const snapshot = { id: "example", currency: "INR", value: 4, excluded: 0, estimatedCount: 0, reviewCount: 0 };
  await write(alice, loaded, { assets: [position], goals: [goal], snapshots: [snapshot] });
  const linked = await read(otherDevice);
  assert.deepEqual(linked.assets, [position]);
  assert.deepEqual(linked.snapshots, [snapshot]);
  await write(otherDevice, linked, { goals: [{ ...goal, manualCurrent: 1 }] });
  const unlink = { assets: [], goals: [{ ...goal, linkedAssetDeleted: true }] };
  await assert.rejects(write(alice, linked, unlink), { code: "tracker-conflict" });
  const latest = await read(alice);
  assert.deepEqual(latest.assets, [position]);
  const fallback = { ...latest.goals[0], linkedAssetDeleted: true };
  await write(alice, latest, { assets: [], goals: [fallback] });
  const final = await read(otherDevice);
  assert.deepEqual(final.assets, []);
  assert.deepEqual(final.goals, [fallback]);
  assert.deepEqual(final.snapshots, [snapshot]);
  console.log("Passed fractional holding, snapshot and atomic linked goal deletion checks.");

  const { recordTrade, recordAction, stockHistory, correctTrade } = require(path.join(outdir, "trades.cjs"));
  const purchase = { id: "b1", currency: "USD", date: "2024-01-10", kind: "buy",
    quantity: "2.5", price: "10", fee: "0.50", name: "Example" };
  const bought = recordTrade(null, purchase);
  await checkPortfolioBatch(bought);
  await write(alice, final, { assets: [bought] });
  const beforeSale = await read(otherDevice);
  const sold = recordTrade(beforeSale.assets[0], { ...purchase, id: "s1", kind: "sell",
    quantity: "1", price: "15", fee: "0.25" });
  await write(otherDevice, beforeSale, { assets: [sold] });
  await assert.rejects(write(alice, beforeSale, { assets: [] }), { code: "tracker-conflict" });
  const afterSale = await read(client("alice"));
  assert.deepEqual(afterSale.assets, [sold]);
  assert.equal(stockHistory(afterSale.assets[0]).realized, 455);
  const { parseBrokerFile, reviewBroker, brokerBatch } = require(path.join(outdir, "broker.cjs"));
  const executions = await parseBrokerFile({ name: "test.csv", text: async () => [
    "Trade ID,Date,Symbol,Currency,Side,Shares,Price,Fees,Exchange,Execution Time",
    "B1,2024-01-10,Example,USD,Buy,2.5,10,0.50,,",
    "S1,2024-01-10,Example,USD,Sell,1,15,0.25,,",
    "B2,2024-01-12,Sample,INR,Buy,1,100,1,NSE,12:30",
    "B3,2024-01-12,Sample,INR,Buy,2,100,0,NSE,10:00",
  ].join("\n") });
  const reviewed = reviewBroker(executions, afterSale.assets, "Broker");
  const brokerPatch = importPatch(afterSale, brokerBatch(reviewed, "Broker", "batch-1"));
  const publishTrades = () => writeChanges(alice, own, afterSale, brokerPatch, () => true, { importing: true });
  await publishTrades();
  await publishTrades();
  const reconciled = await read(client("alice"));
  assert.equal(reconciled.assets.length, 2);
  assert.equal(reconciled.assets[0].trades.length, 2);
  assert.equal(stockHistory(reconciled.assets[0]).realized, 455);
  assert.equal(stockHistory(reconciled.assets[1]).cost, 30100);
  assert.equal(reconciled.assets[1].exchange, "NSE");
  assert.equal(reconciled.assets[1].symbol, "SAMPLE");
  assert.deepEqual(reconciled.assets[1].trades.map(t => t.broker.reference), ["B3", "B2"]);
  assert(reviewBroker(executions, reconciled.assets, "Broker").every(row => row.error === "Already imported."));
  await assert.rejects(write(otherDevice, afterSale, { assets: [bought] }), { code: "tracker-conflict" });
  await write(alice, reconciled, { assets: [] });
  console.log("Passed broker fill matching, atomic retry and fresh client reimport checks.");

  const { withTradeCash } = require(path.join(outdir, "tradeCash.cjs"));
  const settlementDb = client("trade-owner");
  const cashDoc = ref(settlementDb, "trade-owner");
  const cashBook = { version: 1, events: [{ ...opening, currency: "USD", value: 20000 }] };
  const startTrades = { assets: [], incomes: [], accountBook: cashBook };
  const fractionDb = client("fraction-owner");
  const fractionDoc = ref(fractionDb, "fraction-owner");
  const fractionBase = { phase: "app", assets: [bought], accountBook: cashBook };
  await setDoc(fractionDoc, fractionBase);
  const cashAction = recordAction(bought, { kind: "split", id: "fraction", count: "1", per: "2",
    currency: "USD", market: "20", cash: "6", date: "2024-02-01" });
  const fractionPatch = importPatch(fractionBase, withTradeCash({ changes: new Map([[bought, cashAction]]),
    additions: [] }, cashBook, { USD: opening.id }));
  const postFraction = () => writeChanges(fractionDb, fractionDoc, fractionBase, fractionPatch, () => true, { importing: true });
  await postFraction();
  await postFraction();
  const savedFraction = (await getDocFromServer(fractionDoc)).data();
  assert.equal(savedFraction.accountBook.events.length, 2);
  assert.equal(savedFraction.accountBook.events.at(-1).value, 600);
  assert.equal(stockHistory(savedFraction.assets[0]).realized, 90);
  const { actionBatch, reviewActions, parseActions, undoActionBatch } = require(path.join(outdir, "actions.cjs"));
  const actionsFile = parseActions({ rows: [
    ["Stock", "Currency", "Effective Date", "Action", "Count", "Per", "Market Price", "Net Cash"],
    [bought.name, "USD", "2024-04-02", "Bonus", "1", "2", "6", "3"],
    [bought.name, "USD", "2024-04-01", "Split", "3", "1", "6", ""],
  ] });
  const fileReview = reviewActions(actionsFile, savedFraction.assets);
  const actionsBatch = actionBatch(fileReview, "batchActions", savedFraction.accountBook, { USD: opening.id });
  const filePatch = importPatch(savedFraction, actionsBatch);
  const postActions = () => writeChanges(fractionDb, fractionDoc, savedFraction, filePatch, () => true, { importing: true });
  await postActions();
  await postActions();
  const afterFile = (await getDocFromServer(fractionDoc)).data();
  assert.equal(afterFile.assets[0].shares, 4);
  assert.equal(afterFile.accountBook.events.length, 3);
  assert.equal(afterFile.accountBook.events.at(-1).value, 300);
  assert(reviewActions(actionsFile, afterFile.assets)[0].error);
  const undoActionsPatch = importPatch(afterFile, undoActionBatch(actionsBatch, afterFile.assets, afterFile.accountBook, "undoActions"));
  await writeChanges(fractionDb, fractionDoc, afterFile, undoActionsPatch, () => true, { importing: true });
  const restoredActions = (await getDocFromServer(fractionDoc)).data();
  assert.deepEqual(restoredActions.assets, savedFraction.assets);
  assert.equal(restoredActions.accountBook.events.at(-1).kind, "undo");
  console.log("Verified action file replay, cash settlement and reimport protection.");
  await setDoc(cashDoc, { phase: "app", ...startTrades });
  const purchasePatch = importPatch(startTrades, withTradeCash({ changes: new Map(), additions: [bought] },
    cashBook, { USD: opening.id }));
  const settle = (base, patch) => writeChanges(settlementDb, cashDoc, base, patch, () => true, { importing: true });
  await settle(startTrades, purchasePatch);
  await settle(startTrades, purchasePatch);
  const readCash = async () => (await getDocFromServer(ref(client("trade-owner"), "trade-owner"))).data();
  const paid = await readCash();
  assert.equal(paid.accountBook.events.length, 2);
  assert.equal(paid.accountBook.events[1].value, -2550);
  assert.deepEqual(paid.assets, [bought]);
  const salePatch = importPatch(paid, withTradeCash({ changes: new Map([[paid.assets[0], sold]]), additions: [] },
    paid.accountBook, { USD: opening.id }));
  await assert.rejects(settle(paid, { assets: [] }), { code: "book-invalid" });
  const correction = { kind: "adjust", id: "correction", account: opening.id, date: purchase.date, value: 1, note: "Check" };
  await saveBookEvent(settlementDb, cashDoc, paid, correction, () => true);
  await assert.rejects(settle(paid, salePatch), { code: "tracker-conflict" });
  const latestCash = await readCash();
  assert.deepEqual(latestCash.assets, [bought]);
  const retrySale = importPatch(latestCash, withTradeCash({ changes: new Map([[latestCash.assets[0], sold]]), additions: [] },
    latestCash.accountBook, { USD: opening.id }));
  await settle(latestCash, retrySale);
  const credited = await readCash();
  assert.equal(credited.accountBook.events.at(-1).value, 1475);
  assert.deepEqual(credited.assets, [sold]);
  const corrected = correctTrade(credited.assets[0], "s1", { ...purchase, id: "new-sale",
    kind: "sell", quantity: "1", price: "16", fee: "0.25" });
  const correctionPatch = importPatch(credited, withTradeCash({ reverseTrades: "correct",
    changes: new Map([[credited.assets[0], corrected]]), additions: [] }, credited.accountBook, { USD: opening.id }));
  await settle(credited, correctionPatch);
  await settle(credited, correctionPatch);
  const amended = await readCash();
  assert.equal(amended.accountBook.events.at(-2).original, "s1");
  assert.equal(amended.accountBook.events.at(-1).value, 1575);
  assert.equal(amended.assets[0].realizedMinor, 555);
  const split = recordAction(amended.assets[0], { kind: "split", id: "split", count: "2", per: "1",
    currency: "USD", market: "5", date: "2024-02-01" });
  const adjusted = recordAction(split, { kind: "bonus", id: "bonus", count: "1", per: "3",
    currency: "USD", market: "4", date: "2024-03-01" });
  await settle(amended, { assets: [adjusted] });
  await settle(amended, { assets: [adjusted] });
  const afterActions = await readCash();
  assert.deepEqual(afterActions.accountBook, amended.accountBook);
  const replayed = stockHistory(afterActions.assets[0]);
  assert.deepEqual([replayed.shares.toFixed(), replayed.cost, replayed.realized], ["4", 1530, 555]);
  console.log("Passed split and bonus replay with unchanged cash postings.");
  const { updatePrice } = require(path.join(outdir, "updates.cjs"));
  const { valueWealth: project } = require(path.join(outdir, "valuation.cjs"));
  const [holding] = project(afterActions.assets, [], "USD").assets;
  // Use a completed day for the manual fixture so it never leads the US exchange after local midnight.
  const priorDay = new Date();
  priorDay.setDate(priorDay.getDate() - 2);
  const revalued = updatePrice(holding, { price: "6.50" }, priorDay);
  const prices = importPatch(afterActions, { changes: new Map([[holding.record, revalued]]), additions: [] });
  await settle(afterActions, prices);
  await settle(afterActions, prices);
  const afterPrices = await readCash();
  assert.deepEqual(afterPrices.accountBook, afterActions.accountBook);
  assert.deepEqual(afterPrices.assets[0].trades, adjusted.trades);
  assert.equal(afterPrices.assets[0].value, 26);
  assert.equal(stockHistory(afterPrices.assets[0]).realized, 555);
  const { stockProvider, exchangeDay } = require(path.join(outdir, "quotes.cjs"));
  const market = stockProvider(async () => ({ ok: true, json: async () => ({
    symbol: "EXAMPLE", exchange: "NASDAQ", currency: "USD", close: "7.25", datetime: exchangeDay("USD"),
  }) }));
  const quote = await market("NASDAQ:EXAMPLE", "USD", "fixture-only");
  const marked = updatePrice(project(afterPrices.assets, [], "USD").assets[0], quote);
  await settle(afterPrices, { assets: [marked] });
  const savedQuote = await readCash();
  assert.equal(savedQuote.assets[0].quoteListing, "NASDAQ:EXAMPLE");
  assert.equal(savedQuote.assets[0].value, 29);
  assert.deepEqual(savedQuote.accountBook, afterPrices.accountBook);
  assert.deepEqual(savedQuote.assets[0].trades, adjusted.trades);
  assert(!JSON.stringify(savedQuote).includes("fixture-only"));
  console.log("Passed stock quote persistence without key or account changes.");
  const { stockPerformance } = require(path.join(outdir, "performance.cjs"));
  const dividend = buildCashRecord({ name: "Example credit", amount: "1.25", paidOn: "2024-02-29",
    currency: "USD", incomeType: "dividend", linkedAssetId: marked.id, holdings: savedQuote.assets, notes: "" }).entry;
  await writeChanges(settlementDb, cashDoc, savedQuote, { incomes: [dividend] }, () => true);
  const withIncome = await readCash();
  assert.deepEqual(withIncome.accountBook, savedQuote.accountBook);
  assert.deepEqual(withIncome.assets, savedQuote.assets);
  const dividendFile = makeBackup("trade-owner", withIncome);
  const restoredDividend = readBackup(await dividendFile.file.text(), "trade-owner");
  const holdingsWithDividend = project(restoredDividend.assets, [], "USD").holdings;
  const performance = stockPerformance(holdingsWithDividend, "USD", undefined, restoredDividend.incomes);
  assert.equal(performance.dividends, 1);
  assert.equal(performance.rows[0].flows.find(flow => flow.dividend).amount, 125);
  console.log("Passed dividend link persistence, backup and unchanged trades and cash.");
  const { makePlan, setInstalment, validateMonthlyPlan } = require(path.join(outdir, "plans.cjs"));
  const planRows = ["fd", "mutual_funds"].map(typeId => {
    const plan = makePlan(null, { name: "Series", typeId, currency: typeId === "fd" ? "INR" : "USD",
      amount: "100", rate: "8", start: "2024-01-31", months: "3" });
    return setInstalment({ ...plan, id: typeId }, 1, { date: "2024-02-29", amount: "99.75", units: "2.5", nav: "44" });
  });
  await writeChanges(settlementDb, cashDoc, withIncome, { assets: [...withIncome.assets, ...planRows] }, () => true);
  const withPlans = await readCash();
  assert.deepEqual(withPlans.accountBook, withIncome.accountBook);
  assert.deepEqual(withPlans.assets.slice(-2), planRows);
  for (const plan of withPlans.assets.slice(-2)) assert.equal(validateMonthlyPlan(plan), true);
  console.log("Passed recurring deposit and SIP persistence with unchanged cash.");
  console.log("Passed reviewed price update, retry and unchanged trade history.");
  await denied(updateDoc(ref(bob, "trade-owner"), { accountBook: cashBook, assets: [] }));
  console.log("Passed atomic trade cash posting, replay, competing balance and owner isolation checks.");
  console.log("Passed cross-device stock trade replay and stale edit checks.");

  const delayed = await parseBrokerFile({ name: "settlement.csv", text: async () =>
    "Trade ID,Date,Stock,Currency,Side,Shares,Price,Fees,Settlement Date\nD1,2024-03-31,Pine,USD,Buy,1,10,0.50,2024-04-02" });
  const settlementAccounts = { USD: opening.id };
  const delayedBatch = brokerBatch(reviewBroker(delayed, withPlans.assets, "Demo"), "Demo", "late", { settlementAccounts });
  const delayedPatch = importPatch(withPlans, withTradeCash(delayedBatch, withPlans.accountBook, settlementAccounts));
  const badDate = structuredClone(delayedPatch);
  badDate.accountBook.events.at(-1).date = "2024-03-31";
  await assert.rejects(settle(withPlans, badDate), { code: "book-invalid" });
  await settle(withPlans, delayedPatch);
  await settle(withPlans, delayedPatch);
  const settledProfile = await readCash();
  assert.deepEqual(settledProfile.accountBook, delayedPatch.accountBook);
  assert.equal(settledProfile.assets.at(-1).trades[0].date, "2024-03-31");
  assert.equal(settledProfile.assets.at(-1).trades[0].broker.settlementDate, "2024-04-02");
  assert.equal(settledProfile.accountBook.events.at(-1).date, "2024-04-02");
  console.log("Passed settlement date validation, atomic retry and fresh client read.");

  const mixed = {
    assets: Array.from({ length: 350 }, (_, i) => ({ ...position, id: "lot-" + i, name: "Synthetic stock " + i,
      holdingImport: { batchId: "00000000-0000-4000-8000-000000000000", importedAt: "2026-12-23T16:15:00.000Z", account: "Broker" } })),
    liabilities: Array.from({ length: 6 }, (_, i) => ({ id: i, name: "Loan", principal: 18000, value: 15000, emi: 800, interest: 10 })),
    goals: Array.from({ length: 12 }, (_, i) => ({ ...goal, id: i, linkedAssetId: "lot-" + i })),
    snapshots: Array.from({ length: 120 }, (_, i) => ({ ...snapshot, id: i, timestamp: new Date(2026, 0, i + 1).toISOString() })),
    incomes: sample.slice(0, 200).map((row, i) => ({ ...row, id: "income/" + i, name: "Synthetic payment" })),
  };
  await write(alice, final, mixed);
  const before = await read(otherDevice);
  const estimate = profileSize(own.path, before);
  const submit = changes => writeChanges(alice, own, before, changes, () => true, { importing: true });
  const extra = sample.map((row, i) => ({ ...row, id: "extra/" + i, name: "Monthly purchase ₹" }));
  const selection = n => ({
    incomes: [...before.incomes, { id: "extra/in", amount: 12.5 }],
    expenses: [...before.expenses, ...extra.slice(0, n)],
  });
  const rejected = profileSize(own.path, { ...before, ...selection(1500) });
  await assert.rejects(submit(selection(1500)), { code: "tracker-capacity", bytes: rejected });
  assert.deepEqual(await read(otherDevice), before);
  await submit(selection(25));
  await submit(selection(25)); // repeat after a simulated lost response
  const reduced = await read(otherDevice);
  assert.deepEqual(reduced.expenses, selection(25).expenses);
  assert.deepEqual(reduced.incomes, selection(25).incomes);
  assert.deepEqual(reduced.assets, mixed.assets);
  console.log("Mixed profile estimate in bytes:", { estimate, rejected, reduced: profileSize(own.path, reduced) });

  const demo = ref(bob, "bob");
  const second = client("bob");
  const alternate = ref(second, "bob");
  const saved = { ...initial, expenses: [{ id: 7, amount: 20 }, { id: 8, amount: 80 }] };
  await setDoc(demo, saved);
  const local = { ...saved, expenses: [{ id: 7, amount: 25 }, saved.expenses[1], { id: 9, amount: 90 }],
    incomes: [{ id: 1, amount: 700 }] };
  const remote = [{ id: 7, amount: 30 }, { id: 8, amount: 81 }];
  await updateDoc(alternate, { expenses: remote });
  async function competing(before, patch) {
    let snapshot;
    await assert.rejects(writeChanges(bob, demo, before, patch, () => true, { reviewing: true }), error => {
      snapshot = error.tracker;
      return error.code === "tracker-conflict";
    });
    const review = buildReview(saved, local, snapshot);
    assert.equal(review.choices.length, 1);
    return { before: snapshot, patch: resolveReview(review, new Map([[review.choices[0].key, "local"]])).patch };
  }
  const first = await competing(saved, { expenses: local.expenses, incomes: local.incomes });
  await updateDoc(alternate, { expenses: [...remote, { id: 10, amount: 5 }] });
  const retry = await competing(first.before, first.patch);
  assert.deepEqual((await getDocFromServer(alternate)).data().incomes, []);
  await writeChanges(bob, demo, retry.before, retry.patch, () => true, { reviewing: true });
  const resolved = (await getDocFromServer(alternate)).data();
  assert.deepEqual(resolved.incomes, local.incomes);
  assert.deepEqual(resolved.expenses, [local.expenses[0], remote[1], { id: 10, amount: 5 }, local.expenses[2]]);
  console.log("Passed two-device review, stale confirmation and combined save checks.");

  const original = { ...position, name: "Original" };
  await updateDoc(demo, { assets: [original], goals: [goal] });
  const prior = (await getDocFromServer(demo)).data();
  const holdings = holdingsBatch([
    { line: 2, existing: prior.assets[0], name: "Revalued", typeId: "stocks", minor: 825, cmp: "4.125", asOf: "2024-01-02" },
    { line: 3, name: "New holding", typeId: "cash", minor: 475 },
  ], "Broker", "standard", "example");
  const commit = (base, patch) => writeChanges(bob, demo, base, patch, () => true, { importing: true });
  await commit(prior, importPatch(prior, holdings));
  const imported = (await getDocFromServer(alternate)).data();
  assert.deepEqual(imported.assets.find(row => row.name === "Revalued").holdingImport.report,
    { currency: "INR", valueMinor: 825, price: "4.125", asOf: "2024-01-02" });
  const undo = state => importPatch(state,
    { undoHoldings: "example", selected: state.assets, reviewedGoals: state.goals });
  const late = { ...goal, id: 8, linkedAssetId: "example/3", manualCurrent: 2 };
  await updateDoc(alternate, { goals: [goal, late] });
  let refreshed;
  await assert.rejects(commit(imported, undo(imported)), error => {
    refreshed = error.refresh;
    return error.code === "tracker-conflict" && error.field === "goals";
  });
  assert.deepEqual(refreshed.goals, [goal, late]);
  assert.deepEqual((await getDocFromServer(alternate)).data().assets, imported.assets);
  const restore = undo(refreshed);
  await commit(refreshed, restore);
  const restored = (await getDocFromServer(alternate)).data();
  assert.deepEqual(restored.assets, [original]);
  assert.deepEqual(restored.goals, [goal, { ...late, linkedAssetDeleted: true }]);
  assert.deepEqual(restored.expenses, resolved.expenses);
  await commit(refreshed, restore);
  assert.deepEqual((await getDocFromServer(alternate)).data(), restored);
  console.log("Passed holdings undo, competing link and retry. Profile bytes before and after import:",
    profileSize(demo.path, prior), profileSize(demo.path, imported));

  const twins = [original, { ...original, name: "Another lot", value: 6 }];
  await updateDoc(demo, { assets: twins, goals: [] });
  const ambiguous = (await getDocFromServer(demo)).data();
  await updateDoc(alternate, { goals: [goal] });
  await assert.rejects(writeChanges(bob, demo, ambiguous, { assets: [original] }, () => true),
    { code: "tracker-conflict", field: "goals" });
  const stillBoth = (await getDocFromServer(alternate)).data();
  assert.deepEqual(stillBoth.assets, twins);
  assert.deepEqual(stillBoth.goals, [goal]);
  console.log("Passed duplicate holding ID and concurrent goal check.");

  const manual = { id: 16, name: "Deposit", current: 0.1, trackBy: "savings", target: 200 };
  const leg = { id: "batch/1", amount: 500, currency: "INR", cashTreatment: "transfer" };
  const movements = {
    incomes: [{ ...leg, statement: { account: "Savings" } },
      { id: "batch/2", amount: 1.1, currency: "INR", cashTreatment: "refund" }],
    expenses: [{ ...leg, statement: { account: "Wallet" } }, { id: "batch/3", amount: 2.3, currency: "INR" }],
    goals: [manual],
  };
  await writeChanges(bob, demo, stillBoth, movements, () => true);
  const applied = (await getDocFromServer(alternate)).data();
  assert.deepEqual(applied.incomes, movements.incomes);
  assert.deepEqual(applied.expenses, movements.expenses);
  assert.deepEqual(cashTotals(applied.incomes, applied.expenses), { income: 0, expense: 1.2, net: -1.2 });
  const contribution = id => adjustGoal(manual, { id, date: "2024-02-29", currency: "INR",
    amount: "0.20", direction: "add" }).updated;
  const savings = { goals: [contribution("first")] };
  await writeChanges(bob, demo, applied, savings, () => true);
  await writeChanges(bob, demo, applied, savings, () => true);
  await assert.rejects(writeChanges(second, alternate, applied, { goals: [contribution("other")] }, () => true),
    { code: "tracker-conflict", field: "goals" });
  const result = (await getDocFromServer(alternate)).data();
  assert.deepEqual(result.goals, savings.goals);
  assert.equal(result.goals[0].manualCurrent, 0.3);
  assert.deepEqual(result.assets, applied.assets);
  assert.deepEqual(result.incomes, applied.incomes);
  assert.deepEqual(result.expenses, applied.expenses);
  console.log("Passed transfer and refund reporting, goal contribution replay and stale device checks.");

  // Exercise the typed round trip on a separate synthetic profile. No restore
  // writer is exposed to application clients.
  const prepared = makeBackup("bob", result);
  const content = await prepared.file.text();
  assert.equal(compareBackup(content, prepared).same, true);
  assert.throws(() => readBackup(content, "alice"));
  const decoded = readBackup(content, "bob", (seconds, nanos) => new Timestamp(seconds, nanos));
  assert.deepEqual(decoded, result);
  const scratch = client("restore-test");
  const copy = ref(scratch, "restore-test");
  await setDoc(copy, decoded);
  assert.deepEqual((await getDocFromServer(copy)).data(), result);
  assert.deepEqual((await getDocFromServer(alternate)).data(), result);
  console.log("Passed backup round trip with timestamps and isolated demo restore.");
  await require("./ledger.cjs").checkLedger(client, outdir);
  await require("./migration.cjs").checkMigration(client, outdir);
  await require("./rollback.cjs").checkRollback(client, outdir);
}

run().catch(error => { console.error(error); process.exitCode = 1; })
  .finally(() => Promise.all(apps.map(app => deleteApp(app))));
