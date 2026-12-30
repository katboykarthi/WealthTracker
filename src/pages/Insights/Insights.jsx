import { Activity } from "../../features/money/Activity";
import { lazy, Suspense, useMemo, useState } from "react";
import { Button, ConnectedGroup } from "../../design-system/components/Controls";
import { EmptyState, FinancePage } from "../../design-system/components/Finance";
import { FinancialRow } from "../../design-system/components/FinancialRow";
import { Records } from "../../design-system/components/Records";
import TrendChart from "../../design-system/components/TrendChart";
import { PeriodSummary, usePeriod } from "../../features/money/Period";
import { savingsRate } from "../../features/money/records";
import { cashAmount } from "../../features/money/cashFlow";
import { buildMonthlyTrendData, getMonthValueFromEntry, parseEntryDate } from "../../utils/dateFilters";
import { formatBalance } from "../../utils/formatting";

const AssistantPanel = lazy(() => import("../../features/assistant/AssistantPanel").catch(() => ({
  default: () => <section className="wt-finance-panel"><p role="alert">AI assistant unavailable offline. Reload when connected.</p></section>,
})));

function monthlyAverage(entries, total) {
  if (total === null) return null;
  const months = new Set(entries.map(getMonthValueFromEntry).filter(Boolean));
  return total / Math.max(1, months.size);
}

export default function InsightsPage({ cash, wealth, goals, allocation, book, shortcut }) {
  const [activity, setActivity] = useState(false);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const { incomes, expenses, currency } = cash;
  const data = usePeriod(incomes, expenses, "3m");
  const { income, expense, incoming, outgoing, earnings, purchases, refunds } = data;
  const totalDated = useMemo(
    () => [...incomes, ...expenses].filter(item => parseEntryDate(item)).length,
    [incomes, expenses]
  );
  const trend = useMemo(() => buildMonthlyTrendData(incoming, outgoing), [incoming, outgoing]);
  const highest = expense === null ? null : purchases.reduce((max, item) =>
    !max || cashAmount(item) > cashAmount(max) ? item : max, null);
  const latest = purchases.reduce((last, item) => {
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

  if (activity) return <FinancePage title="Money activity"
    action={<Button variant="tonal" onClick={() => setActivity(false)}>Back to insights</Button>}>
    <Activity cash={cash} book={book} shortcut={shortcut} />
  </FinancePage>;
  return (
    <FinancePage title="Insights" action={
      <div className="wt-form-actions">
        {shortcut && <Button variant="tonal" onClick={() => setActivity(true)}>Explore activity</Button>}
        <Button variant="tonal" icon="info" onClick={() => setAssistantOpen(open => !open)}>
          {assistantOpen ? "Hide AI assistant" : "AI assistant"}
        </Button>
      </div>
    }>
      {assistantOpen && (
        <Suspense fallback={<div role="status" className="wt-finance-panel">Loading AI assistant…</div>}>
          <AssistantPanel wealth={wealth} cash={cash} goals={goals} allocation={allocation} />
        </Suspense>
      )}
      <PeriodSummary data={data} cash={cash} />
      {trend.length === 0
        ? <EmptyState icon="timeline" title="No monthly trend">
            <span>{data.period !== "all" && totalDated > 0
              ? "No dated records fall in the selected period."
              : "Add dated income or expense records to view trends."}</span>
            {data.period !== "all" && totalDated > 0 && (
              <Button variant="tonal" onClick={() => data.setPeriod("all")}>Show all time</Button>
            )}
          </EmptyState>
        : <>
            <section className="wt-finance-panel">
              <h2>Monthly income and expenses</h2>
              {trend.some(row => row.net === null)
                ? <span className="wt-caption">Check the missing totals in Monthly breakdown to restore the chart.</span>
                : <TrendChart data={trend} currency={currency} cashFlow
                    label="Income, expenses and net cash flow by month. Values are listed in Monthly breakdown." />}
            </section>
            <h2>Monthly breakdown</h2>
            <Records key={currency + "/" + data.period} rows={[...trend].reverse()} rowKey={row => row.month}
              label="Monthly breakdown" columns={columns} />
          </>}
      {(incoming.length > 0 || outgoing.length > 0) && <>
        <h2>Period details</h2>
        <ConnectedGroup>
          <FinancialRow icon="savings" label="Savings rate" value={savingsRate(income, expense)}
            detail={data.net === null ? "Incomplete totals" : income > 0 ? "Net cash flow divided by income" : "No income in this period"} />
          <FinancialRow icon="income" label="Average monthly income" tone="success"
            value={money(monthlyAverage(earnings, income))} />
          <FinancialRow icon="expense" label="Average monthly expenses" tone="error"
            value={money(monthlyAverage([...purchases, ...refunds], expense))} />
          {highest && <FinancialRow icon="up" label="Highest expense" detail={describe(highest)} value={money(cashAmount(highest))} />}
          {latest && <FinancialRow icon="history" label="Latest expense" detail={describe(latest)} value={money(cashAmount(latest))} />}
        </ConnectedGroup>
        <span className="wt-caption">Each average divides the period total by the number of months with that type of entry,
          with a minimum of one month. The chart and monthly breakdown use dated records only.</span>
      </>}
    </FinancePage>
  );
}
