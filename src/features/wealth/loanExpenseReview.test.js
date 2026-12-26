import { cashKey } from "../accounts/book";
import { recordPayment } from "./payments";
import { changeLoanMatch, loanExpenseReview, loanMatches } from "./loanExpenseReview";

const date = "2025-03-10";
const loan = recordPayment({ id: 0, value: 200, name: "Loan" },
  { id: "paid", kind: "payment", date, principal: "100", interest: "20", fee: "5" }, date);
const row = { id: 0, date, name: "Transfer to lender", amount: "125.00" };

test("matches preserve typed identity, survive retries and release only the chosen expense", () => {
  const profile = { expenses: [row, { ...row, id: "0" }], liabilities: [loan, { ...loan, id: 1 }] };
  const action = { loanId: 0, paymentId: "paid", expenseKey: cashKey("expenses", 0) };
  const linked = { ...profile, liabilities: changeLoanMatch(profile, action) };
  const other = cashKey("expenses", "0");
  expect(loanMatches(linked).get(action.expenseKey)).toEqual({ loanId: 0, paymentId: "paid" });
  expect(() => changeLoanMatch(linked, { ...action, loanId: 1 })).toThrow();
  expect(() => changeLoanMatch(linked, { ...action, remove: true, expenseKey: other })).toThrow();
  expect(changeLoanMatch(linked, { ...action, loanId: 1, expenseKey: other })[1].payments[0].expenseKey).toBe(other);
  expect(recordPayment(linked.liabilities[0],
    { id: "paid", kind: "payment", date, principal: "100", interest: "20", fee: "5" }, date)).toEqual(linked.liabilities[0]);
  expect(changeLoanMatch(linked, { ...action, remove: true })).toEqual(profile.liabilities);
  for (const patch of [{ amount: 100 }, { currency: "USD" }, { date: "2025-03-11" }, { id: "0" }]) {
    expect(() => loanMatches({ ...linked, expenses: [{ ...row, ...patch }] })).toThrow();
  }
});

test("review leaves same-day choices unselected, keeps typed IDs and excludes ineligible records", () => {
  const expenses = [row, { ...row, id: "0", statement: { reference: "B" } },
    { ...row, id: 1, cashTreatment: "transfer" }, { ...row, id: 2, amount: "100" },
    { ...row, id: 3, currency: "USD" }, { ...row, id: 4, date: "2025-03-11" }];
  const profile = { expenses, liabilities: [loan] };
  const before = JSON.stringify(profile);
  const used = cashKey("expenses", 0);
  const review = loanExpenseReview(profile, 0, "paid", new Set([used]));
  expect(review).toMatchObject({ totalLabel: "INR 125.00", principalLabel: "INR 100.00", selectedId: "",
    candidates: [{ id: used, disabled: true }, { id: cashKey("expenses", "0"), reference: "B", disabled: false }] });
  expect(JSON.stringify(profile)).toBe(before);
});

test("ambiguous IDs and balance changes are never treated as repayment matches", () => {
  const profile = { expenses: [row, row], liabilities: [loan] };
  expect(loanExpenseReview(profile, 0, "paid", new Set()).candidates).toEqual([]);
  expect(() => loanExpenseReview({ ...profile, liabilities: [loan, loan] }, 0, "paid", new Set())).toThrow();
  const charged = recordPayment(loan, { id: "charge", kind: "charge", fee: "2", date }, date);
  expect(() => loanExpenseReview({ ...profile, liabilities: [charged] }, 0, "charge", new Set())).toThrow();
});
