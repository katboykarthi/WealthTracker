import { firstMissed } from "./occurrences";
import { budgetRows, copyLimits } from "./budgets";
import { rulePreview } from "./rulePreview";
import { changePlan, checkAssignments, emptyPlan, readPlan } from "./plan";
import { assignmentPatch } from "../../services/database/moneyPlan";
import { cashKey, availableCash, paymentLink, matchesSource } from "../accounts/book";

const create = { type: "create", kind: "expense", name: "  Local   trips ", id: "trip" };
const moneyPlan = changePlan(emptyPlan, create);
const purchase = { id: 0, date: "2025-02-18", name: "Train", amount: 2.5, currency: "INR" };
const baseline = { moneyPlan, expenses: [purchase, { ...purchase, id: "0" }], incomes: [] };
const select = { key: cashKey("expenses", 0), categoryId: "trip" };

test("stable identity, normalized duplicate names, archive and restore", () => {
  expect(moneyPlan.categories[0].name).toBe("Local trips");
  expect(() => changePlan(moneyPlan, { ...create, id: "more", name: "LOCAL trips" })).toThrow(/exists/);
  expect(() => changePlan(emptyPlan, { ...create, name: "   " })).toThrow();
  expect(() => changePlan(moneyPlan, { ...create, name: "Different" })).toThrow();
  expect(changePlan(moneyPlan, { ...create, kind: "income", id: "pay" }).categories).toHaveLength(2);
  const renamed = changePlan(moneyPlan, { type: "rename", id: "trip", name: "Travel" });
  const archived = changePlan(renamed, { type: "archive", id: "trip", archived: true });
  expect(archived.categories[0]).toMatchObject({ id: "trip", name: "Travel", archived: true });
  expect(changePlan(archived, { type: "archive", id: "trip", archived: false })).toEqual(renamed);
  const categorized = { ...purchase, categoryId: "trip" };
  expect(() => checkAssignments(archived, "expenses", [categorized], [purchase])).toThrow();
  checkAssignments(archived, "expenses", [{ ...categorized, notes: "edit" }], [categorized]);
  expect(() => readPlan({ ...moneyPlan, unknown: true })).toThrow();
  expect(() => readPlan(null)).toThrow();
});

test("typed keys preserve original records, links and legacy date precision", () => {
  const link = paymentLink("expenses", purchase, "cash", "link");
  const next = assignmentPatch(baseline, [select]);
  expect(next.expenses[0]).toEqual({ ...purchase, categoryId: "trip" });
  expect(next.expenses[1]).toBe(baseline.expenses[1]);
  expect(matchesSource(link, availableCash(next))).toBe(true);
  expect(assignmentPatch({ ...baseline, ...next }, [{ ...select, categoryId: null }])).toEqual({ expenses: baseline.expenses });
  const legacy = { id: 0, month: "2024-11", amount: 3 };
  expect(assignmentPatch({ ...baseline, expenses: [legacy] }, [select]).expenses[0]).toEqual({ ...legacy, categoryId: "trip" });
  expect(() => assignmentPatch({ ...baseline, expenses: [purchase, purchase] }, [select])).toThrow();
  expect(() => assignmentPatch(baseline, [select, select])).toThrow();
  expect(() => assignmentPatch(baseline, [{ ...select, key: "absent" }])).toThrow();
});

test("only refunds can use expense categories on the income side", () => {
  const row = { ...purchase, categoryId: "trip" };
  checkAssignments(moneyPlan, "incomes", [{ ...row, cashTreatment: "refund" }]);
  expect(() => checkAssignments(moneyPlan, "incomes", [row])).toThrow();
  expect(() => checkAssignments(moneyPlan, "expenses", [{ ...row, cashTreatment: "transfer" }])).toThrow();
});

const limit = { month: "2025-02", categoryId: "trip", currency: "INR", limitMinor: 300, carryMinor: 25 };
const cash = {
  moneyPlan: changePlan(moneyPlan, { type: "setLimits", rows: [limit] }),
  allExpenses: [{ ...purchase, categoryId: "trip" }, { ...purchase, id: "0" }, { ...purchase, cashTreatment: "transfer" },
    { ...purchase, currency: "USD" }, { ...purchase, date: "2025-01-10" }],
  allIncomes: [{ ...purchase, categoryId: "trip", cashTreatment: "refund", amount: 0.2 }, purchase],
};

test("category plus unassigned reconcile to net spending, carry excludes prior carry", () => {
  const rows = budgetRows(cash, "2025-02", "INR");
  expect(rows.map(row => row.spent)).toEqual([230, 250]);
  expect(rows[0].entries).toHaveLength(2);
  expect(copyLimits(cash, "2025-03", "INR", true)).toEqual([{ ...limit, month: "2025-03", carryMinor: 70 }]);
  expect(copyLimits(cash, "2025-03", "INR", false)[0].carryMinor).toBe(0);
  const credit = { ...cash, allExpenses: [] };
  expect(budgetRows(credit, "2025-02", "INR")[0].spent).toBe(-20);
  expect(copyLimits(credit, "2025-03", "INR", true)[0].carryMinor).toBe(300);
  const unknown = { ...cash, allExpenses: [{ ...cash.allExpenses[0], amount: "invalid" }] };
  expect(budgetRows(unknown, "2025-02", "INR")[0].spent).toBeNull();
  expect(() => copyLimits(unknown, "2025-03", "INR", true)).toThrow(/Review/);
});

test("weekly missed months advance only when every date has been handled", () => {
  const row = { id: "bus", weekly: true, date: "2024-12-24" };
  const posted = new Set(["bus:2024-12-24"]);
  const skipped = new Set();
  expect(firstMissed(row, posted, [], "2025-02-01", skipped)).toBe("2024-12");
  skipped.add("bus:2024-12-31");
  expect(firstMissed(row, posted, [], "2025-02-01", skipped)).toBe("2025-01");
  expect(firstMissed(row, posted, [], "2025-01-31", skipped)).toBeNull();
});

test("missed quarterly reminders skip intervening months across years", () => {
  const row = { id: "fee", date: "2024-10-31", intervalMonths: 3 };
  const posted = new Set(["fee2024-10"]);
  const skipped = [{ templateId: "fee", month: "2025-01" }];
  expect(firstMissed(row, posted, skipped, "2025-04-30")).toBeNull();
  expect(firstMissed(row, posted, skipped, "2025-05-01")).toBe("2025-04");
});

test("missed months advance across December and skip confirmed or skipped dates", () => {
  const row = { id: "rent", date: "2024-12-31" };
  const posted = new Set(["rent2024-12"]);
  const skips = [{ templateId: "rent", month: "2025-01" }];
  expect(firstMissed(row, posted, skips, "2025-03-01")).toBe("2025-02");
  expect(firstMissed(row, posted, skips, "2025-02-28")).toBeNull();
});

test("literal review excludes transfers, existing links, ambiguous IDs and conflicting rules", () => {
  const draft = { direction: "expense", pattern: " tRAIn ", categoryId: "trip" };
  const review = data => rulePreview(data, draft).filter(row => row.selected).map(row => row.id);
  expect(review(cash)).toEqual([cashKey("expenses", "0")]);
  expect(rulePreview(cash, { ...draft, pattern: ".*" })).toEqual([]);
  const two = changePlan(moneyPlan, { ...create, id: "other", name: "Other" });
  const competing = changePlan(two, { type: "saveRule", rule: { ...draft, id: "r", enabled: true,
    categoryId: "other", priority: 1 } });
  expect(review({ ...cash, moneyPlan: competing })).toEqual([]);
  const tied = rulePreview({ ...cash, moneyPlan: competing }, { ...draft, priority: 1 });
  expect(tied.find(row => !row.blocked)).toMatchObject({ selected: false, ambiguous: true });
  expect(rulePreview({ ...cash, moneyPlan: competing }, { ...draft, priority: 0 })
    .filter(row => row.selected)).toHaveLength(1);
  expect(review({ ...cash, moneyPlan: changePlan(competing, { type: "archive", id: "other", archived: true }) }))
    .toEqual([cashKey("expenses", "0")]);
});
