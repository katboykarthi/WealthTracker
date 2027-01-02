import { bookPatch, cashKey, emptyBook, readBook } from "../accounts/book";
import { previewTransferCorrection } from "../accounts/transferCorrection";
import { validTargets } from "../allocation/targets";
import { makeBackup, readBackup } from "../backup/archive";
import { reviewRestore } from "../backup/restore";
import { importPatch } from "../imports/patch";
import { scheduledMonth } from "../money/occurrences";
import { changePlan, checkAssignments, emptyPlan, readPlan } from "../money/plan";
import { validPastSnapshot } from "../wealth/historyPreview";
import { changeLoanMatch, loanMatches } from "../wealth/loanExpenseReview";
import { validLoanRates } from "../wealth/loanRates";
import { statementPairPatch } from "../money/statementPairs";
import { equal } from "../../services/database/equal";

const TRACKER_GROUPS = ["assets", "liabilities", "incomes", "expenses", "goals", "snapshots"];

function readDemoTracker(data) {
  const state = { phase: data.phase === "app" ? "app" : "onboarding" };
  for (const key of TRACKER_GROUPS) {
    if (data[key] !== undefined && !Array.isArray(data[key])) throw Error("Unexpected collection format");
    state[key] = data[key] ?? [];
  }
  if (state.snapshots.some(row => row && Object.hasOwn(row, "historical") && !validPastSnapshot(row))) {
    throw Error("Invalid historical snapshot");
  }
  loanMatches(state);
  if (!state.liabilities.every(validLoanRates)) throw Error("Invalid loan rate changes");
  return state;
}

function demoPlanStale() {
  throw Object.assign(Error("Records changed. Reload and review the latest values."), { code: "plan-stale" });
}

function demoAssignmentPatch(baseline, assignments) {
  const remaining = new Map(assignments.map(item => [item.key, item.categoryId]));
  if (!remaining.size || remaining.size !== assignments.length) demoPlanStale();
  const patch = {};
  for (const group of ["incomes", "expenses"]) {
    const rows = baseline[group];
    const seen = new Set();
    const next = rows.map(row => {
      if (!row || !(Number.isSafeInteger(row.id) || (typeof row.id === "string" && row.id.trim()))) return row;
      const key = cashKey(group, row.id);
      if (!remaining.has(key)) return row;
      if (seen.has(key) || row.cashTreatment === "transfer") demoPlanStale();
      seen.add(key);
      const categoryId = remaining.get(key);
      const result = { ...row };
      if (categoryId === null) delete result.categoryId;
      else {
        if (!categoryId) demoPlanStale();
        result.categoryId = categoryId;
      }
      return result;
    });
    if (seen.size) {
      checkAssignments(baseline.moneyPlan, group, next, rows);
      if (!equal(next, rows)) patch[group] = next;
      for (const key of seen) remaining.delete(key);
    }
  }
  if (remaining.size) demoPlanStale();
  return patch;
}

export const DEMO_OWNER = "demo-local";
export const DEMO_DATA_KEY = "wealthtracker.demo.v1";
export const DEMO_ACTIVE_KEY = "wealthtracker.demo.active";

export const DEMO_USER = Object.freeze({
  uid: DEMO_OWNER,
  displayName: "Demo Workspace",
  email: "Local sample data · Not synced",
  isDemo: true,
});

function getStorage() {
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    return null;
  }
}

export function isDemoActive() {
  const storage = getStorage();
  if (!storage) return false;
  try {
    return storage.getItem(DEMO_ACTIVE_KEY) === "true";
  } catch {
    return false;
  }
}

export function setDemoActive(active) {
  const storage = getStorage();
  if (!storage) return false;
  try {
    if (active) storage.setItem(DEMO_ACTIVE_KEY, "true");
    else storage.removeItem(DEMO_ACTIVE_KEY);
    return true;
  } catch {
    return false;
  }
}

export function validateDemoProfile(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw Error("Invalid demo profile");
  const tracker = readDemoTracker(raw);
  const accountBook = raw.accountBook === undefined ? emptyBook : raw.accountBook;
  readBook(accountBook);
  const moneyPlan = raw.moneyPlan === undefined ? emptyPlan : readPlan(raw.moneyPlan);
  const allocationTargets = raw.allocationTargets;
  if (allocationTargets !== undefined && !validTargets(allocationTargets)) {
    throw Error("Invalid demo allocation targets");
  }
  return {
    ...tracker,
    phase: "app",
    accountBook,
    moneyPlan,
    ...(allocationTargets !== undefined ? { allocationTargets } : {}),
  };
}

export function loadDemoProfile() {
  const storage = getStorage();
  if (!storage) return { profile: null, storageAvailable: false, corrupted: false };
  try {
    const text = storage.getItem(DEMO_DATA_KEY);
    if (!text) return { profile: null, storageAvailable: true, corrupted: false };
    const envelope = JSON.parse(text);
    if (envelope?.version !== 1 || !envelope.data) {
      return { profile: null, storageAvailable: true, corrupted: true };
    }
    return { profile: validateDemoProfile(envelope.data), storageAvailable: true, corrupted: false };
  } catch {
    return { profile: null, storageAvailable: true, corrupted: true };
  }
}

export function saveDemoProfile(profile) {
  const storage = getStorage();
  if (!storage) return { ok: false, temporary: true };
  try {
    const envelope = {
      version: 1,
      updatedAt: new Date().toISOString(),
      data: profile,
    };
    storage.setItem(DEMO_DATA_KEY, JSON.stringify(envelope));
    return { ok: true, temporary: false };
  } catch {
    return { ok: false, temporary: true };
  }
}

export function applyDemoBookEvent(profile, event, payment) {
  const saved = profile.accountBook ?? emptyBook;
  if (event.kind === "correctTransfer") {
    if (payment || !equal(event.reviewed, saved)) {
      throw Object.assign(Error("Transfer review changed"), { code: "book-stale" });
    }
    const { accountBook } = previewTransferCorrection(saved, event.reversal, event.replacement);
    return { accountBook };
  }
  let reviewed = profile;
  let rows;
  if (payment) {
    const { group } = event;
    if (event.kind !== "link" || !["incomes", "expenses"].includes(group) ||
        event.sourceId !== payment.id || (profile[group] ?? []).some(row => row.id === payment.id)) {
      throw Error("Invalid payment link");
    }
    rows = [...(profile[group] ?? []), payment];
    reviewed = { ...profile, [group]: rows };
  }
  const patch = bookPatch(reviewed, event);
  if (payment && patch.accountBook) patch[event.group] = rows;
  if (payment?.categoryId !== undefined && patch.accountBook) {
    checkAssignments(readPlan(profile.moneyPlan), event.group, [payment], []);
  }
  if (event.kind === "repeat" && patch.accountBook && readPlan(profile.moneyPlan).skips.some(row =>
    row.templateId === event.template && row.month === event.date.slice(0, 7))) {
    throw Object.assign(Error("This occurrence was skipped."), { code: "book-stale" });
  }
  const output = { accountBook: patch.accountBook ?? saved };
  if (payment && patch.accountBook) output[event.group] = rows;
  if (event.kind === "repeat" && patch.accountBook) {
    const key = saved.events.find(item => item.id === event.template).group;
    output[key] = patch[key] ?? profile[key];
  }
  return output;
}

export function applyDemoMoneyPlan(profile, action) {
  const pairing = action.type === "pairStatement";
  const editingCash = pairing || action.type === "assign";
  const baseline = {
    moneyPlan: profile.moneyPlan ?? emptyPlan,
    incomes: profile.incomes ?? [],
    expenses: profile.expenses ?? [],
    assets: profile.assets ?? [],
    accountBook: profile.accountBook ?? emptyBook,
    liabilities: profile.liabilities ?? [],
  };
  if (action.type === "skip") {
    const state = readBook(baseline.accountBook);
    const template = state.templates.get(action.id);
    if (!template || !scheduledMonth(template, action.month) || state.posted.has(action.id + action.month)) {
      throw Object.assign(Error("Records changed. Reload and review the latest values."), { code: "plan-stale" });
    }
  }
  return pairing ? statementPairPatch(baseline, action)
    : editingCash ? demoAssignmentPatch(baseline, action.assignments)
    : { moneyPlan: changePlan(baseline.moneyPlan, action) };
}

export function applyDemoLoanMatch(profile, reviewed, action) {
  return changeLoanMatch(reviewed, action);
}

export function applyDemoPastSnapshot(profile, row, reviewed) {
  if (!validPastSnapshot(row) || reviewed !== profile.snapshots || profile.snapshots.some(item => item.id === row.id)) {
    throw Error("Snapshot review unavailable");
  }
  return [...reviewed, row];
}

export function applyDemoImport(profile, batch) {
  return importPatch(profile, batch);
}

export function prepareDemoBackup(profile, onApplyRestore) {
  const prepared = makeBackup(DEMO_OWNER, profile);
  async function restore(input) {
    readBackup(input.file, DEMO_OWNER);
    const review = reviewRestore(input.file, prepared);
    if (!Object.keys(review.patch).length) throw Error("No supported financial records would change.");
    const next = validateDemoProfile({ ...profile, ...review.patch });
    onApplyRestore?.(next);
  }
  return { ...prepared, restore };
}
