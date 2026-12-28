const assert = require("node:assert/strict");
const path = require("node:path");
const { doc, getDocFromServer, setDoc, updateDoc, Timestamp } = require("firebase/firestore");

module.exports = async (client, outdir) => {
  const { restoreProfile } = require(path.join(outdir, "restore.cjs"));
  const { makeBackup } = require(path.join(outdir, "archive.cjs"));
  const { emptyPlan, changePlan } = require(path.join(outdir, "plan.cjs"));
  const uid = "restore-owner";
  const db = client(uid);
  const ref = doc(db, "wealthtrackerUsers", uid);
  const read = async () => (await getDocFromServer(ref)).data();
  const moneyPlan = changePlan(emptyPlan, { type: "create", id: "rail", kind: "expense", name: "Travel" });
  const old = { phase: "app", moneyPlan, expenses: [{ id: 1, categoryId: "rail", name: "Rail", amount: 20, date: "2024-06-01" }],
    profile: { displayName: "Keep" }, createdAt: Timestamp.now(), assets: [], goals: [], liabilities: [],
    incomes: [], snapshots: [], accountBook: { version: 1, events: [] } };
  await setDoc(ref, old);
  const initial = makeBackup(uid, await read());
  const snapshots = [{ id: "historic", historical: true, date: "2024-02-29", source: "Summary",
    currency: "INR", assetsMinor: 1200, liabilitiesMinor: null, value: null }];
  const candidate = { ...old, snapshots, moneyPlan: emptyPlan, profile: { displayName: "Ignore" }, expenses: [], accountBook: { version: 1, events: [
    { kind: "open", id: "new", name: "Cash", type: "Wallet", group: "", date: "2024-01-01", currency: "INR", value: 5 },
  ] } };
  const request = { recovery: await initial.file.text(), file: await makeBackup(uid, candidate).file.text(), confirmation: "RESTORE" };
  const attempt = (prepared, input = request, active = true) => restoreProfile(db, ref, prepared, input, () => active);
  await assert.rejects(attempt(initial, { ...request, confirmation: "" }));
  await assert.rejects(attempt(initial, { ...request, recovery: request.file }));
  await assert.rejects(attempt(initial, request, false));
  await updateDoc(ref, { expenses: [] });
  await assert.rejects(attempt(initial), { code: "restore-stale" });
  await setDoc(ref, old);
  await attempt(initial);
  const saved = await read();
  assert.deepEqual(saved.expenses, []);
  assert.deepEqual(saved.snapshots, snapshots);
  assert.deepEqual(saved.moneyPlan, emptyPlan);
  assert.deepEqual(saved.accountBook, candidate.accountBook);
  assert.deepEqual(saved.profile, old.profile);
  const after = makeBackup(uid, saved);
  const reverse = { file: request.recovery, recovery: await after.file.text(), confirmation: "RESTORE" };
  await attempt(after, reverse);
  const restored = await read();
  delete restored.updatedAt;
  assert.deepEqual(restored, old);
  await assert.rejects(attempt(after, reverse), { code: "restore-stale" });
  console.log("Verified confirmed restore, exact recovery, stale rejection and protected metadata.");
};
