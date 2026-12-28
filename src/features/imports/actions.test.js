/** @jest-environment node */
import { Blob } from "buffer";
import * as XLSX from "xlsx";
import { readImportFile } from "../../services/importFile";
import { makeBackup } from "../backup/archive";
import { reviewRestore } from "../backup/restore";
import { readBook } from "../accounts/book";
import { checkTradeAppend } from "../accounts/tradeCash";
import { recordTrade, stockHistory } from "../wealth/trades";
import { importPatch } from "./patch";
import { actionTemplate, parseActions, reviewActions, actionBatch, undoActionBatch } from "./actions";

global.Blob = Blob;
const today = "2024-04-30";
const stock = { ...recordTrade(null, { kind: "buy", currency: "USD", name: "Oak Inc", price: "10", quantity: "5",
  id: "buy", date: "2024-01-02" }, today), symbol: "OAK", quoteListing: "NYSE:OAK" };
const book = { version: 1, events: [{ kind: "open", id: "cash", name: "Daily", date: "2024-01-01",
  type: "Cash", currency: "USD", group: "", value: 10000 }] };
const header = actionTemplate.trim().split(",");
const split = ["nyse:oak", "USD", "2024-02-29", "Reverse split", "1", "3", "20", "21"];
const bonus = ["OAK", "USD", "2024-03-01", "Bonus shares", "1", "2", "20.00", "10"];
const entries = (...rows) => parseActions({ rows: [header, ...rows] });
const review = (...rows) => reviewActions(entries(...rows), [stock], today);

test("one selected holding replays all actions in date order and backs up linked cash", async () => {
  const group = review(bonus, split);
  expect(group).toHaveLength(1);
  expect(group[0].preview.map(row => row.kind)).toEqual(["split", "bonus"]);
  const batch = actionBatch(group, "test", book, { USD: "cash" }, today);
  const base = { assets: [stock], accountBook: book };
  const patch = importPatch(base, batch);
  const updated = patch.assets[0];
  expect(updated).toMatchObject({ shares: 1, invested: 30, realizedMinor: 1100, value: 20 });
  expect(updated.trades.slice(1).map(row => row.settledFrom)).toEqual(["5", "1"]);
  expect(readBook(patch.accountBook).accounts.get("cash").balance).toBe(13100);
  checkTradeAppend(book, patch.accountBook, base.assets, patch.assets);
  const file = await makeBackup("owner", patch).file.text();
  expect(reviewRestore(file, makeBackup("owner", base)).patch).toEqual(patch);
  expect(reviewActions(entries(split, bonus), patch.assets, today)[0].error).toBeTruthy();
  expect(() => importPatch({ ...base, assets: [{ ...stock }] }, batch)).toThrow(/available/);
  expect(() => importPatch({ ...base, accountBook: { ...book } }, batch)).toThrow(/changed/);
  expect(actionBatch(group, "test", book, {}, today).accountBook).toBeUndefined();
  expect(stock.trades).toHaveLength(1);
  const undo = undoActionBatch(batch, patch.assets, patch.accountBook, "undo");
  const undone = importPatch(patch, undo);
  checkTradeAppend(patch.accountBook, undone.accountBook, patch.assets, undone.assets);
  expect(undone.assets).toEqual([stock]);
  expect(readBook(undone.accountBook).accounts.get("cash").balance).toBe(10000);
  expect(() => undoActionBatch(batch, [{ ...updated, notes: "later edit" }], patch.accountBook, "undo")).toThrow(/changed/);
});

test("read a 1904 Excel date, normalize header aliases and keep a legacy opening lot", async () => {
  const workbook = XLSX.utils.book_new();
  workbook.Workbook = { WBProps: { date1904: true } };
  const day = (Date.UTC(2024, 1, 29) - Date.UTC(1904, 0, 1)) / 86400000;
  const table = [["Ticker", "CCY", "Ex_Date", "Action Type", "Count", "For Every", "CMP"],
    ["PINE", "INR", day, "Stock split", 2, 1, 10]];
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet(table), "Actions");
  const file = new Blob([XLSX.write(workbook, { type: "buffer", bookType: "xlsx" })]);
  const rows = parseActions(await readImportFile(Object.assign(file, { name: "actions.xlsx" })));
  const legacy = { id: 1, typeId: "stocks", name: "Pine", shares: 2, avgPrice: 12, invested: 24, cmp: 20, value: 40 };
  const [group] = reviewActions(rows, [legacy], today);
  expect(group.next).toMatchObject({ shares: 4, value: 40, invested: 24 });
  expect(stockHistory(group.next, today).lastDate).toBe("2024-02-29");
});

test("ambiguous names, duplicate identities and wrong currencies never pick a holding", () => {
  const other = { ...stock, id: 123, quoteListing: "NASDAQ:OAK" };
  const items = reviewActions(entries(bonus, split), [stock, other], today);
  expect(items[0].error).toMatch(/Ambiguous/);
  expect(items[1].stock).toBe(stock);
  expect(reviewActions(entries(split), [stock, { ...other, id: stock.id }], today)[0].error).toBeTruthy();
  expect(reviewActions(entries(split), [{ ...stock, currency: "INR" }], today)[0].error).toMatch(/No matching/);
});

test("block the whole group on duplicate actions, inconsistent prices, invalid cash or future dates", () => {
  for (const rows of [[split, split], [split, [...bonus.slice(0, 6), "15", "10"]],
    [[...split.slice(0, 7), "-1"]], [[split[0], "USD", "2025-02-28", ...split.slice(3)]]]) {
    const group = review(...rows);
    expect(group[0].error).toBeTruthy();
    expect(() => actionBatch(group, "id", book, {}, today)).toThrow();
  }
});

test("reject ambiguous headings, unsupported actions, malformed dates and excessive rows", () => {
  expect(() => parseActions({ rows: [[...header, "Ticker"]] })).toThrow(/ambiguous/);
  expect(() => parseActions({ rows: [[...header, "Payment Date"]] })).toThrow(/template/);
  expect(() => entries(split.slice(1))).toThrow(/fields/);
  expect(() => entries([...split.slice(0, 3), "Dividend", ...split.slice(4)])).toThrow(/line 2/);
  expect(() => entries([split[0], "USD", "2024-02-30", ...split.slice(3)])).toThrow(/line 2/);
  expect(() => entries(...Array(2001).fill(split))).toThrow(/2,000/);
});
