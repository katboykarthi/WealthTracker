import { runTransaction, serverTimestamp } from "firebase/firestore";
import { validTargets } from "../../features/allocation/targets";
import { checkImportCapacity } from "./capacity";

const groups = ["assets", "liabilities", "incomes", "expenses", "goals", "snapshots"];

export function readTracker(data) {
  const state = { phase: data.phase === "app" ? "app" : "onboarding" };
  for (const key of groups) {
    if (data[key] !== undefined && !Array.isArray(data[key])) throw Error("Unexpected collection format");
    state[key] = data[key] ?? [];
  }
  return state;
}

// Firestore can return map keys in a different order. Keep array order, scalar
// types, and Firestore value types significant when comparing the read baseline.
function equal(a, b) {
  if (Object.is(a, b)) return true;
  if (!a || !b || typeof a !== "object" || typeof b !== "object") return false;
  if (typeof a.isEqual === "function") return a.isEqual(b);
  if (a instanceof Date || b instanceof Date) return a instanceof Date && b instanceof Date && a.getTime() === b.getTime();
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every(key => Object.hasOwn(b, key) && equal(a[key], b[key]));
}

// Compare only the groups being written. A conflicting group blocks the full
// batch, including both sides of a statement. Identical replays are safe.
export async function writeChanges(db, ref, baseline, changes, active, { importing = false } = {}) {
  if (Object.hasOwn(changes, "allocationTargets") && !validTargets(changes.allocationTargets)) {
    throw Error("Invalid allocation");
  }
  return runTransaction(db, async transaction => {
    const snapshot = await transaction.get(ref);
    if (!active()) return;
    if (!snapshot.exists()) throw Error("Missing profile");
    const raw = snapshot.data();
    const current = { ...readTracker(raw), allocationTargets: raw.allocationTargets };
    const patch = {};
    for (const [key, value] of Object.entries(changes)) {
      if (!Object.hasOwn(current, key)) throw Error("Unknown tracker field");
      if (equal(current[key], value)) continue;
      if (!equal(current[key], baseline[key])) {
        throw Object.assign(Error("The saved data changed"), {
          code: "tracker-conflict", field: key, latest: current[key],
          ...(importing && { refresh: Object.fromEntries(Object.keys(changes).map(field => [field, current[field]])) }),
        });
      }
      patch[key] = value;
    }
    if (!Object.keys(patch).length) return;
    if (importing) checkImportCapacity(ref.path ?? ref, raw, patch);
    transaction.update(ref, { ...patch, updatedAt: serverTimestamp() });
  });
}
