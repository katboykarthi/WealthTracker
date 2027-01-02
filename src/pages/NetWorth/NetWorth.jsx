import { PastSnapshotDialog } from "../../features/wealth/PastSnapshotDialog";
import { display } from "../../features/accounts/book";
import { useMemo, useState } from "react";
import { Button } from "../../design-system/components/Controls";
import { EmptyState, FinancePage } from "../../design-system/components/Finance";
import { Modal } from "../../design-system/components/Modal";
import { SnapshotDialog, ValuationNotes, valuationNotes } from "../../features/wealth/ValuationNotes";
import { snapshotTrend } from "../../features/wealth/valuation";
import ConsolidatedWealth from "./ConsolidatedWealth";
import { Records } from "../../design-system/components/Records";
import TrendChart from "../../design-system/components/TrendChart";
import { buildSnapshotChartData, formatBalance } from "../../utils/formatting";
import "../../features/money/money-compact.css";

export default function NetWorthPage({ wealth, loans, portfolioFx, currency, snapshots, onSnapshot, savePastSnapshot }) {
  const [past, setPast] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [chartExpanded, setChartExpanded] = useState(false);
  const { assets, liabilities, totalAssets, totalLiabilities, netWorth } = wealth;
  const value = formatBalance(netWorth, currency);
  const data = useMemo(() => buildSnapshotChartData(snapshots), [snapshots]);
  const trend = snapshotTrend(data, currency);
  const close = () => setConfirm(false);
  const netTone = netWorth === null ? undefined : netWorth < 0 ? "wt-loss" : netWorth > 0 ? "wt-gain" : undefined;

  return (
    <FinancePage title="Net worth" hideTitle action={
      <div className="wt-form-actions">
        {savePastSnapshot && <Button variant="tonal" onClick={() => setPast(true)}>Add past snapshot</Button>}
        <Button icon="snapshot" disabled={netWorth === null} onClick={() => setConfirm(true)}>Take snapshot</Button>
      </div>
    }>
      {past && <PastSnapshotDialog currency={currency} snapshots={snapshots} save={savePastSnapshot} close={() => setPast(false)} />}
      <section className="wt-money-hero" aria-label="Net worth summary">
        <div className="wt-money-hero-summary">
          <span className="wt-money-hero-label">Net worth</span>
          <p className={"wt-money-hero-value money" + (netTone ? " " + netTone : "")}>{value}</p>
          <span className="wt-money-hero-meta">Assets less liabilities · {currency}</span>
        </div>
        <div className="wt-compact-kpis-2">
          <div className="wt-insights-kpi">
            <span className="wt-insights-kpi-label">Total assets</span>
            <strong className="wt-insights-kpi-value wt-gain money">{formatBalance(totalAssets, currency)}</strong>
            <span className="wt-caption">{assets.length} {assets.length === 1 ? "asset" : "assets"}</span>
          </div>
          <div className="wt-insights-kpi">
            <span className="wt-insights-kpi-label">Total liabilities</span>
            <strong className="wt-insights-kpi-value wt-loss money">{formatBalance(totalLiabilities, currency)}</strong>
            <span className="wt-caption">{liabilities.length} {liabilities.length === 1 ? "record" : "records"}</span>
          </div>
        </div>
      </section>
      <ValuationNotes wealth={wealth} />
      <ConsolidatedWealth holdings={wealth.holdings} loans={loans} day={wealth.day} {...portfolioFx} />
      {trend.length !== data.length && <span className="wt-caption">The timeline shows known {currency} net values only.</span>}
      {trend.length < 2 ? (
        <EmptyState icon="timeline" title={trend.length ? "One snapshot saved" : "Start your timeline"}>
          {trend.length ? "Save one more snapshot to see your trend." : "Take a snapshot to record today’s net worth."}
        </EmptyState>
      ) : (
        <section className="wt-finance-panel">
          <div className="wt-money-chart-head">
            <h2>Wealth timeline</h2>
            <Button variant="text" onClick={() => setChartExpanded(true)}>Expand chart</Button>
          </div>
          <TrendChart data={trend} currency={currency} height={180}
            label="Net worth by snapshot. Values are listed in Snapshot history." />
        </section>
      )}
      {data.length > 0 && (
        <section className="wt-finance-section">
          <h2>Snapshot history</h2>
          <Records key={data.length} rows={[...data].reverse()} rowKey={row => row.chartKey} label="Snapshot history"
            columns={[
              { label: "Date", render: row => <>{row.historyLabel}<span className="wt-caption">{row.historical
                ? <>{row.source} / Assets <span className="money">{display(row.assetsMinor, row.currency)}</span> / {row.liabilitiesMinor === null
                  ? "Liabilities unknown" : <>Liabilities <span className="money">{display(row.liabilitiesMinor, row.currency)}</span></>}</>
                : valuationNotes(row)}</span></> },
              { label: "Net worth", numeric: true, render: row => (
                <strong className={row.value < 0 ? "wt-loss" : "wt-gain"}>{row.value === null ? "Unknown" : formatBalance(row.value, row.currency || currency)}</strong>
              ) },
            ]} />
        </section>
      )}
      {chartExpanded && trend.length >= 2 && (
        <Modal wide title="Wealth timeline" onDismiss={() => setChartExpanded(false)}>
          <TrendChart data={trend} currency={currency} height={340}
            label="Expanded net worth timeline by snapshot." />
        </Modal>
      )}
      {confirm && <SnapshotDialog wealth={wealth} onSave={onSnapshot} onDismiss={close} />}
    </FinancePage>
  );
}
