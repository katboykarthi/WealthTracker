import { parsePaise } from "../../utils/amounts";
import { CURRENCIES } from "../../constants";

// Legacy rows without a unit were entered in INR. Preserve the original
// records for editing and use the normalized code only for comparisons.
export function cashUnit(row) {
  return String(row.currency ?? "").trim().toUpperCase() || "INR";
}

export function selectCash(incomes, expenses, selected, book) {
  // Keep pre-existing currencies reachable even in months with no cash rows.
  const planned = Array.isArray(book?.events) ? book.events.filter(event =>
    event?.kind === "budget" || event?.kind === "template").map(cashUnit) : [];
  const units = [...new Set([...CURRENCIES.map(item => item.code), ...incomes.map(cashUnit),
    ...expenses.map(cashUnit), ...planned])];
  const currency = units.includes(selected) ? selected : "INR";
  const matches = row => cashUnit(row) === currency;
  return { units, currency, incomes: incomes.filter(matches), expenses: expenses.filter(matches) };
}

export function cashMinor({ amount }) {
  return typeof amount === "number" || typeof amount === "string" ? parsePaise(amount) : null;
}

function major(minor) {
  if (minor === null || !Number.isSafeInteger(minor)) return null;
  const value = minor / 100;
  return Math.round(value * 100) === minor ? value : null;
}

export function cashAmount(row) {
  return major(cashMinor(row));
}

// These are reporting choices on individual source records. Never match an
// account or infer a second posting from the narration or a rounded amount.
export function cashLabel(row, credit) {
  if (row.cashTreatment === "transfer") return credit ? "Transfer in" : "Transfer out";
  if (credit && row.cashTreatment === "refund") return "Expense refund";
  return credit ? "Income" : "Expense";
}

export function reportGroups(incomes, expenses) {
  const earnings = incomes.filter(row => !["transfer", "refund"].includes(row.cashTreatment));
  const refunds = incomes.filter(row => row.cashTreatment === "refund");
  const purchases = expenses.filter(row => row.cashTreatment !== "transfer");
  const incomeTransfers = incomes.length - earnings.length - refunds.length;
  const expenseTransfers = expenses.length - purchases.length;
  const transfers = incomeTransfers + expenseTransfers;
  return { earnings, purchases, refunds, transfers, incomeTransfers, expenseTransfers };
}

function sumMinor(rows, currency) {
  let total = 0;
  for (const row of rows) {
    const minor = cashMinor(row);
    if (minor === null || cashUnit(row) !== currency) return null;
    total += minor;
    if (!Number.isSafeInteger(total)) return null;
  }
  return total;
}

export function payoutType(row) {
  if (row.cashTreatment && row.cashTreatment !== "standard") return null;
  return ["dividend", "interest"].includes(row.incomeType) ? row.incomeType : null;
}

// These receipts are already part of reported income. Group the same rows
// by their recorded source without guessing a holding or converting currency.
export function investmentIncome(incomes, currency) {
  const rows = incomes.filter(row => payoutType(row) && cashUnit(row) === currency);
  if (!rows.length) return null;
  const total = items => major(sumMinor(items, currency));
  const sources = new Map();
  for (const row of rows) {
    const source = row.name?.trim() || "Unspecified";
    if (!sources.has(source)) sources.set(source, []);
    sources.get(source).push(row);
  }
  return {
    total: total(rows),
    dividends: total(rows.filter(row => row.incomeType === "dividend")),
    interest: total(rows.filter(row => row.incomeType === "interest")),
    sources: [...sources].map(([name, items]) => ({ name, count: items.length, amount: total(items) }))
      .sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name)),
  };
}

export function cashTotals(incomes, expenses) {
  const currency = cashUnit(incomes[0] ?? expenses[0] ?? {});
  const { earnings, purchases, refunds } = reportGroups(incomes, expenses);
  const credits = sumMinor(earnings, currency);
  const spent = sumMinor(purchases, currency);
  const returned = sumMinor(refunds, currency);
  const debits = spent === null || returned === null ? null : spent - returned;
  const income = major(credits);
  const expense = major(debits);
  const net = income === null || expense === null ? null : major(credits - debits);
  return { income, expense, net };
}
