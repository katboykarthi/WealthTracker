import { parsePaise } from "../../utils/amounts";
import { decimal } from "./amounts";
import { scales } from "../accounts/book";
import { calendarDay, localDay } from "./calendar";
import { emiPeriod, interestCharge, readEmiDates, readRateChanges, rateForMonth } from "./loanRates";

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
  const dates = readEmiDates(loan);
  check(initial && changes && today && dates && (!(dates.length || changes.length) || day >= loan.startDate));
  const future = dates.filter(date => date > today);
  // All comparisons use the same future EMI months, even when the term shortens.
  const periods = [];
  function chargeAt(index, balance) {
    if (!changes.length && !future.length) return interestCharge(balance, initial);
    if (!periods[index]) {
      const { due, days } = emiPeriod(today, future, index);
      check(due.getUTCFullYear() <= 9999);
      periods[index] = { annual: rateForMonth(initial, changes, due.toISOString().slice(0, 7)), days };
    }
    return interestCharge(balance, periods[index].annual, periods[index].days);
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
