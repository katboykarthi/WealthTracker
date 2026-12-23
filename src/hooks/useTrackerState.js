import { useCallback, useState } from "react";

export function useTrackerState() {
  const [phase, setPhase] = useState("onboarding"); // onboarding | app
  const [assets, setAssets] = useState([]);
  const [liabilities, setLiabilities] = useState([]);
  const [incomes, setIncomes] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [cashCurrency, setCashCurrency] = useState("INR");
  const [goals, setGoals] = useState([]);
  const [snapshots, setSnapshots] = useState([]);
  const [activeNav, setActiveNav] = useState("dashboard");
  const [sectionSelection, setSectionSelection] = useState({});
  const [assetComposerRequest, setAssetComposerRequest] = useState(null);
  const [headerScrolled, setHeaderScrolled] = useState(false);

  const resetTrackerState = useCallback(() => {
    setPhase("onboarding");
    setAssets([]);
    setLiabilities([]);
    setIncomes([]);
    setExpenses([]);
    setCashCurrency("INR");
    setGoals([]);
    setSnapshots([]);
    setActiveNav("dashboard");
    setSectionSelection({});
    setAssetComposerRequest(null);
  }, []);

  return {
    phase,
    setPhase,
    assets,
    setAssets,
    liabilities,
    setLiabilities,
    incomes,
    setIncomes,
    expenses,
    setExpenses,
    cashCurrency,
    setCashCurrency,
    goals,
    setGoals,
    snapshots,
    setSnapshots,
    activeNav,
    setActiveNav,
    sectionSelection,
    setSectionSelection,
    assetComposerRequest,
    setAssetComposerRequest,
    headerScrolled,
    setHeaderScrolled,
    resetTrackerState,
  };
}
