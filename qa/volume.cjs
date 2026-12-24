// Separate from the quick demo suite. Execute the entire synthetic run,
// including the final compensation and a fresh read of the original data.
const assert = require("node:assert/strict");
const path = require("node:path");
const { doc, getDocFromServer, setDoc, Timestamp } = require("firebase/firestore");
const { approve } = require("./reviewer.cjs");

const owner = "migration-volume";
const unit = { currency: "INR", scale: 2 };
const period = { ...unit, from: "2026-01-01", openedOn: "2026-01-01", through: "2026-02-28" };
const accounts = [
  { ...period, id: "a", name: "Daily", openingMinor: 1500, closingMinor: 37025 },
  { ...period, id: "b", name: "Reserve", openingMinor: -300, closingMinor: 39225 },
];

function fixture() {
  const rows = (count, date, amount) => Array.from({ length: count }, (_, index) => ({
    id: String(index).padStart(4, "0"), date, amount, currency: "INR",
  }));
  const incomes = rows(1000, "2026-01-02", 1);
  const expenses = rows(998, "2026-01-03", 0.25);
  incomes[0].cashTreatment = "refund";
  const common = { id: "pair", currency: "INR", amount: 20, cashTreatment: "transfer" };
  incomes.push({ ...common, date: "2026-02-01" });
  expenses.push({ ...common, date: "2026-01-31" });
  return { incomes, expenses, assets: [{ id: 1, currency: "INR", value: 5000 }],
    liabilities: [{ id: 1, currency: "INR", value: 1000 }], goals: [{ id: "1", linkedAssetId: 1 }],
    snapshots: [{ id: "snapshot", date: "2026-01-01", currency: "INR", value: 4000 }],
    updatedAt: new Timestamp(1767225600, 321000) };
}

function choices(profile) {
  return ["incomes", "expenses"].flatMap(group => profile[group].map(row => {
    const pair = row.cashTreatment === "transfer";
    const reserve = pair ? group === "incomes" : Number(row.id) % 2;
    return { row, group, accountId: reserve ? "b" : "a", ...(pair && { transferId: "paired" }) };
  }));
}

async function checkVolume(client, outdir) {
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST, "127.0.0.1:8189");
  assert.equal(process.env.GCLOUD_PROJECT, "demo-wealthtracker");
  const ledger = require(path.join(outdir, "ledger.cjs"));
  const { makeBackup, readBackup } = require(path.join(outdir, "archive.cjs"));
  const { dryRunCash, compareCashLinks } = require(path.join(outdir, "migration.cjs"));
  const { valueWealth } = require(path.join(outdir, "valuation.cjs"));
  const db = client(owner);
  const legacy = connection => doc(connection, "wealthtrackerUsers", owner);
  const original = fixture();
  await setDoc(legacy(db), original);
  const backup = makeBackup(owner, (await getDocFromServer(legacy(db))).data());
  const restored = readBackup(await backup.file.text(), owner, (seconds, nanos) => new Timestamp(seconds, nanos));
  assert.deepEqual(restored, original);
  const plan = await dryRunCash(restored, accounts, choices(restored));
  assert(plan.ready && plan.steps.length === 1999);
  assert.deepEqual(plan.totals, { count: 2000, income: 99900, refund: 100, expense: 24950, transferIn: 2000, transferOut: 2000 });
  await approve(client, outdir, owner, original, accounts, choices(original), { freezeLegacy: true });
  await ledger.freezeLegacy(db, owner, plan, await backup.file.text());
  for (const item of accounts) await ledger.openAccount(db, owner, item.id, item);
  const start = Date.now();
  const elapsed = () => Math.round((Date.now() - start) / 1000);
  const other = client(owner);
  let completed = 0;
  for (const budget of [400, 400, 400, 400, 398, 1]) {
    const writer = completed % 800 ? other : db;
    const result = await ledger.postCashBatch(writer, owner, plan, budget);
    assert.deepEqual(result, { completed, posted: budget, replayed: 0, remaining: 1999 - completed - budget });
    completed += budget;
    console.log("Committed steps", completed, "elapsed seconds", elapsed());
  }
  const restart = client(owner);
  const rerun = await dryRunCash(restored, accounts, choices(restored).reverse());
  assert.deepEqual(await ledger.postCashBatch(restart, owner, rerun, 10),
    { completed: 1999, posted: 0, replayed: 0, remaining: 0 });
  const links = await ledger.readSourceLinks(restart, owner, plan.runId);
  assert(compareCashLinks(plan, links).matches);
  await ledger.startCashPreview(restart, owner, rerun, await backup.file.text());
  const { source, history } = await ledger.readCashView(client(owner), owner);
  assert.equal(source, "ledger");
  assert.deepEqual(history.map(row => [row.revision, row.balanceMinor]), [[1000, 37025], [1000, 39225]]);
  await ledger.stopCashPreview(other, owner, plan.runId);
  assert.deepEqual(await ledger.readCashView(restart, owner),
    { source: "legacy", checking: false, incomes: original.incomes, expenses: original.expenses });
  const day = "2026-03-01";
  await ledger.closeCashRun(restart, owner, plan, day);
  await assert.rejects(ledger.postCashBatch(db, owner, plan, 1), { code: "ledger-closed" });
  assert.deepEqual(await ledger.rollbackCash(db, owner, plan.runId, 5), { corrected: 5, replayed: 0, remaining: 1994 });
  console.log("Verified balances, stopped rollback after five steps, elapsed seconds", elapsed());
  const fresh = client(owner);
  assert.deepEqual(await ledger.rollbackCash(fresh, owner, plan.runId), { corrected: 1994, replayed: 5, remaining: 0 });
  assert.deepEqual(await ledger.rollbackCash(db, owner, plan.runId), { corrected: 0, replayed: 1999, remaining: 0 });
  assert.equal((await getDocFromServer(doc(db, "profiles", owner, "reverse", plan.runId))).data().sequence, 0);
  const final = await ledger.readAccountHistory(fresh, owner);
  assert.deepEqual(final.map(row => [row.revision, row.balanceMinor]), [[2000, 1500], [2000, -300]]);
  for (const row of final) {
    assert.equal(row.entries.filter(entry => entry.kind === "correction").length, 999);
    assert.equal(row.entries.filter(entry => entry.kind === "reversal").length, 1);
  }
  const saved = (await getDocFromServer(legacy(fresh))).data();
  assert.deepEqual(saved, restored);
  assert.equal(valueWealth(saved.assets, saved.liabilities, "INR", day).netWorth, 4000);
  assert.deepEqual(await ledger.readSourceLinks(fresh, owner, plan.runId), links);
  await ledger.releaseLegacy(fresh, owner, plan, await backup.file.text());
  console.log("Verified 2,000 source links, 4,000 postings, original backup and opening balances.",
    { backupBytes: backup.file.size, seconds: elapsed() });
}
module.exports = { checkVolume };
