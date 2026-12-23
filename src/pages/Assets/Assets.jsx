import { useEffect, useState } from "react";
import { ASSET_TYPES } from "../../constants";
import { AddAssetForm } from "../../components/forms/AssetForms";
import { Button } from "../../design-system/components/Controls";
import { EmptyState, FinancePage, Meter, Summary } from "../../design-system/components/Finance";
import { BottomSheet, Modal } from "../../design-system/components/Modal";
import { RecordBrowser, recordSorts } from "../../design-system/components/Records";
import { formatBalance, formatDate } from "../../utils/formatting";
import "./assets.css";

const symbols = {
  stocks: "up", mutual_funds: "wealth", real_estate: "home", gold: "metal", fd: "savings",
  bonds: "bonds", crypto: "coin", epf: "shield", cash: "wallet", other: "box",
};
const typeOf = asset => ASSET_TYPES.find(t => t.id === asset.typeId) || ASSET_TYPES.find(t => t.id === "other");
const invested = asset => asset.invested ?? asset.value;
const profit = asset => asset.pnl ?? (asset.value - invested(asset));
const sorts = recordSorts(asset => asset.value, [
  { label: "Highest gain", compare: (a, b) => profit(b) - profit(a) },
  { label: "Lowest gain", compare: (a, b) => profit(a) - profit(b) },
  { label: "Most invested", compare: (a, b) => invested(b) - invested(a) },
]);

function quantity(asset) {
  const grams = asset.holdingType === "physical" || (asset.weightGrams != null && asset.units == null);
  const qty = grams ? asset.weightGrams : asset.shares ?? asset.units ?? asset.quantity;
  if (qty == null) return "—";
  const unit = asset.shares != null ? "shares" : grams ? "g" : "units";
  return qty.toLocaleString("en-IN", { maximumFractionDigits: 18 }) + " " + unit;
}

function returnLabel(gain, cost) {
  return cost > 0 ? (gain > 0 ? "+" : "") + (gain / cost * 100).toFixed(2) + "%" : "No cost basis";
}

export default function AssetsPage({
  assets, currency, onAdd, onUpdate, onDelete, openAssetComposerRequest, onConsumeAssetComposerRequest,
}) {
  const [editor, setEditor] = useState(null);
  const total = assets.reduce((sum, asset) => sum + asset.value, 0);
  const cost = assets.reduce((sum, asset) => sum + invested(asset), 0);
  const gain = total - cost;
  const close = () => setEditor(null);

  useEffect(() => {
    if (!openAssetComposerRequest) return;
    const typeId = ASSET_TYPES.some(t => t.id === openAssetComposerRequest.typeId)
      ? openAssetComposerRequest.typeId : "stocks";
    setEditor({ typeId });
    onConsumeAssetComposerRequest?.();
  }, [openAssetComposerRequest, onConsumeAssetComposerRequest]);

  function save(asset, addAnother = false) {
    if (editor.record) onUpdate({ ...editor.record, ...asset, id: editor.record.id });
    else onAdd(asset);
    if (!addAnother) close();
  }

  const columns = [
    { label: "Asset", render: a => <>{a.name}<span className="wt-caption">{typeOf(a).label}</span>
      {a.priceUpdatedAt && <span className="wt-caption">Updated {formatDate(a.priceUpdatedAt)}</span>}</> },
    { label: "Quantity", numeric: true, render: quantity },
    { label: "Current value", numeric: true, render: a => formatBalance(a.value, a.currency || currency) },
    { label: "Invested", numeric: true, render: a => formatBalance(invested(a), a.currency || currency) },
    { label: "Gain / loss", numeric: true, render: a => (
      <span className={profit(a) >= 0 ? "wt-gain" : "wt-loss"}>
        {formatBalance(profit(a), a.currency || currency, true)}
        <span className="wt-caption">{returnLabel(profit(a), invested(a))}</span>
      </span>
    ) },
    { label: "Allocation", numeric: true, render: a => (
      <Meter label={a.name + " allocation"} percent={total > 0 ? (a.value / total * 100).toFixed(1) : 0} />
    ) },
  ];

  return (
    <FinancePage title="Assets" action={<Button icon="add" onClick={() => setEditor({})}>Add asset</Button>}>
      {assets.length === 0
        ? <EmptyState icon="wallet" title="No assets yet">Add savings, investments or property to track your wealth.</EmptyState>
        : <>
            <Summary items={[
              { label: "Current value", icon: "wallet", value: formatBalance(total, currency) },
              { label: "Total invested", icon: "savings", value: formatBalance(cost, currency) },
              { label: "Gain / loss", icon: gain >= 0 ? "up" : "down", tone: gain >= 0 ? "success" : "error",
                value: formatBalance(gain, currency, true), detail: returnLabel(gain, cost) },
            ]} />
            <RecordBrowser label="assets" records={assets} sorts={sorts} columns={columns}
              describe={a => a.name + " · " + typeOf(a).label + " · " + formatBalance(a.value, a.currency || currency)}
              filter={{ label: "Asset type", options: ASSET_TYPES, value: a => typeOf(a).id }}
              onEdit={record => setEditor({ record, typeId: record.typeId || "other" })} onDelete={onDelete} />
          </>}
      {editor && !editor.typeId && (
        <BottomSheet title="Choose asset type" wide onDismiss={close}>
          <div className="wt-asset-types">
            {ASSET_TYPES.map(t => (
              <Button key={t.id} icon={symbols[t.id]} variant="tonal" onClick={() => setEditor({ typeId: t.id })}>
                {t.label}
              </Button>
            ))}
          </div>
        </BottomSheet>
      )}
      {editor?.typeId && (
        <Modal title={(editor.record ? "Edit " : "Add ") + typeOf(editor).label} wide onDismiss={close}>
          <AddAssetForm typeId={editor.typeId} editData={editor.record} onSave={save}
            onCancel={editor.record ? close : () => setEditor({})} />
        </Modal>
      )}
    </FinancePage>
  );
}
