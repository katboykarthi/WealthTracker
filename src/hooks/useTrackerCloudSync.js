import { useEffect, useRef, useState } from "react";
import { onAuthStateChanged, signInWithPopup, signOut, getRedirectResult } from "firebase/auth";
import { auth, googleProvider, isFirebaseConfigured } from "../firebase";
import { getFirestoreErrorMessage } from "../services/firestoreErrors";

import { importPatch } from "../features/imports/patch";
import { buildReview, resolveReview } from "../features/sync/reconcile";
import { useAllocation } from "../features/allocation/useAllocation";
import { makeBackup } from "../features/backup/archive";
import { emptyBook } from "../features/accounts/book";
import { validPastSnapshot } from "../features/wealth/historyPreview";
import { readPlan, emptyPlan } from "../features/money/plan";
import { clearCachedTracker, readCachedTracker, writeCachedTracker } from "../services/database/readCache";

export function useTrackerCloudSync({
  paused = false,
  phase,
  assets,
  liabilities,
  incomes,
  expenses,
  goals,
  snapshots,
  setPhase,
  setAssets,
  setLiabilities,
  setIncomes,
  setExpenses,
  setGoals,
  setSnapshots,
  resetTrackerState,
}) {
  const [authUser, setAuthUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [cloudLoading, setCloudLoading] = useState(false);
  const [cloudHydrated, setCloudHydrated] = useState(false);
  const [signInBusy, setSignInBusy] = useState(false);
  const [authError, setAuthError] = useState("");
  const sessionRef = useRef(null);
  const allocation = useAllocation();
  const { initialize: initializeAllocation } = allocation;
  const [conflict, setConflict] = useState(false);
  const [moneyPlan, setMoneyPlan] = useState(emptyPlan);
  const [accountBook, setAccountBook] = useState(emptyBook);
  const [cachedSummary, setCachedSummary] = useState(null);

  function pauseForReview(session, cloud, refreshed = false) {
    const revision = (session.review?.revision ?? 0) + 1;
    session.review = { ...buildReview(session.saved, session.latest, cloud), revision, refreshed };
    session.unsaved = true;
    setConflict(session.review);
    setAuthError("Saving paused. Another device changed your records.");
  }

  const handleGoogleSignIn = async () => {
    if (!isFirebaseConfigured || !auth || !googleProvider) {
      setAuthError("Firebase is not configured. Add values in .env.local (see .env.example).");
      return;
    }

    try {
      setSignInBusy(true);
      setAuthError("");
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      setAuthError("Google sign-in failed. Please try again.");
    } finally {
      setSignInBusy(false);
    }
  };

  const handleSignOut = async () => {
    if (!auth) return;
    try {
      if ((sessionRef.current?.unsaved || sessionRef.current?.importing || allocation.dirty) &&
          !window.confirm("Some changes haven’t been saved. Sign out and risk losing them?")) return;
      clearCachedTracker(authUser?.uid);
      await signOut(auth);
    } catch (error) {
      setAuthError("Unable to sign out right now. Please retry.");
    }
  };

  useEffect(() => {
    if (paused) {
      setAuthLoading(false);
      return;
    }
    if (!isFirebaseConfigured || !auth) {
      setAuthLoading(false);
      return;
    }

    // Recover any pending redirect (e.g. from OAuth consent on mobile)
    getRedirectResult(auth).catch(() => { });

    let disposed = false;
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (disposed) return;
      const session = user ? { uid: user.uid, pending: Promise.resolve() } : null;
      sessionRef.current = session;
      setCloudHydrated(false);
      setCloudLoading(Boolean(user));
      initializeAllocation();
      setConflict(false);
      setAccountBook(emptyBook);
      setMoneyPlan(emptyPlan);
      setCachedSummary(user ? readCachedTracker(user.uid) : null);
      resetTrackerState();
      setAuthUser(user);
      setAuthLoading(false);
      setAuthError("");
      if (!user) return;

      try {
        const cloud = await import("../services/database/cloud");
        if (sessionRef.current !== session) return;
        session.cloud = cloud;
        const { db, doc, runTransaction, serverTimestamp, readTracker, writeChanges } = cloud;
        session.ref = doc(db, "wealthtrackerUsers", user.uid);
        const loaded = await runTransaction(db, async transaction => {
          const snapshot = await transaction.get(session.ref);
          if (sessionRef.current !== session) return null;
          if (snapshot.exists()) {
            const data = snapshot.data();
            return { state: readTracker(data), targets: data.allocationTargets, book: data.accountBook, moneyPlan: readPlan(data.moneyPlan) };
          }

          // Firestore retries if another device creates the profile during this read.
          const initial = readTracker({});
          transaction.set(session.ref, {
            ...initial,
            activeNav: "dashboard",
            darkMode: true,
            profile: { email: user.email || null, displayName: user.displayName || null },
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          return { state: initial };
        });
        if (sessionRef.current !== session || !loaded) return;
        const { state, targets } = loaded;
        initializeAllocation(targets, (saved, draft) => writeChanges(db, session.ref,
          { allocationTargets: saved }, { allocationTargets: draft }, () => sessionRef.current === session));
        session.saved = state;
        session.moneyPlan = loaded.moneyPlan ?? emptyPlan;
        setMoneyPlan(session.moneyPlan);
        session.book = loaded.book === undefined ? emptyBook : loaded.book;
        setAccountBook(session.book);
        setPhase(state.phase);
        setAssets(state.assets);
        setLiabilities(state.liabilities);
        setIncomes(state.incomes);
        setExpenses(state.expenses);
        setGoals(state.goals);
        setSnapshots(state.snapshots);
        writeCachedTracker(user.uid, {
          counts: {
            assets: state.assets.length,
            liabilities: state.liabilities.length,
            incomes: state.incomes.length,
            expenses: state.expenses.length,
            goals: state.goals.length,
            snapshots: state.snapshots.length,
          },
          phase: state.phase,
        });
        setCloudHydrated(true);
      } catch (error) {
        if (sessionRef.current !== session) return;
        setAuthError(getFirestoreErrorMessage(error, "We couldn’t load your records. Saving is paused."));
      } finally {
        if (sessionRef.current === session) setCloudLoading(false);
      }
    });

    return () => {
      disposed = true;
      sessionRef.current = null;
      unsubscribe();
    };
  }, [paused, initializeAllocation, resetTrackerState, setPhase, setAssets, setLiabilities, setIncomes, setExpenses, setGoals, setSnapshots]);

  useEffect(() => {
    const warnBeforeLeaving = event => {
      if (!sessionRef.current?.unsaved && !sessionRef.current?.importing && !allocation.dirty) return;
      event.preventDefault();
      event.returnValue = true;
    };
    window.addEventListener("beforeunload", warnBeforeLeaving);
    return () => window.removeEventListener("beforeunload", warnBeforeLeaving);
  }, [allocation.dirty]);

  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const session = sessionRef.current;
    if (!cloudHydrated || !session?.saved || session.uid !== authUser?.uid) return;

    // Mutations replace arrays immutably. Serialize writes and compare with the
    // last acknowledged values so a failed change is included on the next save.
    const next = { phase, assets, liabilities, incomes, expenses, goals, snapshots };
    session.latest = next;
    session.unsaved = true;
    session.pending = session.pending.then(async () => {
      if (sessionRef.current !== session) return;
      if (session.review) {
        // Keep collecting edits, without replaying stale writes behind the review.
        if (session.review.local !== session.latest) pauseForReview(session, session.review.cloud, true);
        return;
      }
      const changed = Object.entries(next).filter(([key, value]) => session.saved[key] !== value);
      if (!changed.length) {
        session.unsaved = session.latest !== next;
        return;
      }
      try {
        await session.cloud.writeChanges(session.cloud.db, session.ref, session.saved, Object.fromEntries(changed),
          () => sessionRef.current === session);
        if (sessionRef.current !== session) return;
        setConflict(false);
        session.saved = next;
        session.unsaved = session.latest !== next;
        setAuthError("");
        writeCachedTracker(authUser.uid, {
          counts: {
            assets: next.assets.length,
            liabilities: next.liabilities.length,
            incomes: next.incomes.length,
            expenses: next.expenses.length,
            goals: next.goals.length,
            snapshots: next.snapshots.length,
          },
          phase: next.phase,
        });
      } catch (error) {
        if (sessionRef.current !== session) return;
        session.unsaved = true;
        if (error.code === "tracker-conflict") pauseForReview(session, error.tracker);
        else setAuthError(getFirestoreErrorMessage(error, "Changes could not be saved. Check your connection and retry."));
      }
    });
  }, [paused, authUser, cloudHydrated, phase, assets, liabilities, incomes, expenses, goals, snapshots, retry]);

  async function resolveConflict(selections, confirmDetach = false) {
    const session = sessionRef.current;
    const active = () => sessionRef.current === session && session.review === conflict && session.latest === conflict.local;
    if (!session || !conflict || !active() || session.resolving) throw Error("Review changed");
    const { patch, detached } = resolveReview(conflict, selections);
    if (detached.length && !confirmDetach) throw Error("Confirm the affected goals");
    session.resolving = true;
    try {
      await session.cloud.writeChanges(session.cloud.db, session.ref, conflict.cloud, patch, active, { reviewing: true });
      if (!active()) return;
      const setters = { phase: setPhase, assets: setAssets, liabilities: setLiabilities, incomes: setIncomes,
        expenses: setExpenses, goals: setGoals, snapshots: setSnapshots };
      session.saved = { ...session.saved, ...patch };
      session.review = null;
      session.unsaved = false;
      for (const [key, rows] of Object.entries(patch)) setters[key](rows);
      setConflict(false);
      setAuthError("");
    } catch (error) {
      if (!active()) return;
      if (error.code === "tracker-conflict") pauseForReview(session, error.tracker, true);
      else throw error;
    } finally {
      session.resolving = false;
    }
  }

  async function prepareBackup() {
    const session = sessionRef.current;
    if (!cloudHydrated || !session?.saved || session.uid !== authUser?.uid) throw Error("Session unavailable");
    function check() {
      if (sessionRef.current !== session) throw Error("Session changed");
      if (session.unsaved || session.importing || session.resolving || allocation.dirty || allocation.pending) {
        throw Object.assign(Error("Unsaved changes"), { code: "tracker-unsaved" });
      }
    }
    await session.pending;
    check();
    const snapshot = await session.cloud.runTransaction(session.cloud.db, transaction => transaction.get(session.ref));
    check();
    if (!snapshot.exists()) throw Error("Profile missing");
    const prepared = makeBackup(session.uid, snapshot.data());
    async function restore(input) {
      check();
      session.importing = true;
      try {
        await session.cloud.restoreProfile(session.cloud.db, session.ref, prepared, input, () =>
          sessionRef.current === session && !session.unsaved && !session.resolving);
      } finally {
        session.importing = false;
      }
    }
    return { ...prepared, restore };
  }

  async function matchPayment(reviewed, action) {
    const session = sessionRef.current;
    if (!cloudHydrated || !session?.saved || session.uid !== authUser?.uid || session.importing) {
      throw Error("Loan review unavailable");
    }
    session.importing = true;
    try {
      await session.pending;
      const active = () => sessionRef.current === session && !session.unsaved &&
        session.saved.liabilities === reviewed.liabilities && session.saved.expenses === reviewed.expenses &&
        session.book === reviewed.accountBook;
      if (!active()) throw Object.assign(Error("Review changed"), { code: "match-stale" });
      const next = await session.cloud.saveLoanMatch(session.cloud.db, session.ref, reviewed, action, active);
      if (!active()) throw Error("Session changed");
      session.saved = { ...session.saved, liabilities: next };
      setLiabilities(next);
    } finally {
      session.importing = false;
    }
  }

  async function savePastSnapshot(row, reviewed) {
    const session = sessionRef.current;
    if (!cloudHydrated || !session?.saved || session.uid !== authUser?.uid || session.importing ||
        !validPastSnapshot(row) || reviewed !== snapshots || snapshots.some(item => item.id === row.id)) {
      throw Error("Snapshot review unavailable");
    }
    session.importing = true;
    try {
      await session.pending;
      const active = () => sessionRef.current === session && !session.unsaved && session.saved.snapshots === reviewed;
      if (!active()) throw Error("Review changed");
      const next = [...reviewed, row];
      await session.cloud.writeChanges(session.cloud.db, session.ref, session.saved, { snapshots: next }, active, { reviewing: true });
      if (!active()) throw Error("Session changed");
      session.saved = { ...session.saved, snapshots: next };
      setSnapshots(next);
    } finally {
      session.importing = false;
    }
  }

  async function savePlan(action) {
    const session = sessionRef.current;
    if (!cloudHydrated || !session?.saved || session.uid !== authUser?.uid || session.importing ||
        session.moneyPlan !== moneyPlan) throw Error("Planning session unavailable");
    session.importing = true;
    try {
      await session.pending;
      const active = () => sessionRef.current === session && !session.unsaved &&
        session.saved.incomes === incomes && session.saved.expenses === expenses;
      if (!active()) throw Error("Session changed");
      if (action.type === "setContributions" && (session.saved.assets !== assets ||
          action.reviewedPlan !== moneyPlan || action.records.length !== assets.length ||
          action.records.some((row, index) => row !== assets[index]))) {
        throw Object.assign(Error("Review changed"), { code: "plan-stale" });
      }
      if (action.type === "pairStatement" && (session.book !== accountBook || session.saved.liabilities !== liabilities)) {
        throw Object.assign(Error("Review changed"), { code: "plan-stale" });
      }
      const patch = await session.cloud.saveMoneyPlan(session.cloud.db, session.ref,
        { moneyPlan, incomes, expenses, assets, accountBook, liabilities }, action, active);
      if (!active()) throw Error("Session changed");
      if (patch.moneyPlan) {
        session.moneyPlan = patch.moneyPlan;
        setMoneyPlan(patch.moneyPlan);
      } else {
        session.saved = { ...session.saved, ...patch };
        if (patch.incomes) setIncomes(patch.incomes);
        if (patch.expenses) setExpenses(patch.expenses);
      }
    } finally {
      session.importing = false;
    }
  }

  async function saveEvent(event, payment) {
    const session = sessionRef.current;
    if (!cloudHydrated || !session?.saved || session.uid !== authUser?.uid || session.importing ||
        session.book !== accountBook) throw Error("Account session unavailable");
    session.importing = true;
    try {
      await session.pending;
      const active = () => sessionRef.current === session && !session.unsaved &&
        session.saved.incomes === incomes && session.saved.expenses === expenses;
      if (!active()) throw Error("Session changed");
      const result = await session.cloud.saveBookEvent(session.cloud.db, session.ref, { accountBook, incomes, expenses }, event, active, payment);
      if (sessionRef.current !== session) return;
      session.book = result.accountBook;
      setAccountBook(result.accountBook);
      if (active()) {
        for (const [key, set] of [["expenses", setExpenses], ["incomes", setIncomes]]) {
          if (!result[key]) continue;
          session.saved = { ...session.saved, [key]: result[key] };
          set(result[key]);
        }
      }
    } finally {
      session.importing = false;
    }
  }

  async function saveImport(batch) {
    const session = sessionRef.current;
    const active = () => sessionRef.current === session;
    if (!cloudHydrated || !session?.saved || session.uid !== authUser?.uid || session.importing) {
      throw Error("Import session unavailable");
    }
    session.importing = true;
    try {
      // An import has a modal review. Let earlier edits settle first and never
      // replace any local change that has not reached the cloud.
      await session.pending;
      if (!active()) throw Error("Session changed");
      if (session.unsaved || session.saved.assets !== assets || session.saved.goals !== goals ||
          session.saved.incomes !== incomes || session.saved.expenses !== expenses) {
        throw Object.assign(Error("Unsaved changes"), { code: "tracker-unsaved" });
      }
      const baseline = { ...session.saved, accountBook: session.book };
      const patch = importPatch(baseline, batch);
      const setters = { assets: setAssets, incomes: setIncomes, expenses: setExpenses, goals: setGoals };
      function accept(data) {
        if (!active() || session.unsaved) return;
        const { accountBook: book, ...tracker } = data;
        if (Object.hasOwn(data, "accountBook")) {
          session.book = book === undefined ? emptyBook : book;
          setAccountBook(session.book);
        }
        session.saved = { ...session.saved, ...tracker };
        for (const [key, rows] of Object.entries(tracker)) setters[key](rows);
      }
      try {
        await session.cloud.writeChanges(session.cloud.db, session.ref, baseline, patch, active, { importing: true });
      } catch (error) {
        if (error.code === "tracker-conflict" && error.refresh) accept(error.refresh);
        throw error;
      }
      if (!active()) throw Error("Session changed");
      accept(patch);
    } finally {
      session.importing = false;
    }
  }

  return {
    allocation,
    accountBook,
    moneyPlan,
    cachedSummary,
    matchPayment,
    savePastSnapshot,
    savePlan,
    saveEvent,
    prepareBackup,
    saveImport,
    conflict,
    resolveConflict,
    retrySave: () => setRetry(value => value + 1),
    authUser,
    authLoading,
    cloudLoading,
    cloudHydrated,
    signInBusy,
    authError,
    handleGoogleSignIn,
    handleSignOut,
  };
}
