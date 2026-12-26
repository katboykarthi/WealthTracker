import { useCallback, useState } from "react";

export function useTrackerState() {
  const [phase, setPhase] = useState("onboarding"); // onboarding | app
  const [assets, setAssets] = useState([]);
  const [liabilities, setLiabilities] = useState([]);
  const [incomes, setIncomes] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [cashCurrency, setCashCurrency] = useState("INR");
  const [portfolioRate, setPortfolioRate] = useState(null);
  const [goals, setGoals] = useState([]);
  const [snapshots, setSnapshots] = useState([]);
  const [{ activeNav, dashboardTab, statementAccountId }, setRoute] = useState({ activeNav: "dashboard", dashboardTab: "overview" });
  const setActiveNav = useCallback((activeNav, dashboardTab = "overview") => {
    setRoute(previous => previous.activeNav === activeNav && previous.dashboardTab === dashboardTab
      ? previous : { activeNav, dashboardTab });
  }, []);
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
    setPortfolioRate(null);
    setGoals([]);
    setSnapshots([]);
    setActiveNav("dashboard");
    setHeaderScrolled(false);
    setSectionSelection({});
    setAssetComposerRequest(null);
  }, [setActiveNav]);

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
    portfolioRate,
    setPortfolioRate,
    goals,
    setGoals,
    snapshots,
    setSnapshots,
    activeNav,
    dashboardTab,
    statementAccountId,
    openStatement: id => setRoute({ activeNav: "import", dashboardTab: "overview", statementAccountId: id }),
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
