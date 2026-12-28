import { useState } from "react";
import { Button, SelectField } from "../../design-system/components/Controls";
import { Modal } from "../../design-system/components/Modal";
import { ScenarioEstimatePanel } from "../../workflow-ui/planning-tools/ScenarioEstimatePanel";
import { estimateScenario, scenarioFields, scenarios } from "../../features/wealth/scenarios";

export function ScenarioDialog({ currency, close }) {
  const [id, setId] = useState("growth");
  const [values, setValues] = useState({});
  const [review, setReview] = useState({});
  const reset = () => { setValues({}); setReview({}); };
  return <Modal wide title="Explore scenarios" onDismiss={close}>
    <SelectField label="Calculation" value={id} onChange={event => { reset(); setId(event.target.value); }}>
      {Object.entries(scenarios).map(([key, [label]]) => <option key={key} value={key}>{label}</option>)}
    </SelectField>
    <ScenarioEstimatePanel fields={scenarioFields(id, currency)} values={values} fieldErrors={review.errors}
      result={review.result} onReset={reset}
      onChangeInput={(key, value) => { setReview({}); setValues({ ...values, [key]: value }); }}
      onCalculate={() => setReview(estimateScenario(id, currency, values))} />
    <Button onClick={close}>Done</Button>
  </Modal>;
}
