import { equal } from "../../services/database/equal";
import { cashUnit } from "../money/cashFlow";
import { linkCandidates, linkChanged } from "../goals/progress";

export const groupNames = {
  assets: "Assets", liabilities: "Liabilities", incomes: "Income", expenses: "Expenses",
  goals: "Goals", snapshots: "Snapshots", phase: "Setup",
};

// Keep numeric IDs distinct from string IDs. A repeated or absent ID identifies
// a set, never an individual row that could safely be matched by position.
function identity(field, row) {
  const unit = field === "incomes" || field === "expenses" ? cashUnit(row) : null;
  const id = row?.id;
  return JSON.stringify([field, unit, typeof id === "string" || Number.isFinite(id) ? id : null]);
}

export function buildReview(base, local, cloud) {
  const fields = Object.keys(groupNames).filter(field => local[field] !== base[field]);
  if (fields.includes("assets") && !fields.includes("goals")) fields.push("goals");
  if (fields.includes("goals") && !fields.includes("assets")) fields.push("assets");
  const changes = new Map();
  for (const field of fields) {
    for (const [side, state] of [["base", base], ["local", local], ["cloud", cloud]]) {
      const rows = field === "phase" ? [{ id: "phase", name: state.phase }] : state[field];
      for (const row of rows) {
        const key = identity(field, row);
        if (!changes.has(key)) changes.set(key, { field, key, base: [], local: [], cloud: [] });
        changes.get(key)[side].push(row);
      }
    }
  }
  const choices = [];
  const automatic = [];
  // If a concurrent goal depends on a removed asset, let the reviewer keep
  // the asset. Also offer the active goal when removal set its fallback flag.
  const dependent = new Set();
  for (const goal of changes.values()) {
    if (goal.field !== "goals" || equal(goal.local, goal.cloud)) continue;
    for (const [side, state, opposite] of [["local", local, "cloud"], ["cloud", cloud, "local"]]) {
      for (const row of goal[side]) {
        const [asset] = linkCandidates(row, state.assets);
        if (!asset) continue;
        const key = identity("assets", asset);
        const group = changes.get(key);
        if (group[side].length === group[opposite].length) continue;
        dependent.add(key);
        if (goal[opposite].some(item => item.linkedAssetDeleted)) dependent.add(goal.key);
      }
    }
  }
  for (const entry of changes.values()) {
    if (equal(entry.local, entry.cloud)) continue;
    if (dependent.has(entry.key)) entry.linked = true;
    else if (equal(entry.base, entry.local)) entry.keep = "cloud";
    else if (equal(entry.base, entry.cloud)) entry.keep = "local";
    (entry.keep ? automatic : choices).push(entry);
  }
  return { fields, local, cloud, choices, automatic };
}

// Replace just the chosen identities. Keep cloud ordering, even for interleaved
// duplicate IDs, and append local additions in their original order.
export function resolveReview(review, selections) {
  const { fields, local, cloud, choices, automatic } = review;
  const replacements = new Map();
  for (const entry of [...choices, ...automatic]) {
    const side = entry.keep || selections.get(entry.key);
    if (side !== "local" && side !== "cloud") throw Error("Choose a version for each conflict");
    if (side === "local") replacements.set(entry.key, entry.local);
  }
  const patch = {};
  for (const field of fields) {
    if (field === "phase") {
      patch.phase = replacements.has(identity(field, { id: "phase" })) ? local.phase : cloud.phase;
      continue;
    }
    const seen = new Map();
    const rows = [];
    for (const row of cloud[field]) {
      const key = identity(field, row);
      const bucket = replacements.get(key);
      if (!bucket) rows.push(row);
      else {
        const index = seen.get(key) || 0;
        if (index < bucket.length) rows.push(bucket[index]);
        seen.set(key, index + 1);
      }
    }
    for (const row of local[field]) {
      const key = identity(field, row);
      if (!replacements.has(key)) continue;
      const count = seen.get(key) || 0;
      if (count) seen.set(key, count - 1);
      else rows.push(row);
    }
    patch[field] = rows;
  }

  const detached = [];
  if (patch.goals) {
    patch.goals = patch.goals.map(goal => {
      const source = replacements.has(identity("goals", goal)) ? local : cloud;
      if (!linkChanged(goal, source.assets, patch.assets)) return goal;
      detached.push(goal);
      return { ...goal, linkedAssetDeleted: true };
    });
  }
  return { patch, detached };
}
