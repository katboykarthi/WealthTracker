import { parsePaise } from "../../utils/amounts";
import { decimal } from "./amounts";
import { scales } from "../accounts/book";
import { anniversary, calendarDay, localDay } from "./calendar";
import { interestCharge, openingPeriod, readRateChanges, rateForMonth } from "./loanRates";

function check(ok) {
  if (!ok) throw Error("Check the balance, EMI, rate and prepayment amounts.");
}

// Start with the saved lender balance on a payment boundary. Use integer
// hundredths through the last (possibly smaller) instalment.
function projection(balance, emi, chargeAt, months) {
  let interest = 0;
  let periods = 0;
  while (balance && periods < months) {
    const charge = chargeAt(periods, balance);
    if (charge >= emi) return null;
    interest += charge;
    check(Number.isSafeInteger(interest));
    balance -= Math.min(emi - charge, balance);
    periods++;
  }
  return balance ? null : { months: periods, interest, emi: periods ? emi : 0 };
}

export function comparePrepayment(loan, input, day = localDay()) {
  const currency = loan.currency || "INR";
  const balance = parsePaise(loan.value ?? loan.principal);
  const emi = parsePaise(loan.emi);
  const initial = decimal(loan.interest);
  const changes = readRateChanges(loan.startDate, loan.rateChanges);
  const today = calendarDay(day);
  const opening = openingPeriod(loan.startDate, loan.firstEmiDate);
  check(initial && changes && today && !opening?.error && (!(opening || changes.length) || day >= loan.startDate));
  const first = opening?.first > today ? opening.first : null;
  // All comparisons use the same future EMI months, even when the term shortens.
  const rates = [];
  function chargeAt(index, balance) {
    if (!changes.length && !first) return interestCharge(balance, initial);
    if (!rates[index]) {
      const due = first ? anniversary(first, index) : anniversary(today, index + 1);
      check(due.getUTCFullYear() <= 9999);
      rates[index] = rateForMonth(initial, changes, due.toISOString().slice(0, 7));
    }
    return interestCharge(balance, rates[index], first && index === 0 ? (first - today) / 86400000 : undefined);
  }
  const principal = parsePaise(input.principal);
  const fee = parsePaise(input.fee || "0");
  const tax = parsePaise(input.tax || "0");
  check(scales[currency] === 2 && balance && emi && principal && principal <= balance &&
    fee !== null && tax !== null);
  const baseline = projection(balance, emi, chargeAt, 1200);
  check(baseline);
  const remaining = balance - principal;
  const unchanged = projection(remaining, emi, chargeAt, baseline.months);
  check(unchanged);
  function savings(scenario) {
    const avoided = baseline.interest - scenario.interest;
    return { ...scenario, avoided, net: avoided - fee - tax };
  }
  // For the reduced instalment, find the smallest representable EMI that
  // clears the balance by the original final month under monthly rounding.
  let low = 1;
  let high = emi;
  while (remaining && low < high) {
    const mid = Math.floor((low + high) / 2);
    if (projection(remaining, mid, chargeAt, baseline.months)) high = mid;
    else low = mid + 1;
  }
  return { currency, baseline, remaining, upfront: principal + fee + tax,
    keepPayment: savings(unchanged),
    reducePayment: remaining ? savings(projection(remaining, high, chargeAt, baseline.months)) : null };
}
