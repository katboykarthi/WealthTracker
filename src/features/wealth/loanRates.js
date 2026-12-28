import { decimal, storedDecimal } from "./amounts";
import { calendarDay } from "./calendar";
import { parsePaise } from "../../utils/amounts";

// A change applies to the full interest period ending in the selected EMI month.
export function readRateChanges(startDate, changes) {
  if (changes === undefined) return [];
  if (!calendarDay(startDate) || !Array.isArray(changes) || !changes.length || changes.length > 1200) return null;
  let previous = startDate.slice(0, 7);
  const result = [];
  for (const item of changes) {
    if (!item || Object.keys(item).length !== 2 || typeof item.month !== "string" ||
        !calendarDay(item.month + "-01") || item.month <= previous) return null;
    const rate = decimal(item.rate);
    if (!rate) return null;
    result.push({ month: item.month, rate });
    previous = item.month;
  }
  return result;
}

export function validLoanRates(loan) {
  if (loan?.rateChanges === undefined) return true;
  return Boolean(parsePaise(loan.principal) && parsePaise(loan.emi) && decimal(loan.interest) &&
    readRateChanges(loan.startDate, loan.rateChanges));
}

export function storedRates(startDate, changes) {
  return readRateChanges(startDate, changes)?.map(({ month, rate }) => ({ month, rate: storedDecimal(rate) }));
}

export function rateForMonth(initial, changes, month) {
  let low = 0;
  let high = changes.length;
  while (low < high) {
    const mid = Math.floor((low + high) / 2);
    if (changes[mid].month <= month) low = mid + 1;
    else high = mid;
  }
  return low ? changes[low - 1].rate : initial;
}
