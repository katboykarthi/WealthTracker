import { reconcileLoan, recordPayment, reviewPayment, validatePaymentHistory } from "./payments";

const loan = { id: 1, principal: 1000, value: 450, startDate: "2024-01-01" };
const date = "2024-02-29";
const first = { id: "p", kind: "payment", date, principal: "30.01", interest: "5", fee: "1.10" };
test("review distinguishes retries from repeated splits and preserves existing expense links", () => {
  const paid = recordPayment(loan, first, date);
  paid.payments[0].expenseKey = "expenses:1";
  const second = { ...first, id: "second", interest: "5.00", fee: "1.1" };
  expect(reviewPayment(paid, first, date)).toEqual({ updated: paid, repeat: null });
  const review = reviewPayment(paid, second, date);
  expect(review.repeat).toMatchObject({ id: "second", before: 41999, after: 38998, fee: 110 });
  expect(review.repeat).not.toHaveProperty("expenseKey");
  expect(review.updated.payments[0]).toEqual(paid.payments[0]);
  expect(paid.payments).toHaveLength(1);
  expect(reviewPayment(paid, { ...second, interest: "4", fee: "2.10" }, date).repeat).toBeNull();
  expect(reviewPayment(paid, { ...second, date: "2024-02-28" }, date).repeat).toBeNull();
  expect(() => reviewPayment(paid, { ...second, id: first.id, fee: "2" }, date)).toThrow();
});

test("the same principal across repayment types is flagged even after a reconciliation", () => {
  const input = { ...first, interest: "0" };
  const paid = recordPayment(loan, input, date);
  const revised = reconcileLoan(paid, { ...paid, value: 425 }, date, "adjust");
  expect(reviewPayment(revised, { ...input, kind: "prepayment", id: "extra" }, date).repeat)
    .toMatchObject({ before: 42500, after: 39499, principal: 3001 });
});

test("an unpaid charge cannot duplicate a paid fee", () => {
  const charge = { kind: "charge", id: "charge", date, fee: "5" };
  const charged = recordPayment(loan, charge, date);
  const another = { ...charge, id: "again" };
  expect(reviewPayment(charged, another, date).repeat).toMatchObject({ before: 45500, after: 46000 });
  expect(reviewPayment(charged, { ...another, kind: "payment", principal: "0" }, date).repeat).toBeNull();
});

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
