import { useCallback, useEffect, useRef, useState } from "react";
import { emptyBook } from "../accounts/book";
import { useAllocation } from "../allocation/useAllocation";
import { emptyPlan } from "../money/plan";
import {
  DEMO_DATA_KEY,
  DEMO_USER,
  applyDemoBookEvent,
  applyDemoImport,
  applyDemoLoanMatch,
  applyDemoMoneyPlan,
  applyDemoPastSnapshot,
  isDemoActive,
  loadDemoProfile,
  prepareDemoBackup,
  saveDemoProfile,
  setDemoActive,
} from "./demoStore";

function hasDemoQueryParam() {
  try {
    if (typeof window === "undefined") return false;
    const params = new URLSearchParams(window.location.search);
    return params.get("demo") === "1";
  } catch {
    return false;
  }
}

function stripDemoQueryParam() {
  try {
    if (typeof window === "undefined" || !window.history?.replaceState) return;
    const url = new URL(window.location.href);
    if (url.searchParams.get("demo") !== "1") return;
    url.searchParams.delete("demo");
    window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
  } catch {
    // Ignore history API failures in restricted environments.
  }
}

export function useDemoTracker({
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
  pushToast,
}) {
  const [active, setActive] = useState(() => {
    if (hasDemoQueryParam()) {
      setDemoActive(true);
      stripDemoQueryParam();
      return true;
    }
    return isDemoActive();
  });
  const [loading, setLoading] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [error, setError] = useState("");
  const [storageWarning, setStorageWarning] = useState("");
  const [accountBook, setAccountBook] = useState(emptyBook);
  const [moneyPlan, setMoneyPlan] = useState(emptyPlan);
  const [allocationTargets, setAllocationTargets] = useState(undefined);
  const [otherTabChanged, setOtherTabChanged] = useState(false);
  const allocation = useAllocation();
  const { initialize: initializeAllocation } = allocation;
  const profileRef = useRef(null);
  const hydratedRef = useRef(false);

  const applyProfileState = useCallback((profile) => {
    profileRef.current = profile;
    const targets = profile.allocationTargets;
    setAllocationTargets(targets);
    initializeAllocation(targets, async (_saved, draft) => {
      const next = { ...profileRef.current, allocationTargets: draft };
      profileRef.current = next;
      setAllocationTargets(draft);
      const res = saveDemoProfile(next);
      if (res.temporary) setStorageWarning("Browser storage unavailable — changes last until this tab closes.");
    });
    setAccountBook(profile.accountBook ?? emptyBook);
    setMoneyPlan(profile.moneyPlan ?? emptyPlan);
    setPhase("app");
    setAssets(profile.assets);
    setLiabilities(profile.liabilities);
    setIncomes(profile.incomes);
    setExpenses(profile.expenses);
    setGoals(profile.goals);
    setSnapshots(profile.snapshots);
    setError("");
    setOtherTabChanged(false);
  }, [initializeAllocation, setPhase, setAssets, setLiabilities, setIncomes, setExpenses, setGoals, setSnapshots]);

  const hydrateFromSeed = useCallback(async ({ forceReset = false } = {}) => {
    setLoading(true);
    setError("");
    try {
      let wasCorrupted = false;
      if (!forceReset) {
        const loaded = loadDemoProfile();
        if (!loaded.storageAvailable) {
          setStorageWarning("Browser storage unavailable — changes last until this tab closes.");
        }
        if (loaded.profile) {
          applyProfileState(loaded.profile);
          hydratedRef.current = true;
          setHydrated(true);
          return loaded.profile;
        }
        wasCorrupted = loaded.corrupted;
      }
      const { buildDemoProfile } = await import("./demoData");
      const fresh = buildDemoProfile();
      const saved = saveDemoProfile(fresh);
      setStorageWarning(
        saved.temporary
          ? "Browser storage unavailable — changes last until this tab closes."
          : wasCorrupted
            ? "Previous saved demo data was unreadable and has been reset to defaults."
            : ""
      );
      applyProfileState(fresh);
      hydratedRef.current = true;
      setHydrated(true);
      return fresh;
    } catch {
      setError("Could not initialize Demo Mode. Please reload and try again.");
      return null;
    } finally {
      setLoading(false);
    }
  }, [applyProfileState]);

  useEffect(() => {
    if (!active) {
      hydratedRef.current = false;
      setHydrated(false);
      profileRef.current = null;
      return;
    }
    if (!hydratedRef.current) {
      hydrateFromSeed();
    }
  }, [active, hydrateFromSeed]);

  // Persist immutable tracker state changes locally while in Demo Mode.
  useEffect(() => {
    if (!active || !hydrated || !profileRef.current) return;
    const next = {
      ...profileRef.current,
      phase,
      assets,
      liabilities,
      incomes,
      expenses,
      goals,
      snapshots,
      accountBook,
      moneyPlan,
      ...(allocationTargets !== undefined ? { allocationTargets } : {}),
    };
    profileRef.current = next;
    const res = saveDemoProfile(next);
    if (res.temporary) {
      setStorageWarning("Browser storage unavailable — changes last until this tab closes.");
    }
  }, [active, hydrated, phase, assets, liabilities, incomes, expenses, goals, snapshots, accountBook, moneyPlan, allocationTargets]);

  // Warn if another tab updates or resets the local demo profile.
  useEffect(() => {
    if (!active || typeof window === "undefined") return undefined;
    const onStorage = event => {
      if (event.key === DEMO_DATA_KEY) setOtherTabChanged(true);
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [active]);

  const enterDemo = useCallback(() => {
    setDemoActive(true);
    resetTrackerState();
    setAccountBook(emptyBook);
    setMoneyPlan(emptyPlan);
    setAllocationTargets(undefined);
    setHydrated(false);
    hydratedRef.current = false;
    setActive(true);
  }, [resetTrackerState]);

  const exitDemo = useCallback(() => {
    setDemoActive(false);
    hydratedRef.current = false;
    profileRef.current = null;
    setActive(false);
    setHydrated(false);
    setError("");
    setStorageWarning("");
    setOtherTabChanged(false);
    initializeAllocation();
    setAccountBook(emptyBook);
    setMoneyPlan(emptyPlan);
    setAllocationTargets(undefined);
    resetTrackerState();
  }, [initializeAllocation, resetTrackerState]);

  const resetDemo = useCallback(async () => {
    const fresh = await hydrateFromSeed({ forceReset: true });
    if (fresh) {
      pushToast?.("Demo data reset to defaults.", "success");
    }
  }, [hydrateFromSeed, pushToast]);

  const persistMerged = useCallback(patch => {
    const next = { ...profileRef.current, ...patch };
    profileRef.current = next;
    if (patch.accountBook) setAccountBook(patch.accountBook);
    if (patch.moneyPlan) setMoneyPlan(patch.moneyPlan);
    if (patch.assets) setAssets(patch.assets);
    if (patch.liabilities) setLiabilities(patch.liabilities);
    if (patch.incomes) setIncomes(patch.incomes);
    if (patch.expenses) setExpenses(patch.expenses);
    if (patch.goals) setGoals(patch.goals);
    if (patch.snapshots) setSnapshots(patch.snapshots);
    if (Object.hasOwn(patch, "allocationTargets")) setAllocationTargets(patch.allocationTargets);
    const res = saveDemoProfile(next);
    if (res.temporary) setStorageWarning("Browser storage unavailable — changes last until this tab closes.");
  }, [setAssets, setLiabilities, setIncomes, setExpenses, setGoals, setSnapshots]);

  const saveEvent = useCallback(async (event, payment) => {
    const patch = applyDemoBookEvent(profileRef.current, event, payment);
    persistMerged(patch);
  }, [persistMerged]);

  const savePlan = useCallback(async (action) => {
    const patch = applyDemoMoneyPlan(profileRef.current, action);
    persistMerged(patch);
  }, [persistMerged]);

  const matchPayment = useCallback(async (reviewed, action) => {
    const liabilitiesNext = applyDemoLoanMatch(profileRef.current, reviewed, action);
    persistMerged({ liabilities: liabilitiesNext });
  }, [persistMerged]);

  const savePastSnapshot = useCallback(async (row, reviewed) => {
    const snapshotsNext = applyDemoPastSnapshot(profileRef.current, row, reviewed);
    persistMerged({ snapshots: snapshotsNext });
  }, [persistMerged]);

  const saveImport = useCallback(async (batch) => {
    const patch = applyDemoImport(profileRef.current, batch);
    persistMerged(patch);
  }, [persistMerged]);

  const prepareBackup = useCallback(async () => {
    return prepareDemoBackup(profileRef.current, restored => {
      applyProfileState(restored);
      saveDemoProfile(restored);
    });
  }, [applyProfileState]);

  return {
    active,
    loading,
    hydrated,
    error,
    storageWarning,
    otherTabChanged,
    user: DEMO_USER,
    allocation,
    accountBook,
    moneyPlan,
    saveEvent,
    savePlan,
    matchPayment,
    savePastSnapshot,
    saveImport,
    prepareBackup,
    enterDemo,
    exitDemo,
    resetDemo,
    reloadDemo: () => hydrateFromSeed({ forceReset: false }),
  };
}
