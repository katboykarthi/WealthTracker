/** @jest-environment node */
import * as XLSX from "xlsx";
import { Blob } from "buffer";
import { brokerBatch, brokerTemplate, parseBrokerFile, reviewBroker } from "./broker";
import { importHistory } from "./history";
import { importPatch } from "./patch";
import { recordTrade, stockHistory } from "../wealth/trades";
import { makeBackup } from "../backup/archive";
import { reviewRestore } from "../backup/restore";
import { readBook, historyMonth } from "../accounts/book";
import { withTradeCash, checkTradeAppend } from "../accounts/tradeCash";
import { undoTrades } from "./undoTrades";

const day = "2025-01-01";
const header = "Trade ID,Date,Stock,Currency,Side,Shares,Price,Fees";
const buy = "B1,2024-03-01,Oak,USD,Buy,2.50,10,0.50";
const sell = "S1,2024-03-02,Oak,USD,Sell,1,15,0.25";
const pine = "P1,2024-03-01,Pine,INR,Buy,3,100,1";
const file = (...lines) => parseBrokerFile({ name: "sample.csv", text: async () => lines.join("\n") }, day);
const parse = (...lines) => file(header, ...lines);

test("execution and exchange exports preserve identifiers, directions, fees and settlement dates", async () => {
  const [us] = await file("Exec ID,Exec Date,Ticker,Trade Currency,Side,Fill Qty,Fill Price,Total Fees,Asset Class,Settle Date",
    "0009,2024-03-01,OAK,USD,B,2.5,10,0.50,STK,2024-03-05");
  expect(us).toMatchObject({ reference: "0009", symbol: "OAK", settlement: "2024-03-05",
    trade: { kind: "buy", currency: "USD", grossMinor: 2500, feeMinor: 50 } });
  const labels = "Exchange Trade No.,Trade_Date,TradingSymbol,Currency Code,B/S,Trade Qty,Trade Rate,Total Charges,Segment";
  const [sale, option] = await file(labels, "091,2024-03-01,TEST,INR,S,1,99,1,NSE-CM", "092,2024-03-01,TEST,INR,S,1,99,1,FNO");
  expect(sale).toMatchObject({ symbol: "TEST", trade: { kind: "sell", currency: "INR", feeMinor: 100 } });
  expect(option.error).toMatch(/equity/);
  await expect(file(labels + ",Trade ID")).rejects.toThrow(/ambiguous reference/);
});

test("by default settlement dates stay in the preview and do not change fill matching or saved history", async () => {
  const rows = await file(header + ",Settlement_Date", buy + ",2024-03-05", sell + ",2024-03-04", pine + ",");
  expect(rows.map(row => row.settlement)).toEqual(["2024-03-05", "2024-03-04", undefined]);
  const reviewed = reviewBroker(rows, [], "Demo");
  const saved = batch(reviewed);
  expect(saved).toEqual(batch(reviewBroker(await parse(buy, sell, pine), [], "Demo")));
  expect(reviewBroker(rows, saved.additions, "Demo")[0].error).toMatch(/already imported/i);
});

test("direct broker files require unambiguous dates and allow future settlement", async () => {
  const dates = ["2024-02-29", "2024-02-31", "03/04/2024", "2025-01-02", "2024-03-01"];
  const rows = await file(header + ",Settle Date", ...dates.map(date => buy + "," + date));
  for (const row of rows.slice(0, 3)) expect(row.error).toMatch(/settlement date/);
  expect(rows.slice(3).map(row => row.settlement)).toEqual(dates.slice(3));
  await expect(file(header + ",Settle Date,Settlement Date")).rejects.toThrow(/ambiguous settlement/);
});
const batch = rows => brokerBatch(rows, "Demo", "batch", { importedAt: "2025-01-01T12:00:00.000Z", today: day });

const settlementAccounts = { USD: "daily" };
const settledBatch = rows => brokerBatch(reviewBroker(rows, [], "Demo"), "Demo", "late", { today: day, settlementAccounts });

test("settlement moves only new cash across months and survives restore and undo", async () => {
  global.Blob = Blob;
  const rows = await file(header + ",Settlement Date", buy + ",2024-04-02", sell + ",2024-04-01", pine + ",");
  const accountBook = { version: 1, events: [{ kind: "open", date: "2024-03-15", name: "Daily", type: "Cash",
    id: "daily", value: 10000, group: "", currency: "USD" }] };
  const base = { assets: [], goals: [], accountBook };
  const patch = importPatch(base, withTradeCash(settledBatch(rows), accountBook, settlementAccounts));
  checkTradeAppend(accountBook, patch.accountBook, [], patch.assets);
  const [oak, other] = patch.assets;
  expect(other.trades[0].broker).not.toHaveProperty("settlementDate");
  expect(oak.trades.map(row => row.date)).toEqual(["2024-03-01", "2024-03-02"]);
  expect(oak.realizedMinor).toBe(455);
  expect(patch.accountBook.events.slice(1).map(row => [row.date, row.value]))
    .toEqual([["2024-04-01", 1475], ["2024-04-02", -2550]]);
  const account = readBook(patch.accountBook).accounts.get("daily");
  expect(historyMonth(account, "2024-03").closing).toBe(10000);
  expect(historyMonth(account, "2024-04").closing).toBe(8925);
  const review = async () => reviewRestore(await makeBackup("owner", patch).file.text(), makeBackup("owner", base));
  expect((await review()).patch).toEqual(patch);
  const state = { ...base, ...patch };
  const undone = importPatch(state, undoTrades(state.assets, state.goals, state.accountBook, "late", "undo"));
  checkTradeAppend(state.accountBook, undone.accountBook, state.assets, undone.assets);
  expect(undone.assets).toEqual([]);
  expect(undone.accountBook.events.slice(-2).map(row => row.date)).toEqual(["2024-04-01", "2024-04-02"]);
  expect(readBook(undone.accountBook).accounts.get("daily").balance).toBe(10000);
  const changed = { ...rows[0], settlement: "2024-04-03" };
  expect(reviewBroker([changed], patch.assets, "Demo")[0].error).toMatch(/conflicts with the saved settlement/);
  patch.accountBook.events[1].date = "2024-04-03";
  await expect(review()).rejects.toThrow();
  for (const invalid of ["2024-02-29", "2024-03-01", "2024-04-31", "2025-01-02", null]) {
    oak.trades[0].broker.settlementDate = invalid;
    expect(() => stockHistory(oak, day)).toThrow();
  }
});

test("settlement mode requires completed dates only on new cash postings", async () => {
  const rows = await file(header + ",Settlement Date", buy + ",", sell + ",2025-01-02");
  expect(() => settledBatch(rows)).toThrow(/Row 2 needs/);
  rows[0].settlement = rows[0].date;
  expect(() => settledBatch(rows)).toThrow(/Row 3 needs/);
  const [sameDay] = settledBatch(rows.slice(0, 1)).additions;
  expect(sameDay.trades[0].broker).not.toHaveProperty("settlementDate");
});
const manual = recordTrade(null, { id: "manual", name: "Oak", currency: "USD", date: "2024-03-01",
  kind: "buy", quantity: "2.5", price: "10", fee: "0.5" }, day);

test("links an exact manual buy, appends only the sale and reconciles after a round trip", async () => {
  const rows = await parse(sell, buy, pine);
  const entries = reviewBroker(rows, [manual], "Demo");
  expect(entries[1]).toMatchObject({ link: "manual", duplicate: true });
  expect(entries[0]).toMatchObject({ duplicate: true });
  expect(entries[2].duplicate).toBe(false);
  const changes = batch(entries);
  const { assets } = importPatch({ assets: [manual] }, changes);
  expect(assets[0]).toMatchObject({ id: manual.id, shares: 1.5, invested: 15.3, realizedMinor: 455 });
  expect(assets[0].trades).toHaveLength(2);
  expect(assets[0].trades[0]).toMatchObject({ id: "manual", broker: { reference: "B1" } });
  expect(manual.trades[0].broker).toBeUndefined();
  expect(assets[1]).toMatchObject({ currency: "INR", invested: 301, shares: 3 });
  expect(importHistory([], [], assets)).toMatchObject([{ kind: "trades", account: "Demo", count: 3 }]);
  expect(reviewBroker(rows, assets, " DEMO ").every(row => row.error === "Already imported.")).toBe(true);
  expect(() => importPatch({ assets: [{ ...manual }] }, changes)).toThrow(/available/);
  expect(() => batch(reviewBroker(rows, assets, "Demo"))).toThrow();
  expect(reviewBroker(rows, assets, "Other")[1]).toMatchObject({ duplicate: true, stock: undefined });
  const changed = await parse(buy.replace("0.50", "0.60"), pine.replace("P1", "S1"));
  expect(reviewBroker(changed, assets, "Demo").every(row => row.error.includes("conflicts"))).toBe(true);
});

test("only unique manual matches establish a same-day execution time for later imports", async () => {
  const sale = sell.replace("03-02", "03-01");
  const review = async (...lines) => reviewBroker(await file(header + ",Trade Time", ...lines), [manual], "Demo");
  const [earlier, match] = await review(sale + ",09:00", buy + ",10:00");
  expect(earlier.error).toMatch(/before a saved trade/);
  expect(match.link).toBe("manual");
  expect(batch([match]).changes.get(manual).trades).toHaveLength(1);
  const [later] = await review(sale + ",10:01", buy + ",10:00");
  expect(batch([later]).changes.get(manual).realizedMinor).toBe(455);
  const [tied] = await review(sale + ",10:00", buy + ",10:00");
  expect(tied.note).toMatch(/after all saved/);
  const [unknown] = await review(sale + ",09:00", buy + ",10:00", buy + ",11:00");
  expect(unknown.note).toMatch(/after all saved/);
  const [priorDay] = await review(sale.replace("03-01", "02-29") + ",11:00");
  expect(priorDay.error).toMatch(/precedes saved history/);
});

test("manual fill mismatches and ambiguous matches never silently post twice", async () => {
  const [mismatch] = reviewBroker(await parse(buy.replace("10,", "11,")), [manual], "Demo");
  expect(mismatch.error).toMatch(/mismatch/);
  const rows = await parse(buy, buy.replace("B1", "B2"));
  expect(reviewBroker(rows, [manual], "Demo").every(row => row.error)).toBe(true);
  expect(reviewBroker(rows, [manual, { ...manual, id: 2 }], "Demo")[0].error).toMatch(/Ambiguous/);
  const repeated = reviewBroker(await parse(buy, buy), [], "Demo");
  expect(repeated.every(row => row.error.includes("Repeated"))).toBe(true);
  const distinct = batch(reviewBroker(rows, [], "Demo"));
  expect(distinct.additions[0].shares).toBe(5);
});

test("sorts by date, respects file order within the day and blocks impossible selections", async () => {
  const entries = reviewBroker(await parse(sell, buy), [], "Demo");
  expect(batch(entries).additions[0].realizedMinor).toBe(455);
  expect(() => batch([entries[0]])).toThrow(/start with a buy/);
  expect(() => batch([entries[1], { ...entries[0], trade: { ...entries[0].trade, quantity: "3", grossMinor: 4500 } }]))
    .toThrow(/more shares/);
  const same = reviewBroker(await parse(sell.replace("03-02", "03-01"), buy), [], "Demo");
  expect(() => batch(same)).toThrow(/start with a buy/);
  const existing = { typeId: "stocks", name: "Old", symbol: "OAK", currency: "USD",
    id: 8, shares: 4, invested: 40, cmp: 12, value: 48 };
  const [entry] = reviewBroker(await parse(sell), [existing], "Demo");
  expect(entry.note).toMatch(/opening lot/);
  expect(batch([entry]).changes.get(existing)).toMatchObject({ shares: 3, realizedMinor: 475, value: 36 });
});

test("direct CSV uses a separate ISO execution timestamp only on the printed trade day", async () => {
  const [ok, mismatch, invalid] = await file(header + ",Order_Execution_Time",
    buy + ",2024-03-01 10:00:01.123", buy + ",2024-03-02 10:00", buy + ",01/03/24 10:00");
  expect(ok.time.label).toBe("10:00:01.123");
  expect(mismatch.error).toMatch(/must match the trade date/);
  expect(invalid.error).toMatch(/execution time/);
  const [standalone] = await file(header.replace("Date", "Trade Timestamp"),
    buy.replace("2024-03-01", "2024-03-01T15:45:00Z"));
  expect(standalone).toMatchObject({ date: "2024-03-01", time: { zoned: true } });
  await expect(file(header + ",Trade Time,Execution Timestamp", buy + ",10:00,2024-03-01 11:00"))
    .rejects.toThrow(/ambiguous time/);
});

test.each(["xls", "xlsx"])("reads reordered %s columns and ignores client data", async bookType => {
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([
    ["Symbol", "Execution ID", "Trade_Date", "Trade Type", "Qty", "CCY", "Total fees", "Price", "Client code", "Settlement Date", "Fill Timestamp"],
    ["Oak", "00001", 45352, "BUY", "1.000000000000000001", "usd", 0, 10, "Private", 45355, 45352.625],
    ["Oak", 1234567890123456, 45352, "BUY", 1, "USD", 0, 10, "Private", 45355, 45352.625],
  ]));
  const rows = await parseBrokerFile({ name: "test." + bookType,
    arrayBuffer: async () => XLSX.write(book, { bookType, type: "array" }) }, day);
  expect(rows[0]).toMatchObject({ date: "2024-03-01", settlement: "2024-03-04", reference: "00001",
    time: { label: "15:00:00" }, trade: { quantity: "1.000000000000000001" } });
  expect(rows[1].error).toMatch(/as text/);
  expect(JSON.stringify(rows)).not.toContain("Private");
});

test("requires unambiguous headers, explicit fees, supported units, valid dates and positive prices", async () => {
  expect(brokerTemplate.trim()).toBe(header);
  expect((await parse(buy.replace("2.50", "1,250")))[0].error).toMatch(/Column count/);
  await expect(file(header + ",Fee", buy)).rejects.toThrow(/ambiguous/);
  await expect(file(header.replace("Trade ID", "Order ID"), buy)).rejects.toThrow(/reference/);
  await expect(parse(...Array(2001).fill(buy))).rejects.toThrow(/Too many/);
  const invalid = await parse(buy.replace("USD", "EUR"), buy.replace("Buy", "Split"),
    buy.replace("10,", "0,"), buy.replace("0.50", ""), buy.replace("0.50", "1.001"),
    buy.replace("2024", "2026"), buy.replace("03-01", "02-30"), buy.replace("2024-03-01", "01/03/2024"));
  expect(invalid.every(row => row.error)).toBe(true);
});

test("backup review checks broker metadata and account-wide trade IDs", async () => {
  global.Blob = Blob;
  const assets = batch(reviewBroker(await parse(buy, pine), [], "Demo")).additions;
  const prepared = makeBackup("owner", { assets: [] });
  const check = async () => reviewRestore(await makeBackup("owner", { assets }).file.text(), prepared);
  expect((await check()).patch.assets).toEqual(assets);
  assets[1].trades[0].broker.reference = "B1";
  await expect(check()).rejects.toThrow();
  assets[1].trades[0].broker.importedAt = "invalid";
  expect(() => stockHistory(assets[1])).toThrow();
});
