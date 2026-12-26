import { useState } from "react";
import { Button, SelectField } from "../../design-system/components/Controls";
import { Modal } from "../../design-system/components/Modal";
import { GeographyExposurePanel } from "../../workflow-ui/planning-tools/GeographyExposurePanel";
import { uniqueAssetIds } from "../../features/wealth/identity";
import { exposure, regions } from "../../features/wealth/geography";

export function ExposureDialog({ assets, currency, close }) {
  const [scope, setScope] = useState("all");
  const [choices, setChoices] = useState(new Map());
  const unique = uniqueAssetIds(assets);
  return <Modal wide title="Explore geographic exposure" onDismiss={close}>
    <p>Choose one region per holding for this preview. Closing it clears your choices. Equity includes direct stock holdings only.</p>
    <GeographyExposurePanel {...exposure(assets, currency, scope, choices)} scope={scope}
      currency={currency} onChangeScope={setScope} />
    {assets.map((asset, index) => {
      if (scope === "equity" && asset.typeId !== "stocks") return null;
      if (!unique.has(asset.id)) return <p key={index}>{asset.name} stays unassigned until its ID is unique.</p>;
      return <SelectField key={index} label={"Region for " + asset.name} value={choices.get(asset.id) || ""}
        onChange={event => setChoices(new Map(choices).set(asset.id, event.target.value))}>
        <option value="">Unknown / unassigned</option>
        {regions.map(region => <option key={region}>{region}</option>)}
      </SelectField>;
    })}
    <Button onClick={close}>Done</Button>
  </Modal>;
}
