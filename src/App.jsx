import { isFirebaseConfigured } from "./firebase";
import { useTrackerRuntime } from "./hooks/useTrackerRuntime";
import { renderEntryGate } from "./components/app/renderEntryGate";
import AppWorkspace from "./components/layout/AppWorkspace";
import { renderAppRoute } from "./routes";
import { useM3Theme } from "./hooks/useM3Theme";

export default function App() {
  const { theme, setTheme } = useM3Theme();
  const {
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
  } = useTrackerRuntime();

  const entryScreen = renderEntryGate({
    authLoading,
    isFirebaseConfigured,
    handleSignOut,
    handleGoogleSignIn,
    signInBusy,
    authError,
    authUser,
    cloudLoading,
    cloudHydrated,
    phase,
    isMobile,
    syncMessage,
    onStart: () => setPhase("app"),
  });

  if (entryScreen) {
    return entryScreen;
  }

  const renderedPage = renderAppRoute({
    activeNav,
    assets,
    liabilities,
    incomes,
    expenses,
    goals,
    setGoals,
    currency,
    snapshots,
    isMobile,
    takeSnapshot,
    openAssetComposer,
    pushToast,
    setActiveNav,
    addAsset,
    updateAsset,
    deleteAsset,
    assetComposerRequest,
    setAssetComposerRequest,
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
    onToast: pushToast,
  });

  return (
    <>
    <AppWorkspace
      isMobile={isMobile}
      auroraStyles={auroraStyles}
      sidebarCollapsed={sidebarCollapsed}
      setSidebarCollapsed={setSidebarCollapsed}
      userAvatar={userAvatar}
      userName={userName}
      visibleSections={visibleSections}
      activeSection={activeSection}
      navigateToSection={navigateToSection}
      handleSignOut={handleSignOut}
      headerScrolled={headerScrolled}
      sidebarSearch={sidebarSearch}
      setSidebarSearch={setSidebarSearch}
      setActiveNav={setActiveNav}
      mobileProfileMenuOpen={mobileProfileMenuOpen}
      setMobileProfileMenuOpen={setMobileProfileMenuOpen}
      syncMessage={syncMessage}
      activeSectionItems={activeSectionItems}
      activeNav={activeNav}
      handleMainScroll={handleMainScroll}
      mobileNavItems={mobileNavItems}
      activeMobileSection={activeMobileSection}
      navSections={navSections}

      renderedPage={renderedPage}
      toast={toast}
      theme={theme}
      setTheme={setTheme}
    />
    </>
  );
}
