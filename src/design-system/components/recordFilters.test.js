import { addTerm, matchingRecords } from "./recordFilters";
import { holdingFilters } from "../../features/wealth/holdingFilters";

const one = { id: 1, name: "Fund A", symbol: "ABCD", isin: "INE123", review: true,
  holdingImport: { account: "Broker", undo: { previous: { name: "Prior name" } } } };
const two = { id: 1, name: "Fund B", notes: "Growth" };
const three = { id: 4, name: "Deposit", statement: { account: "Bank" }, estimated: true };
const rows = [one, two, three];

test("Enter trims terms and ignores blank or case-insensitive duplicate searches", () => {
  const terms = addTerm([], "  Fund ");
  expect(terms).toEqual(["Fund"]);
  expect(addTerm(terms, "fund")).toBe(terms);
  expect(addTerm(terms, "  ")).toBe(terms);
  expect(addTerm(terms, "Growth")).toEqual(["Fund", "Growth"]);
});

test("all terms must match the same record but may use different fields", () => {
  expect(matchingRecords(rows, ["FUND", "Growth"], [])).toEqual([two]);
  expect(matchingRecords(rows, ["Abcd", "  ine12 ", "broker"], [])).toEqual([one]);
  expect(matchingRecords(rows, ["bank"], [])).toEqual([three]);
  expect(matchingRecords(rows, ["fund", "bank"], [])).toEqual([]);
  expect(matchingRecords(rows, ["prior name"], [])).toEqual([]);
  expect(matchingRecords(rows, ["1"], [])).toEqual([one]);
});

test("bank references and dates distinguish similar payments without matching import metadata", () => {
  const payment = { name: "Rent", date: "2026-04-02", statement: { account: "Savings", reference: "007ABC", batchId: "internal" } };
  const entries = [payment, { ...payment, date: "2026-05-02" }, { ...payment, statement: { reference: "ABC" } }];
  expect(matchingRecords(entries, ["007abc", "2026-04-02"], [])).toEqual([payment]);
  expect(matchingRecords(entries, ["internal"], [])).toEqual([]);
});

test("quick filters intersect with search without mutating or cloning selected records", () => {
  const checks = holdingFilters.filter(item => ["imported", "review"].includes(item.id)).map(item => item.matches);
  const matches = matchingRecords(rows, ["fund"], checks);
  expect(matches).toHaveLength(1);
  expect(matches[0]).toBe(one);
  expect(matchingRecords(rows, ["growth"], checks)).toEqual([]);
  expect(matchingRecords(rows, [], []).reverse()).toEqual([three, two, one]);
  expect(rows).toEqual([one, two, three]);
});

test("search matches manual displayName, original name, and optional shortened text", () => {
  const txn = { name: "UPI-SWIGGY-987654", displayName: "Team lunch", notes: "" };
  expect(matchingRecords([txn], ["team"], [])).toEqual([txn]);
  expect(matchingRecords([txn], ["987654"], [])).toEqual([txn]);
  expect(matchingRecords([txn], ["swiggy"], [], row => row.name.includes("SWIGGY") ? "Swiggy" : "")).toEqual([txn]);
});
