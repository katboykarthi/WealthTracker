import { collection, doc, documentId, getDocFromServer, getDocsFromServer, increment, limit, orderBy, query,
  runTransaction, serverTimestamp, startAfter, where } from "firebase/firestore";
import { rebuildLedger } from "../../features/accounts/history";
import { proposedBook, recoveryEvent, returnBook, verifiedActivity, verifyReturnAccounts } from "../../features/accounts/returnBook";
import { readBook } from "../../features/accounts/book";
import { checkImportCapacity } from "./capacity";
import { calendarDay, ledgerId } from "../../features/accounts/identity";
import { auditCashProgress, compareCashLinks, pendingCashGroups, sameLink, stepsPerPage } from "../../features/accounts/migration";
import { cashCorrection, cashKey, rollbackSteps } from "../../features/accounts/rollback";
import { projectedBalances, reversal, validateTransfer } from "../../features/accounts/transfers";
import { equal } from "./equal";
import { readTracker } from "./profile";
import { makeBackup, readBackup } from "../../features/backup/archive";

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

export async function postTransfer(db, owner, id, input, sessionRun) {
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
    let journal;
    if (sessionRun !== undefined) {
      const ref = reference(db, owner, "locks", "preview");
      const marker = (await tx.get(ref)).data();
      if (marker?.stage !== "writing" || marker.runId !== sessionRun) conflict();
      if (transfer.reversalOf !== null && !marker.events.some(event => event.id === transfer.reversalOf)) conflict();
      const profile = await tx.get(doc(db, "wealthtrackerUsers", owner));
      const original = profile.data();
      const events = [...marker.events, recoveryEvent({ id, event: transfer })];
      const header = (await tx.get(reference(db, owner, "manifests", sessionRun))).data();
      const accountBook = proposedBook(original.accountBook, events, header.destinations);
      readBook(accountBook);
      checkImportCapacity(profile.ref.path, original, { accountBook });
      checkImportCapacity(ref.path, marker, { events });
      journal = () => tx.update(ref, { events });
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
      journal?.();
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
  return (await readHistorySnapshot(db, owner, pageSize)).history;
}

async function readHistorySnapshot(db, owner, pageSize = 100) {
  if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > 100) throw Error("Invalid history page size");
  const profile = profileRef(db, owner);
  const read = group => readPages(collection(profile, group), pageSize);
  const accounts = await read("accounts");
  const [sources, transfers, corrections] = await Promise.all(["sources", "transfers", "corrections"].map(read));
  if (!equal(accounts, await read("accounts"))) conflict();
  return { sources, ...rebuildLedger({ accounts, sources, transfers, corrections }) };
}

function verifyManifest(plan, header) {
  if (!header || header.reviewId !== plan.reviewId || header.stepCount !== plan.steps.length ||
      header.sourceCount !== plan.totals.count || !equal(header.destinations, plan.destinations)) conflict();
}

// Only for reviewed demo runs. Keep the original profile intact through the
// entire rehearsal, including interruption, compensation and a fresh login.
async function changeLegacyLock(db, owner, plan, backupText, action, reviewedText) {
  if (!plan.ready || !cashKey(plan.runId)) throw Error("Invalid cash plan");
  const lock = reference(db, owner, "locks", "legacy");
  const returned = reference(db, owner, "locks", "returned");
  const backup = readBackup(backupText, owner);
  const release = action !== "freeze";
  // Account creation is blocked by the legacy lock. Verify the revision of
  // every account in the commit so even a later zero-net transfer is noticed.
  const snapshot = release && (await getDocFromServer(lock)).exists()
    ? await readHistorySnapshot(db, owner) : null;
  return runTransaction(db, async tx => {
    const held = (await tx.get(lock)).data();
    if (held && held.runId !== plan.runId) conflict();
    if (release && !held) {
      if (action === "prepare") conflict();
      const receipt = (await tx.get(returned)).data();
      if (receipt && receipt.runId !== plan.runId) conflict();
      return receipt ? "replayed" : "cancelled";
    }
    const legacy = await tx.get(doc(db, "wealthtrackerUsers", owner));
    if (!legacy.exists() || !equal(backup, makeBackup(owner, legacy.data()).data) ||
        !plan.locate(readTracker(legacy.data()))) {
      throw Object.assign(Error("Profile differs from reviewed backup"), { code: "source-conflict" });
    }
    const header = (await tx.get(reference(db, owner, "manifests", plan.runId))).data();
    verifyManifest(plan, header);
    if (header.freezeLegacy !== true) conflict();
    if (header.destinations) verifyReturnAccounts(legacy.data().accountBook, plan.statements, header.destinations);
    if (release) {
      const progress = (await tx.get(reference(db, owner, "checkpoints", plan.runId))).data();
      if (!snapshot || !auditCashProgress(plan, snapshot.sources, progress)) conflict();
      if (progress.completed > 0) {
        const reverse = (await tx.get(reference(db, owner, "reverse", plan.runId))).data();
        if (reverse?.count !== progress.completed) conflict();
      } else if (snapshot.independent.length) conflict();
      for (const row of snapshot.history) {
        const saved = (await tx.get(reference(db, owner, "accounts", row.id))).data();
        if (saved.revision !== row.revision) conflict();
      }
      const preview = reference(db, owner, "locks", "preview");
      const marker = (await tx.get(preview)).data();
      if (marker && (marker.stage !== "returning" || marker.runId !== plan.runId)) conflict();
      const original = legacy.data();
      const independent = marker ? verifiedActivity(snapshot.independent, marker.events) : snapshot.independent;
      const accountBook = returnBook(original.accountBook, { ...snapshot, independent }, header.destinations);
      const patch = snapshot.independent.length ? { accountBook } : {};
      if (snapshot.independent.length) checkImportCapacity(legacy.ref.path, original, patch);
      const candidate = makeBackup(owner, { ...original, ...patch });
      if (action === "prepare") return { file: candidate.file, events: snapshot.independent.length };
      if (snapshot.independent.length) {
        if (!reviewedText || !equal(readBackup(reviewedText, owner), candidate.data)) conflict();
        tx.update(legacy.ref, { ...patch, updatedAt: serverTimestamp() });
      }
      if (progress.completed) tx.set(returned, { runId: plan.runId, createdAt: serverTimestamp() });
      if (marker) tx.delete(preview);
      tx.delete(lock);
      return progress.completed ? "returned" : "cancelled";
    } else if (!held) {
      tx.set(lock, { runId: plan.runId });
    }
  });
}

export function freezeLegacy(db, owner, plan, backupText) {
  return changeLegacyLock(db, owner, plan, backupText, "freeze");
}

export function prepareLegacyReturn(db, owner, plan, backupText) {
  return changeLegacyLock(db, owner, plan, backupText, "prepare");
}

export function releaseLegacy(db, owner, plan, backupText, reviewedText) {
  return changeLegacyLock(db, owner, plan, backupText, "release", reviewedText);
}

function checkPreview(snapshot, runId, journal = []) {
  const { history, sources } = snapshot;
  verifiedActivity(snapshot.independent, journal);
  if (!sources.length || sources.some(row => row.data.runId !== runId) ||
      history.reduce((sum, row) => sum + row.revision, 0) !== sources.length + 2 * journal.length) conflict();
}

// Pause ledger writes before paging. An interrupted check still routes to
// legacy. The server timestamp distinguishes a restarted preview of the same run.
export async function startCashPreview(db, owner, plan, backupText) {
  const ref = reference(db, owner, "locks", "preview");
  const backup = readBackup(backupText, owner);
  await runTransaction(db, async tx => {
    const marker = (await tx.get(ref)).data();
    if (marker && (marker.runId !== plan.runId || marker.stage)) conflict();
    const lock = (await tx.get(reference(db, owner, "locks", "legacy"))).data();
    if (!plan.ready || lock?.runId !== plan.runId) conflict();
    const profile = (await tx.get(doc(db, "wealthtrackerUsers", owner))).data();
    if (!equal(backup, makeBackup(owner, profile).data) || !plan.locate(readTracker(profile))) conflict();
    const header = (await tx.get(reference(db, owner, "manifests", plan.runId))).data();
    verifyManifest(plan, header);
    const progress = (await tx.get(reference(db, owner, "checkpoints", plan.runId))).data();
    if (progress.completed !== header.stepCount) conflict();
    if (!marker) tx.set(ref, { runId: plan.runId, startedAt: serverTimestamp(), active: false });
  });
  const marker = (await getDocFromServer(ref)).data();
  if (marker?.runId !== plan.runId) conflict();
  const snapshot = await readHistorySnapshot(db, owner);
  checkPreview(snapshot, plan.runId);
  if (!compareCashLinks(plan, snapshot.sources).matches ||
      snapshot.history.length !== plan.statements.length ||
      snapshot.history.some((row, i) => {
        const expected = plan.statements[i];
        return row.id !== expected.id || row.openedOn !== expected.openedOn ||
          row.openingMinor !== expected.openingMinor || row.balanceMinor !== expected.closingMinor;
      })) conflict();
  await runTransaction(db, async tx => {
    if (!equal(marker, (await tx.get(ref)).data())) conflict();
    if (!marker.active) tx.update(ref, { active: true });
  });
}

// One writable interval per guarded run. Check the recovery destination
// before opening it and retain the journal through the entire return.
export async function startCashWrites(db, owner, plan, backupText) {
  const ref = reference(db, owner, "locks", "preview");
  const marker = (await getDocFromServer(ref)).data();
  if (!marker?.active || marker.runId !== plan.runId || marker.stage === "returning") conflict();
  const backup = readBackup(backupText, owner);
  verifyReturnAccounts(backup.accountBook, plan.statements, plan.destinations);
  if (!marker.stage) await startCashPreview(db, owner, plan, backupText);
  await runTransaction(db, async tx => {
    const current = (await tx.get(ref)).data();
    if (!equal(current, marker)) conflict();
    const legacy = (await tx.get(doc(db, "wealthtrackerUsers", owner))).data();
    if (!equal(backup, makeBackup(owner, legacy).data)) conflict();
    verifyManifest(plan, (await tx.get(reference(db, owner, "manifests", plan.runId))).data());
    if (!marker.stage) {
      const accountBook = proposedBook(legacy.accountBook, [], plan.destinations);
      checkImportCapacity("wealthtrackerUsers/" + owner, legacy, { accountBook });
      tx.update(ref, { stage: "writing", events: [] });
    }
  });
}

export async function stopCashWrites(db, owner, runId) {
  const ref = reference(db, owner, "locks", "preview");
  return runTransaction(db, async tx => {
    const marker = (await tx.get(ref)).data();
    if (!marker?.stage || marker.runId !== runId) conflict();
    if (marker.stage === "writing") tx.update(ref, { stage: "returning" });
    return marker.events.length;
  });
}

export async function readCashView(db, owner) {
  const ref = reference(db, owner, "locks", "preview");
  const marker = (await getDocFromServer(ref)).data();
  if (marker?.stage === "returning") throw Object.assign(Error("Ledger recovery pending"), { code: "ledger-returning" });
  if (!marker?.active) {
    const profile = await getDocFromServer(doc(db, "wealthtrackerUsers", owner));
    if (!profile.exists()) throw Error("Missing profile");
    const { incomes, expenses } = readTracker(profile.data());
    if (!equal(marker, (await getDocFromServer(ref)).data())) conflict();
    return { source: "legacy", incomes, expenses, checking: Boolean(marker) };
  }
  const snapshot = await readHistorySnapshot(db, owner);
  checkPreview(snapshot, marker.runId, marker.events);
  if (!equal(marker, (await getDocFromServer(ref)).data())) conflict();
  return { source: "ledger", history: snapshot.history, runId: marker.runId, writable: marker.stage === "writing" };
}

export async function stopCashPreview(db, owner, runId) {
  const ref = reference(db, owner, "locks", "preview");
  await runTransaction(db, async tx => {
    const marker = (await tx.get(ref)).data();
    if (!marker) return;
    if (marker.runId !== runId || marker.stage) conflict();
    tx.delete(ref);
  });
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
    const pending = group.filter((_, i) => actions[i]);
    if (!pending.length) return null;
    const keys = pending.map(step => step.links[0].key);
    const sequences = pending.map(step => step.links[0].data.sequence);
    const number = Math.floor(sequences[0] / stepsPerPage);
    const checkpoint = reference(db, owner, "checkpoints", plan.runId);
    const ref = doc(checkpoint, "pending", String(number));
    const page = (await tx.get(ref)).data();
    if (page?.number !== number || !sequences.every(seq => page.sequences.includes(seq))) conflict();
    const remaining = page.sequences.filter(seq => !sequences.includes(seq));
    return () => {
      for (const write of actions) if (write) write();
      tx.update(ref, { number: remaining.length ? number : -1, sequences: remaining });
      tx.update(checkpoint, { completed: increment(pending.length), keys, sequences });
      return pending.length;
    };
  });
  return result === "replayed" ? 0 : result;
}

export async function postCashStep(db, owner, plan, stepIndex) {
  if (!plan.ready || !Number.isInteger(stepIndex) || !plan.steps[stepIndex]) throw Error("Invalid cash step");
  return await postGroup(db, owner, plan, [plan.steps[stepIndex]]) ? "posted" : "replayed";
}

async function readPending(checkpoint, requested) {
  const pages = [];
  let needed = requested;
  let first = 0;
  while (needed > 0) {
    const size = Math.min(100, Math.ceil(needed / stepsPerPage));
    const batch = await getDocsFromServer(query(collection(checkpoint, "pending"),
      where("number", ">=", first), orderBy("number"), limit(size)));
    for (const snapshot of batch.docs) {
      const page = snapshot.data();
      if (snapshot.id !== String(page.number) || page.number < first || !Array.isArray(page.sequences) ||
          !page.sequences.length || page.sequences.length > stepsPerPage) conflict();
      pages.push(page);
      first = page.number + 1;
      needed -= page.sequences.length;
    }
    if (batch.size < size) break;
  }
  return pages;
}

// Validate the last committed group, including both legs of a transfer.
// Earlier immutable receipts are audited in full before closing the run.
async function checkBoundary(tx, db, owner, plan, checkpoint) {
  const { reviewId, completed, keys, sequences } = checkpoint;
  if (reviewId !== plan.reviewId || !Number.isSafeInteger(completed) || completed < 0 || completed > plan.steps.length ||
      !Array.isArray(keys) || !Array.isArray(sequences) || sequences.length !== keys.length ||
      keys.length > Math.min(completed, 2) || (completed > 0 && !keys.length)) conflict();
  for (const [i, index] of sequences.entries()) {
    const step = plan.steps[index];
    if (!Number.isInteger(index) || !step || keys[i] !== step.links[0].key || (i && index <= sequences[i - 1])) conflict();
    for (const link of step.links) {
      const saved = await tx.get(reference(db, owner, "sources", link.key));
      if (!sameLink(saved.data(), link.data)) conflict();
    }
    if (step.transfer) {
      const event = (await tx.get(reference(db, owner, "transfers", step.links[0].data.transferId))).data();
      if (!event || !equal(event, { ...step.transfer, debitSource: step.links[0].key,
        creditSource: step.links[1].key, createdAt: event.createdAt })) conflict();
    }
  }
}

async function resumeGroups(db, owner, plan, budget) {
  const ref = reference(db, owner, "checkpoints", plan.runId);
  // A writer may complete work between a query and the validation read.
  // Replan on a changed counter, never infer completion from an empty page.
  for (let attempt = 0; attempt < 3; attempt++) {
    const checkpoint = (await getDocFromServer(ref)).data();
    if (!checkpoint) conflict();
    const outstanding = plan.steps.length - checkpoint.completed;
    const requested = Math.min(budget, outstanding);
    const pages = await readPending(ref, Math.max(1, requested));
    const stable = await runTransaction(db, async tx => {
      if (!equal((await tx.get(ref)).data(), checkpoint)) return false;
      if (!outstanding) await checkCashRun(tx, db, owner, plan);
      await checkBoundary(tx, db, owner, plan, checkpoint);
      return true;
    });
    if (!stable) continue;
    const count = pages.reduce((total, page) => total + page.sequences.length, 0);
    if (count < requested || count > outstanding) conflict();
    const groups = pendingCashGroups(plan, pages, budget);
    return { groups, completed: checkpoint.completed, remaining: outstanding - requested };
  }
  conflict();
}

export async function postCashBatch(db, owner, plan, budget) {
  if (!plan.ready || !plan.steps.length || !Number.isSafeInteger(budget) || budget <= 0) {
    throw Error("Invalid cash batch");
  }
  const { groups, completed, remaining } = await resumeGroups(db, owner, plan, budget);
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
async function offsetCash(tx, db, owner, key, day, revision, runId, sealed) {
  const original = sealed ?? (await tx.get(reference(db, owner, "sources", key))).data();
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
  const checkpointRef = reference(db, owner, "checkpoints", plan.runId);
  const checkpoint = (await getDocFromServer(checkpointRef)).data();
  const stored = await readSourceLinks(db, owner, plan.runId);
  verifyManifest(plan, (await getDocFromServer(reference(db, owner, "manifests", plan.runId))).data());
  if (!auditCashProgress(plan, stored, checkpoint)) conflict();
  rollbackSteps(plan.runId, day, stored);
  const ref = reference(db, owner, "rollbacks", plan.runId);
  return commit(db, async tx => {
    const prior = (await tx.get(ref)).data();
    if (!equal((await tx.get(checkpointRef)).data(), checkpoint)) conflict();
    await checkBoundary(tx, db, owner, plan, checkpoint);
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

// Closure freezes the set of immutable receipts. Descend by step, never
// document ID. When the last leg straddles a page, re-read it with its mate.
async function reversePage(profile, runId, day, cursor, budget, pageSize) {
  const size = Math.min(pageSize, Math.max(2, budget * 2));
  const constraints = [where("runId", "==", runId), orderBy("sequence", "desc")];
  if (cursor) constraints.push(startAfter(cursor.sequence));
  const page = await getDocsFromServer(query(collection(profile, "sources"), ...constraints, limit(size)));
  const rows = page.docs.map(item => ({ key: item.id, data: item.data() }));
  const last = rows.at(-1)?.data;
  if (rows.length === size && last.kind === "transfer" && last.sequence !== rows.at(-2).data.sequence) rows.pop();
  if (!rows.length) conflict();
  const originals = new Map(rows.map(row => [row.key, row.data]));
  return rollbackSteps(runId, day, rows).map(step => ({ ...step, original: originals.get(step.key) }));
}

export async function rollbackCash(db, owner, runId, budget = Infinity, pageSize = 100) {
  if (!cashKey(runId) || !(budget === Infinity || (Number.isSafeInteger(budget) && budget > 0)) ||
      !Number.isInteger(pageSize) || pageSize < 2 || pageSize > 100) {
    throw Error("Invalid rollback request");
  }
  const marker = await getDocFromServer(reference(db, owner, "rollbacks", runId));
  if (!marker.exists()) throw Error("Close the cash migration before rollback");
  const day = marker.data().date;
  const progress = reference(db, owner, "reverse", runId);
  const [forward, saved] = await Promise.all([getDocFromServer(reference(db, owner, "checkpoints", runId)),
    getDocFromServer(progress)]);
  const total = forward.data()?.completed;
  let cursor = saved.data();
  if (!Number.isSafeInteger(total) || total < 1 || (cursor && (!Number.isSafeInteger(cursor.count) ||
      cursor.count < 1 || cursor.count > total || !Number.isSafeInteger(cursor.sequence) || cursor.sequence < 0))) conflict();
  let corrected = 0;
  while ((cursor?.count ?? 0) < total && corrected < budget) {
    const steps = await reversePage(profileRef(db, owner), runId, day, cursor, budget - corrected, pageSize);
    if (steps.length + (cursor?.count ?? 0) > total) conflict();
    for (const step of steps) {
      const previous = cursor;
      const next = { count: (previous?.count ?? 0) + 1, sequence: step.sequence, key: step.key ?? step.debitSource };
      const status = await commit(db, async tx => {
        if (!equal((await tx.get(progress)).data(), previous)) return null;
        const write = step.transferId ? await offsetPair(tx, db, owner, step, day)
          : await offsetCash(tx, db, owner, step.key, day, undefined, runId, step.original);
        return () => {
          write?.();
          tx.set(progress, next);
          return write ? "corrected" : "existing";
        };
      });
      if (status === "replayed") {
        // A second client advanced the cursor. Requery at its boundary.
        const latest = (await getDocFromServer(progress)).data();
        if (!latest || latest.count < next.count || latest.count > total || latest.sequence > next.sequence) conflict();
        cursor = latest;
        break;
      }
      cursor = next;
      if (status === "corrected" && ++corrected === budget) break;
    }
  }
  return { corrected, replayed: cursor.count - corrected, remaining: total - cursor.count };
}
