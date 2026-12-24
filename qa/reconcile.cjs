// Offline checks for arithmetic boundaries and replay behavior. No profiles,
// credentials or external services are read.
const assert = require("node:assert/strict");
const path = require("node:path");
const { buildSync } = require("esbuild");

const root = path.resolve(__dirname, "..");
const outfile = path.join(root, "artifacts/v2/accounts/reconcile.cjs");
buildSync({
  entryPoints: [path.join(root, "src/features/accounts/reconcile.js")],
  platform: "node", format: "cjs", bundle: true, outfile,
});
const { checkBalance, reconcileAccounts } = require(outfile);

// Deterministic fixture values. Cross-check the Number implementation using
// an independent integer representation, including intermediate overflows.
let seed = 437901;
function next() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed;
}
const bounds = [0, 1, -1, Number.MAX_SAFE_INTEGER, Number.MIN_SAFE_INTEGER, 5e15, -5e15];
const amount = () => (next() >>> 31) ? bounds[(next() >>> 5) % bounds.length] : (next() - 2147483648) * 10000;
const safe = n => n >= BigInt(Number.MIN_SAFE_INTEGER) && n <= BigInt(Number.MAX_SAFE_INTEGER);
let rejected = 0;
for (let i = 0; i < 25000; i++) {
  const start = amount(), end = amount(), credits = Math.abs(amount()), debits = Math.abs(amount());
  const expected = BigInt(start) + BigInt(credits) - BigInt(debits);
  const difference = BigInt(end) - expected;
  if (!safe(expected) || !safe(difference)) {
    assert.throws(() => checkBalance(start, end, credits, debits), /unsafe minor/);
    rejected++;
    continue;
  }
  const result = checkBalance(start, end, credits, debits);
  assert.equal(BigInt(result.difference), difference);
  assert.equal(BigInt(result.expected), expected);
  assert.equal(result.matches, difference === 0n);
}
assert(rejected > 0 && rejected < 25000);
console.log("Matched integer arithmetic:", 25000 - rejected, "Rejected unsafe results:", rejected);

const unit = { currency: "INR", scale: 2 };
const accounts = Array.from({ length: 50 }, (_, id) => ({
  ...unit, id, from: "2024-01-01", through: "2024-02-29", openingMinor: 100000000, closingMinor: 100000000,
}));
const entries = [];
for (let id = 0; id < 10000; id++) {
  const source = next() % accounts.length;
  const target = (source + 1 + next() % (accounts.length - 1)) % accounts.length;
  const minor = next() % 100000 + 1;
  const row = { ...unit, kind: "transfer", transferId: id, id };
  entries.push(
    { ...row, date: "2024-01-31", accountId: source, amountMinor: -minor },
    { ...row, date: "2024-02-01", accountId: target, amountMinor: minor },
  );
  accounts[source].closingMinor -= minor;
  accounts[target].closingMinor += minor;
}
const replay = entries.map(entry => ({ ...entry })).reverse();
const report = reconcileAccounts(accounts, [...entries, ...replay]);
assert.equal(report.reconciled, true);
assert.equal(report.balances.reduce((sum, row) => sum + row.count, 0), entries.length);
assert.equal(report.balances.reduce((sum, row) => sum + row.expected, 0), 5000000000);
const missing = reconcileAccounts(accounts, entries.slice(1));
assert.deepEqual(missing.unpaired, [0]);
assert.equal(missing.reconciled, false);
console.log("Reconciled 50 accounts and 10,000 pairs after 20,000 replays. Detected the omitted leg.");

// Mixed legacy rows, independent expected totals and a second dry run after
// all source arrays change order. No Firestore client is involved.
async function checkCashMigration() {
  const migration = path.join(root, "artifacts/v2/accounts/migration.cjs");
  buildSync({ entryPoints: [path.join(root, "src/features/accounts/migration.js")],
    platform: "node", format: "cjs", bundle: true, outfile: migration });
  const { dryRunCash, compareCashLinks, recoverCashDecisions, cashManifest } = require(migration);
  const statements = accounts.map(a => ({ ...a, id: "a" + a.id, closingMinor: a.openingMinor }));
  const profile = { incomes: [], expenses: [] };
  const decisions = [];
  const expected = { count: 2000, income: 0, refund: 0, expense: 0, transferIn: 0, transferOut: 0 };
  function add(group, id, account, minor, category, transferId) {
    const row = { id, amount: (minor / 100).toFixed(2), currency: "INR", date: "2024-02-29" };
    if (transferId) row.cashTreatment = "transfer";
    if (category === "refund") row.cashTreatment = "refund";
    profile[group].push(row);
    decisions.push({ group, row, accountId: account.id, ...(transferId && { transferId }) });
    account.closingMinor += group === "expenses" ? -minor : minor;
    expected[category] += minor;
  }
  for (let i = 0; i < 400; i++) {
    const a = statements[i % statements.length], b = statements[(i + 1) % statements.length];
    add("incomes", i, a, next() % 100000 + 1, "income");
    add("incomes", String(i), b, next() % 1000 + 1, "refund");
    add("expenses", i, a, next() % 10000 + 1, "expense");
    const minor = next() % 50000 + 1;
    add("expenses", "file/" + i, a, minor, "transferOut", "pair" + i);
    add("incomes", "file/" + i, b, minor, "transferIn", "pair" + i);
  }
  // Optional retained heap sample in a separate process without the SDK.
  // Let earlier, unrelated replay fixtures leave the top-level call stack.
  if (global.gc) {
    await new Promise(resolve => setImmediate(resolve));
    global.gc();
  }
  const beforePlan = process.memoryUsage().heapUsed;
  const plan = await dryRunCash(profile, statements, decisions);
  if (global.gc) {
    const manifest = cashManifest(plan);
    global.gc();
    const afterPlan = process.memoryUsage().heapUsed;
    console.log("Approximate retained heap with plan and manifest", {
      beforePlan, afterPlan, delta: afterPlan - beforePlan, pages: manifest.pages.length,
    });
  }
  assert(plan.ready);
  assert.equal(plan.steps.length, 1600);
  assert.deepEqual(plan.totals, expected);
  const indexes = plan.locate(profile);
  const stored = plan.steps.flatMap(step => step.links.map(({ key, data, source }) =>
    ({ key, data: { ...data, index: indexes.get(source), createdAt: 1 } })));
  const reordered = { incomes: profile.incomes.slice().reverse(), expenses: profile.expenses.slice().reverse() };
  const recovered = await recoverCashDecisions(reordered, stored.reverse());
  assert.deepEqual(recovered.issues, []);
  const again = await dryRunCash(reordered, statements, recovered.decisions);
  assert.deepEqual(again.steps, plan.steps);
  assert(compareCashLinks(again, stored).matches);
  const history = path.join(root, "artifacts/v2/accounts/history.cjs");
  buildSync({ entryPoints: [path.join(root, "src/features/accounts/history.js")],
    platform: "node", format: "cjs", bundle: true, outfile: history });
  const { rebuildAccountHistory } = require(history);
  const saved = new Map(statements.map(row => [row.id, {
    ...unit, openedOn: row.from, openingMinor: row.openingMinor, balanceMinor: row.closingMinor,
    revision: 0, lastTransfer: null,
  }]));
  const transfers = [];
  for (const { links, transfer } of plan.steps) {
    if (transfer) transfers.push({ key: links[0].data.transferId, data: {
      ...transfer, debitSource: links[0].key, creditSource: links[1].key,
    } });
    for (const link of links) {
      const account = saved.get(link.data.accountId);
      account.revision++;
      if (transfer) account.lastTransfer = link.data.transferId;
      else account.lastCash = link.key;
    }
  }
  const docs = { accounts: Array.from(saved, ([key, data]) => ({ key, data })),
    transfers: transfers.reverse(), sources: stored, corrections: [] };
  const rebuilt = rebuildAccountHistory(docs);
  assert.equal(rebuilt.reduce((sum, row) => sum + row.entries.length, 0), 2000);
  for (const row of rebuilt) assert.equal(row.balanceMinor, saved.get(row.id).balanceMinor);
  assert.deepEqual(rebuildAccountHistory({ ...docs, sources: [...stored, ...stored] }), rebuilt);
  console.log("Rebuilt 50 balances from 2,000 links and 400 paired transfers after repeated reads.");
  console.log("Recovered 2,000 source links across 50 accounts. All 1,600 steps and five category totals matched.");
}
checkCashMigration().catch(error => { console.error(error); process.exitCode = 1; });
