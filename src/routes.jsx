/**
 * routes.jsx
 * ─────────────────────────────────────────────────────────────────────────────
 * Maps activeNav → rendered page component.
 * All page imports now come from their own dedicated files (no more AppPages.jsx).
 */

import AssetAllocation from "./pages/Allocation/AssetAllocation";
import Dashboard       from "./pages/Dashboard/Dashboard";
import AssetsPage      from "./pages/Assets/Assets";
import LiabilitiesPage from "./pages/Liabilities/Liabilities";
import IncomePage      from "./pages/Income/Income";
import ExpensesPage    from "./pages/Expenses/Expenses";
import NetWorthPage    from "./pages/NetWorth/NetWorth";
import GoalsPage       from "./pages/Goals/Goals";
import InsightsPage    from "./pages/Insights/Insights";
import ImportPage      from "./pages/Import/Import";
import AccountPage from "./features/accounts/AccountPage";
import { EmptyState, FinancePage } from "./design-system/components/Finance";

export function renderAppRoute(props) {
  const {
    activeNav,
    dashboardTab,
    statementAccountId,
    openStatement,
    assets,
    wealth,
    cash,
    portfolioFx,
    liabilities,
    incomes,
    expenses,
    goals,
    setGoals,
    currency,
    allocation,
    snapshots,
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
  } = props;
  switch (activeNav) {
    case "dashboard":
      return (
        <Dashboard
          activeTab={dashboardTab}
          wealth={wealth}
          cash={cash}
          goals={goals}
          currency={currency}
          snapshots={snapshots}
          onSnapshot={() => takeSnapshot(false)}
          onAddAsset={openAssetComposer}
          onToast={pushToast}
          onNavigate={setActiveNav}
        />
      );

    case "assets":
      return (
        <AssetsPage
          cash={cash} saveEvent={saveEvent} addIncome={addIncome}
          incomes={incomes}
          book={accountBook}
          saveTrades={saveImport}
          holdings={wealth.holdings}
          goals={goals}
          currency={currency}
          onAdd={addAsset}
          onUpdate={updateAsset}
          onDelete={deleteAsset}
          openAssetComposerRequest={assetComposerRequest}
          onConsumeAssetComposerRequest={() => setAssetComposerRequest(null)}
        />
      );

    case "liabilities":
      return (
        <LiabilitiesPage
          matching={cash.matchPayment && { expenses, accountBook, save: cash.matchPayment }}
          liabilities={liabilities}
          day={wealth.day}
          currency={currency}
          onAdd={addLiability}
          onUpdate={updateLiability}
          onDelete={deleteLiability}
        />
      );

    case "networth":
      return (
        <NetWorthPage
          wealth={wealth}
          loans={liabilities}
          portfolioFx={portfolioFx}
          currency={currency}
          snapshots={snapshots}
          savePastSnapshot={savePastSnapshot}
          onSnapshot={() => takeSnapshot(true)}
        />
      );

    case "goals":
      return (
        <GoalsPage
          assets={wealth.holdings}
          goals={goals}
          setGoals={setGoals}
          currency={currency}
        />
      );

    case "allocation":
      return (
        <AssetAllocation
          saveRegions={saveImport} moneyPlan={cash.moneyPlan} savePlan={cash.savePlan}
          assets={wealth.holdings}
          currency={currency}
          allocation={allocation}
        />
      );

    case "income":
      return (
        <IncomePage
          holdings={wealth.holdings}
          cash={cash}
          book={accountBook} saveEvent={saveEvent}
          onAdd={addIncome}
          onUpdate={updateIncome}
          onDelete={deleteIncome}
        />
      );

    case "expenses":
      return (
        <ExpensesPage
          cash={cash}
          book={accountBook} saveEvent={saveEvent}
          onAdd={addExpense}
          onUpdate={updateExpense}
          onDelete={deleteExpense}
        />
      );

    case "accounts":
      return <AccountPage holdings={wealth.holdings} openStatement={openStatement} book={accountBook} save={saveEvent} incomes={incomes} expenses={expenses} cash={cash} />;

    case "insights":
      return <InsightsPage {...{ cash, wealth, goals, snapshots }} book={accountBook}
        shortcut={(activeNav, returnToActivity) => renderAppRoute({ ...props, activeNav,
          statementAccountId: "", cash: { ...cash, returnToActivity } })} />;

    case "import":
      return (
        <ImportPage liabilities={liabilities} initialAccountId={statementAccountId}
          book={accountBook}
          assets={assets}
          goals={goals}
          incomes={incomes}
          expenses={expenses}
          prepareBackup={prepareBackup}
          onImport={saveImport}
          onUndoStatement={undoStatement}
        />
      );

    default: {
      const label = activeNav ? activeNav.charAt(0).toUpperCase() + activeNav.slice(1) : "Page";
      return (
        <FinancePage title={label}>
          <EmptyState icon="tools" title="Coming soon">This view is not available yet.</EmptyState>
        </FinancePage>
      );
    }
  }
}
