import { collection, doc, getDocsFromServer, runTransaction, serverTimestamp } from "firebase/firestore";
import { calendarDay, ledgerId } from "../../features/accounts/identity";
import { sameLink } from "../../features/accounts/migration";
import { projectedBalances, reversal, validateTransfer } from "../../features/accounts/transfers";
import { equal } from "./equal";
import { readTracker } from "./profile";

// Exercised by the isolated emulator only. No workspace calls this repository.
function profileRef(db, owner) {
  if (db.app.options.projectId !== "demo-wealthtracker") throw Error("Ledger rehearsal requires the demo project");
  if (!ledgerId(owner)) throw Error("Invalid ledger path");
  return doc(db, "profiles", owner);
}

function reference(db, owner, group, id) {
  if (!ledgerId(id)) throw Error("Invalid ledger path");
  return doc(profileRef(db, owner), group, id);
}

function conflict() {
  throw Object.assign(Error("The saved ledger entry differs from this request"), { code: "ledger-conflict" });
}

// Rules can see a competing commit before the SDK reports contention. If a
// write was denied after successful reads, check once without writing again.
async function commit(db, prepare) {
  let attempted = false;
  try {
    return await runTransaction(db, async tx => {
      const write = await prepare(tx);
      if (!write) return "replayed";
      attempted = true;
      return write();
    });
  } catch (error) {
    if (!attempted || error.code !== "permission-denied") throw error;
    return runTransaction(db, async tx => {
      if (await prepare(tx)) throw error;
      return "replayed";
    });
  }
}

export async function openAccount(db, owner, id, { name, currency, scale, openedOn, openingMinor }) {
  const ref = reference(db, owner, "accounts", id);
  if (typeof name !== "string" || !name.trim() || name.length > 80 || currency !== "INR" || scale !== 2 ||
      !calendarDay(openedOn) || !Number.isSafeInteger(openingMinor)) throw Error("Invalid opening balance or account");
  const opening = { name, currency, scale, openedOn, openingMinor };
  return commit(db, async tx => {
    const snapshot = await tx.get(ref);
    if (snapshot.exists()) {
      const saved = snapshot.data();
      if (Object.keys(opening).some(key => opening[key] !== saved[key])) conflict();
      return null;
    }
    return () => {
      tx.set(ref, { ...opening, balanceMinor: openingMinor, revision: 0, lastTransfer: null });
      return "opened";
    };
  });
}

export async function postTransfer(db, owner, id, input) {
  const transfer = { ...input };
  validateTransfer(id, transfer);
  const fields = ["from", "to", "amountMinor", "currency", "scale", "debitDate", "creditDate",
    "fromRevision", "toRevision", "reversalOf"];
  if (Object.keys(transfer).some(key => !fields.includes(key))) throw Error("Unexpected transfer field");
  const ref = reference(db, owner, "transfers", id);
  const source = reference(db, owner, "accounts", transfer.from);
  const target = reference(db, owner, "accounts", transfer.to);
  return commit(db, async tx => {
    const prior = await tx.get(ref);
    if (prior.exists()) {
      const saved = prior.data();
      if (!equal(saved, { ...transfer, createdAt: saved.createdAt })) conflict();
      return null;
    }
    if (transfer.reversalOf !== null) {
      const original = await tx.get(reference(db, owner, "transfers", transfer.reversalOf));
      if (!original.exists() || !equal(transfer, reversal(original.id, original.data(), transfer.debitDate,
        transfer.fromRevision, transfer.toRevision))) throw Error("Invalid reversal");
    }
    const [a, b] = await Promise.all([tx.get(source), tx.get(target)]);
    if (!a.exists() || !b.exists()) throw Error("Missing transfer account");
    const [debit, credit] = projectedBalances(id, transfer, a.data(), b.data());
    return () => {
      tx.set(ref, { ...transfer, createdAt: serverTimestamp() });
      tx.update(source, debit);
      tx.update(target, credit);
      return "posted";
    };
  });
}

export async function readSourceLinks(db, owner) {
  const saved = await getDocsFromServer(collection(profileRef(db, owner), "sources"));
  return saved.docs.map(snapshot => ({ key: snapshot.id, data: snapshot.data() }));
}

// A step is one ordinary posting or a complete pair. Unacknowledged writes
// can be replayed from the first step without resetting any account.
export async function postCashStep(db, owner, plan, stepIndex) {
  if (!plan.ready || !Number.isInteger(stepIndex) || !plan.steps[stepIndex]) throw Error("Invalid cash step");
  const { links, transfer } = plan.steps[stepIndex];
  const refs = links.map(link => reference(db, owner, "sources", link.key));
  const accounts = links.map(link => reference(db, owner, "accounts", link.data.accountId));
  const id = links[0].data.transferId;
  const event = transfer ? reference(db, owner, "transfers", id) : null;
  const payload = transfer ? { ...transfer, debitSource: links[0].key, creditSource: links[1].key } : null;
  return commit(db, async tx => {
    const legacy = await tx.get(doc(db, "wealthtrackerUsers", owner));
    const positions = legacy.exists() && plan.locate(readTracker(legacy.data()));
    if (!positions) throw Object.assign(Error("Review changed cash records"), { code: "source-conflict" });
    const saved = await Promise.all(refs.map(ref => tx.get(ref)));
    const prior = event && await tx.get(event);
    if (saved.some(snapshot => snapshot.exists()) || prior?.exists()) {
      if (saved.some((snapshot, i) => !sameLink(snapshot.data(), links[i].data))) conflict();
      if (event && (!prior.exists() || !equal(prior.data(), { ...payload, createdAt: prior.data().createdAt }))) conflict();
      return null;
    }
    const current = await Promise.all(accounts.map(ref => tx.get(ref).then(snapshot => snapshot.data())));
    for (const [i, account] of current.entries()) {
      const { before, data } = links[i];
      if (!account || account.revision !== data.revision || account.currency !== data.currency ||
          account.scale !== data.scale || Object.keys(before).some(field => account[field] !== before[field])) conflict();
    }
    const updates = transfer ? projectedBalances(id, transfer, current[0], current[1]) : [{
      balanceMinor: current[0].balanceMinor + links[0].data.amountMinor,
      revision: current[0].revision + 1, lastCash: links[0].key,
    }];
    return () => {
      if (event) tx.set(event, { ...payload, createdAt: serverTimestamp() });
      links.forEach(({ data, source }, i) => {
        tx.set(refs[i], { ...data, index: positions.get(source), createdAt: serverTimestamp() });
        tx.update(accounts[i], updates[i]);
      });
      return "posted";
    };
  });
}
