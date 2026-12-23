import * as XLSX from "xlsx";
import { parseAngelOneHoldingsFile, parseHoldingRows } from "../../services/angelOneImportService";
import { holdingsBatch, reviewHoldings } from "./holdings";
import { importHistory } from "./history";
import { statementBatch } from "./statement";
import { valueWealth } from "../wealth/valuation";

const header = ["Trading Symbol", "Company Name", "Client Code", "Current Value (Rs.)", "Avg. Price", "Qty", "ISIN", "Type"];
const sample = ["ABC", "Total Energy", "private", "1,245.75", "2.01", "0.5", "INE123456789", "Equity"];
const time = "2026-12-23T19:15:00.000Z";
const rows = parseHoldingRows([["Details"], header, sample]);
const account = "Everyday";
const review = (assets, mode = "update", data = rows) => reviewHoldings(data, assets, account, mode);
const batch = selected => holdingsBatch(selected, account, "angelone", "batch", time);
const existing = { id: 42, name: "Previous name", typeId: "stocks", isin: sample[6], value: 55,
  notes: "Keep", priceUpdatedAt: time, holdingImport: { account, batchId: "prior" } };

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
