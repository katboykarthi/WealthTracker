import { bankDetails, bankEvent } from "./bankAccount";
import { bookPatch, readBook } from "./book";

const today = "2026-01-15";
const input = { bankName: "Demo Bank", lastFour: "0012", nickname: "Salary", currency: "INR",
  accountType: "savings", balanceDate: "2026-01-01", openingBalance: "123.45" };
const create = (id, options) => ({ id, ...bankEvent({ ...input, ...options }, today).data });

test("two accounts at one bank keep separate IDs, balances and masked endings", () => {
  const opened = create("salary");
  const profile = bookPatch({}, opened);
  expect(bookPatch(profile, opened)).toEqual({});
  expect(() => bookPatch(profile, create("duplicate", { nickname: "salary" }))).toThrow(/distinct/);
  const second = create("current", { nickname: "Shop", accountType: "current", lastFour: "0042",
    openingBalance: "-5.123", currency: "KWD" });
  const both = bookPatch(profile, second);
  const { accounts } = readBook(both.accountBook);
  expect(accounts.size).toBe(2);
  expect(bankDetails(accounts.get("salary"))).toEqual(input);
  expect(bankDetails(accounts.get("current"))).toMatchObject({ lastFour: "0042", openingBalance: "-5.123" });
  expect(accounts.get("current").balance).toBe(-5123);
  expect(opened.group).toBe("Bank · Demo Bank · •••• 0012");
});

test("edit metadata without re-posting the opening balance or changing currency", () => {
  const profile = bookPatch({}, create("a"));
  const existing = readBook(profile.accountBook).accounts.get("a");
  expect(bankEvent({ ...input, currency: "USD" }, today, existing).data).toBeUndefined();
  const edit = bankEvent({ ...input, nickname: "Daily", openingBalance: "0", balanceDate: today }, today, existing);
  const next = bookPatch(profile, { id: "update", ...edit.data });
  const check = { id: "confirm", kind: "check", date: today, account: "a", value: 12345 };
  expect(() => bookPatch(next, { ...check, value: 12344 })).toThrow(/Statement differs/);
  const verified = bookPatch(next, check);
  const row = readBook(verified.accountBook).accounts.get("a");
  expect(row).toMatchObject({ id: "a", name: "Daily", balance: 12345, date: input.balanceDate });
  expect(bankDetails(row).openingBalance).toBe("123.45");
  expect(bankDetails({ ...row, group: "Household" })).toBeNull();
});

test.each([
  ["bankName", ""], ["bankName", "Example 1234-5678"], ["nickname", "123 456 7890"],
  ["lastFour", "12345"], ["lastFour", "12ab"], ["openingBalance", "2.345"],
  ["balanceDate", "2026-01-16"], ["balanceDate", "2025-02-29"],
])("reject invalid %s before saving", (field, value) => {
  const result = bankEvent({ ...input, [field]: value }, today);
  expect(result.data).toBeUndefined();
  expect(result.errors[field]).toBeTruthy();
});
