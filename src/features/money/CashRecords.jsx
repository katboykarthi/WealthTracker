import { useState } from "react";
import { Button, SelectField, TextField } from "../../design-system/components/Controls";
import { EmptyState, FinancePage } from "../../design-system/components/Finance";
import { Modal } from "../../design-system/components/Modal";
import { RecordBrowser, recordSorts } from "../../design-system/components/Records";
import { getMonthValueFromEntry, formatMonthLabel, parseEntryDate } from "../../utils/dateFilters";
import { formatBalance } from "../../utils/formatting";
import { PeriodSummary, usePeriod } from "./Period";
import { buildCashRecord, incomeTypes } from "./records";
import { cashAmount, cashLabel, investmentIncome, payoutType } from "./cashFlow";
import { localDay } from "../wealth/calendar";
import { calendarDay } from "../accounts/identity";

const payoutFilter = {
  label: "Payment type", value: payoutType,
  options: [{ id: "dividend", label: "Dividends" }, { id: "interest", label: "Interest" }],
};

function PayoutSummary({ totals, currency }) {
  const show = value => value === null ? "Check amounts" : formatBalance(value, currency);
  return <section className="wt-finance-preview" aria-label="Investment income">
    <div><h2>Investment income</h2><strong>{show(totals.total)}</strong></div>
    <div>Dividends <span>{show(totals.dividends)}</span></div>
    <div>Interest <span>{show(totals.interest)}</span></div>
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

function CashForm({ record, income, cash, defaultMonth, onSave, close }) {
  const [currency, setCurrency] = useState(cash.currency);
  const [error, setError] = useState("");
  const originalMonth = record ? getMonthValueFromEntry(record) || "" : defaultMonth;
  const [month, setMonth] = useState(originalMonth);
  const [treatment, setTreatment] = useState(record?.cashTreatment ?? "standard");
  const [type, setType] = useState(record ? record.incomeType || "" : "salary");
  const today = localDay();
  const [day, setDay] = useState(record?.date || today);
  const payout = income && payoutType({ incomeType: type, cashTreatment: treatment });
  // Leave month-only rows and legacy timestamps intact on a category edit.
  const exactDate = payout && (!record || (calendarDay(record.date) && record.date.startsWith(originalMonth + "-")));
  function submit(event) {
    event.preventDefault();
    const { entry, error } = buildCashRecord({
      record, currency, ...Object.fromEntries(new FormData(event.currentTarget)), treatment, credit: income,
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
        {!record && <SelectField label="Entry currency" value={currency} onChange={event => setCurrency(event.target.value)}>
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

export default function CashRecords({ income = false, cash, onAdd, onUpdate, onDelete }) {
  const { incomes, expenses, currency } = cash;
  const [editor, setEditor] = useState(null);
  const data = usePeriod(incomes, expenses);
  const entries = income ? data.incoming : data.outgoing;
  const payouts = income && investmentIncome(entries, currency);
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
      {row.statement?.account && <span className="wt-caption">{row.statement.account}</span>}</> },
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
      {payouts && <PayoutSummary totals={payouts} currency={currency} />}
      {entries.length === 0
        ? <EmptyState icon={kind} title={"No " + kind + " entries"}>Add a record or choose another reporting period.</EmptyState>
        : <RecordBrowser key={currency + "/" + data.period + "/" + Boolean(payouts)} records={entries}
            label={title.toLowerCase()} sorts={sorts} filter={payouts ? payoutFilter : undefined}
            quickFilters={quickFilters}
            describe={row => [row.name, row.cashTreatment && cashLabel(row, income), row.date || row.month, formatBalance(cashAmount(row), currency)]
              .filter(Boolean).join(" · ")}
            rowKey={row => entries.indexOf(row)} selectionKey={row => row}
            columns={columns} onEdit={record => setEditor({ record })} onDelete={onDelete} />}
      {editor && (
        <Modal wide title={(editor.record ? "Edit " : "Add ") + kind} onDismiss={close}>
          <CashForm record={editor.record} cash={cash} income={income} close={close}
            defaultMonth={data.defaultMonth} onSave={save} />
        </Modal>
      )}
    </FinancePage>
  );
}
