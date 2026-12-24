import { recoveryEvent, returnBook, reviewDestinations, verifiedActivity, verifyReturnAccounts } from "./returnBook";
import { bookPatch, readBook } from "./book";

const date = "2026-01-01";
const opening = (id, value) => ({ kind: "open", id, date, name: id, type: "Cash", value, group: "", currency: "INR" });
const book = { version: 1, events: [opening("a", 300), opening("b", 0)] };
const row = (id, openingMinor, balanceMinor) => ({ id, currency: "INR", openedOn: date, openingMinor, balanceMinor });
const history = [row("a", 300, 200), row("b", 0, 100)];
const event = { from: "a", to: "b", debitDate: date, creditDate: date, amountMinor: 100, reversalOf: null };
const independent = [{ id: "move", event }];

const create = { name: "Reserve", type: "Savings", group: "" };
const routes = [{ id: "a", target: "daily" }, { id: "b", target: "reserve", create }];
const prior = { version: 1, events: [opening("daily", 300), opening("unrelated", 700)] };

test("explicit recovery destinations preserve unrelated accounts and original ledger IDs", () => {
  const destinations = reviewDestinations(prior, history, routes);
  const updated = returnBook(prior, { history, independent }, destinations);
  const { accounts } = readBook(updated);
  expect([...accounts.values()].map(item => [item.id, item.balance])).toEqual([
    ["daily", 200], ["unrelated", 700], ["reserve", 100],
  ]);
  expect(updated.events.slice(0, 2)).toEqual(prior.events);
  expect(updated.events.at(-1)).toMatchObject({ id: "move", account: "daily", to: "reserve" });
  expect(independent[0].event).toMatchObject({ from: "a", to: "b" });
  expect(returnBook(prior, { history: [row("b", 0, 0)], independent: [] }, destinations)).toBe(prior);
});

test("a missing book requires explicit new openings for both accounts", () => {
  expect(() => reviewDestinations(undefined, history, routes)).toThrow();
  const both = [{ ...routes[0], create: { ...create, name: "Daily" } }, routes[1]];
  const destinations = reviewDestinations(undefined, history, both);
  const restored = returnBook(undefined, { history, independent }, destinations);
  expect(restored.events.map(item => item.id)).toEqual(["daily", "reserve", "move"]);
});

test("partial, conflicting and ambiguous choices block return before posting", () => {
  for (const bad of [
    [routes[0]], [routes[0], routes[0]], [routes[0], { id: "b", target: "daily" }],
    [routes[0], { id: "b", target: "unrelated" }], [routes[0], { ...routes[1], target: "unrelated" }],
    [routes[0], { ...routes[1], create: { ...create, value: 100 } }],
    [routes[0], { ...routes[1], create: { ...create, name: "DAILY" } }],
    [routes[0], { ...routes[1], target: "a" }],
  ]) expect(() => reviewDestinations(prior, history, bad)).toThrow();
  expect(() => reviewDestinations({ version: 1, events: [...prior.events, opening("a", 300)] },
    history, routes)).toThrow();
});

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
