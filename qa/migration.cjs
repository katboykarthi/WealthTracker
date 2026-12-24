const assert = require("node:assert/strict");
const path = require("node:path");
const { doc, setDoc, updateDoc, deleteDoc, getDocFromServer, serverTimestamp, writeBatch } = require("firebase/firestore");

async function checkMigration(client, outdir) {
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST, "127.0.0.1:8189");
  assert.equal(process.env.GCLOUD_PROJECT, "demo-wealthtracker");
  const { dryRunCash, compareCashLinks, recoverCashDecisions } = require(path.join(outdir, "migration.cjs"));
  const { openAccount, postCashStep, readSourceLinks } = require(path.join(outdir, "ledger.cjs"));
  const { reconcileAccounts } = require(path.join(outdir, "balances.cjs"));
  const owner = "cash-review";
  const db = client(owner);
  const other = client(owner);
  const legacy = doc(db, "wealthtrackerUsers", owner);
  const ref = (group, id, user = db) => doc(user, "profiles", owner, group, id);
  const read = async target => (await getDocFromServer(target)).data();
  const denied = promise => assert.rejects(promise, { code: "permission-denied" });
  const a = { id: "a", name: "Savings", currency: "INR", scale: 2, openingMinor: 0, closingMinor: 15000,
    openedOn: "2024-01-01", from: "2024-01-01", through: "2024-02-29" };
  const b = { ...a, id: "b", openingMinor: -1000, closingMinor: 49000 };
  const accounts = [a, b];
  const salary = { id: 7, amount: 1000.05, currency: "INR", date: "2024-01-01", month: "2024-01", notes: "private" };
  const refund = { ...salary, id: "7", date: "2024-01-03", amount: "0.20", cashTreatment: "refund" };
  const expense = { ...salary, amount: "350.25", date: "2024-01-02" };
  const debit = { ...salary, id: "bank/₹", amount: 500, date: "2024-01-31", cashTreatment: "transfer" };
  const credit = { ...debit, date: "2024-02-01", month: "2024-02" };
  await setDoc(legacy, { incomes: [salary, refund, credit], expenses: [expense, debit], assets: [{ id: "a" }] });
  const original = await read(legacy);
  function decide(data, transferId) {
    return ["incomes", "expenses"].flatMap(group => data[group].map(row => ({
      group, row, accountId: row.id === debit.id && group === "incomes" ? "b" : "a",
      ...(row.cashTreatment === "transfer" && { transferId }),
    })));
  }
  const prepare = (data, transferId) => dryRunCash(data, accounts, decide(data, transferId));
  const plan = await prepare(original, "transfer1");
  assert(plan.ready);
  assert.deepEqual(plan.totals, { count: 5, income: 100005, expense: 35025, refund: 20,
    transferIn: 50000, transferOut: 50000 });
  assert.equal(plan.steps.length, 4);
  assert.deepEqual(await readSourceLinks(db, owner), []);
  for (const item of accounts) await openAccount(db, owner, item.id, item);
  const first = plan.steps[0].links[0];
  const link = ref("sources", first.key);
  const checkpoint = ref("checkpoints", plan.runId);
  const unfinished = doc(checkpoint, "pending", "0");
  const details = { ...first.data, index: 0, createdAt: serverTimestamp() };
  for (const user of [client(null), client("other-cash-owner")]) {
    await denied(readSourceLinks(user, owner));
    await denied(read(ref("sources", first.key, user)));
    await denied(read(ref("checkpoints", plan.runId, user)));
    await denied(read(doc(ref("checkpoints", plan.runId, user), "pending", "0")));
    await denied(postCashStep(user, owner, plan, 0));
  }
  // Exercise the candidate rules without the repository.
  function advance(batch, key, mark = {}) {
    batch.update(checkpoint, { completed: 1, keys: [key], sequences: [0], ...mark });
    batch.update(unfinished, { sequences: [1, 2, 3] });
  }
  function rawCash(key, overrides = {}, editOriginal = false, mark = {}) {
    const entry = { ...details, ...overrides };
    const batch = writeBatch(db);
    batch.set(ref("sources", key), entry);
    batch.update(ref("accounts", "a"), { revision: 1, balanceMinor: entry.amountMinor, lastCash: key });
    if (mark) advance(batch, key, mark);
    if (editOriginal) batch.update(legacy, { assets: [] });
    return batch.commit();
  }
  const header = ref("manifests", plan.runId);
  const page = doc(header, "pages", "0");
  const { cashManifest } = require(path.join(outdir, "migration.cjs"));
  const manifest = cashManifest(plan);
  await assert.rejects(postCashStep(db, owner, plan, 0), { code: "ledger-conflict" });
  await denied(rawCash(first.key));
  await denied(setDoc(header, manifest.header));
  await denied(setDoc(page, manifest.pages[0]));
  for (const reviewer of [client(owner, { cashReviewerFor: owner }), client("reviewer", { cashReviewerFor: "stranger" })]) {
    await denied(setDoc(ref("manifests", plan.runId, reviewer), manifest.header));
  }
  await require("./reviewer.cjs").approve(client, outdir, owner, original, accounts, decide(original, "transfer1"));
  assert.deepEqual(await read(header), manifest.header);
  assert.deepEqual(await read(checkpoint), { completed: 0, reviewId: plan.reviewId, keys: [], sequences: [] });
  assert.deepEqual(await read(unfinished), { number: 0, sequences: [0, 1, 2, 3] });
  await denied(deleteDoc(checkpoint));
  await denied(deleteDoc(unfinished));
  await denied(updateDoc(unfinished, { number: -1, sequences: [] }));
  const noReceipt = writeBatch(db);
  advance(noReceipt, first.key);
  await denied(noReceipt.commit());
  await denied(rawCash(first.key, {}, false, null));
  await denied(rawCash(first.key, {}, false, { completed: 2 }));
  await denied(rawCash(first.key, {}, false, { sequences: [1] }));
  await denied(rawCash(first.key, {}, false, { reviewId: "0".repeat(64) }));
  const reviewer = client("demo-reviewer", { cashReviewerFor: owner });
  const sealed = ref("manifests", plan.runId, reviewer);
  await denied(updateDoc(sealed, { sourceCount: 1 }));
  await denied(deleteDoc(sealed));
  await denied(setDoc(doc(sealed, "pages", "0"), manifest.pages[0]));
  await denied(setDoc(doc(sealed, "pages", "1"), manifest.pages[0]));
  await denied(read(ref("accounts", "a", reviewer)));
  await denied(read(ref("manifests", plan.runId, client("not-owner"))));
  await denied(read(page));
  await denied(updateDoc(header, { stepCount: 999 }));
  await denied(deleteDoc(header));
  await denied(rawCash(first.key, { sequence: 1 }));
  await denied(rawCash(first.key, { version: "0".repeat(64) }));
  await denied(rawCash(first.key, { runId: "f".repeat(64) }));
  await openAccount(db, owner, "other", a);
  const wrongAccount = writeBatch(db);
  advance(wrongAccount, first.key);
  wrongAccount.set(link, { ...details, accountId: "other" });
  wrongAccount.update(ref("accounts", "other"), { revision: 1, balanceMinor: details.amountMinor, lastCash: first.key });
  await denied(wrongAccount.commit());
  assert.equal((await read(ref("accounts", "other"))).revision, 0);
  await denied(setDoc(link, details));
  await denied(rawCash("0".repeat(64)));
  await denied(rawCash(first.key, { index: 1 }));
  await denied(rawCash(first.key, { amountMinor: 100004 }));
  await denied(rawCash(first.key, { kind: "refund" }));
  await denied(rawCash(first.key, { notes: "invalid" }));
  await denied(rawCash(first.key, { revision: 1 }));
  await denied(rawCash(first.key, {}, true));
  assert.deepEqual(await read(legacy), original);
  assert.equal(await read(link), undefined);
  assert.equal((await read(ref("accounts", "a"))).revision, 0);
  await assert.rejects(postCashStep(db, owner, plan, 1), { code: "ledger-conflict" });
  assert.equal(await postCashStep(db, owner, plan, 0), "posted");
  assert.deepEqual(await read(checkpoint), { completed: 1, reviewId: plan.reviewId, keys: [first.key], sequences: [0] });
  assert.deepEqual(await read(unfinished), { number: 0, sequences: [1, 2, 3] });
  const reused = writeBatch(db);
  reused.update(checkpoint, { completed: 2, sequences: [1], keys: [first.key] });
  reused.update(unfinished, { sequences: [2, 3] });
  await denied(reused.commit());
  await denied(deleteDoc(link));
  await denied(updateDoc(link, { accountId: "b" }));
  assert.equal(await postCashStep(other, owner, plan, 0), "replayed");
  assert.equal(await postCashStep(db, owner, plan, 1), "posted");
  const interrupted = compareCashLinks(plan, await readSourceLinks(other, owner));
  assert(!interrupted.matches && interrupted.missing.length === 3);

  const edited = { ...original, incomes: [{ ...salary, notes: "changed" }, refund, credit] };
  await setDoc(legacy, edited);
  await assert.rejects(postCashStep(other, owner, plan, 2), { code: "source-conflict" });
  await assert.rejects(postCashStep(other, owner, await prepare(edited, "transfer1"), 0), { code: "ledger-conflict" });
  await updateDoc(legacy, { incomes: [salary, credit] });
  await assert.rejects(postCashStep(db, owner, plan, 2), { code: "source-conflict" });
  assert.deepEqual(compareCashLinks(plan, await readSourceLinks(db, owner)), interrupted);
  const reordered = { ...original, incomes: [credit, salary, refund], expenses: [debit, expense] };
  await setDoc(legacy, reordered);
  const resumed = await prepare(await read(legacy), "transfer1");
  const restarted = client(owner);
  for (const i of [0, 1]) assert.equal(await postCashStep(restarted, owner, resumed, i), "replayed");
  assert.equal(await postCashStep(restarted, owner, plan, 2), "posted");
  assert.equal((await read(ref("accounts", "a"))).balanceMinor, 65000);
  const alternate = await prepare(reordered, "transfer2");
  await assert.rejects(postCashStep(other, owner, alternate, 3), { code: "ledger-conflict" });
  await assert.rejects(postCashStep(other, owner, alternate, 0), { code: "ledger-conflict" });
  const race = await Promise.allSettled([postCashStep(db, owner, plan, 3), postCashStep(other, owner, alternate, 3)]);
  assert.equal(race.filter(result => result.status === "fulfilled").length, 1);
  assert.equal(race.find(result => result.status === "rejected").reason.code, "ledger-conflict");
  const [winner, loser] = race[0].status === "fulfilled" ? [plan, alternate] : [alternate, plan];
  await assert.rejects(postCashStep(restarted, owner, loser, 3), { code: "ledger-conflict" });
  assert.equal(await read(ref("transfers", loser.steps[3].links[0].data.transferId)), undefined);
  const event = await read(ref("transfers", winner.steps[3].links[0].data.transferId));
  assert.equal(event.debitSource, winner.steps[3].links[0].key);
  assert.equal(event.creditSource, winner.steps[3].links[1].key);
  // Even with up-to-date revisions and correct resulting balances the two
  // source keys cannot be used to authorize another event.
  const duplicate = writeBatch(other);
  duplicate.set(ref("transfers", "duplicate", other), { ...event, fromRevision: 4, toRevision: 1,
    createdAt: serverTimestamp() });
  duplicate.update(ref("accounts", "a", other), { revision: 5, balanceMinor: -35000, lastTransfer: "duplicate" });
  duplicate.update(ref("accounts", "b", other), { revision: 2, balanceMinor: 99000, lastTransfer: "duplicate" });
  await denied(duplicate.commit());
  assert.equal(await read(ref("transfers", "duplicate")), undefined);
  // An existing ordinary entry is also immutable when the destination
  // is different and has the correct opening balance and revision.
  await openAccount(db, owner, "c", a);
  const reassign = writeBatch(other);
  reassign.set(ref("sources", first.key, other), { ...details, index: 1, accountId: "c" });
  reassign.update(ref("accounts", "c", other), { revision: 1, balanceMinor: 100005, lastCash: first.key });
  await denied(reassign.commit());
  assert.equal((await read(ref("accounts", "c"))).balanceMinor, 0);
  for (const i of winner.steps.keys()) assert.equal(await postCashStep(restarted, owner, winner, i), "replayed");
  const stored = await readSourceLinks(restarted, owner);
  assert.equal(stored.length, 5);
  assert(!JSON.stringify(stored).includes("private"));
  const current = await read(doc(restarted, "wealthtrackerUsers", owner));
  const recovered = await recoverCashDecisions(current, stored);
  assert.deepEqual(recovered.issues, []);
  const rebuilt = await dryRunCash(current, accounts, recovered.decisions);
  assert.deepEqual(rebuilt.steps, winner.steps);
  assert.equal(await postCashStep(restarted, owner, rebuilt, 3), "replayed");
  const changed = await recoverCashDecisions({ ...edited, expenses: [expense] }, stored);
  assert.deepEqual(changed.issues.map(row => row.reason), ["source-changed", "source-missing"]);
  assert.equal(changed.decisions.length, 3);
  assert(compareCashLinks(winner, stored).matches);
  assert.equal(compareCashLinks(loser, stored).changed.length, 2);
  const postings = stored.map(({ key, data }) => {
    const { transferId, ...entry } = data;
    return { ...entry, id: key, ...(transferId && { transferId }) };
  });
  assert.deepEqual(reconcileAccounts(accounts, postings), winner.review.report);
  for (const item of accounts) {
    const saved = await read(ref("accounts", item.id, restarted));
    assert.equal(saved.balanceMinor, item.closingMinor);
    assert.equal(saved.revision, item === a ? 4 : 1);
  }
  assert.deepEqual(await read(legacy), reordered);
  console.log("Passed durable source links, interrupted cash migration, changed records, competing transfer IDs and replay.");
}

module.exports = { checkMigration };
