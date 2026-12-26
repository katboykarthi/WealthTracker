import { ContributionDialog } from "./ContributionDialog";
import { ScenarioDialog } from "./ScenarioDialog";
import { ExposureDialog } from "./ExposureDialog";
import { useState } from "react";
import { Button } from "../../design-system/components/Controls";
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
  const [planning, setPlanning] = useState(false);
  const [scenario, setScenario] = useState(false);
  const [geography, setGeography] = useState(false);
  const [preview, setPreview] = useState(false);
  const canPlan = allocation.draft && ["INR", "USD"].includes(unit) && summary.totalMinor > 0;

  return (
    <FinancePage title="Allocation" action={picker}>
      {picker &&
        <p className="wt-caption">Showing {unit} holdings only. The same targets apply to each currency.</p>}
      {allocation.invalid
        ? <div role="alert">Saved targets are invalid. Editing and comparisons are paused to protect your data.</div>
        : allocation.draft ? <TargetAllocation allocation={allocation} />
          : <div role="status">Loading targets…</div>}
      {notes && <span className="wt-caption">{notes}</span>}
      {moneyPlan && savePlan && <div className="wt-form-actions">
        {["INR", "USD"].map(code => <Button key={code} variant="tonal" onClick={() => setPlanning(code)}>
          Monthly investment plan ({code})
        </Button>)}
      </div>}
      {planning && <ContributionDialog currency={planning} holdings={assets} plan={moneyPlan} save={savePlan}
        close={() => setPlanning(false)} />}
      {["INR", "USD"].includes(unit) && <div className="wt-form-actions">
        <Button variant="tonal" onClick={() => setScenario(true)}>Explore scenarios</Button>
      </div>}
      {scenario && <ScenarioDialog key={unit} currency={unit} close={() => setScenario(false)} />}
      {portfolio.length > 0 && <div className="wt-form-actions">
        <Button variant="tonal" onClick={() => setGeography(true)}>Explore geographic exposure</Button>
      </div>}
      {geography && <ExposureDialog key={unit} holdings={assets} save={saveRegions} currency={unit} close={() => setGeography(false)} />}
      {canPlan && <div className="wt-form-actions">
        <Button variant="tonal" icon="target" disabled={Boolean(allocation.conflict || Object.keys(allocation.invalidInputs ?? {}).length)}
          onClick={() => setPreview(true)}>Preview rebalancing</Button>
      </div>}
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
