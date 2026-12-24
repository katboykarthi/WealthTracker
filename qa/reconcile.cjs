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
