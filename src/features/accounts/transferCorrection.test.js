import { readBook } from "./book";
import { buildCorrection, correctionDraft, previewTransferCorrection } from "./transferCorrection";

const date = "2024-01-31";
const opening = { kind: "open", type: "Cash", group: "", date, value: 1000, currency: "INR" };
const transfer = { kind: "transfer", id: "old", account: "a", to: "b", value: 100, received: 2,
  date, creditDate: "2024-02-01", note: "" };
const book = { version: 1, events: [
  { ...opening, id: "a", name: "Source" },
  { ...opening, id: "b", name: "Travel", currency: "JPY" },
  { ...opening, id: "c", name: "Cash" }, transfer,
] };
const undo = { kind: "undo", id: "undo", original: "old", date: "2024-02-01" };
const next = { ...transfer, id: "new", to: "c", value: 200, received: 200 };

test("changing the destination reverses the original FX legs before applying the new pair", () => {
  const snapshot = JSON.stringify(book);
  const review = previewTransferCorrection(book, undo, next);
  expect(review.balances.map(row => [row.id, row.currency, row.before, row.after])).toEqual([
    ["a", "INR", 900, 800], ["b", "JPY", 1002, 1000], ["c", "INR", 1000, 1200],
  ]);
  expect(review.accountBook.events).toEqual([...book.events, undo, next]);
  expect(JSON.stringify(book)).toBe(snapshot);
  expect(() => previewTransferCorrection(review.accountBook, { ...undo, id: "again" }, { ...next, id: "other" })).toThrow();
});

test("rejects premature reversal, duplicate IDs, unchanged transfers and invalid replacement amounts", () => {
  for (const [reverse, proposed] of [
    [{ ...undo, date }, next], [{ ...undo, original: "a" }, next],
    [undo, { ...next, id: undo.id }], [undo, { ...transfer, id: "new" }],
    [undo, { ...next, received: 199 }], [undo, { ...next, value: 0 }],
  ]) expect(() => previewTransferCorrection(book, reverse, proposed)).toThrow();
  expect(book.events).toHaveLength(4);
});

test("the draft preserves actual FX credits separately from the reference quote", () => {
  const draft = correctionDraft(transfer, readBook(book).accounts, undo.date);
  expect(draft).toMatchObject({ amount: "1.00", receivedAmount: "2", creditDate: "2024-02-01" });
  const build = patch => buildCorrection(book, transfer, { ...draft, ...patch }, "undo", "replacement");
  expect(() => build({})).toThrow();
  expect(() => build({ rateSource: "Bank" })).toThrow();
  expect(() => build({ date: "9999-01-01" })).toThrow();
  expect(() => build({ receivedAmount: "1.1" })).toThrow();
  const review = build({ exchangeRate: "3", rateSource: "Bank", rateDate: undo.date });
  expect(review.replacement.fx.quotedMinor).toEqual(3);
  expect(review.replacement.received).toEqual(2);
  expect(review.balances.map(row => row.after)).toEqual([900, 1002]);
});

test("an omitted same-day credit date is equivalent to the debit date", () => {
  const sameDay = { ...transfer };
  delete sameDay.creditDate;
  const ledger = { ...book, events: [...book.events.slice(0, 3), sameDay] };
  const draft = correctionDraft(sameDay, readBook(ledger).accounts, date);
  expect(() => buildCorrection(ledger, sameDay, draft, "undo", "new")).toThrow();
});
