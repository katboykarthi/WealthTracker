import { Modal } from "../../design-system/components/Modal";
import { LongTermSavingsCard } from "../../workflow-ui/specialist-assets/LongTermSavingsCard";
import { ValuationBasisPanel } from "../../workflow-ui/specialist-assets/ValuationBasisPanel";
import { display } from "../accounts/book";
import { useOffline } from "../../hooks/useOffline";

export function ValuationReview({ assets, edit, close }) {
  const offline = useOffline();
  const savings = [];
  const property = [];
  assets.forEach((row, id) => {
    const { currency, name, typeId, amountMinor, costMinor, record } = row;
    const asOf = record.valuationDate || record.priceAsOf;
    const label = n => Number.isSafeInteger(n) ? display(n, currency) : "Unknown";
    const common = { id, name, currency, asOf, valueLabel: label(amountMinor) };
    const paid = record.invested === 0 ? display(0, currency) : label(costMinor);
    if (typeId === "epf") {
      savings.push({ ...common, paidLabel: paid, productType: "Retirement savings",
        valuationStatus: amountMinor === null ? "unknown" : "estimated",
        note: record.paidThrough ? "Contributions through " + record.paidThrough : "Contribution date unavailable." });
    } else if (["gold", "real_estate"].includes(typeId)) {
      const metal = typeId === "gold";
      const physical = record.holdingType === "physical";
      const quantityLabel = metal ? (physical ? row.weightGrams : row.units) : undefined;
      const missing = amountMinor == null || !asOf || (metal && quantityLabel == null);
      property.push({ ...common, costLabel: paid, quantityLabel,
        unit: metal ? (physical ? "g" : "units") : "Owned share",
        kindLabel: metal ? (record.metalType || "Metal") : "Property",
        purityLabel: metal && physical ? (record.purityPercent ? record.purityPercent + "%" : "Unknown") : "",
        basisState: missing ? "incomplete" : "manual",
        warning: missing ? "Review the recorded date, units and current value."
          : record.paidThrough ? "Purchased " + record.paidThrough : "" });
    }
  });
  const update = index => edit(assets[index].record);
  return <Modal wide title="Review valuations" onDismiss={close}>
    {savings.length > 0 && <LongTermSavingsCard items={savings} onUpdateValuation={update} offline={offline} />}
    {property.length > 0 && <ValuationBasisPanel items={property} onEditItem={update} offline={offline} />}
  </Modal>;
}
