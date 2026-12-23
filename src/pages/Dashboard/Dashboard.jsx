import { useState, useEffect, useRef, useMemo } from "react";
import styled from "@emotion/styled";
import Icon from "../../design-system/Icon";
import { Button, ConnectedGroup, Progress } from "../../design-system/components/Controls";
import { FinancialRow } from "../../design-system/components/FinancialRow";
import { Modal, BottomSheet } from "../../design-system/components/Modal";
import { TabList } from "../../design-system/components/Tabs";
import "./dashboard.css";
import { useReducedMotion } from "../../design-system/motion/useReducedMotion";
import { gsap } from "gsap";
import {
  LineChart, Line, PieChart, Pie, Cell,
  XAxis, YAxis, Tooltip, ResponsiveContainer,
} from "recharts";
import { CURRENCIES, ASSET_TYPES } from "../../constants";
import { formatCurrency } from "../../utils/formatCurrency";
import { buildSnapshotChartData } from "../../utils/formatting";
import {
  TYPE_SCALE,
  Select, EmptyBlock,
  TableWrap, DataTable, TableHead, TableCell, TableResultsText,
  MobileDataList, MobileRecordCard,
  DataTablePagination, Toolbar, Field,
  getPaginatedRows, getTotalPages,
} from "../../components/shared/ui";

const PanelCard = ({ children, className }) => (
  <section className={"wt-panel " + className}>{children}</section>
);

const PanelTitle = styled.h2({ margin: "0 0 8px", fontSize: TYPE_SCALE.h2, lineHeight: 1.2, color: "var(--md-sys-color-on-surface)" });
const PanelHint  = styled.div({ fontSize: TYPE_SCALE.meta, color: "var(--md-sys-color-on-surface-variant)", marginBottom: 14 });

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
  assets, liabilities, incomes, expenses, goals,
  currency, snapshots, onSnapshot, onAddAsset,
  isMobile, onToast, onNavigate,
}) {
  const dashboardRef = useRef(null);
  const reducedMotion = useReducedMotion();

  const [activeTab,         setActiveTab]         = useState("overview");
  const [assetSearch,       setAssetSearch]       = useState("");
  const [assetFilter,       setAssetFilter]       = useState("all");
  const [assetSort,         setAssetSort]         = useState("value_desc");
  const [showSnapshotModal, setShowSnapshotModal] = useState(false);
  const [showAddModal,      setShowAddModal]      = useState(false);
  const [selectedType,      setSelectedType]      = useState("stocks");
  const [holdingsPage,      setHoldingsPage]      = useState(1);
  const [cashflowPage,      setCashflowPage]      = useState(1);

  // ── Derived values ─────────────────────────────────────────────────────────
  const totalAssets      = assets.reduce((s, a) => s + a.value, 0);
  const totalLiabilities = liabilities.reduce((s, l) => s + l.value, 0);
  const netWorth         = totalAssets - totalLiabilities;
  const debtRatio        = totalAssets > 0 ? (totalLiabilities / totalAssets) * 100 : 0;
  const totalIncome      = incomes.reduce((s, i) => s + i.amount, 0);
  const totalExpenses    = expenses.reduce((s, e) => s + e.amount, 0);
  const savingsRate      = totalIncome > 0 ? ((totalIncome - totalExpenses) / totalIncome) * 100 : 0;
  const c                = CURRENCIES.find((item) => item.code === currency) || CURRENCIES[0];
  const today            = new Date().toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

  const allocationData = useMemo(() => {
    const values = new Map();
    for (const asset of assets) {
      const type = ASSET_TYPES.some(t => t.id === asset.typeId) ? asset.typeId : "other";
      values.set(type, (values.get(type) || 0) + asset.value);
    }
    return ASSET_TYPES.map((type, index) => ({
      name: type.label, value: values.get(type.id) || 0, color: "var(--md-sys-color-chart" + index + ")",
    })).filter(slice => slice.value > 0);
  }, [assets]);

  const tableAssets = useMemo(() => {
    const q = assetSearch.trim().toLowerCase();
    let rows = assets.filter((a) => {
      if (assetFilter !== "all" && a.typeId !== assetFilter) return false;
      return !q || String(a.name || "").toLowerCase().includes(q);
    });
    return [...rows].sort((a, b) => {
      if (assetSort === "value_asc")  return a.value - b.value;
      if (assetSort === "value_desc") return b.value - a.value;
      if (assetSort === "name_desc")  return String(b.name || "").localeCompare(String(a.name || ""));
      return String(a.name || "").localeCompare(String(b.name || ""));
    });
  }, [assets, assetSearch, assetFilter, assetSort]);

  const combinedCashflow = useMemo(() => {
    const rows = [
      ...incomes.map((e) => ({ id: `inc-${e.id}`, date: e.date || "-", type: "Income",  name: e.name || "Income",  amount: e.amount || 0, currency: e.currency || currency, color: "var(--md-sys-color-income)" })),
      ...expenses.map((e) => ({ id: `exp-${e.id}`, date: e.date || "-", type: "Expense", name: e.name || "Expense", amount: e.amount || 0, currency: e.currency || currency, color: "var(--md-sys-color-expense)" })),
    ];
    return rows.sort((a, b) => b.amount - a.amount);
  }, [incomes, expenses, currency]);

  const snapshotChartData = useMemo(() => buildSnapshotChartData(snapshots), [snapshots]);
  const pagedTableAssets  = useMemo(() => getPaginatedRows(tableAssets,     holdingsPage), [tableAssets,     holdingsPage]);
  const pagedCashflowRows = useMemo(() => getPaginatedRows(combinedCashflow, cashflowPage), [combinedCashflow, cashflowPage]);

  // ── Page-guard effects ─────────────────────────────────────────────────────
  useEffect(() => { setHoldingsPage(1); }, [assetSearch, assetFilter, assetSort]);
  useEffect(() => {
    const total = getTotalPages(tableAssets.length);
    if (holdingsPage > total) setHoldingsPage(total);
  }, [tableAssets.length, holdingsPage]);
  useEffect(() => {
    const total = getTotalPages(combinedCashflow.length);
    if (cashflowPage > total) setCashflowPage(total);
  }, [combinedCashflow.length, cashflowPage]);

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
  const handleSnapshot = () => {
    onToast?.("Snapshot captured and timeline updated.", "success");
    setShowSnapshotModal(false);
    onSnapshot();
  };
  const openAssetFromModal = () => {
    setShowAddModal(false);
    onToast?.(`Opening ${ASSET_TYPES.find((t) => t.id === selectedType)?.label || "asset"} flow.`, "info");
    onAddAsset?.(selectedType);
  };

  const positive = totalIncome >= totalExpenses;
  return (
    <div className="wt-dashboard" ref={dashboardRef}>
      <section className="wt-balance dashboard-anim">
        <div>
          <h1>Net worth · {currency}</h1>
          <div className="money">{c.symbol}{netWorth.toLocaleString("en-IN")}</div>
          <span>{today}</span>
        </div>
        <div className="wt-actions">
          <Button icon="snapshot" onClick={() => setShowSnapshotModal(true)}>Take snapshot</Button>
          <Button icon="add" variant="tonal" onClick={() => setShowAddModal(true)}>Add asset</Button>
        </div>
      </section>
      <div className="wt-summary dashboard-anim">
        <ConnectedGroup>
          <FinancialRow label="Total assets" icon="wallet" tone="success" value={formatCurrency(totalAssets, currency)}
            detail={assets.length + (assets.length === 1 ? " item" : " items") + " tracked"} />
          <FinancialRow label="Total liabilities" icon="card" tone="error" value={formatCurrency(totalLiabilities, currency)}
            detail={liabilities.length + (liabilities.length === 1 ? " active entry" : " active entries")} />
          <FinancialRow label="Savings rate" icon="savings" tone={savingsRate >= 35 ? "success" : "warning"}
            value={savingsRate.toFixed(1) + "%"} detail={"Debt ratio " + debtRatio.toFixed(1) + "%"} />
        </ConnectedGroup>
      </div>
      <TabList id="dashboard-view" label="Dashboard views" tabs={TAB_ITEMS} active={activeTab} onSelect={setActiveTab} />
      <div role="tabpanel" id="dashboard-view" aria-labelledby={"dashboard-view-" + activeTab} tabIndex={0}>
        {/* ── Overview tab ─────────────────────────────────────────────────── */}
        {activeTab === "overview" && (
          <div className="wt-panel-grid dashboard-anim">
            {/* Net worth history */}
            <PanelCard className="dashboard-anim">
              <PanelTitle>Net worth history</PanelTitle>
              <PanelHint>Based on saved snapshots.</PanelHint>
              {snapshots.length < 2 ? (
                <div className="wt-dashboard-empty">
                  <Icon name="timeline" size={40} />
                  <span>{snapshots.length ? "Save one more snapshot to see your trend." : "Save two snapshots to see how your net worth changes."}</span>
                  <Button variant="tonal" onClick={() => setShowSnapshotModal(true)}>Save a snapshot</Button>
                </div>
              ) : (
                <ResponsiveContainer width="100%" height={200}>
                  <LineChart data={snapshotChartData}>
                    <XAxis dataKey="chartKey" stroke="var(--md-sys-color-on-surface-variant)" tick={{ fontSize: TYPE_SCALE.micro }} tickFormatter={(v) => snapshotChartData.find((s) => s.chartKey === v)?.chartTick ?? v} />
                    <YAxis stroke="var(--md-sys-color-on-surface-variant)" tick={{ fontSize: TYPE_SCALE.micro }} tickFormatter={(v) => formatCurrency(v, currency)} />
                    <Tooltip {...tooltipStyle} labelFormatter={(_, p) => p?.[0]?.payload?.tooltipLabel ?? ""} formatter={(v) => formatCurrency(v, currency)} />
                    <Line type="monotone" dataKey="value" stroke="var(--md-sys-color-primary)" strokeWidth={2.8} dot={{ r: 3, fill: "var(--md-sys-color-primary)" }} isAnimationActive={!reducedMotion} />
                  </LineChart>
                </ResponsiveContainer>
              )}
            </PanelCard>

            {/* Allocation */}
            <PanelCard className="dashboard-anim">
              <PanelTitle>Allocation</PanelTitle>
              <PanelHint>Holdings by asset class.</PanelHint>
              {allocationData.length === 0 ? (
                <EmptyBlock>Add assets to populate allocation.</EmptyBlock>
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
                      <div key={slice.name} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: TYPE_SCALE.meta }}>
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
              <PanelHint>All recorded income and expenses.</PanelHint>
              <ConnectedGroup>
                <FinancialRow label="Income" icon="income" tone="success" value={formatCurrency(totalIncome, currency)} />
                <FinancialRow label="Expenses" icon="expense" tone="error" value={formatCurrency(totalExpenses, currency)} />
                <FinancialRow label="Net cash flow" icon={positive ? "up" : "down"} tone={positive ? "primary" : "warning"}
                  value={formatCurrency(totalIncome - totalExpenses, currency)} />
              </ConnectedGroup>
              <Button variant="tonal" onClick={() => onNavigate?.("insights")}>View full insights</Button>
            </PanelCard>

            {/* Active Goals */}
            <PanelCard className="dashboard-anim">
              <PanelTitle>Active goals</PanelTitle>
              <PanelHint>Track your financial targets.</PanelHint>
              {goals && goals.length > 0 ? (
                <div style={{ display: "grid", gap: 12, marginTop: 8 }}>
                  {goals.slice(0, 3).map((goal) => {
                    let current = goal.manualCurrent ?? goal.current ?? 0;
                    if (goal.trackBy === "asset" && goal.linkedAssetId) {
                      const asset = assets.find((a) => a.id === goal.linkedAssetId);
                      if (asset) current = asset.value;
                    }
                    const pct = goal.target > 0 ? Math.max(0, Math.min((current / goal.target) * 100, 100)) : 0;
                    return (
                      <div key={goal.id} style={{ background: "var(--md-sys-color-surface-container)", borderRadius: 16, padding: "12px 14px", border: "1px solid var(--md-sys-color-outline-variant)" }}>
                        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
                          <div style={{ fontSize: 14, fontWeight: 600, color: "var(--md-sys-color-on-surface)" }}>{goal.icon} {goal.name}</div>
                          <div style={{ fontSize: 12, color: "var(--md-sys-color-on-surface-variant)", fontWeight: 700 }}>{pct.toFixed(0)}%</div>
                        </div>
                        <Progress label={goal.name} value={pct} />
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
            <Toolbar $isMobile={isMobile}>
              <Field aria-label="Search holdings" value={assetSearch} onChange={(e) => setAssetSearch(e.target.value)} placeholder="Search by asset name" />
              <Select aria-label="Asset type" value={assetFilter} onChange={(e) => setAssetFilter(e.target.value)}>
                <option value="all">All Types</option>
                {ASSET_TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
              </Select>
              <Select aria-label="Sort holdings" value={assetSort} onChange={(e) => setAssetSort(e.target.value)}>
                <option value="value_desc">Sort: Value High-Low</option>
                <option value="value_asc">Sort: Value Low-High</option>
                <option value="name_asc">Sort: Name A-Z</option>
                <option value="name_desc">Sort: Name Z-A</option>
              </Select>
            </Toolbar>
            <TableResultsText>Showing {pagedTableAssets.length} of {tableAssets.length} holdings</TableResultsText>
            {tableAssets.length === 0 ? (
              <EmptyBlock>No holdings match your current filters.</EmptyBlock>
            ) : (
              <>
                {isMobile ? (
                  <MobileDataList>
                    {pagedTableAssets.map((asset) => {
                      const type = ASSET_TYPES.find((t) => t.id === asset.typeId);
                      return (
                        <MobileRecordCard
                          key={asset.id}
                          title={asset.name}
                          subtitle={type?.label || "Other"}
                          badge={asset.currency || currency}
                          fields={[
                            { label: "Category", value: type?.label || "Other" },
                            { label: "Value",    value: formatCurrency(asset.value, asset.currency || currency) },
                          ]}
                        />
                      );
                    })}
                  </MobileDataList>
                ) : (
                  <TableWrap>
                    <DataTable>
                      <thead>
                        <tr>
                          <TableHead style={{ width: "34%" }}>Asset</TableHead>
                          <TableHead style={{ width: "26%" }}>Category</TableHead>
                          <TableHead style={{ width: "20%" }}>Currency</TableHead>
                          <TableHead style={{ width: "20%" }}>Value</TableHead>
                        </tr>
                      </thead>
                      <tbody>
                        {pagedTableAssets.map((asset) => {
                          const type = ASSET_TYPES.find((t) => t.id === asset.typeId);
                          return (
                            <tr key={asset.id}>
                              <TableCell title={asset.name}>{asset.name}</TableCell>
                              <TableCell>{type?.label || "Other"}</TableCell>
                              <TableCell>{asset.currency || currency}</TableCell>
                              <TableCell>{formatCurrency(asset.value, asset.currency || currency)}</TableCell>
                            </tr>
                          );
                        })}
                      </tbody>
                    </DataTable>
                  </TableWrap>
                )}
                <DataTablePagination totalRows={tableAssets.length} currentPage={holdingsPage} onPageChange={setHoldingsPage} />
              </>
            )}
          </PanelCard>
        )}

        {/* ── Cashflow tab ─────────────────────────────────────────────────── */}
        {activeTab === "cashflow" && (
          <div className="dashboard-anim">
            <PanelCard className="dashboard-anim">
              <PanelTitle>Cash flow entries</PanelTitle>
              <PanelHint>All income and expense records.</PanelHint>
              {combinedCashflow.length === 0 ? (
                <EmptyBlock>Add income and expense entries to view cashflow.</EmptyBlock>
              ) : (
                <>
                  <TableResultsText>Showing {pagedCashflowRows.length} of {combinedCashflow.length} cashflow items</TableResultsText>
                  {isMobile ? (
                    <MobileDataList>
                      {pagedCashflowRows.map((entry) => (
                        <MobileRecordCard
                          key={entry.id} title={entry.name} subtitle={entry.date || "-"} badge={entry.type}
                          fields={[
                            { label: "Type",   value: entry.type, valueStyle: { color: entry.color } },
                            { label: "Amount", value: formatCurrency(entry.amount, entry.currency) },
                          ]}
                        />
                      ))}
                    </MobileDataList>
                  ) : (
                    <TableWrap>
                      <DataTable>
                        <thead>
                          <tr>
                            <TableHead style={{ width: "35%" }}>Name</TableHead>
                            <TableHead style={{ width: "21%" }}>Type</TableHead>
                            <TableHead style={{ width: "19%" }}>Date</TableHead>
                            <TableHead style={{ width: "25%" }}>Amount</TableHead>
                          </tr>
                        </thead>
                        <tbody>
                          {pagedCashflowRows.map((entry) => (
                            <tr key={entry.id}>
                              <TableCell title={entry.name}>{entry.name}</TableCell>
                              <TableCell><span style={{ color: entry.color, fontWeight: 700, fontSize: TYPE_SCALE.meta }}>{entry.type}</span></TableCell>
                              <TableCell>{entry.date || "-"}</TableCell>
                              <TableCell>{formatCurrency(entry.amount, entry.currency)}</TableCell>
                            </tr>
                          ))}
                        </tbody>
                      </DataTable>
                    </TableWrap>
                  )}
                  <DataTablePagination totalRows={combinedCashflow.length} currentPage={cashflowPage} onPageChange={setCashflowPage} />
                </>
              )}
            </PanelCard>
          </div>
        )}

      </div>
      {showSnapshotModal && (
        <Modal title="Save net worth snapshot?" onDismiss={() => setShowSnapshotModal(false)} actions={
          <>
            <Button variant="text" onClick={() => setShowSnapshotModal(false)}>Cancel</Button>
            <Button onClick={handleSnapshot}>Save snapshot</Button>
          </>
        }>
          Add {c.symbol}{netWorth.toLocaleString("en-IN")} to your net worth history for {today}.
        </Modal>
      )}
      {showAddModal && (
        <BottomSheet title="Choose asset type" onDismiss={() => setShowAddModal(false)} actions={
          <>
            <Button variant="text" onClick={() => setShowAddModal(false)}>Cancel</Button>
            <Button onClick={openAssetFromModal}>Continue</Button>
          </>
        }>
          <label className="wt-field">
            Asset category
            <select value={selectedType} onChange={e => setSelectedType(e.target.value)}>
              {ASSET_TYPES.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}
            </select>
          </label>
        </BottomSheet>
      )}
    </div>
  );
}
