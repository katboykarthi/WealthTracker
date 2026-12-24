import { parsePaise } from "../../utils/amounts";
import { getMonthValueFromEntry, getDateRangeForMonth } from "../../utils/dateFilters";
import { sanitizeInput } from "../../utils/security";
import { Amount } from "../wealth/amounts";
import { calendarDay } from "../accounts/identity";
import { localDay } from "../wealth/calendar";

export const incomeTypes = [
  ["salary", "Salary"], ["freelance", "Freelance"], ["rental", "Rental"],
  ["dividend", "Dividend"], ["interest", "Interest"], ["business", "Business"], ["other", "Other"],
];

export function buildCashRecord({ record, currency, name, amount, month, paidOn, notes, incomeType, treatment, credit }) {
  const cleanName = name === record?.name ? name : sanitizeInput(name);
  if (!cleanName?.trim()) return { error: "Enter a name." };
  const paise = parsePaise(amount);
  if (!paise) return { error: "Enter a positive amount with up to two decimal places." };
  if (paidOn !== undefined) {
    if (!calendarDay(paidOn) || (paidOn !== record?.date && paidOn > localDay())) {
      return { error: "Enter a valid payment date on or before today." };
    }
    month = paidOn.slice(0, 7);
  }
  const previousMonth = record && getMonthValueFromEntry(record);
  const sameMonth = record && month === (previousMonth || "");
  if (!sameMonth && !getDateRangeForMonth(month)) return { error: "Enter a valid month." };

  // A note-only edit must preserve statement days, legacy timestamps,
  // undated entries, account data, and any other source metadata.
  const entry = {
    ...record, id: record?.id ?? Date.now(), name: cleanName, currency: record?.currency || currency,
    amount: paise / 100, notes: notes === record?.notes && notes != null ? notes : sanitizeInput(notes),
  };
  if (!sameMonth || (paidOn !== undefined && paidOn !== record?.date)) {
    entry.month = month;
    entry.date = paidOn ?? month + "-01";
  }
  if (incomeType) entry.incomeType = incomeType;
  if (treatment === "standard") delete entry.cashTreatment;
  else if (treatment === "transfer" || (credit && treatment === "refund")) entry.cashTreatment = treatment;
  else if (treatment !== undefined) return { error: "Choose how to include this entry in reports." };
  return { entry };
}

export function savingsRate(income, expenses) {
  if (!Number.isFinite(income) || income <= 0 || !Number.isFinite(expenses)) return "—";
  const credits = Math.round(income * 100);
  const net = credits - Math.round(expenses * 100);
  if (!credits || !Number.isSafeInteger(credits) || !Number.isSafeInteger(net)) return "—";
  const percent = new Amount(net).times(100).div(credits).toDecimalPlaces(1);
  return percent.toFixed(1) + "%";
}
