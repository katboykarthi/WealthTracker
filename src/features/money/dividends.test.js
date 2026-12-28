import { linkedDividends, dividendFlows } from "./dividends";

const stock = { typeId: "stocks", id: 0, shares: 0, currency: "USD", trades: [
  { kind: "buy", date: "2025-01-05" }, { kind: "sell", date: "2025-01-20" },
] };
const row = { id: 0, name: "Payment", currency: "USD", incomeType: "dividend", linkedAssetId: 0,
  amount: "2.05", date: "2025-01-30" };
const day = "2025-02-01";

test("receipt details reconcile to returns even after a sale and keep typed identities", () => {
  const other = { ...stock, id: "0" };
  const rows = [row, { ...row, id: "0", amount: "1.03" }, { ...row, id: 2, linkedAssetId: "0" },
    { ...row, id: 3, date: "2025-01-04" }, { ...row, id: 4, date: "2025-02-02" },
    { ...row, id: 5, cashTreatment: "refund" }, { ...row, id: 6, currency: "INR" }];
  const args = [[stock, other], "USD", rows, day];
  const result = linkedDividends(...args);
  expect(result.get(stock).rows.map(item => item.entry.id)).toEqual([0, "0"]);
  expect(result.get(other).total).toBe(205);
  expect(result.get(stock).total).toBe(308);
  expect(dividendFlows(...args).byStock.get(stock).map(item => item.amount)).toEqual([205, 103]);
});

test("ambiguous links never show invented receipts", () => {
  expect(linkedDividends([stock, stock], "USD", [row], day).size).toBe(0);
  expect(linkedDividends([stock], "USD", [row, row], day).size).toBe(0);
});
