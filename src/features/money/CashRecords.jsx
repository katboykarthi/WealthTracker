import { useState } from "react";
import { Button, Progress, SelectField, TextField } from "../../design-system/components/Controls";
import { EmptyState, FinancePage } from "../../design-system/components/Finance";
import { Modal } from "../../design-system/components/Modal";
import { RecordBrowser, recordSorts } from "../../design-system/components/Records";
import { getMonthValueFromEntry, formatMonthLabel, parseEntryDate } from "../../utils/dateFilters";
import { formatBalance } from "../../utils/formatting";
import { PeriodSummary, usePeriod } from "./Period";
import { buildCashRecord, incomeTypes, payoutMonths } from "./records";
import { dividendStocks, matchesDividend } from "./dividends";
import { cashAmount, cashLabel, investmentIncome, payoutType } from "./cashFlow";
import { localDay } from "../wealth/calendar";
import { calendarDay } from "../accounts/identity";

function statementLabel({ statement }) {
  if (!statement) return "";
  return [statement.account, statement.reference && "Ref " + statement.reference].filter(Boolean).join(" / ");
}

const payoutFilter = {
  label: "Payment type", value: payoutType,
  options: [{ id: "dividend", label: "Dividends" }, { id: "interest", label: "Interest" }],
};

function PayoutSummary({ totals, currency, entries, income }) {
  const show = value => value === null ? "Check amounts" : formatBalance(value, currency);
  const months = payoutMonths(entries, currency);
  const peak = months.reduce((max, row) => Math.max(max, row.total || 0), 0);
  return <section className="wt-finance-preview" aria-label="Investment income">
    <div><h2>Investment income</h2><strong>{show(totals.total)}</strong></div>
    <div>Dividends <span>{show(totals.dividends)}</span></div>
    <div>Interest <span>{show(totals.interest)}</span></div>
    {income > 0 && totals.total != null &&
      <span className="wt-caption">{(totals.total * 100 / income).toFixed(1)}% of income for this period</span>}
    <details>
      <summary className="wt-history-toggle">Monthly breakdown</summary>
      <span className="wt-caption">Months with payments, compared with the highest total shown.</span>
      {months.map(row => {
        const label = row.month ? formatMonthLabel(row.month) : "Undated";
        return <div className="wt-finance-preview" key={row.month}>
          <div>{label}<strong>{show(row.total)}</strong></div>
          {peak > 0 && row.total !== null && <Progress label={label + " relative to peak"} value={100 * row.total / peak} />}
          <div>Dividends <span>{show(row.dividends)}</span></div>
          <div>Interest <span>{show(row.interest)}</span></div>
        </div>;
      })}
    </details>
    <details>
      <summary className="wt-history-toggle">View by source ({totals.sources.length})</summary>
      <div className="wt-finance-preview">
        {totals.sources.map(row => <div key={row.name}>
          <span>{row.name} · {row.count} {row.count === 1 ? "payment" : "payments"}</span>
          <span>{show(row.amount)}</span>
        </div>)}
      </div>
    </details>
    <span className="wt-caption">Included in income for this period.</span>
  </section>;
}

const sorts = recordSorts(cashAmount, [
  { label: "Newest first", compare: (a, b) => parseEntryDate(b) - parseEntryDate(a) },
  { label: "Oldest first", compare: (a, b) => parseEntryDate(a) - parseEntryDate(b) },
]);

const quickFilters = [
  { id: "transfer", label: "Transfers", icon: "money", matches: row => row.cashTreatment === "transfer" },
  { id: "refund", label: "Refunds", matches: row => row.cashTreatment === "refund" },
  { id: "imported", label: "Imported", icon: "history", matches: row => Boolean(row.statement) },
  { id: "undated", label: "Missing date", icon: "calendar", matches: row => !parseEntryDate(row) },
  { id: "invalid", label: "Check amounts", matches: row => cashAmount(row) === null },
];

function CashForm({ record, income, cash, defaultMonth, onSave, close, holdings }) {
  const [currency, setCurrency] = useState(cash.currency);
  const [error, setError] = useState("");
  const originalMonth = record ? getMonthValueFromEntry(record) || "" : defaultMonth;
  const [month, setMonth] = useState(originalMonth);
  const [treatment, setTreatment] = useState(record?.cashTreatment ?? "standard");
  const [type, setType] = useState(record ? record.incomeType || "" : "salary");
  const today = localDay();
  const [day, setDay] = useState(record?.date || today);
  const [link, setLink] = useState(record?.linkedAssetId ?? null);
  const stocks = dividendStocks(holdings, currency);
  const payout = income && payoutType({ incomeType: type, cashTreatment: treatment });
  // Leave month-only rows and legacy timestamps intact on a category edit.
  const exactDate = payout && (!record || (calendarDay(record.date) && record.date.startsWith(originalMonth + "-")));
  function submit(event) {
    event.preventDefault();
    const { entry, error } = buildCashRecord({
      record, currency, ...Object.fromEntries(new FormData(event.currentTarget)), treatment, credit: income,
      holdings, linkedAssetId: payout === "dividend" ? link : null,
    });
    if (error) return setError(error);
    onSave(entry);
  }
  return (
    <form className="wt-form" onSubmit={submit}>
      <TextField label={income ? "Income source" : "Expense name"} name="name" required
        defaultValue={record?.name} maxLength={255} />
      <SelectField label="Include in reports as" value={treatment} onChange={event => setTreatment(event.target.value)}>
        <option value="standard">{income ? "Income" : "Expense"}</option>
        <option value="transfer">Transfer between my accounts</option>
        {income && <option value="refund">Expense refund</option>}
      </SelectField>
      {treatment === "transfer" && <span className="wt-caption">
        Excludes this entry from income and spending. Mark the other side separately if recorded.
        This does not move money or change account balances.
      </span>}
      {treatment === "refund" && <span className="wt-caption">
        Reduces expenses in the month received. The original purchase stays unchanged.
      </span>}
      {income && (
        <SelectField label="Income type" name="incomeType" value={type} onChange={event => setType(event.target.value)}
          disabled={treatment !== "standard"}>
          {!incomeTypes.some(([id]) => id === type) && <option value={type}>{type || "Unspecified"}</option>}
          {incomeTypes.map(([id, label]) => <option value={id} key={id}>{label}</option>)}
        </SelectField>
      )}
      <div className="wt-form-row">
        {!record && <SelectField label="Entry currency" value={currency} onChange={event => {
          setCurrency(event.target.value);
          setLink(null);
        }}>
          {cash.units.map(code => <option key={code}>{code}</option>)}
        </SelectField>}
        <TextField label={"Amount (" + currency + ")"} name="amount" inputMode="decimal"
          required defaultValue={record?.amount} placeholder="0.00" />
        {exactDate ? <TextField label="Payment date" type="date" name="paidOn" required
          max={record?.date > today ? record.date : today}
          value={!month ? "" : day.startsWith(month + "-") ? day : month + "-01"}
          onChange={event => { setDay(event.target.value); setMonth(event.target.value.slice(0, 7)); }} />
        : <TextField label="Month" type="month" name="month" value={month}
          required={Boolean(originalMonth)} onChange={event => setMonth(event.target.value)}
          hint={record && month !== originalMonth ? "Moving the entry sets its date to the first of this month." : undefined} />}
      </div>
      {payout === "dividend" && exactDate && (stocks.size > 0 || link != null) && <>
        <SelectField label="Stock for returns (optional)" value={JSON.stringify(link)}
          onChange={event => setLink(JSON.parse(event.target.value))}>
          <option value="null">Unlinked</option>
          {link != null && !stocks.has(link) && <option value={JSON.stringify(link)} disabled>Stock unavailable</option>}
          {[...stocks].map(([id, stock]) => <option key={JSON.stringify(id)} value={JSON.stringify(id)}>
            {stock.name} · {stock.trades[0].date}
          </option>)}
        </SelectField>
        <span className="wt-caption">Include this payment in the stock’s returns from its first purchase date.</span>
      </>}
      {payout && <span className="wt-caption">Enter the amount received. If it’s on a statement you imported,
        edit that income entry instead. Use Accounts → Link record to update a balance.</span>}
      <TextField label="Notes (optional)" name="notes" defaultValue={record?.notes} maxLength={255} />
      {error && <span role="alert" className="wt-loss">{error}</span>}
      <div className="wt-form-actions">
        <Button variant="text" onClick={close}>Cancel</Button>
        <Button type="submit">{record ? "Save changes" : income ? "Save income" : "Save expense"}</Button>
      </div>
    </form>
  );
}

export default function CashRecords({ income = false, cash, onAdd, onUpdate, onDelete, holdings = [] }) {
  const { incomes, expenses, currency } = cash;
  const [editor, setEditor] = useState(null);
  const data = usePeriod(incomes, expenses);
  const entries = income ? data.incoming : data.outgoing;
  const payouts = income && investmentIncome(entries, currency);
  const stocks = dividendStocks(holdings, currency);
  const kind = income ? "income" : "expense";
  const title = income ? "Income" : "Expenses";
  const close = () => setEditor(null);
  function save(entry) {
    if (editor.record) onUpdate(entry, editor.record);
    else {
      onAdd(entry);
      cash.setCurrency(entry.currency);
    }
    close();
  }

  const columns = [
    { label: income ? "Source" : "Expense", render: row => <>{row.name}
      {row.cashTreatment || income ? <span className="wt-caption">{row.cashTreatment && row.cashTreatment !== "standard"
        ? cashLabel(row, income) : incomeTypes.find(([id]) => id === row.incomeType)?.[1] || "Income"}</span> : null}
      {payoutType(row) === "dividend" && row.linkedAssetId != null && <span className="wt-caption">
        {matchesDividend(row, stocks.get(row.linkedAssetId)) ? "Linked to " + stocks.get(row.linkedAssetId).name : "Check stock link"}
      </span>}
      {row.statement && <span className="wt-caption">{statementLabel(row)}</span>}</> },
    { label: "Amount", numeric: true, render: row => <span className={row.cashTreatment ? undefined : income ? "wt-gain" : "wt-loss"}>
      {cashAmount(row) === null ? "Check amount" : formatBalance(cashAmount(row), currency)}</span> },
    { label: "Period", render: row => {
      const month = getMonthValueFromEntry(row);
      if (!month) return "Undated";
      return row.date?.startsWith?.(month + "-") ? row.date.slice(0, 10) : formatMonthLabel(month);
    } },
    { label: "Notes", render: row => row.notes || "—" },
  ];

  return (
    <FinancePage title={title} action={<Button icon="add" onClick={() => setEditor({})}>Add {kind}</Button>}>
      <PeriodSummary data={data} cash={cash} />
      {payouts && <PayoutSummary totals={payouts} currency={currency} entries={entries} income={data.income} />}
      {entries.length === 0
        ? <EmptyState icon={kind} title={"No " + kind + " entries"}>Add a record or choose another reporting period.</EmptyState>
        : <RecordBrowser key={currency + "/" + data.period + "/" + Boolean(payouts)} records={entries}
            label={title.toLowerCase()} sorts={sorts} filter={payouts ? payoutFilter : undefined}
            quickFilters={quickFilters}
            describe={row => [row.name, statementLabel(row), row.cashTreatment && cashLabel(row, income), row.date || row.month, formatBalance(cashAmount(row), currency)]
              .filter(Boolean).join(" · ")}
            rowKey={row => entries.indexOf(row)} selectionKey={row => row}
            columns={columns} onEdit={record => setEditor({ record })} onDelete={onDelete} />}
      {editor && (
        <Modal wide title={(editor.record ? "Edit " : "Add ") + kind} onDismiss={close}>
          <CashForm record={editor.record} cash={cash} income={income} close={close} holdings={holdings}
            defaultMonth={data.defaultMonth} onSave={save} />
        </Modal>
      )}
    </FinancePage>
  );
}
