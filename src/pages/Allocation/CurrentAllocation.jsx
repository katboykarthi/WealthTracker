import { useState } from "react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { ActionRow, Button } from "../../design-system/components/Controls";
import { Modal } from "../../design-system/components/Modal";
import { Records } from "../../design-system/components/Records";
import { useDrawOnce } from "../../design-system/motion/useDrawOnce";
import { MS } from "../../design-system/motion/tokens";
import { useTheme } from "../../design-system/theme/ThemeProvider";
import { formatBalance } from "../../utils/formatting";
import { computeGaps, groupAssetsByCategory, mapAssetsToCategories, percent } from "./allocationHelpers";
import AllocationInsights from "./AllocationInsights";

export default function CurrentAllocation({ assets, total, targets, currency }) {
  const [detail, setDetail] = useState(null);
  const drawOnce = useDrawOnce(MS.ring);
  const privacyBlur = Boolean(useTheme()?.privacyBlur);
  const actuals = mapAssetsToCategories(assets);
  const rows = computeGaps(targets ?? {}, actuals, total);
  const slices = rows.filter(row => row.currValue > 0);
  const money = amount => formatBalance(amount, currency);
  const holdings = detail && groupAssetsByCategory(assets)[detail.id];

  return (
    <>
      <div className="wt-allocation-overview">
        <section className="wt-finance-panel">
          <h2>Current allocation</h2>
          <strong className="wt-portfolio-total money">{money(total)}</strong>
          <div className="wt-portfolio-chart">
            <div className="wt-portfolio-ring">
              <div className="wt-portfolio-ring-chart" inert aria-hidden="true">
                <ResponsiveContainer width="100%" height={180}>
                  <PieChart accessibilityLayer={false}>
                    <Pie data={slices} dataKey="currValue" nameKey="label" innerRadius={59} outerRadius={85}
                      stroke="var(--md-sys-color-surface-container-low)" strokeWidth={slices.length > 1 ? 2 : 0}
                      isAnimationActive={drawOnce} animationDuration={MS.ring}>
                      {slices.map(row => <Cell key={row.id} fill={row.color} />)}
                    </Pie>
                    <Tooltip formatter={value => privacyBlur ? "Hidden" : money(value)} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <span><strong>{assets.length}</strong>{assets.length === 1 ? "holding" : "holdings"}</span>
            </div>
            <div className="wt-portfolio-legend">
              {slices.map(row => (
                <ActionRow key={row.id} onClick={() => setDetail(row)} aria-haspopup="dialog"
                  leading={<span className="wt-mix-dot" style={{ background: row.color }} />}
                  label={row.label} description={<span className="money">{money(row.currValue)}</span>}
                  trailing={<strong>{percent(row.currPct)}%</strong>} />
              ))}
            </div>
          </div>
          <span className="wt-caption">Select a category to see its holdings.</span>
        </section>
        {targets && <AllocationInsights rows={rows} />}
      </div>
      {targets && (
        <section className="wt-finance-section">
          <h2>Current vs target</h2>
          <span className="wt-caption">Gaps are in percentage points (pp). Amounts show the change to reach each target at the current portfolio value. Gaps up to 0.5 pp count as on target.</span>
          <div className="wt-alloc-compare" role="list" aria-label="Actual versus target allocation">
            {rows.filter(row => row.currValue || row.tgtPct).map(row => (
              <div key={row.id} className="wt-alloc-compare-row" role="listitem">
                <div className="wt-alloc-compare-head">
                  <span>{row.label}</span>
                  <span className="tabular-nums wt-caption">
                    {percent(row.currPct)}% / {row.tgtPct}% ({row.gapPct > 0 ? "+" : ""}{percent(row.gapPct)} pp)
                  </span>
                </div>
                <div className="wt-alloc-compare-track" aria-hidden="true">
                  <span
                    className="wt-alloc-compare-fill"
                    style={{ inlineSize: `${Math.max(0, Math.min(100, row.currPct))}%`, background: row.color }}
                  />
                  <span
                    className="wt-alloc-compare-marker"
                    style={{ insetInlineStart: `${Math.max(0, Math.min(100, row.tgtPct))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
          <Records label="Allocation gaps" rows={rows.filter(row => row.currValue || row.tgtPct)} columns={[
            { label: "Category", render: row => row.label },
            { label: "Current", numeric: true, render: row =>
              <span>{percent(row.currPct)}%<span className="wt-caption">{money(row.currValue)}</span></span> },
            { label: "Target", numeric: true, render: row =>
              <span>{row.tgtPct}%<span className="wt-caption">{money(row.tgtValue)}</span></span> },
            { label: "Gap", numeric: true, render: row => (row.gapPct > 0 ? "+" : "") + percent(row.gapPct) + " pp" },
            { label: "Change", numeric: true, render: row => row.actionType === "neutral" ? "On target" :
              <span>{row.actionType === "add" ? "Add" : "Reduce"}<span className="wt-caption">{money(row.actionAmount)}</span></span> },
          ]} />
        </section>
      )}
      {detail && (
        <Modal title={detail.label} onDismiss={() => setDetail(null)} wide contentLabel="Category holdings"
          actions={<Button onClick={() => setDetail(null)}>Done</Button>}>
          <Records label="Category holdings" rows={holdings} rowKey={row => holdings.indexOf(row)} columns={[
            { label: "Holding", render: row => <>{row.name}<span className="wt-caption">{row.note}</span></> },
            { label: "Value", numeric: true, render: row => money(row.value) },
            { label: "Portfolio share", numeric: true, render: row => percent(row.value / total * 100) + "%" },
          ]} />
        </Modal>
      )}
    </>
  );
}
