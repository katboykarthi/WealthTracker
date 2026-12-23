import { FinancePage, EmptyState } from "../../design-system/components/Finance";
import { useCurrencyView } from "../../features/wealth/CurrencyView";
import { assetSummary } from "../../features/wealth/valuation";
import { valuationNotes } from "../../features/wealth/ValuationNotes";
import TargetAllocation from "./TargetAllocation";
import CurrentAllocation from "./CurrentAllocation";
import "./allocation.css";

export default function AssetAllocation({ assets, currency, allocation }) {
  const { rows: portfolio, currency: unit, picker } = useCurrencyView(assets, currency);
  const summary = assetSummary(portfolio);
  const notes = valuationNotes(summary);

  return (
    <FinancePage title="Allocation" action={picker}>
      {picker &&
        <p className="wt-caption">Showing {unit} holdings only. The same targets apply to each currency.</p>}
      {allocation.invalid
        ? <div role="alert">Saved targets are invalid. Editing and comparisons are paused to protect your data.</div>
        : allocation.draft ? <TargetAllocation allocation={allocation} />
          : <div role="status">Loading targets…</div>}
      {notes && <span className="wt-caption">{notes}</span>}
      {summary.totalMinor === null
        ? <div role="alert">Check missing, negative or invalid values in Assets to see allocation.</div>
        : summary.totalMinor > 0
          ? <CurrentAllocation assets={portfolio} total={summary.totalAssets} currency={unit} targets={allocation.draft} />
          : <EmptyState icon="wallet" title="No holdings to compare">
            Add an asset with a positive value to see how your holdings compare with your targets.
          </EmptyState>}
    </FinancePage>
  );
}
