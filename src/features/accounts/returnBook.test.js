import { recoveryEvent, returnBook, verifiedActivity, verifyReturnAccounts } from "./returnBook";
import { bookPatch, readBook } from "./book";

const date = "2026-01-01";
const opening = (id, value) => ({ kind: "open", id, date, name: id, type: "Cash", value, group: "", currency: "INR" });
const book = { version: 1, events: [opening("a", 300), opening("b", 0)] };
const row = (id, openingMinor, balanceMinor) => ({ id, currency: "INR", openedOn: date, openingMinor, balanceMinor });
const history = [row("a", 300, 200), row("b", 0, 100)];
const event = { from: "a", to: "b", debitDate: date, creditDate: date, amountMinor: 100, reversalOf: null };
const independent = [{ id: "move", event }];

test("the session journal restores commit order and rejects incomplete or changed activity", () => {
  const other = { id: "second", event: { ...event, from: "c", to: "d" } };
  const rows = [...independent, other];
  const journal = rows.map(recoveryEvent);
  expect(verifiedActivity([other, ...independent], journal)).toEqual(rows);
  for (const invalid of [journal.slice(1), [journal[0], journal[0]],
    [journal[0], { ...journal[1], received: 99 }], [journal[1], { ...journal[0], creditDate: "2026-01-02" }]]) {
    expect(() => verifiedActivity(rows, invalid)).toThrow();
  }
});

test("writable recovery requires every original account to remain active", () => {
  const archived = { version: 1, events: [...book.events, { kind: "archive", account: "b", id: "close", date }] };
  expect(() => verifyReturnAccounts(archived, history)).toThrow();
  expect(() => verifyReturnAccounts(book, history.slice(1))).toThrow();
});

test("the recovered book retains both transfer legs and leaves the backup intact", () => {
  const result = returnBook(book, { history, independent });
  expect(book.events).toHaveLength(2);
  expect(result.events.slice(0, 2)).toEqual(book.events);
  expect(result.events[2]).not.toHaveProperty("creditDate");
  expect([...readBook(result).accounts.values()].map(account => account.balance)).toEqual([200, 100]);
  expect(() => returnBook(result, { history, independent })).toThrow();
});

test.each([
  ["2026-01-31", "2026-02-01", 200, 0],
  ["2026-02-01", "2026-01-31", 300, 100],
])("recovered debit %s and credit %s reconcile on their own statement dates", (debitDate, creditDate, a, b) => {
  const accountBook = returnBook(book, { history,
    independent: [{ id: "move", event: { ...event, debitDate, creditDate } }] });
  const { accounts } = readBook(JSON.parse(JSON.stringify(accountBook)));
  expect(accounts.get("a").history[1].postingDate).toBe(debitDate);
  expect(accounts.get("b").history[1].postingDate).toBe(creditDate);
  const check = (account, value, date) => bookPatch({ accountBook }, { id: "check", kind: "check", account, date, value });
  expect(check("a", a, "2026-01-31")).toBeDefined();
  expect(check("b", b, "2026-01-31")).toBeDefined();
  expect(check("a", 200, "2026-02-01")).toBeDefined();
  expect(check("b", 100, "2026-02-01")).toBeDefined();
  const undo = date => bookPatch({ accountBook }, { id: "reverse", kind: "undo", original: "move", date });
  expect(() => undo("2026-01-31")).toThrow();
  const reversed = readBook(undo("2026-02-01").accountBook);
  expect([...reversed.accounts.values()].map(account => account.balance)).toEqual([300, 0]);
});

test("credit date must be valid and on or after the receiving account opens", () => {
  const target = { ...opening("b", 0), date: "2026-01-02" };
  const recover = creditDate => returnBook({ version: 1, events: [book.events[0], target] },
    { history: [history[0], { ...history[1], openedOn: target.date }],
      independent: [{ id: "move", event: { ...event, creditDate } }] });
  expect(recover(target.date).events[2].creditDate).toBe(target.date);
  for (const invalid of [date, "2026-02-29", null, undefined, ""]) expect(() => recover(invalid)).toThrow();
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
