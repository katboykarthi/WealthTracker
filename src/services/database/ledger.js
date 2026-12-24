import { collection, doc, documentId, getDocFromServer, getDocsFromServer, limit, orderBy, query,
  runTransaction, serverTimestamp, startAfter, where } from "firebase/firestore";
import { rebuildAccountHistory } from "../../features/accounts/history";
import { calendarDay, ledgerId } from "../../features/accounts/identity";
import { compareCashLinks, pendingCashGroups, sameLink } from "../../features/accounts/migration";
import { cashCorrection, cashKey, rollbackSteps } from "../../features/accounts/rollback";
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

async function readPages(ref, pageSize) {
  const records = [];
  let cursor;
  do {
    const constraints = [orderBy(documentId()), limit(pageSize)];
    if (cursor) constraints.push(startAfter(cursor));
    const page = await getDocsFromServer(query(ref, ...constraints));
    for (const snapshot of page.docs) records.push({ key: snapshot.id, data: snapshot.data() });
    cursor = page.size === pageSize ? page.docs[page.size - 1] : null;
  } while (cursor);
  return records;
}

export async function readSourceLinks(db, owner, runId) {
  const sources = collection(profileRef(db, owner), "sources");
  return readPages(runId === undefined ? sources : query(sources, where("runId", "==", runId)), 100);
}

// Every posting increments the affected account revisions. Compare the
// complete sets on both sides of the paged reads before returning a report.
export async function readAccountHistory(db, owner, pageSize = 100) {
  if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > 100) throw Error("Invalid history page size");
  const profile = profileRef(db, owner);
  const read = group => readPages(collection(profile, group), pageSize);
  const accounts = await read("accounts");
  const [sources, transfers, corrections] = await Promise.all(["sources", "transfers", "corrections"].map(read));
  if (!equal(accounts, await read("accounts"))) conflict();
  return rebuildAccountHistory({ accounts, sources, transfers, corrections });
}

function verifyManifest(plan, header) {
  if (!header || header.reviewId !== plan.reviewId || header.stepCount !== plan.steps.length ||
      header.sourceCount !== plan.totals.count) conflict();
}

async function checkCashRun(tx, db, owner, plan) {
  if ((await tx.get(reference(db, owner, "rollbacks", plan.runId))).exists()) {
    throw Object.assign(Error("Cash migration closed for rollback"), { code: "ledger-closed" });
  }
  const legacy = await tx.get(doc(db, "wealthtrackerUsers", owner));
  const positions = legacy.exists() && plan.locate(readTracker(legacy.data()));
  if (!positions) throw Object.assign(Error("Review changed cash records"), { code: "source-conflict" });
  verifyManifest(plan, (await tx.get(reference(db, owner, "manifests", plan.runId))).data());
  return positions;
}

// Read every participating account and receipt before staging any writes.
async function prepareStep(tx, db, owner, { links, transfer }, positions) {
  const refs = links.map(link => reference(db, owner, "sources", link.key));
  const accounts = links.map(link => reference(db, owner, "accounts", link.data.accountId));
  const id = links[0].data.transferId;
  const event = transfer ? reference(db, owner, "transfers", id) : null;
  const payload = transfer ? { ...transfer, debitSource: links[0].key, creditSource: links[1].key } : null;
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
  };
}

// A transaction has at most two accounts. Each must change once, so two
// independent ordinary postings can share one read of the legacy tracker.
async function postGroup(db, owner, plan, group) {
  const result = await commit(db, async tx => {
    const positions = await checkCashRun(tx, db, owner, plan);
    const actions = await Promise.all(group.map(step => prepareStep(tx, db, owner, step, positions)));
    const pending = actions.filter(Boolean);
    if (!pending.length) return null;
    return () => {
      for (const write of pending) write();
      return pending.length;
    };
  });
  return result === "replayed" ? 0 : result;
}

export async function postCashStep(db, owner, plan, stepIndex) {
  if (!plan.ready || !Number.isInteger(stepIndex) || !plan.steps[stepIndex]) throw Error("Invalid cash step");
  return await postGroup(db, owner, plan, [plan.steps[stepIndex]]) ? "posted" : "replayed";
}

// Each committed group is a restart point. Read immutable receipts instead
// of trusting a client cursor or treating an interrupted prefix as complete.
export async function postCashBatch(db, owner, plan, budget) {
  if (!plan.ready || !plan.steps.length || !Number.isSafeInteger(budget) || budget <= 0) {
    throw Error("Invalid cash batch");
  }
  const saved = await readSourceLinks(db, owner, plan.runId);
  const { groups, completed, remaining } = pendingCashGroups(plan, saved, budget);
  if (!groups.length) await runTransaction(db, tx => checkCashRun(tx, db, owner, plan));
  let posted = 0;
  let replayed = 0;
  for (const group of groups) {
    const count = await postGroup(db, owner, plan, group);
    posted += count;
    replayed += group.length - count;
  }
  return { completed, posted, replayed, remaining };
}

// Each source has exactly one correction ID. Standalone corrections require
// the reviewed revision. During rollback an earlier correction counts once.
async function offsetCash(tx, db, owner, key, day, revision, runId) {
  const original = (await tx.get(reference(db, owner, "sources", key))).data();
  if (!original || (runId && original.runId !== runId)) conflict();
  const ref = reference(db, owner, "corrections", key);
  const prior = (await tx.get(ref)).data();
  if (prior) {
    if (!runId && (prior.date !== day || prior.revision !== revision)) conflict();
    return null;
  }
  const account = reference(db, owner, "accounts", original.accountId);
  const current = (await tx.get(account)).data();
  if (!current) conflict();
  const { event, update } = cashCorrection(key, original, day, current, runId ? current.revision : revision);
  return () => {
    tx.set(ref, { ...event, createdAt: serverTimestamp() });
    tx.update(account, update);
    return "corrected";
  };
}

export function correctCash(db, owner, key, day, revision) {
  return commit(db, tx => offsetCash(tx, db, owner, key, day, revision));
}

// Check the reviewed set before closing it. Reload after the barrier so that
// a posting which won a race with the close is included in recovery.
export async function closeCashRun(db, owner, plan, day) {
  if (!plan.ready || !cashKey(plan.runId) || !calendarDay(day) ||
      plan.steps.some(step => step.links.some(link => link.data.date > day))) throw Error("Invalid rollback date or plan");
  const stored = await readSourceLinks(db, owner, plan.runId);
  verifyManifest(plan, (await getDocFromServer(reference(db, owner, "manifests", plan.runId))).data());
  const comparison = compareCashLinks(plan, stored);
  if (comparison.extra.length || comparison.changed.length) conflict();
  rollbackSteps(plan.runId, day, stored);
  const ref = reference(db, owner, "rollbacks", plan.runId);
  return commit(db, async tx => {
    const prior = (await tx.get(ref)).data();
    if (prior) {
      if (prior.date !== day) conflict();
      return null;
    }
    return () => {
      tx.set(ref, { date: day, anchor: stored[0].key, createdAt: serverTimestamp() });
      return "closed";
    };
  });
}

async function offsetPair(tx, db, owner, step, day) {
  const original = (await tx.get(reference(db, owner, "transfers", step.transferId))).data();
  if (!original || original.debitSource !== step.debitSource || original.creditSource !== step.creditSource) conflict();
  const id = "r-" + step.transferId;
  const ref = reference(db, owner, "transfers", id);
  if ((await tx.get(ref)).exists()) return null;
  const source = reference(db, owner, "accounts", original.to);
  const target = reference(db, owner, "accounts", original.from);
  const [from, to] = await Promise.all([source, target].map(account => tx.get(account).then(s => s.data())));
  if (!from || !to) conflict();
  const undo = reversal(step.transferId, original, day, from.revision, to.revision);
  const [debit, credit] = projectedBalances(id, undo, from, to);
  return () => {
    tx.set(ref, { ...undo, createdAt: serverTimestamp() });
    tx.update(source, debit);
    tx.update(target, credit);
    return "corrected";
  };
}

// The immutable marker closes the forward path. Every completed step leaves
// its own receipt, so a different device can resume without a local cursor.
export async function rollbackCash(db, owner, runId, limit = Infinity) {
  if (!cashKey(runId) || !(limit === Infinity || (Number.isSafeInteger(limit) && limit > 0))) {
    throw Error("Invalid rollback request");
  }
  const marker = await getDocFromServer(reference(db, owner, "rollbacks", runId));
  if (!marker.exists()) throw Error("Close the cash migration before rollback");
  const day = marker.data().date;
  const steps = rollbackSteps(runId, day, await readSourceLinks(db, owner, runId));
  let corrected = 0;
  let replayed = 0;
  for (const step of steps) {
    if (corrected >= limit) break;
    const status = await commit(db, tx => step.transferId
      ? offsetPair(tx, db, owner, step, day)
      : offsetCash(tx, db, owner, step.key, day, undefined, runId));
    if (status === "replayed") replayed++;
    else corrected++;
  }
  return { corrected, replayed, remaining: steps.length - corrected - replayed };
}
