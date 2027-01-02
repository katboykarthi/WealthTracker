import { cashLabel, cashTotals, reportGroups, selectCash } from "./cashFlow";
import { buildCashRecord, savingsRate } from "./records";
import { reviewStatement, statementBatch } from "../imports/statement";
import { buildMonthlyTrendData } from "../../utils/dateFilters";

const credit = { name: "Transfer", amount: "500.01", currency: "INR", month: "2024-02", credit: true };
const transfer = { ...credit, treatment: "transfer" };
const entry = input => buildCashRecord(input).entry;

test("explicit transfer legs leave earnings, spending and net unchanged, even across months", () => {
  const incoming = entry(transfer);
  const outgoing = entry({ ...transfer, month: "2024-01", credit: false });
  expect(cashLabel(incoming, true)).toBe("Transfer in");
  expect(cashLabel(outgoing, false)).toBe("Transfer out");
  expect(cashTotals([incoming], [outgoing])).toEqual({ income: 0, expense: 0, net: 0 });
  expect(buildMonthlyTrendData([incoming], [outgoing])).toEqual([]);
  expect(cashTotals([incoming, entry(credit)], [{ amount: 7 }])).toEqual({ income: 500.01, expense: 7, net: 493.01 });
  expect(reportGroups([incoming], [outgoing])).toMatchObject({
    transfers: 2,
    incomeTransfers: 1,
    expenseTransfers: 1,
  });
  expect(reportGroups([], [outgoing])).toMatchObject({
    transfers: 1,
    incomeTransfers: 0,
    expenseTransfers: 1,
  });
});

test("a credit refund offsets spending on its own date, without inflating income", () => {
  const refund = entry({ ...credit, treatment: "refund", amount: "2.15" });
  const jan = { date: "2024-01-31", amount: 2.15 };
  const feb = { date: "2024-02-29", amount: 0.1 };
  expect(cashTotals([refund], [jan, feb])).toEqual({ income: 0, expense: 0.1, net: -0.1 });
  expect(buildMonthlyTrendData([refund], [jan, feb])).toEqual([
    { month: "Jan 2024", income: 0, expense: 2.15, net: -2.15 },
    { month: "Feb 2024", income: 0, expense: -2.05, net: 2.05 },
  ]);
  expect(savingsRate(0, -2.05)).toBe("—");
  expect(savingsRate(100, -2.05)).toBe("102.1%");
  expect(savingsRate(100, 102.05)).toBe("-2.1%");
  expect(savingsRate(100, 100.01)).toBe("0.0%");
  expect(cashTotals([{ ...refund, amount: null }], [jan])).toEqual({ income: 0, expense: null, net: null });
  const usd = { ...refund, currency: "USD" };
  expect(cashTotals([usd], [jan]).net).toBeNull();
  expect(selectCash([usd], [jan], "INR").incomes).toEqual([]);
});

test("reclassification preserves dated statement identity, duplicate matching and the other account", () => {
  const line = { name: "Refund", date: "2024-02-29", reference: "A", minor: 50001, occurrence: 1, line: 4 };
  const [record] = statementBatch([line], "Savings", "batch").incomeEntries;
  const updated = entry({ ...transfer, record, name: line.name });
  expect(updated).toMatchObject({ ...record, cashTreatment: "transfer" });
  expect(record.cashTreatment).toBeUndefined();
  expect(reviewStatement([line], [updated], [], " savings ")[0].duplicate).toBe(true);
  expect(reviewStatement([line], [updated], [], "Current")[0].duplicate).toBe(false);
  const reset = entry({ ...credit, name: line.name, record: updated, treatment: "standard" });
  expect(reset).not.toHaveProperty("cashTreatment");
  expect(cashTotals([reset], []).income).toBe(500.01);
});

test("only an incoming record may be classified as an expense refund", () => {
  expect(buildCashRecord({ ...credit, treatment: "refund", credit: false }).error).toBeTruthy();
  expect(buildCashRecord({ ...credit, treatment: "unrecognized" }).error).toBeTruthy();
});
