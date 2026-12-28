import { accountStatement, availableCash, bookPatch, cashLabels, display, historyMonth, matchesSource, minor, monthlyTemplates, pendingTotals, readBook, recurringDate, statementPreview } from "./book";

const date = "2024-02-29";
const a = { kind: "open", id: "a", name: "Daily", type: "Savings", currency: "INR", group: "", date, value: 12 };
const b = { ...a, id: "b", name: "Travel", currency: "JPY", value: -5 };
const move = { kind: "transfer", id: "m", account: "a", to: "b", value: 10, received: 1, note: "Trip", date };
const undo = { kind: "undo", id: "u", original: "m", date };
const state = (...events) => readBook({ version: 1, events });
test("two transfer legs, precise conversions and a single compensation", () => {
  expect(minor("0.10", "INR")).toBe(10);
  expect(display(minor("-5.001", "KWD"), "KWD")).toBe("KWD −5.001");
  expect(display(9007199254740991, "INR")).toBe("INR 90071992547409.91");
  expect(display(9007199254740991, "INR", "en-IN")).toBe("INR 9,00,71,99,25,47,409.91");
  expect(display(1234500, "USD", "en-US")).toBe("USD 12,345.00");
  expect(() => minor("0.1", "JPY")).toThrow();
  const balances = (...events) => [...state(a, b, move, ...events).accounts.values()].map(row => row.balance);
  expect(balances()).toEqual([2, -4]);
  expect(balances(undo)).toEqual([12, -5]);
  expect(historyMonth(state(a, b, move, undo).accounts.get("a"), "2024-02")).toMatchObject({
    opening: 12, credits: 10, debits: 10, net: 0, closing: 12,
  });
  expect(() => balances(undo, { ...undo, id: "twice" })).toThrow();
  expect(() => state(a, { ...b, currency: "INR" }, move)).toThrow();
  expect(() => state(a, b, { ...move, to: "a" })).toThrow();
  expect(() => state(a, { ...a, id: "c" })).toThrow();
});

test("history uses posting dates for opening, inactive and credit months", () => {
  const account = state(a, b, { ...move, creditDate: "2024-04-01" }).accounts.get("b");
  expect(historyMonth(account, "2024-02")).toMatchObject({ opening: -5, debits: 0, net: 0, closing: -5 });
  expect(historyMonth(account, "2024-03")).toEqual({ entries: [], opening: -5, credits: 0, debits: 0, net: 0, closing: -5 });
  expect(historyMonth(account, "2024-04")).toMatchObject({ opening: -5, credits: 1, net: 1, closing: -4,
    entries: [{ postingDate: "2024-04-01" }] });
});

test("monthly statements replay backdated movements without double counting opening funds", () => {
  const entry = { kind: "adjust", account: "a", note: "Refund" };
  const account = state({ ...a, date: "2024-02-01" }, { ...entry, date, id: "later", value: 50 },
    { ...entry, date: "2024-02-10", id: "earlier", value: -50 }).accounts.get("a");
  const report = accountStatement(account, "2024-02", event => event.note);
  expect(report.transactions.map(row => row.balanceMinor)).toEqual([-38, 12]);
  expect(report.closingMinor).toBe(12);
});

test("retains history, checks dates, exact closing balances and archive transitions", () => {
  const check = { kind: "check", id: "check", account: "a", date, value: 12 };
  const adjustment = { kind: "adjust", id: "j", account: "a", date: "2024-03-01", value: 100, note: "Gift" };
  const archive = { kind: "archive", id: "end", account: "a", date };
  const account = state(a, adjustment, check).accounts.get("a");
  expect(account.balance).toBe(112);
  expect(statementPreview(account, date, "0.10")).toBe("INR 0.12. Statement is INR 0.02 lower.");
  expect(statementPreview(account, adjustment.date, "1.12")).toContain("Statement matches");
  expect(statementPreview(account, date, "1.12")).toContain("INR 1.00 higher");
  expect(() => state(a, { ...check, value: 11 })).toThrow();
  expect(() => state(a, { ...check, date: "2024-02-30" })).toThrow();
  expect(() => state(a, archive, adjustment)).toThrow();
  expect(state(a, archive, { ...archive, kind: "reopen", id: "again" }, adjustment).accounts.get("a").history).toHaveLength(4);
  expect(() => state(a, { ...adjustment, value: Number.MAX_SAFE_INTEGER })).toThrow();
  expect(() => state(a, { ...adjustment, extra: "hidden" })).toThrow();
});

test("links typed IDs once and detects changed, ambiguous or ineligible cash", () => {
  const row = { id: 1, amount: "1.25", date, name: "Coffee", statement: { reference: "007" } };
  const profile = { expenses: [row, { ...row, id: "1" }], ...bookPatch({}, a) };
  const sources = [...availableCash(profile).values()];
  expect(sources[0].key).not.toEqual(sources[1].key);
  const labels = cashLabels(profile, availableCash(profile));
  expect(labels.get(sources[0].key)).toBe("Coffee / Ref 007");
  const duplicate = { expenses: [row, row] };
  expect(cashLabels(duplicate, availableCash(duplicate)).size).toBe(0);
  const event = { kind: "link", account: "a", id: "l", ...sources[0] };
  const patch = bookPatch(profile, event);
  expect(readBook(patch.accountBook).accounts.get("a").balance).toBe(-113);
  expect(bookPatch({ ...profile, ...patch }, event)).toEqual({});
  expect(() => bookPatch({ ...profile, ...patch }, { ...event, id: "second" })).toThrow();
  expect(() => bookPatch({ ...profile, expenses: [row, row] }, event)).toThrow();
  expect(matchesSource(event, availableCash({ expenses: [{ ...row, amount: 2 }] }))).toBe(false);
  expect(matchesSource(event, availableCash({ expenses: [{ ...row, cashTreatment: "transfer" }] }))).toBe(false);
});

test("recurring dates return to the template day after a short month", () => {
  const start = "2024-01-31";
  expect(recurringDate(start, "2024-02")).toBe("2024-02-29");
  expect(recurringDate(start, "2024-03")).toBe("2024-03-31");
  expect(recurringDate("2024-01-15", "2024-02")).toBe("2024-02-15");
});

test("monthly review puts pending dates first and separates currencies", () => {
  const templates = new Map(["posted", "later", "future", "early", "usd"].map((id, i) => [
    id, { id, group: id === "later" ? "incomes" : "expenses", value: 100 + i, currency: id === "usd" ? "USD" : "INR",
      date: ["2024-01-01", "2024-01-31", "2024-03-01", "2024-01-05", "2024-01-02"][i] },
  ]));
  const rows = monthlyTemplates({ templates, posted: new Set(["posted2024-02"]) }, "2024-02", "INR");
  expect(rows.map(item => item.suggested)).toEqual(["2024-02-05", "2024-02-29", null, null]);
  expect(rows[2].confirmed).toBe(true);
  expect(pendingTotals(rows)).toEqual({ count: 2, incomes: 101, expenses: 103 });
});

test.each([[2, "2024-03-31"], [3, "2024-04-30"], [6, "2024-07-31"], [12, "2025-01-31"]])(
  "a template every %i months can post only in scheduled months", (intervalMonths, due) => {
    const template = { kind: "template", date: "2024-01-31", name: "Rent", currency: "INR",
      value: 101, id: "periodic", group: "incomes", intervalMonths };
    const plan = bookPatch({}, template);
    const state = readBook(plan.accountBook);
    const repeat = { id: "post", template: template.id, kind: "repeat", date: due };
    expect(pendingTotals(monthlyTemplates(state, "2024-02", "INR")).count).toBe(0);
    expect(() => bookPatch(plan, { ...repeat, date: "2024-02-29" })).toThrow();
    expect(monthlyTemplates(state, due.slice(0, 7), "INR")[0].suggested).toBe(due);
    const saved = bookPatch(plan, repeat);
    expect(saved.incomes[0]).toMatchObject({ date: due, amount: 1.01 });
    expect(bookPatch(saved, repeat)).toEqual({});
    expect(() => bookPatch(saved, { ...repeat, id: "another" })).toThrow();
    expect(monthlyTemplates(readBook(saved.accountBook), due.slice(0, 7), "INR")[0].confirmed).toBe(true);
  });

test("yearly dates return to leap day and malformed frequencies fail closed", () => {
  const event = { kind: "template", date: "2024-02-29", name: "Fee", currency: "INR",
    value: 200, id: "fee", group: "expenses" };
  const state = readBook(bookPatch({}, { ...event, intervalMonths: 12 }).accountBook);
  expect(monthlyTemplates(state, "2025-02", "INR")[0].suggested).toBe("2025-02-28");
  expect(monthlyTemplates(state, "2028-02", "INR")[0].suggested).toBe("2028-02-29");
  for (const intervalMonths of [0, -1, 1, 1.5, 4, "3", null]) {
    expect(() => bookPatch({}, { ...event, intervalMonths })).toThrow();
  }
});

const weekly = { kind: "template", id: "week", weekly: true, date: "2024-02-01", name: "Fare",
  value: 125, group: "expenses", currency: "INR" };
const firstWeek = { kind: "repeat", template: weekly.id, id: "first", weekly: true, date: weekly.date };
const skipWeek = { kind: "skipWeek", template: weekly.id, id: "skip", date: "2024-02-08" };

test("weekly posts and skips consume one exact date each, including leap day", () => {
  const template = bookPatch({}, weekly);
  const first = bookPatch(template, firstWeek);
  const skipped = { ...first, ...bookPatch(first, skipWeek) };
  expect(bookPatch(skipped, skipWeek)).toEqual({});
  const last = bookPatch(skipped, { ...firstWeek, id: "last", date: "2024-02-29" });
  expect(last.expenses.map(item => item.id)).toEqual(["weekly-week-2024-02-01", "weekly-week-2024-02-29"]);
  const saved = readBook(last.accountBook);
  const feb = monthlyTemplates(saved, "2024-02", "INR");
  expect(feb[0].suggested).toBe("2024-02-15");
  expect(pendingTotals(feb)).toEqual({ count: 2, expenses: 250, incomes: 0 });
  expect(monthlyTemplates(saved, "2024-03", "INR")[0].weeks.map(item => item.date))
    .toEqual(["2024-03-07", "2024-03-14", "2024-03-21", "2024-03-28"]);
  expect(monthlyTemplates(saved, "2024-01", "INR")[0].weeks).toEqual([]);
});

test("weekly and monthly event types cannot be interchanged or applied twice", () => {
  const history = [weekly, firstWeek, skipWeek];
  for (const change of [{ date: "2024-01-25" }, { date: "2024-02-03" }, { date: skipWeek.date },
    { date: weekly.date }, { date: "2024-02-15", weekly: false }]) {
    expect(() => state(...history, { ...firstWeek, ...change, id: "dup" })).toThrow();
  }
  expect(() => state(...history, { ...skipWeek, id: "other", date: firstWeek.date })).toThrow();
  expect(() => state(...history, { ...skipWeek, id: "other" })).toThrow();
  expect(() => state({ ...weekly, intervalMonths: 3 })).toThrow();
  const monthly = { ...weekly };
  delete monthly.weekly;
  expect(() => state(monthly, skipWeek)).toThrow();
  expect(() => state(monthly, firstWeek)).toThrow();
  const stop = { kind: "stop", template: weekly.id, date, id: "stop" };
  expect(state(...history, stop).templates.size).toBe(0);
  expect(() => state(...history, stop, { ...firstWeek, id: "late", date: "2024-03-07" })).toThrow();
});

test("posting a monthly template is atomic and cannot be repeated for the same month", () => {
  const template = { kind: "template", date, name: "Rent", currency: "INR", value: 101, id: "t", group: "expenses" };
  const plan = bookPatch({}, template);
  const event = { kind: "repeat", id: "feb", date, template: template.id };
  const posted = bookPatch(plan, event);
  expect(posted.expenses[0]).toMatchObject({ amount: 1.01, month: "2024-02", currency: "INR" });
  expect(() => bookPatch(posted, { ...event, id: "retry" })).toThrow();
  const next = bookPatch(posted, { ...event, date: "2024-03-29", id: "mar" });
  expect(next.expenses).toHaveLength(2);
  const budget = bookPatch(next, { kind: "budget", id: "budget", value: 300, currency: "INR", date });
  expect(readBook(budget.accountBook).budgets.get("INR2024-02")).toBe(300);
});
