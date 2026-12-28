import { parsePaise } from "../../utils/amounts";
import { calendarDay, ledgerId } from "../accounts/identity";
import { scales } from "../accounts/book";
import { equal } from "../../services/database/equal";

function check(valid) {
  if (!valid) throw Error("Check the payment split, date and remaining principal.");
}

export function validatePaymentHistory(loan) {
  const seen = new Set();
  const rows = loan.payments === undefined ? [] : loan.payments;
  check(Array.isArray(rows));
  let last;
  for (const row of rows) {
    const { id, date, kind, currency, scale, before, principal, interest, fee, after } = row;
    const matched = Object.hasOwn(row, "expenseKey");
    if (matched) check(["payment", "prepayment"].includes(kind) && typeof row.expenseKey === "string" && row.expenseKey);
    check(Object.keys(row).length === (matched ? 11 : 10) && ledgerId(id) && !seen.has(id) && calendarDay(date) &&
      (!loan.startDate || date >= loan.startDate) && (last === undefined || before === last) &&
      ["payment", "prepayment", "charge", "balance"].includes(kind) && currency === (loan.currency || "INR") &&
      scales[currency] === 2 && scale === 2);
    for (const n of [before, principal, interest, fee, after]) check(Number.isSafeInteger(n) && n >= 0);
    const total = principal + interest + fee;
    check(Number.isSafeInteger(total) && (kind === "balance" ? total === 0 : total > 0));
    if (kind === "balance") check(after !== before);
    else if (kind === "charge") check(principal === 0 && interest === 0 && after === before + fee);
    else check(after === before - principal && (kind !== "prepayment" || (principal > 0 && interest === 0)));
    check(parsePaise(before / 100) === before && parsePaise(after / 100) === after);
    last = after;
    seen.add(id);
  }
  if (rows.length) check(last === parsePaise(loan.value));
  return rows;
}

// Keep the lender balance editable. A manual change after the first payment
// is a separate reconciliation, so the next posting has an auditable opening.
export function reconcileLoan(record, updated, day, id) {
  const rows = validatePaymentHistory(record);
  if (!rows.length) return updated;
  const before = parsePaise(record.value);
  const after = parsePaise(updated.value);
  const payments = before === after ? rows : [...rows, {
    id, kind: "balance", date: day, currency: record.currency || "INR", scale: 2,
    before, principal: 0, interest: 0, fee: 0, after,
  }];
  const result = { ...updated, payments };
  validatePaymentHistory(result);
  return result;
}

export function recordPayment(loan, input, today) {
  const rows = validatePaymentHistory(loan);
  const { id, kind, date } = input;
  check(["payment", "prepayment", "charge"].includes(kind) &&
    calendarDay(today) && calendarDay(date) && date <= today && (!loan.startDate || date >= loan.startDate));
  const before = parsePaise(loan.value ?? loan.principal);
  const principal = parsePaise(input.principal || "0");
  const interest = parsePaise(input.interest || "0");
  const fee = parsePaise(input.fee || "0");
  const amounts = { id, kind, date, principal, interest, fee, currency: loan.currency || "INR", scale: 2 };
  const prior = rows.find(row => row.id === id);
  if (prior) {
    check(equal(prior, { ...amounts, before: prior.before, after: prior.after,
      ...(prior.expenseKey && { expenseKey: prior.expenseKey }) }));
    return loan;
  }
  const after = kind === "charge" ? before + fee : before - principal;
  const updated = { ...loan, value: after / 100, payments: [...rows, { ...amounts, before, after }] };
  validatePaymentHistory(updated);
  return updated;
}

// Retries keep their ID. A fresh ID can still describe the same lender entry.
// Principal-only payments and prepayments can represent the same cash outflow.
export function reviewPayment(loan, input, today) {
  const updated = recordPayment(loan, input, today);
  if (updated === loan) return { updated, repeat: null };
  const next = updated.payments.at(-1);
  const repeated = loan.payments?.some(row =>
    row.date === next.date && (row.kind === "charge") === (next.kind === "charge") &&
    row.principal === next.principal && row.interest === next.interest && row.fee === next.fee);
  return { updated, repeat: repeated ? next : null };
}
