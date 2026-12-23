import { useCallback } from "react";
import { useIsMobile } from "./useWindowSize";
import { useAppShellTheme, auroraStyles } from "./useAppShellTheme";
import { useNavigationModel } from "./useNavigationModel";
import { useTrackerCloudSync } from "./useTrackerCloudSync";
import { useGlobalToast } from "./useGlobalToast";
import { useTrackerActions } from "./useTrackerActions";
import { useTrackerState } from "./useTrackerState";
import { useWindowClickClose } from "./useWindowClickClose";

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
    goals,
    setGoals,
    snapshots,
    setSnapshots,
    activeNav,
    setActiveNav,
    sidebarCollapsed,
    setSidebarCollapsed,
    sidebarSearch,
    setSidebarSearch,
    sectionSelection,
    setSectionSelection,
    mobileProfileMenuOpen,
    setMobileProfileMenuOpen,
    assetComposerRequest,
    setAssetComposerRequest,
    headerScrolled,
    setHeaderScrolled,
    resetTrackerState,
  } = useTrackerState();

  const {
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
    importIncomeEntries,
    importExpenseEntries,
    importAssetHoldings,
    takeSnapshot,
    openAssetComposer,
  } = useTrackerActions({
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

  const userName = authUser?.displayName?.trim() || authUser?.email?.split("@")[0] || "User";
  const userAvatar = authUser?.photoURL || "";

  const {
    navSections,
    activeSection,
    activeSectionItems,
    visibleSections,
    mobileNavItems,
    activeMobileSection,
    navigateToSection,
  } = useNavigationModel({
    activeNav,
    setActiveNav,
    sidebarSearch,
    sectionSelection,
    setSectionSelection,
  });

  const handleMainScroll = useCallback((event) => {
    const nextScrolled = event.currentTarget.scrollTop > 8;
    setHeaderScrolled((prev) => (prev === nextScrolled ? prev : nextScrolled));
  }, [setHeaderScrolled]);

  useAppShellTheme(phase);
  useWindowClickClose(mobileProfileMenuOpen, () => setMobileProfileMenuOpen(false));

  const syncMessage = authError
    ? {
        text: authError,
        retrySave,
        color: "var(--md-sys-color-on-error-container)",
        background: "var(--md-sys-color-error-container)",
        border: "var(--md-sys-color-error)",
      }
    : null;

  return {
    isMobile,
    currency,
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
    setActiveNav,
    sidebarCollapsed,
    setSidebarCollapsed,
    sidebarSearch,
    setSidebarSearch,
    mobileProfileMenuOpen,
    setMobileProfileMenuOpen,
    assetComposerRequest,
    setAssetComposerRequest,
    headerScrolled,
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
    importIncomeEntries,
    importExpenseEntries,
    importAssetHoldings,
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
    userName,
    userAvatar,
    navSections,
    activeSection,
    activeSectionItems,
    visibleSections,
    mobileNavItems,
    activeMobileSection,
    navigateToSection,
    handleMainScroll,
    syncMessage,
    auroraStyles,
  };
}
