import { RecoveryStatusBanner } from "../../workflow-ui/pricing-recovery/RecoveryStatusBanner";
import { Classification } from "./Classification";
import { loanMatches } from "../wealth/loanExpenseReview";
import { categoryKind } from "./plan";
import { AccountSelector } from "../../workflow-ui/accounts-preview/AccountSelector";
import { BalancePreviewCard } from "../../workflow-ui/accounts-preview/BalancePreviewCard";
import { availableCash, cashKey, display, matchesSource, minor, paymentLink, readBook } from "../accounts/book";
import { useMemo, useRef, useState } from "react";
import { Button, Progress, SelectField, TextField } from "../../design-system/components/Controls";
import { EmptyState, FinancePage } from "../../design-system/components/Finance";
import { Modal } from "../../design-system/components/Modal";
import { RecordBrowser, recordSorts } from "../../design-system/components/Records";
import { RowActionsMenu } from "../../design-system/components/RowActions";
import { SegmentedBar } from "../../design-system/components/SegmentedBar";
import { getMonthValueFromEntry, formatMonthLabel, parseEntryDate } from "../../utils/dateFilters";
import { formatBalance } from "../../utils/formatting";
import { sanitizeInput } from "../../utils/security";
import { CashCurrency, CashWarning, PERIOD_RANGES, usePeriod } from "./Period";
import { buildCashRecord, incomeTypes, payoutMonths, savingsRate } from "./records";
import { buildDistribution } from "./distribution";
import { dividendStocks, matchesDividend } from "./dividends";
import { cashAmount, cashLabel, investmentIncome, payoutType } from "./cashFlow";
import { localDay } from "../wealth/calendar";
import { calendarDay } from "../accounts/identity";
import { possibleDuplicates } from "./expenseDuplicates";
import { readableDescription } from "./readableDescription";
import "./money-compact.css";

function statementLabel({ statement }) {
  if (!statement) return "";
  return [statement.account, statement.reference && "Ref " + statement.reference].filter(Boolean).join(" / ");
}

function shortDateLabel(row) {
  const month = getMonthValueFromEntry(row);
  if (!month) return "Undated";
  const parsed = parseEntryDate(row);
  if (!parsed) return formatMonthLabel(month);
  if (row.date?.startsWith?.(month + "-")) {
    const sameYear = parsed.getFullYear() === new Date().getFullYear();
    return parsed.toLocaleDateString("en-IN", sameYear ? { day: "2-digit", month: "short" } : { day: "2-digit", month: "short", year: "2-digit" });
  }
  return formatMonthLabel(month);
}

function fullDateLabel(row) {
  const month = getMonthValueFromEntry(row);
  if (!month) return "";
  const parsed = parseEntryDate(row);
  if (parsed && row.date?.startsWith?.(month + "-")) {
    return parsed.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
  }
  return formatMonthLabel(month);
}

function rowInitial(title) {
  const match = String(title || "").match(/[A-Za-z0-9]/);
  return match ? match[0].toUpperCase() : "?";
}

function formatRowAmount(row, income, currency) {
  const value = cashAmount(row);
  if (value === null) return "Check amount";
  if (row.cashTreatment && row.cashTreatment !== "standard") {
    return formatBalance(value, currency, false, 2);
  }
  return formatBalance(income ? value : -value, currency, true, 2);
}

const payoutFilter = {
  label: "Payment type", value: payoutType,
  options: [{ id: "dividend", label: "Dividends" }, { id: "interest", label: "Interest" }],
};

function PayoutSummary({ totals, currency, entries, income }) {
  const show = value => value === null ? "Check amounts" : formatBalance(value, currency, false, 2);
  const months = payoutMonths(entries, currency);
  const peak = months.reduce((max, row) => Math.max(max, row.total || 0), 0);
  return (
    <details className="wt-money-accordion" aria-label="Investment income">
      <summary>
        <span>Investment income</span>
        <strong className="money">{show(totals.total)}</strong>
      </summary>
      <div className="wt-money-accordion-body">
        <div className="wt-money-category-row"><span>Dividends</span><strong className="money">{show(totals.dividends)}</strong></div>
        <div className="wt-money-category-row"><span>Interest</span><strong className="money">{show(totals.interest)}</strong></div>
        {income > 0 && totals.total != null && (
          <span className="wt-caption">{(totals.total * 100 / income).toFixed(1)}% of income for this period</span>
        )}
        <details>
          <summary className="wt-history-toggle">Monthly breakdown</summary>
          <span className="wt-caption">Months with payments, compared with the highest total shown.</span>
          {months.map(row => {
            const label = row.month ? formatMonthLabel(row.month) : "Undated";
            return <div className="wt-finance-preview" key={row.month}>
              <div>{label}<strong>{show(row.total)}</strong></div>
              {peak > 0 && row.total !== null && <Progress label={label + " relative to peak"} value={100 * row.total / peak} />}
              <div>Dividends <span className="money">{show(row.dividends)}</span></div>
              <div>Interest <span className="money">{show(row.interest)}</span></div>
            </div>;
          })}
        </details>
        <details>
          <summary className="wt-history-toggle">View by source ({totals.sources.length})</summary>
          <div className="wt-finance-preview">
            {totals.sources.map(row => <div key={row.name}>
              <span>{row.name} · {row.count} {row.count === 1 ? "payment" : "payments"}</span>
              <span className="money">{show(row.amount)}</span>
            </div>)}
          </div>
        </details>
        <span className="wt-caption">Included in income for this period.</span>
      </div>
    </details>
  );
}

const sorts = [
  { label: "Newest first", compare: (a, b) => (parseEntryDate(b)?.getTime() ?? -Infinity) - (parseEntryDate(a)?.getTime() ?? -Infinity) },
  { label: "Oldest first", compare: (a, b) => (parseEntryDate(a)?.getTime() ?? Infinity) - (parseEntryDate(b)?.getTime() ?? Infinity) },
  ...recordSorts(cashAmount),
];

const quickFilters = [
  { id: "transfer", label: "Transfers", icon: "money", matches: row => row.cashTreatment === "transfer" },
  { id: "refund", label: "Refunds", matches: row => row.cashTreatment === "refund" },
  { id: "imported", label: "Imported", icon: "history", matches: row => Boolean(row.statement) },
  { id: "undated", label: "Missing date", icon: "calendar", matches: row => !parseEntryDate(row) },
  { id: "invalid", label: "Check amounts", matches: row => cashAmount(row) === null },
];

function paymentPreview(account, amount, income) {
  if (!account) return { mode: "unlinked" };
  if (!amount) return { mode: "unavailable" };
  const { currency, balance, name } = account;
  try {
    const value = minor(amount, currency);
    if (value <= 0) return { mode: "unavailable" };
    const delta = income ? value : -value;
    return {
      mode: "linked", accountLabel: name, currentBalanceLabel: display(balance, currency),
      amountLabel: display(delta, currency), amountTone: income ? "success" : "error",
      projectedBalanceLabel: display(balance + delta, currency), insufficientBalance: balance + delta < 0,
    };
  } catch {
    return { mode: "unavailable", note: "Check the amount and currency precision." };
  }
}

export function StockDividendDialog({ stock, cash, book, holdings, saveEvent, addIncome, close }) {
  const [pending, setPending] = useState(false);
  const ledger = useMemo(() => {
    try { return readBook(book); } catch { return null; }
  }, [book]);
  return <Modal wide title={"Record dividend / " + stock.name} onDismiss={pending ? undefined : close}>
    <CashForm {...{ stock, ledger, saveEvent, pending, setPending, cash, holdings, close }}
      defaultMonth={localDay().slice(0, 7)} income onSave={entry => { addIncome(entry); close(); }} />
  </Modal>;
}

function CashForm({ stock, ledger, saveEvent, pending, setPending, record, income, cash, defaultMonth, onSave, close, holdings }) {
  const [currency, setCurrency] = useState(stock?.currency ?? cash.currency);
  const [error, setError] = useState("");
  const originalMonth = record ? getMonthValueFromEntry(record) || "" : defaultMonth;
  const [month, setMonth] = useState(originalMonth);
  const [treatment, setTreatment] = useState(record?.cashTreatment ?? "standard");
  const [type, setType] = useState(record ? record.incomeType || "" : stock ? "dividend" : "salary");
  const today = localDay();
  const [day, setDay] = useState(record?.date || today);
  const [link, setLink] = useState(record?.linkedAssetId ?? stock?.id ?? null);
  const [categoryId, setCategoryId] = useState(record?.categoryId ?? "");
  const [accountId, setAccountId] = useState("");
  const [useDay, setUseDay] = useState(false);
  const [amount, setAmount] = useState(record?.amount ?? "");
  const [retry, setRetry] = useState(null);
  const locked = pending || Boolean(retry);
  const group = income ? "incomes" : "expenses";
  const categoryType = categoryKind(group, treatment);
  const categories = (cash.moneyPlan?.categories ?? []).filter(item =>
    item.kind === categoryType && (!item.archived || record?.categoryId === item.id));
  const accounts = [...(ledger?.accounts.values() ?? [])].filter(row => !row.archived && row.currency === currency);
  const account = accounts.find(row => row.id === accountId);
  const linked = record && ledger?.linked.get(cashKey(group, record.id));
  const stocks = dividendStocks(holdings, currency);
  const payout = income && payoutType({ incomeType: type, cashTreatment: treatment });
  // Leave month-only rows and legacy timestamps intact on a category edit.
  const exactDate = useDay || Boolean(linked || accountId) || (payout && (!record ||
    (calendarDay(record.date) && record.date.startsWith(originalMonth + "-"))));
  function submit(event) {
    event.preventDefault();
    if (locked) return;
    const { entry, error } = buildCashRecord({
      record, currency, ...Object.fromEntries(new FormData(event.currentTarget)), treatment, credit: income,
      holdings, linkedAssetId: payout === "dividend" ? link : null,
    });
    if (error) return setError(error);
    if (categoryId && !categories.some(item => item.id === categoryId)) return setError("Review the category.");
    if (categoryId) entry.categoryId = categoryId;
    else delete entry.categoryId;
    const existing = record?.cashTreatment === "transfer" ? ledger?.linked : undefined;
    if (record && (!ledger || (linked && !matchesSource(linked, availableCash({ [group]: [entry] }, existing))))) {
      return setError("Review the account history and reverse the link before changing this posting.");
    }
    if (!accountId) return onSave(entry);
    if (!account || entry.date < account.date) return setError("Choose an account open on the payment date.");
    entry.id = crypto.randomUUID();
    post(entry);
  }

  async function post(entry) {
    if (pending) return;
    setPending(true);
    setError("");
    try {
      await saveEvent(paymentLink(group, entry, accountId, entry.id), entry);
      if (!stock) cash.setCurrency(entry.currency);
      close();
    } catch (failure) {
      if (failure.code === "book-invalid" || failure.code === "plan-invalid") setError(failure.message);
      else if (failure.code === "tracker-capacity") setError("This payment exceeds the profile storage limit.");
      else if (failure.code === "book-stale") {
        setRetry(null);
        setError("Records changed. Reload and check account history before retrying.");
      } else {
        // Keep the reviewed draft and its identity intact if acknowledgement was lost.
        setRetry(entry);
      }
    } finally {
      setPending(false);
    }
  }
  return (
    <form className="wt-form" onSubmit={submit} aria-busy={pending}>
      <fieldset disabled={locked} style={{ display: "contents" }}>
      <TextField label={income ? "Income source" : "Expense name"} name="name" required
        defaultValue={record?.name ?? stock?.name} maxLength={255} />
      {!stock && <SelectField label="Include in reports as" value={treatment} onChange={event => {
        if (categoryKind(group, event.target.value) !== categoryType) setCategoryId("");
        setTreatment(event.target.value);
        if (event.target.value === "transfer") setAccountId("");
      }}>
        <option value="standard">{income ? "Income" : "Expense"}</option>
        <option value="transfer">Transfer between my accounts</option>
        {income && <option value="refund">Expense refund</option>}
      </SelectField>}
      {treatment === "transfer" && <span className="wt-caption">
        Excludes this entry from income and spending. Mark the other side separately if recorded.
        This does not move money or change account balances.
      </span>}
      {treatment === "refund" && <span className="wt-caption">
        Reduces expenses in the month received. The original purchase stays unchanged.
      </span>}
      {categoryType && categories.length > 0 && <SelectField label="Category" value={categoryId}
        onChange={event => setCategoryId(event.target.value)}>
        <option value="">Uncategorized</option>
        {categories.map(item => <option key={item.id} value={item.id} disabled={item.archived}>
          {item.name}{item.archived ? " (archived)" : ""}
        </option>)}
      </SelectField>}
      {stock && <input type="hidden" name="incomeType" value="dividend" />}
      {income && !stock && (
        <SelectField label="Income type" name="incomeType" value={type} onChange={event => setType(event.target.value)}
          disabled={treatment !== "standard"}>
          {!incomeTypes.some(([id]) => id === type) && <option value={type}>{type || "Unspecified"}</option>}
          {incomeTypes.map(([id, label]) => <option value={id} key={id}>{label}</option>)}
        </SelectField>
      )}
      <div className="wt-form-row">
        {!record && !stock && <SelectField label="Entry currency" value={currency} onChange={event => {
          setAccountId("");
          setCurrency(event.target.value);
          setLink(null);
        }}>
          {cash.units.map(code => <option key={code}>{code}</option>)}
        </SelectField>}
        <TextField label={"Amount (" + currency + ")"} name="amount" inputMode="decimal"
          required value={amount} onChange={event => setAmount(event.target.value)} placeholder="0.00" />
        {exactDate ? <TextField label="Payment date" type="date" name="paidOn" required
          max={record?.date > today ? record.date : today}
          value={!month ? "" : day.startsWith(month + "-") ? day : payout && !accountId ? month + "-01" : ""}
          onChange={event => { setDay(event.target.value); setMonth(event.target.value.slice(0, 7)); }} />
        : <TextField label="Month" type="month" name="month" value={month}
          required={Boolean(originalMonth)} onChange={event => setMonth(event.target.value)}
          hint={record && month !== originalMonth ? "Moving the entry sets its date to the first of this month." : undefined} />}
      </div>
      {!payout && !linked && !accountId && <SelectField label="Date precision" value={useDay ? "day" : "month"}
        onChange={event => {
          setUseDay(event.target.value === "day");
          if (record && !calendarDay(record.date)) setDay("");
        }}>
        <option value="month">Month</option>
        <option value="day">Exact payment date</option>
      </SelectField>}
      {!record && treatment !== "transfer" && accounts.length > 0 && <>
        <AccountSelector label="Payment account (optional)" allowUnlinked disabled={locked}
          value={accountId} onChange={setAccountId}
          accounts={accounts.map(({ id, name, type, group, balance }) => ({
            id, name, type, group, currency, balanceLabel: display(balance, currency),
            balanceState: balance < 0 ? "error" : "neutral",
          }))} />
        <BalancePreviewCard {...paymentPreview(account, amount, income)} />
      </>}
      {linked && <span className="wt-caption">Reverse the account link before changing the posting or deleting this record.</span>}
      {stock && <p>Include this payment in returns for {stock.name} from {stock.trades[0].date}.</p>}
      {!stock && payout === "dividend" && exactDate && (stocks.size > 0 || link != null) && <>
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
        edit that income entry instead.</span>}
      <TextField label="Notes (optional)" name="notes" defaultValue={record?.notes} maxLength={255} />
      </fieldset>
      {retry && <RecoveryStatusBanner kind="save_unconfirmed" disabled={pending}
        message="Check your connection and retry this payment. If you close, check account history before entering it again."
        retryLabel="Retry payment" onRetry={() => post(retry)} />}
      {error && <span role="alert" className="wt-loss">{error}</span>}
      <div className="wt-form-actions">
        <Button variant="text" disabled={pending} onClick={close}>Cancel</Button>
        {!retry && <Button type="submit" disabled={pending}>
          {pending ? "Saving..." : record ? "Save changes" : income ? "Save income" : "Save expense"}
        </Button>}
      </div>
    </form>
  );
}

export default function CashRecords({ book, saveEvent, income = false, cash, onAdd, onUpdate, onDelete, holdings = [] }) {
  const { incomes, expenses, currency } = cash;
  const [pending, setPending] = useState(false);
  const [catsOpen, setCatsOpen] = useState(false);
  const [detail, setDetail] = useState(null);
  const [rename, setRename] = useState(null);
  const [renameDraft, setRenameDraft] = useState("");
  const [pendingDelete, setPendingDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const deletingRef = useRef(false);
  const ledger = useMemo(() => {
    try { return readBook(book); } catch { return null; }
  }, [book]);
  const matches = useMemo(() => loanMatches({ liabilities: cash.liabilities, expenses: cash.allExpenses }),
    [cash.liabilities, cash.allExpenses]);
  const group = income ? "incomes" : "expenses";
  const matched = row => !income && matches.has(cashKey("expenses", row.id));
  const linkedEvent = row => ledger?.linked.get(cashKey(group, row.id));
  const canDelete = row => Boolean(!matched(row) && ledger && !linkedEvent(row));
  const [editor, setEditor] = useState(cash.returnToActivity ? {} : null);
  const data = usePeriod(incomes, expenses, "all");
  const entries = income ? data.incoming : data.outgoing;
  const outsidePeriod = (income ? incomes : expenses).length - entries.length;
  const duplicates = useMemo(() => income ? new Set() : possibleDuplicates(entries, ledger?.linked),
    [income, entries, ledger]);
  const payouts = income && investmentIncome(entries, currency);
  const stocks = dividendStocks(holdings, currency);
  const categories = useMemo(() => cash.moneyPlan?.categories ?? [], [cash.moneyPlan?.categories]);
  const kind = income ? "income" : "expense";
  const title = income ? "Income" : "Expenses";
  const close = cash.returnToActivity || (() => setEditor(null));
  const primaryTotal = income ? data.income : data.expense;
  const primaryTone = primaryTotal === null
    ? undefined
    : income ? "wt-gain" : data.expense < 0 ? "wt-gain" : "wt-loss";
  const primaryCount = income ? data.earnings.length : data.purchases.length;
  const countLabel = income
    ? `${primaryCount} ${primaryCount === 1 ? "entry" : "entries"}`
    : `${primaryCount} ${primaryCount === 1 ? "purchase" : "purchases"}` +
      (data.refunds.length ? ` less ${data.refunds.length} ${data.refunds.length === 1 ? "refund" : "refunds"}` : "");
  const distribution = useMemo(
    () => buildDistribution(income ? data.earnings : data.purchases, { kind, categories, limit: 2 }),
    [income, data.earnings, data.purchases, kind, categories]
  );

  function categoryName(row) {
    if (row.categoryId) return categories.find(item => item.id === row.categoryId)?.name ?? "Review category";
    if (row.cashTreatment && row.cashTreatment !== "standard") return cashLabel(row, income);
    if (income) return incomeTypes.find(([id]) => id === row.incomeType)?.[1] || "Income";
    return "";
  }

  function accountName(row) {
    const link = linkedEvent(row);
    if (link && ledger?.accounts.has(link.account)) return ledger.accounts.get(link.account).name;
    return row.statement?.account || "";
  }

  function save(entry) {
    if (editor.record) onUpdate(entry, editor.record);
    else {
      onAdd(entry);
      cash.setCurrency(entry.currency);
    }
    close();
  }

  function openRename(row) {
    setDetail(null);
    setRename(row);
    setRenameDraft(row.displayName ?? readableDescription(row.name).title);
  }

  function saveRename(event) {
    event.preventDefault();
    if (!rename) return;
    const cleaned = sanitizeInput(renameDraft).trim();
    const updated = { ...rename };
    if (cleaned && cleaned !== rename.name) updated.displayName = cleaned;
    else delete updated.displayName;
    onUpdate(updated, rename);
    setRename(null);
  }

  function resetRename() {
    if (!rename) return;
    const updated = { ...rename };
    delete updated.displayName;
    onUpdate(updated, rename);
    setRename(null);
  }

  async function confirmDetailDelete() {
    if (!pendingDelete || !canDelete(pendingDelete) || deletingRef.current) return;
    deletingRef.current = true;
    setDeleting(true);
    setDeleteError("");
    try {
      await onDelete(pendingDelete);
      setPendingDelete(null);
    } catch {
      setDeleteError("Could not delete this record. Check your connection and try again.");
    } finally {
      deletingRef.current = false;
      setDeleting(false);
    }
  }

  const headerActions = [
    ...(cash.savePlan ? [{ id: "categories", label: "Manage categories", icon: "category", onSelect: () => setCatsOpen(true) }] : []),
  ];

  const columns = [
    { label: income ? "Source" : "Expense", render: row => {
      const desc = readableDescription(row.name, row.displayName);
      return <><span className="wt-record-primary" title={desc.raw}>{desc.title}</span>
      {desc.simplified && <details className="wt-caption"><summary>Original description</summary>{desc.raw}</details>}
      {row.cashTreatment || income ? <span className="wt-caption">{row.cashTreatment && row.cashTreatment !== "standard"
        ? cashLabel(row, income) : incomeTypes.find(([id]) => id === row.incomeType)?.[1] || "Income"}</span> : null}
      {payoutType(row) === "dividend" && row.linkedAssetId != null && <span className="wt-caption">
        {matchesDividend(row, stocks.get(row.linkedAssetId)) ? "Linked to " + stocks.get(row.linkedAssetId).name : "Check stock link"}
      </span>}
      {matched(row) && <span className="wt-caption">Matched loan payment. Unmatch in Liabilities before editing.</span>}
      {duplicates.has(row) && <span className="wt-caption">Possible duplicate. Same date, name and amount.</span>}
      {row.categoryId && <span className="wt-caption">
        {categories.find(item => item.id === row.categoryId)?.name ?? "Review category"}
      </span>}
      {row.statement && <span className="wt-caption">{statementLabel(row)}</span>}</>;
    } },
    { label: "Amount", numeric: true, render: row => <span className={row.cashTreatment ? undefined : income ? "wt-gain" : "wt-loss"}>
      {cashAmount(row) === null ? "Check amount" : formatBalance(cashAmount(row), currency, false, 2)}</span> },
    { label: "Period", render: row => {
      const month = getMonthValueFromEntry(row);
      if (!month) return "Undated";
      return row.date?.startsWith?.(month + "-") ? row.date.slice(0, 10) : formatMonthLabel(month);
    } },
    { label: "Notes", render: row => row.notes || "—" },
  ];

  const renderCompactRow = row => {
    const desc = readableDescription(row.name, row.displayName);
    const metaParts = [shortDateLabel(row), categoryName(row)];
    if (payoutType(row) === "dividend" && row.linkedAssetId != null) {
      metaParts.push(matchesDividend(row, stocks.get(row.linkedAssetId)) ? "Linked to " + stocks.get(row.linkedAssetId).name : "Check stock link");
    }
    if (matched(row)) metaParts.push("Loan");
    else if (duplicates.has(row)) metaParts.push("Duplicate?");
    const amtTone = cashAmount(row) === null ? undefined : row.cashTreatment && row.cashTreatment !== "standard" ? undefined : income ? "wt-gain" : "wt-loss";
    return (
      <>
        <span className="wt-compact-avatar" aria-hidden="true" data-tone={row.cashTreatment && row.cashTreatment !== "standard" ? undefined : kind}>
          {rowInitial(desc.title)}
        </span>
        <span className="wt-compact-main">
          <span className="wt-compact-name">{desc.title}</span>
          <span className="wt-compact-meta">{metaParts.filter(Boolean).join(" · ")}</span>
        </span>
        <span className={"wt-compact-right money" + (amtTone ? " " + amtTone : "")}>
          <span>{formatRowAmount(row, income, currency)}</span>
          <span className="wt-compact-chevron" aria-hidden="true">›</span>
        </span>
      </>
    );
  };

  const detailDesc = detail ? readableDescription(detail.name, detail.displayName) : null;
  const detailDate = detail ? fullDateLabel(detail) : "";
  const detailCategory = detail ? categoryName(detail) : "";
  const detailAccount = detail ? accountName(detail) : "";
  const detailType = detail ? (detail.cashTreatment && detail.cashTreatment !== "standard" ? cashLabel(detail, income) : income ? "Income" : "Expense") : "";
  const detailNotes = detail?.notes?.trim() || "";
  const detailLink = detail ? linkedEvent(detail) : null;

  return (
    <FinancePage title={title} hideTitle>
      <section className="wt-money-hero" aria-label={"Total " + kind + " summary"}>
        <div className="wt-money-hero-top">
          <div className="wt-money-hero-summary">
            <span className="wt-money-hero-label">Total {income ? "income" : "expenses"}</span>
            <p className={"wt-money-hero-value money" + (primaryTone ? " " + primaryTone : "")}>
              {primaryTotal === null ? "Check amounts" : formatBalance(primaryTotal, currency, false, 2)}
            </p>
            <span className="wt-money-hero-meta">{countLabel}</span>
          </div>
          <div className="wt-money-header-actions">
            {cash.savePlan && <Classification cash={cash} initialKind={kind} compact hideTrigger open={catsOpen} onOpenChange={setCatsOpen} />}
            {headerActions.length > 0 && <RowActionsMenu label="More actions" actions={headerActions} />}
            <Button icon="add" onClick={() => setEditor({})}>Add {kind}</Button>
          </div>
        </div>
        <div className="wt-money-hero-controls">
          <SelectField label="Reporting period" value={data.period} onChange={event => data.setPeriod(event.target.value)}>
            <optgroup label="Date ranges">
              {PERIOD_RANGES.map(([key, name]) => <option key={key} value={key}>{name}</option>)}
            </optgroup>
            <optgroup label="Individual months">
              {data.month && !data.months.some(option => option.value === data.period) && <option value={data.period}>{data.period}</option>}
              {data.months.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
            </optgroup>
          </SelectField>
          <CashCurrency cash={cash} />
        </div>
        {distribution.length > 0 && (
          <SegmentedBar items={distribution} label={income ? "Income source distribution" : "Spending category distribution"} />
        )}
        {(() => {
          const sideTransfers = income ? data.incomeTransfers : data.expenseTransfers;
          return (data.net === null || sideTransfers > 0 || data.undated > 0) && (
            <div className="wt-money-notices">
              <CashWarning totals={data} />
              {sideTransfers > 0 && <span className="wt-caption">Excluded from totals as transfers · {sideTransfers} {sideTransfers === 1 ? "entry" : "entries"}</span>}
              {data.undated > 0 && <span className="wt-caption">Totals include {data.undated} undated {data.undated === 1 ? "entry" : "entries"}. Choose an individual month to exclude undated records.</span>}
            </div>
          );
        })()}
        <details className="wt-money-hero-details">
          <summary>More totals</summary>
          <dl className="wt-detail-dl">
            <div className="wt-detail-row">
              <dt>{income ? "Expenses" : "Income"}</dt>
              <dd className={"money " + (income ? (data.expense < 0 ? "wt-gain" : "wt-loss") : "wt-gain")}>
                {formatBalance(income ? data.expense : data.income, currency, false, 2)}
              </dd>
            </div>
            <div className="wt-detail-row">
              <dt>Net cash flow</dt>
              <dd className="money">{formatBalance(data.net, currency, true, 2)}</dd>
            </div>
            <div className="wt-detail-row">
              <dt>Savings rate</dt>
              <dd>{savingsRate(data.income, data.expense)}</dd>
            </div>
          </dl>
          {data.refunds.length > 0 && <span className="wt-caption">Refunds reduce expenses when received. Expenses can be negative.</span>}
        </details>
      </section>
      {outsidePeriod > 0 && <div className="wt-form-actions">
        <span className="wt-caption">{outsidePeriod} {kind} {outsidePeriod === 1 ? "entry is" : "entries are"} outside this period.</span>
        <Button variant="tonal" onClick={() => data.setPeriod("all")}>Show all time</Button>
      </div>}
      {payouts && <PayoutSummary totals={payouts} currency={currency} entries={entries} income={data.income} />}
      {entries.length === 0
        ? <EmptyState icon={kind} title={"No " + kind + " entries"}>{outsidePeriod
          ? "No records match the selected period." : "Add a record or check the selected currency."}</EmptyState>
        : <RecordBrowser key={currency + "/" + data.period + "/" + Boolean(payouts)} records={entries}
            label={title.toLowerCase()} sorts={sorts} filter={payouts ? payoutFilter : undefined}
            compactFilters toolbarTitle="Transactions" compactRows renderCompactRow={renderCompactRow}
            onOpenDetail={row => setDetail(row)}
            getSearchText={row => [readableDescription(row.name, row.displayName).title, categoryName(row)].filter(Boolean).join(" ")}
            quickFilters={income ? quickFilters : [...quickFilters,
              { id: "duplicates", label: "Possible duplicates", matches: row => duplicates.has(row) }]}
            describe={row => [readableDescription(row.name, row.displayName).title, row.name, !canDelete(row) && "Check account links before deleting", statementLabel(row), row.cashTreatment && cashLabel(row, income), row.date || row.month, formatBalance(cashAmount(row), currency, false, 2)]
              .filter(Boolean).join(" · ")}
            rowKey={row => entries.indexOf(row)} selectionKey={row => row}
            columns={columns} canDelete={canDelete}
            rowActions={row => [
              { id: "details", label: "Details", icon: "description", onSelect: () => setDetail(row) },
              { id: "rename", label: "Rename", icon: "edit", onSelect: () => openRename(row) },
            ]}
            onEdit={record => setEditor({ record, matched: matched(record) })} onDelete={onDelete} />}

      {detail && detailDesc && (
        <Modal title={detailDesc.title} onDismiss={() => setDetail(null)}>
          <p className={"wt-detail-amount money" + (cashAmount(detail) === null ? "" : detail.cashTreatment && detail.cashTreatment !== "standard" ? "" : income ? " wt-gain" : " wt-loss")}>
            {formatRowAmount(detail, income, currency)}
          </p>
          <dl className="wt-detail-dl">
            {detailDate && <div className="wt-detail-row"><dt>Date</dt><dd>{detailDate}</dd></div>}
            {detailCategory && <div className="wt-detail-row"><dt>Category</dt><dd>{detailCategory}</dd></div>}
            {detailAccount && <div className="wt-detail-row"><dt>Account</dt><dd>{detailAccount}</dd></div>}
            {detailType && <div className="wt-detail-row"><dt>Type</dt><dd>{detailType}</dd></div>}
            <div className="wt-detail-row"><dt>Source</dt><dd>{detail.statement ? "Imported" : "Manual"}</dd></div>
          </dl>
          {payoutType(detail) === "dividend" && detail.linkedAssetId != null && (
            <span className="wt-caption">
              {matchesDividend(detail, stocks.get(detail.linkedAssetId)) ? "Linked to " + stocks.get(detail.linkedAssetId).name : "Check stock link"}
            </span>
          )}
          {matched(detail) && <span className="wt-caption">Matched loan payment. Unmatch in Liabilities before editing.</span>}
          {duplicates.has(detail) && <span className="wt-caption">Possible duplicate. Same date, name and amount.</span>}
          {detailDesc.raw && (
            <details className="wt-money-accordion">
              <summary><span>Original description</span></summary>
              <div className="wt-money-accordion-body"><span className="wt-caption">{detailDesc.raw}</span></div>
            </details>
          )}
          {detail.statement?.reference && (
            <details className="wt-money-accordion">
              <summary><span>Transaction reference</span></summary>
              <div className="wt-money-accordion-body"><span className="wt-caption">{detail.statement.reference}</span></div>
            </details>
          )}
          {detailNotes && (
            <details className="wt-money-accordion">
              <summary><span>Notes</span></summary>
              <div className="wt-money-accordion-body"><span className="wt-caption">{detailNotes}</span></div>
            </details>
          )}
          {(detailLink || detail.statement?.account) && (
            <details className="wt-money-accordion">
              <summary><span>Account details</span></summary>
              <div className="wt-money-accordion-body">
                {detailAccount && <span className="wt-caption">{detailAccount}</span>}
                {detailLink && <span className="wt-caption">Linked to account history. Reverse the link before changing or deleting this entry.</span>}
              </div>
            </details>
          )}
          <div className="wt-detail-actions">
            <Button variant="text" onClick={() => openRename(detail)}>Rename</Button>
            <Button variant="tonal" onClick={() => {
              const record = detail;
              setDetail(null);
              setEditor({ record, matched: matched(record) });
            }}>Edit</Button>
            <Button variant="danger" disabled={!canDelete(detail)} onClick={() => {
              const record = detail;
              setDetail(null);
              setPendingDelete(record);
              setDeleteError("");
            }}>Delete</Button>
          </div>
        </Modal>
      )}

      {rename && (
        <Modal title="Rename display name" onDismiss={() => setRename(null)}>
          <form className="wt-form" onSubmit={saveRename}>
            <TextField
              label="Display name"
              name="displayName"
              value={renameDraft}
              maxLength={120}
              onChange={event => setRenameDraft(event.target.value)}
              hint="Original description stays unchanged for search, duplicates and reconciliation."
            />
            <span className="wt-caption">Original: {rename.name}</span>
            <div className="wt-form-actions">
              {rename.displayName && <Button variant="text" onClick={resetRename}>Reset to automatic</Button>}
              <Button variant="text" onClick={() => setRename(null)}>Cancel</Button>
              <Button type="submit">Save name</Button>
            </div>
          </form>
        </Modal>
      )}

      {pendingDelete && (
        <Modal title="Delete this record?" onDismiss={deleting ? undefined : () => setPendingDelete(null)}>
          <p>{readableDescription(pendingDelete.name, pendingDelete.displayName).title} · {formatRowAmount(pendingDelete, income, currency)}</p>
          {deleteError && <span role="alert" className="wt-loss">{deleteError}</span>}
          <div className="wt-form-actions">
            <Button variant="text" disabled={deleting} onClick={() => setPendingDelete(null)}>Cancel</Button>
            <Button variant="danger" disabled={deleting || !canDelete(pendingDelete)} onClick={confirmDetailDelete}>
              {deleting ? "Deleting..." : "Delete permanently"}
            </Button>
          </div>
        </Modal>
      )}

      {editor?.matched && <Modal title="Matched loan payment" onDismiss={close}>
        <p>Remove the match in Liabilities before editing this expense.</p>
        <Button onClick={close}>Close</Button>
      </Modal>}
      {editor && !editor.matched && (
        <Modal wide title={(editor.record ? "Edit " : "Add ") + kind} onDismiss={pending ? undefined : close}>
          <CashForm ledger={ledger} pending={pending} setPending={setPending} saveEvent={saveEvent} record={editor.record} cash={cash} income={income} close={close} holdings={holdings}
            defaultMonth={data.defaultMonth} onSave={save} />
        </Modal>
      )}
    </FinancePage>
  );
}
