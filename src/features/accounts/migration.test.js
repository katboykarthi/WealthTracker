/** @jest-environment node */
import { webcrypto } from "crypto";
import { TextEncoder as NodeEncoder } from "util";
import { cashManifest, compareCashLinks, dryRunCash, pendingCashGroups, recoverCashDecisions } from "./migration";

global.crypto = webcrypto;
global.TextEncoder = NodeEncoder;

const account = { id: "a", currency: "INR", scale: 2, openingMinor: 100, closingMinor: 125,
  from: "2024-01-01", through: "2024-02-29" };
const salary = { id: 7, amount: "5.25", date: "2024-01-09", currency: "INR", details: { z: [1, 2], a: true } };
const refund = { ...salary, id: "7", amount: "0.25", cashTreatment: "refund" };
const data = { incomes: [salary, refund], expenses: [{ ...salary }] };
function choices(profile) {
  return ["incomes", "expenses"].flatMap(group => profile[group].map(row => ({ group, row, accountId: "a" })));
}
const run = (profile = data) => dryRunCash(profile, [account], choices(profile));
function saved(plan) {
  return plan.steps.flatMap(step => step.links.map(({ key, data: entry }) => ({
    key, data: { ...entry, createdAt: 123, index: 0 },
  })));
}

test("a dry run is deterministic across map, row and decision order and preserves typed IDs", async () => {
  const plan = await run();
  expect(plan.ready).toBe(true);
  expect(plan.totals).toEqual({ count: 3, income: 525, expense: 525, refund: 25, transferIn: 0, transferOut: 0 });
  const reordered = { ...data, incomes: [refund, { ...salary, details: { a: true, z: [1, 2] } }] };
  const again = await dryRunCash(reordered, [account], choices(data).reverse());
  expect(again.steps).toEqual(plan.steps);
  expect(again.reviewId).toBe(plan.reviewId);
  expect(plan.steps.map(step => step.links[0].data.revision)).toEqual([0, 1, 2]);
  const keys = saved(plan).map(({ key }) => key);
  expect(new Set(keys).size).toBe(3);
  expect(keys.every(key => /^[a-f0-9]{64}$/.test(key))).toBe(true);
  expect(plan.locate(reordered).get(JSON.stringify(["incomes", "INR", 7]))).toBe(1);
  expect(() => { plan.steps[0].links[0].data.amountMinor = 1; }).toThrow();
  expect(data.incomes[0]).toBe(salary);
});

test("matching links recover the assignment after a restart and an interrupted run leaves gaps", async () => {
  const plan = await run();
  const rows = saved(plan);
  const recovered = await recoverCashDecisions(data, rows.slice().reverse());
  expect(recovered).toEqual({ decisions: choices(data), issues: [] });
  const partial = await recoverCashDecisions(data, rows.slice(1));
  expect(partial.decisions).toHaveLength(2);
  const incomplete = await dryRunCash(data, [account], partial.decisions);
  expect(incomplete).toMatchObject({ ready: false, steps: [], review: { issues: [{ reason: "unmapped" }] } });
  expect(() => compareCashLinks(incomplete, rows)).toThrow("Unresolved");
  expect(compareCashLinks(plan, rows.slice(1))).toMatchObject({ matches: false, missing: [rows[0].key] });
});

test("the same totals cannot hide a different account, extra row, missing key or replacement", async () => {
  const plan = await run();
  const [first, ...rest] = saved(plan);
  expect(compareCashLinks(plan, [...rest, first]).matches).toBe(true);
  const changed = compareCashLinks(plan, [...rest, { ...first, data: { ...first.data, accountId: "b" } }]);
  expect(changed.actual).toEqual(changed.expected);
  expect(changed).toMatchObject({ matches: false, changed: [first.key] });
  const replaced = compareCashLinks(plan, [...rest, { ...first, key: "unexpected" }]);
  expect(replaced.actual).toEqual(replaced.expected);
  expect(replaced).toMatchObject({ matches: false, missing: [first.key], extra: ["unexpected"] });
  expect(compareCashLinks(plan, [...rest, first, first])).toMatchObject({ matches: false, extra: [first.key] });
});

test("metadata changes leave the source key stable and invalidate persisted decisions", async () => {
  const plan = await run();
  const changed = { ...data, incomes: [{ ...salary, details: { z: [2, 1], a: true } }, refund] };
  const edited = await run(changed);
  expect(edited.runId).toBe(plan.runId);
  expect(edited.reviewId).not.toBe(plan.reviewId);
  expect(plan.locate(changed)).toBeNull();
  expect(plan.locate({ ...data, expenses: [] })).toBeNull();
  const result = compareCashLinks(edited, saved(plan));
  expect(result.changed).toHaveLength(1);
  expect(result.extra).toEqual([]);
  expect(result.missing).toEqual([]);
  const recovered = await recoverCashDecisions({ ...changed, expenses: [] }, saved(plan));
  expect(recovered.issues.map(item => item.reason)).toEqual(["source-changed", "source-missing"]);
  expect(recovered.decisions.map(item => item.row)).toEqual([refund]);
});

test("in-flight edits cannot inherit the decision made for an earlier snapshot", async () => {
  const current = { ...data, incomes: [{ ...salary }, refund] };
  const pending = recoverCashDecisions(current, saved(await run()));
  current.incomes[0].amount = "10";
  await expect(pending).rejects.toThrow("changed during recovery");
});

test("timestamp precision survives map reordering and changing just the nanoseconds requires review", async () => {
  const date = nanos => ({ seconds: 123, nanoseconds: nanos, toDate() {}, toMillis() {} });
  const sample = nanos => ({ ...data, incomes: [{ ...salary, imported: date(nanos) }, refund] });
  const rows = saved(await run(sample(123)));
  expect((await recoverCashDecisions(sample(123), rows)).issues).toEqual([]);
  expect((await recoverCashDecisions(sample(124), rows)).issues).toMatchObject([{ reason: "source-changed" }]);
});

test("reject duplicate source identity, unsupported metadata and bad account periods", async () => {
  const duplicate = { ...data, incomes: [salary, salary] };
  expect((await run(duplicate)).ready).toBe(false);
  await expect(recoverCashDecisions(duplicate, [])).rejects.toThrow("Ambiguous");
  const rows = saved(await run());
  await expect(recoverCashDecisions(data, rows.concat(rows))).rejects.toThrow("Ambiguous");
  await expect(run({ ...data, incomes: [{ ...salary, details: NaN }, refund] })).rejects.toThrow("Unsupported");
  await expect(dryRunCash(data, [{ ...account, openedOn: "2024-02-01" }], choices(data)))
    .rejects.toThrow("opening date");
});

test("a safe closing balance cannot hide an intermediate overflow", async () => {
  const high = { ...account, openingMinor: Number.MAX_SAFE_INTEGER, closingMinor: Number.MAX_SAFE_INTEGER };
  const offset = { incomes: [salary], expenses: [{ ...salary, date: "2024-01-10" }] };
  await expect(dryRunCash(offset, [high], choices(offset))).rejects.toThrow("Unsafe cash");
});

test("pairing preserves both posting dates, account sequences and the reviewed transfer ID", async () => {
  const debit = { ...salary, id: "import/यू", date: "2024-01-31", cashTreatment: "transfer" };
  const credit = { ...debit, date: "2024-02-01" };
  const mixed = { incomes: [credit, salary, refund], expenses: [debit, ...data.expenses] };
  const accounts = [{ ...account, closingMinor: -400 }, { ...account, id: "b", closingMinor: 625 }];
  const decisions = choices(mixed).map(choice => choice.row.cashTreatment === "transfer"
    ? { ...choice, accountId: choice.group === "incomes" ? "b" : "a", transferId: "paired" } : choice);
  const plan = await dryRunCash(mixed, accounts, decisions);
  expect(plan.steps).toHaveLength(4);
  const last = plan.steps[3];
  const renamed = await dryRunCash(mixed, accounts, decisions.map(item =>
    item.transferId ? { ...item, transferId: "different-id" } : item));
  expect(renamed.runId).toBe(plan.runId);
  expect(renamed.reviewId).not.toBe(plan.reviewId);
  expect((await dryRunCash(mixed, [...accounts].reverse(), decisions)).reviewId).toBe(plan.reviewId);
  expect(last.links.every(link => link.data.runId === plan.runId && link.data.sequence === 3)).toBe(true);
  expect(last.transfer).toMatchObject({ debitDate: debit.date, creditDate: credit.date,
    from: "a", to: "b", fromRevision: 3, toRevision: 0, amountMinor: 525 });
  expect(last.links.map(link => link.before.balanceMinor)).toEqual([125, 100]);
  expect(last.links.map(link => link.data.amountMinor)).toEqual([-525, 525]);
  expect(plan.totals).toMatchObject({ count: 5, transferIn: 525, transferOut: 525 });
  const receipts = saved(plan);
  expect(() => pendingCashGroups(plan, receipts.slice(0, -1), 1)).toThrow("Incomplete transfer");
  expect(pendingCashGroups(plan, receipts.slice(0, 3), 1)).toEqual({ groups: [[last]], completed: 3, remaining: 0 });
  expect(pendingCashGroups(plan, [], 10).groups.map(group => group.length)).toEqual([1, 1, 1, 1]);
  expect((await recoverCashDecisions(mixed, saved(plan))).decisions).toEqual(decisions);
});

test("a review binds statement periods and balances even with an identical set of postings", async () => {
  const plan = await run();
  for (const change of [{ through: "2024-02-28" }, { openingMinor: 0, closingMinor: 25 }]) {
    const other = await dryRunCash(data, [{ ...account, ...change }], choices(data));
    expect(other.ready).toBe(true);
    expect(other.runId).toBe(plan.runId);
    expect(other.reviewId).not.toBe(plan.reviewId);
  }
});

test("manifest pages preserve reviewed decisions without source IDs or narration", async () => {
  const profile = { incomes: Array.from({ length: 101 }, (_, i) =>
    ({ ...salary, id: "fictional-row/" + i, amount: "1.00", notes: "fictional note" })), expenses: [] };
  const plan = await dryRunCash(profile, [{ ...account, closingMinor: 10200 }], choices(profile));
  const manifest = cashManifest(plan);
  expect(manifest.header).toEqual({ reviewId: plan.reviewId, stepCount: 101, sourceCount: 101 });
  expect(manifest.pages.map(page => Object.keys(page.entries).length)).toEqual([50, 50, 1]);
  expect(JSON.stringify(manifest)).not.toContain("fictional");
  for (const [i, step] of plan.steps.entries()) {
    const { key, data: posting, before } = step.links[0];
    expect(manifest.pages[Math.floor(i / 50)].entries[key]).toEqual({ posting, before });
  }
  expect(() => cashManifest({ ready: false })).toThrow("Nothing reviewed");
  expect(() => cashManifest({ ready: true, steps: [] })).toThrow("Nothing reviewed");
});

test("resume skips independent completed steps and validates receipts outside the next batch", async () => {
  const profile = { incomes: [{ ...salary, id: 1 }, { ...salary, id: 2 }, { ...salary, id: 3 }], expenses: [] };
  const decisions = choices(profile);
  decisions[1].accountId = "b";
  const plan = await dryRunCash(profile, [{ ...account, closingMinor: 1150 }, { ...account, id: "b", closingMinor: 625 }], decisions);
  const [first, second, third] = saved(plan);
  expect(pendingCashGroups(plan, [], 2)).toEqual({ groups: [plan.steps.slice(0, 2)], completed: 0, remaining: 1 });
  expect(pendingCashGroups(plan, [second], 2)).toEqual({ groups: [[plan.steps[0]], [plan.steps[2]]], completed: 1, remaining: 0 });
  expect(pendingCashGroups(plan, [first, second, third], 1)).toEqual({ groups: [], completed: 3, remaining: 0 });
  expect(() => pendingCashGroups(plan, [second, second], 1)).toThrow("changed cash receipts");
  expect(() => pendingCashGroups(plan, [{ ...third, data: { ...third.data, revision: 999 } }], 1)).toThrow("changed cash receipts");
  for (const budget of [0, -1, 1.5, Infinity]) expect(() => pendingCashGroups(plan, [], budget)).toThrow("Invalid cash batch");
});
