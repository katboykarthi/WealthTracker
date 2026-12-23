import { useState } from "react";
import { FinancePage, EmptyState } from "../../design-system/components/Finance";
import { SelectField } from "../../design-system/components/Controls";
import TargetAllocation from "./TargetAllocation";
import CurrentAllocation from "./CurrentAllocation";
import "./allocation.css";

export default function AssetAllocation({ assets, currency, allocation }) {
  const [selected, setSelected] = useState(currency);
  const currencies = [...new Set(assets.map(asset => asset.currency || currency))];
  const unit = currencies.includes(selected) ? selected : currencies[0] || currency;
  const portfolio = assets.filter(asset => (asset.currency || currency) === unit);
  const invalidValue = portfolio.some(asset => asset.value == null || !Number.isFinite(Number(asset.value)) ||
    Number(asset.value) < 0);

  return (
    <FinancePage title="Allocation" action={currencies.length > 1 && (
      <SelectField label="Portfolio currency" value={unit} onChange={event => setSelected(event.target.value)}>
        {currencies.map(code => <option key={code}>{code}</option>)}
      </SelectField>
    )}>
      {currencies.length > 1 &&
        <p className="wt-caption">Showing {unit} holdings only. The same targets apply to each currency.</p>}
      {allocation.invalid
        ? <div role="alert">Saved targets are invalid. Editing and comparisons are paused to protect your data.</div>
        : allocation.draft ? <TargetAllocation allocation={allocation} />
          : <div role="status">Loading targets…</div>}
      {invalidValue
        ? <div role="alert">Check missing, negative or invalid values in Assets to see allocation.</div>
        : portfolio.some(asset => Number(asset.value) > 0)
          ? <CurrentAllocation assets={portfolio} currency={unit} targets={allocation.draft} />
          : <EmptyState icon="wallet" title="No holdings to compare">
            Add an asset with a positive value to see how your holdings compare with your targets.
          </EmptyState>}
    </FinancePage>
  );
}
