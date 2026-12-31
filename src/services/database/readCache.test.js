import { clearCachedTracker, readCachedTracker, writeCachedTracker } from "./readCache";

describe("readCache", () => {
  beforeEach(() => {
    window.localStorage.clear();
    clearCachedTracker();
  });

  test("round-trips a user-scoped snapshot and isolates users", () => {
    const now = 1_700_000_000_000;
    expect(writeCachedTracker("user-a", { assets: [{ id: 1 }] }, now)).toBe(true);
    expect(readCachedTracker("user-a", now + 1000)).toEqual({
      cachedAt: now,
      data: { assets: [{ id: 1 }] },
    });
    expect(readCachedTracker("user-b", now + 1000)).toBeNull();
  });

  test("expires stale entries and clears on sign-out", () => {
    const now = 1_700_000_000_000;
    writeCachedTracker("user-a", { assets: [] }, now);
    expect(readCachedTracker("user-a", now + 24 * 60 * 60 * 1000 + 1)).toBeNull();

    writeCachedTracker("user-a", { assets: [{ id: 2 }] }, now);
    clearCachedTracker("user-a");
    expect(readCachedTracker("user-a", now + 1000)).toBeNull();
  });

  test("ignores corrupt JSON and missing uid safely", () => {
    window.localStorage.setItem("wealthtracker.cache.v1.user-c", "{broken");
    expect(readCachedTracker("user-c")).toBeNull();
    expect(writeCachedTracker("", { assets: [] })).toBe(false);
  });
});
