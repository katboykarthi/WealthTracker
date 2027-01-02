import { CategoryLimits } from "../money/CategoryLimits";
import { CashComparison } from "./CashComparison";
import { AccountListPanel } from "../../workflow-ui/accounts/AccountListPanel";
import { TransferCorrectionDialog } from "./TransferCorrectionDialog";
import { TransferHistoryList } from "../../workflow-ui/transfers/TransferHistoryList";
import { canReceive } from "../imports/statementPosting";
import AccountSetupForm from "./AccountSetupForm";
import { bankDetails, bankEvent } from "./bankAccount";
import { useMemo, useRef, useState } from "react";
import { CURRENCIES } from "../../constants";
import { Button, Progress, SelectField, TextField } from "../../design-system/components/Controls";
import { EmptyState, FinancePage } from "../../design-system/components/Finance";
import { Modal } from "../../design-system/components/Modal";
import { TabList } from "../../design-system/components/Tabs";
import { useTheme } from "../../design-system/theme/ThemeProvider";
import { cashTotals, cashUnit } from "../money/cashFlow";
import "../money/money-compact.css";
import StatementExport from "./StatementExport";
import ReportExport from "../money/ReportExport";
import { getMonthValueFromEntry } from "../../utils/dateFilters";
import { localDay } from "../wealth/calendar";
import { frequencies } from "../money/occurrences";
import { accountStatement, availableCash, cashLabels, displayAccount as display, earliestReversalDay, historyMonth, matchesSource, minor, monthlyTemplates, pendingTotals, planMonthEnd, readBook, recurringDate, scales, statementPreview, types } from "./book";
import { conversion, currencyBalances, quote } from "./fx";

const titles = {
  open: "Add account", edit: "Edit account", archive: "Archive", reopen: "Reopen",
  check: "Reconcile", transfer: "Transfer", adjust: "Adjustment", link: "Link record", undo: "Reverse entry",
  budget: "Set budget", template: "New recurring template", stop: "Stop template", repeat: "Post this month",
  skipWeek: "Skip this date?",
};

function TransferPreview({ account, destination, sent, received = sent }) {
  try {
    const debit = minor(sent, account.currency);
    const credit = minor(received, destination.currency);
    if (debit <= 0 || credit <= 0) return null;
    return <span role="status" className="wt-caption">
      After transfer: {account.name} <span className="money">{display(account.balance - debit, account.currency)}</span>
      {" / "}{destination.name} <span className="money">{display(destination.balance + credit, destination.currency)}</span>
    </span>;
  } catch {
    return null;
  }
}

function ExchangeFields({ sent, from, to, today, account, destination }) {
  const [rate, setRate] = useState("");
  const [received, setReceived] = useState("");
  let estimate, difference, warning;
  if (rate.trim() && sent) {
    try {
      estimate = conversion(minor(sent, from), from, to, rate.trim());
      const actual = received ? minor(received, to) : 0;
      if (actual > 0) difference = actual - estimate.quotedMinor;
    } catch (error) { warning = error.message; }
  }
  return <>
    <TextField label={"Amount received (" + to + ")"} name="received" required inputMode="decimal"
      value={received} onChange={e => setReceived(e.target.value)} hint="Enter the amount credited to the account." />
    <TextField label={"Exchange rate (" + to + " per " + from + ")"} name="rate" inputMode="decimal"
      maxLength={31} value={rate} onChange={e => setRate(e.target.value)} hint="Optional. Use a rate from your bank or broker." />
    <TransferPreview account={account} destination={destination} sent={sent} received={received} />
    {rate.trim() && <>
      <TextField label="Rate source" name="rateSource" required maxLength={80} />
      <TextField label="Rate date" name="rateDate" type="date" max={today} required />
      <div className="wt-finance-preview" aria-live="polite">
        {warning ? <span>{warning}</span> : estimate ? <>
          <div>Quoted amount <strong>{display(estimate.quotedMinor, to)}</strong></div>
          {difference !== undefined && <div>Received minus quote <strong>{display(difference, to)}</strong></div>}
          <span className="wt-caption">Only the amount received changes the destination balance.</span>
        </> : <span>Enter the amount sent to see the quote.</span>}
      </div>
    </>}
  </>;
}

function Editor({ action, account, targets, choices, labels, save, close, month, unit, onChangeSource }) {
  const { kind, prior } = action;
  const [currency, setCurrency] = useState(["budget", "template"].includes(kind) ? unit :
    kind === "open" ? CURRENCIES.some(item => item.code === unit) ? unit : "INR" : account?.currency || "INR");
  const [to, setTo] = useState(targets[0]?.id);
  const [sourceKey, setSourceKey] = useState(choices[0]?.key);
  const source = kind === "link" && choices.find(item => item.key === sourceKey);
  const afterLink = source ? account.balance + source.value : null;
  const [sent, setSent] = useState("");
  const destination = targets.find(row => row.id === to);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const attempt = useRef(null);
  const [fieldErrors, setFieldErrors] = useState({});
  const today = localDay();
  const [statementDate, setStatementDate] = useState(today);
  const [closing, setClosing] = useState("");
  let preview;
  if (kind === "check" && statementDate >= account.date && statementDate <= today) {
    try {
      preview = "Balance on " + statementDate + ": " + statementPreview(account, statementDate, closing);
    } catch (failure) {
      preview = failure.message;
    }
  }
  const planning = ["budget", "template", "repeat", "skipWeek"].includes(kind);
  const weeklyDate = prior?.weekly && (kind === "repeat" || kind === "skipWeek") ? prior.dueDate : null;
  const first = month + "-01";
  const start = kind === "repeat" && prior.date > first ? prior.date : first;
  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    const input = Object.fromEntries(new FormData(e.currentTarget));
    try {
      const details = { name: input.name?.trim(), group: input.group?.trim(), type: input.type };
      const data = { kind, date: input.date ?? today };
      if (kind === "open") Object.assign(data, details, { currency, value: minor(input.value, currency) });
      else if (kind === "edit") Object.assign(data, details, { account: account.id });
      else if (kind === "link") Object.assign(data, source, { account: account.id });
      else if (kind === "undo") data.original = prior.id;
      else if (kind === "budget") Object.assign(data, { currency, value: minor(input.value, currency) });
      else if (kind === "template") Object.assign(data, { currency, value: minor(input.value, currency),
        name: details.name, group: details.group,
        ...(input.frequency === "weekly" ? { weekly: true } :
          input.frequency === "1" ? {} : { intervalMonths: Number(input.frequency) }) });
      else if (weeklyDate) Object.assign(data, { template: prior.id, date: weeklyDate,
        ...(kind === "repeat" ? { weekly: true } : {}) });
      else if (kind === "stop" || kind === "repeat") data.template = prior.id;
      else {
        data.account = account.id;
        if (input.value != null) data.value = minor(input.value, currency);
        if (input.note != null) data.note = input.note.trim();
        if (kind === "transfer") Object.assign(data, { to, received: destination.currency === currency
          ? data.value : minor(input.received, destination.currency) });
        if (kind === "transfer" && input.rate?.trim()) {
          data.fx = quote(data.value, currency, destination.currency, input.rate.trim(),
            input.rateSource, input.rateDate, data.date);
        }
      }
      await persist(data);
    } catch (failure) { failed(failure); }
  }
  async function persist(data) {
    try {
      if (JSON.stringify(attempt.current?.data) !== JSON.stringify(data)) {
        attempt.current = { data, id: crypto.randomUUID() };
      }
      setBusy(true);
      await save({ ...data, id: attempt.current.id });
      close(data.kind === "open" ? attempt.current.id : null);
    } catch (failure) { failed(failure); }
  }
  function failed(failure) {
      setError(failure.code === "book-invalid" ? failure.message : failure.code === "book-stale"
        ? "Another device changed your records. Reload to review the latest values."
        : failure.code === "tracker-capacity" ? "This change would exceed profile storage."
        : "Save could not be confirmed. Check sync and retry the same change.");
      setBusy(false);
  }
  const bank = kind === "edit" && bankDetails(account);
  if (kind === "bank" || bank) {
    return <Modal title={bank ? "Edit bank account" : "Add bank account"} onDismiss={busy ? undefined : () => close()}>
      <AccountSetupForm initial={bank || { currency: unit, balanceDate: today }} editing={Boolean(bank)}
        currencies={Object.keys(scales)} busy={busy} error={error} fieldErrors={fieldErrors}
        onCancel={() => close()} onSubmit={input => {
          if (busy) return;
          const result = bankEvent(input, localDay(), bank ? account : null);
          setFieldErrors(result.errors);
          setError(result.error || "");
          if (result.data) persist(result.data);
        }} />
    </Modal>;
  }
  const amountLabel = { open: "Opening balance", adjust: "Signed adjustment", check: "Statement closing balance",
    transfer: "Amount sent", budget: "Monthly spending limit", template: "Amount" }[kind];
  return <Modal title={kind === "repeat" && weeklyDate ? "Post weekly entry" : titles[kind]}
    onDismiss={busy ? undefined : () => close()} contentLabel="Entry details">
    <form className="wt-form" onSubmit={submit}>
      {kind === "transfer" && onChangeSource && <SelectField label="Sending account" disabled={busy}
        value={account.id} onChange={event => onChangeSource(event.target.value)}>
        {[account, ...targets].map(item => <option key={item.id} value={item.id}>{item.name} / {item.currency}</option>)}
      </SelectField>}
      {!planning && kind !== "open" && kind !== "stop" && <strong>{account.name} · {display(account.balance, currency)}</strong>}
      {["open", "edit"].includes(kind) && <>
        <TextField label="Account name" name="name" required maxLength={80} defaultValue={kind === "edit" ? account.name : ""} />
        <SelectField name="type" label="Account type" defaultValue={kind === "edit" ? account.type : types[0]}>
          {types.map(type => <option key={type}>{type}</option>)}
        </SelectField>
        <TextField label="Group (optional)" name="group" maxLength={80} defaultValue={kind === "edit" ? account.group : ""} />
      </>}
      {kind === "open" && <SelectField label="Currency" value={currency} onChange={e => setCurrency(e.target.value)}>
        {CURRENCIES.map(({ code }) => <option key={code}>{code}</option>)}
      </SelectField>}
      {kind === "link" && <>
        <SelectField label="Unlinked cash record" required value={source ? sourceKey : ""}
          onChange={e => { setSourceKey(e.target.value); setError(""); }}>
          {!source && <option value="">Choose an available record</option>}
          {choices.map(row => <option key={row.key} value={row.key}>
            {labels.get(row.key) || row.group} / {row.date} / {display(row.value, currency)} / {row.group} / {typeof row.sourceId} {row.sourceId}
          </option>)}
        </SelectField>
        {source && <div role="status" className="wt-finance-preview">
          <span>{labels.get(source.key) || source.group}</span>
          <div>Account movement <strong>{display(source.value, currency)}</strong></div>
          <div>Balance after linking <strong>{Number.isSafeInteger(afterLink) ? display(afterLink, currency) : "Review amount"}</strong></div>
        </div>}
      </>}
      {kind === "template" && <>
        <TextField label="Recurring item" name="name" required maxLength={80} />
        <SelectField label="Frequency" name="frequency" defaultValue="1">
          <option value="weekly">Weekly</option>
          {[...frequencies].map(([months, label]) => <option key={months} value={months}>{label}</option>)}
        </SelectField>
        <span className="wt-caption">Weekly entries repeat every seven days. Monthly schedules use the last day of shorter months.
          Update all devices before saving a non-monthly template.</span>
        <SelectField label="Record as" name="group"><option value="expenses">Expense</option><option value="incomes">Income</option></SelectField>
      </>}
      {["stop", "repeat", "skipWeek"].includes(kind) && <strong>{prior.name} · {display(prior.value, prior.currency)} · {prior.group}</strong>}
      {weeklyDate && <strong>{weeklyDate}</strong>}
      {kind === "skipWeek" && <span>Only this date will be skipped. This cannot be undone.</span>}
      {kind === "stop" && prior.weekly && <span>This stops all remaining weekly entries for this template.</span>}
      {kind === "transfer" && <SelectField label="Send to" value={to} onChange={e => setTo(e.target.value)}>
        {targets.map(row => <option key={row.id} value={row.id}>{row.name} · {row.currency}</option>)}
      </SelectField>}
      {amountLabel && <TextField label={amountLabel + " (" + currency + ")"} name="value" required inputMode="decimal"
        onChange={kind === "transfer" ? e => setSent(e.target.value) : kind === "check" ? e => {
          setClosing(e.target.value);
          setError("");
        } : undefined}
        hint={kind === "budget" ? "Enter zero to remove this month's limit." : undefined} />}
      {kind === "transfer" && destination.currency === currency &&
        <TransferPreview account={account} destination={destination} sent={sent} />}
      {kind === "transfer" && destination.currency !== currency &&
        <ExchangeFields account={account} destination={destination} key={to} sent={sent} from={currency} to={destination.currency} today={today} />}
      {["transfer", "adjust"].includes(kind) && <TextField name="note" label={kind === "adjust" ? "Reason" : "Note (optional)"}
        required={kind === "adjust"} maxLength={80} />}
      {kind === "undo" && prior.kind === "trade" && <span>Reverse the cash posting for {prior.name} from {prior.date}.
        Shares and trade history stay unchanged.</span>}
      {kind === "undo" && prior.kind !== "trade" && <span>Reverse the {prior.kind} from {prior.date}.
        {prior.creditDate && <> Credited on {prior.creditDate}.</>} Both sides of a transfer are reversed.
        Original cash records stay in place.</span>}
      {kind === "archive" && <span>History stays available. Reopen this account to add entries.</span>}
      {!weeklyDate && !["link", "archive", "reopen", "edit", "stop"].includes(kind) &&
        <TextField label={kind === "check" ? "Statement date" : "Date"} type="date" name="date"
          min={planning ? start : kind === "undo" ? earliestReversalDay(prior) : kind === "open" ? undefined : account.date}
          max={planning ? planMonthEnd(month) : today}
          onChange={kind === "check" ? e => { setStatementDate(e.target.value); setError(""); } : undefined}
          defaultValue={kind === "repeat" ? recurringDate(prior.date, month) : planning ? start : today} required />}
      {preview && <span role="status">{preview}</span>}
      {error && <span role="alert" className="wt-loss">{error}</span>}
      <Button type="submit" disabled={busy}>{busy ? "Saving…" : "Confirm and save"}</Button>
    </form>
  </Modal>;
}

function Planning({ state, events, incomes, expenses, month, setMonth, unit, cash, open }) {
  const privacyBlur = Boolean(useTheme()?.privacyBlur);
  const matches = row => cashUnit(row) === unit && getMonthValueFromEntry(row) === month;
  const totals = cashTotals(incomes.filter(matches), expenses.filter(matches));
  const { expense } = totals;
  const templates = monthlyTemplates(state, month, unit).map(item =>
    cash.moneyPlan?.skips.some(skip => skip.templateId === item.row.id && skip.month === month) && !item.confirmed
      ? { ...item, skipped: true, suggested: null } : item);
  const pending = pendingTotals(templates);
  const limit = state.budgets.get(unit + month);
  const remaining = expense === null || !limit ? null : limit - Math.round(expense * 100);
  return <section className="wt-finance-panel">
    <h2>Monthly plan</h2>
    <div className="wt-form-row">
      <TextField label="Plan month" type="month" value={month}
        onChange={e => { if (e.target.value && e.target.validity.valid) setMonth(e.target.value); }} />
      <SelectField label="Plan currency" value={unit} onChange={e => cash.setCurrency(e.target.value)}>
        {cash.units.filter(code => scales[code] === 2).map(code => <option key={code}>{code}</option>)}
      </SelectField>
    </div>
    <div className="wt-finance-preview">
      <div>Income <strong>{totals.income === null ? "Review amounts" : display(Math.round(totals.income * 100) || 0, unit)}</strong></div>
      <div>Spending after refunds <strong>{expense === null ? "Review amounts" : display(Math.round(expense * 100) || 0, unit)}</strong></div>
      <div>Net cash flow <strong>{totals.net === null ? "Review amounts" : display(Math.round(totals.net * 100) || 0, unit)}</strong></div>
      <div>Budget <strong>{limit ? display(limit, unit) : "No limit set"}</strong></div>
      {Number.isSafeInteger(remaining) && <div>{remaining < 0 ? "Over budget" : "Available"}
        <strong className={remaining < 0 ? "wt-loss" : "wt-gain"}>{display(Math.abs(remaining), unit)}</strong></div>}
      {limit > 0 && expense !== null && (
        <Progress
          label={privacyBlur ? "Monthly budget used" : "Monthly budget used (" + Math.max(0, Math.round((Math.round(expense * 100) / limit) * 100)) + "%)"}
          value={Math.max(0, Math.min(100, (Math.round(expense * 100) / limit) * 100))}
          hidden={privacyBlur}
          milestones
        />
      )}
    </div>
    <div className="wt-form-row">
      <Button variant="tonal" onClick={() => open("budget")}>Set budget</Button>
      <Button variant="tonal" onClick={() => open("template")}>New recurring template</Button>
    </div>
    <span className="wt-caption">Dated income and expenses only. Transfers are excluded. Confirm each occurrence separately.</span>
    <ReportExport key={month + unit} month={month} currency={unit} {...totals} limit={limit} />
    {cash.savePlan && <CategoryLimits key={month + unit} cash={cash} month={month} currency={unit} {...{ templates, state, setMonth, open, events }} />}
    {templates.length > 0 && <div className="wt-finance-preview" role="status">
      <span>Awaiting confirmation this month: {pending.count}</span>
      {pending.count > 0 && <>
        <div>Pending income <strong>{Number.isSafeInteger(pending.incomes) ? display(pending.incomes, unit) : "Review amounts"}</strong></div>
        <div>Pending expenses <strong>{Number.isSafeInteger(pending.expenses) ? display(pending.expenses, unit) : "Review amounts"}</strong></div>
        <span className="wt-caption">Cash flow and budget totals change only after you post an entry.</span>
      </>}
    </div>}
    {templates.map(({ row, confirmed, suggested, skipped, weeks }) => {
      if (weeks) return <div key={row.id} className="wt-finance-preview">
        <div>{row.name} · {row.group} · Weekly from {row.date}<strong>{display(row.value, unit)}</strong></div>
        {!weeks.length && <span>Not started</span>}
        {weeks.map(week => <div key={week.date}>
          {week.date}
          {week.confirmed || week.skipped ? <strong>{week.confirmed ? "Posted" : "Skipped"}</strong> :
            <Button variant="tonal" aria-label={"Post " + row.name + " on " + week.date}
              onClick={() => open("repeat", { ...row, dueDate: week.date })}>Post</Button>}
        </div>)}
        <Button variant="text" onClick={() => open("stop", row)}>Stop template</Button>
      </div>;
      return <div key={row.id} className="wt-finance-preview">
        <div>{row.name} · {row.group} · {frequencies.get(row.intervalMonths ?? 1)} from {row.date}<strong>{display(row.value, unit)}</strong></div>
        {suggested && <span className="wt-caption">Suggested date {suggested}</span>}
        <div><Button variant="tonal" disabled={!suggested} onClick={() => open("repeat", row)}>
          {confirmed ? "Posted" : skipped ? "Skipped" : suggested ? "Post this month"
            : month < row.date.slice(0, 7) ? "Not started" : "Not due this month"}</Button>
          <Button variant="text" onClick={() => open("stop", row)}>Stop template</Button></div>
      </div>;
    })}
  </section>;
}

export default function AccountPage({ book, save, incomes, expenses, cash, openStatement, holdings = [] }) {
  const [correction, setCorrection] = useState(null);
  const [compare, setCompare] = useState(false);
  const [overview, setOverview] = useState("");
  const [selected, setSelected] = useState("");
  const [action, setAction] = useState(cash.returnToActivity ? { kind: "transfer" } : null);
  const [month, setMonth] = useState(localDay().slice(0, 7));
  const unit = scales[cash.currency] === 2 ? cash.currency : "INR";
  const [statement, setStatement] = useState(null);
  const [period, setPeriod] = useState("");
  const [search, setSearch] = useState("");
  const [historyLimit, setHistoryLimit] = useState(25);
  const state = useMemo(() => {
    try { return readBook(book); } catch { return null; }
  }, [book]);
  const sources = useMemo(() => availableCash({ incomes, expenses }, state?.linked), [incomes, expenses, state]);
  const labels = useMemo(() => cashLabels({ incomes, expenses }, sources), [incomes, expenses, sources]);
  if (!state || !save) return <FinancePage title="Accounts" hideTitle><div className="wt-finance-panel"><span role="alert">Account history unavailable. Saving is paused.</span></div></FinancePage>;
  const rows = [...state.accounts.values()].sort((a, b) => a.group.localeCompare(b.group) || a.name.localeCompare(b.name));
  const totals = currencyBalances(rows, { grouped: true });
  const current = state.accounts.get(selected) ?? rows.find(row => !row.archived) ?? rows[0];
  const monthly = current && period ? historyMonth(current, period) : null;
  function reviewStatement() {
    setStatement(accountStatement(current, period, event => {
      if (event.kind === "link") return (matchesSource(event, sources) && labels.get(event.key)) || event.group;
      if (event.kind === "trade") return event.side + " " + event.name;
      if (event.kind === "transfer") {
        const other = state.accounts.get(event.account === current.id ? event.to : event.account);
        return [other.name, event.note].filter(Boolean).join(" / ");
      }
      return event.note || titles[event.kind];
    }));
  }
  function choose(id, kind) {
    setSelected(id);
    setPeriod("");
    setSearch("");
    setHistoryLimit(25);
    setOverview("");
    if (kind) open(kind);
  }
  const targets = rows.filter(row => !row.archived && row !== current);
  const choices = [...sources.values()].filter(row => row && row.currency === current?.currency && row.date >= current.date &&
    !state.linked.has(row.key));
  const normalizeSearch = text => text.toLowerCase().replaceAll("\u2212", "-").replace(/(\d),(?=\d)/g, "$1");
  const query = normalizeSearch(search.trim());
  const open = (kind, prior) => setAction({ kind, prior });
  const close = id => {
    if (cash.returnToActivity) return cash.returnToActivity();
    if (id) choose(id);
    setSearch("");
    setAction(null);
  };
  return <FinancePage
    title="Accounts"
    hideTitle
    tabs={rows.length > 0 && (
      <TabList
        id="accounts-view"
        panelId="accounts-panel"
        label="Accounts views"
        active={overview || "account"}
        tabs={[
          { id: "account", label: "Account" },
          { id: "accounts", label: "Browse accounts" },
          { id: "transfers", label: "All transfers" },
        ]}
        onSelect={tab => setOverview(tab === "account" ? "" : tab)}
      />
    )}
    action={<div className="wt-form-actions">
      <Button variant="tonal" onClick={() => open("bank")}>Add bank account</Button>
      <Button icon="add" onClick={() => open("open")}>Add account</Button>
    </div>}
  >
    <span className="wt-caption">These balances are tracked separately from net worth. Link existing income and expenses to
      reflect them here. Choose a cash account when recording or importing stock trades to post the net amounts here.</span>
    <div id="accounts-panel" role={rows.length > 0 ? "tabpanel" : undefined}
      aria-labelledby={rows.length > 0 ? "accounts-view-" + (overview || "account") : undefined} className="wt-finance-section">
    {overview === "accounts" && <AccountListPanel selectedId={current?.id} note=""
      accounts={rows.map(row => ({
        id: row.id, name: row.name, group: row.group, type: row.type, currency: row.currency,
        archived: row.archived, balanceLabel: display(row.balance, row.currency),
        openingLabel: display(row.history[0].delta, row.currency), openingDate: row.date,
        disableTransfer: rows.every(other => other.archived || other.id === row.id),
        canImportStatement: canReceive(row),
      }))}
      currencyTotals={totals.map(row => ({ currency: row.currency, amountLabel: row.amount }))}
      onSelectAccount={id => choose(id)} onTransfer={id => choose(id, "transfer")}
      onAdjustBalance={id => choose(id, "adjust")} onReconcile={id => choose(id, "check")}
      onImportStatement={openStatement} />}
    {overview === "transfers" && <TransferHistoryList transfers={book.events.filter(event =>
      event.kind === "transfer").reverse().map(event => {
        const from = state.accounts.get(event.account);
        const to = state.accounts.get(event.to);
        return {
          id: event.id, fromAccountName: from.name, toAccountName: to.name,
          debitDate: event.date, creditDate: event.creditDate || event.date,
          debitAmountLabel: display(-event.value, from.currency), creditAmountLabel: display(event.received, to.currency),
          status: state.undone.has(event.id) ? "reversed" : "completed", note: event.note,
          canCorrect: !from.archived && !to.archived && earliestReversalDay(event) <= localDay(),
          canReverse: !from.archived && !to.archived,
        };
      })} onCorrectTransfer={id => setCorrection({
        book, accounts: state.accounts, original: book.events.find(event => event.id === id),
      })} onReverseTransfer={id => {
        const event = book.events.find(row => row.id === id);
        choose(event.account);
        open("undo", event);
      }} />}
    {!overview && totals.length > 1 && <section className="wt-finance-panel">
      <h2>Active balances by currency</h2>
      <div className="wt-finance-preview">{totals.map(({ currency, amount }) =>
        <div key={currency}>{currency}<strong>{amount}</strong></div>)}</div>
      <span className="wt-caption">Archived accounts are excluded. Transfer rates apply only to the recorded transfer.</span>
    </section>}
    {!overview && (!current ? <EmptyState icon="wallet" title="Start with an opening balance">Add an account using a statement or cash count.</EmptyState>
      : <section className="wt-finance-panel">
        <SelectField label="Account" value={current.id} onChange={e => choose(e.target.value)}>
          {rows.map(row => <option key={row.id} value={row.id}>
            {row.group && row.group + " · "}{row.name} · {row.currency}{row.archived && " · Archived"}
          </option>)}
        </SelectField>
        <div className="wt-money-hero" aria-label="Selected account balance">
          <div className="wt-money-hero-summary">
            <span className="wt-money-hero-label">{current.type} · {current.archived ? "Archived" : "Current balance"}</span>
            <p className="wt-money-hero-value money">{display(current.balance, current.currency)}</p>
            <span className="wt-money-hero-meta">Opening ({current.date}) · <span className="money">{display(current.history[0].delta, current.currency)}</span></span>
          </div>
        </div>
        <div className="wt-form-actions" style={{ justifyContent: "flex-start" }}>
          {openStatement && canReceive(current) &&
            <Button variant="tonal" icon="upload" onClick={() => openStatement(current.id)}>Import statement</Button>}
          {!current.archived && <Button variant="tonal" onClick={() => setCompare(true)}>Compare cash assets</Button>}
          {(current.archived ? ["reopen"] : ["link", "transfer", "adjust", "check", "edit", "archive"]).map(kind => {
            const disabled = (kind === "transfer" && !targets.length) || (kind === "link" && !choices.length);
            const reason = kind === "transfer" && !targets.length
              ? "Add another active account to transfer funds."
              : kind === "link" && !choices.length
                ? "No eligible unlinked records match this account."
                : undefined;
            return (
              <Button variant={kind === "edit" || kind === "archive" ? "text" : "tonal"} key={kind}
                disabled={disabled} title={reason} onClick={() => open(kind)}>{titles[kind]}</Button>
            );
          })}
        </div>
        {!current.archived && <span className="wt-caption">{choices.length} eligible unlinked records with a unique ID,
          matching currency and a date since opening. Add another account to transfer funds.</span>}
        <h2>Account history</h2>
        <div className="wt-form-row">
          <TextField label="History month" type="month" min={current.date.slice(0, 7)}
            max={localDay().slice(0, 7)} value={period}
            onChange={e => { if (e.target.validity.valid) { setPeriod(e.target.value); setHistoryLimit(25); } }} />
          <Button variant="text" disabled={!period} onClick={() => { setPeriod(""); setHistoryLimit(25); }}>All months</Button>
        </div>
        {monthly && <div className="wt-finance-preview" role="status">
          {monthly.opening === null ? "Review amounts" : <>
            <div>Opening balance<strong>{display(monthly.opening, current.currency)}</strong></div>
            <div>Credits<strong>{display(monthly.credits, current.currency)}</strong></div>
            <div>Debits<strong>{display(monthly.debits, current.currency)}</strong></div>
            <div>Net movement<strong>{display(monthly.net, current.currency)}</strong></div>
            <div>Closing balance<strong>{display(monthly.closing, current.currency)}</strong></div>
          </>}
          <span className="wt-caption">{monthly.entries.length ? "Search only filters the entries below." : "No entries this month."}</span>
        </div>}
        {monthly && monthly.opening !== null &&
          <Button variant="tonal" onClick={reviewStatement}>Review statement export</Button>}
        <TextField label="Find a date, amount, name, reference or note" value={search}
          onChange={e => { setSearch(e.target.value); setHistoryLimit(25); }} />
        {(() => {
          const entries = (monthly?.entries ?? current.history).slice().reverse().map(entry => {
            const { event, postingDate, delta, balance } = entry;
            const other = event.kind === "transfer" && state.accounts.get(event.account === current.id ? event.to : event.account);
            const linked = event.kind === "link" && matchesSource(event, sources);
            const summaryParts = [postingDate, titles[event.kind], other?.name, event.note,
              event.kind === "trade" && (event.side === "buy" ? "Stock purchase · " : "Stock sale · ") + event.name,
              linked && labels.get(event.key),
              event.kind === "link" && event.group + " " + event.sourceId].filter(Boolean);
            const checkAmount = event.kind === "check" ? display(event.value, current.currency) : "";
            const summaryText = [...summaryParts, checkAmount].filter(Boolean).join(" · ");
            const fx = event.fx;
            const sentLabel = fx ? display(event.value, fx.from) + " sent" : "";
            const receivedLabel = fx ? display(event.received, fx.to) + " received" : "";
            const rateLabel = fx ? "1 " + fx.from + " = " + fx.rate + " " + fx.to : "";
            const detailsText = fx ? [sentLabel, receivedLabel, rateLabel, fx.source, fx.date].join(" · ") : "";
            const postedAmount = display(delta, current.currency);
            if (!normalizeSearch([summaryText, detailsText, postedAmount].join(" ")).includes(query)) return null;
            return { event, balance, linked, summaryParts, checkAmount, fx, sentLabel, receivedLabel, rateLabel, postedAmount };
          }).filter(Boolean);
          const visibleEntries = entries.slice(0, historyLimit);
          const remaining = entries.length - visibleEntries.length;
          return <>
            {entries.length > 0 && (remaining > 0 || historyLimit > 25) && (
              <span className="wt-caption" role="status">Showing {visibleEntries.length} of {entries.length} entries</span>
            )}
            {visibleEntries.map(({ event, balance, linked, summaryParts, checkAmount, fx, sentLabel, receivedLabel, rateLabel, postedAmount }) => {
              const reversed = state.undone.has(event.id);
              return <div className="wt-finance-preview" key={event.id}>
                <div>
                  <span>
                    {summaryParts.join(" · ")}
                    {checkAmount && <>{summaryParts.length > 0 ? " · " : ""}<span className="money">{checkAmount}</span></>}
                    {reversed && " · Reversed"}
                  </span>
                  <strong className="money">{postedAmount}</strong>
                </div>
                {fx && (
                  <details className="wt-caption">
                    <summary>FX quote details ({fx.from} → {fx.to})</summary>
                    <div>
                      <span className="money">{sentLabel}</span>{" · "}
                      <span className="money">{receivedLabel}</span>{" · "}
                      <span className="money">{rateLabel}</span>{" · "}
                      {[fx.source, fx.date].join(" · ")}
                    </div>
                    <div>Received minus quote <strong>{display(event.received - fx.quotedMinor, fx.to)}</strong></div>
                    {fx.residual !== "0" && <div>Quote rounding · <span className="money">{fx.to} {fx.residual}</span></div>}
                  </details>
                )}
                <div><span>Balance after posting · <span className="money">{display(balance, current.currency)}</span></span>
                  {!current.archived && !reversed && ["link", "transfer", "adjust", "trade"].includes(event.kind) &&
                    <Button variant="text" onClick={() => open("undo", event)}>Reverse entry</Button>}</div>
                {event.kind === "link" && !reversed && !linked &&
                  <span role="alert">The linked record changed or is missing. Review this posting and reverse it before relinking.</span>}
              </div>;
            })}
            {remaining > 0 && (
              <div className="wt-form-actions" style={{ justifyContent: "flex-start" }}>
                <Button variant="tonal" onClick={() => setHistoryLimit(limit => limit + 25)}>
                  Show more ({remaining} remaining)
                </Button>
              </div>
            )}
          </>;
        })()}
      </section>)}
    </div>
    <Planning events={book.events} {...{ state, incomes, expenses, month, setMonth, unit, cash, open }} />
    {statement && <StatementExport report={statement} close={() => setStatement(null)} />}
    {correction && <TransferCorrectionDialog selection={correction} currentBook={book}
      save={save} close={() => setCorrection(null)} />}
    {compare && current && <CashComparison account={current} holdings={holdings} close={() => setCompare(false)} />}
    {action && <Editor key={current?.id} onChangeSource={cash.returnToActivity ? setSelected : undefined} {...{ action, account: current, targets, choices, labels, save, close, month, unit }} />}
  </FinancePage>;
}
