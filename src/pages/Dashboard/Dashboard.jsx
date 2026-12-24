import { useState, useEffect, useRef, useMemo } from "react";
import styled from "@emotion/styled";
import Icon from "../../design-system/Icon";
import { Button, ConnectedGroup, Progress, SelectField } from "../../design-system/components/Controls";
import { FinancialRow } from "../../design-system/components/FinancialRow";
import { BottomSheet } from "../../design-system/components/Modal";
import { TabList } from "../../design-system/components/Tabs";
import TrendChart from "../../design-system/components/TrendChart";
import "./dashboard.css";
import { useReducedMotion } from "../../design-system/motion/useReducedMotion";
import { gsap } from "gsap";
import {
  PieChart, Pie, Cell, Tooltip, ResponsiveContainer,
} from "recharts";
import { ASSET_TYPES } from "../../constants";
import { formatCurrency } from "../../utils/formatCurrency";
import { SnapshotDialog, ValuationNotes } from "../../features/wealth/ValuationNotes";
import { snapshotTrend } from "../../features/wealth/valuation";
import { holdingFilters } from "../../features/wealth/holdingFilters";
import { buildSnapshotChartData, formatBalance } from "../../utils/formatting";
import { EmptyBlock } from "../../components/shared/ui";
import { RecordBrowser, Records, recordSorts } from "../../design-system/components/Records";
import { goalProgress } from "../../features/goals/progress";
import { cashAmount, cashLabel, cashTotals } from "../../features/money/cashFlow";
import { CashCurrency, CashWarning } from "../../features/money/Period";
import { savingsRate } from "../../features/money/records";

const sorts = recordSorts(asset => asset.value);

const PanelCard = ({ children, className }) => (
  <section className={"wt-panel " + className}>{children}</section>
);

const PanelTitle = styled.h2({ margin: "0 0 8px", font: "var(--type-title)", color: "var(--md-sys-color-on-surface)" });
const PanelHint  = styled.div({ font: "var(--type-caption)", color: "var(--md-sys-color-on-surface-variant)", marginBottom: 14 });

const tooltipStyle = {
  contentStyle: { background: "var(--md-sys-color-surface-container-high)", borderColor: "var(--md-sys-color-outline-variant)", borderRadius: 16 },
  itemStyle: { color: "var(--md-sys-color-on-surface)" },
};

const TAB_ITEMS = [
  { id: "overview",  label: "Overview"  },
  { id: "holdings",  label: "Holdings"  },
  { id: "cashflow",  label: "Cash flow"  },
];

export default function Dashboard({
  wealth, cash, goals,
  currency, snapshots, onSnapshot, onAddAsset,
  onToast, onNavigate, activeTab,
}) {
  const dashboardRef = useRef(null);
  const reducedMotion = useReducedMotion();

  const [showSnapshotModal, setShowSnapshotModal] = useState(false);
  const [showAddModal,      setShowAddModal]      = useState(false);
  const [selectedType,      setSelectedType]      = useState("stocks");

  // ── Derived values ─────────────────────────────────────────────────────────
  const { assets, liabilities, totalAssets, totalLiabilities, netWorth } = wealth;
  const debtRatio = totalAssets > 0 && totalLiabilities != null ? totalLiabilities / totalAssets * 100 : null;
  const { incomes, expenses } = cash;
  const totals = useMemo(() => cashTotals(incomes, expenses), [incomes, expenses]);
  const { income, expense, net } = totals;
  const rate = savingsRate(income, expense);
  const today            = new Date().toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

  const allocationData = useMemo(() => {
    if (totalAssets === null) return [];
    const values = new Map();
    for (const asset of assets) {
      const type = ASSET_TYPES.some(t => t.id === asset.typeId) ? asset.typeId : "other";
      values.set(type, (values.get(type) || 0) + asset.amountMinor);
    }
    return ASSET_TYPES.map((type, index) => ({
      name: type.label, value: (values.get(type.id) || 0) / 100, color: "var(--md-sys-color-chart" + index + ")",
    })).filter(slice => slice.value > 0);
  }, [assets, totalAssets]);

  const combinedCashflow = useMemo(() => {
    const rows = [
      ...incomes.map((e, i) => ({ ...e, id: "inc-" + i, type: cashLabel(e, true), amount: cashAmount(e), color: "var(--md-sys-color-income)" })),
      ...expenses.map((e, i) => ({ ...e, id: "exp-" + i, type: cashLabel(e, false), amount: cashAmount(e), color: "var(--md-sys-color-expense)" })),
    ];
    return rows.sort((a, b) => (b.amount ?? -1) - (a.amount ?? -1));
  }, [incomes, expenses]);

  const snapshotChartData = useMemo(() => snapshotTrend(buildSnapshotChartData(snapshots), currency), [snapshots, currency]);
  // ── GSAP entrance animation ────────────────────────────────────────────────
  useEffect(() => {
    if (reducedMotion || !dashboardRef.current) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(".dashboard-anim",
        { autoAlpha: 0, y: 12 },
        { autoAlpha: 1, y: 0, duration: 0.5, stagger: 0.06, ease: "power3.out", clearProps: "opacity,transform" }
      );
    }, dashboardRef);
    return () => ctx.revert();
  }, [reducedMotion]);

  // ── Handlers ───────────────────────────────────────────────────────────────
  const openAssetFromModal = () => {
    setShowAddModal(false);
    onToast?.(`Opening ${ASSET_TYPES.find((t) => t.id === selectedType)?.label || "asset"} flow.`, "info");
    onAddAsset?.(selectedType);
  };

  const cashDetails = <>
    <CashCurrency cash={cash} />
    <PanelHint>All time · {cash.currency} only</PanelHint>
    <CashWarning totals={totals} />
    {combinedCashflow.some(row => row.cashTreatment) &&
      <PanelHint>Transfers are excluded from totals. Refunds reduce expenses.</PanelHint>}
  </>;
  return (
    <div className="wt-dashboard" ref={dashboardRef}>
      <section className="wt-balance dashboard-anim">
        <div>
          <h1>Net worth · {currency}</h1>
          <div className="money">{formatBalance(netWorth, currency)}</div>
          <span>{today}</span>
        </div>
        <div className="wt-actions">
          <Button icon="snapshot" disabled={netWorth === null} onClick={() => setShowSnapshotModal(true)}>Take snapshot</Button>
          <Button icon="add" variant="tonal" onClick={() => setShowAddModal(true)}>Add asset</Button>
        </div>
      </section>
      <ValuationNotes wealth={wealth} />
      <div className="wt-summary dashboard-anim">
        <ConnectedGroup>
          <FinancialRow label="Total assets" icon="wallet" tone="success" value={formatBalance(totalAssets, currency)}
            detail={assets.length + (assets.length === 1 ? " item" : " items") + " tracked"} />
          <FinancialRow label="Total liabilities" icon="card" tone="error" value={formatBalance(totalLiabilities, currency)}
            detail={liabilities.length + (liabilities.length === 1 ? " record" : " records") + " · " +
              (debtRatio === null ? "Debt ratio unavailable" : "Debt ratio " + debtRatio.toFixed(1) + "%")} />
          <FinancialRow label="Savings rate" icon="savings" tone={rate === "—" ? "primary" : net >= income * 0.35 ? "success" : "warning"}
            value={rate} detail={"All time · " + cash.currency + (net === null ? " · Check amounts" : !income ? " · No income" : "")} />
        </ConnectedGroup>
      </div>
      <TabList id="dashboard-view" label="Dashboard views" tabs={TAB_ITEMS} active={activeTab}
        onSelect={tab => onNavigate("dashboard", tab)} />
      <div role="tabpanel" id="dashboard-view" aria-labelledby={"dashboard-view-" + activeTab} tabIndex={0}>
        {/* ── Overview tab ─────────────────────────────────────────────────── */}
        {activeTab === "overview" && (
          <div className="wt-panel-grid dashboard-anim">
            {/* Net worth history */}
            <PanelCard className="dashboard-anim">
              <PanelTitle>Net worth history</PanelTitle>
              <PanelHint>Based on saved {currency} snapshots.</PanelHint>
              {snapshotChartData.length < 2 ? (
                <div className="wt-dashboard-empty">
                  <Icon name="timeline" size={40} />
                  <span>{snapshotChartData.length ? "Save one more snapshot to see your trend." : "Save two snapshots to see how your net worth changes."}</span>
                  <Button variant="tonal" disabled={netWorth === null} onClick={() => setShowSnapshotModal(true)}>Save a snapshot</Button>
                </div>
              ) : (
                <>
                  <TrendChart data={snapshotChartData} currency={currency} height={200}
                    label="Net worth by snapshot. Open snapshot history for all amounts." />
                  <Button variant="tonal" onClick={() => onNavigate?.("networth")}>Snapshot history</Button>
                </>
              )}
            </PanelCard>

            {/* Allocation */}
            <PanelCard className="dashboard-anim">
              <PanelTitle>Allocation</PanelTitle>
              <PanelHint>Holdings by asset class.</PanelHint>
              {allocationData.length === 0 ? (
                <EmptyBlock>{totalAssets == null ? "Check asset values to see allocation." : "Add assets to populate allocation."}</EmptyBlock>
              ) : (
                <>
                  <ResponsiveContainer width="100%" height={180}>
                    <PieChart>
                      <Pie stroke="var(--md-sys-color-surface-container-low)" strokeWidth={3} data={allocationData} dataKey="value" cx="50%" cy="50%" outerRadius={60} innerRadius={36} isAnimationActive={!reducedMotion}>
                        {allocationData.map((slice, i) => <Cell key={`${slice.name}-${i}`} fill={slice.color} />)}
                      </Pie>
                      <Tooltip {...tooltipStyle} formatter={(v) => formatCurrency(v, currency)} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div style={{ display: "grid", gap: 7 }}>
                    {allocationData.map((slice) => (
                      <div key={slice.name} style={{ display: "flex", alignItems: "center", gap: 8, font: "var(--type-caption)" }}>
                        <span style={{ width: 9, height: 9, borderRadius: 99, background: slice.color }} />
                        <span style={{ flex: 1, color: "var(--md-sys-color-on-surface-variant)" }}>{slice.name}</span>
                        <strong>{formatCurrency(slice.value, currency)}</strong>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </PanelCard>

            {/* Cashflow Insights */}
            <PanelCard className="dashboard-anim">
              <PanelTitle>Cash flow</PanelTitle>
              {cashDetails}
              <ConnectedGroup>
                <FinancialRow label="Income" icon="income" tone="success" value={formatBalance(income, cash.currency)} />
                <FinancialRow label="Expenses" icon="expense" tone="error" value={formatBalance(expense, cash.currency)} />
                <FinancialRow label="Net cash flow" icon={net === null ? "money" : net >= 0 ? "up" : "down"}
                  tone={net < 0 ? "warning" : "primary"} value={formatBalance(net, cash.currency, true)} />
              </ConnectedGroup>
              <Button variant="tonal" onClick={() => onNavigate?.("insights")}>View full insights</Button>
            </PanelCard>

            {/* Active Goals */}
            <PanelCard className="dashboard-anim">
              <PanelTitle>Active goals</PanelTitle>
              <PanelHint>Track your financial targets.</PanelHint>
              {goals && goals.length > 0 ? (
                <div style={{ display: "grid", gap: 12, marginTop: 8 }}>
                  {goals.slice(0, 3).map((goal, index) => {
                    const { asset, current, percent: pct } = goalProgress(goal, wealth.holdings, currency);
                    return (
                      <div key={index} style={{ background: "var(--md-sys-color-surface-container)", borderRadius: 16, padding: "12px 14px", border: "1px solid var(--md-sys-color-outline-variant)" }}>
                        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
                          <div style={{ fontSize: 14, fontWeight: 600, color: "var(--md-sys-color-on-surface)" }}><Icon name="target" size={18} /> {goal.name}</div>
                          <div style={{ fontSize: 12, color: "var(--md-sys-color-on-surface-variant)", fontWeight: 700 }}>{pct.toFixed(0)}%</div>
                        </div>
                        <Progress label={goal.name} value={pct} />
                        {goal.trackBy === "asset" && !asset && <span className="wt-caption">Using fallback balance</span>}
                        <div style={{ fontSize: 11, color: "var(--md-sys-color-on-surface-variant)", marginTop: 6, display: "flex", justifyContent: "space-between", fontWeight: 600 }}>
                          <span>{formatCurrency(current, currency)}</span>
                          <span>{formatCurrency(goal.target, currency)}</span>
                        </div>
                      </div>
                    );
                  })}
                  {goals.length > 3 && (
                    <div style={{ textAlign: "center", fontSize: 12, color: "var(--md-sys-color-on-surface-variant)", marginTop: 4 }}>
                      + {goals.length - 3} more goals
                    </div>
                  )}
                </div>
              ) : (
                <div className="wt-dashboard-empty"><Icon name="target" size={40} />Create a goal to see your progress.</div>
              )}
              <Button variant="tonal" onClick={() => onNavigate?.("goals")}>Manage goals</Button>
            </PanelCard>
          </div>
        )}

        {/* ── Holdings tab ─────────────────────────────────────────────────── */}
        {activeTab === "holdings" && (
          <PanelCard className="dashboard-anim">
            <PanelTitle>Holdings</PanelTitle>
            <PanelHint>Search, filter and sort your holdings.</PanelHint>
            <RecordBrowser label="holdings" records={wealth.holdings} sorts={sorts} quickFilters={holdingFilters}
              rowKey={row => wealth.holdings.indexOf(row)}
              filter={{ label: "Asset type", options: ASSET_TYPES, value: row => row.typeId }}
              columns={[
                { label: "Asset", render: row => <>{row.name}<span className="wt-caption">{row.note}</span></> },
                { label: "Category", render: row => ASSET_TYPES.find(type => type.id === row.typeId)?.label || "Other" },
                { label: "Currency", render: row => row.currency || currency },
                { label: "Value", numeric: true, render: row => formatBalance(row.value, row.currency || currency) },
              ]} />
          </PanelCard>
        )}

        {activeTab === "cashflow" && (
          <PanelCard className="dashboard-anim">
            <PanelTitle>Cash flow entries</PanelTitle>
            {cashDetails}
            {combinedCashflow.length === 0
              ? <EmptyBlock>Add income and expense entries to view cash flow.</EmptyBlock>
              : <Records key={cash.currency} label="Cash flow entries" rows={combinedCashflow}
                  columns={[
                    { label: "Name", render: row => row.name || row.type },
                    { label: "Type", render: row => <strong style={{ color: row.cashTreatment ? "inherit" : row.color }}>{row.type}</strong> },
                    { label: "Date", render: row => row.date || row.month || "Undated" },
                    { label: "Amount", numeric: true, render: row => formatBalance(row.amount, cash.currency) },
                  ]} />}
          </PanelCard>
        )}

      </div>
      {showSnapshotModal && <SnapshotDialog wealth={wealth} onSave={onSnapshot}
        onDismiss={() => setShowSnapshotModal(false)} />}
      {showAddModal && (
        <BottomSheet title="Choose asset type" onDismiss={() => setShowAddModal(false)} actions={
          <>
            <Button variant="text" onClick={() => setShowAddModal(false)}>Cancel</Button>
            <Button onClick={openAssetFromModal}>Continue</Button>
          </>
        }>
          <SelectField label="Asset category" value={selectedType} onChange={e => setSelectedType(e.target.value)}>
            {ASSET_TYPES.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}
          </SelectField>
        </BottomSheet>
      )}
    </div>
  );
}
