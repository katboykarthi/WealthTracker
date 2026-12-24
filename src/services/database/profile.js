import { runTransaction, serverTimestamp } from "firebase/firestore";
import { equal } from "./equal";
import { validTargets } from "../../features/allocation/targets";
import { linkedAsset } from "../../features/goals/progress";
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

// Compare only the groups being written. A conflicting group blocks the full
// batch, including both sides of a statement. Identical replays are safe.
export async function writeChanges(db, ref, baseline, changes, active, { importing = false, reviewing = false } = {}) {
  if (Object.hasOwn(changes, "allocationTargets") && !validTargets(changes.allocationTargets)) {
    throw Error("Invalid allocation");
  }
  return runTransaction(db, async transaction => {
    const snapshot = await transaction.get(ref);
    if (!active()) return;
    if (!snapshot.exists()) throw Error("Missing profile");
    const raw = snapshot.data();
    const tracker = readTracker(raw);
    const current = { ...tracker, allocationTargets: raw.allocationTargets };
    function conflict(key) {
      throw Object.assign(Error("The saved data changed"), {
        code: "tracker-conflict", field: key, latest: current[key],
        ...(importing && { refresh: Object.fromEntries(Object.keys(changes).map(field => [field, current[field]])) }),
        ...(!importing && key !== "allocationTargets" && { tracker }),
      });
    }
    const patch = {};
    for (const [key, value] of Object.entries(changes)) {
      if (!Object.hasOwn(current, key)) throw Error("Unknown tracker field");
      if (equal(current[key], value)) continue;
      if (!equal(current[key], baseline[key])) conflict(key);
      patch[key] = value;
    }
    // A goal created on another device may now depend on a holding being removed.
    // Compare the actual link so edits to independent goals can still proceed.
    if (!importing && patch.assets && !changes.goals && current.goals.some(goal => {
      const before = linkedAsset(goal, current.assets);
      return before && before.id !== linkedAsset(goal, patch.assets)?.id;
    })) conflict("goals");
    if (patch.goals && !changes.assets && patch.goals.some(goal => {
      const before = linkedAsset(goal, baseline.assets);
      return before && before.id !== linkedAsset(goal, current.assets)?.id;
    })) conflict("assets");
    if (!Object.keys(patch).length) return;
    if (importing || reviewing) checkImportCapacity(ref.path ?? ref, raw, patch);
    transaction.update(ref, { ...patch, updatedAt: serverTimestamp() });
  });
}
