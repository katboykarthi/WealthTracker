import { getDocsFromServer } from "firebase/firestore";
import { readAccountHistory } from "./ledger";

jest.mock("firebase/firestore", () => ({
  doc: () => ({}), collection: (_, group) => group, documentId: () => "id",
  orderBy: () => ({}), limit: size => ({ size }), startAfter: doc => ({ cursor: doc.id }),
  query: (group, ...constraints) => Object.assign({ group }, ...constraints),
  getDocsFromServer: jest.fn(),
}));

const db = { app: { options: { projectId: "demo-wealthtracker" } } };
const account = { currency: "INR", scale: 2, openedOn: "2026-01-01",
  openingMinor: 10, balanceMinor: 10, revision: 0, lastTransfer: null };
const page = (...docs) => ({ docs, size: docs.length });
const first = { id: "a", data: () => account };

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
