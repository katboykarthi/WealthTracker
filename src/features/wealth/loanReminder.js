import { recordedBalance } from "../../utils/liabilityCalc";
import { calendarDay } from "./calendar";

// A scheduled instalment and an actual payment have no shared occurrence ID.
// Show a same-day posting for review without inferring which EMI it covers.
export function loanReminder(loan, schedule, day) {
  const today = calendarDay(day);
  if (!today || schedule.error || !(recordedBalance(loan) > 0)) return null;
  const end = loan.endDateEstimated ? "" : loan.endDate;
  if (end && !calendarDay(end)) return { review: "Check the saved end date." };
  const next = schedule.rows.find(row => row.date >= day);
  if (!next || (end && end < day)) return { review: "Schedule ended. Check the saved balance." };
  if (end && next.date > end) return { review: "Check the end date before the next EMI." };
  const days = (calendarDay(next.date) - today) / 86400000;
  const recorded = Array.isArray(loan.payments) && loan.payments.some(row =>
    row?.kind === "payment" && row.date === next.date);
  return { date: next.date, payment: next.payment, days, recorded };
}
