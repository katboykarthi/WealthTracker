import { useStockSession } from "../features/wealth/useStockSession";
import { useCallback, useMemo } from "react";
import { selectCash } from "../features/money/cashFlow";
import { useDemoTracker } from "../features/demo/useDemoTracker";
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
  const { toast, pushToast, dismissToast, pauseToast, resumeToast } = useGlobalToast(TOAST_EVENT_NAME);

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
    statementAccountId,
    openStatement,
    setActiveNav,
    sectionSelection,
    setSectionSelection,
    assetComposerRequest,
    setAssetComposerRequest,
    headerScrolled,
    setHeaderScrolled,
    resetTrackerState,
  } = useTrackerState();

  const demo = useDemoTracker({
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
  });

  const cloud = useTrackerCloudSync({
    paused: demo.active,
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

  const isDemo = demo.active;
  const allocation = isDemo ? demo.allocation : cloud.allocation;
  const moneyPlan = isDemo ? demo.moneyPlan : cloud.moneyPlan;
  const matchPayment = isDemo ? demo.matchPayment : cloud.matchPayment;
  const savePlan = isDemo ? demo.savePlan : cloud.savePlan;
  const accountBook = isDemo ? demo.accountBook : cloud.accountBook;
  const savePastSnapshot = isDemo ? demo.savePastSnapshot : cloud.savePastSnapshot;
  const saveEvent = isDemo ? demo.saveEvent : cloud.saveEvent;
  const prepareBackup = isDemo ? demo.prepareBackup : cloud.prepareBackup;
  const saveImport = isDemo ? demo.saveImport : cloud.saveImport;
  const authUser = isDemo ? demo.user : cloud.authUser;
  const authLoading = isDemo ? false : cloud.authLoading;
  const cloudLoading = isDemo ? demo.loading : cloud.cloudLoading;
  const cloudHydrated = isDemo ? demo.hydrated : cloud.cloudHydrated;
  const authError = isDemo ? demo.error : cloud.authError;
  const handleSignOut = isDemo ? demo.exitDemo : cloud.handleSignOut;

  // Never run automatic Twelve Data quote polling in Demo Mode.
  const stockSession = useStockSession(!isDemo && cloudHydrated && phase === "app" ? authUser?.uid : null, assets, currency);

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
    prices: stockSession.prices,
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

  const resetDemo = useCallback(async () => {
    await demo.resetDemo();
    setActiveNav("dashboard");
  }, [demo, setActiveNav]);

  const syncMessage = !isDemo && authError
    ? {
        text: authError,
        conflict: cloud.conflict,
        resolveConflict: cloud.resolveConflict,
        retrySave: cloud.retrySave,
      }
    : null;

  return {
    isDemo,
    demoStorageWarning: demo.storageWarning,
    demoOtherTabChanged: demo.otherTabChanged,
    enterDemo: demo.enterDemo,
    exitDemo: demo.exitDemo,
    resetDemo,
    reloadDemo: demo.reloadDemo,
    stockSession,
    isMobile,
    currency,
    cash: { ...cash, moneyPlan, savePlan, matchPayment, liabilities, allIncomes: incomes, allExpenses: expenses },
    portfolioFx: { quote: portfolioRate, setQuote: setPortfolioRate },
    allocation,
    toast,
    pushToast,
    dismissToast,
    pauseToast,
    resumeToast,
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
    statementAccountId,
    openStatement,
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
    savePastSnapshot,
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
    signInBusy: cloud.signInBusy,
    authError,
    handleGoogleSignIn: cloud.handleGoogleSignIn,
    handleSignOut,
    navSections,
    activeSection,
    activeSectionItems,
    navigateToSection,
    handleMainScroll,
    syncMessage,
  };
}
