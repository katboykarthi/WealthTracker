import { cashKey, display, readBook, scales } from "../accounts/book";
import { cashAmount, cashMinor, cashTotals, cashUnit } from "./cashFlow";
import { getMonthValueFromEntry } from "../../utils/dateFilters";
import { formatBalance } from "../../utils/formatting";

export function activityRows(cash, book) {
  const ledger = readBook(book);
  const accounts = [...ledger.accounts.values()];
  const catalog = new Map(cash.moneyPlan.categories.map(item => [item.id, item.name]));
  const recurring = new Set(book.events.filter(event => event.kind === "repeat")
    .map(event => "repeat-" + event.template + "-" + event.date.slice(0, 7)));
  const rows = [];
  for (const group of ["incomes", "expenses"]) {
    const counts = new Map();
    const entries = group === "incomes" ? cash.allIncomes : cash.allExpenses;
    for (const entry of entries) counts.set(entry.id, (counts.get(entry.id) || 0) + 1);
    entries.forEach((entry, index) => {
      if (cashUnit(entry) !== cash.currency) return;
      const key = cashKey(group, entry.id);
      const unique = counts.get(entry.id) === 1 && (Number.isSafeInteger(entry.id) ||
        (typeof entry.id === "string" && entry.id.trim()));
      const account = unique && ledger.accounts.get(ledger.linked.get(key)?.account);
      const kind = entry.cashTreatment === "transfer" ? "transfer" : group === "expenses" ? "expense"
        : entry.cashTreatment === "refund" ? "refund" : "income";
      const month = getMonthValueFromEntry(entry);
      const value = cashAmount(entry);
      rows.push({ id: unique ? key : group + "-" + index, group, entry, kind, month,
        kindLabel: kind === "transfer" ? "Excluded cash entry" : kind,
        name: entry.name || "Unnamed entry", categoryId: entry.categoryId,
        categoryName: catalog.get(entry.categoryId), dateLabel: entry.date || month || "Undated",
        accountIds: account ? [account.id] : [], accountName: account?.name, unlinked: !account,
        amountLabel: value === null ? "Review amount" : formatBalance(value, cash.currency),
        recurring: unique && recurring.has(entry.id), reference: entry.statement?.reference,
        note: entry.notes, ambiguous: !unique });
    });
  }
  const reversals = new Map(book.events.filter(event => event.kind === "undo").map(event => [event.original, event.date]));
  for (const event of book.events) {
    if (event.kind !== "transfer") continue;
    const from = ledger.accounts.get(event.account);
    const to = ledger.accounts.get(event.to);
    if (![from.currency, to.currency].includes(cash.currency)) continue;
    const credit = event.creditDate || event.date;
    rows.push({ id: "pair-" + event.id, kind: "transfer", name: from.name + " to " + to.name,
      kindLabel: reversals.has(event.id) ? "Reversed transfer" : "Transfer",
      month: event.date.slice(0, 7), dateLabel: event.date, accountIds: [from.id, to.id],
      amountLabel: display(event.value, from.currency) + " to " + display(event.received, to.currency),
      transfer: { from: from.name, to: to.name, debitMinor: event.value, creditMinor: event.received,
        debitCurrency: from.currency, creditCurrency: to.currency },
      note: event.note, credit, reversal: reversals.get(event.id) });
  }
  return { accounts, rows: rows.sort((a, b) => String(b.month || "").localeCompare(a.month || "") ||
    String(b.dateLabel).localeCompare(String(a.dateLabel))) };
}

export function activityReport(rows, currency) {
  const transactions = rows.map(row => {
    const base = { date: row.dateLabel, kind: row.kind, name: row.name };
    if (row.transfer) {
      const { from, to, debitMinor, creditMinor, debitCurrency, creditCurrency } = row.transfer;
      return { ...base, creditDate: row.credit, reversedOn: row.reversal,
        debit: { account: from, currency: debitCurrency, scale: scales[debitCurrency], amountMinor: debitMinor },
        credit: { account: to, currency: creditCurrency, scale: scales[creditCurrency], amountMinor: creditMinor } };
    }
    return { ...base, account: row.accountName, category: row.categoryName,
      direction: row.group === "incomes" ? "credit" : "debit",
      currency: cashUnit(row.entry), scale: 2, amountMinor: cashMinor(row.entry) };
  });
  return { format: "wealthtracker-activity-v1", currency, transactions };
}

export function filterActivity(rows, filters) {
  const { query, kind, period, accountId, categoryId } = filters;
  const needle = query?.trim().toLowerCase();
  return rows.filter(row => (!period || row.month === period) &&
    (!kind || kind === "all" || row.kind === kind) &&
    (!accountId || (accountId === "__none" ? row.unlinked : row.accountIds.includes(accountId))) &&
    (!categoryId || (categoryId === "__uncategorized__" ? !row.categoryId : row.categoryId === categoryId)) &&
    (!needle || [row.name, row.note, row.reference, row.accountName, row.categoryName]
      .some(text => String(text ?? "").toLowerCase().includes(needle))));
}

export function totalsFor(rows) {
  return cashTotals(rows.filter(row => row.group === "incomes").map(row => row.entry),
    rows.filter(row => row.group === "expenses").map(row => row.entry));
}

export function spending(rows, currency) {
  const groups = new Map();
  for (const row of rows) {
    if (!["expense", "refund"].includes(row.kind)) continue;
    const id = row.categoryId || "__uncategorized__";
    if (!groups.has(id)) groups.set(id, []);
    groups.get(id).push(row);
  }
  const label = value => value === null ? "Review amounts" : formatBalance(value, currency);
  const total = totalsFor(rows).expense;
  const categories = [...groups].map(([categoryId, items]) => {
    const value = totalsFor(items).expense;
    return { categoryId, categoryName: items[0].categoryName || "Unassigned", count: items.length,
      amountLabel: label(value), totalLabel: label(value), value,
      percent: total > 0 && value !== null && value >= 0 && value <= total ? value / total * 100 : null,
      rows: items.map(row => ({ ...row, date: row.dateLabel,
        recurrenceLabel: row.kind === "refund" ? "Refund" : row.recurring ? "Recurring" : "One-off" })) };
  });
  const purchases = rows.filter(row => row.kind === "expense");
  const refunds = totalsFor(rows.filter(row => row.kind === "refund")).expense;
  return { categories, summary: { totalLabel: label(total),
    recurringLabel: label(totalsFor(purchases.filter(row => row.recurring)).expense),
    oneOffLabel: label(totalsFor(purchases.filter(row => !row.recurring)).expense),
    refundsLabel: refunds === null ? "Review amounts" : label(Math.abs(refunds)) } };
}
