import { Blob as NodeBlob } from "buffer";
import { makeBackup, readBackup } from "../backup/archive";
import { buildDemoProfile } from "./demoData";
import {
  DEMO_ACTIVE_KEY,
  DEMO_DATA_KEY,
  DEMO_OWNER,
  applyDemoBookEvent,
  applyDemoLoanMatch,
  applyDemoMoneyPlan,
  isDemoActive,
  loadDemoProfile,
  prepareDemoBackup,
  saveDemoProfile,
  setDemoActive,
} from "./demoStore";

const originalBlob = global.Blob;

beforeAll(() => {
  global.Blob = NodeBlob;
});

afterAll(() => {
  global.Blob = originalBlob;
});

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  jest.restoreAllMocks();
  localStorage.clear();
});

describe("demoStore", () => {
  test("persists, reloads, and flags corrupted JSON without crashing", () => {
    expect(isDemoActive()).toBe(false);
    expect(setDemoActive(true)).toBe(true);
    expect(isDemoActive()).toBe(true);
    expect(localStorage.getItem(DEMO_ACTIVE_KEY)).toBe("true");

    const profile = buildDemoProfile("2027-01-02");
    expect(saveDemoProfile(profile)).toEqual({ ok: true, temporary: false });

    const loaded = loadDemoProfile();
    expect(loaded.storageAvailable).toBe(true);
    expect(loaded.corrupted).toBe(false);
    expect(loaded.profile.assets).toHaveLength(profile.assets.length);

    localStorage.setItem(DEMO_DATA_KEY, "{broken");
    const broken = loadDemoProfile();
    expect(broken.profile).toBeNull();
    expect(broken.corrupted).toBe(true);
  });

  test("falls back cleanly to temporary mode on QuotaExceededError", () => {
    const profile = buildDemoProfile("2027-01-02");
    jest.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("Quota exceeded", "QuotaExceededError");
    });
    expect(saveDemoProfile(profile)).toEqual({ ok: false, temporary: true });
  });

  test("applies local book events and money plan changes via domain validators", () => {
    const profile = buildDemoProfile("2027-01-02");
    const nextBook = applyDemoBookEvent(profile, {
      kind: "adjust",
      id: "demo-test-adj",
      date: "2027-01-02",
      account: "demo-acct-cash",
      value: 50000,
      note: "ATM withdrawal",
    });
    expect(nextBook.accountBook.events.at(-1).id).toBe("demo-test-adj");

    const nextPlan = applyDemoMoneyPlan(profile, {
      type: "create",
      id: "cat-pets",
      kind: "expense",
      name: "Pets",
      icon: "box",
      colorToken: "primary",
    });
    expect(nextPlan.moneyPlan.categories.some(c => c.id === "cat-pets")).toBe(true);

    expect(() => applyDemoLoanMatch(profile, {
      liabilities: profile.liabilities,
      expenses: profile.expenses,
      accountBook: profile.accountBook,
    }, { type: "unknown" })).toThrow();
  });

  test("tags demo backups with demo-local owner so real accounts reject them", async () => {
    const profile = buildDemoProfile("2027-01-02");
    const prepared = prepareDemoBackup(profile);
    const text = await prepared.file.text();
    expect(JSON.parse(text).owner).toBe(DEMO_OWNER);
    expect(() => readBackup(text, "real-firebase-uid-123")).toThrow();
    expect(readBackup(text, DEMO_OWNER).owner).toBe(DEMO_OWNER);

    const direct = makeBackup(DEMO_OWNER, profile);
    expect(direct.owner).toBe(DEMO_OWNER);
  });
});
