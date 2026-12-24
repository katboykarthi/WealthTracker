import { useCallback, useMemo } from "react";
import { selectCash } from "../features/money/cashFlow";
import { useIsMobile } from "./useWindowSize";
import { useNavigationModel } from "./useNavigationModel";
import { useTrackerCloudSync } from "./useTrackerCloudSync";
import { useGlobalToast } from "./useGlobalToast";
import { useTrackerActions } from "./useTrackerActions";
import { useTrackerState } from "./useTrackerState";

const TOAST_EVENT_NAME = "wealthtracker:toast";

export function useTrackerRuntime() {
  const isMobile = useIsMobile();
  const currency = "INR";
  const { toast, pushToast } = useGlobalToast(TOAST_EVENT_NAME);

  const {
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
    setActiveNav,
    sectionSelection,
    setSectionSelection,
    assetComposerRequest,
    setAssetComposerRequest,
    headerScrolled,
    setHeaderScrolled,
    resetTrackerState,
  } = useTrackerState();

  const {
    wealth,
    addAsset,
    updateAsset,
    deleteAsset,
    addLiability,
    updateLiability,
    deleteLiability,
    addIncome,
    updateIncome,
    deleteIncome,
    addExpense,
    updateExpense,
    deleteExpense,
    undoStatement,
    takeSnapshot,
    openAssetComposer,
  } = useTrackerActions({
    currency,
    assets,
    liabilities,
    setAssets,
    setLiabilities,
    setIncomes,
    setExpenses,
    setGoals,
    setSnapshots,
    setActiveNav,
    setAssetComposerRequest,
    pushToast,
  });

  const {
    allocation,
    accountBook,
    saveEvent,
    prepareBackup,
    saveImport,
    conflict,
    resolveConflict,
    retrySave,
    authUser,
    authLoading,
    cloudLoading,
    cloudHydrated,
    signInBusy,
    authError,
    handleGoogleSignIn,
    handleSignOut,
  } = useTrackerCloudSync({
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
  });

  const cash = useMemo(() => ({
    ...selectCash(incomes, expenses, cashCurrency, accountBook), setCurrency: setCashCurrency,
  }), [incomes, expenses, cashCurrency, accountBook, setCashCurrency]);

  const {
    navSections,
    activeSection,
    activeSectionItems,
    navigateToSection,
  } = useNavigationModel({
    activeNav,
    setActiveNav,
    sectionSelection,
    setSectionSelection,
  });

  const handleMainScroll = useCallback((event) => {
    const nextScrolled = event.currentTarget.scrollTop > 8;
    setHeaderScrolled((prev) => (prev === nextScrolled ? prev : nextScrolled));
  }, [setHeaderScrolled]);


  const syncMessage = authError
    ? {
        text: authError,
        conflict,
        resolveConflict,
        retrySave,
      }
    : null;

  return {
    isMobile,
    currency,
    cash,
    portfolioFx: { quote: portfolioRate, setQuote: setPortfolioRate },
    allocation,
    toast,
    pushToast,
    phase,
    setPhase,
    assets,
    liabilities,
    incomes,
    expenses,
    goals,
    setGoals,
    snapshots,
    activeNav,
    dashboardTab,
    setActiveNav,
    assetComposerRequest,
    setAssetComposerRequest,
    headerScrolled,
    wealth,
    addAsset,
    updateAsset,
    deleteAsset,
    addLiability,
    updateLiability,
    deleteLiability,
    addIncome,
    updateIncome,
    deleteIncome,
    addExpense,
    updateExpense,
    deleteExpense,
    accountBook,
    saveEvent,
    prepareBackup,
    saveImport,
    undoStatement,
    takeSnapshot,
    openAssetComposer,
    authUser,
    authLoading,
    cloudLoading,
    cloudHydrated,
    signInBusy,
    authError,
    handleGoogleSignIn,
    handleSignOut,
    navSections,
    activeSection,
    activeSectionItems,
    navigateToSection,
    handleMainScroll,
    syncMessage,
  };
}
