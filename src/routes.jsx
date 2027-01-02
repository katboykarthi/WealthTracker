/**
 * routes.jsx
 * ─────────────────────────────────────────────────────────────────────────────
 * Maps activeNav → rendered page component.
 * All page imports now come from their own dedicated files (no more AppPages.jsx).
 */

import { lazy, Suspense } from "react";
import { EmptyState, FinancePage } from "./design-system/components/Finance";
import { Button } from "./design-system/components/Controls";
import { RouteSkeleton } from "./design-system/components/RouteSkeleton";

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

const routeLoaders = {
  dashboard: () => import("./pages/Dashboard/Dashboard"),
  allocation: () => import("./pages/Allocation/AssetAllocation"),
  assets: () => import("./pages/Assets/Assets"),
  liabilities: () => import("./pages/Liabilities/Liabilities"),
  income: () => import("./pages/Income/Income"),
  expenses: () => import("./pages/Expenses/Expenses"),
  networth: () => import("./pages/NetWorth/NetWorth"),
  goals: () => import("./pages/Goals/Goals"),
  insights: () => import("./pages/Insights/Insights"),
  import: () => import("./pages/Import/Import"),
  accounts: () => import("./features/accounts/AccountPage"),
};

const prefetchedRoutes = new Set();
const FREQUENT_ROUTES = ["dashboard", "assets", "income", "expenses", "insights"];

function canPrefetch() {
  if (typeof navigator === "undefined") return false;
  if (navigator.onLine === false) return false;
  const conn = navigator.connection;
  if (conn?.saveData) return false;
  if (conn?.effectiveType === "slow-2g" || conn?.effectiveType === "2g") return false;
  return true;
}

/**
 * Prefetches a route's lazy JS chunk once on hover/focus/idle.
 * Safe no-op on offline, Save-Data, or 2G connections.
 */
export function prefetchRoute(navId) {
  const loader = routeLoaders[navId];
  if (!loader || prefetchedRoutes.has(navId) || !canPrefetch()) return;
  prefetchedRoutes.add(navId);
  loader().catch(() => {
    prefetchedRoutes.delete(navId);
  });
}

export function prefetchFrequentRoutes() {
  if (!canPrefetch()) return;
  for (const navId of FREQUENT_ROUTES) prefetchRoute(navId);
}

function skeletonVariant(navId) {
  if (navId === "dashboard") return "dashboard";
  if (["networth", "insights", "allocation"].includes(navId)) return "analytics";
  if (["assets", "liabilities", "income", "expenses", "goals", "accounts"].includes(navId)) return "records";
  return "default";
}

const Dashboard = deferredPage(routeLoaders.dashboard);
const AssetAllocation = deferredPage(routeLoaders.allocation);
const AssetsPage = deferredPage(routeLoaders.assets);
const LiabilitiesPage = deferredPage(routeLoaders.liabilities);
const IncomePage = deferredPage(routeLoaders.income);
const ExpensesPage = deferredPage(routeLoaders.expenses);
const NetWorthPage = deferredPage(routeLoaders.networth);
const GoalsPage = deferredPage(routeLoaders.goals);
const InsightsPage = deferredPage(routeLoaders.insights);
const ImportPage = deferredPage(routeLoaders.import);
const AccountPage = deferredPage(routeLoaders.accounts);

export function renderAppRoute(props) {
  return (
    <Suspense key={props.activeNav} fallback={<RouteSkeleton variant={skeletonVariant(props.activeNav)} />}>
      {routeContent(props)}
    </Suspense>
  );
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
      return <InsightsPage isDemo={props.isDemo} {...{ cash, wealth, goals, snapshots, allocation }} book={accountBook}
        shortcut={(activeNav, returnToActivity) => renderAppRoute({ ...props, activeNav,
          statementAccountId: "", cash: { ...cash, returnToActivity } })} />;

    case "import":
      return (
        <ImportPage isDemo={props.isDemo} authUser={props.authUser} liabilities={liabilities} initialAccountId={statementAccountId}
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
