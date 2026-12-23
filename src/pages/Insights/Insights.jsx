import { useMemo } from "react";
import { ConnectedGroup } from "../../design-system/components/Controls";
import { EmptyState, FinancePage } from "../../design-system/components/Finance";
import { FinancialRow } from "../../design-system/components/FinancialRow";
import { Records } from "../../design-system/components/Records";
import TrendChart from "../../design-system/components/TrendChart";
import { PeriodSummary, usePeriod } from "../../features/money/Period";
import { savingsRate } from "../../features/money/records";
import { buildMonthlyTrendData, getMonthValueFromEntry, parseEntryDate } from "../../utils/dateFilters";
import { formatBalance } from "../../utils/formatting";

function monthlyAverage(entries, total) {
  const months = new Set(entries.map(getMonthValueFromEntry).filter(Boolean));
  return total / Math.max(1, months.size);
}

export default function InsightsPage({ incomes, expenses, currency }) {
  const data = usePeriod(incomes, expenses, "3m");
  const { income, expense, incoming, outgoing } = data;
  const trend = useMemo(() => buildMonthlyTrendData(incoming, outgoing), [incoming, outgoing]);
  const highest = outgoing.reduce((max, item) => !max || item.amount > max.amount ? item : max, null);
  const latest = outgoing.reduce((last, item) => {
    const date = parseEntryDate(item);
    return date && (!last || date > parseEntryDate(last)) ? item : last;
  }, null);
  const describe = entry => [entry.name, getMonthValueFromEntry(entry)].filter(Boolean).join(" · ");
  const money = value => formatBalance(value, currency);
  const columns = [
    { label: "Month", render: row => row.month },
    { label: "Income", numeric: true, render: row => <span className="wt-gain">{money(row.income)}</span> },
    { label: "Expenses", numeric: true, render: row => <span className="wt-loss">{money(row.expense)}</span> },
    { label: "Net", numeric: true, render: row => formatBalance(row.net, currency, true) },
    { label: "Savings rate", numeric: true, render: row => savingsRate(row.income, row.expense) },
  ];

  return (
    <FinancePage title="Insights">
      <PeriodSummary data={data} currency={currency} />
      {trend.length === 0
        ? <EmptyState icon="timeline" title="No monthly trend">Choose a period with dated records.</EmptyState>
        : <>
            <section className="wt-finance-panel">
              <h2>Monthly income and expenses</h2>
              <TrendChart data={trend} currency={currency} cashFlow
                label="Income, expenses and net cash flow by month. Values are listed in Monthly breakdown." />
            </section>
            <h2>Monthly breakdown</h2>
            <Records key={data.period} rows={[...trend].reverse()} rowKey={row => row.month}
              label="Monthly breakdown" columns={columns} />
          </>}
      {(incoming.length > 0 || outgoing.length > 0) && <>
        <h2>Period details</h2>
        <ConnectedGroup>
          <FinancialRow icon="savings" label="Savings rate" value={savingsRate(income, expense)}
            detail={income > 0 ? "Net cash flow divided by income" : "No income in this period"} />
          <FinancialRow icon="income" label="Average monthly income" tone="success"
            value={money(monthlyAverage(incoming, income))} />
          <FinancialRow icon="expense" label="Average monthly expenses" tone="error"
            value={money(monthlyAverage(outgoing, expense))} />
          {highest && <FinancialRow icon="up" label="Highest expense" detail={describe(highest)} value={money(highest.amount)} />}
          {latest && <FinancialRow icon="history" label="Latest expense" detail={describe(latest)} value={money(latest.amount)} />}
        </ConnectedGroup>
        <span className="wt-caption">Each average divides the period total by the number of months with that type of entry,
          with a minimum of one month. The chart and monthly breakdown use dated records only.</span>
      </>}
    </FinancePage>
  );
}
