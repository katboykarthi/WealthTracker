import { useMemo, useState } from "react";
import { SelectField } from "../../design-system/components/Controls";

export function useCurrencyView(records, primary) {
  const [selected, setSelected] = useState(primary);
  const units = useMemo(() => [...new Set(records.map(row => row.currency || primary))], [records, primary]);
  const currency = units.includes(selected) ? selected : units[0] || primary;
  const rows = useMemo(() => records.filter(row => (row.currency || primary) === currency), [records, primary, currency]);
  const picker = units.length > 1 && (
    <SelectField label="Portfolio currency" value={currency} onChange={event => setSelected(event.target.value)}>
      {units.map(code => <option key={code}>{code}</option>)}
    </SelectField>
  );
  return { rows, currency, picker, setCurrency: setSelected };
}
