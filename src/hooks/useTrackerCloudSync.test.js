import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { runTransaction, updateDoc } from "firebase/firestore";
import { useTrackerCloudSync } from "./useTrackerCloudSync";
import { useTrackerState } from "./useTrackerState";
import { useTrackerActions } from "./useTrackerActions";

jest.mock("../firebase", () => ({ auth: {}, db: {}, isFirebaseConfigured: true }));
jest.mock("firebase/auth", () => ({
  getRedirectResult: () => Promise.resolve(null),
  onAuthStateChanged: jest.fn(),
  signOut: jest.fn(),
}));
jest.mock("firebase/firestore", () => ({
  doc: (_, path, uid) => path + "/" + uid,
  runTransaction: jest.fn(),
  updateDoc: jest.fn(),
  serverTimestamp: () => "timestamp",
}));

let root, state, changeUser, get, create;
const alice = { uid: "alice" };
const bob = { uid: "bob" };
const record = data => ({ exists: () => true, data: () => ({ phase: "app", ...data }) });
function Tracker() {
  const local = useTrackerState();
  state = { ...local, ...useTrackerActions(local), ...useTrackerCloudSync(local) };
  return null;
}
async function mount() {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  get = jest.fn().mockResolvedValue(record({}));
  create = jest.fn();
  runTransaction.mockImplementation((_, work) => work({ get, set: create }));
  onAuthStateChanged.mockImplementation((_, callback) => {
    changeUser = callback;
    return () => {};
  });
  updateDoc.mockResolvedValue(undefined);
  root = createRoot(document.createElement("div"));
  // React DOM root, without Testing Library. Commit the initial effects before signing in.
  const mountTracker = () => root.render(<Tracker />);
  await act(mountTracker);
}

afterEach(async () => {
  await act(async () => root.unmount());
  jest.restoreAllMocks();
  delete global.IS_REACT_ACT_ENVIRONMENT;
});

test.each(["unavailable", "permission-denied"])("a failed %s read cannot start saving", async code => {
  await mount();
  get.mockRejectedValueOnce({ code });
  await act(() => changeUser(alice));
  expect(state.cloudHydrated).toBe(false);
  expect(state.cloudLoading).toBe(false);
  expect(state.authError).toBeTruthy();
  await act(async () => state.setAssets([{ value: 100 }]));
  expect(create).not.toHaveBeenCalled();
  expect(updateDoc).not.toHaveBeenCalled();
});

test("an invalid collection cannot be silently replaced with empty data", async () => {
  await mount();
  get.mockResolvedValueOnce(record({ expenses: null }));
  await act(() => changeUser(alice));
  expect(state.cloudHydrated).toBe(false);
  expect(updateDoc).not.toHaveBeenCalled();
});

test("first login initializes one document and changes only phase on onboarding", async () => {
  await mount();
  get.mockResolvedValueOnce({ exists: () => false });
  await act(() => changeUser(alice));
  expect(create).toHaveBeenCalledWith("wealthtrackerUsers/alice", expect.objectContaining({
    phase: "onboarding", assets: [], createdAt: "timestamp",
  }));
  expect(updateDoc).not.toHaveBeenCalled();
  await act(async () => state.setPhase("app"));
  expect(updateDoc).toHaveBeenCalledWith("wealthtrackerUsers/alice", { phase: "app", updatedAt: "timestamp" });
});

test("navigation and hydration are read-only and edits only write changed fields", async () => {
  await mount();
  get.mockResolvedValueOnce(record({ goals: [{ id: 9 }] }));
  await act(() => changeUser(alice));
  await act(async () => state.setActiveNav("assets"));
  expect(updateDoc).not.toHaveBeenCalled();
  const items = [{ value: 123 }];
  await act(async () => state.setAssets(items));
  expect(updateDoc).toHaveBeenCalledTimes(1);
  expect(updateDoc).toHaveBeenCalledWith("wealthtrackerUsers/alice", { assets: items, updatedAt: "timestamp" });
  expect(state.goals).toEqual([{ id: 9 }]);
});

test("a statement appends both directions in one save and undo removes only that batch", async () => {
  await mount();
  const existing = { id: 17, name: "Shop", date: "2026-02-28", amount: 123, notes: "keep" };
  get.mockResolvedValueOnce(record({ expenses: [existing] }));
  await act(() => changeUser(alice));
  const statement = { account: "HDFC", reference: "demo", batchId: "batch", occurrence: 1 };
  const expense = { id: "batch/1", name: "Shop", date: "2026-03-01", amount: 25, statement };
  const income = { id: "batch/2", name: "Pay", date: "2026-03-02", amount: 150, statement };
  await act(async () => state.importStatement({ expenseEntries: [expense], incomeEntries: [income] }));
  expect(updateDoc).toHaveBeenCalledTimes(1);
  expect(updateDoc).toHaveBeenCalledWith("wealthtrackerUsers/alice", {
    expenses: [existing, expense], incomes: [income], updatedAt: "timestamp",
  });
  await act(async () => state.undoStatement("batch"));
  expect(updateDoc).toHaveBeenLastCalledWith("wealthtrackerUsers/alice", {
    expenses: [existing], incomes: [], updatedAt: "timestamp",
  });
  await act(async () => state.undoStatement("batch"));
  expect(updateDoc).toHaveBeenCalledTimes(2);
});

test("a late response from a previous account cannot hydrate the new user", async () => {
  await mount();
  let finish;
  get.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
  let pending;
  await act(async () => { pending = changeUser(alice); });
  await act(() => changeUser(bob));
  await act(async () => {
    finish(record({ assets: [{ value: 999 }] }));
    await pending;
  });
  expect(state.authUser.uid).toBe("bob");
  expect(state.assets).toEqual([]);
  expect(updateDoc).not.toHaveBeenCalled();
});

test("sign-out cancels pending account initialization", async () => {
  await mount();
  let finish, pending;
  get.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
  await act(async () => { pending = changeUser(alice); });
  await act(() => changeUser(null));
  await act(async () => {
    finish({ exists: () => false });
    await pending;
  });
  expect(state.cloudHydrated).toBe(false);
  expect(create).not.toHaveBeenCalled();
});

test("a failed save remains retryable without losing the local edit", async () => {
  await mount();
  updateDoc.mockRejectedValueOnce({ code: "unavailable" });
  await act(() => changeUser(alice));
  await act(async () => state.setExpenses([{ amount: 35 }]));
  expect(state.authError).toBeTruthy();
  const confirm = jest.spyOn(window, "confirm").mockReturnValue(false);
  await act(() => state.handleSignOut());
  expect(confirm).toHaveBeenCalledTimes(1);
  expect(signOut).not.toHaveBeenCalled();
  await act(async () => state.retrySave());
  expect(updateDoc).toHaveBeenCalledTimes(2);
  expect(updateDoc.mock.calls[1]).toEqual(updateDoc.mock.calls[0]);
  expect(state.authError).toBe("");
  await act(() => state.handleSignOut());
  expect(signOut).toHaveBeenCalledTimes(1);
});
