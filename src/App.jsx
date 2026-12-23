import { isFirebaseConfigured } from "./firebase";
import { useTrackerRuntime } from "./hooks/useTrackerRuntime";
import EntryGate from "./features/auth/EntryGate";
import AppWorkspace from "./components/layout/AppWorkspace";
import { renderAppRoute } from "./routes";

export default function App() {
  const {
    isMobile,
    currency,
    allocation,
    wealth,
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
    importStatement,
    undoStatement,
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
    navSections,
    activeSection,
    activeSectionItems,
    navigateToSection,
    handleMainScroll,
    syncMessage,
  } = useTrackerRuntime();

  if (authLoading || !isFirebaseConfigured || !authUser || !cloudHydrated || phase === "onboarding") {
    return (
      <EntryGate
        authLoading={authLoading}
        isFirebaseConfigured={isFirebaseConfigured}
        handleSignOut={handleSignOut}
        handleGoogleSignIn={handleGoogleSignIn}
        signInBusy={signInBusy}
        authError={authError}
        authUser={authUser}
        cloudLoading={cloudLoading}
        cloudHydrated={cloudHydrated}
        onStart={() => setPhase("app")}
      />
    );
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
    allocation,
    wealth,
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
    importStatement,
    undoStatement,
    importAssetHoldings,
    onToast: pushToast,
  });

  return (
    <AppWorkspace
      isMobile={isMobile}
      activeSection={activeSection}
      navigateToSection={navigateToSection}
      handleSignOut={handleSignOut}
      headerScrolled={headerScrolled}
      setActiveNav={setActiveNav}
      syncMessage={syncMessage}
      activeSectionItems={activeSectionItems}
      activeNav={activeNav}
      handleMainScroll={handleMainScroll}
      navSections={navSections}
      renderedPage={renderedPage}
      toast={toast}
    />
  );
}
