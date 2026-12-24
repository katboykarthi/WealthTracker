import { bookPatch, readBook } from "../accounts/book";
import { checkTradeAppend, withTradeCash } from "../accounts/tradeCash";
import { correctTrade, recordTrade, repriceStock } from "../wealth/trades";
import { brokerBatch, parseBrokerFile, reviewBroker } from "./broker";
import { importPatch } from "./patch";
import { undoTrades } from "./undoTrades";

const date = "2024-02-01";
const opening = { id: "daily", kind: "open", type: "Cash", currency: "INR", group: "", date, name: "Daily", value: 10000 };
const book = { version: 1, events: [opening] };
const buy = { id: "purchase", name: "Oak", date, kind: "buy", currency: "INR", quantity: "2", price: "10", fee: "1" };
const stock = recordTrade(null, buy);
const csv = async (assets, lines) => {
  const rows = await parseBrokerFile({ name: "test.csv", text: async () =>
    ["Trade ID,Date,Stock,Currency,Side,Shares,Price,Fees", ...lines].join("\n") });
  return brokerBatch(reviewBroker(rows, assets, "Demo"), "Demo", "import1");
};
const reverse = state => importPatch(state, undoTrades(state.assets, state.goals, state.accountBook, "import1", "u"));
const purchase = "P,2024-02-01,Oak,INR,Buy,2,10,1";
const sale = "S,2024-02-02,Oak,INR,Sell,1,15,0.25";

test("undo removes imported fills, keeps the manual match and reverses only active cash", async () => {
  const batch = await csv([stock], [purchase, sale, "B,2024-02-01,Pine,INR,Buy,3,2,0"]);
  const linked = withTradeCash(batch, book, { INR: "daily" });
  const state = { ...importPatch({ assets: [stock], accountBook: book }, linked), goals: [] };
  const result = reverse(state);
  expect(result.assets).toEqual([stock]);
  checkTradeAppend(state.accountBook, result.accountBook, state.assets, result.assets);
  expect(readBook(result.accountBook).accounts.get("daily").balance).toBe(10000);
  const prior = bookPatch(state, { kind: "undo", date: "2024-02-03", id: "earlier",
    original: state.accountBook.events.at(-1).id });
  expect(readBook(reverse({ ...state, ...prior }).accountBook).accounts.get("daily").balance).toBe(10000);
});

test("opening holding retains its original broker rounding and fields", async () => {
  const old = { id: 7, name: "Oak", typeId: "stocks", value: 30.01, shares: 2, invested: 20, cmp: 15 };
  const batch = await csv([old], [sale]);
  const traded = batch.changes.get(old);
  expect(reverse({ assets: [traded], goals: [] }).assets).toEqual([old]);
  expect(reverse({ assets: [repriceStock(traded, "16")], goals: [] }).assets[0].value).toBe(32);
});

test("dependent trades, a goal or edited holding prevent destructive undo", async () => {
  const [added] = (await csv([], [purchase])).additions;
  const goal = { trackBy: "asset", linkedAssetId: added.id };
  expect(() => reverse({ assets: [added], goals: [goal] })).toThrow(/goal/);
  expect(() => reverse({ assets: [recordTrade(added, buy)], goals: [] })).toThrow(/Later/);
  expect(() => reverse({ assets: [repriceStock(added, "20")], goals: [] })).toThrow(/edited/);
  expect(() => correctTrade(added, added.trades[0].id, buy)).toThrow(/broker/);
});

test("correction recomputes downstream FIFO and rejects overselling", () => {
  const sold = recordTrade(stock, { ...buy, kind: "sell", id: "sale", quantity: "1", price: "15", fee: "0.25" });
  const corrected = correctTrade(sold, buy.id, { ...buy, id: "new", price: "12" });
  expect(corrected).toMatchObject({ cmp: 12, shares: 1, invested: 12.5, realizedMinor: 225 });
  expect(sold.realizedMinor).toBe(425);
  expect(() => correctTrade(sold, buy.id, { ...buy, id: "new", quantity: "0.5" })).toThrow(/more shares/);
});
