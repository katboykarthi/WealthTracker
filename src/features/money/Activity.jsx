import { useMemo, useRef, useState } from "react";
import { UnifiedActivityPanel } from "../../workflow-ui/activity-insights/UnifiedActivityPanel";
import { QuickActionsBar } from "../../workflow-ui/activity-insights/QuickActionsBar";
import { SpendingDrilldownPanel } from "../../workflow-ui/activity-insights/SpendingDrilldownPanel";
import { Checkbox } from "../../design-system/components/Checkbox";
import { Button, SelectField } from "../../design-system/components/Controls";
import { Modal } from "../../design-system/components/Modal";
import TrendChart from "../../design-system/components/TrendChart";
import { Records } from "../../design-system/components/Records";
import { formatBalance } from "../../utils/formatting";
import { activityReport, activityRows, filterActivity, spending, totalsFor } from "./activityData";
import { downloadReport } from "./ReportExport";
import { CashCurrency } from "./Period";
import { statementPairs } from "./statementPairs";
import { StatementPairReview } from "./StatementPairReview";

function ActivityExport({ report, close }) {
  const [consent, setConsent] = useState(false);
  function download() {
    if (!consent) return;
    downloadReport(report, "wealthtracker-activity.json");
    close();
  }
  return <Modal title="Export filtered activity" onDismiss={close} actions={<>
      <Button variant="text" onClick={close}>Cancel</Button>
      <Button disabled={!consent} onClick={download}>Download activity</Button>
    </>}>
      <div className="wt-form">
        <strong>{report.transactions.length} matching {report.transactions.length === 1 ? "record" : "records"} / {report.currency}</strong>
        <span>This local JSON file includes all filtered results, regardless of checkbox selection.
          Transfers include both currencies. Notes and bank reference fields are omitted.</span>
        {report.transactions.some(row => row.amountMinor === null) &&
          <span>Amounts that need review appear as null in the file.</span>}
        <Checkbox checked={consent} onChange={setConsent}>Include private names, dates, categories, accounts and amounts</Checkbox>
      </div>
    </Modal>;
}

function Comparison({ rows, period, money, currency }) {
  const groups = new Map();
  for (const row of rows) {
    if (!row.month || row.kind === "transfer") continue;
    if (!groups.has(row.month)) groups.set(row.month, []);
    groups.get(row.month).push(row);
  }
  const data = [...groups].reverse().map(([month, items]) => ({ month, ...totalsFor(items) }));
  const current = period || data.at(-1)?.month;
  if (!current) return null;
  const [year, number] = current.split("-").map(Number);
  const previous = number === 1 ? year - 1 + "-12" : year + "-" + String(number - 1).padStart(2, "0");
  const before = data.find(row => row.month === previous)?.expense;
  const after = data.find(row => row.month === current)?.expense;
  const change = before > 0 && Number.isFinite(after) ? ((after - before) / before * 100).toFixed(1) + "%" : "Unavailable";
  const visible = period ? data.filter(row => [period, previous].includes(row.month)) : data;
  return <section className="wt-finance-panel">
    <h2>Monthly comparison</h2>
    <p>Net spending change for {current} against {previous} / {change}. Dated cash only, with the same search and filters.</p>
    {visible.length > 0 && <>
      {visible.every(row => row.net !== null) && <TrendChart data={visible} currency={currency} cashFlow
        label="Filtered monthly cash flow. Values follow in the monthly comparison table." />}
      <Records label="Monthly comparison" rows={visible} rowKey={row => row.month}
        columns={[{ label: "Month", render: row => row.month },
          ...["income", "expense", "net"].map(key => ({ label: key, numeric: true, render: row => money(row[key]) }))]} />
    </>}
  </section>;
}

function BatchCategory({ marked, cash, categories, clear }) {
  const [target, setTarget] = useState("");
  const [review, setReview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function apply() {
    if (busy) return;
    setBusy(true);
    try {
      await cash.savePlan({ type: "assign", assignments: marked.map(row => ({ key: row.id, categoryId: target })) });
      clear();
    } catch (failure) {
      setError(failure.code === "plan-stale" ? failure.message : "Save unconfirmed. Retry or reload to verify.");
    } finally {
      setBusy(false);
    }
  }
  return <section className="wt-finance-panel">
    <SelectField label="Category for selection" value={target} onChange={event => setTarget(event.target.value)}>
      <option value="">Choose category</option>
      {categories.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
    </SelectField>
    <Button disabled={!target} onClick={() => setReview(true)}>Review selection ({marked.length})</Button>
    <Button variant="text" onClick={clear}>Clear checked entries</Button>
    {review && <Modal title={"Assign to " + categories.find(item => item.id === target).name}
      onDismiss={busy ? undefined : () => setReview(false)}>
      {marked.map(row => <p key={row.id}>{row.name} / {row.kindLabel} / {row.dateLabel} / {row.amountLabel}</p>)}
      {error && <p role="alert">{error}</p>}
      <Button disabled={busy} variant="text" onClick={() => setReview(false)}>Cancel</Button>
      <Button disabled={busy} onClick={apply}>Confirm assignment</Button>
    </Modal>}
  </section>;
}

export function Activity({ cash, book, shortcut }) {
  const [filters, setFilters] = useState({});
  const [detail, setDetail] = useState(null);
  const [report, setReport] = useState(null);
  const [selected, setSelected] = useState(null);
  const [selection, setSelection] = useState(null);
  const [action, setAction] = useState(null);
  const trigger = useRef(null);
  const source = useMemo(() => {
    try { return activityRows(cash, book); } catch { return null; }
  }, [cash, book]);
  const pairs = useMemo(() => {
    if (!cash.savePlan || cash.currency !== "INR" || !cash.allExpenses.some(row => row?.statement)) return new Map();
    try {
      return statementPairs({ expenses: cash.allExpenses, incomes: cash.allIncomes,
        accountBook: book, liabilities: cash.liabilities });
    } catch { return new Map(); }
  }, [cash.allExpenses, cash.allIncomes, cash.liabilities, cash.savePlan, cash.currency, book]);
  if (!source) return <p role="alert">Activity unavailable. Check your account history.</p>;
  const { accounts, rows } = source;
  const filtered = filterActivity(rows, filters).map(row => pairs.has(row.entry)
    ? { ...row, kindLabel: row.kindLabel + " · Possible transfer" } : row);
  const totals = totalsFor(filtered);
  const breakdown = spending(filtered, cash.currency);
  const money = value => value === null ? "Review amounts" : formatBalance(value, cash.currency);
  const periods = [...new Set(rows.map(row => row.month).filter(Boolean))].map(id => ({ id, label: id }));
  const active = accounts.filter(row => !row.archived);
  const categories = cash.moneyPlan.categories;
  const options = [{ id: "__none", name: "Unlinked" }, ...accounts];
  const valid = selection && selection.filters === filters && selection.cash.currency === cash.currency &&
    ["allIncomes", "allExpenses", "moneyPlan"].every(key => selection.cash[key] === cash[key]) && selection.book === book;
  const chosen = valid ? selection.ids : new Set();
  const marked = filtered.filter(row => chosen.has(row.id));
  const direction = row => row.kind === "income" ? "income" : "expense";
  const targetKind = marked.length ? direction(marked[0]) : null;
  function toggle(row, checked) {
    const ids = new Set(chosen);
    if (checked) ids.add(row.id);
    else ids.delete(row.id);
    setSelection(ids.size ? { ids, cash, filters, book } : null);
  }
  function change(field, value) {
    setSelected(null);
    setFilters({ ...filters, [field]: value });
  }
  function back() {
    setAction(null);
    requestAnimationFrame(() => trigger.current?.focus());
  }
  const chips = Object.entries(filters).filter(([key, value]) => key !== "query" && value && value !== "all")
    .map(([id, value]) => ({ id, label: id === "accountId" ? options.find(row => row.id === value)?.name || "Account"
      : id === "categoryId" ? categories.find(row => row.id === value)?.name || "Uncategorized" : value }));
  return <>
    {action && <>
      <Button variant="tonal" onClick={back}>Return to activity</Button>
      {shortcut(action, back)}
    </>}
    <div hidden={Boolean(action)}>
      <QuickActionsBar actions={[
        { id: "expenses", label: "Log expense", icon: "expense" },
        { id: "income", label: "Log income", icon: "income" },
        { id: "accounts", label: "Transfer", icon: "compare", disabled: active.length < 2 },
        { id: "import", label: "Import statement", icon: "upload" },
      ]} onAction={id => { trigger.current = document.activeElement; setAction(id); }} />
      <CashCurrency cash={cash} />
      <p>Account transfers appear once by debit month. Imported transfer entries appear separately and do not change cash flow.</p>
      {marked.length > 0 && <BatchCategory key={JSON.stringify([...chosen])} marked={marked} cash={cash}
        categories={categories.filter(item => !item.archived && item.kind === targetKind)}
        clear={() => setSelection(null)} />}
      <UnifiedActivityPanel selectionControl={row => !row.ambiguous && !row.categoryId && row.kind !== "transfer" &&
        categories.some(item => !item.archived && item.kind === direction(row)) &&
        <Checkbox label={"Select " + row.name} checked={chosen.has(row.id)}
          disabled={Boolean(targetKind && targetKind !== direction(row))} onChange={checked => toggle(row, checked)} />}
        rows={filtered} totalRecords={rows.length} filters={filters} activeChips={chips}
        onExport={() => setReport(activityReport(filtered, cash.currency))}
        periods={[{ id: "", label: "All months" }, ...periods]} accounts={options} categories={categories}
        onChangeFilter={change} onRemoveChip={id => change(id, "")}
        onClearFilters={() => { setFilters({}); setSelected(null); }}
        onSelectRow={id => setDetail(filtered.find(row => row.id === id))}
        totals={{ incomeLabel: money(totals.income), expenseLabel: money(totals.expense), netLabel: money(totals.net),
          excludedTransfersLabel: String(filtered.filter(row => row.kind === "transfer").length) }} />
      {report && <ActivityExport report={report} close={() => setReport(null)} />}
      {detail && <Modal title={detail.name} onDismiss={() => setDetail(null)}>
        <p>{detail.kindLabel} / {detail.dateLabel} / {detail.amountLabel}</p>
        <p>{detail.accountName || (detail.unlinked && "Unlinked")} {detail.categoryName}</p>
        {detail.note && <p>{detail.note}</p>}
        {detail.reference && <p>Reference {detail.reference}</p>}
        {detail.credit && <p>Credit date {detail.credit}</p>}
        {detail.reversal && <p>Reversed on {detail.reversal}</p>}
        {detail.ambiguous && <p>Missing or repeated identifier. Review the original entry.</p>}
        {pairs.has(detail.entry) && <StatementPairReview entry={detail.entry} choices={Array.from(pairs.get(detail.entry)())} save={cash.savePlan}
          close={() => setDetail(null)} />}
        <Button onClick={() => setDetail(null)}>Back to results</Button>
      </Modal>}
      <SpendingDrilldownPanel {...breakdown} currency={cash.currency} periodLabel={filters.period || "All months"}
        selectedCategory={breakdown.categories.find(cat => cat.categoryId === selected)}
        onSelectCategory={setSelected} onClearSelection={() => setSelected(null)} />
      <Comparison rows={filterActivity(rows, { ...filters, period: "" })} period={filters.period}
        money={money} currency={cash.currency} />
    </div>
  </>;
}
