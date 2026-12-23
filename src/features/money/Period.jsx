import { useMemo, useState } from "react";
import { SelectField } from "../../design-system/components/Controls";
import { Summary } from "../../design-system/components/Finance";
import { formatBalance } from "../../utils/formatting";
import {
  buildMonthOptions, getCurrentMonthValue, getMonthValueFromEntry, getDateRangeForFilter, getDateRangeForMonth, filterByRange, parseEntryDate,
} from "../../utils/dateFilters";
import { totalAmount } from "./records";

const ranges = [
  ["this_month", "This month"], ["last_month", "Last month"], ["3m", "Last 3 months"],
  ["6m", "Last 6 months"], ["12m", "Last 12 months"], ["all", "All time"],
];

export function usePeriod(incomes, expenses, initial = "this_month") {
  const [period, setPeriod] = useState(initial);
  return useMemo(() => {
    const months = buildMonthOptions([...incomes, ...expenses]).slice(1);
    const month = getDateRangeForMonth(period);
    const range = month || getDateRangeForFilter(period);
    const incoming = filterByRange(incomes, range, { includeUndated: !month });
    const outgoing = filterByRange(expenses, range, { includeUndated: !month });
    const income = totalAmount(incoming);
    const expense = totalAmount(outgoing);
    const undated = [...incoming, ...outgoing].filter(item => !parseEntryDate(item)).length;
    const defaultMonth = month ? period : period === "last_month"
      ? getMonthValueFromEntry({ date: range.start }) : getCurrentMonthValue();
    return { months, month, defaultMonth, period, setPeriod, incoming, outgoing, income, expense, net: income - expense, undated };
  }, [period, incomes, expenses]);
}

export function PeriodSummary({ data, currency }) {
  const { months, month, period, setPeriod, incoming, outgoing, income, expense, net, undated } = data;
  const count = entries => entries.length + (entries.length === 1 ? " entry" : " entries");
  return <>
    <SelectField label="Reporting period" value={period} onChange={event => setPeriod(event.target.value)}>
      <optgroup label="Date ranges">
        {ranges.map(([key, name]) => <option key={key} value={key}>{name}</option>)}
      </optgroup>
      <optgroup label="Individual months">
        {month && !months.some(option => option.value === period) && <option value={period}>{period}</option>}
        {months.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
      </optgroup>
    </SelectField>
    <Summary items={[
      { label: "Income", icon: "income", tone: "success", value: formatBalance(income, currency), detail: count(incoming) },
      { label: "Expenses", icon: "expense", tone: "error", value: formatBalance(expense, currency), detail: count(outgoing) },
      { label: "Net cash flow", icon: net >= 0 ? "up" : "down", tone: net >= 0 ? "primary" : "error",
        value: formatBalance(net, currency, true), detail: net > 0 ? "Surplus" : net < 0 ? "Deficit" : "Balanced" },
    ]} />
    {undated > 0 && <span className="wt-caption">Totals include {undated} undated {undated === 1 ? "entry" : "entries"}.
      Choose an individual month to exclude undated records.</span>}
  </>;
}
