/** @jest-environment node */
import { Blob as NodeBlob } from "buffer";
import { makeBackup } from "./archive";
import { reviewRestore } from "./restore";

global.Blob = NodeBlob;
const row = { id: 1, name: "Test", date: "2024-02-29", amount: 100 };
const base = { expenses: [row], incomes: [], goals: [], snapshots: [], assets: [], liabilities: [] };
const prepared = makeBackup("owner", base);
async function review(patch, uid = "owner") {
  return reviewRestore(await makeBackup(uid, { ...base, ...patch }).file.text(), prepared);
}
test("review reports additions, removals, edits and separated totals without mutating the baseline", async () => {
  const report = await review({ expenses: [{ ...row, amount: 0.01 }, { ...row, id: "1", currency: "USD" }],
    incomes: [{ ...row, cashTreatment: "transfer" }], profile: { displayName: "Ignored" } });
  expect(report.changes).toContainEqual({ key: "expenses", added: 1, removed: 0, updated: 1 });
  expect(report.summary).toEqual(["expenses · INR · INR 100.00 → INR 0.01", "expenses · USD · USD 0.00 → USD 100.00"]);
  expect(report.patch.profile).toBeUndefined();
  expect(prepared.data.expenses).toEqual([row]);
  expect((await review({ expenses: [] })).changes[0].removed).toBe(1);
});
test.each([{ expenses: [row, row] }, { expenses: [{ ...row, date: "2024-02-30" }] },
  { expenses: [{ ...row, amount: "-0.01" }] }, { expenses: [{ ...row, amount: "0.001" }] },
  { expenses: [{ ...row, extra: {} }] }, { expenses: [{ ...row, currency: "BAD" }] },
  { goals: [{ id: "g", target: 100, trackBy: "asset", linkedAssetId: 1 }] },
  { accountBook: { version: 1, events: [{ kind: "unknown" }] } },
  { assets: [{ id: "a", value: 100, name: "a".repeat(1050000) }] },
])("blocks unsafe input %#", async patch => { await expect(review(patch)).rejects.toThrow(); });
test("rejects a different owner", async () => { await expect(review({}, "other")).rejects.toThrow(); });
