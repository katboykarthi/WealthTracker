import { doc, runTransaction, serverTimestamp } from "firebase/firestore";
import { calendarDay, ledgerId } from "../../features/accounts/identity";
import { projectedBalances, reversal, validateTransfer } from "../../features/accounts/transfers";
import { equal } from "./equal";

// Exercised by the isolated emulator only. No workspace calls this repository.
function reference(db, owner, collection, id) {
  if (db.app.options.projectId !== "demo-wealthtracker") throw Error("Ledger rehearsal requires the demo project");
  if (!ledgerId(owner) || !ledgerId(id)) throw Error("Invalid ledger path");
  return doc(db, "profiles", owner, collection, id);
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
