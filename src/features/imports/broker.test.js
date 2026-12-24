/** @jest-environment node */
import * as XLSX from "xlsx";
import { Blob } from "buffer";
import { brokerBatch, brokerTemplate, parseBrokerFile, reviewBroker } from "./broker";
import { importHistory } from "./history";
import { importPatch } from "./patch";
import { recordTrade, stockHistory } from "../wealth/trades";
import { makeBackup } from "../backup/archive";
import { reviewRestore } from "../backup/restore";

const day = "2025-01-01";
const header = "Trade ID,Date,Stock,Currency,Side,Shares,Price,Fees";
const buy = "B1,2024-03-01,Oak,USD,Buy,2.50,10,0.50";
const sell = "S1,2024-03-02,Oak,USD,Sell,1,15,0.25";
const pine = "P1,2024-03-01,Pine,INR,Buy,3,100,1";
const file = (...lines) => parseBrokerFile({ name: "sample.csv", text: async () => lines.join("\n") }, day);
const parse = (...lines) => file(header, ...lines);
const batch = rows => brokerBatch(rows, "Demo", "batch", "2025-01-01T12:00:00.000Z", day);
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

test.each(["xls", "xlsx"])("reads reordered %s columns and ignores client data", async bookType => {
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([
    ["Symbol", "Execution ID", "Trade_Date", "Trade Type", "Qty", "CCY", "Total fees", "Price", "Client code"],
    ["Oak", "00001", 45352, "BUY", "1.000000000000000001", "usd", 0, 10, "Private"],
    ["Oak", 1234567890123456, 45352, "BUY", 1, "USD", 0, 10, "Private"],
  ]));
  const rows = await parseBrokerFile({ name: "test." + bookType,
    arrayBuffer: async () => XLSX.write(book, { bookType, type: "array" }) }, day);
  expect(rows[0]).toMatchObject({ date: "2024-03-01", reference: "00001", trade: { quantity: "1.000000000000000001" } });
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
