import { importPatch } from "./patch";
import { reviewPortfolioRows } from "./portfolioBatch";
import { recordTrade } from "../wealth/trades";
import { valueWealth } from "../wealth/valuation";

const stock = recordTrade(null, { id: "first", date: "2023-01-01", kind: "buy", quantity: "1",
  price: "5", fee: "0", currency: "USD", name: "Stock" });
const state = { assets: [{ ...stock, id: 0 }], incomes: [], expenses: [] };
const holdings = valueWealth(state.assets, [], "USD").holdings;
function parse(mode, lines, rows = holdings, incomes = state.incomes) {
  let count = 0;
  return { mode, holdings: rows, reviewedIncomes: incomes,
    rows: reviewPortfolioRows(mode, lines.join("\n"), rows, incomes, "USD", () => "batch-" + ++count) };
}
const apply = (portfolioBatch, source = state) => importPatch(source, { portfolioBatch });

test("only selected trades replay in order, with no second posting or phantom purchase", () => {
  const buy = "2023-01-02,buy,Stock,2,10,0";
  const batch = parse("trades", [buy, buy, "2023-01-03,sell,Stock,3,11,0.15",
    "2023-01-01,buy,Stock,1,5.00,0.00", "invalid", "2023-01-02,buy,Stock,1,4,0"]);
  expect(batch.rows.map(row => row.state)).toEqual(["ready", "duplicate", "ready", "duplicate", "malformed", "malformed"]);
  expect(() => apply(batch)).toThrow();
  batch.rows[2].selected = true;
  expect(() => apply(batch)).toThrow();
  batch.rows[0].selected = true;
  const patch = apply(batch);
  expect(patch.assets[0].trades).toHaveLength(3);
  expect(apply(batch)).toEqual(patch);
  expect(state.assets[0].trades).toHaveLength(1);
  expect(Object.keys(patch)).toEqual(["assets"]);
});

test("dividends preserve numeric zero IDs, reject conflicts and cannot target a similarly named holding", () => {
  const row = "2024-01-01,Stock,2.50,USD";
  const batch = parse("dividends", [row, row, "2022-01-01,Stock,1,USD", "2024-01-01,Stock,1,INR"]);
  expect(batch.rows.map(item => item.state)).toEqual(["ready", "duplicate", "malformed", "malformed"]);
  batch.rows[0].selected = true;
  const patch = apply(batch);
  expect(patch.assets).toBe(state.assets);
  expect(patch.incomes).toEqual([expect.objectContaining({ linkedAssetId: 0, amount: 2.5, incomeType: "dividend" })]);
  expect(parse("dividends", [row], holdings, patch.incomes).rows[0].state).toBe("duplicate");
  expect(parse("dividends", [row], [...holdings, { ...holdings[0], id: "0" }]).rows[0].state).toBe("malformed");
  expect(() => apply(batch, { ...state, incomes: [] })).toThrow();
  expect(() => apply(batch, { ...state, assets: [] })).toThrow();
  expect(() => parse("dividends", Array(101).fill(row))).toThrow();
});
