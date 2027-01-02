import { ContributionDialog } from "./ContributionDialog";
import { ScenarioDialog } from "./ScenarioDialog";
import { ExposureDialog } from "./ExposureDialog";
import { useState } from "react";
import { Button, SelectField } from "../../design-system/components/Controls";
import { FinancePage, EmptyState } from "../../design-system/components/Finance";
import { useCurrencyView } from "../../features/wealth/CurrencyView";
import { assetSummary } from "../../features/wealth/valuation";
import { valuationNotes } from "../../features/wealth/ValuationNotes";
import TargetAllocation from "./TargetAllocation";
import CurrentAllocation from "./CurrentAllocation";
import RebalanceDialog from "./RebalanceDialog";
import "./allocation.css";

export default function AssetAllocation({ assets, currency, allocation, saveRegions, moneyPlan, savePlan }) {
  const { rows: portfolio, currency: unit, picker } = useCurrencyView(assets, currency);
  const summary = assetSummary(portfolio);
  const notes = valuationNotes(summary);
  const [planCurrency, setPlanCurrency] = useState(unit === "USD" ? "USD" : "INR");
  const [planning, setPlanning] = useState(false);
  const [scenario, setScenario] = useState(false);
  const [geography, setGeography] = useState(false);
  const [preview, setPreview] = useState(false);
  const canPlan = allocation.draft && ["INR", "USD"].includes(unit) && summary.totalMinor > 0;

  return (
    <FinancePage title="Allocation" hideTitle action={
      canPlan ? (
        <Button icon="target" disabled={Boolean(allocation.conflict || Object.keys(allocation.invalidInputs ?? {}).length)}
          onClick={() => setPreview(true)}>Preview rebalancing</Button>
      ) : undefined
    }>
      {picker && (
        <div className="wt-form-row" style={{ alignItems: "end" }}>
          {picker}
          <p className="wt-caption" style={{ margin: 0 }}>Showing {unit} holdings only. The same targets apply to each currency.</p>
        </div>
      )}
      {allocation.invalid
        ? <div role="alert">Saved targets are invalid. Editing and comparisons are paused to protect your data.</div>
        : allocation.draft ? <TargetAllocation allocation={allocation} />
          : <div role="status">Loading targets…</div>}
      {notes && <span className="wt-caption">{notes}</span>}
      {moneyPlan && savePlan ? (
        <section className="wt-finance-panel" aria-label="Planning and analysis tools">
          <div className="wt-form-row" style={{ alignItems: "end" }}>
            <div style={{ display: "flex", gap: "var(--space-2)", alignItems: "end", flexWrap: "wrap" }}>
              <SelectField label="Plan currency" value={planCurrency} onChange={event => setPlanCurrency(event.target.value)}>
                <option value="INR">INR</option>
                <option value="USD">USD</option>
              </SelectField>
              <Button variant="tonal" icon="calendar" onClick={() => setPlanning(planCurrency)}>
                Monthly investment plan
              </Button>
            </div>
            <div className="wt-form-actions" style={{ justifyContent: "flex-start" }}>
              {["INR", "USD"].includes(unit) && (
                <Button variant="tonal" onClick={() => setScenario(true)}>Explore scenarios</Button>
              )}
              {portfolio.length > 0 && (
                <Button variant="tonal" onClick={() => setGeography(true)}>Geographic exposure</Button>
              )}
            </div>
          </div>
        </section>
      ) : (["INR", "USD"].includes(unit) || portfolio.length > 0) && (
        <div className="wt-form-actions" role="group" aria-label="Planning and analysis tools" style={{ justifyContent: "flex-start" }}>
          {["INR", "USD"].includes(unit) && (
            <Button variant="tonal" onClick={() => setScenario(true)}>Explore scenarios</Button>
          )}
          {portfolio.length > 0 && (
            <Button variant="tonal" onClick={() => setGeography(true)}>Geographic exposure</Button>
          )}
        </div>
      )}
      {planning && <ContributionDialog currency={planning} holdings={assets} plan={moneyPlan} save={savePlan}
        close={() => setPlanning(false)} />}
      {scenario && <ScenarioDialog key={unit} currency={unit} close={() => setScenario(false)} />}
      {geography && <ExposureDialog key={unit} holdings={assets} save={saveRegions} currency={unit} close={() => setGeography(false)} />}
      {canPlan && preview && <RebalanceDialog key={unit} assets={portfolio} currency={unit}
        allocation={allocation} notes={notes} close={() => setPreview(false)} />}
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
