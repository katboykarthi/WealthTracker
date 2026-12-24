/** @jest-environment node */
import { Blob as NodeBlob } from "buffer";
import { compareBackup, makeBackup, readBackup } from "./archive";

// The react-scripts Jest runtime omits Node's Blob global.
global.Blob = NodeBlob;

const sample = {
  phase: "app", profile: { displayName: "Example" },
  assets: [{ id: 1, name: "Cash", value: 0 }, { id: "1", name: "Cash", value: "0.10" }],
  goals: [{ id: 2, trackBy: "asset", linkedAssetId: "1", manualCurrent: 5 }],
  expenses: [], extra: { notes: "Old data", flags: [true, false, null] },
};

test("the file keeps legacy fields, omitted groups, typed IDs and source order", async () => {
  const archive = makeBackup("demo", sample);
  const text = await archive.file.text();
  expect(readBackup(text, "demo")).toEqual(sample);
  expect(compareBackup(text, archive).same).toBe(true);
  expect(() => readBackup(text, "other")).toThrow();
  const edited = JSON.parse(text);
  edited.data.assets.reverse();
  const result = compareBackup(JSON.stringify(edited), archive);
  expect(result.same).toBe(false);
  expect(result.rows[0]).toEqual({ key: "assets", saved: 2, current: 2, same: false });
  expect(archive.data.assets[0].id).toBe(1);
});

test("differences outside the record groups are still reported", async () => {
  const file = makeBackup("demo", sample);
  const other = makeBackup("demo", { ...sample, extra: { flags: [] } });
  const result = compareBackup(await other.file.text(), file);
  expect(result.same).toBe(false);
  expect(result.rows.every(row => row.same)).toBe(true);
});

test.each([NaN, Infinity, -0, undefined, 1e18, new Date(), new Map(), { $wealthTrackerTimestamp: [1, 2] }])(
  "refuses a lossy export of %p", unsupported => {
    expect(() => makeBackup("demo", { ...sample, extra: unsupported })).toThrow();
  }
);

test("malformed, unknown, too deep and structurally invalid files fail before comparison", async () => {
  const archive = makeBackup("demo", sample);
  const text = await archive.file.text();
  const parsed = JSON.parse(text);
  const deep = Array.from({ length: 30 }).reduce(value => ({ value }), "sample");
  for (const patch of [
    { format: "future" }, { exportedAt: "bad date" }, { data: null }, { data: { goals: "string" } },
    { data: deep }, { data: { extra: { $wealthTrackerTimestamp: [1, -1] } } },
  ]) {
    expect(() => compareBackup(JSON.stringify({ ...parsed, ...patch }), archive)).toThrow();
  }
  expect(() => compareBackup("bad", archive)).toThrow();
});
