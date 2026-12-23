import { useEffect, useRef, useState } from "react";
import { onAuthStateChanged, signInWithPopup, signOut, getRedirectResult } from "firebase/auth";
import { doc, runTransaction, serverTimestamp } from "firebase/firestore";
import { auth, db, googleProvider, isFirebaseConfigured } from "../firebase";
import { getFirestoreErrorMessage } from "../services/firestoreErrors";

import { readTracker, writeChanges } from "../services/database/profile";
import { importPatch } from "../features/imports/patch";
import { useAllocation } from "../features/allocation/useAllocation";

export function useTrackerCloudSync({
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
      await signOut(auth);
    } catch (error) {
      setAuthError("Unable to sign out right now. Please retry.");
    }
  };

  useEffect(() => {
    if (!isFirebaseConfigured || !auth || !db) {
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
      resetTrackerState();
      setAuthUser(user);
      setAuthLoading(false);
      setAuthError("");
      if (!user) return;

      try {
        session.ref = doc(db, "wealthtrackerUsers", user.uid);
        const loaded = await runTransaction(db, async transaction => {
          const snapshot = await transaction.get(session.ref);
          if (sessionRef.current !== session) return null;
          if (snapshot.exists()) {
            const data = snapshot.data();
            return { state: readTracker(data), targets: data.allocationTargets };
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
        setPhase(state.phase);
        setAssets(state.assets);
        setLiabilities(state.liabilities);
        setIncomes(state.incomes);
        setExpenses(state.expenses);
        setGoals(state.goals);
        setSnapshots(state.snapshots);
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
  }, [initializeAllocation, resetTrackerState, setPhase, setAssets, setLiabilities, setIncomes, setExpenses, setGoals, setSnapshots]);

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
      const changed = Object.entries(next).filter(([key, value]) => session.saved[key] !== value);
      if (!changed.length) {
        session.unsaved = session.latest !== next;
        return;
      }
      try {
        await writeChanges(db, session.ref, session.saved, Object.fromEntries(changed),
          () => sessionRef.current === session);
        if (sessionRef.current !== session) return;
        setConflict(false);
        session.saved = next;
        session.unsaved = session.latest !== next;
        setAuthError("");
      } catch (error) {
        if (sessionRef.current !== session) return;
        session.unsaved = true;
        const stale = error.code === "tracker-conflict";
        setConflict(stale);
        setAuthError(stale
          ? "Another session changed " + error.field + ". Your local changes are unsaved. Copy them before reloading."
          : getFirestoreErrorMessage(error, "Changes could not be saved. Check your connection and retry."));
      }
    });
  }, [authUser, cloudHydrated, phase, assets, liabilities, incomes, expenses, goals, snapshots, retry]);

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
      if (session.unsaved || session.saved.assets !== assets ||
          session.saved.incomes !== incomes || session.saved.expenses !== expenses) {
        throw Object.assign(Error("Unsaved changes"), { code: "tracker-unsaved" });
      }
      const patch = importPatch(session.saved, batch);
      const setters = { assets: setAssets, incomes: setIncomes, expenses: setExpenses };
      function accept(data) {
        if (!active() || session.unsaved) return;
        session.saved = { ...session.saved, ...data };
        for (const [key, rows] of Object.entries(data)) setters[key](rows);
      }
      try {
        await writeChanges(db, session.ref, session.saved, patch, active, { importing: true });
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
    saveImport,
    conflict,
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
