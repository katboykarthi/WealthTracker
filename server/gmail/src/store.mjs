import { purgeGmailFromTrackerDoc } from "./ledgerPurge.mjs";

const USER_SUBCOLLECTIONS = ["syncRuns", "seenMessages", "candidates", "statementSnapshots"];

/**
 * In-memory store implementing the exact contract used by FirestoreGmailStore.
 * Used for deterministic automated tests with synthetic fixtures only.
 */
export function createInMemoryStore({ initialTrackerDocs = {} } = {}) {
  const secrets = new Map();
  const connections = new Map();
  const oauthStates = new Map();
  const subcollections = new Map();
  const trackerDocs = new Map(Object.entries(initialTrackerDocs).map(([k, v]) => [k, structuredClone(v)]));

  function subMap(uid, name) {
    const key = `${uid}:${name}`;
    if (!subcollections.has(key)) subcollections.set(key, new Map());
    return subcollections.get(key);
  }

  return {
    async saveOAuthState(stateHash, data) {
      oauthStates.set(stateHash, structuredClone(data));
    },
    async consumeOAuthState(stateHash, nowMs = Date.now()) {
      const entry = oauthStates.get(stateHash);
      oauthStates.delete(stateHash);
      if (!entry || entry.expiresAtMs < nowMs) return null;
      return entry;
    },
    async getSecret(uid) {
      const doc = secrets.get(uid);
      return doc ? structuredClone(doc) : null;
    },
    async setSecret(uid, data) {
      secrets.set(uid, structuredClone(data));
    },
    async getConnection(uid) {
      const doc = connections.get(uid);
      return doc ? structuredClone(doc) : null;
    },
    async setConnection(uid, data, { merge = false } = {}) {
      const prev = merge ? (connections.get(uid) || {}) : {};
      connections.set(uid, structuredClone({ ...prev, ...data }));
    },
    async listDueConnections(nowIso) {
      const due = [];
      for (const [uid, conn] of connections.entries()) {
        if (conn?.status === "connected" && conn.schedule?.enabled && conn.schedule?.nextRunAt && conn.schedule.nextRunAt <= nowIso) {
          due.push(uid);
        }
      }
      return due;
    },
    async hasSeenMessage(uid, messageIdHash) {
      return subMap(uid, "seenMessages").has(messageIdHash);
    },
    async recordSeenMessage(uid, messageIdHash, data) {
      subMap(uid, "seenMessages").set(messageIdHash, structuredClone(data));
    },
    async createSyncRun(uid, runId, data) {
      subMap(uid, "syncRuns").set(runId, structuredClone({ id: runId, ...data }));
    },
    async updateSyncRun(uid, runId, patch) {
      const map = subMap(uid, "syncRuns");
      const prev = map.get(runId) || { id: runId };
      map.set(runId, structuredClone({ ...prev, ...patch }));
    },
    async listSyncRuns(uid, limit = 20) {
      return [...subMap(uid, "syncRuns").values()]
        .sort((a, b) => String(b.startedAt || "").localeCompare(String(a.startedAt || "")))
        .slice(0, limit)
        .map(row => structuredClone(row));
    },
    async saveCandidate(uid, candidateId, data) {
      subMap(uid, "candidates").set(candidateId, structuredClone({ id: candidateId, ...data }));
    },
    async getCandidate(uid, candidateId) {
      const doc = subMap(uid, "candidates").get(candidateId);
      return doc ? structuredClone(doc) : null;
    },
    async updateCandidate(uid, candidateId, patch) {
      const map = subMap(uid, "candidates");
      const prev = map.get(candidateId);
      if (!prev) return null;
      const next = structuredClone({ ...prev, ...patch });
      map.set(candidateId, next);
      return structuredClone(next);
    },
    async listCandidates(uid) {
      return [...subMap(uid, "candidates").values()]
        .sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")) || String(b.createdAt || "").localeCompare(String(a.createdAt || "")))
        .map(row => structuredClone(row));
    },
    async getTrackerDoc(uid) {
      const doc = trackerDocs.get(uid);
      return doc ? structuredClone(doc) : null;
    },
    async approveCandidateToLedger(uid, candidateId, { collection, record, candidatePatch }) {
      const map = subMap(uid, "candidates");
      const existing = map.get(candidateId);
      if (!existing) throw Object.assign(new Error("Candidate not found."), { code: "not_found" });
      if (existing.status !== "pending") throw Object.assign(new Error("Candidate already reviewed."), { code: "already_reviewed" });
      const current = trackerDocs.get(uid) || { phase: "app", assets: [], liabilities: [], incomes: [], expenses: [], goals: [], snapshots: [] };
      const list = Array.isArray(current[collection]) ? current[collection] : [];
      if (list.some(row => row?.id === record.id)) {
        throw Object.assign(new Error("Ledger entry already exists."), { code: "already_reviewed" });
      }
      trackerDocs.set(uid, {
        ...current,
        [collection]: [...list, structuredClone(record)],
        updatedAt: new Date().toISOString(),
      });
      const updated = structuredClone({ ...existing, ...candidatePatch, ledgerRecordRef: { collection, id: record.id } });
      map.set(candidateId, updated);
      return updated;
    },
    async purgeUserGmailData(uid) {
      let purgedDocs = 0;
      if (secrets.delete(uid)) purgedDocs += 1;
      if (connections.delete(uid)) purgedDocs += 1;
      for (const [stateHash, entry] of oauthStates.entries()) {
        if (entry?.uid === uid) {
          oauthStates.delete(stateHash);
          purgedDocs += 1;
        }
      }
      for (const name of USER_SUBCOLLECTIONS) {
        const map = subMap(uid, name);
        purgedDocs += map.size;
        map.clear();
      }
      const doc = trackerDocs.get(uid);
      let purgedLedgerRows = 0;
      if (doc) {
        const { patch, totalRemoved } = purgeGmailFromTrackerDoc(doc);
        if (totalRemoved > 0) {
          trackerDocs.set(uid, { ...doc, ...patch, updatedAt: new Date().toISOString() });
          purgedLedgerRows = totalRemoved;
        }
      }
      return { purgedDocs, purgedLedgerRows };
    },
    // Test inspection helper (not part of production Firestore contract)
    __getTrackerDoc(uid) {
      const doc = trackerDocs.get(uid);
      return doc ? structuredClone(doc) : null;
    },
    __countSubcollection(uid, name) {
      return subMap(uid, name).size;
    },
  };
}

/**
 * Firestore Admin SDK store for production / local emulator deployments.
 * Lazily imports firebase-admin so pure unit tests run with zero external deps.
 */
export async function createFirestoreStore({ projectId } = {}) {
  const { initializeApp, getApps, applicationDefault } = await import("firebase-admin/app");
  const { getFirestore, FieldValue } = await import("firebase-admin/firestore");

  const app = getApps().length
    ? getApps()[0]
    : initializeApp({
      ...(projectId ? { projectId } : {}),
      credential: applicationDefault(),
    });
  const db = getFirestore(app);

  async function deleteCollectionInBatches(colRef) {
    let deleted = 0;
    // eslint-disable-next-line no-constant-condition
    while (true) {
      const snap = await colRef.limit(200).get();
      if (snap.empty) break;
      const batch = db.batch();
      for (const doc of snap.docs) batch.delete(doc.ref);
      await batch.commit();
      deleted += snap.size;
      if (snap.size < 200) break;
    }
    return deleted;
  }

  return {
    async saveOAuthState(stateHash, data) {
      await db.collection("gmailOAuthStates").doc(stateHash).set(data);
    },
    async consumeOAuthState(stateHash, nowMs = Date.now()) {
      const ref = db.collection("gmailOAuthStates").doc(stateHash);
      return db.runTransaction(async tx => {
        const snap = await tx.get(ref);
        if (!snap.exists) return null;
        const data = snap.data();
        tx.delete(ref);
        if (!data || data.expiresAtMs < nowMs) return null;
        return data;
      });
    },
    async getSecret(uid) {
      const snap = await db.collection("gmailSecrets").doc(uid).get();
      return snap.exists ? snap.data() : null;
    },
    async setSecret(uid, data) {
      await db.collection("gmailSecrets").doc(uid).set(data);
    },
    async getConnection(uid) {
      const snap = await db.collection("gmailConnection").doc(uid).get();
      return snap.exists ? snap.data() : null;
    },
    async setConnection(uid, data, { merge = false } = {}) {
      await db.collection("gmailConnection").doc(uid).set(data, { merge });
    },
    async listDueConnections(nowIso) {
      const snap = await db.collection("gmailConnection")
        .where("status", "==", "connected")
        .where("schedule.enabled", "==", true)
        .where("schedule.nextRunAt", "<=", nowIso)
        .limit(5)
        .get();
      return snap.docs.map(doc => doc.id);
    },
    async hasSeenMessage(uid, messageIdHash) {
      const snap = await db.collection("gmailUsers").doc(uid).collection("seenMessages").doc(messageIdHash).get();
      return snap.exists;
    },
    async recordSeenMessage(uid, messageIdHash, data) {
      await db.collection("gmailUsers").doc(uid).collection("seenMessages").doc(messageIdHash).set(data);
    },
    async createSyncRun(uid, runId, data) {
      await db.collection("gmailUsers").doc(uid).collection("syncRuns").doc(runId).set({ id: runId, ...data });
    },
    async updateSyncRun(uid, runId, patch) {
      await db.collection("gmailUsers").doc(uid).collection("syncRuns").doc(runId).set(patch, { merge: true });
    },
    async listSyncRuns(uid, limit = 20) {
      const snap = await db.collection("gmailUsers").doc(uid).collection("syncRuns")
        .orderBy("startedAt", "desc")
        .limit(Math.min(Math.max(1, limit), 50))
        .get();
      return snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    },
    async saveCandidate(uid, candidateId, data) {
      await db.collection("gmailUsers").doc(uid).collection("candidates").doc(candidateId).set({ id: candidateId, ...data });
    },
    async getCandidate(uid, candidateId) {
      const snap = await db.collection("gmailUsers").doc(uid).collection("candidates").doc(candidateId).get();
      return snap.exists ? { id: snap.id, ...snap.data() } : null;
    },
    async updateCandidate(uid, candidateId, patch) {
      const ref = db.collection("gmailUsers").doc(uid).collection("candidates").doc(candidateId);
      await ref.set(patch, { merge: true });
      const snap = await ref.get();
      return snap.exists ? { id: snap.id, ...snap.data() } : null;
    },
    async listCandidates(uid) {
      const snap = await db.collection("gmailUsers").doc(uid).collection("candidates").limit(500).get();
      return snap.docs
        .map(doc => ({ id: doc.id, ...doc.data() }))
        .sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")) || String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
    },
    async getTrackerDoc(uid) {
      const snap = await db.collection("wealthtrackerUsers").doc(uid).get();
      return snap.exists ? snap.data() : null;
    },
    async approveCandidateToLedger(uid, candidateId, { collection, record, candidatePatch }) {
      const candRef = db.collection("gmailUsers").doc(uid).collection("candidates").doc(candidateId);
      const userRef = db.collection("wealthtrackerUsers").doc(uid);
      return db.runTransaction(async tx => {
        const [candSnap, userSnap] = await Promise.all([tx.get(candRef), tx.get(userRef)]);
        if (!candSnap.exists) throw Object.assign(new Error("Candidate not found."), { code: "not_found" });
        const existing = candSnap.data();
        if (existing.status !== "pending") throw Object.assign(new Error("Candidate already reviewed."), { code: "already_reviewed" });
        if (!userSnap.exists) throw Object.assign(new Error("Tracker profile not found."), { code: "not_found" });
        const tracker = userSnap.data();
        const list = Array.isArray(tracker[collection]) ? tracker[collection] : [];
        if (list.some(row => row?.id === record.id)) {
          throw Object.assign(new Error("Ledger entry already exists."), { code: "already_reviewed" });
        }
        tx.update(userRef, {
          [collection]: [...list, record],
          updatedAt: FieldValue.serverTimestamp(),
        });
        const nextCand = { ...existing, ...candidatePatch, ledgerRecordRef: { collection, id: record.id } };
        tx.set(candRef, nextCand, { merge: true });
        return { id: candidateId, ...nextCand };
      });
    },
    async purgeUserGmailData(uid) {
      let purgedDocs = 0;
      for (const name of USER_SUBCOLLECTIONS) {
        purgedDocs += await deleteCollectionInBatches(db.collection("gmailUsers").doc(uid).collection(name));
      }
      const statesSnap = await db.collection("gmailOAuthStates").where("uid", "==", uid).get();
      if (!statesSnap.empty) {
        const batch = db.batch();
        for (const doc of statesSnap.docs) batch.delete(doc.ref);
        await batch.commit();
        purgedDocs += statesSnap.size;
      }
      await db.collection("gmailSecrets").doc(uid).delete();
      await db.collection("gmailConnection").doc(uid).delete();
      await db.collection("gmailUsers").doc(uid).delete();
      purgedDocs += 3;

      // Transactionally remove every Gmail-derived record (including approved ledger entries).
      const userRef = db.collection("wealthtrackerUsers").doc(uid);
      const purgedLedgerRows = await db.runTransaction(async tx => {
        const snap = await tx.get(userRef);
        if (!snap.exists) return 0;
        const { patch, totalRemoved } = purgeGmailFromTrackerDoc(snap.data());
        if (totalRemoved > 0) {
          tx.update(userRef, { ...patch, updatedAt: FieldValue.serverTimestamp() });
        }
        return totalRemoved;
      });

      return { purgedDocs, purgedLedgerRows };
    },
  };
}
