import { Activity } from "../../features/money/Activity";
import { lazy, Suspense, useMemo, useState } from "react";
import { Button, ChoiceGroup, ConnectedGroup, SelectField } from "../../design-system/components/Controls";
import { EmptyState, FinancePage } from "../../design-system/components/Finance";
import { FinancialRow } from "../../design-system/components/FinancialRow";
import { Modal } from "../../design-system/components/Modal";
import { Records } from "../../design-system/components/Records";
import { SegmentedBar, SEGMENT_TONES, computeDistributionPercents } from "../../design-system/components/SegmentedBar";
import TrendChart from "../../design-system/components/TrendChart";
import { CashCurrency, CashWarning, PERIOD_RANGES, usePeriod } from "../../features/money/Period";
import { buildDistribution } from "../../features/money/distribution";
import { readableDescription } from "../../features/money/readableDescription";
import { savingsRate } from "../../features/money/records";
import { cashAmount } from "../../features/money/cashFlow";
import { buildMonthlyTrendData, getMonthValueFromEntry, parseEntryDate } from "../../utils/dateFilters";
import { formatBalance } from "../../utils/formatting";
import "../../features/money/money-compact.css";

const AssistantPanel = lazy(() => import("../../features/assistant/AssistantPanel").catch(() => ({
  default: () => <section className="wt-finance-panel"><p role="alert">AI assistant unavailable offline. Reload when connected.</p></section>,
})));

const QUICK_RANGES = [
  { id: "this_month", label: "1M" },
  { id: "3m", label: "3M" },
  { id: "6m", label: "6M" },
  { id: "12m", label: "1Y" },
  { id: "all", label: "All" },
];

function monthlyAverage(entries, total) {
  if (total === null) return null;
  const months = new Set(entries.map(getMonthValueFromEntry).filter(Boolean));
  return total / Math.max(1, months.size);
}

function DistributionList({ items, money }) {
  const percents = computeDistributionPercents(items);
  return (
    <ul className="wt-money-category-list">
      {items.map((item, index) => (
        <li key={item.key || item.label} className="wt-money-category-row">
          <span className="wt-money-category-name">
            <span
              className="wt-seg-dot"
              aria-hidden="true"
              style={{ background: item.color || SEGMENT_TONES[index % SEGMENT_TONES.length] }}
            />
            <span>{item.label}</span>
          </span>
          <span className="wt-money-category-vals">
            <span className="wt-seg-pct">{percents[index]?.label}</span>
            <strong className="money">{money(item.value)}</strong>
          </span>
        </li>
      ))}
    </ul>
  );
}

export default function InsightsPage({ isDemo = false, cash, wealth, goals, allocation, book, shortcut }) {
  const [activity, setActivity] = useState(false);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [chartExpanded, setChartExpanded] = useState(false);
  const { incomes, expenses, currency } = cash;
  const data = usePeriod(incomes, expenses, "all");
  const { income, expense, net, incoming, outgoing, earnings, purchases, refunds, transfers, undated, months, month, period, setPeriod } = data;
  const categories = useMemo(() => cash.moneyPlan?.categories ?? [], [cash.moneyPlan?.categories]);
  const totalDated = useMemo(
    () => [...incomes, ...expenses].filter(item => parseEntryDate(item)).length,
    [incomes, expenses]
  );
  const trend = useMemo(() => buildMonthlyTrendData(incoming, outgoing), [incoming, outgoing]);
  const spendingDist = useMemo(
    () => buildDistribution(purchases, { kind: "expense", categories, limit: 4 }),
    [purchases, categories]
  );
  const incomeDist = useMemo(
    () => buildDistribution(earnings, { kind: "income", limit: 4 }),
    [earnings]
  );
  const highest = expense === null ? null : purchases.reduce((max, item) =>
    !max || cashAmount(item) > cashAmount(max) ? item : max, null);
  const latest = purchases.reduce((last, item) => {
    const date = parseEntryDate(item);
    return date && (!last || date > parseEntryDate(last)) ? item : last;
  }, null);
  const describe = entry => [readableDescription(entry.name, entry.displayName).title, getMonthValueFromEntry(entry)].filter(Boolean).join(" · ");
  const money = value => formatBalance(value, currency, false, 2);
  const netTone = net === null ? undefined : net > 0 ? "wt-gain" : net < 0 ? "wt-loss" : undefined;
  const columns = [
    { label: "Month", render: row => row.month },
    { label: "Income", numeric: true, render: row => <span className="wt-gain">{money(row.income)}</span> },
    { label: "Expenses", numeric: true, render: row => <span className="wt-loss">{money(row.expense)}</span> },
    { label: "Net", numeric: true, render: row => formatBalance(row.net, currency, true, 2) },
    { label: "Savings rate", numeric: true, render: row => savingsRate(row.income, row.expense) },
  ];

  if (activity) return <FinancePage title="Money activity"
    action={<Button variant="tonal" onClick={() => setActivity(false)}>Back to insights</Button>}>
    <Activity cash={cash} book={book} shortcut={shortcut} />
  </FinancePage>;

  return (
    <FinancePage title="Insights" hideTitle action={
      <div className="wt-form-actions">
        <Button variant="tonal" icon="info" onClick={() => setAssistantOpen(open => !open)}>
          {assistantOpen ? "Hide AI assistant" : "AI assistant"}
        </Button>
        {shortcut && <Button onClick={() => setActivity(true)}>Explore activity</Button>}
      </div>
    }>
      {assistantOpen && (
        <Suspense fallback={<div role="status" className="wt-finance-panel">Loading AI assistant…</div>}>
          <AssistantPanel isDemo={isDemo} wealth={wealth} cash={cash} goals={goals} allocation={allocation} />
        </Suspense>
      )}

      <div className="wt-money-controls">
        <SelectField label="Reporting period" value={period} onChange={event => setPeriod(event.target.value)}>
          <optgroup label="Date ranges">
            {PERIOD_RANGES.map(([key, name]) => <option key={key} value={key}>{name}</option>)}
          </optgroup>
          <optgroup label="Individual months">
            {month && !months.some(option => option.value === period) && <option value={period}>{period}</option>}
            {months.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
          </optgroup>
        </SelectField>
        <CashCurrency cash={cash} />
      </div>

      <section className="wt-money-hero" aria-label="Cash flow overview">
        <div className="wt-money-hero-head">
          <span className="wt-money-hero-label">Net cash flow</span>
          <span className="wt-caption">{net === null ? "Incomplete totals" : net > 0 ? "Surplus" : net < 0 ? "Deficit" : "Balanced"}</span>
        </div>
        <p className={"wt-money-hero-value money" + (netTone ? " " + netTone : "")}>
          {formatBalance(net, currency, true, 2)}
        </p>
        <div className="wt-insights-kpis">
          <div className="wt-insights-kpi">
            <span className="wt-insights-kpi-label">Income</span>
            <strong className="wt-insights-kpi-value wt-gain money">{money(income)}</strong>
          </div>
          <div className="wt-insights-kpi">
            <span className="wt-insights-kpi-label">Expenses</span>
            <strong className="wt-insights-kpi-value wt-loss money">{money(expense)}</strong>
          </div>
          <div className="wt-insights-kpi">
            <span className="wt-insights-kpi-label">Savings</span>
            <strong className="wt-insights-kpi-value tabular-nums">{savingsRate(income, expense)}</strong>
          </div>
        </div>
        <div className="wt-money-notices">
          <CashWarning totals={data} />
          {transfers > 0 && <span className="wt-caption">Excluded from totals as transfers · {transfers} {transfers === 1 ? "entry" : "entries"}</span>}
          {refunds.length > 0 && <span className="wt-caption">Refunds reduce expenses when received. Expenses can be negative.</span>}
          {undated > 0 && <span className="wt-caption">Totals include {undated} undated {undated === 1 ? "entry" : "entries"}. Choose an individual month to exclude undated records.</span>}
        </div>
      </section>

      {trend.length === 0 ? (
        <EmptyState icon="timeline" title="No monthly trend">
          <span>{period !== "all" && totalDated > 0
            ? "No dated records fall in the selected period."
            : "Add dated income or expense records to view trends."}</span>
          {period !== "all" && totalDated > 0 && (
            <Button variant="tonal" onClick={() => setPeriod("all")}>Show all time</Button>
          )}
        </EmptyState>
      ) : (
        <section className="wt-finance-panel">
          <div className="wt-money-chart-head">
            <h2>Monthly cash flow</h2>
            <Button variant="text" onClick={() => setChartExpanded(true)}>Expand chart</Button>
          </div>
          {trend.some(row => row.net === null)
            ? <span className="wt-caption">Check the missing totals in Monthly breakdown to restore the chart.</span>
            : <TrendChart data={trend} currency={currency} cashFlow height={176}
                label="Income, expenses and net cash flow by month. Values are listed in Monthly breakdown." />}
          <div className="wt-money-range-bar">
            <ChoiceGroup
              label="Chart period"
              variant="tonal"
              options={QUICK_RANGES}
              value={QUICK_RANGES.some(item => item.id === period) ? period : ""}
              onChange={setPeriod}
            />
          </div>
        </section>
      )}

      {spendingDist.length > 0 && (
        <section className="wt-finance-panel" aria-label="Spending by category">
          <div className="wt-money-chart-head">
            <h2>Spending by category</h2>
            <span className="wt-caption">{purchases.length} {purchases.length === 1 ? "entry" : "entries"}</span>
          </div>
          <SegmentedBar items={spendingDist} label="Spending distribution" showLegend={false} />
          <DistributionList items={spendingDist} money={money} />
        </section>
      )}

      {trend.length > 0 && (
        <details className="wt-money-accordion">
          <summary><span>Monthly breakdown</span><span className="wt-caption">{trend.length} {trend.length === 1 ? "month" : "months"}</span></summary>
          <div className="wt-money-accordion-body">
            <Records key={currency + "/" + period} rows={[...trend].reverse()} rowKey={row => row.month}
              label="Monthly breakdown" columns={columns} />
          </div>
        </details>
      )}

      {incomeDist.length > 0 && (
        <details className="wt-money-accordion">
          <summary><span>Income sources</span><span className="wt-caption">{earnings.length} {earnings.length === 1 ? "entry" : "entries"}</span></summary>
          <div className="wt-money-accordion-body">
            <SegmentedBar items={incomeDist} label="Income source distribution" showLegend={false} />
            <DistributionList items={incomeDist} money={money} />
          </div>
        </details>
      )}

      {(incoming.length > 0 || outgoing.length > 0) && (
        <details className="wt-money-accordion">
          <summary><span>Averages & highlights</span></summary>
          <div className="wt-money-accordion-body">
            <ConnectedGroup>
              <FinancialRow icon="savings" label="Savings rate" value={savingsRate(income, expense)}
                detail={net === null ? "Incomplete totals" : income > 0 ? "Net cash flow divided by income" : "No income in this period"} />
              <FinancialRow icon="income" label="Average monthly income" tone="success"
                value={money(monthlyAverage(earnings, income))} />
              <FinancialRow icon="expense" label="Average monthly expenses" tone="error"
                value={money(monthlyAverage([...purchases, ...refunds], expense))} />
              {highest && <FinancialRow icon="up" label="Highest expense" detail={describe(highest)} value={money(cashAmount(highest))} />}
              {latest && <FinancialRow icon="history" label="Latest expense" detail={describe(latest)} value={money(cashAmount(latest))} />}
            </ConnectedGroup>
            <span className="wt-caption">Each average divides the period total by the number of months with that type of entry,
              with a minimum of one month. The chart and monthly breakdown use dated records only.</span>
          </div>
        </details>
      )}

      {chartExpanded && trend.length > 0 && !trend.some(row => row.net === null) && (
        <Modal wide title="Monthly cash flow" onDismiss={() => setChartExpanded(false)}>
          <TrendChart data={trend} currency={currency} cashFlow height={340}
            label="Expanded monthly income, expenses and net cash flow chart." />
          <div className="wt-money-range-bar">
            <ChoiceGroup
              label="Expanded chart period"
              variant="tonal"
              options={QUICK_RANGES}
              value={QUICK_RANGES.some(item => item.id === period) ? period : ""}
              onChange={setPeriod}
            />
          </div>
        </Modal>
      )}
    </FinancePage>
  );
}
