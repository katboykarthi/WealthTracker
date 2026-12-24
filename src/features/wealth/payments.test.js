import { reconcileLoan, recordPayment, validatePaymentHistory } from "./payments";

const loan = { id: 1, principal: 1000, value: 450, startDate: "2024-01-01" };
const date = "2024-02-29";
const first = { id: "p", kind: "payment", date, principal: "30.01", interest: "5", fee: "1.10" };
test("manual reconciliation preserves the payment chain and validates both boundaries", () => {
  const paid = recordPayment(loan, first, date);
  const revised = reconcileLoan(paid, { ...paid, value: 425 }, date, "change");
  expect(revised.payments[1]).toMatchObject({ kind: "balance", before: 41999, after: 42500 });
  const next = recordPayment(revised, { ...first, id: "second" }, date);
  expect(next.value).toBe(394.99);
  expect(() => validatePaymentHistory({ ...next, value: 395 })).toThrow();
  expect(() => validatePaymentHistory({ ...next, payments: next.payments.filter(row => row.kind !== "balance") })).toThrow();
  expect(() => reconcileLoan(paid, { ...paid, startDate: "2024-03-01" }, date, "change")).toThrow();
});
test("only principal reduces outstanding, with separate prepayments and unpaid charges", () => {
  const posted = recordPayment(loan, first, date);
  expect(posted.value).toBe(419.99);
  expect(posted.payments[0]).toMatchObject({ before: 45000, after: 41999, interest: 500, fee: 110 });
  expect(recordPayment(posted, first, date)).toBe(posted);
  expect(() => recordPayment(posted, { ...first, interest: "6" }, date)).toThrow();
  const charged = recordPayment(posted, { id: "fee", kind: "charge", date, fee: "0.01" }, date);
  expect(charged.value).toBe(420);
  const paid = recordPayment(charged, { id: "last", kind: "prepayment", date, principal: "420" }, date);
  expect(paid.value).toBe(0);
  expect(paid.payments).toHaveLength(3);
  expect(loan.value).toBe(450);
});
test.each([{ principal: "451" }, { date: "2024-03-01" }, { date: "2023-12-31" }, { kind: "other" },
  { fee: "-1" }, { principal: "1.001" }, { kind: "charge" }, { kind: "prepayment" }])(
  "invalid activity fails without changing balance %#", patch => {
    expect(() => recordPayment(loan, { ...first, ...patch }, date)).toThrow();
  }
);
