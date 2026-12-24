import { runTransaction, serverTimestamp } from "firebase/firestore";
import { makeBackup, readBackup } from "../../features/backup/archive";
import { reviewRestore } from "../../features/backup/restore";
import { checkImportCapacity } from "./capacity";
import { equal } from "./equal";

export async function restoreProfile(db, ref, prepared, { file, recovery, confirmation }, active) {
  if (confirmation !== "RESTORE" || !active() || ref.path !== "wealthtrackerUsers/" + prepared.owner ||
      !equal(readBackup(recovery, prepared.owner), prepared.data) || recovery !== await prepared.file.text()) {
    throw Error("Recovery copy or session mismatch");
  }
  const { patch } = reviewRestore(file, prepared);
  if (!Object.keys(patch).length) throw Error("No changes");
  await runTransaction(db, async tx => {
    const snapshot = await tx.get(ref);
    if (!active() || !snapshot.exists() || !equal(makeBackup(prepared.owner, snapshot.data()).data, prepared.data)) {
      throw Object.assign(Error("Review changed"), { code: "restore-stale" });
    }
    checkImportCapacity(ref.path, snapshot.data(), patch);
    tx.update(ref, { ...patch, updatedAt: serverTimestamp() });
  });
  try {
    const snapshot = await runTransaction(db, tx => tx.get(ref));
    const saved = makeBackup(prepared.owner, snapshot.data()).data;
    if (!active() || !equal(saved, { ...prepared.data, ...patch, updatedAt: saved.updatedAt })) throw Error();
  } catch {
    throw Object.assign(Error("Saved but verification failed"), { code: "restore-verify" });
  }
}
