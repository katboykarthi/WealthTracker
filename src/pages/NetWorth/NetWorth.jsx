import { useMemo, useState } from "react";
import { Button } from "../../design-system/components/Controls";
import { EmptyState, FinancePage, Summary } from "../../design-system/components/Finance";
import { Modal } from "../../design-system/components/Modal";
import { Records } from "../../design-system/components/Records";
import TrendChart from "../../design-system/components/TrendChart";
import { buildSnapshotChartData, formatBalance } from "../../utils/formatting";
import { recordedBalance } from "../../utils/liabilityCalc";

export default function NetWorthPage({ assets, liabilities, currency, snapshots, onSnapshot }) {
  const [confirm, setConfirm] = useState(false);
  const totalAssets = assets.reduce((sum, asset) => sum + asset.value, 0);
  const totalDebt = liabilities.reduce((sum, loan) => sum + recordedBalance(loan), 0);
  const value = formatBalance(totalAssets - totalDebt, currency);
  const data = useMemo(() => buildSnapshotChartData(snapshots), [snapshots]);
  const close = () => setConfirm(false);

  return (
    <FinancePage title="Net worth" action={
      <Button icon="snapshot" onClick={() => setConfirm(true)}>Take snapshot</Button>
    }>
      <Summary items={[
        { label: "Total assets", detail: assets.length + (assets.length === 1 ? " asset" : " assets"),
          value: formatBalance(totalAssets, currency), icon: "wallet", tone: "success" },
        { label: "Total liabilities", detail: liabilities.length + (liabilities.length === 1 ? " record" : " records"),
          value: formatBalance(totalDebt, currency), icon: "card", tone: "error" },
        { label: "Net worth", detail: "Assets less liabilities", value, icon: "wealth" },
      ]} />
      {data.length < 2 ? (
        <EmptyState icon="timeline" title={data.length ? "One snapshot saved" : "Start your timeline"}>
          {data.length ? "Save one more snapshot to see your trend." : "Take a snapshot to record today’s net worth."}
        </EmptyState>
      ) : (
        <section className="wt-finance-panel">
          <h2>Wealth timeline</h2>
          <TrendChart data={data} currency={currency} label="Net worth by snapshot. Values are listed in Snapshot history." />
        </section>
      )}
      {data.length > 0 && <>
        <h2>Snapshot history</h2>
        <Records key={data.length} rows={[...data].reverse()} rowKey={row => row.chartKey} label="Snapshot history"
          columns={[
            { label: "Date", render: row => row.historyLabel },
            { label: "Net worth", numeric: true, render: row => (
              <strong className={row.value < 0 ? "wt-loss" : "wt-gain"}>{formatBalance(row.value, currency)}</strong>
            ) },
          ]} />
      </>}
      {confirm && (
        <Modal title="Save net worth snapshot?" onDismiss={close} actions={<>
          <Button variant="text" onClick={close}>Cancel</Button>
          <Button onClick={() => { onSnapshot(); close(); }}>Save snapshot</Button>
        </>}>
          Add {value} to your net worth history for today.
        </Modal>
      )}
    </FinancePage>
  );
}
