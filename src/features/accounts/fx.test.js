import { conversion, currencyBalances, quote } from "./fx";
import { displayAccount, readBook } from "./book";

test.each([
  [1005, "USD", "KWD", "0.31", 3116, "0.0005"],
  [1, "JPY", "USD", "0.014999999999999999", 1, "-0.004999999999999999"],
  [1, "JPY", "USD", "0.015", 2, "0.005"],
  [1001, "KWD", "JPY", "500", 501, "0.5"],
  [200, "USD", "INR", "82.2000", 16440, "0"],
  [Number.MAX_SAFE_INTEGER, "JPY", "USD", "0.01", Number.MAX_SAFE_INTEGER, "0"],
])("converts %s minor units of %s to %s at %s exactly", (value, from, to, rate, quotedMinor, residual) => {
  expect(conversion(value, from, to, rate)).toEqual({ quotedMinor, residual });
});

test("invalid rates, unsupported units and unsafe results stop conversion", () => {
  for (const rate of ["0", "0.00", "-1", "1e3", "1,2", "0.1234567890123456789", 0.31, ""]) {
    expect(() => conversion(100, "USD", "KWD", rate)).toThrow();
  }
  for (const target of ["USD", "UNKNOWN"]) expect(() => conversion(100, "USD", target, "1")).toThrow();
  expect(() => conversion(Number.MAX_SAFE_INTEGER, "JPY", "KWD", "1")).toThrow();
});

const date = "2024-02-29";
const daily = { kind: "open", id: "daily", name: "Daily", currency: "USD", value: 20000, type: "Cash", group: "", date };
const travel = { ...daily, id: "travel", name: "Travel", currency: "KWD", value: 0 };
const fx = quote(1005, "USD", "KWD", "0.31", "Example bank", date, date);
const move = { kind: "transfer", id: "move", date, account: "daily", to: "travel", note: "", value: 1005, received: 3111, fx };
const replay = (...events) => readBook(JSON.parse(JSON.stringify({ version: 1, events: [daily, travel, ...events] })));

test("actual credits drive balances and reversals independently of the rate", () => {
  const state = replay(move);
  expect(state.accounts.get("travel").history[1].event.fx).toEqual(fx);
  expect(currencyBalances(state.accounts.values())).toEqual([
    { currency: "KWD", amount: "3.111" }, { currency: "USD", amount: "189.95" },
  ]);
  expect(replay(move, { id: "undo", kind: "undo", original: move.id, date })).toEqual(expect.objectContaining({
    undone: new Set(["move"]),
  }));
  const reversed = replay(move, { id: "undo", kind: "undo", original: move.id, date });
  expect(currencyBalances(reversed.accounts.values())).toEqual(currencyBalances(replay().accounts.values()));
});

test("replay rechecks the currency pair, quote date, source and rounding evidence", () => {
  for (const change of [{ quotedMinor: 3111 }, { rate: "0.32" }, { source: " " }, { date: "2024-03-01" },
    { to: "JPY" }, { residual: "0" }, { extra: "x" }]) {
    expect(() => replay({ ...move, fx: { ...fx, ...change } })).toThrow();
  }
});

test("account displays group exact balances without changing currency precision", () => {
  expect(displayAccount(3987500, "INR")).toBe("INR 39,875.00");
  expect(displayAccount(-12345670, "USD")).toBe("USD −123,456.70");
  expect(displayAccount(125000, "JPY")).toBe("JPY 125,000");
  expect(displayAccount(1234567, "KWD")).toBe("KWD 1,234.567");
  const row = { balance: Number.MAX_SAFE_INTEGER, currency: "JPY" };
  expect(currencyBalances([row, row, { currency: "INR", balance: 12487500 },
    { currency: "KWD", balance: -1 }], { grouped: true })).toEqual([
    { currency: "INR", amount: "1,24,875.00" },
    { currency: "JPY", amount: "18,014,398,509,481,982" },
    { currency: "KWD", amount: "-0.001" },
  ]);
});

test("currency totals exclude archived accounts and remain exact above Number limits", () => {
  const row = { balance: Number.MAX_SAFE_INTEGER, currency: "JPY" };
  expect(currencyBalances([row, row, { ...row, archived: true }, { balance: -1, currency: "KWD" }]))
    .toEqual([{ currency: "JPY", amount: "18014398509481982" }, { currency: "KWD", amount: "-0.001" }]);
});
