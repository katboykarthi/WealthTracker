import { parsePaise } from "../../utils/amounts";
import { sanitizeInput } from "../../utils/security";
import { Amount, decimal, minor, moneyFields } from "./amounts";
import { anniversary, calendarDay, localDay } from "./calendar";
import { priceFields } from "./prices";

const check = (valid, message = "Check the monthly plan and its payment history.") => {
  if (!valid) throw Error(message);
};
const dateAt = (start, index) => anniversary(start, index).toISOString().slice(0, 10);
const validMoney = n => Number.isSafeInteger(n) && n > 0 && parsePaise(n / 100) === n;
const validUnits = raw => typeof raw === "string" && decimal(raw)?.gt(0) && decimal(raw).toFixed() === raw;

function terms(asset) {
  const { start, months, amountMinor, rate, payments } = asset.monthlyPlan;
  const first = calendarDay(start);
  check(["INR", "USD"].includes(asset.currency) && ["fd", "mutual_funds"].includes(asset.typeId));
  check(first && first.getUTCFullYear() >= 1000 && Number.isInteger(months) && months > 0 && months <= 600 &&
    anniversary(first, months).getUTCFullYear() <= 9999, "Choose a valid start and 1 to 600 months.");
  check(validMoney(amountMinor) && validMoney(amountMinor * months), "Check the monthly amount and total contributions.");
  check(typeof rate === "string" && /^\d{1,3}(?:\.\d{1,6})?$/.test(rate) && Number(rate) <= 100,
    "Enter an annual rate from 0 to 100% with up to six decimal places.");
  check(Object.keys(asset.monthlyPlan).length === 5 && Array.isArray(payments) && payments.length <= months);
  return { first, end: dateAt(first, months), sip: asset.typeId === "mutual_funds" };
}

function totals(asset, today) {
  const { end, sip } = terms(asset);
  const { start, months, payments } = asset.monthlyPlan;
  let paid = 0, last = -1, units = new Amount(0);
  for (const payment of payments) {
    const { index, date, amountMinor } = payment;
    check(Number.isInteger(index) && index > last && index < months && Object.keys(payment).length === (sip ? 4 : 3));
    check(calendarDay(date) && date >= start && date <= today && date <= end,
      "Choose a payment date within the plan and no later than today.");
    check(validMoney(amountMinor) && validMoney(paid + amountMinor), "Check the paid amount and total.");
    paid += amountMinor;
    last = index;
    if (sip) {
      check(validUnits(payment.units), "Enter the actual units allotted for this payment.");
      units = units.plus(payment.units);
      check(decimal(units.toFixed()), "Total units are out of range.");
    }
  }
  let value = paid;
  if (sip && paid) {
    const price = decimal(asset.cmp);
    check(price?.gt(0), "Enter the current NAV.");
    value = minor(units.times(price));
    check(value, "Check the NAV and units. The value must be at least 0.01 and within range.");
  }
  const fields = moneyFields(value, paid);
  if (Math.abs(fields.pnlPct) > Number.MAX_SAFE_INTEGER) fields.pnlPct = null;
  return { ...fields, ...(sip ? { units: units.toFixed() } : {}) };
}

export function validateMonthlyPlan(asset, day = localDay()) {
  const expected = totals(asset, day);
  check(!asset.trades && !asset.holdingImport && asset.principal == null && asset.avgNav == null &&
    Object.keys(expected).every(key => asset[key] === expected[key]));
  return true;
}

export function monthlySchedule(asset, day = localDay()) {
  const { first, end } = terms(asset);
  const { months, payments } = asset.monthlyPlan;
  const paid = new Map(payments.map(row => [row.index, row]));
  const rows = Array.from({ length: months }, (_, index) => {
    const due = dateAt(first, index);
    const payment = paid.get(index);
    const status = payment ? "Paid" : due < day ? "Missed" : due === day ? "Due today" : "Upcoming";
    return { index, due, payment, status };
  });
  return { rows, end, missed: rows.filter(row => row.status === "Missed").length,
    next: rows.find(row => !row.payment && row.due >= day)?.due };
}

// Quarterly nominal deposit rate or effective annual SIP growth. Payments
// occur at the start of each month, with one final month until maturity.
function growth(asset) {
  const quarters = asset.typeId === "fd";
  const rate = new Amount(asset.monthlyPlan.rate);
  return rate.div(quarters ? 400 : 100).plus(1).pow(new Amount(1).div(quarters ? 3 : 12));
}

export function plannedValue(asset) {
  const { end } = terms(asset);
  const { months, amountMinor } = asset.monthlyPlan;
  const factor = growth(asset);
  const multiple = factor.eq(1) ? new Amount(months) :
    factor.times(factor.pow(months).minus(1)).div(factor.minus(1));
  return { end, cost: amountMinor * months, value: minor(multiple.times(amountMinor).div(100)) };
}

// Interpolate inside the original month's anniversary interval. A late
// payment earns from its actual date. Do not accrue past maturity.
function elapsed(first, date, months) {
  let whole = 12 * (date.getUTCFullYear() - first.getUTCFullYear()) + date.getUTCMonth() - first.getUTCMonth();
  if (anniversary(first, whole) > date) whole--;
  if (whole >= months) return new Amount(months);
  const left = anniversary(first, whole);
  return new Amount(date - left).div(anniversary(first, whole + 1) - left).plus(whole);
}

export function monthlyValuation(asset, day) {
  validateMonthlyPlan(asset, day);
  const { first, end, sip } = terms(asset);
  const { months, payments } = asset.monthlyPlan;
  const { missed, next } = monthlySchedule(asset, day);
  const note = (sip ? "SIP" : "Recurring deposit") + " · " + payments.length + "/" + months + " paid" +
    (missed ? " · " + missed + " missed" : "") + (next ? " · Next " + next : "") +
    (day >= end ? (sip ? " · Plan ended" : " · Matured") : "");
  if (sip || !payments.length) return { value: asset.value, note, estimated: false };
  const quarterly = new Amount(asset.monthlyPlan.rate).div(400).plus(1);
  const now = elapsed(first, calendarDay(day), months);
  let sum = new Amount(0);
  for (const payment of payments) {
    const age = now.minus(elapsed(first, calendarDay(payment.date), months));
    sum = sum.plus(quarterly.pow(age.div(3)).times(payment.amountMinor));
  }
  const value = minor(sum.div(100));
  return { value: value == null ? null : value / 100, note: note + " · Estimated", estimated: true };
}

export function makePlan(original, input, day = localDay()) {
  const { typeId, currency, start, amount, months, rate, schemeCode } = input;
  const payments = original?.monthlyPlan.payments || [];
  const name = sanitizeInput(input.name);
  check(name && name.length <= 255, "Enter a plan name.");
  check(!original || (original.typeId === typeId && original.currency === currency));
  check(!payments.length || original.monthlyPlan.start === start, "Keep the original start date while payments exist.");
  check(!payments.length || Number(months) > payments.at(-1).index, "The plan must cover every recorded payment.");
  const asset = { ...original, name, typeId, currency,
    monthlyPlan: { start, months: Number(months), amountMinor: parsePaise(amount), rate, payments } };
  if (typeId === "mutual_funds" && currency === "INR") {
    check(!schemeCode || /^\d{1,12}$/.test(schemeCode), "Enter a numeric scheme code.");
    asset.schemeCode = schemeCode || "";
  }
  return { ...asset, ...totals(asset, day) };
}

export function setInstalment(asset, index, input, now = new Date()) {
  const day = localDay(now);
  validateMonthlyPlan(asset, day);
  const plan = asset.monthlyPlan;
  check(Number.isInteger(index) && index >= 0 && index < plan.months);
  const payments = plan.payments.filter(row => row.index !== index);
  const next = { ...asset, monthlyPlan: { ...plan, payments } };
  if (input) {
    const payment = { index, date: input.date, amountMinor: parsePaise(input.amount) };
    if (asset.typeId === "mutual_funds") {
      payment.units = decimal(input.units)?.toFixed();
      const nav = decimal(input.nav);
      check(nav?.gt(0), "Enter the current NAV.");
      next.cmp = nav.toFixed();
      Object.assign(next, priceFields(asset, next.cmp));
    }
    payments.push(payment);
    payments.sort((a, b) => a.index - b.index);
  }
  return { ...next, ...totals(next, day) };
}
