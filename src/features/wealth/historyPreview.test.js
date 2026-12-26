import { buildSnapshotChartData } from "../../utils/formatting";
import { snapshotTrend } from "./valuation";
import { historyPreview, pastSnapshot } from "./historyPreview";

const date = "2024-02-29";
const draft = { date, currency: "INR", assets: "20.05", liabilities: "22.55", source: " Summary " };
const snapshots = Object.freeze([{ date }, { timestamp: new Date(2024, 1, 29, 13).toISOString() },
  { date, currency: "USD" }, { date: "2024-03-01" }]);
const preview = changes => historyPreview({ ...draft, ...changes }, snapshots, "INR", "2024-03-02");

test("leap-day review preserves both existing samples and allows negative net worth", () => {
  expect(preview({})).toMatchObject({ sameDayCount: 2, fieldErrors: {},
    preview: { assetsMinor: 2005, liabilitiesMinor: 2255, netMinor: -250, source: "Summary" } });
  expect(preview({ currency: "USD" }).sameDayCount).toBe(1);
  expect(snapshots).toHaveLength(4);
});

test("historical samples sort by local day without turning missing net values into zero", () => {
  const first = pastSnapshot("first", preview({}).preview);
  const second = pastSnapshot("second", preview({ liabilitiesUnknown: true }).preview);
  const current = { id: "now", timestamp: "2025-01-03T12:00:00Z", value: 7 };
  const history = Object.freeze([current, first, second]);
  const data = buildSnapshotChartData(history);
  expect(data.map(row => row.id)).toEqual(["first", "second", "now"]);
  expect(data[0].historyLabel).toMatch(/29 Feb/);
  expect(snapshotTrend(data, "INR").map(row => row.value)).toEqual([-2.5, 7]);
});

test("missing debt never becomes zero or reuses a stale amount", () => {
  expect(preview({ liabilitiesUnknown: true }).preview).toMatchObject({ liabilitiesMinor: null, netMinor: null });
  expect(preview({ liabilities: "0" }).preview.netMinor).toBe(2005);
  expect(preview({ liabilities: "" }).preview).toBeNull();
});

test.each([{ date: "2024-03-02" }, { date: "2023-02-29" }, { date: "2025-01-01" },
  { assets: "-1" }, { liabilities: "0.001" }, { source: " " }, { currency: "JPY" }])(
  "rejects invalid historical input %j", changes => expect(preview(changes).preview).toBeNull());
