import { parsePaise } from "../../utils/amounts";
import { getMonthValueFromEntry, getDateRangeForMonth } from "../../utils/dateFilters";
import { sanitizeInput } from "../../utils/security";

export const incomeTypes = [
  ["salary", "Salary"], ["freelance", "Freelance"], ["rental", "Rental"],
  ["dividend", "Dividend"], ["business", "Business"], ["other", "Other"],
];

export function buildCashRecord({ record, currency, name, amount, month, notes, incomeType }) {
  const cleanName = name === record?.name ? name : sanitizeInput(name);
  if (!cleanName?.trim()) return { error: "Enter a name." };
  const paise = parsePaise(amount);
  if (!paise) return { error: "Enter a positive amount with up to two decimal places." };
  const previousMonth = record && getMonthValueFromEntry(record);
  const sameMonth = record && month === (previousMonth || "");
  if (!sameMonth && !getDateRangeForMonth(month)) return { error: "Enter a valid month." };

  // A note-only edit must preserve statement days, legacy timestamps,
  // undated entries, account data, and any other source metadata.
  const entry = {
    ...record, id: record?.id ?? Date.now(), name: cleanName, currency: record?.currency || currency,
    amount: paise / 100, notes: notes === record?.notes && notes != null ? notes : sanitizeInput(notes),
  };
  if (!sameMonth) {
    entry.month = month;
    entry.date = month + "-01";
  }
  if (incomeType) entry.incomeType = incomeType;
  return { entry };
}

export const totalAmount = entries => entries.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);

export function savingsRate(income, expenses) {
  return income > 0 ? ((income - expenses) / income * 100).toFixed(1) + "%" : "—";
}
