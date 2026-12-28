import { bookPatch, readBook } from "./book";
import { checkTradeAppend, checkTradeLinks, withTradeCash } from "./tradeCash";
import { recordAction, recordTrade } from "../wealth/trades";
import { importPatch } from "../imports/patch";

const date = "2024-01-01";
const account = { kind: "open", id: "cash", date, name: "Daily", type: "Cash", currency: "INR", group: "", value: 10000 };
const usd = { ...account, name: "Broker", currency: "USD", id: "us" };
const book = { version: 1, events: [account, usd] };
const buy = { kind: "buy", name: "Oak", id: "buy1", date, currency: "INR", quantity: "2.5", price: "10", fee: "0.50" };
const bought = recordTrade(null, buy);
const sold = recordTrade(bought, { ...buy, id: "sell1", kind: "sell", quantity: "1", price: "15", fee: "0.25" });
const order = { changes: new Map(), additions: [bought] };
const linked = withTradeCash(order, book, { INR: "cash" });
const paid = importPatch({ assets: [], accountBook: book }, linked);

test("optional net cash in lieu reverses and reposts on correction", () => {
  const action = { kind: "bonus", id: "bn", date, currency: "INR", count: "1", per: "2", market: "8", cash: "2" };
  const credited = recordAction(bought, action);
  const batch = { changes: new Map([[bought, credited]]), additions: [] };
  expect(withTradeCash(batch, paid.accountBook, {})).toBe(batch);
  const posted = withTradeCash(batch, paid.accountBook, { INR: "cash" }).accountBook;
  checkTradeAppend(paid.accountBook, posted, [bought], [credited]);
  expect(readBook(posted).accounts.get("cash").balance).toBe(7650);
  const fixed = recordAction(credited, { ...action, id: "bn2", cash: "2.50" }, action.id);
  const revised = withTradeCash({ changes: new Map([[credited, fixed]]), additions: [], reverseTrades: "fix" },
    posted, { INR: "cash" }).accountBook;
  checkTradeAppend(posted, revised, [credited], [fixed]);
  expect(readBook(revised).accounts.get("cash").balance).toBe(7700);
  expect(() => checkTradeLinks([fixed], readBook(posted))).toThrow();
});

test("posts net trade amounts only once and preserves the trade on cash reversal", () => {
  expect(withTradeCash(order, book, {})).toBe(order);
  checkTradeAppend(book, paid.accountBook, [], paid.assets);
  expect(readBook(paid.accountBook).accounts.get("cash").balance).toBe(7450);
  const changes = new Map([[bought, sold]]);
  const sale = importPatch(paid, withTradeCash({ changes, additions: [] }, paid.accountBook, { INR: "cash" }));
  checkTradeAppend(paid.accountBook, sale.accountBook, paid.assets, sale.assets);
  expect(readBook(sale.accountBook).accounts.get("cash").balance).toBe(8925);
  expect(sale.assets[0].realizedMinor).toBe(455);
  const undo = { kind: "undo", date, original: "sell1", id: "undo" };
  const reversed = bookPatch(sale, undo);
  const state = readBook(reversed.accountBook);
  expect(state.accounts.get("cash").balance).toBe(7450);
  expect(state.tradeLinks.has("sell1")).toBe(false);
  expect(sale.assets[0].shares).toBe(1.5);
  expect(() => bookPatch(reversed, { ...undo, id: "undo2" })).toThrow();
  expect(() => withTradeCash(order, reversed.accountBook, { INR: "cash" })).toThrow();
});

test("only new executions settle, including a mixed currency batch and a legacy opening lot", () => {
  const dollar = recordTrade(null, { ...buy, currency: "USD", id: "us-buy" });
  const legacy = { id: 7, typeId: "stocks", shares: 2, name: "Old", invested: 30, cmp: 16 };
  const next = recordTrade(legacy, { ...buy, id: "new" });
  const mixed = { changes: new Map([[legacy, next], [bought, { ...bought }]]), additions: [dollar] };
  const state = readBook(withTradeCash(mixed, book, { INR: "cash", USD: "us" }).accountBook);
  expect([...state.tradeLinks.keys()]).toEqual(["new", "us-buy"]);
  checkTradeLinks([next, dollar], state);
  expect(withTradeCash(mixed, book, { INR: "cash" }).accountBook.events).toHaveLength(3);
});

test("invalid accounts, stale selections and altered or missing sources cannot post", () => {
  expect(() => importPatch({ assets: [], accountBook: { ...book } }, linked)).toThrow(/changed/);
  expect(() => withTradeCash(order, book, { INR: "us" })).toThrow(/currency/);
  const archived = { kind: "archive", account: "cash", id: "end", date };
  for (const events of [[account, archived], [{ ...account, date: "2024-01-02" }]]) {
    expect(() => withTradeCash(order, { version: 1, events }, { INR: "cash" })).toThrow(/active/);
  }
  const event = paid.accountBook.events.at(-1);
  expect(() => bookPatch({ accountBook: book }, event)).toThrow(/together/);
  expect(() => readBook({ version: 1, events: [account, { ...event, value: -1 }] })).toThrow();
  const state = readBook(paid.accountBook);
  for (const rows of [[], [bought, bought], [{ ...bought, name: "Other" }], [{ ...bought, invested: 1 }]]) {
    expect(() => checkTradeLinks(rows, state)).toThrow();
  }
  expect(() => checkTradeAppend(book, paid.accountBook, [bought], paid.assets)).toThrow();
});
