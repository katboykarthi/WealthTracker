import { paymentLink, readBook } from "../features/accounts/book";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { runTransaction } from "firebase/firestore";
import { useTrackerCloudSync } from "./useTrackerCloudSync";
import { useTrackerState } from "./useTrackerState";
import { getDefaultTargets, redistribute } from "../features/allocation/targets";
import { importHistory } from "../features/imports/history";
import { holdingsBatch } from "../features/imports/holdings";
import { withTradeCash } from "../features/accounts/tradeCash";
import { recordTrade } from "../features/wealth/trades";
import { useTrackerActions } from "./useTrackerActions";
import { goalProgress } from "../features/goals/progress";

jest.mock("../firebase", () => ({ auth: {}, db: {}, isFirebaseConfigured: true }));
jest.mock("firebase/auth", () => ({
  getRedirectResult: () => Promise.resolve(null),
  onAuthStateChanged: jest.fn(),
  signOut: jest.fn(),
}));
jest.mock("firebase/firestore", () => ({
  getFirestore: () => ({}),
  doc: (_, path, uid) => path + "/" + uid,
  runTransaction: jest.fn(),
  serverTimestamp: () => "timestamp",
}));

let root, state, changeUser, get, create, applyUpdate, stored;
const alice = { uid: "alice" };
const bob = { uid: "bob" };
const record = data => ({ exists: () => true, data: () => ({ phase: "app", ...data }) });
function Tracker() {
  const local = useTrackerState();
  state = { ...local, ...useTrackerActions({ ...local, pushToast: () => {} }), ...useTrackerCloudSync(local) };
  return null;
}
async function mount() {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  stored = { phase: "app" };
  get = jest.fn().mockImplementation(async () => record(stored));
  create = jest.fn();
  applyUpdate = jest.fn();
  runTransaction.mockImplementation(async (_, work) => {
    let update;
    const result = await work({ get, set: create, update: (...args) => { update = args; } });
    if (update) {
      await applyUpdate(...update);
      stored = { ...stored, ...update[1] };
    }
    return result;
  });
  onAuthStateChanged.mockImplementation((_, callback) => {
    changeUser = callback;
    return () => {};
  });
  applyUpdate.mockResolvedValue(undefined);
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

test("sign-out while the database module loads prevents the previous user's transaction", async () => {
  await mount();
  await act(async () => {
    const pending = changeUser(alice);
    await changeUser(null);
    await pending;
  });
  expect(runTransaction).not.toHaveBeenCalled();
  expect(state.cloudHydrated).toBe(false);
  expect(state.authUser).toBeNull();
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
  expect(applyUpdate).not.toHaveBeenCalled();
});

test("a portfolio quote stays out of sync and snapshots and clears on user change", async () => {
  await mount();
  stored.assets = [{ value: 25 }, { value: 100, currency: "USD" }];
  await act(() => changeUser(alice));
  await act(async () => state.setPortfolioRate({ rate: "82.50", source: "Example bank", date: "2024-01-01" }));
  expect(applyUpdate).not.toHaveBeenCalled();
  await act(async () => state.takeSnapshot());
  expect(stored.snapshots[0]).toMatchObject({ currency: "INR", value: 25, excluded: 1 });
  expect(JSON.stringify(stored)).not.toContain("Example bank");
  await act(() => changeUser(bob));
  expect(state.portfolioRate).toBeNull();
});

test("a competing cash edit refreshes the trade review without publishing either side of a stale trade", async () => {
  await mount();
  const date = "2024-01-01";
  const account = { id: "daily", kind: "open", date, currency: "INR", group: "", name: "Daily", type: "Cash", value: 10000 };
  stored.accountBook = { version: 1, events: [account] };
  await act(() => changeUser(alice));
  const stock = recordTrade(null, { id: "b1", name: "Stock", currency: "INR", date,
    kind: "buy", quantity: "3", price: "12", fee: "1.20" });
  const build = () => withTradeCash({ changes: new Map(), additions: [stock] }, state.accountBook, { INR: "daily" });
  const old = build();
  stored.accountBook = { version: 1, events: [account, {
    kind: "adjust", id: "a", date, account: "daily", value: 20, note: "Adjustment",
  }] };
  await act(async () => { await expect(state.saveImport(old)).rejects.toMatchObject({ code: "tracker-conflict" }); });
  expect(state.accountBook).toEqual(stored.accountBook);
  expect(state.assets).toEqual([]);
  expect(applyUpdate).not.toHaveBeenCalled();
  await expect(state.saveImport(old)).rejects.toMatchObject({ code: "book-stale" });
  await act(async () => state.saveImport(build()));
  expect(applyUpdate).toHaveBeenCalledTimes(1);
  expect(Object.keys(applyUpdate.mock.calls[0][1]).sort()).toEqual(["accountBook", "assets", "updatedAt"]);
  expect(stored.accountBook.events.at(-1)).toMatchObject({ value: -3720, id: "b1" });
  await act(() => changeUser(null));
  await act(() => changeUser(alice));
  expect(state.assets).toEqual([stock]);
  expect(state.accountBook.events).toHaveLength(3);
});

test.each(["expenses", "incomes"])("new %s payment commits once even after a lost response", async group => {
  await mount();
  await act(() => changeUser(alice));
  await act(() => state.saveEvent({ kind: "open", date: "2024-01-01", id: "cash", name: "Cash",
    type: "Cash", group: "", currency: "INR", value: 10000 }));
  const payment = { id: "payment", date: "2024-02-29", month: "2024-02", name: "Example",
    currency: "INR", amount: 12.5 };
  const event = paymentLink(group, payment, "cash", payment.id);
  const transact = runTransaction.getMockImplementation();
  runTransaction.mockImplementationOnce(async (...args) => {
    await transact(...args);
    throw Error("Lost response");
  });
  await expect(state.saveEvent(event, payment)).rejects.toThrow("Lost response");
  expect(Object.keys(applyUpdate.mock.calls[1][1]).sort()).toEqual([group, "accountBook", "updatedAt"].sort());
  await expect(state.saveEvent(event, { ...payment, name: "Changed" })).rejects.toMatchObject({ code: "book-stale" });
  await act(() => state.saveEvent(event, payment));
  expect(applyUpdate).toHaveBeenCalledTimes(2);
  expect(state[group]).toEqual([payment]);
  await act(() => changeUser(null));
  await act(() => changeUser(alice));
  expect(state[group]).toEqual([payment]);
  expect(readBook(state.accountBook).accounts.get("cash").balance).toBe(group === "expenses" ? 8750 : 11250);
  await act(() => state.saveEvent({ kind: "undo", original: event.id, date: payment.date, id: "reverse" }));
  expect(readBook(state.accountBook).accounts.get("cash").balance).toBe(10000);
  expect(state[group]).toEqual([payment]);
});

test("invalid historical totals block hydration and cannot trigger a default write", async () => {
  await mount();
  stored.snapshots = [{ historical: true, value: 10 }];
  await act(() => changeUser(alice));
  expect(state.cloudHydrated).toBe(false);
  expect(applyUpdate).not.toHaveBeenCalled();
  expect(create).not.toHaveBeenCalled();
});

test("historical totals retry once, reject competing snapshots and preserve current holdings", async () => {
  await mount();
  stored.assets = [{ id: 0, value: 20 }];
  await act(() => changeUser(alice));
  const row = { id: "past", historical: true, date: "2024-02-29", currency: "INR",
    source: "Annual totals", assetsMinor: 100, liabilitiesMinor: 250, value: -1.5 };
  const reviewed = state.snapshots;
  const transact = runTransaction.getMockImplementation();
  runTransaction.mockImplementationOnce(async (_, work) => {
    await transact(_, work);
    throw Error("Lost response");
  });
  await expect(state.savePastSnapshot(row, reviewed)).rejects.toThrow("Lost response");
  await act(() => state.savePastSnapshot(row, reviewed));
  expect(stored.snapshots).toEqual([row]);
  expect(state.snapshots).toEqual([row]);
  expect(stored.assets).toEqual([{ id: 0, value: 20 }]);
  stored.snapshots = [...stored.snapshots, { ...row, id: "remote" }];
  await expect(state.savePastSnapshot({ ...row, id: "second" }, state.snapshots))
    .rejects.toMatchObject({ code: "tracker-conflict" });
  expect(stored.snapshots[1].id).toBe("remote");
});

test("planning is opt-in, scoped to the owner, retryable and stale-safe", async () => {
  await mount();
  stored.expenses = [{ id: 0, month: "2024-01", amount: 3 }];
  await act(() => changeUser(alice));
  expect(stored.moneyPlan).toBeUndefined();
  const action = { type: "create", kind: "expense", name: "Travel", id: "cat" };
  const transact = runTransaction.getMockImplementation();
  runTransaction.mockImplementationOnce(async (_, work) => {
    await transact(_, work);
    throw Error("Lost response");
  });
  await expect(state.savePlan(action)).rejects.toThrow("Lost response");
  await act(() => state.savePlan(action));
  expect(applyUpdate).toHaveBeenCalledTimes(1);
  await act(() => state.savePlan({ type: "assign", assignments: [
    { key: JSON.stringify(["expenses", 0]), categoryId: "cat" },
  ] }));
  expect(state.expenses).toEqual([{ id: 0, month: "2024-01", amount: 3, categoryId: "cat" }]);
  expect(applyUpdate).toHaveBeenCalledTimes(2);
  await act(() => changeUser(null));
  expect(state.moneyPlan.categories).toEqual([]);
  await act(() => changeUser(alice));
  expect(state.moneyPlan.categories[0].name).toBe("Travel");
  stored.moneyPlan = { ...stored.moneyPlan, categories: [{ ...stored.moneyPlan.categories[0], name: "Remote" }] };
  await expect(state.savePlan({ type: "rename", id: "cat", name: "Other" })).rejects.toMatchObject({ code: "plan-stale" });
  expect(stored.moneyPlan.categories[0].name).toBe("Remote");
});

test("account history persists, stops on a competing change and clears at sign-out", async () => {
  await mount();
  await act(() => changeUser(alice));
  const entry = { kind: "open", date: "2024-01-01", id: "cash", name: "Cash", type: "Cash",
    group: "", currency: "INR", value: 150 };
  await act(() => state.saveEvent(entry));
  expect(stored.accountBook.events).toEqual([entry]);
  await act(() => changeUser(null));
  expect(state.accountBook.events).toEqual([]);
  await act(() => changeUser(alice));
  expect(state.accountBook.events).toEqual([entry]);
  stored.accountBook = { version: 1, events: [] };
  await expect(state.saveEvent({ ...entry, id: "other", name: "Other" })).rejects.toMatchObject({ code: "book-stale" });
  expect(applyUpdate).toHaveBeenCalledTimes(1);
});

test("a backup reads the latest whole cloud profile and never creates a missing one", async () => {
  await mount();
  await act(() => changeUser(alice));
  stored = { ...stored, assets: [{ id: 9 }], legacy: { name: "Old field" } };
  const prepared = await state.prepareBackup();
  expect(prepared.owner).toBe("alice");
  expect(prepared.data).toEqual(stored);
  expect(state.assets).toEqual([]);
  get.mockResolvedValueOnce({ exists: () => false });
  await expect(state.prepareBackup()).rejects.toThrow("Profile missing");
  expect(create).not.toHaveBeenCalled();
  expect(applyUpdate).not.toHaveBeenCalled();
});

test("a pending backup is abandoned when the signed-in owner changes", async () => {
  await mount();
  await act(() => changeUser(alice));
  let finish;
  get.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
  const pending = state.prepareBackup();
  await act(async () => { await Promise.resolve(); });
  await act(() => changeUser(bob));
  finish(record({ assets: [{ name: "First owner" }] }));
  await expect(pending).rejects.toThrow("Session changed");
  expect(state.authUser.uid).toBe("bob");
  expect(applyUpdate).not.toHaveBeenCalled();
});

test("an unsaved balance blocks a stale backup", async () => {
  await mount();
  await act(() => changeUser(alice));
  applyUpdate.mockRejectedValueOnce({ code: "unavailable" });
  await act(async () => state.setAssets([{ id: 4, value: 10 }]));
  await expect(state.prepareBackup()).rejects.toMatchObject({ code: "tracker-unsaved" });
});

test("an invalid collection cannot be silently replaced with empty data", async () => {
  await mount();
  get.mockResolvedValueOnce(record({ expenses: null }));
  await act(() => changeUser(alice));
  expect(state.cloudHydrated).toBe(false);
  expect(applyUpdate).not.toHaveBeenCalled();
});

test("first login initializes one document and changes only phase on onboarding", async () => {
  await mount();
  get.mockResolvedValueOnce({ exists: () => false });
  create.mockImplementation((_, data) => { stored = data; });
  await act(() => changeUser(alice));
  expect(create).toHaveBeenCalledWith("wealthtrackerUsers/alice", expect.objectContaining({
    phase: "onboarding", assets: [], createdAt: "timestamp",
  }));
  expect(applyUpdate).not.toHaveBeenCalled();
  await act(async () => state.setPhase("app"));
  expect(applyUpdate).toHaveBeenCalledWith("wealthtrackerUsers/alice", { phase: "app", updatedAt: "timestamp" });
});

test("navigation and hydration are read-only and edits only write changed fields", async () => {
  await mount();
  get.mockResolvedValueOnce(record({ goals: [{ id: 9 }] }));
  await act(() => changeUser(alice));
  await act(async () => state.setActiveNav("assets"));
  expect(applyUpdate).not.toHaveBeenCalled();
  const items = [{ value: 123 }];
  await act(async () => state.setAssets(items));
  expect(applyUpdate).toHaveBeenCalledTimes(1);
  expect(applyUpdate).toHaveBeenCalledWith("wealthtrackerUsers/alice", { assets: items, updatedAt: "timestamp" });
  expect(state.goals).toEqual([{ id: 9 }]);
});

test("a statement appends both directions in one save and undo removes only that batch", async () => {
  await mount();
  const existing = { id: 17, name: "Shop", date: "2026-02-28", amount: 123, notes: "keep" };
  stored.expenses = [existing];
  await act(() => changeUser(alice));
  const statement = { account: "HDFC", reference: "demo", batchId: "batch", occurrence: 1 };
  const expense = { id: "batch/1", name: "Shop", date: "2026-03-01", amount: 25, statement };
  const income = { id: "batch/2", name: "Pay", date: "2026-03-02", amount: 150, statement };
  await act(async () => state.saveImport({ expenseEntries: [expense], incomeEntries: [income] }));
  expect(applyUpdate).toHaveBeenCalledTimes(1);
  expect(applyUpdate).toHaveBeenCalledWith("wealthtrackerUsers/alice", {
    expenses: [existing, expense], incomes: [income], updatedAt: "timestamp",
  });
  await act(() => changeUser(null));
  expect(importHistory(state.incomes, state.expenses, state.assets)).toEqual([]);
  await act(() => changeUser(alice));
  expect(importHistory(state.incomes, state.expenses, state.assets)).toMatchObject([
    { id: "batch", account: "HDFC", count: 2 },
  ]);
  await act(async () => state.undoStatement("batch"));
  expect(applyUpdate).toHaveBeenLastCalledWith("wealthtrackerUsers/alice", {
    expenses: [existing], incomes: [], updatedAt: "timestamp",
  });
  await act(async () => state.undoStatement("batch"));
  expect(applyUpdate).toHaveBeenCalledTimes(2);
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
  expect(applyUpdate).not.toHaveBeenCalled();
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
  applyUpdate.mockRejectedValueOnce({ code: "unavailable" });
  await act(() => changeUser(alice));
  await act(async () => state.setExpenses([{ amount: 35 }]));
  expect(state.authError).toBeTruthy();
  const confirm = jest.spyOn(window, "confirm").mockReturnValue(false);
  await act(() => state.handleSignOut());
  expect(confirm).toHaveBeenCalledTimes(1);
  expect(signOut).not.toHaveBeenCalled();
  await act(async () => state.retrySave());
  expect(applyUpdate).toHaveBeenCalledTimes(2);
  expect(applyUpdate.mock.calls[1]).toEqual(applyUpdate.mock.calls[0]);
  expect(state.authError).toBe("");
  await act(() => state.handleSignOut());
  expect(signOut).toHaveBeenCalledTimes(1);
});

const draft = redistribute(getDefaultTargets(), "stocks", 50);

test("an ordinary conflict pauses the queue and reconciles later edits in one save", async () => {
  await mount();
  stored.expenses = [{ id: 1, amount: 10 }];
  await act(() => changeUser(alice));
  stored.expenses = [{ id: 1, amount: 20 }, { id: 2, amount: 99 }];
  const local = [{ id: 1, amount: 14 }];
  await act(async () => state.setExpenses(local));
  const stale = state.resolveConflict;
  const reads = get.mock.calls.length;
  await act(async () => state.setIncomes([{ id: 3, amount: 42 }]));
  expect(get).toHaveBeenCalledTimes(reads);
  expect(state.expenses).toBe(local);
  expect(state.conflict.choices).toHaveLength(1);
  expect(state.conflict.automatic).toHaveLength(2);
  await expect(stale(new Map())).rejects.toThrow("Review changed");
  await expect(state.resolveConflict(new Map())).rejects.toThrow("Choose");
  expect(applyUpdate).not.toHaveBeenCalled();
  const choices = new Map([[state.conflict.choices[0].key, "local"]]);
  await act(() => state.resolveConflict(choices));
  expect(state.conflict).toBe(false);
  expect(state.authError).toBe("");
  expect(stored.expenses).toEqual([...local, { id: 2, amount: 99 }]);
  expect(state.expenses).toEqual(stored.expenses);
  expect(stored.incomes).toEqual(state.incomes);
  expect(applyUpdate).toHaveBeenCalledTimes(1);
  expect(Object.keys(applyUpdate.mock.calls[0][1]).sort()).toEqual(["expenses", "incomes", "updatedAt"]);
});

test("a newer cloud edit invalidates the review and accepting cloud needs no write", async () => {
  await mount();
  stored.expenses = [{ id: 1, amount: 10 }];
  await act(() => changeUser(alice));
  stored.expenses = [{ id: 1, amount: 20 }];
  const local = [{ id: 1, amount: 14 }];
  await act(async () => state.setExpenses(local));
  const first = state.conflict;
  stored.expenses = [{ id: 1, amount: 42 }];
  await act(() => state.resolveConflict(new Map([[first.choices[0].key, "local"]])));
  expect(state.conflict.revision).toBeGreaterThan(first.revision);
  expect(state.conflict.choices[0].cloud).toEqual(stored.expenses);
  expect(state.expenses).toBe(local);
  await act(() => state.resolveConflict(new Map([[state.conflict.choices[0].key, "cloud"]])));
  expect(state.expenses).toEqual(stored.expenses);
  expect(state.conflict).toBe(false);
  expect(applyUpdate).not.toHaveBeenCalled();
});

test("a failed review preserves unsaved edits and the same choices can be retried", async () => {
  await mount();
  await act(() => changeUser(alice));
  stored.liabilities = [{ id: 2 }];
  await act(async () => state.setLiabilities([{ id: 1 }]));
  const review = state.conflict;
  applyUpdate.mockRejectedValueOnce({ code: "unavailable" });
  await act(async () => { await expect(state.resolveConflict(new Map())).rejects.toMatchObject({ code: "unavailable" }); });
  expect(state.conflict).toBe(review);
  expect(state.liabilities).toEqual([{ id: 1 }]);
  expect(stored.liabilities).toEqual([{ id: 2 }]);
  const event = new Event("beforeunload", { cancelable: true });
  window.dispatchEvent(event);
  expect(event.defaultPrevented).toBe(true);
  await act(() => state.resolveConflict(new Map()));
  expect(stored.liabilities).toEqual([{ id: 2 }, { id: 1 }]);
  expect(state.conflict).toBe(false);
});

test("signing into a different account invalidates an in-flight review", async () => {
  await mount();
  await act(() => changeUser(alice));
  stored.assets = [{ id: 1 }];
  await act(async () => state.setAssets([{ id: 2 }]));
  let finish, pending;
  get.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
  const resolve = state.resolveConflict;
  await act(async () => { pending = resolve(new Map()); });
  await expect(resolve(new Map())).rejects.toThrow();
  stored = { phase: "app" };
  await act(() => changeUser(bob));
  await act(async () => { finish(record({ assets: [{ id: 1 }] })); await pending; });
  expect(state.assets).toEqual([]);
  expect(state.conflict).toBe(false);
  expect(applyUpdate).not.toHaveBeenCalled();
  await expect(resolve(new Map())).rejects.toThrow();
});

test("a newly linked goal requires fallback confirmation before a holding can be removed", async () => {
  await mount();
  stored.assets = [{ id: 2, value: 10 }];
  await act(() => changeUser(alice));
  const goal = { id: 3, trackBy: "asset", linkedAssetId: 2, manualCurrent: 1 };
  stored.goals = [goal];
  await act(async () => state.deleteAsset(state.assets[0]));
  const remove = new Map([[state.conflict.choices[0].key, "local"]]);
  await expect(state.resolveConflict(remove)).rejects.toThrow("Confirm the affected goals");
  expect(applyUpdate).not.toHaveBeenCalled();
  await act(() => state.resolveConflict(remove, true));
  expect(stored.assets).toEqual([]);
  expect(stored.goals).toEqual([{ ...goal, linkedAssetDeleted: true }]);
  expect(applyUpdate).toHaveBeenCalledTimes(1);
});

test("incomplete target text survives navigation and cannot submit an earlier valid value", async () => {
  await mount();
  await act(() => changeUser(alice));
  await act(async () => state.allocation.edit(draft, { stocks: "101" }));
  await act(async () => state.setActiveNav("assets"));
  expect(state.allocation.dirty).toBe(true);
  expect(state.allocation.invalidInputs).toEqual({ stocks: "101" });
  await act(() => state.allocation.save());
  expect(applyUpdate).not.toHaveBeenCalled();
  await act(async () => state.allocation.discard());
  expect(state.allocation.dirty).toBe(false);
  expect(state.allocation.invalidInputs).toBeUndefined();
  await act(async () => state.allocation.edit(state.allocation.draft, { stocks: "" }));
  expect(state.allocation.dirty).toBe(true);
  await act(() => changeUser(bob));
  expect(state.allocation.invalidInputs).toBeUndefined();
  expect(state.allocation.dirty).toBe(false);
});

test("targets are only submitted on explicit save, then survive navigation and a fresh read", async () => {
  await mount();
  await act(() => changeUser(alice));
  expect(state.allocation.draft).toEqual(getDefaultTargets());
  await act(async () => state.allocation.edit(draft));
  await act(async () => state.setActiveNav("assets"));
  expect(state.allocation.dirty).toBe(true);
  expect(applyUpdate).not.toHaveBeenCalled();
  const confirm = jest.spyOn(window, "confirm").mockReturnValue(false);
  await act(() => state.handleSignOut());
  expect(confirm).toHaveBeenCalled();
  await act(() => state.allocation.save());
  expect(applyUpdate).toHaveBeenCalledWith("wealthtrackerUsers/alice", { allocationTargets: draft, updatedAt: "timestamp" });
  expect(state.allocation.dirty).toBe(false);
  expect(state.allocation.confirmed).toBe(true);
  await act(() => changeUser(null));
  expect(state.allocation.draft).toBeUndefined();
  await act(() => changeUser(alice));
  expect(state.allocation.draft).toEqual(draft);
  expect(applyUpdate).toHaveBeenCalledTimes(1);
});

test("an unreadable target map cannot be silently replaced by defaults", async () => {
  await mount();
  stored.allocationTargets = { stocks: 47 };
  await act(() => changeUser(alice));
  expect(state.cloudHydrated).toBe(true);
  expect(state.allocation.invalid).toBe(true);
  await act(async () => state.allocation.edit(draft));
  await act(() => state.allocation.save());
  expect(applyUpdate).not.toHaveBeenCalled();
});

test("failed target saves keep the draft and can be retried", async () => {
  await mount();
  await act(() => changeUser(alice));
  await act(async () => state.allocation.edit(draft));
  applyUpdate.mockRejectedValueOnce({ code: "unavailable" });
  await act(() => state.allocation.save());
  expect(state.allocation.error).toBeTruthy();
  expect(state.allocation.draft).toEqual(draft);
  expect(state.allocation.dirty).toBe(true);
  await act(() => state.allocation.save());
  expect(state.allocation.confirmed).toBe(true);
  expect(state.allocation.error).toBeFalsy();
});

test("a delayed save cannot write after an account switch", async () => {
  await mount();
  await act(() => changeUser(alice));
  await act(async () => state.allocation.edit(draft));
  let finish, pending;
  get.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
  await act(async () => { pending = state.allocation.save(); });
  expect(state.allocation.pending).toBe(true);
  await act(() => changeUser(bob));
  await act(async () => { finish(record({})); await pending; });
  expect(state.allocation.draft).toEqual(getDefaultTargets());
  expect(state.allocation.confirmed).toBeFalsy();
  expect(applyUpdate).not.toHaveBeenCalled();
});

test("a competing target edit can be loaded without overwriting it", async () => {
  await mount();
  await act(() => changeUser(alice));
  await act(async () => state.allocation.edit(draft));
  stored.allocationTargets = redistribute(draft, "gold", 33);
  await act(() => state.allocation.save());
  expect(state.allocation.conflict).toBe(true);
  expect(state.allocation.draft).toEqual(draft);
  await act(async () => state.allocation.discard());
  expect(state.allocation.draft).toEqual(stored.allocationTargets);
  expect(applyUpdate).not.toHaveBeenCalled();
});

test("concurrent edits refresh both statement groups for review without saving either direction", async () => {
  await mount();
  await act(() => changeUser(alice));
  stored.expenses = [{ id: "elsewhere" }];
  const batch = { incomeEntries: [{ id: 2 }], expenseEntries: [{ id: 1 }] };
  await act(async () => { await expect(state.saveImport(batch)).rejects.toMatchObject({ code: "tracker-conflict" }); });
  expect(state.conflict).toBe(false);
  expect(state.expenses).toEqual(stored.expenses);
  expect(state.incomes).toEqual([]);
  expect(applyUpdate).not.toHaveBeenCalled();
  await act(async () => state.saveImport(batch));
  expect(stored.expenses).toEqual([{ id: "elsewhere" }, { id: 1 }]);
  expect(stored.incomes).toEqual([{ id: 2 }]);
  expect(applyUpdate).toHaveBeenCalledTimes(1);
});

test("an oversized import never enters local history and a reduced selection can be saved", async () => {
  await mount();
  await act(() => changeUser(alice));
  stored.legacy = "x".repeat(1048000);
  const batch = { incomeEntries: [{ id: 2 }], expenseEntries: [{ id: 1, name: "₹".repeat(250) }] };
  await act(async () => { await expect(state.saveImport(batch)).rejects.toMatchObject({ code: "tracker-capacity" }); });
  expect(applyUpdate).not.toHaveBeenCalled();
  expect(state.expenses).toEqual([]);
  expect(state.incomes).toEqual([]);
  await act(async () => state.saveImport({ ...batch, expenseEntries: [] }));
  expect(stored.incomes).toEqual([{ id: 2 }]);
  expect(stored.expenses).toBeUndefined();
  expect(applyUpdate).toHaveBeenCalledTimes(1);
});

test("rejected holding updates leave records intact and retry uses the same IDs", async () => {
  await mount();
  const old = { id: 7, value: 12 };
  stored.assets = [old];
  await act(() => changeUser(alice));
  const batch = { changes: new Map([[old, { ...old, value: 13 }]]), additions: [{ id: "batch/2", value: 4 }] };
  applyUpdate.mockRejectedValueOnce({ code: "unavailable" });
  await act(async () => { await expect(state.saveImport(batch)).rejects.toMatchObject({ code: "unavailable" }); });
  expect(state.assets).toEqual([old]);
  expect(state.authError).toBe("");
  await act(async () => state.saveImport(batch));
  expect(stored.assets).toEqual([{ id: 7, value: 13 }, { id: "batch/2", value: 4 }]);
  expect(state.assets).toEqual(stored.assets);
  expect(applyUpdate).toHaveBeenCalledTimes(2);
});

test("cash selection edits or removes only the chosen row even with repeated IDs and currencies", async () => {
  await mount();
  const local = { id: 7, amount: "1.00" };
  const other = { id: 7, amount: 2, currency: "USD" };
  const sameUnit = { ...other, amount: 9 };
  stored.incomes = [local, other, sameUnit];
  stored.expenses = [local, other, sameUnit];
  await act(() => changeUser(alice));
  await act(async () => state.setCashCurrency("USD"));
  expect(applyUpdate).not.toHaveBeenCalled();
  const changed = { ...other, amount: 3 };
  await act(async () => { state.updateExpense(changed, other); state.updateIncome(changed, other); });
  expect(stored.incomes).toEqual([local, changed, sameUnit]);
  expect(stored.expenses).toEqual([local, changed, sameUnit]);
  await act(async () => { state.deleteExpense(changed); state.deleteIncome(changed); });
  expect(stored.incomes).toEqual([local, sameUnit]);
  expect(stored.expenses).toEqual([local, sameUnit]);
  await act(() => changeUser(bob));
  expect(state.cashCurrency).toBe("INR");
});

test("undo after sign-in refreshes new links and only publishes confirmed changes", async () => {
  await mount();
  await act(() => changeUser(alice));
  const batch = holdingsBatch([{ line: 1, name: "New", typeId: "cash", minor: 475 }], "Test", "standard", "sample");
  await act(() => state.saveImport(batch));
  await act(() => changeUser(null));
  stored = JSON.parse(JSON.stringify(stored));
  await act(() => changeUser(alice));
  const undo = () => ({ undoHoldings: "sample", selected: state.assets, reviewedGoals: state.goals });
  const stale = undo();
  const goal = { id: 3, trackBy: "asset", linkedAssetId: "sample/1", manualCurrent: 1 };
  stored.goals = [goal];
  await act(async () => { await expect(state.saveImport(stale)).rejects.toMatchObject({ code: "tracker-conflict" }); });
  expect(state.assets).toEqual(batch.additions);
  expect(state.goals).toEqual([goal]);
  await expect(state.saveImport(stale)).rejects.toThrow();
  expect(applyUpdate).toHaveBeenCalledTimes(1);
  const current = undo();
  applyUpdate.mockRejectedValueOnce({ code: "permission-denied" });
  await act(async () => { await expect(state.saveImport(current)).rejects.toMatchObject({ code: "permission-denied" }); });
  expect(state.assets).toEqual(batch.additions);
  expect(state.goals).toEqual([goal]);
  await act(() => state.saveImport(current));
  expect(state.assets).toEqual([]);
  expect(state.goals).toEqual([{ ...goal, linkedAssetDeleted: true }]);
  expect(stored).toMatchObject({ assets: [], goals: state.goals });
  expect(applyUpdate).toHaveBeenCalledTimes(3);
});

test("an earlier failed edit must be saved before importing", async () => {
  await mount();
  await act(() => changeUser(alice));
  applyUpdate.mockRejectedValueOnce({ code: "unavailable" });
  await act(async () => state.setExpenses([{ id: "manual" }]));
  await expect(state.saveImport({ expenseEntries: [{ id: 1 }], incomeEntries: [] }))
    .rejects.toMatchObject({ code: "tracker-unsaved" });
  expect(state.expenses).toEqual([{ id: "manual" }]);
  expect(applyUpdate).toHaveBeenCalledTimes(1);
});

test("an in-flight import cannot be repeated or applied to the next account", async () => {
  await mount();
  await act(() => changeUser(alice));
  const batch = { incomeEntries: [{ id: "alice" }], expenseEntries: [] };
  let finish, pending;
  get.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
  await act(async () => { pending = state.saveImport(batch); });
  await expect(state.saveImport(batch)).rejects.toThrow();
  await act(() => changeUser(bob));
  await act(async () => { finish(record({})); await expect(pending).rejects.toThrow(); });
  expect(state.incomes).toEqual([]);
  expect(applyUpdate).not.toHaveBeenCalled();
});

test("map order and independent fields do not cause conflicts, identical changes are idempotent", async () => {
  await mount();
  stored.assets = [{ id: 1, meta: { b: 2, a: 1 } }];
  await act(() => changeUser(alice));
  stored.assets = [{ meta: { a: 1, b: 2 }, id: 1 }];
  stored.goals = [{ id: 2 }];
  await act(async () => state.setAssets([{ id: 3 }]));
  expect(applyUpdate).toHaveBeenCalledTimes(1);
  expect(stored.goals).toEqual([{ id: 2 }]);
  await act(async () => state.setAssets([{ id: 3 }]));
  expect(applyUpdate).toHaveBeenCalledTimes(1);
  expect(state.authError).toBe("");
});

test("only a new snapshot includes the mature deposit, rounded positions and matching currency", async () => {
  await mount();
  const previous = { id: 1, date: "2022-01-01", value: 123 };
  stored.snapshots = [previous];
  stored.assets = [
    { id: 1, typeId: "fd", startDate: "2020-01-31", tenureMonths: 12, principal: 10000, rate: 8, value: 10000 },
    { id: 2, typeId: "stocks", value: 1.005 }, { id: 3, typeId: "cash", value: 50, currency: "USD" },
  ];
  stored.liabilities = [{ id: 4, value: 0.33 }];
  await act(() => changeUser(alice));
  expect(applyUpdate).not.toHaveBeenCalled();
  await act(async () => state.takeSnapshot());
  expect(stored.snapshots[0]).toEqual(previous);
  expect(stored.snapshots[1]).toMatchObject({ currency: "INR", value: 10825, excluded: 1 });
  expect(Object.keys(applyUpdate.mock.calls[0][1]).sort()).toEqual(["snapshots", "updatedAt"]);
  expect(stored.assets[0].value).toBe(10000);
});

test("an invalid legacy value cannot produce a snapshot even through the direct action", async () => {
  await mount();
  stored.assets = [{ id: 1, typeId: "cash", value: "unavailable" }];
  await act(() => changeUser(alice));
  await act(async () => state.takeSnapshot());
  expect(applyUpdate).not.toHaveBeenCalled();
});

test("same-ID assets and loans change independently and a surviving namesake cannot take over a goal", async () => {
  await mount();
  stored.assets = [{ id: 7, value: 13 }, { id: 7, value: 35 }];
  stored.liabilities = [{ id: 7, value: 2 }, { id: 7, value: 5 }];
  stored.goals = [{ id: 4, trackBy: "asset", linkedAssetId: 7, manualCurrent: 9, target: 100 }];
  await act(() => changeUser(alice));
  expect(goalProgress(state.goals[0], state.assets).current).toBe(9);
  await act(async () => {
    state.updateAsset({ id: 7, value: 16 }, state.assets[0]);
    state.updateLiability({ id: 7, value: 3 }, state.liabilities[0]);
  });
  expect(stored.assets.map(row => row.value)).toEqual([16, 35]);
  expect(stored.liabilities.map(row => row.value)).toEqual([3, 5]);
  await act(async () => {
    state.deleteAsset(state.assets[1]);
    state.deleteLiability(state.liabilities[1]);
  });
  expect(stored.assets).toEqual([{ id: 7, value: 16 }]);
  expect(stored.liabilities).toEqual([{ id: 7, value: 3 }]);
  expect(stored.goals[0].linkedAssetDeleted).toBe(true);
  expect(goalProgress(state.goals[0], state.assets).current).toBe(9);
});

test("a concurrent ambiguous goal cannot attach to a remaining duplicate without review", async () => {
  await mount();
  stored.assets = [{ id: 2, value: 10 }, { id: 2, value: 15 }];
  await act(() => changeUser(alice));
  const goal = { id: 3, trackBy: "asset", linkedAssetId: 2, manualCurrent: 1 };
  stored.goals = [goal];
  await act(async () => state.deleteAsset(state.assets[0]));
  const remove = new Map([[state.conflict.choices[0].key, "local"]]);
  await expect(state.resolveConflict(remove)).rejects.toThrow("Confirm the affected goals");
  expect(applyUpdate).not.toHaveBeenCalled();
  await act(() => state.resolveConflict(remove, true));
  expect(stored.assets).toEqual([{ id: 2, value: 15 }]);
  expect(stored.goals).toEqual([{ ...goal, linkedAssetDeleted: true }]);
});

test("deleting linked assets saves fallback state and removals together without rebinding similar IDs", async () => {
  await mount();
  stored.assets = [{ id: "22", value: 80 }, { id: 22, value: 40 }, { id: 3, value: 10 }];
  const savings = { id: 4, trackBy: "savings", manualCurrent: 15, target: 30 };
  stored.goals = [{ id: 1, trackBy: "asset", linkedAssetId: "22", manualCurrent: 0, target: 100 },
    { id: 2, trackBy: "asset", linkedAssetId: "3", manualCurrent: 7, target: 50 }, savings];
  await act(() => changeUser(alice));
  await act(async () => { state.deleteAsset(state.assets[0]); state.deleteAsset(state.assets[2]); });
  expect(applyUpdate).toHaveBeenCalledTimes(1);
  expect(Object.keys(applyUpdate.mock.calls[0][1]).sort()).toEqual(["assets", "goals", "updatedAt"]);
  expect(stored.assets).toEqual([{ id: 22, value: 40 }]);
  expect(stored.goals[0].linkedAssetId).toBe("22");
  expect(stored.goals[2]).toEqual(savings);
  expect(stored.goals.map(goal => goalProgress(goal, stored.assets).current)).toEqual([0, 7, 15]);
});
