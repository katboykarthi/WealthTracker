import { lazy, Suspense, useRef, useState, useMemo } from "react";
import styled from "@emotion/styled";
import Icon from "../../design-system/Icon";
import { Button, ChoiceGroup, ConnectedGroup, Progress, SelectField } from "../../design-system/components/Controls";
import { AnimatedValue } from "../../design-system/components/AnimatedValue";
import { FinancialRow } from "../../design-system/components/FinancialRow";
import { BottomSheet } from "../../design-system/components/Modal";
import { TabList } from "../../design-system/components/Tabs";
import { SkeletonFrame } from "../../design-system/components/SkeletonFrame";
import "./dashboard.css";
import { useReducedMotion } from "../../design-system/motion/useReducedMotion";
import { DURATION, EASE, useGsapMotion } from "../../design-system/motion/gsapMotion";
import { useCardSpotlight } from "../../design-system/motion/useCardSpotlight";
import { useTheme } from "../../design-system/theme/ThemeProvider";
import { useOffline } from "../../hooks/useOffline";
import { DASHBOARD_TABS } from "../../constants/navigation";
import { ASSET_TYPES } from "../../constants";
import { formatCurrency } from "../../utils/formatCurrency";
import { SnapshotDialog, ValuationNotes } from "../../features/wealth/ValuationNotes";
import { snapshotTrend } from "../../features/wealth/valuation";
import { holdingFilters } from "../../features/wealth/holdingFilters";
import { buildSnapshotChartData, formatBalance, localeForCurrency } from "../../utils/formatting";
import { EmptyState, FinancePage } from "../../design-system/components/Finance";
import { RecordBrowser, Records, recordSorts } from "../../design-system/components/Records";
import { goalProgress } from "../../features/goals/progress";
import { cashAmount, cashLabel, cashTotals } from "../../features/money/cashFlow";
import { CashCurrency, CashWarning } from "../../features/money/Period";
import { savingsRate } from "../../features/money/records";

const sorts = recordSorts(asset => asset.value);
const TIMEFRAMES = [
  { id: "1D", label: "1D", days: 1 },
  { id: "1M", label: "1M", days: 31 },
  { id: "6M", label: "6M", days: 185 },
  { id: "1Y", label: "1Y", days: 366 },
  { id: "ALL", label: "ALL", days: null },
];
const RING_RADIUS = 48;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

const PanelCard = ({ children, className = "", style }) => (
  <section className={"wt-panel " + className} style={style}>{children}</section>
);

const PanelTitle = styled.h2({ marginBlock: "0 6px", marginInline: 0, font: "var(--type-title)", color: "var(--md-sys-color-on-surface)" });
const PanelHint = styled.div({ font: "var(--type-caption)", color: "var(--md-sys-color-on-surface-variant)", marginBlockEnd: 14 });

function deferredChart(load) {
  return lazy(() => load().catch(() => ({
    default: () => <PanelHint role="status">Chart unavailable. Reload to try again.</PanelHint>,
  })));
}

const TrendChart = deferredChart(() => import("../../design-system/components/TrendChart"));
const AllocationChart = deferredChart(() => import("./AllocationChart"));

function filterByTimeframe(series, timeframeId) {
  const tf = TIMEFRAMES.find(item => item.id === timeframeId);
  if (!tf || tf.days === null || series.length <= 2) return series;
  const latest = series[series.length - 1];
  const latestMs = Date.parse(latest?.timestamp || latest?.date || "");
  if (!Number.isFinite(latestMs)) return series;
  const cutoff = latestMs - tf.days * 86400000;
  const filtered = series.filter(row => {
    const ms = Date.parse(row?.timestamp || row?.date || "");
    return Number.isFinite(ms) && ms >= cutoff;
  });
  return filtered.length >= 2 ? filtered : series.slice(-2);
}

function buildMonthlyBars(incomes, expenses) {
  const map = new Map();
  const add = (rows, key) => {
    for (const row of rows) {
      if (row?.cashTreatment) continue;
      const month = String(row?.month || row?.date || "").slice(0, 7);
      if (!/^\d{4}-\d{2}$/.test(month)) continue;
      const amt = cashAmount(row);
      if (!Number.isFinite(amt) || amt <= 0) continue;
      const bucket = map.get(month) || { month, income: 0, expense: 0 };
      bucket[key] += amt;
      map.set(month, bucket);
    }
  };
  add(incomes, "income");
  add(expenses, "expense");
  const keys = [...map.keys()].sort();
  if (!keys.length) return [];
  // Fill zero-activity months chronologically between first and latest (capped to last 6 months).
  const [ey, em] = keys[keys.length - 1].split("-").map(Number);
  const [sy, sm] = keys[0].split("-").map(Number);
  const totalSpan = Math.max(0, (ey - sy) * 12 + (em - sm));
  const startOffset = Math.min(totalSpan, 5);
  const result = [];
  for (let back = startOffset; back >= 0; back--) {
    const d = new Date(ey, em - 1 - back, 1);
    const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    result.push(map.get(ym) || { month: ym, income: 0, expense: 0 });
  }
  return result;
}

function formatMonthLabel(ym) {
  const [y, m] = ym.split("-");
  const date = new Date(Number(y), Number(m) - 1, 1);
  return Number.isNaN(date.getTime()) ? ym : date.toLocaleDateString("en-IN", { month: "short" });
}

export default function Dashboard({
  wealth, cash, goals,
  currency, snapshots, onSnapshot, onAddAsset,
  onToast, onNavigate, activeTab,
}) {
  const reducedMotion = useReducedMotion();
  const offline = useOffline();
  const privacyBlur = Boolean(useTheme()?.privacyBlur);
  const spotlight = useCardSpotlight();
  const ringRef = useRef(null);
  const prevRingOffsetRef = useRef(RING_CIRCUMFERENCE);

  const [showSnapshotModal, setShowSnapshotModal] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [selectedType, setSelectedType] = useState("stocks");
  const [timeframe, setTimeframe] = useState("ALL");

  // ── Derived real values (zero mock data) ───────────────────────────────────
  const { assets, totalAssets, totalLiabilities, netWorth, cost, gain } = wealth;
  const debtRatio = totalAssets > 0 && totalLiabilities != null ? (totalLiabilities / totalAssets) * 100 : null;
  const { incomes, expenses } = cash;
  const totals = useMemo(() => cashTotals(incomes, expenses), [incomes, expenses]);
  const { income, expense, net } = totals;
  const rate = savingsRate(income, expense);
  const rawSavingsPct = income > 0 && net != null ? (net / income) * 100 : null;
  const today = new Date().toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" });

  const allocationData = useMemo(() => {
    if (totalAssets === null) return [];
    const values = new Map();
    for (const asset of assets) {
      const type = ASSET_TYPES.some(t => t.id === asset.typeId) ? asset.typeId : "other";
      values.set(type, (values.get(type) || 0) + asset.amountMinor);
    }
    return ASSET_TYPES.map((type, index) => ({
      name: type.label,
      value: (values.get(type.id) || 0) / 100,
      color: "var(--md-sys-color-chart" + index + ")",
      pct: totalAssets > 0 ? ((values.get(type.id) || 0) / 100 / totalAssets) * 100 : 0,
    })).filter(slice => slice.value > 0).sort((a, b) => b.value - a.value);
  }, [assets, totalAssets]);

  const combinedCashflow = useMemo(() => {
    const rows = [
      ...incomes.map((e, i) => ({
        ...e,
        id: e.id != null ? `inc-${String(e.id)}-${i}` : `inc-${i}`,
        type: cashLabel(e, true),
        amount: cashAmount(e),
        color: "var(--md-sys-color-income)",
      })),
      ...expenses.map((e, i) => ({
        ...e,
        id: e.id != null ? `exp-${String(e.id)}-${i}` : `exp-${i}`,
        type: cashLabel(e, false),
        amount: cashAmount(e),
        color: "var(--md-sys-color-expense)",
      })),
    ];
    return rows.sort((a, b) => (b.amount ?? -1) - (a.amount ?? -1));
  }, [incomes, expenses]);

  const monthlyBars = useMemo(() => buildMonthlyBars(incomes, expenses), [incomes, expenses]);
  const cashFlowTrend = useMemo(
    () => monthlyBars.map(bucket => ({
      monthKey: bucket.month,
      month: formatMonthLabel(bucket.month),
      tooltipLabel: bucket.month,
      income: bucket.income,
      expense: bucket.expense,
      net: bucket.income - bucket.expense,
    })),
    [monthlyBars]
  );
  const maxBarValue = useMemo(
    () => monthlyBars.reduce((max, row) => Math.max(max, row.income, row.expense), 0),
    [monthlyBars]
  );

  const allSnapshots = useMemo(() => snapshotTrend(buildSnapshotChartData(snapshots), currency), [snapshots, currency]);
  const snapshotChartData = useMemo(() => filterByTimeframe(allSnapshots, timeframe), [allSnapshots, timeframe]);

  const periodDelta = useMemo(() => {
    if (snapshotChartData.length < 2) return null;
    const first = Number(snapshotChartData[0]?.value);
    const last = Number(snapshotChartData[snapshotChartData.length - 1]?.value);
    if (!Number.isFinite(first) || !Number.isFinite(last)) return null;
    const diff = last - first;
    const pct = first > 0 ? (diff / first) * 100 : null;
    return { diff, pct };
  }, [snapshotChartData]);

  // Hero ring displays the real (unclamped) savings rate matching the summary KPI card;
  // only the graphical arc progress is clamped to 0..100.
  const firstGoalPct = useMemo(() => {
    if (!goals?.length) return null;
    const { percent } = goalProgress(goals[0], wealth.holdings, currency);
    return Number.isFinite(percent) ? percent : null;
  }, [goals, wealth.holdings, currency]);
  const ringRawPct = rawSavingsPct !== null ? rawSavingsPct : firstGoalPct;
  const ringVisualPct = ringRawPct !== null ? Math.max(0, Math.min(100, ringRawPct)) : 0;
  const ringLabel = rawSavingsPct !== null ? "Savings" : firstGoalPct !== null ? "Top Goal" : "No Target Yet";
  const ringDisplayText = rawSavingsPct !== null ? rate : firstGoalPct !== null ? `${Math.round(firstGoalPct)}%` : "—";
  const ringStroke = rawSavingsPct !== null && rawSavingsPct < 0
    ? "var(--md-sys-color-error)"
    : rawSavingsPct === 0
      ? "rgba(255,255,255,0.45)"
      : "var(--wt-hero-ring, var(--md-sys-color-primary))";
  const ringOffset = RING_CIRCUMFERENCE * (1 - ringVisualPct / 100);

  const isOverview = activeTab === "overview";
  useGsapMotion(gsap => {
    if (!ringRef.current) return;
    const fromOffset = prevRingOffsetRef.current;
    prevRingOffsetRef.current = ringOffset;
    gsap.fromTo(
      ringRef.current,
      { strokeDashoffset: fromOffset },
      { strokeDashoffset: ringOffset, duration: DURATION.ring, ease: EASE.countUp }
    );
  }, [isOverview, ringOffset], ringRef);

  const topHoldings = useMemo(
    () => [...wealth.holdings]
      .filter(row => row.value != null)
      .sort((a, b) => (b.value ?? 0) - (a.value ?? 0))
      .slice(0, 4),
    [wealth.holdings]
  );

  const openAssetFromModal = () => {
    setShowAddModal(false);
    onToast?.(`Opening ${ASSET_TYPES.find(t => t.id === selectedType)?.label || "asset"} flow.`, "info");
    onAddAsset?.(selectedType);
  };

  const cashNotes = <>
    <PanelHint>All time · {cash.currency} only</PanelHint>
    <CashWarning totals={totals} />
    {combinedCashflow.some(row => row.cashTreatment) &&
      <PanelHint>Transfers are excluded from totals. Refunds reduce expenses.</PanelHint>}
  </>;
  const cashDetails = <>
    <CashCurrency cash={cash} />
    {cashNotes}
  </>;

  const totalAssetsFormatted = totalAssets != null ? formatCurrency(totalAssets, currency) : "—";

  return (
    <FinancePage
      className="wt-dashboard"
      title={`Dashboard · ${currency}`}
      tabs={
        <TabList id="dashboard-view" panelId="dashboard-panel" label="Dashboard views" tabs={DASHBOARD_TABS} active={activeTab}
          onSelect={tab => onNavigate("dashboard", tab)} />
      }
      action={
        activeTab === "cashflow"
          ? <Button key="insights" variant="tonal" icon="timeline" onClick={() => onNavigate?.("insights")}>Insights</Button>
          : <Button key="add-asset" icon="add" onClick={() => setShowAddModal(true)}>Add asset</Button>
      }
    >
      <div className="wt-dashboard-meta">
        <p className="wt-caption">{activeTab === "cashflow"
          ? `${today} · All-time cash flow (${cash.currency})`
          : offline
            ? `${today} · Offline snapshot`
            : `${today} · Saved valuations (review quote dates)`}</p>
        {activeTab === "overview" && (
          <div className="wt-tf-choice">
            <ChoiceGroup
              label="Snapshot timeframe"
              options={TIMEFRAMES.map(({ id, label }) => ({ id, label }))}
              value={timeframe}
              onChange={setTimeframe}
            />
          </div>
        )}
      </div>

      {activeTab !== "cashflow" && <ValuationNotes wealth={wealth} />}

      <div role="tabpanel" id="dashboard-panel"
        aria-labelledby={DASHBOARD_TABS.some(tab => tab.id === activeTab) ? "dashboard-view-" + activeTab : undefined} tabIndex={0}>

        {/* ── Overview tab (V63 Asymmetric Bento) ──────────────────────────── */}
        {activeTab === "overview" && (
          <div key="overview" className="wt-v63-panel">
            <div className="wt-v63-hero-grid">
              <section className="wt-balance wt-v63-stagger" style={{ "--i": 0 }}>
                <div className="wt-hero-main">
                  <h2 className="wt-hero-badge" style={{ margin: 0 }}>
                    <span className="wt-hero-dot" aria-hidden="true" />
                    Net worth · {currency}
                  </h2>
                  <div className="wt-hero-value money"><AnimatedValue locale={localeForCurrency(currency)} value={formatBalance(netWorth, currency)} /></div>
                  <p className="wt-hero-delta">
                    {periodDelta ? (
                      <span className="money">
                        {formatBalance(periodDelta.diff, currency, true)}
                        {periodDelta.pct !== null ? ` (${periodDelta.pct >= 0 ? "+" : ""}${periodDelta.pct.toFixed(2)}%)` : ""}
                        {` · ${timeframe} change`}
                      </span>
                    ) : (
                      "Save two snapshots to track period change."
                    )}
                  </p>
                  <div className="wt-actions">
                    <Button variant="tonal" icon="snapshot" disabled={netWorth === null} onClick={() => setShowSnapshotModal(true)}>Take snapshot</Button>
                    <Button variant="tonal" onClick={() => onNavigate?.("dashboard", "cashflow")}>View cash flow</Button>
                  </div>
                </div>

                <div className="wt-hero-ring-wrap" role="img"
                  aria-label={privacyBlur ? "Savings indicator hidden while privacy blur is active" : ringRawPct !== null ? `${ringLabel} ${ringDisplayText}` : ringLabel}>
                  <svg viewBox="0 0 120 120">
                    <circle cx="60" cy="60" r={RING_RADIUS} fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth="10" />
                    <circle
                      ref={ringRef}
                      className="wt-hero-ring-progress"
                      cx="60" cy="60" r={RING_RADIUS} fill="none"
                      stroke={ringStroke} strokeWidth="10" strokeLinecap="round"
                      strokeDasharray={RING_CIRCUMFERENCE}
                      strokeDashoffset={ringOffset}
                    />
                  </svg>
                  <div className="wt-hero-ring-label">
                    <strong className="tabular-nums">{ringDisplayText}</strong>
                    <span>{ringLabel}</span>
                  </div>
                </div>
              </section>

              <PanelCard className="wt-v63-stagger" style={{ "--i": 1 }}>
                <PanelTitle>Active goals</PanelTitle>
                <PanelHint>Track your financial targets.</PanelHint>
                {goals && goals.length > 0 ? (
                  <div className="wt-goal-preview-list">
                    {goals.slice(0, 3).map((goal, index) => {
                      const { asset, current, percent: pct } = goalProgress(goal, wealth.holdings, currency);
                      const pctLabel = Number.isFinite(pct) ? pct.toFixed(1) + "%" : "—";
                      return (
                        <div key={goal.id ?? index} className="wt-goal-preview-card">
                          <div className="wt-goal-preview-head">
                            <span className="wt-goal-preview-name"><Icon name="target" size={18} /> {goal.name}</span>
                            <span className="wt-goal-preview-pct">{pctLabel}</span>
                          </div>
                          <Progress label={goal.name} value={pct} milestones />
                          {goal.trackBy === "asset" && !asset && <span className="wt-caption">Using fallback balance</span>}
                          <div className="wt-goal-preview-foot">
                            <span className="money">{formatCurrency(current, currency)}</span>
                            <span className="money">{formatCurrency(goal.target, currency)}</span>
                          </div>
                        </div>
                      );
                    })}
                    {goals.length > 3 && <div className="wt-goal-preview-more">+ {goals.length - 3} more goals</div>}
                  </div>
                ) : (
                  <div className="wt-dashboard-empty wt-dashboard-empty-compact">
                    <Icon name="target" size={28} />
                    <span>No active goals yet.</span>
                  </div>
                )}
                <Button variant="tonal" onClick={() => onNavigate?.("goals")}>Manage goals</Button>
              </PanelCard>
            </div>

            {/* ── 4-Column KPI Row ─────────────────────────────────────────── */}
            <div className="wt-kpi-grid">
              <div className="wt-kpi-card wt-card-spotlight wt-v63-stagger" style={{ "--i": 2 }} {...spotlight}>
                <div className="wt-kpi-head">
                  <span>Total assets</span>
                  <span className="wt-kpi-icon" aria-hidden="true"><Icon name="wallet" size={18} /></span>
                </div>
                <p className="wt-kpi-value money"><AnimatedValue locale={localeForCurrency(currency)} value={formatBalance(totalAssets, currency)} /></p>
                <span className="wt-kpi-detail">{assets.length} {assets.length === 1 ? "holding" : "holdings"} tracked</span>
              </div>

              <div className="wt-kpi-card wt-card-spotlight wt-v63-stagger" style={{ "--i": 3 }} {...spotlight}>
                <div className="wt-kpi-head">
                  <span>Total invested</span>
                  <span className="wt-kpi-icon" data-tone="secondary" aria-hidden="true"><Icon name="up" size={18} /></span>
                </div>
                <p className="wt-kpi-value money"><AnimatedValue locale={localeForCurrency(currency)} value={formatBalance(cost, currency)} /></p>
                <span className="wt-kpi-detail">
                  {gain != null ? <span className="money">{formatBalance(gain, currency, true)} gain</span> : "Cost basis unavailable"}
                </span>
              </div>

              <div className="wt-kpi-card wt-card-spotlight wt-v63-stagger" style={{ "--i": 4 }} {...spotlight}>
                <div className="wt-kpi-head">
                  <span>All-time cash flow</span>
                  <span className="wt-kpi-icon" aria-hidden="true"><Icon name="savings" size={18} /></span>
                </div>
                <p className="wt-kpi-value money"><AnimatedValue locale={localeForCurrency(cash.currency)} value={formatBalance(net, cash.currency, true)} /></p>
                <span className="wt-kpi-detail">{income > 0 ? <><span className="money">{rate}</span>{` savings rate · ${cash.currency}`}</> : `No income · ${cash.currency}`}</span>
              </div>

              <div className="wt-kpi-card wt-card-spotlight wt-v63-stagger" style={{ "--i": 5 }} {...spotlight}>
                <div className="wt-kpi-head">
                  <span>Total liabilities</span>
                  <span className="wt-kpi-icon" data-tone="error" aria-hidden="true"><Icon name="card" size={18} /></span>
                </div>
                <p className="wt-kpi-value money"><AnimatedValue locale={localeForCurrency(currency)} value={formatBalance(totalLiabilities, currency)} /></p>
                <span className="wt-kpi-detail">
                  {debtRatio === null ? "Debt ratio unavailable" : <>Debt ratio <span className="money">{debtRatio.toFixed(1)}%</span></>}
                </span>
              </div>
            </div>

            {/* ── Main Split Row: Trend + Allocation Donut ─────────────────── */}
            <div className="wt-panel-grid">
              <div className="wt-bento-col">
                <PanelCard className="wt-v63-stagger" style={{ "--i": 6 }}>
                  <PanelTitle>Net worth history</PanelTitle>
                  <PanelHint>Based on saved {currency} snapshots ({timeframe}).</PanelHint>
                  {snapshotChartData.length < 2 ? (
                    <div className="wt-dashboard-empty">
                      <Icon name="timeline" size={40} />
                      <span>{snapshotChartData.length ? "Save one more snapshot to see your trend." : "Save two snapshots to see how your net worth changes."}</span>
                      <Button variant="tonal" disabled={netWorth === null} onClick={() => setShowSnapshotModal(true)}>Save a snapshot</Button>
                    </div>
                  ) : (
                    <>
                      <Suspense fallback={<SkeletonFrame height={200} label="Loading history chart…" />}>
                        <TrendChart data={snapshotChartData} currency={currency} height={200}
                          label="Net worth by snapshot. Expand the table below or open snapshot history for all amounts." />
                      </Suspense>
                      <details className="wt-chart-table-toggle">
                        <summary>View snapshot values ({snapshotChartData.length})</summary>
                        <div className="wt-chart-table-wrap">
                          <table className="wt-record-table" aria-label="Snapshot values">
                            <thead>
                              <tr>
                                <th scope="col">Date</th>
                                <th scope="col" data-number="true">Net worth ({currency})</th>
                              </tr>
                            </thead>
                            <tbody>
                              {[...snapshotChartData].reverse().map((row, idx) => (
                                <tr key={row.chartKey || `${row.date}-${idx}`}>
                                  <th scope="row">{row.tooltipLabel || row.chartTick || row.date}</th>
                                  <td data-number="true" className="money">{privacyBlur ? "Hidden" : formatBalance(row.value, currency)}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </details>
                      <Button variant="tonal" onClick={() => onNavigate?.("networth")}>Snapshot history</Button>
                    </>
                  )}
                </PanelCard>

                <PanelCard className="wt-v63-stagger" style={{ "--i": 7 }}>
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
              </div>

              <div className="wt-bento-col">
                <PanelCard className="wt-v63-stagger" style={{ "--i": 7 }}>
                  <PanelTitle>Allocation</PanelTitle>
                  <PanelHint>Holdings by asset class.</PanelHint>
                  {allocationData.length === 0 ? (
                    <EmptyState compact>{totalAssets == null ? "Check asset values to see allocation." : "Add assets to populate allocation."}</EmptyState>
                  ) : (
                    <>
                      <Suspense fallback={<SkeletonFrame height={190} label="Loading allocation chart…" />}>
                        <AllocationChart data={allocationData} currency={currency} animate={!reducedMotion}
                          centerLabel="Total" centerValue={totalAssetsFormatted} />
                      </Suspense>
                      <ul className="wt-alloc-legend" aria-label="Allocation breakdown">
                        {allocationData.map(slice => (
                          <li key={slice.name} className="wt-alloc-legend-row">
                            <span className="wt-alloc-dot" style={{ background: slice.color }} aria-hidden="true" />
                            <span className="wt-alloc-name">{slice.name}</span>
                            <span className="wt-alloc-legend-pct tabular-nums">{slice.pct.toFixed(1)}%</span>
                            <strong className="money">{formatCurrency(slice.value, currency)}</strong>
                          </li>
                        ))}
                      </ul>
                    </>
                  )}
                </PanelCard>
              </div>
            </div>
          </div>
        )}

        {/* ── Holdings / Portfolio tab (Coordinated Layout) ────────────────── */}
        {activeTab === "holdings" && (
          <div key="holdings" className="wt-v63-panel">
            <PanelCard className="wt-v63-stagger" style={{ "--i": 0 }}>
              <PanelTitle>Portfolio allocation</PanelTitle>
              <PanelHint>Share of {currency} portfolio across asset classes.</PanelHint>
              {allocationData.length === 0 ? (
                <EmptyState compact>Add assets to see portfolio breakdown.</EmptyState>
              ) : (
                <div className={allocationData.length === 1 ? "wt-alloc-single" : "wt-alloc-split"}>
                  <div className="wt-breakdown-list">
                    {allocationData.map((slice, i) => (
                      <div key={slice.name}>
                        <div className="wt-breakdown-head">
                          <span>{slice.name}</span>
                          <strong className="money">{slice.pct.toFixed(1)}% · {formatCurrency(slice.value, currency)}</strong>
                        </div>
                        <div className="wt-bar-track">
                          <div
                            className="wt-bar-fill"
                            style={{
                              inlineSize: `${Math.max(2, Math.min(100, slice.pct))}%`,
                              background: slice.color,
                              animationDelay: `${i * 50}ms`,
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                  {allocationData.length > 1 && (
                    <Suspense fallback={<SkeletonFrame height={190} label="Loading portfolio chart…" />}>
                      <AllocationChart data={allocationData} currency={currency} animate={!reducedMotion}
                        centerLabel="Total" centerValue={totalAssetsFormatted} />
                    </Suspense>
                  )}
                </div>
              )}
            </PanelCard>

            {topHoldings.length > 0 && (
              <div className="wt-holding-cards">
                {topHoldings.map((row, idx) => {
                  const rowCurrency = row.currency || currency;
                  const pct = row.cost > 0 && row.gain != null ? (row.gain / row.cost) * 100 : null;
                  const qty = row.shares ?? row.units ?? null;
                  return (
                    <article key={row.id ?? idx} className="wt-holding-card wt-card-spotlight wt-v63-stagger" style={{ "--i": idx + 2 }} {...spotlight}>
                      <div className="wt-holding-card-head">
                        <strong>{row.name}</strong>
                        {pct !== null && (
                          <span className="wt-pnl-pill" data-negative={pct < 0}>
                            {pct >= 0 ? "+" : ""}{pct.toFixed(1)}%
                          </span>
                        )}
                      </div>
                      <span className="wt-caption">{ASSET_TYPES.find(t => t.id === row.typeId)?.label || "Other"}</span>
                      <div className="wt-holding-card-foot">
                        <strong className="money">{formatBalance(row.value, rowCurrency)}</strong>
                        <span data-money={qty != null ? "" : undefined}>{qty != null ? `Qty ${qty}` : rowCurrency}</span>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            <PanelCard className="wt-v63-stagger" style={{ "--i": 3 }}>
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
          </div>
        )}

        {/* ── Cash flow / Analytics tab (All-time cash flow) ───────────────── */}
        {activeTab === "cashflow" && (
          <div key="cashflow" className="wt-v63-panel">
            <div className="wt-cashflow-toolbar">
              <CashCurrency cash={cash} />
              <span className="wt-caption">All-time totals in {cash.currency} · Snapshot timeframe only applies to Overview.</span>
            </div>
            <div className="wt-kpi-grid">
              <div className="wt-kpi-card wt-card-spotlight wt-v63-stagger" style={{ "--i": 0 }} {...spotlight}>
                <div className="wt-kpi-head">
                  <span>Income</span>
                  <span className="wt-kpi-icon" aria-hidden="true"><Icon name="income" size={18} /></span>
                </div>
                <p className="wt-kpi-value money"><AnimatedValue locale={localeForCurrency(cash.currency)} value={formatBalance(income, cash.currency)} /></p>
                <span className="wt-kpi-detail">All time · {cash.currency}</span>
              </div>
              <div className="wt-kpi-card wt-card-spotlight wt-v63-stagger" style={{ "--i": 1 }} {...spotlight}>
                <div className="wt-kpi-head">
                  <span>Expenses</span>
                  <span className="wt-kpi-icon" data-tone="error" aria-hidden="true"><Icon name="expense" size={18} /></span>
                </div>
                <p className="wt-kpi-value money"><AnimatedValue locale={localeForCurrency(cash.currency)} value={formatBalance(expense, cash.currency)} /></p>
                <span className="wt-kpi-detail">After marked refunds</span>
              </div>
              <div className="wt-kpi-card wt-card-spotlight wt-v63-stagger" style={{ "--i": 2 }} {...spotlight}>
                <div className="wt-kpi-head">
                  <span>Net cash flow</span>
                  <span className="wt-kpi-icon" data-tone="secondary" aria-hidden="true"><Icon name="up" size={18} /></span>
                </div>
                <p className="wt-kpi-value money"><AnimatedValue locale={localeForCurrency(cash.currency)} value={formatBalance(net, cash.currency, true)} /></p>
                <span className="wt-kpi-detail">Transfers excluded</span>
              </div>
              <div className="wt-kpi-card wt-card-spotlight wt-v63-stagger" style={{ "--i": 3 }} {...spotlight}>
                <div className="wt-kpi-head">
                  <span>Savings rate</span>
                  <span className="wt-kpi-icon" aria-hidden="true"><Icon name="savings" size={18} /></span>
                </div>
                <p className="wt-kpi-value tabular-nums"><AnimatedValue locale={localeForCurrency(cash.currency)} value={rate} /></p>
                <span className="wt-kpi-detail">{income > 0 ? "Net / income" : "No income yet"}</span>
              </div>
            </div>

            <PanelCard className="wt-v63-stagger" style={{ "--i": 4 }}>
              <PanelTitle>Monthly cash flow</PanelTitle>
              <PanelHint>Income, expenses and net across recent months ({cash.currency}).</PanelHint>
              {monthlyBars.length === 0 || maxBarValue <= 0 ? (
                <EmptyState compact>Add dated income and expense entries to see monthly bars.</EmptyState>
              ) : (
                <figure className="wt-chart-figure">
                  <Suspense fallback={<SkeletonFrame height={240} label="Loading monthly cash flow chart…" />}>
                    <TrendChart
                      data={cashFlowTrend}
                      currency={cash.currency}
                      cashFlow
                      height={240}
                      label="Monthly income, expenses and net cash flow. Expand the table below for exact totals."
                    />
                  </Suspense>
                  <details className="wt-chart-table-toggle">
                    <summary>View monthly totals ({cashFlowTrend.length})</summary>
                    <div className="wt-chart-table-wrap">
                      <table className="wt-record-table" aria-label="Monthly cash flow totals">
                        <thead>
                          <tr>
                            <th scope="col">Month</th>
                            <th scope="col" data-number="true">Income</th>
                            <th scope="col" data-number="true">Expenses</th>
                            <th scope="col" data-number="true">Net</th>
                          </tr>
                        </thead>
                        <tbody>
                          {[...cashFlowTrend].reverse().map(bucket => (
                            <tr key={bucket.monthKey}>
                              <th scope="row">{bucket.tooltipLabel}</th>
                              <td data-number="true" className="money">{privacyBlur ? "Hidden" : formatBalance(bucket.income, cash.currency)}</td>
                              <td data-number="true" className="money">{privacyBlur ? "Hidden" : formatBalance(bucket.expense, cash.currency)}</td>
                              <td data-number="true" className="money">{privacyBlur ? "Hidden" : formatBalance(bucket.net, cash.currency, true)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </details>
                </figure>
              )}
            </PanelCard>

            <PanelCard className="wt-v63-stagger" style={{ "--i": 5 }}>
              <PanelTitle>Cash flow entries</PanelTitle>
              {cashNotes}
              {combinedCashflow.length === 0
                ? <EmptyState compact>Add income and expense entries to view cash flow.</EmptyState>
                : <Records key={cash.currency} label="Cash flow entries" rows={combinedCashflow}
                  columns={[
                    { label: "Name", render: row => row.name || row.type },
                    { label: "Type", render: row => <strong style={{ color: row.cashTreatment ? "inherit" : row.color }}>{row.type}</strong> },
                    { label: "Date", render: row => row.date || row.month || "Undated" },
                    { label: "Amount", numeric: true, render: row => formatBalance(row.amount, cash.currency) },
                  ]} />}
            </PanelCard>
          </div>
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
    </FinancePage>
  );
}
