/**
 * routes.jsx
 * ─────────────────────────────────────────────────────────────────────────────
 * Maps activeNav → rendered page component.
 * All page imports now come from their own dedicated files (no more AppPages.jsx).
 */

import { lazy, Suspense } from "react";
import { EmptyState, FinancePage } from "./design-system/components/Finance";
import { Button } from "./design-system/components/Controls";

function PageUnavailable() {
  return <section className="wt-finance-panel">
    <h1>Page unavailable</h1>
    <p role="alert">Check your connection and reload to try again.</p>
    <Button onClick={() => window.location.reload()}>Reload WealthTracker</Button>
  </section>;
}

function deferredPage(load) {
  return lazy(() => load().catch(() => ({ default: PageUnavailable })));
}

const Dashboard = deferredPage(() => import("./pages/Dashboard/Dashboard"));
const AssetAllocation = deferredPage(() => import("./pages/Allocation/AssetAllocation"));
const AssetsPage = deferredPage(() => import("./pages/Assets/Assets"));
const LiabilitiesPage = deferredPage(() => import("./pages/Liabilities/Liabilities"));
const IncomePage = deferredPage(() => import("./pages/Income/Income"));
const ExpensesPage = deferredPage(() => import("./pages/Expenses/Expenses"));
const NetWorthPage = deferredPage(() => import("./pages/NetWorth/NetWorth"));
const GoalsPage = deferredPage(() => import("./pages/Goals/Goals"));
const InsightsPage = deferredPage(() => import("./pages/Insights/Insights"));
const ImportPage = deferredPage(() => import("./pages/Import/Import"));
const AccountPage = deferredPage(() => import("./features/accounts/AccountPage"));

export function renderAppRoute(props) {
  return <Suspense key={props.activeNav} fallback={<div role="status"><h1>Loading page...</h1></div>}>
    {routeContent(props)}
  </Suspense>;
}

function routeContent(props) {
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
      return <InsightsPage {...{ cash, wealth, goals, snapshots, allocation }} book={accountBook}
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
          onViewCash={page => { cash.setCurrency("INR"); setActiveNav(page); }}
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
