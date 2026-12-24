const assert = require("node:assert/strict");
const path = require("node:path");
const { collection, doc, getDocFromServer, getDocs, setDoc, updateDoc, deleteDoc, serverTimestamp,
  writeBatch } = require("firebase/firestore");

async function checkLedger(client, outdir) {
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST, "127.0.0.1:8189");
  assert.equal(process.env.GCLOUD_PROJECT, "demo-wealthtracker");
  const { openAccount, postTransfer, postCashStep, readAccountHistory } = require(path.join(outdir, "ledger.cjs"));
  const { dryRunCash } = require(path.join(outdir, "migration.cjs"));
  const { reversal, transferPostings } = require(path.join(outdir, "transfers.cjs"));
  const { reviewAccountMapping, transferFromReview } = require(path.join(outdir, "mapping.cjs"));
  const { reconcileAccounts } = require(path.join(outdir, "balances.cjs"));
  const owner = "ledger-owner";
  const db = client(owner);
  const other = client(owner);
  const stranger = client("ledger-stranger");
  const account = (id, user = db) => doc(user, "profiles", owner, "accounts", id);
  const transfer = (id, user = db) => doc(user, "profiles", owner, "transfers", id);
  const read = async ref => (await getDocFromServer(ref)).data();
  const denied = promise => assert.rejects(promise, { code: "permission-denied" });
  const unit = { currency: "INR", scale: 2 };
  const source = { ...unit, name: "Savings", openingMinor: 100000, openedOn: "2024-01-01" };
  const target = { ...source, openingMinor: -1000 };
  const initial = [
    { ...source, id: "a", from: source.openedOn, through: "2024-03-31", closingMinor: 50000 },
    { ...target, id: "b", from: target.openedOn, through: "2024-03-31", closingMinor: 49000 },
  ];
  const row = { id: "file/2", name: "Savings", amount: 500, currency: "INR", cashTreatment: "transfer",
    statement: { account: "Same nickname", reference: "item" } };
  const legacy = doc(db, "wealthtrackerUsers", owner);
  await setDoc(legacy, { phase: "app", incomes: [{ ...row, date: "2024-02-01" }],
    expenses: [{ ...row, date: "2024-01-31" }], assets: [{ id: "a", value: 1000 }] });
  const original = await read(legacy);
  const decisions = [
    { group: "expenses", row: original.expenses[0], accountId: "a", transferId: "move" },
    { group: "incomes", row: original.incomes[0], accountId: "b", transferId: "move" },
  ];
  assert.equal(reviewAccountMapping(original, initial, []).ready, false);
  const plan = reviewAccountMapping(original, initial, decisions);
  assert(plan.ready);
  const migration = await dryRunCash(original, initial, decisions);
  await require("./reviewer.cjs").approve(client, outdir, owner, original, initial, decisions);
  const unsupported = { app: { options: { projectId: "another-demo" } } };
  await assert.rejects(openAccount(unsupported, owner, "a", source), /requires the demo project/);
  assert.equal(await openAccount(db, owner, "a", source), "opened");
  assert.equal(await openAccount(db, owner, "b", target), "opened");
  const before = await Promise.all([read(account("a")), read(account("b"))]);
  const move = transferFromReview(plan, "move", new Map(initial.map(({ id }, i) => [id, before[i].revision])));
  for (const user of [stranger, client(null)]) {
    await denied(read(account("a", user)));
    await denied(setDoc(account("new", user), before[0]));
    await denied(updateDoc(account("a", user), { balanceMinor: 0 }));
    await denied(postTransfer(user, owner, "move", move));
    await denied(setDoc(transfer("move", user), { ...move, createdAt: serverTimestamp() }));
  }
  await denied(getDocs(collection(db, "profiles", owner, "accounts")));
  await denied(getDocs(collection(db, "profiles", owner, "transfers")));
  await denied(setDoc(doc(db, "profiles", owner), { ownerUid: owner }));
  await denied(setDoc(account("mismatch"), { ...before[0], balanceMinor: 0 }));
  await denied(setDoc(account("bad-day"), { ...before[0], openedOn: "2024-02-30" }));
  await denied(setDoc(account("extra"), { ...before[0], reference: "bank" }));
  await denied(setDoc(account("unit"), { ...before[0], scale: 3 }));
  await denied(setDoc(account("blank"), { ...before[0], name: "\t" }));
  await denied(deleteDoc(account("a")));
  await denied(updateDoc(account("a"), { balanceMinor: 10, revision: 1, lastTransfer: "move" }));

  // Write directly to the emulator to exercise rule checks independently of
  // the repository. Rejections must leave all three documents unchanged.
  function direct(id, event = {}, out = {}, incoming = {}, omitTarget = false) {
    const batch = writeBatch(db);
    batch.set(transfer(id), { ...move, createdAt: serverTimestamp(), ...event });
    batch.update(account("a"), { balanceMinor: 50000, revision: 1, lastTransfer: id, ...out });
    if (!omitTarget) batch.update(account("b"), { balanceMinor: 49000, revision: 1, lastTransfer: id, ...incoming });
    return batch.commit();
  }
  await denied(setDoc(transfer("move"), { ...move, createdAt: serverTimestamp() }));
  await denied(direct("move", {}, {}, {}, true));
  await denied(direct("move", {}, {}, { balanceMinor: 49001 }));
  await denied(direct("move", {}, { openingMinor: 50000 }));
  await denied(direct("move", {}, { revision: 2 }));
  await denied(direct("move", { fromRevision: 1 }));
  await denied(direct("move", { currency: "USD" }));
  await denied(direct("move", { creditDate: "2024-02-30" }));
  await denied(direct("move", { debitDate: "2023-12-31" }));
  await denied(direct("move", { amountMinor: 0 }));
  await denied(direct("move", { createdAt: null }));
  await denied(direct("move", { extra: "invalid" }));
  await denied(direct("move", { debitSource: migration.steps[0].links[0].key }));
  await denied(direct("move", { debitSource: migration.steps[0].links[0].key,
    creditSource: migration.steps[0].links[1].key }));
  await denied(direct("move", { from: "b" }));
  await denied(direct("r-move"));
  await assert.rejects(postTransfer(db, owner, "move", { ...move, to: "missing" }), /Missing transfer account/);
  assert.equal(await read(transfer("move")), undefined);
  assert.deepEqual(await Promise.all([read(account("a")), read(account("b"))]), before);

  await assert.rejects(postTransfer(db, owner, "move", { ...move, createdAt: 0 }), /Unexpected transfer field/);
  const simultaneous = await Promise.all([db, other].map(user => postCashStep(user, owner, migration, 0)));
  assert.deepEqual(simultaneous.sort(), ["posted", "replayed"]);
  assert.equal(await postCashStep(other, owner, migration, 0), "replayed");
  await assert.rejects(postTransfer(other, owner, "move", move), { code: "ledger-conflict" });
  assert.equal(await openAccount(other, owner, "a", source), "replayed");
  await assert.rejects(openAccount(other, owner, "a", target), { code: "ledger-conflict" });
  await assert.rejects(postTransfer(db, owner, "move", { ...move, amountMinor: 1 }), { code: "ledger-conflict" });
  await assert.rejects(postTransfer(other, owner, "stale", move), { code: "ledger-conflict" });
  await denied(read(transfer("move", stranger)));
  await denied(deleteDoc(transfer("move")));
  await denied(updateDoc(transfer("move"), { amountMinor: 1 }));
  await denied(updateDoc(account("a"), { balanceMinor: 0, lastTransfer: "move", revision: 2 }));
  const saved = await read(transfer("move", other));
  assert(saved.createdAt.toMillis() > 0);
  const postings = transferPostings("move", saved);
  assert.deepEqual(reconcileAccounts(initial, postings), plan.report);
  for (const item of initial) assert.equal((await read(account(item.id, other))).balanceMinor, item.closingMinor);

  const competing = { ...move, amountMinor: 5, fromRevision: 1, toRevision: 1 };
  const raced = await Promise.allSettled([db, other].map((user, i) =>
    postTransfer(user, owner, "race" + i, competing)));
  assert.equal(raced.filter(r => r.status === "fulfilled").length, 1);
  assert.equal(raced.find(r => r.status === "rejected").reason.code, "ledger-conflict");
  const winner = "race" + raced.findIndex(r => r.status === "fulfilled");
  assert.equal(await read(transfer("race" + raced.findIndex(r => r.status === "rejected"))), undefined);
  const reverse = reversal("move", saved, "2024-03-01", 2, 2);
  const wrong = { ...reverse, amountMinor: 49999 };
  await assert.rejects(postTransfer(db, owner, "r-move", wrong), /Invalid reversal/);
  await denied(direct("r-move", wrong, { balanceMinor: 99994, revision: 3 }, { balanceMinor: -994, revision: 3 }));
  const early = { ...reverse, debitDate: move.debitDate, creditDate: move.debitDate };
  await denied(direct("r-move", early, { balanceMinor: 99995, revision: 3 }, { balanceMinor: -995, revision: 3 }));
  assert.equal(await postTransfer(db, owner, "r-move", reverse), "posted");
  assert.equal(await postTransfer(other, owner, "r-move", reverse), "replayed");
  assert.equal((await read(account("a"))).balanceMinor, source.openingMinor - 5);
  assert.equal((await read(account("b"))).balanceMinor, target.openingMinor + 5);
  const undoWinner = reversal(winner, competing, "2024-03-02", 3, 3);
  await postTransfer(other, owner, "r-" + winner, undoWinner);
  assert.equal(await postCashStep(db, owner, migration, 0), "replayed");
  const history = await Promise.all(["move", winner, "r-move", "r-" + winner].map(async id =>
    transferPostings(id, await read(transfer(id)))));
  const closing = initial.map(item => ({ ...item, closingMinor: item.openingMinor }));
  const report = reconcileAccounts(closing, history.flat());
  assert(report.reconciled && report.balances.every(item => item.count === 4));
  for (const item of initial) {
    const current = await read(account(item.id));
    assert.equal(current.revision, 4);
    assert.equal(current.balanceMinor, item.openingMinor);
  }
  assert.deepEqual(await read(transfer("move")), saved);
  assert.deepEqual(await read(legacy), original);
  const replayed = await readAccountHistory(other, owner, 2);
  assert.deepEqual(replayed.map(row => row.balanceMinor), [source.openingMinor, target.openingMinor]);
  for (const account of replayed) {
    assert.deepEqual(account.entries.map(entry => entry.id), ["move", winner, "r-move", "r-" + winner]);
  }
  console.log("Passed owner-only demo ledger, explicit mapping, atomic transfers, stale revisions, retries and reversals.");

  // Place a manual transfer across the first and last default page. Use a
  // second reader with different page boundaries to check every account.
  const many = "ledger-pages";
  const writer = client(many);
  const batch = writeBatch(writer);
  const expected = Array.from({ length: 201 }, (_, index) => {
    const id = "account-" + String(index).padStart(3, "0");
    const openingMinor = index - 100;
    batch.set(doc(writer, "profiles", many, "accounts", id), {
      ...source, openingMinor, balanceMinor: openingMinor, revision: 0, lastTransfer: null,
    });
    return [id, openingMinor];
  });
  await batch.commit();
  await postTransfer(writer, many, "across", { ...move, from: expected[0][0], to: expected[200][0], amountMinor: 15 });
  expected[0][1] -= 15;
  expected[200][1] += 15;
  const pages = await readAccountHistory(client(many), many);
  assert.deepEqual(pages.map(row => [row.id, row.balanceMinor]), expected);
  assert.deepEqual(await readAccountHistory(writer, many, 67), pages);
  console.log("Rebuilt 201 account balances across 100- and 67-record pages, including a transfer across pages.");
}

module.exports = { checkLedger };
