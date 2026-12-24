import { returnBook } from "./returnBook";
import { readBook } from "./book";

const date = "2026-01-01";
const opening = (id, value) => ({ kind: "open", id, date, name: id, type: "Cash", value, group: "", currency: "INR" });
const book = { version: 1, events: [opening("a", 300), opening("b", 0)] };
const row = (id, openingMinor, balanceMinor) => ({ id, currency: "INR", openedOn: date, openingMinor, balanceMinor });
const history = [row("a", 300, 200), row("b", 0, 100)];
const event = { from: "a", to: "b", debitDate: date, creditDate: date, amountMinor: 100, reversalOf: null };
const independent = [{ id: "move", event }];

test("the recovered book retains both transfer legs and leaves the backup intact", () => {
  const result = returnBook(book, { history, independent });
  expect(book.events).toHaveLength(2);
  expect(result.events.slice(0, 2)).toEqual(book.events);
  expect([...readBook(result).accounts.values()].map(account => account.balance)).toEqual([200, 100]);
  expect(() => returnBook(result, { history, independent })).toThrow();
});

test("a different posting day on the credit leg requires manual reconciliation", () => {
  expect(() => returnBook(book, { history,
    independent: [{ id: "move", event: { ...event, creditDate: "2026-01-02" } }] })).toThrow();
});

test("missing accounts, changed openings or mismatched closing balances block recovery", () => {
  expect(() => returnBook(undefined, { history, independent })).toThrow();
  for (const first of [row("x", 300, 200), row("a", 301, 200), row("a", 300, 201)]) {
    expect(() => returnBook(book, { history: [first, history[1]], independent })).toThrow();
  }
});

test("a clean rollback needs no account book but cannot hide a residual balance", () => {
  expect(returnBook(undefined, { history: [row("a", 100, 100)], independent: [] })).toBeUndefined();
  expect(() => returnBook(book, { history, independent: [] })).toThrow();
});
