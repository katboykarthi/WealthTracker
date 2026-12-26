const assert = require("node:assert/strict");
const path = require("node:path");
const { doc, getDocFromServer, setDoc, deleteDoc, updateDoc, writeBatch, serverTimestamp, Timestamp,
  Transaction, collection, getDocsFromServer, limit, query } = require("firebase/firestore");

const denied = promise => assert.rejects(promise, { code: "permission-denied" });
const read = async ref => (await getDocFromServer(ref)).data();
const unit = { currency: "INR", scale: 2 };
const day = "2024-03-10";
const cash = { id: 7, amount: "100.50", date: "2024-01-01", currency: "INR" };
const refund = { ...cash, id: "7", amount: 1.5, date: "2024-01-03", cashTreatment: "refund" };
const debit = { ...cash, id: "file/1", amount: 20, date: "2024-01-31", cashTreatment: "transfer" };
const original = {
  incomes: [cash, refund, { ...debit, date: "2024-02-01" }],
  expenses: [{ ...cash, amount: 2, date: "2024-01-02" }, debit],
  assets: [{ id: 1, value: 5000, currency: "INR" }, { id: "1", value: 10, currency: "USD" }],
  liabilities: [{ id: "loan", value: 1000, currency: "INR" }],
  goals: [{ id: 8, linkedAssetId: 1 }], snapshots: [{ id: 12, value: 3800, currency: "INR", date: "2024-01-01" }],
  updatedAt: new Timestamp(1704100000, 123000),
};
const a = { ...unit, name: "Current", id: "a", from: "2024-01-01", through: "2024-02-29",
  openedOn: "2024-01-01", openingMinor: 1500, closingMinor: 9500 };
const b = { ...a, id: "b", openingMinor: -300, closingMinor: 1700 };
const choices = ["incomes", "expenses"].flatMap(group => original[group].map(row => ({
  group, row, accountId: row.id === debit.id && group === "incomes" ? "b" : "a",
  ...(row.cashTreatment === "transfer" && { transferId: "move" }),
})));

async function checkRollback(client, outdir) {
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST, "127.0.0.1:8189");
  assert.equal(process.env.GCLOUD_PROJECT, "demo-wealthtracker");
  const ledger = require(path.join(outdir, "ledger.cjs"));
  const { dryRunCash } = require(path.join(outdir, "migration.cjs"));
  const { makeBackup, readBackup } = require(path.join(outdir, "archive.cjs"));
  const { valueWealth } = require(path.join(outdir, "valuation.cjs"));
  const { cashTotals } = require(path.join(outdir, "cash.cjs"));
  function evidence(profile) {
    const arrays = ["assets", "liabilities", "goals", "snapshots", "incomes", "expenses"];
    return {
      groups: arrays.map(group => ({ count: profile[group].length, ids: profile[group].map(row => row.id) })),
      links: profile.goals.map(goal => goal.linkedAssetId), snapshots: profile.snapshots,
      worth: ["INR", "USD"].map(currency => valueWealth(profile.assets, profile.liabilities, currency, day).netWorth),
      totals: cashTotals(profile.incomes, profile.expenses),
    };
  }
  for (const partial of [true, false]) {
    const owner = partial ? "rollback-partial" : "rollback-full";
    const db = client(owner);
    const other = client(owner);
    const legacy = doc(db, "wealthtrackerUsers", owner);
    const ref = (group, id, user = db) => doc(user, "profiles", owner, group, id);
    const account = id => ref("accounts", id);
    assert.deepEqual(await ledger.readAccountHistory(db, owner), []);
    for (const size of [0, 1.5, 101]) {
      await assert.rejects(ledger.readAccountHistory(db, owner, size), /Invalid history page/);
    }
    await setDoc(legacy, original);
    const backup = makeBackup(owner, await read(legacy));
    const restored = readBackup(await backup.file.text(), owner, (s, n) => new Timestamp(s, n));
    assert.deepEqual(restored, original);
    const before = evidence(restored);
    assert.deepEqual(before.worth, [4000, 10]);
    assert.deepEqual(before.totals, { income: 100.5, expense: 0.5, net: 100 });
    const plan = await dryRunCash(restored, [a, b], choices);
    await require("./reviewer.cjs").approve(client, outdir, owner, restored, [a, b], choices);
    assert(plan.ready);
    const { runId } = plan;
    const marker = ref("rollbacks", runId);
    for (const item of [a, b]) await ledger.openAccount(db, owner, item.id, item);
    const count = partial ? 2 : 4;
    for (let i = 0; i < count; i++) await ledger.postCashStep(db, owner, plan, i);
    const sources = await ledger.readSourceLinks(db, owner, runId);
    const imported = await ledger.readAccountHistory(other, owner, 1);
    assert.deepEqual(imported.map(row => row.entries.length), partial ? [2, 0] : [4, 1]);
    assert.deepEqual(imported.map(row => row.balanceMinor), partial ? [11350, -300] : [9500, 1700]);
    if (!partial) {
      assert.equal(imported[0].entries[3].date, debit.date);
      assert.equal(imported[1].entries[0].date, "2024-02-01");
    }
    const key = plan.steps[0].links[0].key;
    const receipt = ref("corrections", key);
    await assert.rejects(ledger.rollbackCash(db, owner, runId), /Close the cash migration/);
    await assert.rejects(ledger.closeCashRun(db, owner, plan, "2024-01-01"), /Invalid rollback/);
    await denied(setDoc(marker, { date: "2024-01-01", anchor: key, createdAt: serverTimestamp() }));
    for (const user of [client(null), client("outsider")]) {
      await denied(ledger.readAccountHistory(user, owner, 1));
      for (const group of ["accounts", "corrections", "transfers", "sources"]) {
        await denied(getDocsFromServer(query(collection(user, "profiles", owner, group), limit(1))));
      }
      await denied(read(ref("corrections", key, user)));
      await denied(ledger.closeCashRun(user, owner, plan, day));
      await denied(ledger.correctCash(user, owner, key, day, count));
    }

    const current = await read(account("a"));
    const expected = { ...unit, accountId: "a", date: day, amountMinor: -10050, revision: count,
      createdAt: serverTimestamp() };
    function rawCorrection(fields, change = 0) {
      const batch = writeBatch(db);
      const entry = { ...expected, ...fields };
      batch.set(receipt, entry);
      batch.update(account("a"), { balanceMinor: current.balanceMinor + entry.amountMinor + change,
        revision: count + 1, lastCorrection: key });
      return batch.commit();
    }
    await denied(setDoc(receipt, expected));
    await denied(rawCorrection({ amountMinor: -10049 }));
    await denied(rawCorrection({ date: "2023-12-31" }));
    await denied(rawCorrection({ revision: count - 1 }));
    await denied(rawCorrection({}, 1));
    await denied(rawCorrection({ extra: true }));
    await assert.rejects(ledger.correctCash(db, owner, key, day, count - 1), { code: "ledger-conflict" });
    assert.deepEqual(await read(account("a")), current);
    assert.equal(await read(receipt), undefined);
    if (partial) {
      const results = await Promise.all([db, other].map(user => ledger.correctCash(user, owner, key, day, count)));
      assert.deepEqual(results.sort(), ["corrected", "replayed"]);
      await assert.rejects(ledger.postCashBatch(other, owner, plan, 1), { code: "ledger-conflict" });
      assert.equal((await read(ref("checkpoints", runId))).completed, count);
      assert.deepEqual(await ledger.readSourceLinks(db, owner), sources);
      await assert.rejects(ledger.correctCash(other, owner, key, "2024-03-11", count), { code: "ledger-conflict" });
    } else {
      const leg = plan.steps[3].links[0].key;
      await assert.rejects(ledger.correctCash(db, owner, leg, day, 4), /Invalid cash correction/);
    }

    assert.equal(await ledger.closeCashRun(db, owner, plan, day), "closed");
    assert.equal(await ledger.closeCashRun(other, owner, plan, day), "replayed");
    await assert.rejects(ledger.closeCashRun(db, owner, plan, "2024-03-11"), { code: "ledger-conflict" });
    await denied(deleteDoc(marker));
    await denied(updateDoc(marker, { date: "2024-03-11" }));
    await assert.rejects(ledger.postCashStep(other, owner, plan, partial ? 2 : 0), { code: "ledger-closed" });
    if (partial) {
      const row = plan.steps[2].links[0];
      const now = await read(account("a"));
      const batch = writeBatch(db);
      batch.set(ref("sources", row.key), { ...row.data, index: 1, revision: now.revision, createdAt: serverTimestamp() });
      batch.update(account("a"), { balanceMinor: now.balanceMinor + 150, revision: now.revision + 1, lastCash: row.key });
      await denied(batch.commit());
      assert.equal(await read(ref("sources", row.key)), undefined);
    }
    const cursor = ref("reverse", runId);
    await denied(setDoc(cursor, { key, sequence: 0, count: 2 }));
    await denied(read(ref("reverse", runId, client("foreign"))));
    const one = await ledger.rollbackCash(db, owner, runId, 1);
    assert.equal((await read(cursor)).count, 1);
    await denied(updateDoc(cursor, { count: 2 }));
    await denied(deleteDoc(cursor));
    assert.deepEqual(one, { corrected: 1, replayed: 0, remaining: count - 1 });
    if (!partial) {
      // Independent activity lands between the first reversal and the restart.
      const later = { ...unit, from: "b", to: "a", amountMinor: 333, fromRevision: 2, toRevision: 5,
        debitDate: "2024-03-11", creditDate: "2024-03-11", reversalOf: null };
      await ledger.postTransfer(other, owner, "later", later);
    }
    const fresh = client(owner);
    const result = await ledger.rollbackCash(fresh, owner, runId);
    assert.deepEqual(result, partial ? { corrected: 0, replayed: 2, remaining: 0 }
      : { corrected: 3, replayed: 1, remaining: 0 });
    const replay = await ledger.rollbackCash(db, owner, runId);
    assert.deepEqual(await measure(() => ledger.rollbackCash(other, owner, runId)), { total: 0, legacy: 0 });
    assert.deepEqual(replay, { corrected: 0, replayed: count, remaining: 0 });
    await denied(deleteDoc(receipt));
    await denied(updateDoc(receipt, { amountMinor: 0 }));
    assert.equal((await read(receipt)).amountMinor, -10050);
    assert.equal((await read(account("a"))).balanceMinor, a.openingMinor + (partial ? 0 : 333));
    assert.equal((await read(account("b"))).balanceMinor, b.openingMinor - (partial ? 0 : 333));
    assert.equal((await read(account("a"))).revision, partial ? 4 : 9);
    assert.equal((await read(account("b"))).revision, partial ? 0 : 3);
    const report = await ledger.readAccountHistory(fresh, owner, 2);
    assert.deepEqual(await ledger.readAccountHistory(other, owner, 1), report);
    assert.deepEqual(await ledger.readAccountHistory(db, owner), report);
    assert.deepEqual(report.map(item => item.balanceMinor), partial ? [1500, -300] : [1833, -633]);
    assert.deepEqual(report[0].entries.map(row => row.kind), partial
      ? ["income", "expense", "correction", "correction"]
      : ["income", "expense", "refund", "transfer", "reversal", "transfer", "correction", "correction", "correction"]);
    if (!partial) {
      assert.deepEqual(report[1].entries.map(row => row.balanceMinor), [1700, -300, -633]);
      for (const group of ["accounts", "corrections", "transfers", "sources"]) {
        const path = collection(db, "profiles", owner, group);
        await denied(getDocsFromServer(path));
        await denied(getDocsFromServer(query(path, limit(101))));
      }
    }
    assert.deepEqual(await ledger.readSourceLinks(fresh, owner, runId), sources);
    const after = await read(legacy);
    assert.deepEqual(evidence(after), before);
    assert.deepEqual(after, restored);
  }
  console.log("Passed partial and full cash rollback, corrections, preserved later activity and legacy backup checks.");
  console.log("Rebuilt identical owner history with 1, 2 and 100 document pages after rollback.");
  await checkReturn(client, outdir, ledger, dryRunCash, makeBackup, readBackup);
  await checkReturn(client, outdir, ledger, dryRunCash, makeBackup, readBackup, true);
  await checkReturn(client, outdir, ledger, dryRunCash, makeBackup, readBackup, true, true);
  await checkBatches(client, outdir, ledger, dryRunCash);
  await checkSparse(client, outdir, ledger, dryRunCash);
  await sampleReads(client, ledger, dryRunCash, outdir);
}

async function checkReturn(client, outdir, ledger, dryRunCash, makeBackup, readBackup, writable = false, mapped = false) {
  const owner = mapped ? "mapped-session" : writable ? "writable-session" : "return-activity";
  const db = client(owner);
  const fresh = client(owner);
  const profile = connection => doc(connection, "wealthtrackerUsers", owner);
  const accounts = [a, b];
  const openings = accounts.map(row => ({ id: row.id, kind: "open", date: row.openedOn,
    type: "Cash", name: row.name + row.id, group: "", value: row.openingMinor, currency: "INR" }));
  const returnChoices = mapped ? [
    { id: "b", target: "new-reserve", create: { name: "Recovery reserve", type: "Savings", group: "" } },
    { id: "a", target: "daily" },
  ] : undefined;
  const existing = mapped ? [{ ...openings[0], id: "daily" },
    { ...openings[1], id: "unrelated", value: 7800 }] : openings;
  const saved = { ...original, accountBook: { version: 1, events: existing } };
  await setDoc(profile(db), saved);
  const backup = await makeBackup(owner, saved).file.text();
  const plan = await dryRunCash(saved, accounts, choices, returnChoices);
  await require("./reviewer.cjs").approve(client, outdir, owner, saved, accounts, choices,
    { freezeLegacy: true, returnChoices: returnChoices?.slice().reverse() });
  for (const row of accounts) await ledger.openAccount(db, owner, row.id, row);
  if (mapped) {
    const changed = await dryRunCash(saved, accounts, choices, [{ ...returnChoices[0], target: "another" }, returnChoices[1]]);
    await assert.rejects(ledger.freezeLegacy(db, owner, changed, backup), { code: "ledger-conflict" });
    await denied(updateDoc(doc(db, "profiles", owner, "manifests", plan.runId), { destinations: [] }));
  }
  await ledger.freezeLegacy(db, owner, plan, backup);
  await ledger.postCashBatch(db, owner, plan, 4);
  const later = { ...unit, from: "b", to: "a", amountMinor: 333, fromRevision: writable ? 1 : 2, toRevision: writable ? 4 : 5,
    debitDate: "2024-03-31", creditDate: "2024-04-01", reversalOf: null };
  const session = writable ? plan.runId : undefined;
  if (writable) {
    await assert.rejects(ledger.startCashWrites(db, owner, plan, backup), { code: "ledger-conflict" });
    await ledger.startCashPreview(db, owner, plan, backup);
    await ledger.startCashWrites(fresh, owner, plan, backup);
    await denied(ledger.postTransfer(db, owner, "outside", later));
    await denied(updateDoc(profile(db), { incomes: [] }));
    await assert.rejects(ledger.postTransfer(db, owner, mapped ? "new-reserve" : "a", later, session), { code: "book-invalid" });
    await assert.rejects(ledger.stopCashPreview(db, owner, session), { code: "ledger-conflict" });
    await denied(deleteDoc(doc(db, "profiles", owner, "locks", "preview")));
  } else {
    await ledger.closeCashRun(db, owner, plan, day);
    await ledger.rollbackCash(db, owner, plan.runId, 1);
  }
  let firstId = "later";
  if (writable) {
    const ids = ["later", "competing"];
    const results = await Promise.allSettled([db, fresh].map((connection, i) =>
      ledger.postTransfer(connection, owner, ids[i], later, session)));
    assert.deepEqual(results.filter(r => r.status === "fulfilled").map(r => r.value), ["posted"]);
    assert.equal(results.find(r => r.status === "rejected").reason.code, "ledger-conflict");
    firstId = ids[results.findIndex(r => r.status === "fulfilled")];
  } else await ledger.postTransfer(fresh, owner, firstId, later);
  const prepare = () => ledger.prepareLegacyReturn(fresh, owner, plan, backup);
  const release = text => ledger.releaseLegacy(client(owner), owner, plan, backup, text);
  let stale = backup;
  if (writable) {
    await ledger.startCashWrites(db, owner, plan, backup);
    const view = await ledger.readCashView(client(owner), owner);
    assert(view.writable);
    assert.deepEqual(view.history.map(row => row.balanceMinor), [9833, 1367]);
    await assert.rejects(ledger.postTransfer(db, owner, "stale", later, session), { code: "ledger-conflict" });
  } else {
    await ledger.rollbackCash(fresh, owner, plan.runId);
    const first = await prepare();
    assert.equal(first.events, 1);
    stale = await first.file.text();
  }
  await denied(deleteDoc(doc(db, "profiles", owner, "locks", "legacy")));
  // Two more events return the balances to the reviewed amounts.
  const next = { ...later, debitDate: "2024-04-02", creditDate: "2024-04-03",
    fromRevision: writable ? 2 : 3, toRevision: writable ? 5 : 9, amountMinor: 25 };
  await ledger.postTransfer(db, owner, "second", next, session);
  await ledger.postTransfer(db, owner, "r-second", { ...next, from: "a", to: "b",
    debitDate: "2024-04-04", creditDate: "2024-04-04", fromRevision: next.toRevision + 1,
    toRevision: next.fromRevision + 1, reversalOf: "second" }, session);
  if (writable) {
    assert.equal(await ledger.stopCashWrites(fresh, owner, session), 3);
    assert.equal(await ledger.stopCashWrites(db, owner, session), 3);
    await assert.rejects(ledger.readCashView(db, owner), { code: "ledger-returning" });
    await assert.rejects(ledger.startCashWrites(db, owner, plan, backup), { code: "ledger-conflict" });
    const late = { ...later, fromRevision: 4, toRevision: 7 };
    await assert.rejects(ledger.postTransfer(db, owner, "late", late, session), { code: "ledger-conflict" });
    await denied(ledger.postTransfer(db, owner, "late", late));
    assert.equal(await ledger.postTransfer(db, owner, firstId, later, session), "replayed");
    await ledger.closeCashRun(db, owner, plan, day);
    await ledger.rollbackCash(db, owner, session, 1);
    await ledger.rollbackCash(client(owner), owner, session);
  }
  await assert.rejects(release(), { code: "ledger-conflict" });
  await assert.rejects(release(stale), { code: "ledger-conflict" });
  assert.deepEqual(await read(profile(db)), saved);
  const reviewed = await prepare();
  assert.equal(reviewed.events, 3);
  const text = await reviewed.file.text();
  const restored = readBackup(text, owner, (s, n) => new Timestamp(s, n));
  const events = restored.accountBook.events;
  assert.deepEqual(events.slice(0, 2), existing);
  if (mapped) {
    assert.deepEqual(events[2], { ...openings[1], id: "new-reserve", name: "Recovery reserve", type: "Savings" });
    assert.deepEqual(events.slice(3, 5).map(row => [row.account, row.to]),
      [["new-reserve", "daily"], ["new-reserve", "daily"]]);
  }
  assert.deepEqual(events.slice(mapped ? 3 : 2).map(event => event.id), [firstId, "second", "r-second"]);
  assert.deepEqual(events.slice(-3).map(event => [event.date, event.creditDate]),
    [["2024-03-31", "2024-04-01"], ["2024-04-02", "2024-04-03"], ["2024-04-04", undefined]]);
  assert.equal(await release(text), "returned");
  assert.equal(await release(text), "replayed");
  const result = await read(profile(client(owner)));
  assert.deepEqual({ ...result, updatedAt: saved.updatedAt }, restored);
  assert.deepEqual({ ...result, accountBook: saved.accountBook, updatedAt: saved.updatedAt }, saved);
  await denied(ledger.postTransfer(db, owner, "retired", { ...later, fromRevision: 5, toRevision: 11 }));
  if (writable) assert.equal((await ledger.readCashView(fresh, owner)).source, "legacy");
  console.log("Recovered transfers and reversal, rejected stale review and verified retry.", { writable, mapped });
}

async function checkSparse(client, outdir, ledger, dryRunCash) {
  const owner = "sparse-rollback";
  const db = client(owner);
  const extra = { ...cash, id: "later", date: "2024-02-10", amount: 1 };
  const skipped = { ...cash, id: "skipped", date: "2024-02-05", amount: 1 };
  const data = { ...original, incomes: [...original.incomes, skipped, extra] };
  const accounts = [{ ...a, closingMinor: 9600 }, { ...b, closingMinor: 1800 }];
  const entries = [...choices, { group: "incomes", row: skipped, accountId: "a" },
    { group: "incomes", row: extra, accountId: "b" }];
  await setDoc(doc(db, "wealthtrackerUsers", owner), data);
  const plan = await dryRunCash(data, accounts, entries);
  await require("./reviewer.cjs").approve(client, outdir, owner, data, accounts, entries);
  for (const item of accounts) await ledger.openAccount(db, owner, item.id, item);
  for (const index of [0, 1, 2, 3, 5]) await ledger.postCashStep(db, owner, plan, index);
  await ledger.closeCashRun(db, owner, plan, day);
  assert.deepEqual(await ledger.rollbackCash(db, owner, plan.runId, 2, 2), { corrected: 2, replayed: 0, remaining: 3 });
  assert.deepEqual(await ledger.rollbackCash(client(owner), owner, plan.runId), { corrected: 3, replayed: 2, remaining: 0 });
  assert.deepEqual((await ledger.readAccountHistory(db, owner)).map(row => row.balanceMinor), [1500, -300]);
}

async function checkBatches(client, outdir, ledger, dryRunCash) {
  const owner = "batch-resume";
  const db = client(owner);
  const other = client(owner);
  const fresh = client(owner);
  const legacy = doc(db, "wealthtrackerUsers", owner);
  const items = Array.from({ length: 102 }, (_, id) => ({
    ...cash, id: String(id).padStart(3, "0"), amount: 1,
  }));
  const profile = { incomes: [...items, { ...debit, date: "2024-02-01" }], expenses: [debit] };
  const accounts = [{ ...a, closingMinor: 4600 }, { ...b, closingMinor: 6800 }];
  function decisions(input) {
    return [
      ...input.incomes.map(row => ({ group: "incomes", row,
        accountId: row.cashTreatment || Number(row.id) % 2 ? "b" : "a",
        ...(row.cashTreatment && { transferId: "pair" }) })),
      { group: "expenses", row: debit, accountId: "a", transferId: "pair" },
    ];
  }
  const prepare = data => dryRunCash(data, accounts, decisions(data));
  const plan = await prepare(profile);
  assert(plan.ready && plan.steps.length === 103);
  await setDoc(legacy, profile);
  await ledger.openAccount(db, owner, a.id, a);
  await require("./reviewer.cjs").approve(client, outdir, owner, profile, accounts, decisions(profile));
  const batch = (user, review, budget) => ledger.postCashBatch(user, owner, review, budget);
  await denied(batch(client("foreign"), plan, 1));
  await assert.rejects(batch(db, plan, 0), /Invalid cash batch/);
  // The second account is still missing. No source or balance from the
  // first half of this group may be committed on its own.
  await assert.rejects(batch(db, plan, 2), { code: "ledger-conflict" });
  assert.deepEqual(await ledger.readSourceLinks(other, owner), []);
  assert.equal((await read(doc(db, "profiles", owner, "accounts", a.id))).revision, 0);
  await ledger.openAccount(db, owner, b.id, b);
  assert.equal(await ledger.postCashStep(other, owner, plan, 1), "posted");
  const progress = doc(db, "profiles", owner, "checkpoints", plan.runId);
  assert.equal((await read(progress)).completed, 1);
  assert.deepEqual((await read(doc(progress, "pending", "0"))).sequences.slice(0, 2), [0, 2]);
  assert.deepEqual(await batch(db, plan, 1), { completed: 1, posted: 1, replayed: 0, remaining: 101 });
  const edited = { ...profile, incomes: profile.incomes.map(row => row.id === "099" ? { ...row, notes: "changed" } : row) };
  await setDoc(legacy, edited);
  await assert.rejects(batch(db, plan, 10), { code: "source-conflict" });
  await assert.rejects(batch(other, await prepare(edited), 10), { code: "ledger-conflict" });
  assert.equal((await ledger.readSourceLinks(db, owner)).length, 2);
  const reordered = { ...profile, incomes: profile.incomes.slice().reverse() };
  await setDoc(legacy, reordered);
  const resumed = await prepare(reordered);
  assert.equal(resumed.reviewId, plan.reviewId);
  const calls = await measure(async () => {
    assert.deepEqual(await batch(fresh, resumed, 100), { completed: 2, posted: 100, replayed: 0, remaining: 1 });
  });
  assert.equal(calls.legacy, 50);
  assert.deepEqual(await read(doc(progress, "pending", "0")), { number: -1, sequences: [] });
  assert.deepEqual(await read(doc(progress, "pending", "2")), { number: 2, sequences: [102] });
  assert.equal((await ledger.readSourceLinks(db, owner)).length, 102);
  assert.equal(await read(doc(db, "profiles", owner, "transfers", "pair")), undefined);
  const race = await Promise.all([batch(db, plan, 1), batch(other, resumed, 1)]);
  assert.equal(race[0].posted + race[1].posted, 1);
  for (const result of race) assert.equal(result.completed + result.posted + result.replayed, 103);
  const finished = await measure(async () => {
    assert.deepEqual(await batch(fresh, resumed, 5), { completed: 103, posted: 0, replayed: 0, remaining: 0 });
  });
  assert.deepEqual(finished, { total: 7, legacy: 1 });
  assert.deepEqual(await read(doc(progress, "pending", "2")), { number: -1, sequences: [] });
  const report = await ledger.readAccountHistory(fresh, owner);
  assert.deepEqual(report.map(item => item.balanceMinor), [4600, 6800]);
  assert.deepEqual(report.map(item => item.revision), [52, 52]);
  assert.equal(await ledger.closeCashRun(db, owner, plan, day), "closed");
  await assert.rejects(batch(fresh, resumed, 1), { code: "ledger-closed" });
  assert.deepEqual(await ledger.rollbackCash(other, owner, plan.runId, 1), { corrected: 1, replayed: 0, remaining: 102 });
  const after = await ledger.readAccountHistory(db, owner);
  assert.deepEqual(after.map(item => item.balanceMinor), [6600, 4800]);
  const clients = await Promise.all([other, fresh].map(user => ledger.rollbackCash(user, owner, plan.runId, 3, 2)));
  assert.equal(clients[0].corrected + clients[1].corrected, 6);
  assert.equal((await read(doc(db, "profiles", owner, "reverse", plan.runId))).count, 7);
  assert.deepEqual(await read(legacy), reordered);
  console.log("Resumed 103 steps across devices. 100 independent postings used transaction.get calls", calls);
}

// Count client transaction.get calls, including any retries. This probe runs
// alone at the end of the demo suite and restores the SDK method on failure.
// Server rule reads, query results and billing are separate.
async function measure(action) {
  const get = Transaction.prototype.get;
  const calls = { total: 0, legacy: 0 };
  Transaction.prototype.get = function (ref) {
    calls.total++;
    if (ref.parent.id === "wealthtrackerUsers") calls.legacy++;
    return get.call(this, ref);
  };
  try {
    await action();
    return calls;
  } finally {
    Transaction.prototype.get = get;
  }
}

async function sampleReads(client, ledger, dryRunCash, outdir) {
  const owner = "rollback-volume";
  const db = client(owner);
  const legacy = doc(db, "wealthtrackerUsers", owner);
  const profile = { incomes: [], expenses: [] };
  const decisions = [];
  for (const group of Object.keys(profile)) {
    for (let id = 0; id < 1000; id++) {
      const row = { id, date: "2024-01-01", currency: "INR", amount: group === "incomes" ? "1.00" : "0.01",
        name: "Synthetic cash entry", statement: { batchId: "demo", reference: "row/" + id } };
      profile[group].push(row);
      decisions.push({ group, row, accountId: id % 2 ? b.id : a.id });
    }
  }
  await setDoc(legacy, profile);
  const statements = [a, b].map(account => ({ ...account, closingMinor: account.openingMinor + 49500 }));
  const plan = await dryRunCash(profile, statements, decisions);
  assert(plan.ready && plan.steps.length === 2000);
  const manifest = await require("./reviewer.cjs").approve(client, outdir, owner, profile, statements, decisions);
  assert.equal(manifest.pages.length, 40);
  const largestPage = Math.max(...manifest.pages.map(page => Buffer.byteLength(JSON.stringify(page))));
  assert(!JSON.stringify(manifest).includes("Synthetic cash entry"));
  for (const account of statements) await ledger.openAccount(db, owner, account.id, account);
  const forward = await measure(async () => {
    for (let i = 0; i < 3; i++) assert.equal(await ledger.postCashStep(db, owner, plan, i), "posted");
  });
  const replay = await measure(async () => assert.equal(await ledger.postCashStep(db, owner, plan, 0), "replayed"));
  const resumed = await measure(async () => {
    assert.deepEqual(await ledger.postCashBatch(client(owner), owner, plan, 3),
      { completed: 3, posted: 3, replayed: 0, remaining: 1994 });
  });
  await ledger.closeCashRun(db, owner, plan, day);
  const rollback = await measure(async () => {
    const result = await ledger.rollbackCash(db, owner, plan.runId);
    assert.deepEqual(result, { corrected: 6, replayed: 0, remaining: 0 });
  });
  assert(forward.total >= 15 && forward.legacy >= 3 && replay.total >= 4 && replay.legacy >= 1);
  assert(rollback.total >= 18 && rollback.legacy === 0);
  assert.deepEqual(await read(legacy), profile);
  assert.deepEqual((await ledger.readAccountHistory(db, owner)).map(row => row.balanceMinor), [a.openingMinor, b.openingMinor]);
  console.log("2,000-row profile JSON bytes and transaction.get calls", {
    bytes: Buffer.byteLength(JSON.stringify(profile)), manifestBytes: Buffer.byteLength(JSON.stringify(manifest)),
    largestPage,
    forward, replay, resumed, rollback,
  });
}
module.exports = { checkRollback };
