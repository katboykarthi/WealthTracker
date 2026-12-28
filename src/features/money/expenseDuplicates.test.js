import { cashKey } from "../accounts/book";
import { possibleDuplicates } from "./expenseDuplicates";

const fare = { id: 1, name: "Train pass", amount: "35.10", date: "2026-01-31" };
const imported = { ...fare, id: 2, amount: 35.1, name: " TRAIN   pass ", currency: "INR",
  statement: { account: "Daily", reference: "R1" } };

test("flags both manual and imported rows without changing records or collapsing repeated IDs", () => {
  const repeated = { ...fare, categoryId: "Travel" };
  const rows = [fare, imported, repeated];
  const original = JSON.stringify(rows);
  expect(possibleDuplicates(rows)).toEqual(new Set(rows));
  expect(JSON.stringify(rows)).toBe(original);
  expect(possibleDuplicates([fare]).size).toBe(0);
});

test("requires a valid stored day, name, currency and positive exact amount and skips transfers", () => {
  for (const change of [{ date: "2026-01-30" }, { currency: "USD" }, { amount: "35.11" },
    { name: "Bus pass" }, { cashTreatment: "transfer" }]) {
    expect(possibleDuplicates([fare, { ...imported, ...change }]).size).toBe(0);
  }
  for (const change of [{ date: "2026-02-30" }, { date: undefined, month: "2026-01" }, { month: "2025-12" },
    { name: " " }, { amount: 0 }, { amount: "35.101" }]) {
    expect(possibleDuplicates([{ ...fare, ...change }, { ...imported, ...change }]).size).toBe(0);
  }
});

test("a missing reference matches only compatible accounts", () => {
  const other = { ...imported, id: 3, statement: { account: "Savings", reference: "R1" } };
  const missing = { ...imported, id: 4, statement: { account: " DAILY " } };
  const different = { ...imported, id: 5, statement: { account: "Daily", reference: "R2" } };
  expect(possibleDuplicates([imported, other, different]).size).toBe(0);
  expect(possibleDuplicates([other, missing, imported])).toEqual(new Set([missing, imported]));
  expect(possibleDuplicates([other, missing, imported, different])).toEqual(new Set([missing, imported, different]));
});

test("linked account identity survives renames and separates unrelated accounts", () => {
  const linked = new Map([[cashKey("expenses", 1), { account: "a" }], [cashKey("expenses", 2), { account: "b" }]]);
  expect(possibleDuplicates([fare, imported], linked).size).toBe(0);
  linked.set(cashKey("expenses", 1), { account: "b" });
  const renamed = { ...fare, statement: { account: "Old", reference: "r1" } };
  expect(possibleDuplicates([renamed, imported], linked)).toEqual(new Set([renamed, imported]));
});
