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

export function renderAppRoute({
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
  saveEvent,
  prepareBackup,
  saveImport,
  undoStatement,
  onToast,
}) {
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
          onAdd={addIncome}
          onUpdate={updateIncome}
          onDelete={deleteIncome}
        />
      );

    case "expenses":
      return (
        <ExpensesPage
          cash={cash}
          onAdd={addExpense}
          onUpdate={updateExpense}
          onDelete={deleteExpense}
        />
      );

    case "accounts":
      return <AccountPage openStatement={openStatement} book={accountBook} save={saveEvent} incomes={incomes} expenses={expenses} cash={cash} />;

    case "insights":
      return <InsightsPage {...{ cash, wealth, goals, snapshots }} />;

    case "import":
      return (
        <ImportPage initialAccountId={statementAccountId}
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

    default:
      return (
        <div style={{ padding: "28px 32px", color: "#94a3b8", textAlign: "center", paddingTop: 80 }}>
          <div style={{ fontSize: 48, marginBottom: 12 }}>🚧</div>
          <div style={{ fontSize: 18, fontWeight: 600, color: "rgba(255,255,255,0.65)" }}>
            {activeNav.charAt(0).toUpperCase() + activeNav.slice(1)}
          </div>
          <div style={{ marginTop: 8, fontSize: 14 }}>Coming soon...</div>
        </div>
      );
  }
}
