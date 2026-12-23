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

export function savingsRate(income, expenses) {
  if (!Number.isFinite(income) || income <= 0 || !Number.isFinite(expenses)) return "—";
  const credits = Math.round(income * 100);
  const net = credits - Math.round(expenses * 100);
  if (!credits || !Number.isSafeInteger(net)) return "—";
  const percent = net / credits * 100;
  return (Math.abs(percent) < 0.05 ? 0 : percent).toFixed(1) + "%";
}
