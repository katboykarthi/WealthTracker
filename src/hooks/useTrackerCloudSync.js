import { useEffect, useRef, useState } from "react";
import { onAuthStateChanged, signInWithPopup, signOut, getRedirectResult } from "firebase/auth";
import { doc, runTransaction, updateDoc, serverTimestamp } from "firebase/firestore";
import { auth, db, googleProvider, isFirebaseConfigured } from "../firebase";
import { getFirestoreErrorMessage } from "../services/firestoreErrors";

const groups = ["assets", "liabilities", "incomes", "expenses", "goals", "snapshots"];

function readTracker(data) {
  const state = { phase: data.phase === "app" ? "app" : "onboarding" };
  for (const key of groups) {
    // Older documents may predate a collection. Never silently replace malformed data.
    if (data[key] !== undefined && !Array.isArray(data[key])) {
      throw new Error("Unexpected collection format");
    }
    state[key] = data[key] ?? [];
  }
  return state;
}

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
      if (sessionRef.current?.unsaved &&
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
      resetTrackerState();
      setAuthUser(user);
      setAuthLoading(false);
      setAuthError("");
      if (!user) return;

      try {
        session.ref = doc(db, "wealthtrackerUsers", user.uid);
        const state = await runTransaction(db, async transaction => {
          const snapshot = await transaction.get(session.ref);
          if (sessionRef.current !== session) return null;
          if (snapshot.exists()) return readTracker(snapshot.data());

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
          return initial;
        });
        if (sessionRef.current !== session || !state) return;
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
  }, [resetTrackerState, setPhase, setAssets, setLiabilities, setIncomes, setExpenses, setGoals, setSnapshots]);

  useEffect(() => {
    const warnBeforeLeaving = event => {
      if (!sessionRef.current?.unsaved) return;
      event.preventDefault();
      event.returnValue = true;
    };
    window.addEventListener("beforeunload", warnBeforeLeaving);
    return () => window.removeEventListener("beforeunload", warnBeforeLeaving);
  }, []);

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
        await updateDoc(session.ref, { ...Object.fromEntries(changed), updatedAt: serverTimestamp() });
        if (sessionRef.current !== session) return;
        session.saved = next;
        session.unsaved = session.latest !== next;
        setAuthError("");
      } catch (error) {
        if (sessionRef.current !== session) return;
        session.unsaved = true;
        setAuthError(getFirestoreErrorMessage(error, "Changes could not be saved. Check your connection and retry."));
      }
    });
  }, [authUser, cloudHydrated, phase, assets, liabilities, incomes, expenses, goals, snapshots, retry]);

  return {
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
