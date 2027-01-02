import { useMemo, useState } from "react";
import { SelectField } from "../../design-system/components/Controls";
import { Summary } from "../../design-system/components/Finance";
import { formatBalance } from "../../utils/formatting";
import {
  buildMonthOptions, getCurrentMonthValue, getMonthValueFromEntry, getDateRangeForFilter, getDateRangeForMonth, filterByRange, parseEntryDate,
} from "../../utils/dateFilters";
import { cashTotals, reportGroups } from "./cashFlow";

export const PERIOD_RANGES = [
  ["this_month", "This month"], ["last_month", "Last month"], ["3m", "Last 3 months"],
  ["6m", "Last 6 months"], ["12m", "Last 12 months"], ["all", "All time"],
];
const ranges = PERIOD_RANGES;

export function usePeriod(incomes, expenses, initial = "this_month") {
  const [period, setPeriod] = useState(initial);
  return useMemo(() => {
    const months = buildMonthOptions([...incomes, ...expenses]).slice(1);
    const month = getDateRangeForMonth(period);
    const range = month || getDateRangeForFilter(period);
    const incoming = filterByRange(incomes, range, { includeUndated: !month });
    const outgoing = filterByRange(expenses, range, { includeUndated: !month });
    const undated = [...incoming, ...outgoing].filter(item => !parseEntryDate(item)).length;
    const defaultMonth = month ? period : period === "last_month"
      ? getMonthValueFromEntry({ date: range.start }) : getCurrentMonthValue();
    return { months, month, defaultMonth, period, setPeriod, incoming, outgoing, ...reportGroups(incoming, outgoing),
      ...cashTotals(incoming, outgoing), undated };
  }, [period, incomes, expenses]);
}

export function CashCurrency({ cash }) {
  if (cash.units.length <= 1) return null;
  return (
    <SelectField label="Cash flow currency" value={cash.currency} onChange={event => cash.setCurrency(event.target.value)}>
      {cash.units.map(code => <option key={code} value={code}>{code} only</option>)}
    </SelectField>
  );
}

export function CashWarning({ totals }) {
  if (totals.net !== null) return null;
  const affected = totals.income === null && totals.expense !== null ? "income" :
    totals.expense === null && totals.income !== null ? "expense" : "income and expense";
  return <span role="status" className="wt-caption">Some totals are unavailable. Check {affected} amounts for missing, invalid or unusually large values.</span>;
}

export function PeriodSummary({ data, cash }) {
  const { currency } = cash;
  const { months, month, period, setPeriod, earnings, purchases, refunds, transfers, income, expense, net, undated } = data;
  const count = size => size + (size === 1 ? " entry" : " entries");
  return <>
    <div className="wt-form-row">
      <CashCurrency cash={cash} />
      <SelectField label="Reporting period" value={period} onChange={event => setPeriod(event.target.value)}>
        <optgroup label="Date ranges">
          {ranges.map(([key, name]) => <option key={key} value={key}>{name}</option>)}
        </optgroup>
        <optgroup label="Individual months">
          {month && !months.some(option => option.value === period) && <option value={period}>{period}</option>}
          {months.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
        </optgroup>
      </SelectField>
    </div>
    <Summary items={[
      { label: "Income", icon: "income", tone: "success", value: formatBalance(income, currency, false, 2), detail: count(earnings.length) },
      { label: "Expenses", icon: "expense", tone: expense < 0 ? "success" : "error", value: formatBalance(expense, currency, false, 2),
        detail: count(purchases.length) + (refunds.length ? " less " + refunds.length + (refunds.length === 1 ? " refund" : " refunds") : "") },
      { label: "Net cash flow", icon: net === null ? "money" : net > 0 ? "up" : net < 0 ? "down" : "money",
        tone: net < 0 ? "error" : net > 0 ? "success" : "neutral",
        value: formatBalance(net, currency, true, 2), detail: net === null ? "Unavailable" : net > 0 ? "Surplus" : net < 0 ? "Deficit" : "Balanced" },
    ]} />
    <CashWarning totals={data} />
    {transfers > 0 && <span className="wt-caption">Excluded from totals as transfers · {count(transfers)}</span>}
    {refunds.length > 0 && <span className="wt-caption">Refunds reduce expenses when received. Expenses can be negative.</span>}
    {undated > 0 && <span className="wt-caption">Totals include {undated} undated {undated === 1 ? "entry" : "entries"}.
      Choose an individual month to exclude undated records.</span>}
  </>;
}
