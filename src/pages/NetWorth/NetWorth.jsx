import { PastSnapshotDialog } from "../../features/wealth/PastSnapshotDialog";
import { display } from "../../features/accounts/book";
import { useMemo, useState } from "react";
import { Button } from "../../design-system/components/Controls";
import { EmptyState, FinancePage, Summary } from "../../design-system/components/Finance";
import { SnapshotDialog, ValuationNotes, valuationNotes } from "../../features/wealth/ValuationNotes";
import { snapshotTrend } from "../../features/wealth/valuation";
import ConsolidatedWealth from "./ConsolidatedWealth";
import { Records } from "../../design-system/components/Records";
import TrendChart from "../../design-system/components/TrendChart";
import { buildSnapshotChartData, formatBalance } from "../../utils/formatting";

export default function NetWorthPage({ wealth, loans, portfolioFx, currency, snapshots, onSnapshot, savePastSnapshot }) {
  const [past, setPast] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const { assets, liabilities, totalAssets, totalLiabilities, netWorth } = wealth;
  const value = formatBalance(netWorth, currency);
  const data = useMemo(() => buildSnapshotChartData(snapshots), [snapshots]);
  const trend = snapshotTrend(data, currency);
  const close = () => setConfirm(false);

  return (
    <FinancePage title="Net worth" action={
      <div className="wt-form-actions">
        {savePastSnapshot && <Button variant="tonal" onClick={() => setPast(true)}>Add past snapshot</Button>}
        <Button icon="snapshot" disabled={netWorth === null} onClick={() => setConfirm(true)}>Take snapshot</Button>
      </div>
    }>
      {past && <PastSnapshotDialog currency={currency} snapshots={snapshots} save={savePastSnapshot} close={() => setPast(false)} />}
      <Summary items={[
        { label: "Total assets", detail: assets.length + (assets.length === 1 ? " asset" : " assets"),
          value: formatBalance(totalAssets, currency), icon: "wallet", tone: "success" },
        { label: "Total liabilities", detail: liabilities.length + (liabilities.length === 1 ? " record" : " records"),
          value: formatBalance(totalLiabilities, currency), icon: "card", tone: "error" },
        { label: "Net worth", detail: "Assets less liabilities", value, icon: "wealth" },
      ]} />
      <ValuationNotes wealth={wealth} />
      <ConsolidatedWealth holdings={wealth.holdings} loans={loans} day={wealth.day} {...portfolioFx} />
      {trend.length !== data.length && <span className="wt-caption">The timeline shows known {currency} net values only.</span>}
      {trend.length < 2 ? (
        <EmptyState icon="timeline" title={trend.length ? "One snapshot saved" : "Start your timeline"}>
          {trend.length ? "Save one more snapshot to see your trend." : "Take a snapshot to record today’s net worth."}
        </EmptyState>
      ) : (
        <section className="wt-finance-panel">
          <h2>Wealth timeline</h2>
          <TrendChart data={trend} currency={currency} label="Net worth by snapshot. Values are listed in Snapshot history." />
        </section>
      )}
      {data.length > 0 && <>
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
      </>}
      {confirm && <SnapshotDialog wealth={wealth} onSave={onSnapshot} onDismiss={close} />}
    </FinancePage>
  );
}
