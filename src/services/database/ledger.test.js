import { getDocFromServer, getDocsFromServer, runTransaction } from "firebase/firestore";
import { postCashBatch, readAccountHistory, readCashView } from "./ledger";

jest.mock("firebase/firestore", () => ({
  doc: (_, group, id) => ({ group, id }), collection: (_, group) => group, documentId: () => "id",
  where: (field, operator, value) => ({ field, operator, value }),
  orderBy: () => ({}), limit: size => ({ size }), startAfter: doc => ({ cursor: doc.id }),
  query: (group, ...constraints) => Object.assign({ group }, ...constraints),
  getDocsFromServer: jest.fn(), getDocFromServer: jest.fn(), runTransaction: jest.fn(),
}));

const db = { app: { options: { projectId: "demo-wealthtracker" } } };
const account = { currency: "INR", scale: 2, openedOn: "2026-01-01",
  openingMinor: 10, balanceMinor: 10, revision: 0, lastTransfer: null };
const page = (...docs) => ({ docs, size: docs.length });
const first = { id: "a", data: () => account };

test("a missing legacy profile is not an empty view", async () => {
  getDocFromServer.mockResolvedValueOnce({ data: () => undefined })
    .mockResolvedValueOnce({ exists: () => false });
  await expect(readCashView(db, "owner")).rejects.toThrow("Missing profile");
});

test("activation during a legacy read invalidates the result", async () => {
  const pending = { active: false, runId: "a".repeat(64), startedAt: 1 };
  getDocFromServer.mockResolvedValueOnce({ data: () => pending })
    .mockResolvedValueOnce({ exists: () => true, data: () => ({ incomes: [] }) })
    .mockResolvedValueOnce({ data: () => ({ ...pending, active: true }) });
  await expect(readCashView(db, "owner")).rejects.toMatchObject({ code: "ledger-conflict" });
});

test("a failed ledger page never falls back to legacy records", async () => {
  getDocFromServer.mockResolvedValueOnce({ data: () => ({ active: true, runId: "a".repeat(64) }) });
  getDocsFromServer.mockRejectedValueOnce(Error("Offline"));
  await expect(readCashView(db, "owner")).rejects.toThrow("Offline");
  expect(getDocFromServer).toHaveBeenCalledTimes(1);
});

test.each(["restart", "other run"])("a ledger view rejects a %s even with matching balances", async scenario => {
  const marker = { active: true, runId: "a".repeat(64), startedAt: 1 };
  const key = "b".repeat(64);
  const saved = { ...account, balanceMinor: 30, revision: 1, lastCash: key };
  const source = { kind: "income", amountMinor: 20, currency: "INR", scale: 2, accountId: "a",
    transferId: null, revision: 0, sequence: 0, date: account.openedOn, through: account.openedOn,
    version: "c".repeat(64), runId: scenario === "restart" ? marker.runId : "d".repeat(64) };
  getDocsFromServer.mockImplementation(({ group }) => {
    if (group === "accounts") return page({ id: "a", data: () => saved });
    if (group === "sources") return page({ id: key, data: () => source });
    return page();
  });
  getDocFromServer.mockResolvedValueOnce({ data: () => marker })
    .mockResolvedValueOnce({ data: () => ({ ...marker, startedAt: 2 }) });
  await expect(readCashView(db, "owner")).rejects.toMatchObject({ code: "ledger-conflict" });
  expect(getDocFromServer).toHaveBeenCalledTimes(scenario === "restart" ? 2 : 1);
});

test("an intervening account revision stops the read even when balances agree", async () => {
  let reads = 0;
  getDocsFromServer.mockImplementation(({ group }) => {
    if (group !== "accounts") return page();
    if (++reads === 1) return page(first);
    return page({ id: "a", data: () => ({ ...account, revision: 2 }) });
  });
  await expect(readAccountHistory(db, "owner")).rejects.toMatchObject({ code: "ledger-conflict" });
  expect(reads).toBe(2);
});

test("a failed page is never interpreted as the end of history", async () => {
  getDocsFromServer.mockImplementation(({ group, cursor }) => {
    if (group !== "sources") return page();
    if (cursor === "source") throw Error("Offline");
    return page({ id: "source", data: () => ({}) });
  });
  await expect(readAccountHistory(db, "owner", 1)).rejects.toThrow("Offline");
});

test("a non-demo project is rejected before querying", async () => {
  const other = { app: { options: { projectId: "another-project" } } };
  await expect(readAccountHistory(other, "owner")).rejects.toThrow("demo project");
  expect(getDocsFromServer).not.toHaveBeenCalled();
});

// Model a restart after a large run with a transfer as its last change.
// Only the checkpoint and the two boundary receipts should be requested.
function completedRun() {
  const runId = "a".repeat(64);
  const reviewId = "b".repeat(64);
  const transfer = { from: "daily", to: "reserve", amountMinor: 50 };
  const links = ["c", "d"].map((prefix, i) => ({
    key: prefix.repeat(64), data: { transferId: "pair", amountMinor: i ? 50 : -50, sequence: 1998 },
  }));
  const steps = Array(1999);
  steps[1998] = { links, transfer };
  const plan = { runId, reviewId, ready: true, steps, totals: { count: 2000 }, locate: () => new Map() };
  const checkpoint = { reviewId, completed: steps.length, sequences: [1998], keys: [links[0].key] };
  const records = {
    checkpoints: { [runId]: checkpoint },
    manifests: { [runId]: { reviewId, stepCount: steps.length, sourceCount: 2000 } },
    rollbacks: {},
    wealthtrackerUsers: { owner: { incomes: [], expenses: [] } },
    sources: Object.fromEntries(links.map(({ key, data }) => [key, { ...data, createdAt: 1, index: 0 }])),
    transfers: { pair: { ...transfer, debitSource: links[0].key, creditSource: links[1].key, createdAt: 1 } },
  };
  const snapshot = ({ group, id }) => ({ exists: () => Boolean(records[group][id]), data: () => records[group][id] });
  const get = jest.fn(snapshot);
  getDocFromServer.mockImplementation(snapshot);
  getDocsFromServer.mockResolvedValue(page());
  runTransaction.mockImplementation((_, execute) => execute({ get }));
  return { run: () => postCashBatch(db, "owner", plan, 1), records, get, checkpoint, links };
}

test("a completed restart queries one pending page and verifies both legs without listing historical links", async () => {
  const { run, get } = completedRun();
  await expect(run()).resolves.toEqual({ completed: 1999, posted: 0, replayed: 0, remaining: 0 });
  expect(getDocsFromServer).toHaveBeenCalledTimes(1);
  expect(getDocsFromServer).toHaveBeenCalledWith(expect.objectContaining({ group: "pending", size: 1 }));
  expect(get.mock.calls.map(([ref]) => ref.group)).toEqual([
    "checkpoints", "rollbacks", "wealthtrackerUsers", "manifests", "sources", "sources", "transfers",
  ]);
});

test.each([
  ["missing checkpoint", ({ records }) => { records.checkpoints = {}; }],
  ["missing receipt", ({ records, links }) => { delete records.sources[links[1].key]; }],
  ["changed receipt", ({ records, links }) => { records.sources[links[0].key].amountMinor++; }],
  ["missing transfer", ({ records }) => { records.transfers = {}; }],
  ["mismatched transfer", ({ records }) => { records.transfers.pair.amountMinor++; }],
  ["changed review", ({ checkpoint }) => { checkpoint.reviewId = "different"; }],
  ["inflated count", ({ checkpoint }) => { checkpoint.completed++; }],
  ["missing pending work", ({ checkpoint }) => { checkpoint.completed--; }],
  ["out of range", ({ checkpoint }) => { checkpoint.sequences = [1999]; }],
  ["wrong anchor", ({ checkpoint }) => { checkpoint.keys = ["wrong"]; }],
  ["stale pending page", () => { getDocsFromServer.mockResolvedValue(page({
    id: "0", data: () => ({ number: 0, sequences: [0] }),
  })); }],
])("a %s cannot certify a completed run", async (_, alter) => {
  const fixture = completedRun();
  alter(fixture);
  await expect(fixture.run()).rejects.toMatchObject({ code: "ledger-conflict" });
});

test("progress that changes during the query is retried with a fresh checkpoint", async () => {
  const { run, checkpoint } = completedRun();
  getDocFromServer.mockResolvedValueOnce({ data: () => ({ ...checkpoint, completed: 1998 }) });
  await expect(run()).resolves.toMatchObject({ completed: 1999 });
  expect(getDocsFromServer).toHaveBeenCalledTimes(2);
});

test("repeated progress conflicts stop after three attempts", async () => {
  const { run, checkpoint } = completedRun();
  getDocFromServer.mockResolvedValue({ data: () => ({ ...checkpoint, completed: 1998 }) });
  await expect(run()).rejects.toMatchObject({ code: "ledger-conflict" });
  expect(getDocsFromServer).toHaveBeenCalledTimes(3);
});
