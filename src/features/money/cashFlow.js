import { parsePaise } from "../../utils/amounts";

// Legacy rows without a unit were entered in INR. Preserve the original
// records for editing and use the normalized code only for comparisons.
export function cashUnit(row) {
  return String(row.currency ?? "").trim().toUpperCase() || "INR";
}

export function selectCash(incomes, expenses, selected) {
  const units = [...new Set(["INR", ...incomes.map(cashUnit), ...expenses.map(cashUnit)])];
  const currency = units.includes(selected) ? selected : "INR";
  const matches = row => cashUnit(row) === currency;
  return { units, currency, incomes: incomes.filter(matches), expenses: expenses.filter(matches) };
}

function cashMinor({ amount }) {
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

export function cashTotals(incomes, expenses) {
  const currency = cashUnit(incomes[0] ?? expenses[0] ?? {});
  const credits = sumMinor(incomes, currency);
  const debits = sumMinor(expenses, currency);
  const income = major(credits);
  const expense = major(debits);
  const net = income === null || expense === null ? null : major(credits - debits);
  return { income, expense, net };
}
