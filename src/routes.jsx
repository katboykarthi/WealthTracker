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

export function renderAppRoute({
  activeNav,
  assets,
  wealth,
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
  importStatement,
  undoStatement,
  importAssetHoldings,
  onToast,
}) {
  switch (activeNav) {
    case "dashboard":
      return (
        <Dashboard
          wealth={wealth}
          incomes={incomes}
          expenses={expenses}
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
          incomes={incomes}
          expenses={expenses}
          currency={currency}
          onAdd={addIncome}
          onUpdate={updateIncome}
          onDelete={deleteIncome}
        />
      );

    case "expenses":
      return (
        <ExpensesPage
          incomes={incomes}
          expenses={expenses}
          currency={currency}
          onAdd={addExpense}
          onUpdate={updateExpense}
          onDelete={deleteExpense}
        />
      );

    case "insights":
      return (
        <InsightsPage
          incomes={incomes}
          expenses={expenses}
          currency={currency}
        />
      );

    case "import":
      return (
        <ImportPage
          assets={assets}
          incomes={incomes}
          expenses={expenses}
          onImportStatement={importStatement}
          onUndoStatement={undoStatement}
          onImportHoldings={importAssetHoldings}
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
