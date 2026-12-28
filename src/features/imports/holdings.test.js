import { updatePrice } from "../wealth/priceUpdates";
import { priceInfo } from "../wealth/prices";
import * as XLSX from "xlsx";
import { parseAngelOneHoldingsFile, parseHoldingRows } from "../../services/angelOneImportService";
import { holdingsBatch, reviewHoldings } from "./holdings";
import { reviewHoldingUndo } from "./holdingUndo";
import { importPatch } from "./patch";
import { profileSize, checkImportCapacity, documentLimit } from "../../services/database/capacity";
import { importHistory } from "./history";
import { statementBatch } from "./statement";
import { valueWealth } from "../wealth/valuation";

const header = ["Trading Symbol", "Company Name", "Client Code", "Current Value (Rs.)", "Avg. Price", "Qty", "ISIN", "Type"];
const sample = ["ABC", "Total Energy", "private", "1,245.75", "2.01", "0.5", "INE123456789", "Equity"];
const time = "2026-12-23T19:15:00.000Z";
const rows = parseHoldingRows([["Details"], header, sample]);

test("use present value for a holdings report without mistaking invested value for the current balance", () => {
  const [entry] = parseHoldingRows([["Scrip Name", "Invested Value", "Present Value (Rs.)", "Qty"],
    ["Example", "90", "125.45", "2"]]);
  expect(entry).toMatchObject({ name: "Example", minor: 12545, quantity: "2", error: "" });
  expect(() => parseHoldingRows([["Scrip Name", "Invested Value"], ["Example", "90"]])).toThrow("Missing holding columns");
});
const account = "Everyday";
const review = (assets, mode = "update", data = rows) => reviewHoldings(data, assets, account, mode);
const batch = selected => holdingsBatch(selected, account, "angelone", "batch", time);
const existing = { id: 42, name: "Previous name", typeId: "stocks", isin: sample[6], value: 55,
  notes: "Keep", priceUpdatedAt: time, holdingImport: { account, batchId: "prior" } };

test("reported unit price and date survive repricing without inventing missing observations", () => {
  const records = parseHoldingRows([[...header, "LTP", "As on"], [...sample, "2491.5000", "29-Feb-24"],
    [...sample, 1, "31-Feb-24"], [...sample, 1, "2024-03-02"]], false, false, "2024-03-01");
  expect(records.slice(1).every(row => row.error === "Check report date")).toBe(true);
  const [record] = batch(review([], "append", [records[0]])).additions;
  expect(priceInfo(record, "2024-03-01")).toMatchObject({ day: "2024-02-29", review: false });
  const row = { ...record, record, costMinor: 101 };
  const quote = { code: "NSE:ABC", currency: "INR", price: "2700", observation: {
    priceSource: "twelvedata", priceAsOf: "2024-02-28", priceUpdatedAt: time } };
  expect(() => updatePrice(row, quote)).toThrow(/newer/);
  quote.observation.priceAsOf = "2024-03-01";
  const prices = { quotes: new Map([["NSE:ABC", { quote }]]) };
  const [marked] = valueWealth([{ ...record, exchange: "NSE" }], [], "INR", "2024-03-01", prices).holdings;
  expect(marked.value).toBe(1350);
  expect(marked.record.value).toBe(1245.75);
  expect(marked.holdingImport.report.price).toBe("2491.5000");
  const changed = updatePrice(row, quote);
  expect(changed).toMatchObject({ cmp: 2700, value: 1350, holdingImport: { report: {
    price: "2491.5000", valueMinor: 124575, currency: "INR", asOf: "2024-02-29" } } });
  expect(priceInfo(changed, "2024-03-01").day).toBe("2024-03-01");
  expect(batch(review([])).additions[0].holdingImport.report).toEqual({ currency: "INR", valueMinor: 124575 });
});

test("statement updates cannot overwrite active trade lots", () => {
  const tracked = { ...existing, trades: [{ kind: "buy" }] };
  expect(review([tracked])[0].error).toMatch(/trade history/);
  expect(() => batch([{ ...rows[0], existing: tracked }])).toThrow();
  expect(review([tracked], "append")[0]).toMatchObject({ duplicate: true, existing: null });
});

test("only explicit columns determine valuation and summary labels must match in full", () => {
  const records = parseHoldingRows([header, sample, ["", "Grand Total", "", "123.45"]]);
  expect(records).toHaveLength(1);
  expect(records[0]).toMatchObject({ name: "Total Energy", symbol: "ABC", minor: 124575, line: 2, error: "" });
  expect(JSON.stringify(records)).not.toContain("private");
  expect(() => parseHoldingRows([["Name", "Invested Value", "Qty"], ["ABC", 300, 4]])).toThrow();
  const market = parseHoldingRows([["Name", "Market Value"], ["ABC", 12]])[0];
  expect(market).toMatchObject({ exchange: "", minor: 1200 });
});

test.each([[3, "-1"], [3, "(20)"], [3, "bad"], [3, "0.001"], [4, "-10"], [5, "-20"], [6, "unknown"], [7, "unknown"]])(
  "invalid column %s with %s is excluded rather than guessed", (column, value) => {
    const input = [...sample];
    input[column] = value;
    const invalid = parseHoldingRows([header, input]);
    expect(invalid[0].error).toBeTruthy();
    expect(() => batch(invalid)).toThrow();
  });

test.each(["xls", "xlsx"])("synthetic %s supports raw numbers and fractional units", async bookType => {
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([header, ["S", "Fund", "private", 2.5, 2.01, 0.5, "", "MF"]]));
  const buffer = XLSX.write(book, { type: "array", bookType });
  const records = await parseAngelOneHoldingsFile({ name: "example." + bookType, arrayBuffer: async () => buffer });
  expect(batch(review([], "append", records)).additions[0]).toMatchObject({
    typeId: "mutual_funds", units: 0.5, invested: 1.01, avgNav: 2.01, cmp: 5, value: 2.5, pnl: 1.49,
  });
});

test("updates preserve identity, notes and account and never promote import time to quote time", () => {
  const selected = review([existing]);
  expect(selected[0]).toMatchObject({ duplicate: true, byIsin: true, existing });
  const { changes, additions } = batch(selected);
  expect(additions).toEqual([]);
  expect(changes.get(existing)).toMatchObject({ id: 42, name: "Total Energy", notes: "Keep", shares: 0.5,
    value: 1245.75, currency: "INR", holdingImport: { batchId: "batch", account, importedAt: time } });
  expect(changes.get(existing)).not.toHaveProperty("priceUpdatedAt");
  expect(existing.value).toBe(55);
  const append = batch(review([existing], "append"));
  expect(append.changes.size).toBe(0);
  expect(append.additions[0].id).toBe("batch/3");
});

test("unambiguous name fallback cannot cross account, ISIN, currency or asset type", () => {
  const legacy = { id: "old", typeId: "stocks", name: " total   ENERGY ", value: 20 };
  expect(review([legacy])[0].existing).toBe(legacy);
  for (const fields of [{ holdingImport: { account: "Second" } }, { isin: "INE123456780" },
    { typeId: "gold" }, { currency: "USD" }]) {
    expect(review([{ ...legacy, ...fields }])[0].existing).toBeNull();
  }
});

test("a new statement value supersedes the previous quote and any automatic deposit estimate", () => {
  const asset = { ...existing, priceAsOf: "2026-12-23", priceSource: "manual" };
  const updated = batch(review([asset])).changes.get(asset);
  const deposit = { typeId: "fd", name: "Term", id: 1, principal: 100, value: 100,
    startDate: "2020-01-01", rate: 5, tenureMonths: 24, valuationMode: "quarterly" };
  const input = parseHoldingRows([["Name", "Type", "Value"], ["Term", "fd", "101"]], true);
  const replacement = batch(review([deposit], "update", input)).changes.get(deposit);
  const { assets } = valueWealth([updated, replacement], [], "INR", "2026-12-24");
  expect(assets[0]).toMatchObject({ note: "Imported value · date unknown", review: true });
  expect(assets[1]).toMatchObject({ value: 101, estimated: false });
});

test("exact quantities survive import and a partial update uses decimal rounding", () => {
  const quantity = "123456.123456789123";
  const parsed = parseHoldingRows([["Name", "Value", "Qty"], ["Sample", "1", quantity]]);
  expect(batch(review([], "append", parsed)).additions[0].shares).toBe(quantity);
  const asset = { ...existing, avgPrice: 2.01, invested: 9 };
  const line = { ...rows[0], average: "" };
  expect(batch(review([asset], "update", [line])).changes.get(asset)).toMatchObject({ invested: 1.01 });
});

test("duplicate lots and repeated file lines do not update the first match", () => {
  const multiple = review([existing, { ...existing, id: 123 }]);
  expect(multiple[0].error).toMatch(/Multiple/);
  const repeated = parseHoldingRows([header, sample, sample]);
  expect(review([existing], "update", repeated).every(row => row.error)).toBe(true);
  const appended = review([], "append", repeated);
  expect(appended.every(row => row.duplicate)).toBe(true);
  expect(batch(appended).additions.map(row => row.id)).toEqual(["batch/2", "batch/3"]);
});

test("missing or ambiguous IDs cannot be updated, including a collision outside the portfolio", () => {
  for (const assets of [[{ ...existing, id: "" }], [existing, { id: 42, currency: "USD" }]]) {
    expect(review(assets)[0].error).toMatch(/holding ID/);
    expect(review(assets, "append")[0].duplicate).toBe(true);
  }
  expect(review([existing, { id: "42" }])[0].existing).toBe(existing);
});

function recoverable() {
  const unchanged = { id: 4, name: "Manual", value: 20 };
  const imported = batch([...review([existing]), { ...rows[0], name: "Second", line: 4 }]);
  const patch = importPatch({ assets: [unchanged, existing] }, imported);
  const goals = [{ id: 1, trackBy: "asset", linkedAssetId: "42" },
    { id: 1, trackBy: "asset", linkedAssetId: "batch/4", manualCurrent: 0 },
    { id: 2, trackBy: "savings", linkedAssetId: "batch/4" }];
  return JSON.parse(JSON.stringify({ ...patch, goals }));
}
const undo = (state, selected) => importPatch(state, { undoHoldings: "batch", selected, reviewedGoals: state.goals });

test("partial undo after reload restores every old field and detaches only goals linked to removals", () => {
  const state = recoverable();
  const [manual, updated, added] = state.assets;
  const { goals } = state;
  const entries = reviewHoldingUndo(state.assets, goals, "batch");
  expect(entries.map(row => row.linked)).toEqual([[goals[0]], [goals[1]]]);
  const first = undo(state, [updated]);
  expect(first.assets).toEqual([manual, existing, added]);
  expect(first.goals).toBe(goals);
  const result = undo(first, [added]);
  expect(result.assets).toEqual([manual, existing]);
  expect(result.goals).toEqual([goals[0], { ...goals[1], linkedAssetDeleted: true }, goals[2]]);
  expect(undo(state, [added, updated])).toEqual(result);
  expect(state).toEqual(recoverable());
  expect(() => undo(result, [added])).toThrow();
});

test("undo rejects legacy, stale, edited, malformed and ambiguous rows together without partial changes", () => {
  const state = recoverable();
  const [, updated, added] = state.assets;
  const meta = updated.holdingImport;
  for (const blocked of [
    { ...updated, notes: "Edited" }, { ...updated, holdingImport: { batchId: "batch" } },
    { ...updated, holdingImport: { ...meta, undo: { ...meta.undo, previous: null } } },
    { ...updated, holdingImport: { ...meta, undo: { ...meta.undo, previous: { id: 3 } } } },
  ]) {
    const assets = [blocked, added];
    expect(reviewHoldingUndo(assets, [], "batch")[0].error).toBeTruthy();
    expect(() => undo({ ...state, assets }, assets)).toThrow();
    expect(undo({ ...state, assets }, [added]).assets).toEqual([blocked]);
  }
  expect(() => undo({ ...state, assets: [...state.assets, { id: 42 }] }, [updated])).toThrow();
  expect(() => undo(state, [added, added])).toThrow();
  expect(() => undo(state, [{ ...added }])).toThrow();
  expect(() => importPatch(state, { undoHoldings: "batch", selected: [added], reviewedGoals: [] })).toThrow();
});

test("a later import keeps a single recovery step and its storage cost counts against capacity", () => {
  let asset = existing;
  for (let i = 0; i < 20; i++) {
    asset = holdingsBatch(review([asset]), account, "angelone", "batch-" + i, time).changes.get(asset);
  }
  expect(asset.holdingImport.undo.previous.holdingImport).toEqual({ batchId: "batch-18", account, importedAt: time,
    report: { currency: "INR", valueMinor: 124575 } });
  expect(JSON.stringify(asset).match(/"undo"/g)).toHaveLength(1);
  const path = "wealthtrackerUsers/test";
  const lean = { assets: [asset.holdingImport.undo.expected], updatedAt: new Date() };
  const saved = { extra: "x".repeat(documentLimit - profileSize(path, lean) - 25) };
  expect(checkImportCapacity(path, saved, lean)).toBeLessThan(documentLimit);
  expect(() => checkImportCapacity(path, saved, { assets: [asset] })).toThrow(/capacity/);
});

test("standard CSV reads quoted values and checks limits", async () => {
  const parsed = await parseAngelOneHoldingsFile({ name: "example.csv", text: async () =>
    'Name,Value,Currency\n"Small, holding","1,234",INR\nAnother,3,USD' }, true);
  expect(parsed[0]).toMatchObject({ name: "Small, holding", minor: 123400, typeId: "other" });
  expect(parsed[1].error).toBeTruthy();
  await expect(parseAngelOneHoldingsFile({ name: "large.csv", size: 11 * 1024 * 1024 })).rejects.toThrow(/large/);
  expect(() => parseHoldingRows([header, ...Array(2001).fill(sample)])).toThrow(/many/);
});

test("history rebuilds from both directions after reload and counts only surviving rows", () => {
  const row = { name: "Sample", date: "2026-12-21", reference: "", occurrence: 1 };
  const { incomeEntries, expenseEntries } = statementBatch([
    { ...row, line: 1, minor: 125 }, { ...row, line: 2, minor: -255 },
  ], account, "statement", "2026-12-23T19:16:00.000Z");
  const assets = batch(review([])).additions;
  const restored = JSON.parse(JSON.stringify([incomeEntries, expenseEntries, assets]));
  const history = importHistory(...restored);
  expect(history.map(item => item.kind)).toEqual(["statement", "holdings"]);
  expect(history[0]).toMatchObject({ count: 2, account, id: "statement" });
  expect(importHistory([], expenseEntries, assets)[0].count).toBe(1);
  expect(importHistory([{ statement: { batchId: "old", account } }], [], [existing])[0].importedAt).toBe("");
});
