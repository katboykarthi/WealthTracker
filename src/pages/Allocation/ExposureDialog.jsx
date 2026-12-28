import { useOffline } from "../../hooks/useOffline";
import { useRef, useState } from "react";
import { Button, SelectField } from "../../design-system/components/Controls";
import { Modal } from "../../design-system/components/Modal";
import { GeographyExposurePanel } from "../../workflow-ui/planning-tools/GeographyExposurePanel";
import { uniqueAssetIds } from "../../features/wealth/identity";
import { exposure, regions, regionBatch, savedRegions } from "../../features/wealth/geography";

export function ExposureDialog({ holdings, currency, close, save }) {
  const [original] = useState(holdings);
  const assets = original.filter(row => row.currency === currency);
  const [status, setStatus] = useState("idle");
  const saving = useRef(false);
  const offline = useOffline();
  const pending = status === "pending";
  const stale = status === "stale" || holdings.length !== original.length ||
    holdings.some((row, index) => row.record !== original[index].record);
  const [scope, setScope] = useState("all");
  const [choices, setChoices] = useState(() => savedRegions(original));
  const unique = uniqueAssetIds(original);
  const batch = regionBatch(original, currency, choices);
  async function persist() {
    if (saving.current || stale || offline || !batch.changes.size) return;
    saving.current = true;
    setStatus("pending");
    try {
      await save(batch);
      close();
    } catch (error) {
      setStatus(error.code === "tracker-conflict" ? "stale" : "error");
    } finally { saving.current = false; }
  }
  return <Modal wide title="Explore geographic exposure" onDismiss={pending ? undefined : close}>
    <p>Choose a region for each holding. Only saved choices persist. Equity includes direct stock holdings only.</p>
    <GeographyExposurePanel {...exposure(assets, currency, scope, choices)} scope={scope}
      currency={currency} onChangeScope={setScope} />
    {assets.map((asset, index) => {
      if (scope === "equity" && asset.typeId !== "stocks") return null;
      if (!unique.has(asset.id)) return <p key={index}>{asset.name} stays unassigned until its ID is unique.</p>;
      return <SelectField disabled={pending || stale} key={index} label={"Region for " + asset.name} value={choices.get(asset.id) || ""}
        onChange={event => setChoices(new Map(choices).set(asset.id, event.target.value))}>
        <option value="">Unknown / unassigned</option>
        {regions.map(region => <option key={region}>{region}</option>)}
      </SelectField>;
    })}
    {stale && <p role="alert">Holdings changed. Close and review the latest values.</p>}
    {status === "error" && <p role="alert">Save unconfirmed. Retry or reload to verify.</p>}
    {offline && <p role="status">Reconnect to save regions.</p>}
    {save && batch.changes.size > 0 && <>
      <p>Changes across all assets in {currency}</p>
      {[...batch.changes].map(([before, after], i) => <p key={i}>{before.name} / {before.exposureRegion || "Unassigned"} to {after.exposureRegion || "Unassigned"}</p>)}
      <Button disabled={pending || stale || offline} onClick={persist}>{pending ? "Saving..." : "Save regions"}</Button>
    </>}
    <Button disabled={pending} onClick={close}>Done</Button>
  </Modal>;
}
