import { lazy, Suspense } from "react";
import { QuoteContext } from "./features/wealth/useStockSession";
import { isFirebaseConfigured } from "./firebase";
import { useTrackerRuntime } from "./hooks/useTrackerRuntime";
import EntryGate from "./features/auth/EntryGate";
import { renderAppRoute } from "./routes";

const AppWorkspace = lazy(() => import("./components/layout/AppWorkspace"));

export default function App() {
  const {
    isDemo,
    demoStorageWarning,
    demoOtherTabChanged,
    enterDemo,
    exitDemo,
    resetDemo,
    reloadDemo,
    stockSession,
    isMobile,
    currency,
    cash,
    portfolioFx,
    allocation,
    wealth,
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

  const needsEntry = isDemo
    ? !cloudHydrated
    : authLoading || !isFirebaseConfigured || !authUser || !cloudHydrated || phase === "onboarding";

  if (needsEntry) {
    return (
      <EntryGate
        authLoading={authLoading}
        isFirebaseConfigured={isDemo ? true : isFirebaseConfigured}
        handleSignOut={handleSignOut}
        handleGoogleSignIn={handleGoogleSignIn}
        signInBusy={signInBusy}
        authError={authError}
        authUser={authUser}
        cloudLoading={cloudLoading}
        cloudHydrated={cloudHydrated}
        onStart={() => setPhase("app")}
        onEnterDemo={enterDemo}
        demoBusy={isDemo && cloudLoading}
      />
    );
  }

  const renderedPage = renderAppRoute({
    isDemo,
    authUser,
    activeNav,
    dashboardTab,
    statementAccountId,
    openStatement,
    assets,
    liabilities,
    incomes,
    expenses,
    goals,
    setGoals,
    currency,
    cash,
    portfolioFx,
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
    accountBook,
    savePastSnapshot,
    saveEvent,
    prepareBackup,
    saveImport,
    undoStatement,
    onToast: pushToast,
  });

  return (
    <QuoteContext.Provider value={isDemo ? null : stockSession}>
    <Suspense fallback={<EntryGate authLoading isFirebaseConfigured={isDemo ? true : isFirebaseConfigured} handleSignOut={handleSignOut} handleGoogleSignIn={handleGoogleSignIn} signInBusy={false} authError="" authUser={authUser} cloudLoading={false} cloudHydrated={false} onStart={() => {}} />}>
    <AppWorkspace
      key={authUser.uid}
      isDemo={isDemo}
      demoStorageWarning={demoStorageWarning}
      demoOtherTabChanged={demoOtherTabChanged}
      onResetDemo={resetDemo}
      onExitDemo={exitDemo}
      onReloadDemo={reloadDemo}
      isMobile={isMobile}
      activeSection={activeSection}
      navigateToSection={navigateToSection}
      handleSignOut={handleSignOut}
      headerScrolled={headerScrolled}
      setActiveNav={setActiveNav}
      syncMessage={syncMessage}
      activeSectionItems={activeSectionItems}
      activeNav={activeNav}
      dashboardTab={dashboardTab}
      handleMainScroll={handleMainScroll}
      navSections={navSections}
      renderedPage={renderedPage}
      toast={toast}
      onDismissToast={dismissToast}
      onPauseToast={pauseToast}
      onResumeToast={resumeToast}
      user={authUser}
    />
    </Suspense>
    </QuoteContext.Provider>
  );
}
